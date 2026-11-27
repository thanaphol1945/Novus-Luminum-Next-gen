import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  extractJsonObject,
  extractStreamableNarration,
  parseDelimitedTurnOutput,
  resolveAiThinkingDepth,
} from './src/utils/streamParser.ts';
import {
  computeRetryDelayMs,
  formatAiErrorSummary,
  isClientAbortedError,
  isGeminiFallbackEligibleError,
  isGeminiPermanentKeyError,
  isTimeoutError,
  isTransientAiError,
  resolveApiErrorPayload,
} from './src/utils/aiErrorUtils.ts';
import {
  DEFAULT_FREE_MODEL,
  isCommunityAiInCooldown,
  isCommunityBudgetOrRateError,
  isCommunityDefinitiveBudgetError,
  isGeminiTemporarilyBlocked,
  markCommunityAiCooldown,
  markGeminiKeyBlocked,
  resolveFreeAiMode,
  resolveFreeModel,
} from './src/utils/aiFailover.ts';
import {
  ALLOWED_SCENE_KEYS,
  buildDialogueDirectives,
  buildTurnPromptContext,
  getVoiceToneDirective,
  sanitizeServerTurnResult,
  VOICE_TONE_DIRECTIVES,
} from './src/utils/aiPromptBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const POLLINATIONS_TEXT_ENDPOINT = 'https://text.pollinations.ai/';

const GEMINI_REQUEST_TIMEOUT_MS = 24000;
const GEMINI_STREAM_FIRST_CHUNK_MS = 16000;
const GEMINI_STREAM_TOTAL_MS = 32000;
const POLLINATIONS_TIMEOUT_MS = 20000;

const OPENING_SCENARIO_SEEDS = [
  'เหตุการณ์ไม่คาดฝันยามค่ำคืนหรือช่วงพลบค่ำที่เปลี่ยนบรรยากาศทันที',
  'การพบเบาะแส วัตถุปริศนา หรือสัญญาณลับที่ไม่ควรมีอยู่ตรงนั้น',
  'การเผชิญหน้าหรือบทสนทนาที่ตึงเครียดท่ามกลางสถานที่สำคัญของโลกนี้',
  'เหตุฉุกเฉินขนาดย่อม สภาพอากาศแปรปรวน หรือความโกลาหลรอบข้างที่บีบให้ต้องตัดสินใจ',
  'จังหวะเงียบสงบก่อนพายุใหญ่ที่มีข่าวลือหรือข้อเสนอสุดอันตรายเข้ามาเกี่ยวข้อง',
  'ความเข้าใจผิด การสะกดรอย หรือการถูกจับตามองจากบุคคลปริศนาในพื้นที่',
  'การถูกดึงเข้าไปพัวพันกับภารกิจลับหรือเหตุการณ์แปลกประหลาดตั้งแต่ก้าวแรก',
  'การพบปะในสถานที่ที่ไม่คาดคิดพร้อมแรงจูงใจแอบแฝงของฝ่ายตรงข้าม',
];

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveThinkingLevel(model: string, depth: 'high' | 'medium' | 'low'): ThinkingLevel {
  if (model === 'gemini-3.1-flash-lite') {
    if (depth === 'low') return ThinkingLevel.MINIMAL;
    if (depth === 'medium') return ThinkingLevel.LOW;
    return ThinkingLevel.MEDIUM;
  }
  if (depth === 'high') return ThinkingLevel.HIGH;
  if (depth === 'medium') return ThinkingLevel.MEDIUM;
  return ThinkingLevel.LOW;
}

function createRequestAbortController(res: express.Response): AbortController {
  const ac = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      ac.abort(new Error('CLIENT_ABORTED'));
    }
  });
  return ac;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return;
  if (signal?.aborted) {
    throw new Error('CLIENT_ABORTED');
  }
  await new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('CLIENT_ABORTED'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function withTimeoutAndAbort<T>(
  task: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  externalSignal?: AbortSignal,
  timeoutCode = 'GEMINI_TIMEOUT',
): Promise<T> {
  if (externalSignal?.aborted) {
    throw externalSignal.reason instanceof Error
      ? externalSignal.reason
      : new Error('CLIENT_ABORTED');
  }

  const ac = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let rejectRace!: (reason?: unknown) => void;

  const racePromise = new Promise<never>((_resolve, reject) => {
    rejectRace = reject;
  });

  const onExternalAbort = () => {
    const err =
      externalSignal?.reason instanceof Error
        ? externalSignal.reason
        : new Error('CLIENT_ABORTED');
    ac.abort(err);
    rejectRace(err);
  };

  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  timer = setTimeout(() => {
    const err = new Error(`${timeoutCode}_${timeoutMs}MS`);
    ac.abort(err);
    rejectRace(err);
  }, timeoutMs);

  try {
    return await Promise.race([task(ac.signal), racePromise]);
  } finally {
    if (timer) clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  options: { maxRetries?: number; timeoutMs?: number; signal?: AbortSignal } = {},
) {
  const { maxRetries = 2, timeoutMs = GEMINI_REQUEST_TIMEOUT_MS, signal } = options;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new Error('CLIENT_ABORTED');
    }
    try {
      return await withTimeoutAndAbort(
        (attemptSignal) =>
          ai.models.generateContent({
            ...params,
            config: {
              ...(params.config || {}),
              abortSignal: attemptSignal,
            },
          }),
        timeoutMs,
        signal,
        'GEMINI_TIMEOUT',
      );
    } catch (err) {
      lastError = err;
      if (isClientAbortedError(err, signal) || isTimeoutError(err)) {
        throw err;
      }
      if (attempt < maxRetries && isTransientAiError(err)) {
        await sleepWithAbort(computeRetryDelayMs(attempt, 850, 250), signal);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function callPollinationsText(
  systemInstruction: string | undefined,
  prompt: string,
  jsonMode: boolean,
  options: { maxRetries?: number; timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<string> {
  if (isCommunityAiInCooldown()) {
    throw new Error('POLLINATIONS_COOLDOWN_ACTIVE');
  }

  const { maxRetries = 2, timeoutMs = POLLINATIONS_TIMEOUT_MS, signal } = options;
  const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
  if (systemInstruction && systemInstruction.trim()) {
    messages.push({ role: 'system', content: systemInstruction.trim() });
  }
  messages.push({ role: 'user', content: prompt });

  const freeModels = ['openai-fast', 'openai', 'mistral'];
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new Error('CLIENT_ABORTED');
    }
    try {
      const seed = Math.floor(Math.random() * 900000) + 100000;
      const chosenModel = freeModels[attempt] || 'openai-fast';
      return await withTimeoutAndAbort(
        async (attemptSignal) => {
          const res = await fetch(POLLINATIONS_TEXT_ENDPOINT, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'NovusLuminum/1.0',
            },
            body: JSON.stringify({
              messages,
              model: chosenModel,
              jsonMode,
              private: true,
              seed,
            }),
            signal: attemptSignal,
          });

          const bodyText = await res.text().catch(() => '');
          if (!res.ok) {
            if (res.status === 429) {
              throw new Error(`POLLINATIONS_RATE_LIMITED_429: ${bodyText.slice(0, 140)}`);
            }
            throw new Error(`POLLINATIONS_UPSTREAM_${res.status}: ${bodyText.slice(0, 140)}`);
          }
          if (!bodyText.trim()) {
            throw new Error('POLLINATIONS_EMPTY_RESPONSE');
          }
          if (/reached its budget|enter\.pollinations\.ai|Support Pollinations\.AI/i.test(bodyText)) {
            throw new Error(`POLLINATIONS_RATE_LIMITED_BUDGET: ${bodyText.slice(0, 140)}`);
          }
          return bodyText;
        },
        timeoutMs,
        signal,
        'POLLINATIONS_TIMEOUT',
      );
    } catch (err) {
      lastErr = err;
      if (isClientAbortedError(err, signal)) {
        throw err;
      }
      if (isCommunityDefinitiveBudgetError(err)) {
        markCommunityAiCooldown('POLLINATIONS_RATE_LIMITED_BUDGET', 30_000);
        throw err;
      }
      if (attempt < maxRetries && (isTransientAiError(err) || isTimeoutError(err))) {
        await sleepWithAbort(650 * (attempt + 1), signal);
        continue;
      }
      if (isCommunityBudgetOrRateError(err)) {
        markCommunityAiCooldown('POLLINATIONS_RATE_LIMITED_429', 25_000);
      }
      throw err;
    }
  }
  if (isCommunityBudgetOrRateError(lastErr)) {
    markCommunityAiCooldown('POLLINATIONS_RATE_LIMITED_429', 25_000);
  }
  throw lastErr;
}

async function generateFreeAiText(params: {
  settings: Record<string, unknown>;
  depth: 'high' | 'medium' | 'low';
  prompt: string;
  systemInstruction?: string;
  jsonMode: boolean;
  signal?: AbortSignal;
}): Promise<{ text: string; provider: 'gemini' | 'community'; modelUsed: string }> {
  const mode = resolveFreeAiMode(params.settings?.freeAiMode);
  const model = resolveFreeModel(params.settings?.geminiModel);
  const effectiveDepth = resolveAiThinkingDepth(params.settings?.aiThinkingDepth, params.depth);
  const timeoutMs = effectiveDepth === 'high' ? 30000 : GEMINI_REQUEST_TIMEOUT_MS;

  const tryGeminiWithModel = async (
    targetModel: string,
    targetDepth: 'high' | 'medium' | 'low',
    targetTimeoutMs: number,
  ) => {
    const rawKey = process.env.GEMINI_API_KEY?.trim() || '';
    if (!rawKey) {
      throw new Error('MISSING_GEMINI_API_KEY');
    }
    if (mode === 'hybrid' && isGeminiTemporarilyBlocked(rawKey)) {
      throw new Error('FREE_TIER_CACHED_BYPASS');
    }
    const ai = getAiClient();
    const config: Record<string, unknown> = {
      thinkingConfig: { thinkingLevel: resolveThinkingLevel(targetModel, targetDepth) },
    };
    if (params.jsonMode) config.responseMimeType = 'application/json';
    if (params.systemInstruction) config.systemInstruction = params.systemInstruction;

    try {
      const response = await generateContentWithRetry(
        ai,
        {
          model: targetModel,
          contents: params.prompt,
          config,
        },
        { maxRetries: 1, timeoutMs: targetTimeoutMs, signal: params.signal },
      );
      return {
        text: response.text || '',
        provider: 'gemini' as const,
        modelUsed: targetModel,
      };
    } catch (err) {
      if (isGeminiPermanentKeyError(err) && rawKey) {
        markGeminiKeyBlocked(rawKey);
      }
      throw err;
    }
  };

  const tryGemini = async () => {
    try {
      return await tryGeminiWithModel(model, effectiveDepth, timeoutMs);
    } catch (err) {
      if (
        isClientAbortedError(err, params.signal) ||
        isGeminiPermanentKeyError(err) ||
        model === 'gemini-3.1-flash-lite'
      ) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg === 'FREE_TIER_CACHED_BYPASS') {
        throw err;
      }
      console.log(
        `[Novus Luminum Gemini Secondary] Fallback to gemini-3.1-flash-lite (${formatAiErrorSummary(err)})`,
      );
      return await tryGeminiWithModel('gemini-3.1-flash-lite', 'low', 18000);
    }
  };

  if (mode === 'community') {
    const text = await callPollinationsText(
      params.systemInstruction,
      params.prompt,
      params.jsonMode,
      { signal: params.signal },
    );
    return { text, provider: 'community', modelUsed: 'free-ai-community' };
  }

  if (mode === 'gemini') {
    return tryGemini();
  }

  // Hybrid mode: try Gemini first (with flash-lite fast secondary), then Community AI
  try {
    return await tryGemini();
  } catch (err) {
    if (isClientAbortedError(err, params.signal)) {
      throw err;
    }
    const msg = err instanceof Error ? err.message : String(err || '');
    if (msg === 'FREE_TIER_CACHED_BYPASS' || isGeminiFallbackEligibleError(err, params.signal)) {
      console.log(
        `[Novus Luminum Failover] Gemini -> Community AI (${formatAiErrorSummary(err)})`,
      );
      const text = await callPollinationsText(
        params.systemInstruction,
        params.prompt,
        params.jsonMode,
        { signal: params.signal },
      );
      return { text, provider: 'community', modelUsed: 'free-ai-community' };
    }
    throw err;
  }
}



function handleApiError(res: express.Response, err: unknown, signal?: AbortSignal) {
  if (isClientAbortedError(err, signal) || res.writableEnded) {
    if (!res.writableEnded) res.end();
    return;
  }
  const payload = resolveApiErrorPayload(err);
  console.error('[Novus Luminum AI Error]', payload.code, payload.detail || payload.error);
  return res.status(payload.status).json({
    error: payload.error,
    code: payload.code,
    ...(payload.detail ? { detail: payload.detail } : {}),
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err && typeof err === 'object') {
        const e = err as { type?: string; status?: number };
        if (e.type === 'entity.too.large' || e.status === 413) {
          return res.status(413).json({
            error: 'ข้อมูลที่ส่งมีขนาดใหญ่เกิน 4MB กรุณาลดขนาดภาพหรือข้อความแล้วลองใหม่',
            code: 'PAYLOAD_TOO_LARGE',
          });
        }
        if (e instanceof SyntaxError || e.type === 'entity.parse.failed') {
          return res.status(400).json({
            error: 'รูปแบบข้อมูล JSON ที่ส่งมาไม่ถูกต้อง',
            code: 'INVALID_JSON',
          });
        }
      }
      next(err);
    },
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      freeFallbackAvailable: true,
      defaultModel: DEFAULT_FREE_MODEL,
    });
  });

  app.post('/api/gemini/world-builder', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const proName = String(body.proName || '').trim().slice(0, 60);
      if (!proName) {
        return res.status(400).json({ error: 'กรุณาระบุชื่อตัวเอก' });
      }
      const proGender = String(body.proGender || 'ไม่ระบุ').slice(0, 20);
      const proRaceId = String(body.proRaceId || '').trim().slice(0, 60);
      const proRaceName = String(body.proRaceName || 'Human (มนุษย์)').slice(0, 60);
      const rawProTone = String(body.proVoiceTone || 'auto').trim().toLowerCase();
      const proVoiceTone = rawProTone !== 'auto' && VOICE_TONE_DIRECTIVES[rawProTone] ? rawProTone : '';
      const hasCompanion = Boolean(body.hasCompanion);
      const compName = String(body.compName || '').trim().slice(0, 60);
      const compGender = String(body.compGender || 'หญิง').slice(0, 20);
      const rawCompTone = String(body.compVoiceTone || 'auto').trim().toLowerCase();
      const compVoiceTone = rawCompTone !== 'auto' && VOICE_TONE_DIRECTIVES[rawCompTone] ? rawCompTone : '';
      const promptText = String(
        body.promptText || 'โลกอนิเมะแฟนตาซีผจญภัยที่เต็มไปด้วยปริศนาและการตัดสินใจ',
      ).slice(0, 1200);
      const boundaries = String(
        body.boundaries || 'กำหนดขอบเขตธีมและกฎเหล็กให้ชัดเจนตามไอเดียโลก เพื่อไม่ให้เรื่องหลุดธีม',
      ).slice(0, 800);
      const settings = (body.settings || {}) as Record<string, unknown>;

      const uniqueSeed = Math.floor(Math.random() * 900000) + 100000;
      const scenarioSeed =
        OPENING_SCENARIO_SEEDS[Math.floor(Math.random() * OPENING_SCENARIO_SEEDS.length)];

      const compDirective = hasCompanion
        ? `สร้างตัวละครคู่บทบาทเริ่มต้น 1 คน${compName ? ` โดยใช้ชื่อ "${compName}"` : ' (คิดชื่อที่เข้ากับโลกให้เลย)'}${compGender ? ` เพศ "${compGender}"` : ' (เลือกเพศที่เหมาะสม)'}${compVoiceTone ? ` โทนเสียงพูด (voiceTone) "${compVoiceTone}" (${VOICE_TONE_DIRECTIVES[compVoiceTone]})` : ' พร้อมเลือก voiceTone ที่เข้ากับบุคลิก'} พร้อมออกแบบบทบาท รูปลักษณ์ บุคลิก และอารมณ์เริ่มต้นทั้งหมดให้ครบ`
        : 'ผู้เล่นเลือกเล่นแบบฉายเดี่ยว (Solo Journey) ไม่ต้องสร้างคู่บทบาทเริ่มต้น ให้ companion เป็น null และในฉากเปิดเรื่องตัวเอกต้องเริ่มต้นเพียงลำพัง';

      const prompt = `คุณคือหัวหน้านักออกแบบโลกและตัวละครอนิเมะ RPG (AI-First World Architect) [Seed #${uniqueSeed}]
จงออกแบบโลกอนิเมะสวมบทบาทภาษาไทยให้ครบสมบูรณ์ โดยอิงจากข้อมูลหลักที่ผู้เล่นกำหนดดังนี้:
- ไอเดียโลก / Prompt: "${promptText}"
- ขอบเขตที่ผู้เล่นกำหนดเพิ่มเติม: "${boundaries}"
- ชื่อตัวเอก (ต้องใช้ชื่อนี้): "${proName}"
- เพศตัวเอก (ต้องใช้เพศนี้): "${proGender}"
- เผ่าพันธุ์ตัวเอก: "${proRaceName}"${proVoiceTone ? `\n- โทนเสียงตัวเอก (ต้องใช้ค่านี้): "${proVoiceTone}" (${VOICE_TONE_DIRECTIVES[proVoiceTone]})` : ''}
- คู่บทบาท: ${compDirective}
- แนวทางสถานการณ์เปิดฉากสำหรับรอบนี้: "${scenarioSeed}"

เงื่อนไขสำคัญ:
1. AI เป็นผู้คิดรายละเอียดทั้งหมดของโลกและตัวละครแทนผู้เล่น ยกเว้นชื่อ เพศ เผ่าพันธุ์ และโทนเสียงที่ผู้เล่นเลือกไว้ห้ามเปลี่ยนแปลง
2. ตัวเอกให้เริ่มด้วยบทบาท/สายพลังที่เปิดกว้าง และตั้งค่า "persona" เป็น "รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง" ห้ามกำหนดนิสัยตัวเอกตายตัวก่อนเริ่มเล่น
3. เขียนฉากเปิดเรื่องภาษาไทย 2-3 ย่อหน้า ใช้ *...* สำหรับบรรยาย และ "..." สำหรับบทสนทนา (ให้บทสนทนาของคู่บทบาทสะท้อน voiceTone อย่างชัดเจน)

ตอบเป็น JSON เท่านั้น:
{
  "title": "ชื่อโลก/ชื่อเรื่องอนิเมะที่น่าดึงดูด",
  "synopsis": "เรื่องย่อชวนติดตาม 1-2 ประโยคสำหรับหน้า Story Card",
  "tropeCategory": "เลือก 1 ค่าจาก: isekai, action, rofan, scifi",
  "coverKey": "เลือก 1 ค่าที่เข้ากับฉากที่สุดจาก: isekai_plaza, hunter_rooftop, royal_palace, cyberpunk_bar, mystic_shrine",
  "genre": "แนวเรื่องสั้นๆ คั่นด้วย •",
  "worldRules": "กฎของโลกและบรรยากาศ 1-2 ประโยค",
  "worldBoundaries": "ขอบเขตสำคัญของโลกนี้",
  "powerSystem": "ระบบพลังหรือกติกาของโลก",
  "location": "สถานที่เปิดฉาก",
  "initialObjective": "เป้าหมายเริ่มต้น",
  "initialItems": ["ไอเทม 1", "ไอเทม 2", "ไอเทม 3"],
  "scenarioTag": "ชื่อสั้นๆ ของสถานการณ์เปิดฉากรอบนี้ (3-6 คำ)",
  "protagonist": { "name": "${proName}", "gender": "${proGender}", "raceName": "${proRaceName}", "role": "จุดเริ่มต้น/สายพลังเริ่มต้น", "appearance": "รูปลักษณ์สีผม สีตา ทรงผม และชุดที่เข้ากับเพศ เผ่าพันธุ์ และโลก", "persona": "รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง", "voiceTone": "${proVoiceTone || 'เลือก 1 ค่า: tsundere|kuudere|genki|ojousama|ara_ara|stoic|playful|melancholic|dramatic|neutral'}" },
  "companion": ${hasCompanion ? `{ "name": "${compName || 'คิดชื่อให้เหมาะสม'}", "gender": "${compGender}", "role": "บทบาท", "appearance": "รูปลักษณ์สีผม สีตา และชุด", "personality": "บุคลิก", "initialMood": "อารมณ์แรก", "voiceTone": "${compVoiceTone || 'เลือก 1 ค่า: tsundere|kuudere|genki|ojousama|ara_ara|stoic|playful|melancholic|dramatic|neutral'}" }` : 'null'},
  "openingNarration": "ฉากเปิดเรื่อง 2-3 ย่อหน้า ใช้ *...* บรรยายและ \\"...\\" สำหรับคำพูด",
  "initialSuggestions": ["ตัวเลือก 1", "ตัวเลือก 2", "ตัวเลือก 3"],
  "worldMeters": [
    { "id": "meter_1", "label": "ชื่อค่าติดตามที่ 1 (เช่น ชื่อเสียง, ความเสถียรมิติ)", "value": 25, "min": 0, "max": 100, "tone": "sky" },
    { "id": "meter_2", "label": "ชื่อค่าติดตามที่ 2", "value": 20, "min": 0, "max": 100, "tone": "rose" }
  ],
  "endingDefinitions": [
    { "id": "end-n", "rank": "N", "title": "ชื่อฉากจบระดับ N", "conditionSummary": "ผ่านจังหวะที่ 6 โดยรักษาความสงบ", "minTurn": 6, "maxTension": 48, "epilogueTemplate": "บทส่งท้ายสั้นๆ 1-2 ประโยค" },
    { "id": "end-r", "rank": "R", "title": "ชื่อฉากจบระดับ R", "conditionSummary": "ถึงจังหวะที่ 7 และทำค่าติดตามสูง", "minTurn": 7, "epilogueTemplate": "บทส่งท้ายสั้นๆ" },
    { "id": "end-sr", "rank": "SR", "title": "ชื่อฉากจบระดับ SR", "conditionSummary": "ความสัมพันธ์/พลังถึงจุดพีคหลังจังหวะที่ 8", "minTurn": 8, "epilogueTemplate": "บทส่งท้ายระดับ SR" },
    { "id": "end-ssr", "rank": "SSR", "title": "ชื่อฉากจบ True Ending (SSR)", "conditionSummary": "ไขความลับสูงสุดหลังจังหวะที่ 10", "minTurn": 10, "epilogueTemplate": "บทส่งท้ายระดับตำนาน SSR" }
  ]
}`;

      const result = await generateFreeAiText({
        settings,
        depth: 'medium',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      if (!parsed || !parsed.title) {
        return res.status(502).json({ error: 'รูปแบบข้อมูลโลกที่ AI สร้างไม่สมบูรณ์ กรุณาลองอีกครั้ง' });
      }

      const rawPro = (parsed.protagonist || {}) as Record<string, unknown>;
      const resolvedProTone =
        proVoiceTone ||
        (VOICE_TONE_DIRECTIVES[String(rawPro.voiceTone || '').toLowerCase()]
          ? String(rawPro.voiceTone).toLowerCase()
          : 'neutral');
      parsed.protagonist = {
        ...rawPro,
        name: proName,
        gender: proGender,
        ...(proRaceId ? { raceId: proRaceId } : {}),
        raceName: proRaceName,
        voiceTone: resolvedProTone,
      };

      if (hasCompanion && parsed.companion && typeof parsed.companion === 'object') {
        const rawComp = parsed.companion as Record<string, unknown>;
        const resolvedCompTone =
          compVoiceTone ||
          (VOICE_TONE_DIRECTIVES[String(rawComp.voiceTone || '').toLowerCase()]
            ? String(rawComp.voiceTone).toLowerCase()
            : 'neutral');
        parsed.companion = {
          ...rawComp,
          name: compName || String(rawComp.name || 'คู่หูนิรนาม'),
          gender: compGender || String(rawComp.gender || 'ไม่ระบุ'),
          voiceTone: resolvedCompTone,
        };
      } else {
        parsed.companion = null;
      }

      if (!ALLOWED_SCENE_KEYS.has(String(parsed.coverKey))) {
        parsed.coverKey = 'isekai_plaza';
      }

      res.json({ world: parsed, model: result.modelUsed, provider: result.provider });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  app.post('/api/gemini/dynamic-opening', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const world = (body.world || {}) as Record<string, unknown>;
      const settings = (body.settings || {}) as Record<string, unknown>;
      const previousSnippet = String(body.previousSnippet || '').slice(0, 240);

      if (!world.title) {
        return res.status(400).json({ error: 'ไม่พบข้อมูลโลกสำหรับสร้างฉากเปิด' });
      }

      const runSeed = Math.floor(Math.random() * 999999) + 100000;
      const scenarioAngle =
        OPENING_SCENARIO_SEEDS[Math.floor(Math.random() * OPENING_SCENARIO_SEEDS.length)];
      const pro = (world.protagonist || {}) as Record<string, unknown>;
      const hasComp =
        world.hasCompanion !== false &&
        Boolean(world.companion && (world.companion as Record<string, unknown>).name);
      const comp = hasComp ? (world.companion as Record<string, unknown>) : null;

      const prompt = `คุณคือผู้กำกับฉากเปิดเรื่องอนิเมะ RPG ของ "Novus Luminum" [New Run Seed #${runSeed}]
ภารกิจ: สร้าง "สถานการณ์เปิดฉากและบทสนทนาใหม่ทั้งหมด" สำหรับการเริ่มเล่นรอบใหม่ของโลกนี้ โดยต้องแตกต่างจากรอบก่อนๆ อย่างชัดเจน แต่ยังอยู่ภายใต้ขอบเขตและกฎของโลกนี้อย่างเคร่งครัด!

ข้อมูลและขอบเขตของโลก:
- ชื่อโลก: ${world.title}
- แนวเรื่อง: ${world.genre || 'Anime RPG'}
- กฎของโลก: ${world.worldRules || 'ยึดความสมเหตุสมผลตามธีมโลก'}
- ขอบเขตของโลก (ห้ามหลุดกรอบนี้เด็ดขาด): ${world.worldBoundaries || world.worldRules || world.genre}
- ระบบพลัง: ${world.powerSystem || 'ตามบริบทของโลก'}
- สถานที่หลักอ้างอิง: ${world.location || 'พื้นที่เริ่มต้นของโลก'}

ตัวเอก (ผู้เล่น):
- ชื่อ: ${pro.name || 'ตัวเอก'}
- เพศ: ${pro.gender || 'ไม่ระบุ'}
- บทบาท: ${pro.role || 'ผู้เริ่มต้นเส้นทาง'}
- รูปลักษณ์: ${pro.appearance || 'ตามเนื้อเรื่อง'}
- โทนเสียง/สไตล์การพูด: ${getVoiceToneDirective(pro.voiceTone)}

คู่บทบาทเริ่มต้น:
${comp ? `- ชื่อ: ${comp.name} (เพศ: ${comp.gender || 'ไม่ระบุ'}) | บทบาท: ${comp.role || ''} | บุคลิก: ${comp.personality || ''} | รูปลักษณ์: ${comp.appearance || ''}\n- โทนเสียงพูดบังคับ (Voice Tone): ${String(comp.voiceTone || 'neutral')} — ${getVoiceToneDirective(comp.voiceTone)} (ต้องสะท้อนสไตล์นี้ในบทสนทนา "..." อย่างชัดเจน!)` : '- ไม่มีคู่บทบาทเริ่มต้น (โหมดฉายเดี่ยว Solo Journey — ห้ามบังคับให้มีคู่หูประจำตัว แต่สามารถมีบรรยากาศผู้คนรอบข้างหรือเหตุการณ์ปริศนาได้)'}

โจทย์ความแตกต่างของรอบนี้:
- มุมมองเหตุการณ์ที่ต้องสุ่มใช้รอบนี้: "${scenarioAngle}"
${previousSnippet ? `- ห้ามซ้ำกับฉากเปิดรอบก่อนหน้านี้เด็ดขาด: "${previousSnippet}"` : ''}
${buildDialogueDirectives(settings, Boolean(world.isMature))}

ตอบเป็น JSON เท่านั้น:
{
  "scenarioTag": "ชื่อฉากเปิดสั้นๆ เฉพาะรอบนี้ (3-6 คำ)",
  "location": "สถานที่เปิดฉากและช่วงเวลาเฉพาะรอบนี้ (ต้องเข้ากับโลกและขอบเขต)",
  "mood": "อารมณ์บรรยากาศเริ่มต้น 1-3 คำ",
  "emotion": "เลือก 1 ค่าจาก: blush, warm, angry, action, shock, sad, smirk, mystery, neutral",
  "objective": "เป้าหมายเฉพาะหน้าของฉากเปิดรอบนี้",
  "openingNarration": "บทบรรยายและบทสนทนาเปิดฉากภาษาไทย 2-3 ย่อหน้า ใช้ *...* บรรยายและ \\"...\\" สำหรับบทสนทนา เปิดจังหวะให้ผู้เล่นตอบโต้ต่อ",
  "suggestedActions": [
    { "emoji": "🔥", "emotionTag": "ดุดัน · พร้อมปะทะ", "emotionTone": "action", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "str" },
    { "emoji": "🔍", "emotionTag": "สุขุม · วิเคราะห์", "emotionTone": "mystery", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "int" },
    { "emoji": "💬", "emotionTag": "อ่อนโยน · เปิดใจ", "emotionTone": "warm", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "cha" }
  ]
}`;

      const result = await generateFreeAiText({
        settings,
        depth: 'medium',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      if (!parsed || !parsed.openingNarration) {
        return res.status(502).json({ error: 'AI ไม่สามารถสร้างฉากเปิดเรื่องได้ กรุณาลองอีกครั้ง' });
      }

      res.json({
        opening: {
          ...parsed,
          engineLabel:
            result.provider === 'gemini'
              ? `DYNAMIC OPENING · ${result.modelUsed.toUpperCase()}`
              : 'DYNAMIC OPENING · FREE AI',
        },
      });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  app.post('/api/gemini/turn', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const ctx = buildTurnPromptContext((req.body || {}) as Record<string, unknown>);
      if (!ctx.userInput || !ctx.session.world) {
        return res.status(400).json({ error: 'ข้อมูลการส่งข้อความไม่ครบถ้วน' });
      }

      const result = await generateFreeAiText({
        settings: ctx.settings,
        depth: 'medium',
        systemInstruction: ctx.jsonSystemInstruction,
        prompt: ctx.jsonPrompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      if (!parsed || !parsed.narration) {
        return res.status(502).json({ error: 'AI ไม่สามารถสร้างตอนต่อไปได้ กรุณาลองอีกครั้ง' });
      }

      const engineLabel =
        result.provider === 'gemini'
          ? `GEMINI · ${result.modelUsed.toUpperCase()}`
          : 'FREE AI · INTERACTIVE';

      res.json({
        turnResult: sanitizeServerTurnResult(
          parsed,
          engineLabel,
          Number(ctx.session.tension) || 35,
        ),
      });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  app.post('/api/gemini/turn-stream', async (req, res) => {
    const ac = createRequestAbortController(res);
    const ctx = buildTurnPromptContext((req.body || {}) as Record<string, unknown>);
    if (!ctx.userInput || !ctx.session.world) {
      return res.status(400).json({ error: 'ข้อมูลการส่งข้อความไม่ครบถ้วน' });
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendSse = (event: string, data: unknown) => {
      if (res.writableEnded || ac.signal.aborted) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const mode = resolveFreeAiMode(ctx.settings?.freeAiMode);
    const model = resolveFreeModel(ctx.settings?.geminiModel);
    const effectiveDepth = resolveAiThinkingDepth(ctx.settings?.aiThinkingDepth, 'medium');

    const finalizeTurnResult = (
      parsed: Record<string, unknown>,
      engineLabel: string,
    ): Record<string, unknown> =>
      sanitizeServerTurnResult(parsed, engineLabel, Number(ctx.session.tension) || 35);

    const runCommunityFallbackStream = async (shouldReset = false) => {
      sendSse('status', {
        stage: 'fallback',
        provider: 'community',
        reset: shouldReset,
      });
      const text = await callPollinationsText(
        ctx.jsonSystemInstruction,
        ctx.jsonPrompt,
        true,
        { maxRetries: 1, timeoutMs: 14000, signal: ac.signal },
      );
      const parsed = parseDelimitedTurnOutput(text);
      if (!parsed || typeof parsed.narration !== 'string' || !parsed.narration.trim()) {
        throw new Error('POLLINATIONS_INVALID_TURN_OUTPUT');
      }
      const narration = parsed.narration;
      const chunkSize = 36;
      for (let i = 0; i < narration.length; i += chunkSize) {
        if (ac.signal.aborted || res.writableEnded) return;
        sendSse('chunk', { text: narration.slice(i, i + chunkSize) });
      }
      sendSse('done', {
        turnResult: finalizeTurnResult(parsed, 'FREE AI · STREAM'),
      });
    };

    const runGeminiStreamOnce = async (
      targetModel: string,
      targetDepth: 'high' | 'medium' | 'low',
      shouldResetFirst = false,
    ): Promise<{ emittedAny: boolean }> => {
      const rawKey = process.env.GEMINI_API_KEY?.trim() || '';
      if (!rawKey) {
        throw new Error('MISSING_GEMINI_API_KEY');
      }
      if (mode === 'hybrid' && isGeminiTemporarilyBlocked(rawKey)) {
        throw new Error('FREE_TIER_CACHED_BYPASS');
      }

      if (shouldResetFirst) {
        sendSse('status', {
          stage: 'connecting',
          provider: 'gemini',
          reset: true,
        });
      }

      const ai = getAiClient();
      const firstChunkMs =
        targetDepth === 'high' ? 22000 : targetModel === 'gemini-3.1-flash-lite' ? 14000 : GEMINI_STREAM_FIRST_CHUNK_MS;
      const totalMs =
        targetDepth === 'high' ? 42000 : targetModel === 'gemini-3.1-flash-lite' ? 26000 : GEMINI_STREAM_TOTAL_MS;

      const streamAc = new AbortController();
      const onExternalAbort = () => streamAc.abort(ac.signal.reason);
      ac.signal.addEventListener('abort', onExternalAbort, { once: true });

      let receivedFirstChunk = false;
      let emittedLength = 0;

      const firstChunkTimer = setTimeout(() => {
        if (!receivedFirstChunk) {
          streamAc.abort(new Error(`GEMINI_TIMEOUT_FIRST_CHUNK_${firstChunkMs}MS`));
        }
      }, firstChunkMs);

      const totalTimer = setTimeout(() => {
        streamAc.abort(new Error(`GEMINI_TIMEOUT_TOTAL_${totalMs}MS`));
      }, totalMs);

      try {
        const streamResp = await withTimeoutAndAbort(
          () =>
            ai.models.generateContentStream({
              model: targetModel,
              contents: ctx.streamPrompt,
              config: {
                systemInstruction: ctx.streamSystemInstruction,
                thinkingConfig: {
                  thinkingLevel: resolveThinkingLevel(targetModel, targetDepth),
                },
                abortSignal: streamAc.signal,
              },
            }),
          firstChunkMs,
          streamAc.signal,
          'GEMINI_TIMEOUT',
        );

        let rawAccumulated = '';
        for await (const chunk of streamResp) {
          if (streamAc.signal.aborted) {
            throw streamAc.signal.reason instanceof Error
              ? streamAc.signal.reason
              : new Error('GEMINI_TIMEOUT_STREAM');
          }
          const delta = chunk.text || '';
          if (!delta) continue;

          if (!receivedFirstChunk) {
            receivedFirstChunk = true;
            clearTimeout(firstChunkTimer);
            sendSse('status', { stage: 'streaming', provider: 'gemini' });
          }

          rawAccumulated += delta;
          const { visibleNarration } = extractStreamableNarration(rawAccumulated);
          if (visibleNarration.length > emittedLength) {
            sendSse('chunk', { text: visibleNarration.slice(emittedLength) });
            emittedLength = visibleNarration.length;
          }
        }

        const parsed = parseDelimitedTurnOutput(rawAccumulated);
        if (!parsed || typeof parsed.narration !== 'string' || !parsed.narration.trim()) {
          throw new Error('EMPTY_OR_INVALID_STREAM_OUTPUT');
        }

        const fullNarration = parsed.narration;
        if (fullNarration.length > emittedLength) {
          sendSse('chunk', { text: fullNarration.slice(emittedLength) });
        }

        sendSse('done', {
          turnResult: finalizeTurnResult(parsed, `GEMINI · ${targetModel.toUpperCase()}`),
        });
        return { emittedAny: emittedLength > 0 };
      } catch (err) {
        if (isGeminiPermanentKeyError(err) && rawKey) {
          markGeminiKeyBlocked(rawKey);
        }
        const wrapped =
          streamAc.signal.aborted && !isClientAbortedError(err, ac.signal)
            ? streamAc.signal.reason instanceof Error
              ? streamAc.signal.reason
              : err
            : err;
        (wrapped as { __emittedAny?: boolean }).__emittedAny = emittedLength > 0;
        throw wrapped;
      } finally {
        clearTimeout(firstChunkTimer);
        clearTimeout(totalTimer);
        ac.signal.removeEventListener('abort', onExternalAbort);
      }
    };

    const runGeminiStream = async (
      targetModel: string,
      targetDepth: 'high' | 'medium' | 'low',
      shouldResetFirst = false,
      maxTransientRetries = 1,
    ): Promise<{ emittedAny: boolean }> => {
      let lastErr: unknown;
      for (let attempt = 0; attempt <= maxTransientRetries; attempt++) {
        try {
          return await runGeminiStreamOnce(
            targetModel,
            targetDepth,
            attempt === 0 ? shouldResetFirst : false,
          );
        } catch (err) {
          lastErr = err;
          const emittedAny = Boolean((err as { __emittedAny?: boolean })?.__emittedAny);
          if (
            emittedAny ||
            isClientAbortedError(err, ac.signal) ||
            isGeminiPermanentKeyError(err) ||
            !isTransientAiError(err) ||
            attempt >= maxTransientRetries
          ) {
            throw err;
          }
          await sleepWithAbort(computeRetryDelayMs(attempt, 900, 250), ac.signal);
        }
      }
      throw lastErr;
    };

    const runGeminiStreamWithFallback = async () => {
      try {
        return await runGeminiStream(model, effectiveDepth, false, 1);
      } catch (err) {
        if (
          isClientAbortedError(err, ac.signal) ||
          isGeminiPermanentKeyError(err) ||
          model === 'gemini-3.1-flash-lite'
        ) {
          throw err;
        }
        const msg = err instanceof Error ? err.message : String(err || '');
        if (msg === 'FREE_TIER_CACHED_BYPASS') {
          throw err;
        }
        const emittedAny = Boolean((err as { __emittedAny?: boolean })?.__emittedAny);
        console.log(
          `[Novus Luminum Stream Secondary] Fallback to gemini-3.1-flash-lite (${formatAiErrorSummary(err)})`,
        );
        try {
          return await runGeminiStream('gemini-3.1-flash-lite', 'low', emittedAny, 1);
        } catch (secondaryErr) {
          if (emittedAny && !(secondaryErr as { __emittedAny?: boolean })?.__emittedAny) {
            (secondaryErr as { __emittedAny?: boolean }).__emittedAny = true;
          }
          throw secondaryErr;
        }
      }
    };

    try {
      sendSse('status', {
        stage: 'connecting',
        provider: mode === 'community' ? 'community' : 'gemini',
      });

      if (mode === 'community') {
        await runCommunityFallbackStream(false);
        return res.end();
      }

      if (mode === 'gemini') {
        await runGeminiStreamWithFallback();
        return res.end();
      }

      // Hybrid mode: stream Gemini first (with flash-lite fast secondary), seamlessly fail over to backup AI on error/timeout
      try {
        await runGeminiStreamWithFallback();
      } catch (err) {
        if (isClientAbortedError(err, ac.signal)) {
          return res.end();
        }
        const msg = err instanceof Error ? err.message : String(err || '');
        const emittedAny = Boolean((err as { __emittedAny?: boolean })?.__emittedAny);
        if (msg === 'FREE_TIER_CACHED_BYPASS' || isGeminiFallbackEligibleError(err, ac.signal)) {
          console.log(
            `[Novus Luminum Stream Failover] Gemini -> Community AI (${formatAiErrorSummary(err)})`,
          );
          await runCommunityFallbackStream(emittedAny);
        } else {
          throw err;
        }
      }
      res.end();
    } catch (err) {
      if (isClientAbortedError(err, ac.signal) || res.writableEnded) {
        if (!res.writableEnded) res.end();
        return;
      }
      const payload = resolveApiErrorPayload(err);
      console.error('[Novus Luminum Stream Error]', payload.code, payload.detail || payload.error);
      sendSse('error', payload);
      res.end();
    }
  });

  app.post('/api/gemini/episode-recap', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const session = (body.session || {}) as Record<string, unknown>;
      const settings = (body.settings || {}) as Record<string, unknown>;

      if (!session.world) {
        return res.status(400).json({ error: 'ไม่พบข้อมูลเซสชันสำหรับสรุปตอน' });
      }

      const world = session.world as Record<string, unknown>;
      const cast = Array.isArray(session.cast) ? (session.cast as Array<Record<string, unknown>>) : [];
      const messages = Array.isArray(session.messages)
        ? (session.messages as Array<Record<string, unknown>>)
        : [];
      const recentTurns = messages
        .slice(-8)
        .map((m) => `${m.sender === 'player' ? 'ผู้เล่น:' : 'เรื่องราว:'} ${m.text}`)
        .join('\n');

      const comp = cast[0];
      const prompt = `คุณคือผู้กำกับอนิเมะที่กำลังสรุปจบ Episode ${session.episodeNumber || 1} (ARC ${session.arcNumber || 1}) ของเรื่อง "${world.title}"
ข้อมูลประกอบ:
- สถานที่ล่าสุด: ${session.location}
- เป้าหมาย: ${session.objective}
- ความสัมพันธ์คู่บทบาท: ${comp ? `${comp.name} (${comp.relationshipTier}, ${comp.affinity}%)` : 'ฉายเดี่ยว'}
- เหตุการณ์ในตอนนี้:
${recentTurns}

จงสร้างสรุปจบตอนสไตล์อนิเมะพร้อม "ตัวอย่างตอนต่อไป (Next Episode Preview)" เป็น JSON เท่านั้น:
{
  "title": "ชื่อตอนอนิเมะที่น่าจดจำ (ภาษาไทย 4-8 คำ)",
  "recapBullets": ["จุดเปลี่ยนสำคัญ 1", "จุดเปลี่ยนสำคัญ 2", "จุดเปลี่ยนสำคัญ 3"],
  "affinityHighlight": "สรุปพัฒนาการความสัมพันธ์ในตอนนี้ 1 ประโยค",
  "nextEpisodeHook": "ตัวอย่างตอนต่อไป 1-2 ประโยคที่ทิ้งปมชวนติดตาม"
}`;

      const result = await generateFreeAiText({
        settings,
        depth: 'medium',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      if (!parsed || !parsed.title) {
        return res.status(502).json({ error: 'ไม่สามารถสรุปจบตอนได้ กรุณาลองอีกครั้ง' });
      }

      res.json({ recap: parsed });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  app.post('/api/gemini/suggestions', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const session = (body.session || {}) as Record<string, unknown>;
      const settings = (body.settings || {}) as Record<string, unknown>;

      if (!session.world) {
        return res.status(400).json({ error: 'ไม่พบข้อมูลเซสชัน' });
      }

      const world = session.world as Record<string, unknown>;
      const messages = Array.isArray(session.messages)
        ? (session.messages as Array<Record<string, unknown>>)
        : [];
      const lastScene = messages.slice(-2).map((m) => m.text).join('\n');

      const prompt = `สร้างทางเลือกการกระทำถัดไป 3 ข้อที่แตกต่างกันชัดเจนและสื่ออารมณ์เฉพาะตัว (เช่น ดุดัน/รุก, สุขุม/วิเคราะห์, อ่อนโยน/เจรจา, เจ้าเล่ห์/ต่อรอง) สำหรับเกมสวมบทบาทอนิเมะภาษาไทย
โลก: ${world.title} (${world.genre})
สถานที่: ${session.location}
เป้าหมาย: ${session.objective}
เหตุการณ์ล่าสุด:
${lastScene}

ตอบเป็น JSON เท่านั้น:
{
  "suggestedActions": [
    { "emoji": "🔥", "emotionTag": "ดุดัน · พร้อมปะทะ", "emotionTone": "action", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "str" },
    { "emoji": "🔍", "emotionTag": "สุขุม · วิเคราะห์", "emotionTone": "mystery", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "int" },
    { "emoji": "💬", "emotionTag": "อ่อนโยน · เจรจา", "emotionTone": "warm", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "cha" }
  ]
}`;

      const result = await generateFreeAiText({
        settings: { ...settings, aiThinkingDepth: 'fast' },
        depth: 'low',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      const list = Array.isArray(parsed?.suggestedActions)
        ? (parsed.suggestedActions as unknown[]).slice(0, 3)
        : [];

      if (list.length === 0) {
        return res.status(502).json({ error: 'ไม่สามารถสร้างทางเลือกใหม่ได้' });
      }
      res.json({ suggestedActions: list });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  app.post('/api/gemini/summarize-memory', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const session = (body.session || {}) as Record<string, unknown>;
      const settings = (body.settings || {}) as Record<string, unknown>;

      if (!session.world) {
        return res.status(400).json({ error: 'ไม่พบข้อมูลเซสชันสำหรับสรุปความทรงจำ' });
      }

      const world = session.world as Record<string, unknown>;
      const memories = Array.isArray(session.memories) ? (session.memories as string[]) : [];
      const messages = Array.isArray(session.messages)
        ? (session.messages as Array<Record<string, unknown>>)
        : [];

      const sourceLines = [
        ...memories.slice(-8).map((m) => `- ${m}`),
        ...messages.slice(-6).map((m) => `${m.sender === 'player' ? 'ผู้เล่น:' : 'เรื่องราว:'} ${String(m.text || '').slice(0, 200)}`),
      ].join('\n');

      const prompt = `สรุปเหตุการณ์สำคัญจากบันทึกต่อไปนี้ของเรื่อง "${world.title}" ให้เป็นความทรงจำระยะยาวที่กระชับ ชัดเจน และเก็บปมสำคัญทั้งหมดไว้ใน 1-2 ประโยคภาษาไทย (ความยาวไม่เกิน 220 ตัวอักษร):
${sourceLines}

ตอบเป็น JSON เท่านั้น:
{ "summary": "สรุปความทรงจำสำคัญ 1-2 ประโยค" }`;

      const result = await generateFreeAiText({
        settings: { ...settings, aiThinkingDepth: 'fast' },
        depth: 'low',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      const summary = String(parsed?.summary || '').trim();
      if (!summary) {
        return res.status(502).json({ error: 'ไม่สามารถสรุปความทรงจำได้ กรุณาลองใหม่' });
      }
      res.json({ summary });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  function sanitizeSvgMarkup(raw: string, fallbackWidth: number, fallbackHeight: number): string | null {
    if (!raw) return null;
    let source = raw.trim();
    if (source.startsWith('{')) {
      const maybeJson = extractJsonObject(source);
      if (maybeJson && typeof maybeJson.svg === 'string') {
        source = maybeJson.svg;
      }
    }
    let match = source.match(/<svg[\s\S]*?<\/svg>/i);
    if (!match) {
      const openIdx = source.search(/<svg[\s>]/i);
      if (openIdx === -1) return null;
      const partial = source.slice(openIdx);
      const lastTagEnd = partial.lastIndexOf('>');
      if (lastTagEnd === -1) return null;
      match = [`${partial.slice(0, lastTagEnd + 1)}</svg>`];
    }
    let svg = match[0]
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<(iframe|object|embed|link|meta)[\s\S]*?>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
      .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/data:text\/html/gi, '');

    if (!/xmlns\s*=/.test(svg)) {
      svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if (!/viewBox\s*=/.test(svg)) {
      svg = svg.replace('<svg', `<svg viewBox="0 0 ${fallbackWidth} ${fallbackHeight}"`);
    }
    return svg;
  }

  // Zero-cost portrait endpoint: delegates to curated high-res anime portraits without invoking paid image models
  app.post('/api/gemini/portrait', (_req, res) => {
    res.json({
      imageUrl: null,
      fallbackRequired: true,
      provider: 'curated-anime',
    });
  });

  app.post('/api/gemini/scene-cg', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const title = String(body.title || 'Anime World').trim().slice(0, 100);
      const genre = String(body.genre || 'Anime Fantasy').slice(0, 120);
      const location = String(body.location || '').slice(0, 160);
      const mood = String(body.mood || '').slice(0, 60);
      const narration = String(body.narration || '').slice(0, 450);
      const settings = (body.settings || {}) as Record<string, unknown>;

      const svgPrompt = `You are a cinematic anime background & Event CG illustrator.
Create a widescreen 16:9 atmospheric anime background / Event CG illustration as pure SVG (<svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">...</svg>) for this scene:
- Story Title: ${title}
- Genre: ${genre}
- Location: ${location}
- Mood / Lighting: ${mood}
- Scene Moment: ${narration}

Visual requirements:
1. Layered depth: sky gradient with moon/sun/neon glow, atmospheric mist/bokeh particles, midground architecture or landscape silhouettes, foreground framing elements, dramatic anime lighting shafts.
2. Keep geometry clean and concise (14-24 vector shapes/paths) and ensure the closing </svg> tag is present.
3. Output ONLY valid standalone <svg> markup with <defs> gradients. No <text>, no <script>, no markdown fences.`;

      const result = await generateFreeAiText({
        settings: { ...settings, aiThinkingDepth: 'fast' },
        depth: 'low',
        systemInstruction: 'Output ONLY valid standalone <svg>...</svg> markup. Do not include markdown fences or prose.',
        prompt: svgPrompt,
        jsonMode: false,
        signal: ac.signal,
      });

      const cleanSvg = sanitizeSvgMarkup(result.text, 800, 450);
      if (!cleanSvg) {
        return res.status(502).json({ error: 'ไม่สามารถวาดฉาก CG ด้วย AI ได้ในขณะนี้ กรุณาลองใหม่' });
      }

      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleanSvg)}`;
      res.json({ imageUrl: dataUrl, provider: result.provider });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  app.post('/api/gemini/map-scout', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const session = (body.session || {}) as Record<string, unknown>;
      const fromNode = (body.fromNode || {}) as Record<string, unknown>;
      const settings = (body.settings || {}) as Record<string, unknown>;

      if (!session.world) {
        return res.status(400).json({ error: 'ไม่พบข้อมูลเซสชันสำหรับสำรวจแผนที่' });
      }

      const world = session.world as Record<string, unknown>;
      const mapState = (session.map || {}) as Record<string, unknown>;
      const existingNames = Array.isArray(mapState.nodes)
        ? (mapState.nodes as Array<Record<string, unknown>>).map((n) => String(n.name || '')).filter(Boolean)
        : [];

      const prompt = `คุณคือผู้ออกแบบแผนที่โลก (World Atlas Architect) สำหรับเกมอนิเมะ RPG "${world.title}"
ข้อมูลโลก:
- แนวเรื่อง: ${world.genre}
- กฎ/ขอบเขตโลก: ${world.worldBoundaries || world.worldRules}
- พื้นที่ต้นทางที่กำลังสำรวจ: ${fromNode.name || session.location} (${fromNode.type || 'hub'})
- สถานที่ที่มีอยู่แล้วบนแผนที่ (ห้ามตั้งชื่อซ้ำ): ${existingNames.join(', ') || 'ไม่มี'}

จงออกแบบ "พื้นที่เชื่อมโยงแห่งใหม่ 1 แห่ง" ที่อยู่ถัดจาก "${fromNode.name || session.location}" และสอดคล้องกับโลกนี้เป็น JSON เท่านั้น:
{
  "name": "ชื่อสถานที่ใหม่ภาษาไทยที่น่าค้นหา (3-7 คำ)",
  "type": "เลือก 1 ค่า: hub, danger, mystery, sanctuary",
  "sceneKey": "เลือก 1 ค่าที่เข้ากับบรรยากาศ: isekai_plaza, hunter_rooftop, royal_palace, cyberpunk_bar, mystic_shrine",
  "description": "บรรยายบรรยากาศและจุดเด่นของพื้นที่นี้ 1-2 ประโยค",
  "dangerLevel": 3,
  "hook": "เบาะแสหรือข่าวลือสั้นๆ ที่ชวนให้เดินทางไปสำรวจ 1 ประโยค"
}`;

      const result = await generateFreeAiText({
        settings: { ...settings, aiThinkingDepth: 'fast' },
        depth: 'low',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      if (!parsed || !parsed.name) {
        return res.status(502).json({ error: 'ไม่สามารถสำรวจพื้นที่ใหม่ได้ กรุณาลองอีกครั้ง' });
      }

      const validTypes = new Set(['hub', 'danger', 'mystery', 'sanctuary']);
      const nodeType = validTypes.has(String(parsed.type)) ? String(parsed.type) : 'mystery';
      const sceneKey = ALLOWED_SCENE_KEYS.has(String(parsed.sceneKey))
        ? String(parsed.sceneKey)
        : 'mystic_shrine';
      const dangerNum =
        typeof parsed.dangerLevel === 'number'
          ? Math.max(1, Math.min(5, Math.round(parsed.dangerLevel)))
          : 3;

      res.json({
        scouted: {
          name: String(parsed.name).trim(),
          type: nodeType,
          sceneKey,
          description: String(parsed.description || '').trim(),
          dangerLevel: dangerNum,
          hook: String(parsed.hook || '').trim(),
        },
      });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return { accept: noop, acceptExports: noop, dispose: noop, prune: noop, invalidate: noop, on: noop, off: noop, send: noop, data: {} };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.get('/favicon.ico', (_req, res) => res.status(204).end());
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Novus Luminum studio server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
