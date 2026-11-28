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
  attachRetryAfterHint,
  computeRetryDelayMs,
  formatAiErrorSummary,
  isClientAbortedError,
  isFreeTierUnavailableError,
  isGeminiPermanentKeyError,
  isModelUnavailableError,
  isQuotaExhaustedError,
  isTimeoutError,
  isTransientAiError,
  parseRetryAfterHeaderValue,
  parseRetryAfterMs,
  resolveApiErrorPayload,
} from './src/utils/aiErrorUtils.ts';
import {
  ALLOWED_FREE_MODELS,
  DEFAULT_FREE_MODEL,
  FREE_MODEL_CATALOG,
  FREE_PROVIDER_ORDER,
  FREE_PROVIDER_SPECS,
  buildFreeModelAttemptOrder,
  clearAllProviderCooldowns,
  extractOpenAiSseDelta,
  filterDiscoveredChatModels,
  getConfiguredProviders,
  getDynamicFreeModelSpec,
  getFreeModelSpec,
  getGeminiQuotaCooldownInfo,
  getKeyFingerprint,
  getMinimumActiveCooldownInfo,
  getProviderApiKey,
  getProviderPacingDelayMs,
  getProviderStatuses,
  isModelCooldownActive,
  isProviderCooldownActive,
  isProviderKeyBlocked,
  isProviderWideQuotaError,
  markAdaptiveModelCooldown,
  markAdaptiveProviderCooldown,
  markModelCooldown,
  markProviderAttempted,
  markProviderCooldown,
  markProviderKeyBlocked,
  resetModelStrike,
  resetProviderStrike,
  resolveEmptyAttemptsErrorCode,
  resolveFreeAiMode,
  type AiProviderId,
  type FreeModelAttempt,
} from './src/utils/aiFailover.ts';
import {
  ALLOWED_SCENE_KEYS,
  buildDialogueDirectives,
  buildTurnPromptContext,
  getVoiceToneDirective,
  sanitizeServerTurnResult,
  VOICE_TONE_DIRECTIVES,
} from './src/utils/aiPromptBuilder.ts';
import {
  getWorldScaleLabelThai,
  normalizeAdultProfile,
  resolveEffectiveAdultProfile,
} from './src/utils/adultContent.ts';
import {
  buildCrossPowerSummary,
  buildPowerSynergyDirectorBlock,
  synthesizeGenreCohesion,
} from './src/utils/genrePowerEncyclopedia.ts';
import { normalizeHaremConfig } from './src/utils/haremEngine.ts';
import {
  isPortraitCompatibleWithGender,
  normalizeGenderOption,
  resolveCharacterAnimePortrait,
} from './src/utils/voiceTone.ts';
import type { CustomPowerSpec, WorldScale } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const ALLOWED_EMOTION_KEYS = new Set([
  'blush',
  'warm',
  'angry',
  'action',
  'shock',
  'sad',
  'smirk',
  'mystery',
  'neutral',
]);

const GEMINI_REQUEST_TIMEOUT_MS = 30000;
const PROVIDER_REQUEST_TIMEOUT_MS = 32000;
const SERVER_PROVIDER_MIN_GAP_MS = 1200;
const STREAM_FIRST_CHUNK_MS = 26000;
const STREAM_IDLE_CHUNK_MS = 22000;
const STREAM_TOTAL_MS = 60000;

const OPENING_SCENARIO_SEEDS = [
  'เหตุการณ์ไม่คาดฝันยามค่ำคืนหรือช่วงพลบค่ำที่เปลี่ยนบรรยากาศทันที',
  'การพบเบาะแส วัตถุปริศนา หรือสัญญาณลับที่ไม่ควรมีอยู่ตรงนั้น',
  'การเผชิญหน้าหรือบทสนทนาที่ตึงเครียดท่ามกลางสถานที่สำคัญของโลกนี้',
  'เหตุฉุกเฉินขนาดย่อม สภาพอากาศแปรปรวน หรือความโกลาหลรอบข้างที่บีบให้ต้องตัดสินใจ',
  'จังหวะเงียบสงบก่อนพายุใหญ่ที่มีข่าวลือหรือข้อเสนอสุดอันตรายเข้ามาเกี่ยวข้อง',
  'ความเข้าใจผิด การสะกดรอย หรือการถูกจับตามองจากบุคคลปริศนาในพื้นที่',
  'การถูกดึงเข้าไปพัวพันกับภารกิจลับหรือเหตุการณ์แปลกประหลาดตั้งแต่ก้าวแรก',
  'การพบปะในสถานที่ที่ไม่คาดคิดพร้อมแรงจูงใจแอบแฝงของฝ่ายตรงข้าม',
  'ตลาดมืด การประมูลลับ หรือการต่อรองที่เดิมพันด้วยอิสรภาพและชีวิต',
  'ความผิดปกติจากนอกโลก รอยแยกท้องฟ้า หรือพลังปริศนาที่เพิ่งตื่นขึ้นเฉพาะบุคคล',
];

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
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
      if (isClientAbortedError(err, signal) || isTimeoutError(err) || isQuotaExhaustedError(err)) {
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

function buildEngineLabel(provider: AiProviderId, modelId: string): string {
  const providerSpec = FREE_PROVIDER_SPECS[provider];
  const modelSpec = getDynamicFreeModelSpec(provider, modelId);
  if (provider === 'gemini') {
    return `GEMINI · ${modelId.toUpperCase()}`;
  }
  return `${providerSpec.shortName.toUpperCase()} · ${modelSpec.shortLabel.toUpperCase()}`;
}

function buildOpenAiMessages(prompt: string, systemInstruction?: string) {
  const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
  if (systemInstruction && systemInstruction.trim()) {
    messages.push({ role: 'system', content: systemInstruction.trim() });
  }
  messages.push({ role: 'user', content: prompt });
  return messages;
}

function getOpenAiHeaders(provider: AiProviderId, apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://novus-luminum.local';
    headers['X-Title'] = 'Novus Luminum';
  }
  return headers;
}

async function paceProviderAttempt(provider: AiProviderId, signal?: AbortSignal): Promise<void> {
  const waitMs = getProviderPacingDelayMs(provider, SERVER_PROVIDER_MIN_GAP_MS);
  if (waitMs > 0) {
    await sleepWithAbort(waitMs, signal);
  }
  markProviderAttempted(provider);
}

function recordAttemptFailure(attempt: FreeModelAttempt, err: unknown, apiKey: string): number | undefined {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (isModelUnavailableError(err)) {
    markModelCooldown(attempt.model, `${attempt.model}_UNAVAILABLE`, 15 * 60_000);
    return undefined;
  }
  if (isGeminiPermanentKeyError(err) && apiKey) {
    const freeTierMissing = isFreeTierUnavailableError(err);
    markProviderKeyBlocked(
      attempt.provider,
      apiKey,
      freeTierMissing ? 15 * 60_000 : 10 * 60_000,
      Date.now(),
      freeTierMissing ? 'FREE_TIER_UNAVAILABLE' : 'PERMISSION_DENIED',
    );
    return undefined;
  }
  if (isQuotaExhaustedError(err)) {
    const hintedMs = parseRetryAfterMs(err);
    if (isProviderWideQuotaError(attempt.provider, msg)) {
      const appliedMs = markAdaptiveProviderCooldown(
        attempt.provider,
        `${attempt.provider.toUpperCase()}_QUOTA_429`,
        hintedMs,
      );
      attachRetryAfterHint(err, appliedMs);
      return appliedMs;
    } else {
      const appliedMs = markAdaptiveModelCooldown(
        attempt.model,
        `${attempt.model}_RATE_LIMITED_429`,
        hintedMs,
      );
      attachRetryAfterHint(err, appliedMs);
      return appliedMs;
    }
  }
  if (isTimeoutError(err) || isTransientAiError(err)) {
    markModelCooldown(attempt.model, `${attempt.model}_TRANSIENT_BUSY`, 15_000);
  }
  return undefined;
}

async function callOpenAiCompatibleText(params: {
  attempt: FreeModelAttempt;
  apiKey: string;
  prompt: string;
  systemInstruction?: string;
  jsonMode: boolean;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<{ text: string; provider: AiProviderId; modelUsed: string }> {
  const { attempt, apiKey, prompt, systemInstruction, jsonMode, timeoutMs, signal } = params;
  const endpoint = FREE_PROVIDER_SPECS[attempt.provider].endpoint;

  const invoke = async (useJsonFormat: boolean): Promise<string> => {
    const payload: Record<string, unknown> = {
      model: attempt.model,
      messages: buildOpenAiMessages(prompt, systemInstruction),
      temperature: 0.82,
      stream: false,
    };
    if (useJsonFormat) {
      payload.response_format = { type: 'json_object' };
    }

    const response = await withTimeoutAndAbort(
      (attemptSignal) =>
        fetch(endpoint, {
          method: 'POST',
          headers: getOpenAiHeaders(attempt.provider, apiKey),
          body: JSON.stringify(payload),
          signal: attemptSignal,
        }),
      timeoutMs,
      signal,
      'PROVIDER_TIMEOUT',
    );

    const rawText = await response.text().catch(() => '');
    if (!response.ok) {
      const retryHeaderMs = parseRetryAfterHeaderValue(response.headers.get('retry-after'));
      throw attachRetryAfterHint(
        new Error(`HTTP ${response.status}: ${rawText.slice(0, 500)}`),
        retryHeaderMs,
      );
    }

    let data: {
      choices?: Array<{ message?: { content?: string | null } }>;
      error?: { message?: string; code?: string | number };
    } = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(`INVALID_JSON_FROM_${attempt.provider.toUpperCase()}`);
    }

    if (data.error) {
      throw new Error(
        `HTTP 502: ${data.error.code || ''} ${data.error.message || 'Upstream provider error'}`,
      );
    }

    const content = data?.choices?.[0]?.message?.content || '';
    if (!String(content).trim()) {
      throw new Error(`EMPTY_OUTPUT_FROM_${attempt.provider.toUpperCase()}`);
    }
    return String(content);
  };

  const shouldTryJsonFormat = jsonMode && attempt.spec.supportsJsonFormat;
  try {
    const text = await invoke(shouldTryJsonFormat);
    return { text, provider: attempt.provider, modelUsed: attempt.model };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (shouldTryJsonFormat && /400/.test(msg) && /response_format|json_object/i.test(msg)) {
      const text = await invoke(false);
      return { text, provider: attempt.provider, modelUsed: attempt.model };
    }
    throw err;
  }
}

const discoveredModelsCache = new Map<string, { until: number; models: string[] }>();

async function discoverProviderChatModels(
  provider: AiProviderId,
  apiKey: string,
  signal?: AbortSignal,
): Promise<string[]> {
  if (provider === 'gemini' || !apiKey) return [];
  const cacheKey = `${provider}:${getKeyFingerprint(apiKey)}`;
  const cached = discoveredModelsCache.get(cacheKey);
  if (cached && Date.now() < cached.until) {
    return cached.models;
  }

  const endpoint = FREE_PROVIDER_SPECS[provider].endpoint;
  if (!endpoint) return [];
  const modelsEndpoint = endpoint.replace(/\/chat\/completions\/?$/, '/models');

  try {
    const res = await withTimeoutAndAbort(
      (reqSignal) =>
        fetch(modelsEndpoint, {
          method: 'GET',
          headers: getOpenAiHeaders(provider, apiKey),
          signal: reqSignal,
        }),
      3500,
      signal,
      'MODELS_DISCOVERY_TIMEOUT',
    );
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as {
      data?: Array<{ id?: string }>;
    } | null;
    const rawIds = Array.isArray(data?.data)
      ? data.data.map((entry) => String(entry?.id || '').trim()).filter(Boolean)
      : [];
    const filtered = filterDiscoveredChatModels(provider, rawIds);
    discoveredModelsCache.set(cacheKey, {
      until: Date.now() + 10 * 60_000,
      models: filtered,
    });
    return filtered;
  } catch {
    return [];
  }
}

async function injectDiscoveredFallbackModels(params: {
  attempts: FreeModelAttempt[];
  failedAttempt: FreeModelAttempt;
  apiKey: string;
  attemptedKeys: Set<string>;
  discoveredProviders: Set<AiProviderId>;
  signal?: AbortSignal;
}) {
  const { attempts, failedAttempt, apiKey, attemptedKeys, discoveredProviders, signal } = params;
  if (failedAttempt.provider === 'gemini' || discoveredProviders.has(failedAttempt.provider)) {
    return;
  }
  discoveredProviders.add(failedAttempt.provider);
  const liveModels = await discoverProviderChatModels(failedAttempt.provider, apiKey, signal);
  const existingKeys = new Set(attempts.map((a) => `${a.provider}:${a.model}`));
  let added = 0;
  for (const modelId of liveModels) {
    const key = `${failedAttempt.provider}:${modelId}`;
    if (existingKeys.has(key) || attemptedKeys.has(key) || isModelCooldownActive(modelId)) {
      continue;
    }
    existingKeys.add(key);
    attempts.push({
      provider: failedAttempt.provider,
      model: modelId,
      spec: getDynamicFreeModelSpec(failedAttempt.provider, modelId),
      isPrimary: false,
    });
    added += 1;
    if (added >= 3) break;
  }
}

async function generateFreeAiText(params: {
  settings: Record<string, unknown>;
  depth: 'high' | 'medium' | 'low';
  prompt: string;
  systemInstruction?: string;
  jsonMode: boolean;
  signal?: AbortSignal;
}): Promise<{ text: string; provider: AiProviderId; modelUsed: string }> {
  const mode = resolveFreeAiMode(params.settings?.freeAiMode);

  const configured = getConfiguredProviders();
  if (configured.length === 0) {
    throw new Error('NO_CONFIGURED_AI_PROVIDERS');
  }

  const attempts = buildFreeModelAttemptOrder({
    mode,
    preferredModel: params.settings?.geminiModel,
  });
  if (attempts.length === 0) {
    throw new Error(resolveEmptyAttemptsErrorCode({ mode }));
  }

  const effectiveDepth = resolveAiThinkingDepth(params.settings?.aiThinkingDepth, params.depth);
  const timeoutMs = effectiveDepth === 'high' ? 32000 : PROVIDER_REQUEST_TIMEOUT_MS;
  const attemptedKeys = new Set<string>();
  const discoveredProviders = new Set<AiProviderId>();
  let lastError: unknown;

  for (let i = 0; i < attempts.length; i += 1) {
    if (params.signal?.aborted) {
      throw new Error('CLIENT_ABORTED');
    }
    const attempt = attempts[i];
    const apiKey = getProviderApiKey(attempt.provider);
    if (
      !apiKey ||
      isProviderKeyBlocked(attempt.provider, apiKey) ||
      isProviderCooldownActive(attempt.provider) ||
      isModelCooldownActive(attempt.model)
    ) {
      continue;
    }
    attemptedKeys.add(`${attempt.provider}:${attempt.model}`);

    const hasReadyFallback = attempts.slice(i + 1).some((candidate) => {
      const cKey = getProviderApiKey(candidate.provider);
      return (
        Boolean(cKey) &&
        !isProviderKeyBlocked(candidate.provider, cKey) &&
        !isProviderCooldownActive(candidate.provider) &&
        !isModelCooldownActive(candidate.model)
      );
    });

    try {
      await paceProviderAttempt(attempt.provider, params.signal);

      if (attempt.provider === 'gemini') {
        const ai = getAiClient();
        const config: Record<string, unknown> = {
          thinkingConfig: { thinkingLevel: resolveThinkingLevel(attempt.model, effectiveDepth) },
        };
        if (params.jsonMode) config.responseMimeType = 'application/json';
        if (params.systemInstruction) config.systemInstruction = params.systemInstruction;

        const response = await generateContentWithRetry(
          ai,
          {
            model: attempt.model,
            contents: params.prompt,
            config,
          },
          { maxRetries: hasReadyFallback ? 0 : 1, timeoutMs, signal: params.signal },
        );
        const text = response.text || '';
        if (!text.trim()) {
          throw new Error('EMPTY_OUTPUT_FROM_GEMINI');
        }
        resetProviderStrike('gemini');
        resetModelStrike(attempt.model);
        return {
          text,
          provider: 'gemini',
          modelUsed: attempt.model,
        };
      }

      const openAiResult = await callOpenAiCompatibleText({
        attempt,
        apiKey,
        prompt: params.prompt,
        systemInstruction: params.systemInstruction,
        jsonMode: params.jsonMode,
        timeoutMs: attempt.spec.isReasoningModel ? Math.max(timeoutMs, 34000) : timeoutMs,
        signal: params.signal,
      });
      resetProviderStrike(attempt.provider);
      resetModelStrike(attempt.model);
      return openAiResult;
    } catch (err) {
      lastError = err;
      if (isClientAbortedError(err, params.signal)) {
        throw err;
      }
      recordAttemptFailure(attempt, err, apiKey);
      if (isModelUnavailableError(err)) {
        await injectDiscoveredFallbackModels({
          attempts,
          failedAttempt: attempt,
          apiKey,
          attemptedKeys,
          discoveredProviders,
          signal: params.signal,
        });
      }
      const nextEligible = attempts.slice(i + 1).find((candidate) => {
        const cKey = getProviderApiKey(candidate.provider);
        return (
          Boolean(cKey) &&
          !isProviderKeyBlocked(candidate.provider, cKey) &&
          !isProviderCooldownActive(candidate.provider) &&
          !isModelCooldownActive(candidate.model)
        );
      });
      if (nextEligible) {
        console.log(
          `[Novus Luminum AI Failover] ${attempt.provider}/${attempt.model} -> ${nextEligible.provider}/${nextEligible.model} (${formatAiErrorSummary(err)})`,
        );
      }
    }
  }

  throw lastError || new Error(resolveEmptyAttemptsErrorCode({ mode }));
}

const KEY_CONFIGURATION_NOTICE_CODES = new Set([
  'MISSING_API_KEY',
  'FREE_TIER_UNAVAILABLE',
  'MISSING_OR_INVALID_KEY_SCOPE',
  'INVALID_KEY',
  'PERMISSION_DENIED',
  'MODEL_UNAVAILABLE',
  'RATE_LIMITED',
]);

function buildSynchronizedErrorPayload(err: unknown) {
  const minCooldown = getMinimumActiveCooldownInfo('auto');
  const parsedHint = parseRetryAfterMs(err);
  const effectiveRetryMs = minCooldown.active ? minCooldown.minRemainingMs : parsedHint;
  const effectiveUntil = minCooldown.active ? minCooldown.cooldownUntil : undefined;
  return resolveApiErrorPayload(err, {
    retryAfterMs: effectiveRetryMs,
    cooldownUntil: effectiveUntil,
  });
}

function handleApiError(res: express.Response, err: unknown, signal?: AbortSignal) {
  if (isClientAbortedError(err, signal) || res.writableEnded) {
    if (!res.writableEnded) res.end();
    return;
  }
  const payload = buildSynchronizedErrorPayload(err);
  if (KEY_CONFIGURATION_NOTICE_CODES.has(payload.code)) {
    console.warn('[Novus Luminum AI Notice]', payload.code, payload.detail || payload.error);
  } else {
    console.error('[Novus Luminum AI Error]', payload.code, payload.detail || payload.error);
  }
  return res.status(payload.status).json({
    error: payload.error,
    code: payload.code,
    ...(payload.detail ? { detail: payload.detail } : {}),
    ...(payload.retryAfterMs ? { retryAfterMs: payload.retryAfterMs } : {}),
    ...(payload.cooldownUntil ? { cooldownUntil: payload.cooldownUntil } : {}),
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

  let lastCooldownResetAt = 0;

  app.get('/api/health', (_req, res) => {
    const now = Date.now();
    const cooldown = getGeminiQuotaCooldownInfo(now);
    const minCooldown = getMinimumActiveCooldownInfo('auto', process.env, now);
    const configuredProviders = getConfiguredProviders();
    const providerStatuses = getProviderStatuses(process.env, now);
    res.json({
      ok: true,
      serverNow: now,
      aiConfigured: configuredProviders.length > 0,
      configuredProviders,
      providerStatuses,
      geminiCooldownActive: cooldown.active,
      geminiCooldownRemainingMs: cooldown.remainingMs,
      cooldownUntil: minCooldown.cooldownUntil,
      cooldownRemainingMs: minCooldown.minRemainingMs,
      circuitState: minCooldown.active ? 'open' : 'closed',
      allowedFreeModels: Array.from(ALLOWED_FREE_MODELS),
      freeModels: FREE_MODEL_CATALOG,
      providerOrder: FREE_PROVIDER_ORDER,
      defaultModel: DEFAULT_FREE_MODEL,
    });
  });

  app.post('/api/ai/reset-cooldown', (_req, res) => {
    const now = Date.now();
    if (now - lastCooldownResetAt >= 500) {
      clearAllProviderCooldowns();
      lastCooldownResetAt = now;
    }
    const configuredProviders = getConfiguredProviders();
    const providerStatuses = getProviderStatuses(process.env, now);
    res.json({
      ok: true,
      serverNow: now,
      aiConfigured: configuredProviders.length > 0,
      configuredProviders,
      providerStatuses,
      cooldownUntil: 0,
      cooldownRemainingMs: 0,
      circuitState: 'closed',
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
      const proGender = normalizeGenderOption(String(body.proGender || 'ไม่ระบุ').slice(0, 20));
      const proPortraitUrl = typeof body.proPortraitUrl === 'string' ? body.proPortraitUrl : undefined;
      const proRaceId = String(body.proRaceId || '').trim().slice(0, 60);
      const proRaceName = String(body.proRaceName || 'Human (มนุษย์)').slice(0, 60);
      const rawProTone = String(body.proVoiceTone || 'auto').trim().toLowerCase();
      const proVoiceTone = rawProTone !== 'auto' && VOICE_TONE_DIRECTIVES[rawProTone] ? rawProTone : '';
      const hasCompanion = Boolean(body.hasCompanion);
      const compName = String(body.compName || '').trim().slice(0, 60);
      const compGender = normalizeGenderOption(String(body.compGender || 'หญิง').slice(0, 20));
      const compPortraitUrl = typeof body.compPortraitUrl === 'string' ? body.compPortraitUrl : undefined;
      const rawCompTone = String(body.compVoiceTone || 'auto').trim().toLowerCase();
      const compVoiceTone = rawCompTone !== 'auto' && VOICE_TONE_DIRECTIVES[rawCompTone] ? rawCompTone : '';
      const promptText = String(
        body.promptText || 'โลกอนิเมะแฟนตาซีผจญภัยที่เต็มไปด้วยปริศนาและการตัดสินใจ',
      ).slice(0, 1400);
      const boundaries = String(
        body.boundaries || 'กำหนดธีมหลักและกติกาโลกตามไอเดียผู้เล่น โดยเปิดโอกาสให้เรื่องราวพัฒนาได้หลากหลาย',
      ).slice(0, 800);
      const worldScale = String(body.worldScale || 'kingdom').slice(0, 40) as WorldScale;
      const outerWorldConcept = String(body.outerWorldConcept || '').trim().slice(0, 600);
      const universePrompt = String(body.universePrompt || '').trim().slice(0, 600);
      const powerSpecs: CustomPowerSpec[] = Array.isArray(body.powerSpecs)
        ? (body.powerSpecs as Array<Record<string, unknown>>)
            .filter((s) => s && typeof s === 'object' && String(s.name || '').trim())
            .slice(0, 8)
            .map((s, idx) => ({
              id: String(s.id || `power-${idx + 1}`),
              encyclopediaId:
                typeof s.encyclopediaId === 'string'
                  ? s.encyclopediaId
                  : typeof s.powerId === 'string'
                    ? s.powerId
                    : undefined,
              name: String(s.name).trim().slice(0, 80),
              description: String(s.description || '').trim().slice(0, 500),
              originOrActivation: s.originOrActivation ? String(s.originOrActivation).trim().slice(0, 280) : undefined,
              limitationOrCost: s.limitationOrCost ? String(s.limitationOrCost).trim().slice(0, 280) : undefined,
            }))
        : [];
      const powerTags = Array.isArray(body.powerTags)
        ? body.powerTags.map((p) => String(p).trim()).filter(Boolean).slice(0, 12)
        : powerSpecs.map((p) => p.name);
      const toneTags = Array.isArray(body.toneTags)
        ? body.toneTags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
        : [];
      const sovereignPreset = typeof body.sovereignPreset === 'string' ? body.sovereignPreset : undefined;
      const unboundCreativity = body.unboundCreativity !== false;
      const settings = (body.settings || {}) as Record<string, unknown>;
      const adultProfile = normalizeAdultProfile(
        body.adultProfile as Record<string, unknown> | undefined,
        Boolean((body.adultProfile as Record<string, unknown> | undefined)?.enabled),
      );
      const haremConfig = normalizeHaremConfig(
        body.haremConfig as Record<string, unknown> | undefined,
        Boolean((body.haremConfig as Record<string, unknown> | undefined)?.enabled),
      );
      const powerSummary = buildCrossPowerSummary(powerTags);
      const cohesion = synthesizeGenreCohesion(
        toneTags,
        powerSpecs.length > 0 ? powerSpecs : powerTags,
        worldScale,
      );
      const powerSpecsPrompt =
        powerSpecs.length > 0
          ? `\n- รายละเอียดพลังเฉพาะตัวที่ผู้เล่นกำหนดเอง:\n${powerSpecs
              .map(
                (p, idx) =>
                  `  ${idx + 1}. "${p.name}": ${p.description || 'ตามบริบท'}${p.originOrActivation ? ` | ที่มา/ปลุกพลัง: ${p.originOrActivation}` : ''}${p.limitationOrCost ? ` | ราคา/ขีดจำกัด: ${p.limitationOrCost}` : ''}`,
              )
              .join('\n')}`
          : '';

      const uniqueSeed = Math.floor(Math.random() * 900000) + 100000;
      const scenarioSeed =
        OPENING_SCENARIO_SEEDS[Math.floor(Math.random() * OPENING_SCENARIO_SEEDS.length)];

      const compDirective = hasCompanion
        ? `สร้างตัวละครคู่บทบาทเริ่มต้น 1 คน${compName ? ` โดยใช้ชื่อ "${compName}"` : ' (คิดชื่อที่เข้ากับโลกให้เลย)'}${compGender ? ` เพศ "${compGender}"` : ' (เลือกเพศที่เหมาะสม)'}${compVoiceTone ? ` โทนเสียงพูด (voiceTone) "${compVoiceTone}" (${VOICE_TONE_DIRECTIVES[compVoiceTone]})` : ' พร้อมเลือก voiceTone ที่เข้ากับบุคลิก'} พร้อมออกแบบบทบาท รูปลักษณ์ บุคลิก และอารมณ์เริ่มต้นทั้งหมดให้ครบ`
        : 'ผู้เล่นเลือกเล่นแบบฉายเดี่ยว (Solo Journey) ไม่ต้องสร้างคู่บทบาทเริ่มต้น ให้ companion เป็น null และในฉากเปิดเรื่องตัวเอกต้องเริ่มต้นเพียงลำพัง';
      const haremBuilderDirective = haremConfig.enabled
        ? `\n- โหมดฮาเร็ม (Organic Harem): เปิดใช้งาน (โทน ${haremConfig.tone}) · ตัวเอกค่าเริ่มต้น=${proGender} และสมาชิกคู่บทบาทหญิงจะค่อยๆ พบเจอ/สะสมเพิ่มตามเนื้อเรื่อง (ห้ามยัดฮาเร็มเต็มตั้งแต่ฉากเปิด เริ่มเฉพาะฉายเดี่ยวหรือ 1 คู่หูเริ่มต้นตามที่เลือก)`
        : '';

      const prompt = `คุณคือหัวหน้านักออกแบบโลกและจักรวาลอนิเมะ RPG (AI-First World Architect) [Seed #${uniqueSeed}]
จงออกแบบโลกอนิเมะสวมบทบาทภาษาไทยที่มี Lore ลุ่มลึก ไม่ซ้ำซาก และเปิดกว้างตามข้อมูลของผู้เล่น:
- ไอเดียโลก / Prompt: "${promptText}"
- สเกลโลกที่ต้องการ: ${getWorldScaleLabelThai(worldScale)} (${worldScale})
- แกนผสมผสานแนวเรื่องให้กลมกลืน (Genre Cohesion): ${cohesion.harmonizedSummary} (${cohesion.recommendedToneBalance})
- สิ่งที่อยู่นอกโลก / นอกจักรวาล: ${outerWorldConcept || 'ให้ AI คิดตำนานหรือความจริงนอกขอบโลกที่เข้ากับเรื่อง (หรือระบุว่าโลกตัดขาดอย่างมีเหตุผล)'}
- แนวทางพลัง / ระบบพลังที่ผสม: ${powerTags.length > 0 ? `${powerTags.join(' + ')} (${powerSummary.synergyLabel}: ${powerSummary.synergyConcept})` : 'ออกแบบให้เข้ากับไอเดียโลก (สามารถผสมเวทมนตร์ ลมปราณ พลังอนิเมะ หรือไซไฟได้)'}${powerSpecsPrompt}
- แนวทางเพิ่มเติม / โทนเรื่อง: "${boundaries}"${universePrompt ? `\n- สไตล์จักรวาลที่ผู้เล่นขอ: "${universePrompt}"` : ''}
- อิสระเชิงสร้างสรรค์: ${unboundCreativity ? 'Unbound (เปิดกว้าง ไร้ข้อจำกัด สามารถผสมข้ามแนวหรือขยายสู่มิตินอกโลกได้)' : 'Focused (คุมธีมหลักให้แน่น)'}
- ชื่อตัวเอก (ต้องใช้ชื่อนี้): "${proName}"
- เพศตัวเอก (ต้องใช้เพศนี้และห้ามขัดแย้งในคำบรรยายหรือรูปภาพ): "${proGender}"
- เผ่าพันธุ์ตัวเอก: "${proRaceName}"${proVoiceTone ? `\n- โทนเสียงตัวเอก (ต้องใช้ค่านี้): "${proVoiceTone}" (${VOICE_TONE_DIRECTIVES[proVoiceTone]})` : ''}
- คู่บทบาท: ${compDirective}${haremBuilderDirective}
- แนวทางสถานการณ์เปิดฉากสำหรับรอบนี้: "${scenarioSeed}"
${buildDialogueDirectives(settings, adultProfile.enabled, adultProfile)}

เงื่อนไขสำคัญ:
1. สร้าง "universePrompt" เฉพาะตัวของจักรวาลนี้ (บรรยายน้ำเสียงการเล่าเรื่อง เอกลักษณ์สังคม กฎลึก และบรรยากาศไม่ให้ซ้ำเรื่องอื่น)
2. สร้าง "startingLocationPool" จำนวน 4 สถานที่เริ่มต้นที่หลากหลาย และ "openingHookPool" 4 ปมเริ่มต้นที่ต่างกัน
3. ตัวเอกให้ตั้งค่า "persona" เป็น "รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง" ห้ามกำหนดนิสัยตัวเอกตายตัวก่อนเริ่มเล่น
4. เปิดกว้างด้านเกมการเมือง การทำธุรกิจ การแต่งงานทางการเมือง และการสร้างอาณาจักรให้เชื่อมโยงเข้ากับโลกนี้ได้จริง
5. เขียนฉากเปิดเรื่องภาษาไทย 2-3 ย่อหน้า ใช้ *...* สำหรับบรรยาย และ "..." สำหรับบทสนทนา

ตอบเป็น JSON เท่านั้น:
{
  "title": "ชื่อโลก/ชื่อเรื่องอนิเมะที่น่าดึงดูด",
  "synopsis": "เรื่องย่อชวนติดตาม 1-2 ประโยคสำหรับหน้า Story Card",
  "tropeCategory": "เลือก 1 ค่าจาก: isekai, action, rofan, scifi",
  "coverKey": "เลือก 1 ค่าที่เข้ากับฉากที่สุดจาก: isekai_plaza, hunter_rooftop, royal_palace, cyberpunk_bar, mystic_shrine",
  "genre": "แนวเรื่องสั้นๆ คั่นด้วย •",
  "worldScale": "${worldScale}",
  "outerWorldConcept": "คำอธิบายสิ่งที่อยู่นอกโลก/เบื้องหลังมิติของเรื่องนี้ 1-2 ประโยค",
  "universePrompt": "คำสั่งบรรยายอัตลักษณ์ น้ำเสียงการเล่าเรื่อง และโครงสร้างเฉพาะของจักรวาลนี้ 2-3 ประโยค",
  "worldRules": "กฎของโลกและบรรยากาศ 1-2 ประโยค",
  "worldBoundaries": "แนวทางหรือจุดยึดหลักของโลกนี้",
  "powerSystem": "ระบบพลังหรือการผสมผสานศาสตร์พลังของโลกนี้",
  "location": "สถานที่เปิดฉากรอบแรก",
  "startingLocationPool": ["สถานที่เปิดทางเลือก 1", "สถานที่เปิดทางเลือก 2", "สถานที่เปิดทางเลือก 3", "สถานที่เปิดทางเลือก 4"],
  "openingHookPool": ["ปมเหตุการณ์เริ่มต้น 1", "ปมเหตุการณ์เริ่มต้น 2", "ปมเหตุการณ์เริ่มต้น 3", "ปมเหตุการณ์เริ่มต้น 4"],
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
      const validProPortrait =
        proPortraitUrl && isPortraitCompatibleWithGender(proPortraitUrl, proGender)
          ? proPortraitUrl
          : resolveCharacterAnimePortrait({
              name: proName,
              gender: proGender,
              role: String(rawPro.role || ''),
              appearance: String(rawPro.appearance || ''),
              genre: String(parsed.genre || ''),
            });
      parsed.protagonist = {
        ...rawPro,
        name: proName,
        gender: proGender,
        portraitUrl: validProPortrait,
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
        const resolvedCompGender = normalizeGenderOption(compGender || String(rawComp.gender || 'ไม่ระบุ'));
        const validCompPortrait =
          compPortraitUrl &&
          compPortraitUrl !== validProPortrait &&
          isPortraitCompatibleWithGender(compPortraitUrl, resolvedCompGender)
            ? compPortraitUrl
            : resolveCharacterAnimePortrait({
                name: compName || String(rawComp.name || 'คู่หูนิรนาม'),
                gender: resolvedCompGender,
                role: String(rawComp.role || ''),
                appearance: String(rawComp.appearance || ''),
                genre: String(parsed.genre || ''),
                excludeUrls: [validProPortrait],
              });
        parsed.companion = {
          ...rawComp,
          name: compName || String(rawComp.name || 'คู่หูนิรนาม'),
          gender: resolvedCompGender,
          portraitUrl: validCompPortrait,
          voiceTone: resolvedCompTone,
        };
      } else {
        parsed.companion = null;
      }

      parsed.worldScale = parsed.worldScale || worldScale;
      parsed.outerWorldConcept = parsed.outerWorldConcept || outerWorldConcept || undefined;
      parsed.powerTags = powerTags.length > 0 ? powerTags : undefined;
      parsed.powerSpecs = powerSpecs.length > 0 ? powerSpecs : undefined;
      parsed.toneTags = toneTags.length > 0 ? toneTags : undefined;
      parsed.sovereignPreset = sovereignPreset || undefined;
      parsed.genreCohesion = cohesion;
      parsed.unboundCreativity = unboundCreativity;
      parsed.isMature = Boolean(adultProfile.enabled);
      parsed.adultProfile = adultProfile;
      parsed.haremConfig = haremConfig;

      if (!ALLOWED_SCENE_KEYS.has(String(parsed.coverKey))) {
        parsed.coverKey = 'isekai_plaza';
      }

      res.json({ world: parsed, model: result.modelUsed, provider: result.provider });
    } catch (err) {
      handleApiError(res, err, ac.signal);
    }
  });

  app.post('/api/gemini/storyteller-genesis', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const settings = (body.settings || {}) as Record<string, unknown>;
      const input = (body.input || {}) as Record<string, unknown>;
      const promptText = String(input.promptText || '').trim().slice(0, 2400);
      if (!promptText) {
        return res.status(400).json({ error: 'กรุณาพิมพ์บอกเล่าเรื่องราวหรือโลกที่คุณอยากเล่นในแชท' });
      }

      const genres = Array.isArray(input.genres)
        ? input.genres.map((g) => String(g).trim()).filter(Boolean).slice(0, 14)
        : [];
      const worldScale = String(input.worldScale || 'kingdom').slice(0, 40) as WorldScale;
      const outerWorldConcept = String(input.outerWorldConcept || '').trim().slice(0, 600);
      const powerSpecs: CustomPowerSpec[] = Array.isArray(input.powerSpecs)
        ? (input.powerSpecs as Array<Record<string, unknown>>)
            .filter((s) => s && typeof s === 'object' && String(s.name || '').trim())
            .slice(0, 8)
            .map((s, idx) => ({
              id: String(s.id || `power-${idx + 1}`),
              encyclopediaId:
                typeof s.encyclopediaId === 'string'
                  ? s.encyclopediaId
                  : typeof s.powerId === 'string'
                    ? s.powerId
                    : undefined,
              name: String(s.name).trim().slice(0, 80),
              description: String(s.description || '').trim().slice(0, 500),
              originOrActivation: s.originOrActivation ? String(s.originOrActivation).trim().slice(0, 280) : undefined,
              limitationOrCost: s.limitationOrCost ? String(s.limitationOrCost).trim().slice(0, 280) : undefined,
            }))
        : [];
      const powerSystems = Array.isArray(input.powerSystems)
        ? input.powerSystems.map((p) => String(p).trim()).filter(Boolean).slice(0, 14)
        : powerSpecs.map((p) => p.name);
      const sovereignPreset = typeof input.sovereignPreset === 'string' ? input.sovereignPreset : 'noble_house';
      const templateId = typeof input.templateId === 'string' ? input.templateId : undefined;
      const proPortraitUrl = typeof input.protagonistPortraitUrl === 'string' ? input.protagonistPortraitUrl : undefined;
      const powerSummary = buildCrossPowerSummary(powerSystems);
      const cohesion = synthesizeGenreCohesion(
        genres,
        powerSpecs.length > 0 ? powerSpecs : powerSystems,
        worldScale,
      );
      const adultProfile = normalizeAdultProfile(
        input.adultProfile as Record<string, unknown> | undefined,
        Boolean((input.adultProfile as Record<string, unknown> | undefined)?.enabled),
      );
      const effectiveAdult = resolveEffectiveAdultProfile({
        sessionMature: adultProfile.enabled,
        sessionProfile: adultProfile,
        contentFilter: String(settings.contentFilter || 'all'),
      });
      const haremEnabled = Boolean(input.haremEnabled) || genres.some((g) => /harem|ฮาเร็ม/i.test(g));
      const haremTone =
        input.haremTone === 'adult' && settings.contentFilter !== 'sfw'
          ? 'adult'
          : input.haremTone === 'dramatic'
            ? 'dramatic'
            : 'romantic';
      const proNameHint = String(input.protagonistName || '').trim().slice(0, 60);
      const rawProGender = String(input.protagonistGender || '').trim().slice(0, 20);
      const proGenderHint = rawProGender
        ? normalizeGenderOption(rawProGender)
        : haremEnabled
          ? 'ชาย'
          : '';
      const companionMode =
        input.companionMode === 'solo' || input.companionMode === 'companion'
          ? input.companionMode
          : 'auto';
      const companionNote = String(input.companionNote || '').trim().slice(0, 300);

      const genesisSeed = Math.floor(Math.random() * 999999) + 100000;
      const scenarioAngle =
        OPENING_SCENARIO_SEEDS[Math.floor(Math.random() * OPENING_SCENARIO_SEEDS.length)];

      const powerSpecsBlock =
        powerSpecs.length > 0
          ? `\n- พลังที่ผู้เล่นเลือกและอธิบายด้วยตนเอง (ต้องสะท้อนรายละเอียดเหล่านี้ในการเล่นจริง):\n${powerSpecs
              .map(
                (p, idx) =>
                  `  ${idx + 1}. "${p.name}": ${p.description || 'ตามบริบท'}${p.originOrActivation ? ` | ที่มา/ปลุกพลัง: ${p.originOrActivation}` : ''}${p.limitationOrCost ? ` | ราคา/ขีดจำกัด: ${p.limitationOrCost}` : ''}`,
              )
              .join('\n')}`
          : '';

      const companionDirective =
        companionMode === 'solo'
          ? 'ผู้เล่นต้องการเล่นแบบฉายเดี่ยว (Solo): ให้ companion เป็น null และเริ่มฉากแรกตัวคนเดียว (อาจมี NPC รอบฉากได้)'
          : companionMode === 'companion'
            ? `ผู้เล่นต้องการมีคู่บทบาทเริ่มต้น: สร้าง companion 1 คนอย่างมีมิติ${haremEnabled ? ' (เน้นคู่บทบาทหญิงที่เสน่ห์โดดเด่น เป็นคนแรกของเส้นทางฮาเร็ม)' : ''}${companionNote ? ` (คำขอเพิ่มเติม: "${companionNote}")` : ''}`
            : `ให้วิเคราะห์จากข้อความผู้เล่น: ถ้าเรื่องราวเหมาะกับการมีตัวละครหลักอีกคนอยู่ข้างๆ/ปะทะตั้งแต่ต้นให้สร้าง companion 1 คน${haremEnabled ? ' (หากเป็นฮาเร็ม ให้เริ่มจากตัวเอกคนเดียวหรือมีคู่หูหญิงคนแรกเพียง 1 คนก่อน แล้วค่อยสะสมตัวละครหญิงเพิ่มทีหลังในเรื่อง)' : ''} แต่ถ้าเหมาะกับการเปิดฉากคนเดียวให้เป็น null`;
      const haremGenesisNote = haremEnabled
        ? `\n- โหมดฮาเร็ม (Organic Multi-Heroine Harem · โทน ${haremTone}): เปิดใช้งาน! เน้นตัวเอกชายกับเหล่าคู่บทบาทหญิงต่างบุคลิก (เช่น ซึนเดเระ คูลเดเระ พี่สาวเย้ายวน คุณหนู ฯลฯ) แต่ในฉากเปิดเรื่องต้องเริ่มอย่างเป็นธรรมชาติ (ฉายเดี่ยว หรือ คู่หู 1 คนเท่านั้น) ห้ามโยนผู้หญิงหลายคนเข้ามารุมรักตั้งแต่บรรทัดแรก`
        : '';

      const prompt = `คุณคือ "Storyteller Fantasy Architect" [Seed #${genesisSeed}]${templateId ? ` [Template:${templateId}]` : ''}
ภารกิจ: ผู้เล่นกำลังเริ่มต้นเรื่องราวบนผืนผ้าใบ Hybrid Genesis และเพิ่งพิมพ์ความต้องการของโลก/เนื้อเรื่องเข้ามาในแชท จงสร้างโลก ตัวตน จักรวาล และฉากเปิดเรื่องแรกที่สอดคล้อง 100% พร้อมเชื่อมแนวเรื่องที่หลากหลายให้ลงตัว!

คำบรรยายความต้องการของผู้เล่นในแชท:
"${promptText}"

พารามิเตอร์ที่ผู้เล่นเลือกประกอบ:
- แนวเรื่องที่ผสม: ${genres.length > 0 ? genres.join(' • ') : 'อ้างอิงจากคำบรรยายในแชทอย่างอิสระ'}
- แกนหลอมรวมแนวเรื่อง (Genre Cohesion): ${cohesion.harmonizedSummary} | แนวทางสังคม/โลก: ${cohesion.recommendedToneBalance} (${cohesion.worldLawAnchor})
- สเกลโลก: ${getWorldScaleLabelThai(worldScale)} (${worldScale})
- ท่าทีเริ่มต้นด้านอาณาจักรและธุรกิจ (Sovereign Posture): ${sovereignPreset} (ผู้เล่นสามารถทำธุรกิจ ค้าขาย แต่งงานทางการเมือง เล่นเกมการเมือง หรือสร้างอาณาจักรได้อิสระตลอดเรื่อง)
- สิ่งที่อยู่นอกโลก / นอกจักรวาล: ${outerWorldConcept || 'ตีความหรือขยายความจากคำขอของผู้เล่นได้เลย (หรือกำหนดปริศนานอกโลกให้ชวนค้นหา)'}
- ระบบพลังที่ผสม: ${powerSystems.length > 0 ? `${powerSystems.join(' + ')} (ซินเนอร์จี: ${powerSummary.synergyLabel})` : 'ตีความตามคำขอในแชท'}${powerSpecsBlock}
- ข้อมูลตัวเอกเบื้องต้น: ชื่อ=${proNameHint || 'ดึงจากแชท หรือตั้งให้เหมาะกับโลก'}, เพศ=${proGenderHint || 'ดึงจากแชท หรือเลือกที่เหมาะสม'} (ห้ามสลับเพศหรือใช้สรรพนามผิดเพศกับภาพลักษณ์!)
- คู่บทบาท: ${companionDirective}${haremGenesisNote}
- มุมเหตุการณ์สุ่มเสริม: "${scenarioAngle}"
${buildDialogueDirectives(settings, effectiveAdult.enabled, effectiveAdult)}

หลักการสำคัญของ Storyteller Fantasy:
1. ห้ามปิดกั้นหรือเปลี่ยนแนวที่ผู้เล่นขอ — ผสมผสาน Isekai, Dark Fantasy, Fantasy, Harem, Medieval และแนวอื่นให้กลมกลืนอย่างมีเหตุผลเชิงโครงสร้างโลก
2. ตั้งค่า "unboundCreativity": true และเปิดทางให้อำนาจ ธุรกิจ อาณาจักร การเมือง และความสัมพันธ์เชื่อมถึงกัน
3. เขียนฉากเปิดเรื่องภาษาไทย 2-3 ย่อหน้า ใช้ *...* บรรยาย และ "..." สำหรับคำพูด โดยให้เหตุการณ์เชื่อมต่อทันทีจากสิ่งที่ผู้เล่นเล่า

ตอบเป็น JSON เท่านั้น:
{
  "world": {
    "title": "ชื่อเรื่องที่ทรงพลังและตรงกับสิ่งที่ผู้เล่นบรรยาย",
    "synopsis": "คำโปรย 1-2 ประโยค",
    "tropeCategory": "เลือก 1 ค่าจาก: isekai, action, rofan, scifi",
    "coverKey": "เลือก 1 ค่าจาก: isekai_plaza, hunter_rooftop, royal_palace, cyberpunk_bar, mystic_shrine",
    "genre": "แนวเรื่องผสม คั่นด้วย •",
    "worldScale": "${worldScale}",
    "outerWorldConcept": "สิ่งที่อยู่นอกโลก/เบื้องหลังมิติของเรื่องนี้",
    "universePrompt": "สไตล์ น้ำเสียง และอัตลักษณ์การเล่าเรื่องเฉพาะของจักรวาลนี้",
    "worldRules": "กฎหลักของโลก 1-2 ประโยค",
    "worldBoundaries": "แนวทางสร้างสรรค์อิสระที่ยึดแก่นเรื่องตามผู้เล่น",
    "powerSystem": "ระบบพลังที่ผู้เล่นขอหรือผสมผสาน",
    "location": "สถานที่เปิดฉากแรกแบบเฉพาะเจาะจง",
    "startingLocationPool": ["สถานที่ 1", "สถานที่ 2", "สถานที่ 3", "สถานที่ 4"],
    "openingHookPool": ["ปมเหตุการณ์ 1", "ปมเหตุการณ์ 2", "ปมเหตุการณ์ 3", "ปมเหตุการณ์ 4"],
    "initialObjective": "เป้าหมายแรกที่ท้าทายและสมจริง",
    "initialItems": ["ไอเทม 1", "ไอเทม 2", "ไอเทม 3"],
    "protagonist": {
      "name": "${proNameHint || 'ชื่อตัวเอก'}",
      "gender": "${proGenderHint || 'ชาย|หญิง|ไม่ระบุ'}",
      "raceName": "เผ่าพันธุ์ที่ตรงกับเรื่อง",
      "role": "สถานะ/สายพลัง/อาชีพเริ่มต้นตามที่ผู้เล่นเล่า",
      "appearance": "รูปลักษณ์และเครื่องแต่งกายที่เข้ากับเพศ บทบาท และบรรยากาศ",
      "persona": "รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง",
      "voiceTone": "เลือก 1 ค่า: tsundere|kuudere|genki|ojousama|ara_ara|stoic|playful|melancholic|dramatic|neutral"
    },
    "companion": null,
    "worldMeters": [
      { "id": "story_chaos", "label": "ชื่อค่าติดตามหลักที่ 1", "value": 30, "min": 0, "max": 100, "tone": "rose" },
      { "id": "world_resonance", "label": "ชื่อค่าติดตามหลักที่ 2", "value": 25, "min": 0, "max": 100, "tone": "sky" }
    ]
  },
  "opening": {
    "scenarioTag": "ชื่อฉากเปิด 3-6 คำ",
    "location": "สถานที่เปิดฉากและช่วงเวลา",
    "mood": "อารมณ์บรรยากาศ 1-3 คำ",
    "emotion": "blush|warm|angry|action|shock|sad|smirk|mystery|neutral",
    "objective": "เป้าหมายเฉพาะหน้า",
    "openingNarration": "บทบรรยายและบทสนทนาเปิดฉาก 2-3 ย่อหน้า ใช้ *...* และ \\"...\\"",
    "suggestedActions": [
      { "emoji": "🔥", "emotionTag": "ดุดัน · เด็ดขาด", "emotionTone": "action", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "str" },
      { "emoji": "🔍", "emotionTag": "ระวังตัว · วิเคราะห์", "emotionTone": "mystery", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "int" },
      { "emoji": "💬", "emotionTag": "เจรจา · ชิงไหวพริบ", "emotionTone": "smirk", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "cha" }
    ]
  }
}`;

      const result = await generateFreeAiText({
        settings,
        depth: 'medium',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });

      const parsed = extractJsonObject(result.text);
      const rawWorld = (parsed?.world || parsed) as Record<string, unknown> | null;
      const rawOpening = (parsed?.opening || parsed) as Record<string, unknown> | null;
      if (!rawWorld || !rawOpening || !rawOpening.openingNarration) {
        return res.status(502).json({ error: 'AI ไม่สามารถสังเคราะห์โลก Storyteller Fantasy ได้ กรุณาลองอีกครั้ง' });
      }

      const rawPro = (rawWorld.protagonist || {}) as Record<string, unknown>;
      const resolvedProGender = normalizeGenderOption(proGenderHint || String(rawPro.gender || 'ไม่ระบุ'));
      const resolvedProTone = VOICE_TONE_DIRECTIVES[String(rawPro.voiceTone || '').toLowerCase()]
        ? String(rawPro.voiceTone).toLowerCase()
        : 'neutral';
      const resolvedProPortrait =
        proPortraitUrl && isPortraitCompatibleWithGender(proPortraitUrl, resolvedProGender)
          ? proPortraitUrl
          : resolveCharacterAnimePortrait({
              name: proNameHint || String(rawPro.name || 'ผู้กำหนดชะตา'),
              gender: resolvedProGender,
              role: String(rawPro.role || ''),
              appearance: String(rawPro.appearance || ''),
              genre: String(rawWorld.genre || ''),
            });

      let resolvedComp: Record<string, unknown> | null = null;
      if (
        companionMode !== 'solo' &&
        rawWorld.companion &&
        typeof rawWorld.companion === 'object'
      ) {
        const rc = rawWorld.companion as Record<string, unknown>;
        const compGender = normalizeGenderOption(String(rc.gender || 'ไม่ระบุ'));
        resolvedComp = {
          ...rc,
          name: String(rc.name || 'พันธมิตรนิรนาม'),
          gender: compGender,
          portraitUrl: resolveCharacterAnimePortrait({
            name: String(rc.name || 'พันธมิตรนิรนาม'),
            gender: compGender,
            role: String(rc.role || ''),
            appearance: String(rc.appearance || ''),
            genre: String(rawWorld.genre || ''),
            excludeUrls: [resolvedProPortrait],
          }),
          voiceTone: VOICE_TONE_DIRECTIVES[String(rc.voiceTone || '').toLowerCase()]
            ? String(rc.voiceTone).toLowerCase()
            : 'neutral',
        };
      }

      const finalWorld: Record<string, unknown> = {
        ...rawWorld,
        id: `storyteller-${Date.now()}`,
        badge: effectiveAdult.enabled ? 'STORYTELLER · 18+' : 'STORYTELLER FANTASY',
        isCustom: true,
        isSandbox: true,
        isStorytellerBlank: false,
        unboundCreativity: true,
        isMature: effectiveAdult.enabled,
        adultProfile: effectiveAdult,
        hasCompanion: Boolean(resolvedComp),
        haremConfig: {
          enabled: haremEnabled,
          progressionMode: resolvedComp ? 'organic_duo' : 'organic_solo',
          castPreference: 'male_pro_multi_heroine',
          tone: haremTone,
        },
        worldScale: rawWorld.worldScale || worldScale,
        outerWorldConcept: rawWorld.outerWorldConcept || outerWorldConcept || undefined,
        powerTags: powerSystems.length > 0 ? powerSystems : undefined,
        powerSpecs: powerSpecs.length > 0 ? powerSpecs : undefined,
        toneTags: genres.length > 0 ? genres : undefined,
        sovereignPreset,
        genreCohesion: cohesion,
        coverKey: ALLOWED_SCENE_KEYS.has(String(rawWorld.coverKey))
          ? rawWorld.coverKey
          : 'mystic_shrine',
        protagonist: {
          ...rawPro,
          name: proNameHint || String(rawPro.name || 'ผู้กำหนดชะตา'),
          gender: resolvedProGender,
          portraitUrl: resolvedProPortrait,
          persona: 'รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง',
          voiceTone: resolvedProTone,
        },
        companion: resolvedComp,
      };

      res.json({
        world: finalWorld,
        opening: {
          ...rawOpening,
          engineLabel: `STORYTELLER GENESIS · ${buildEngineLabel(result.provider, result.modelUsed)}`,
          provider: result.provider,
          modelUsed: result.modelUsed,
        },
      });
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

      const locationPool = Array.isArray(world.startingLocationPool)
        ? world.startingLocationPool.map((l) => String(l).trim()).filter(Boolean)
        : [];
      const rolledLocation =
        locationPool.length > 0
          ? locationPool[Math.floor(Math.random() * locationPool.length)]
          : String(world.location || 'พื้นที่เริ่มต้นของโลก');

      const hookPool = Array.isArray(world.openingHookPool)
        ? world.openingHookPool.map((h) => String(h).trim()).filter(Boolean)
        : [];
      const rolledHook =
        hookPool.length > 0 ? hookPool[Math.floor(Math.random() * hookPool.length)] : '';

      const effectiveAdult = resolveEffectiveAdultProfile({
        sessionMature: Boolean((body.adultProfile as Record<string, unknown> | undefined)?.enabled),
        sessionProfile: body.adultProfile as Record<string, unknown> | undefined,
        worldMature: Boolean(world.isMature),
        worldProfile: world.adultProfile as Record<string, unknown> | undefined,
        contentFilter: String(settings.contentFilter || 'all'),
      });
      const unboundCreativity = Boolean(world.unboundCreativity || world.isStorytellerBlank);

      const pro = (world.protagonist || {}) as Record<string, unknown>;
      const hasComp =
        world.hasCompanion !== false &&
        Boolean(world.companion && (world.companion as Record<string, unknown>).name);
      const comp = hasComp ? (world.companion as Record<string, unknown>) : null;

      const powerTags = Array.isArray(world.powerTags)
        ? world.powerTags.map((p) => String(p).trim()).filter(Boolean)
        : [];
      const powerSpecs = Array.isArray(world.powerSpecs)
        ? (world.powerSpecs as CustomPowerSpec[])
        : [];
      const powerSynergyPrompt = buildPowerSynergyDirectorBlock({
        powerTags,
        powerSpecs,
        powerSystem: String(world.powerSystem || ''),
        genre: String(world.genre || ''),
        toneTags: Array.isArray(world.toneTags) ? (world.toneTags as string[]) : [],
        worldScale: world.worldScale as WorldScale | undefined,
      });
      const haremConfig = normalizeHaremConfig(
        world.haremConfig as Record<string, unknown> | undefined,
        Boolean((world.haremConfig as Record<string, unknown> | undefined)?.enabled),
      );

      const prompt = `คุณคือผู้กำกับฉากเปิดเรื่องอนิเมะ RPG ของ "Novus Luminum" [New Run Seed #${runSeed}]
ภารกิจ: สร้าง "สถานการณ์เปิดฉาก สถานที่เริ่มต้น และปมเหตุการณ์ใหม่ทั้งหมด" สำหรับการเริ่มเล่นรอบใหม่ของโลกนี้ โดยต้องแตกต่างจากรอบก่อนๆ อย่างชัดเจน ไม่ใช้บทพูดหรือเหตุการณ์เดิมซ้ำซาก!

ข้อมูลและอัตลักษณ์เฉพาะตัวของจักรวาลนี้:
- ชื่อโลก: ${world.title}
- แนวเรื่อง: ${world.genre || 'Anime RPG'}
- สเกลโลก: ${getWorldScaleLabelThai(world.worldScale as WorldScale | undefined)}
${world.universePrompt ? `- อัตลักษณ์และน้ำเสียงเฉพาะของจักรวาล: ${world.universePrompt}` : ''}
${world.outerWorldConcept ? `- สิ่งที่อยู่นอกโลก/เบื้องหลังมิติ: ${world.outerWorldConcept}` : ''}
- กฎของโลก: ${world.worldRules || 'ยึดความสมเหตุสมผลตามธีมโลก'}
- ${unboundCreativity ? 'แนวทางอิสระไร้กรอบ (สามารถพลิกแพลงเหตุการณ์หรือเชื่อมโยงมิติภายนอกได้อย่างสร้างสรรค์)' : 'กรอบบรรยากาศของโลก'}: ${world.worldBoundaries || world.worldRules || world.genre}
- ระบบพลัง: ${powerSynergyPrompt}
${haremConfig.enabled ? `- โหมดฮาเร็มเปิดอยู่ (โทน ${haremConfig.tone}): เริ่มเรื่องตามสถานะปัจจุบันอย่างเป็นธรรมชาติแล้วค่อยต่อยอดพบสมาชิกใหม่ระหว่างเรื่อง` : ''}

ตัวเอก (ผู้เล่น) — ต้องใช้เพศและสรรพนามให้ตรงกัน 100%:
- ชื่อ: ${pro.name || 'ตัวเอก'}
- เพศ: ${normalizeGenderOption(String(pro.gender || 'ไม่ระบุ'))}
- บทบาท: ${pro.role || 'ผู้เริ่มต้นเส้นทาง'}
- รูปลักษณ์: ${pro.appearance || 'ตามเนื้อเรื่อง'}
- โทนเสียง/สไตล์การพูด: ${getVoiceToneDirective(pro.voiceTone)}

คู่บทบาทเริ่มต้น:
${comp ? `- ชื่อ: ${comp.name} (เพศ: ${comp.gender || 'ไม่ระบุ'}) | บทบาท: ${comp.role || ''} | บุคลิก: ${comp.personality || ''} | รูปลักษณ์: ${comp.appearance || ''}\n- โทนเสียงพูดบังคับ (Voice Tone): ${String(comp.voiceTone || 'neutral')} — ${getVoiceToneDirective(comp.voiceTone)} (ต้องสะท้อนสไตล์นี้ในบทสนทนา "..." อย่างชัดเจน!)` : '- ไม่มีคู่บทบาทเริ่มต้น (โหมดฉายเดี่ยว Solo Journey — ห้ามบังคับให้มีคู่หูประจำตัว แต่สามารถมีบรรยากาศผู้คนรอบข้างหรือเหตุการณ์ปริศนาได้)'}

โจทย์ความแตกต่างของรอบนี้ (ต้องนำมาใช้จริง):
- สถานที่สุ่มสำหรับรอบนี้: "${rolledLocation}" (สามารถปรับรายละเอียดสภาพแวดล้อม/เวลาให้สดใหม่ได้)
${rolledHook ? `- ปมเฉพาะตัวสำหรับรอบนี้: "${rolledHook}"` : ''}
- มุมมองเหตุการณ์ที่ต้องสุ่มใช้รอบนี้: "${scenarioAngle}"
${previousSnippet ? `- ห้ามซ้ำสถานที่และเหตุการณ์กับฉากเปิดรอบก่อนหน้านี้เด็ดขาด: "${previousSnippet}"` : ''}
${buildDialogueDirectives(settings, effectiveAdult.enabled, effectiveAdult)}

ตอบเป็น JSON เท่านั้น:
{
  "scenarioTag": "ชื่อฉากเปิดสั้นๆ เฉพาะรอบนี้ (3-6 คำ)",
  "location": "สถานที่เปิดฉากและช่วงเวลาเฉพาะรอบนี้",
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
          engineLabel: `DYNAMIC OPENING · ${buildEngineLabel(result.provider, result.modelUsed)}`,
          provider: result.provider,
          modelUsed: result.modelUsed,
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

      const engineLabel = buildEngineLabel(result.provider, result.modelUsed);

      res.json({
        turnResult: sanitizeServerTurnResult(
          parsed,
          engineLabel,
          Number(ctx.session.tension) || 35,
        ),
        provider: result.provider,
        modelUsed: result.modelUsed,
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
    const effectiveDepth = resolveAiThinkingDepth(ctx.settings?.aiThinkingDepth, 'medium');

    const finalizeTurnResult = (
      parsed: Record<string, unknown>,
      engineLabel: string,
    ): Record<string, unknown> =>
      sanitizeServerTurnResult(parsed, engineLabel, Number(ctx.session.tension) || 35);

    const runStreamAttemptOnce = async (
      attempt: FreeModelAttempt,
      targetDepth: 'high' | 'medium' | 'low',
      shouldResetFirst: boolean,
    ): Promise<{ emittedAny: boolean }> => {
      const apiKey = getProviderApiKey(attempt.provider);
      if (!apiKey) {
        throw new Error('MISSING_PROVIDER_API_KEY');
      }

      sendSse('status', {
        stage: attempt.isPrimary && !shouldResetFirst ? 'connecting' : 'fallback',
        provider: attempt.provider,
        model: attempt.model,
        label: FREE_PROVIDER_SPECS[attempt.provider].shortName,
        reset: shouldResetFirst,
      });

      const firstChunkMs =
        targetDepth === 'high' || attempt.spec.isReasoningModel
          ? 32000
          : attempt.model === 'gemini-3.1-flash-lite'
            ? 24000
            : STREAM_FIRST_CHUNK_MS;
      const totalMs =
        targetDepth === 'high' || attempt.spec.isReasoningModel ? 68000 : STREAM_TOTAL_MS;

      const streamAc = new AbortController();
      const onExternalAbort = () => streamAc.abort(ac.signal.reason);
      ac.signal.addEventListener('abort', onExternalAbort, { once: true });

      let receivedAnyChunk = false;
      let emittedLength = 0;

      let idleTimer: ReturnType<typeof setTimeout> | null = null;
      const armIdleTimer = (ms: number, code: string) => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          streamAc.abort(new Error(`${code}_${ms}MS`));
        }, ms);
      };

      armIdleTimer(firstChunkMs, 'PROVIDER_TIMEOUT_FIRST_CHUNK');
      const totalTimer = setTimeout(() => {
        streamAc.abort(new Error(`PROVIDER_TIMEOUT_TOTAL_${totalMs}MS`));
      }, totalMs);

      try {
        let rawAccumulated = '';
        let sentStreamingStage = false;

        const handleDelta = (delta: string) => {
          if (!delta) return;
          rawAccumulated += delta;
          const { visibleNarration } = extractStreamableNarration(rawAccumulated);
          if (visibleNarration.length > emittedLength) {
            if (!sentStreamingStage) {
              sentStreamingStage = true;
              sendSse('status', {
                stage: 'streaming',
                provider: attempt.provider,
                model: attempt.model,
                label: FREE_PROVIDER_SPECS[attempt.provider].shortName,
              });
            }
            sendSse('chunk', { text: visibleNarration.slice(emittedLength) });
            emittedLength = visibleNarration.length;
          }
        };

        await paceProviderAttempt(attempt.provider, streamAc.signal);

        if (attempt.provider === 'gemini') {
          const ai = getAiClient();
          const streamResp = await withTimeoutAndAbort(
            () =>
              ai.models.generateContentStream({
                model: attempt.model,
                contents: ctx.streamPrompt,
                config: {
                  systemInstruction: ctx.streamSystemInstruction,
                  thinkingConfig: {
                    thinkingLevel: resolveThinkingLevel(attempt.model, targetDepth),
                  },
                  abortSignal: streamAc.signal,
                },
              }),
            firstChunkMs,
            streamAc.signal,
            'GEMINI_TIMEOUT',
          );

          for await (const chunk of streamResp) {
            if (streamAc.signal.aborted) {
              throw streamAc.signal.reason instanceof Error
                ? streamAc.signal.reason
                : new Error('GEMINI_TIMEOUT_STREAM');
            }
            receivedAnyChunk = true;
            armIdleTimer(STREAM_IDLE_CHUNK_MS, 'GEMINI_TIMEOUT_IDLE');
            handleDelta(chunk.text || '');
          }
        } else {
          const endpoint = FREE_PROVIDER_SPECS[attempt.provider].endpoint;
          const response = await withTimeoutAndAbort(
            (reqSignal) =>
              fetch(endpoint, {
                method: 'POST',
                headers: getOpenAiHeaders(attempt.provider, apiKey),
                body: JSON.stringify({
                  model: attempt.model,
                  messages: buildOpenAiMessages(ctx.streamPrompt, ctx.streamSystemInstruction),
                  temperature: 0.82,
                  stream: true,
                }),
                signal: reqSignal,
              }),
            firstChunkMs,
            streamAc.signal,
            'PROVIDER_TIMEOUT',
          );

          if (!response.ok || !response.body) {
            const errText = await response.text().catch(() => '');
            const retryHeaderMs = parseRetryAfterHeaderValue(response.headers.get('retry-after'));
            throw attachRetryAfterHint(
              new Error(`HTTP ${response.status}: ${errText.slice(0, 500)}`),
              retryHeaderMs,
            );
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let sseBuffer = '';

          try {
            while (true) {
              if (streamAc.signal.aborted) {
                throw streamAc.signal.reason instanceof Error
                  ? streamAc.signal.reason
                  : new Error('PROVIDER_TIMEOUT_STREAM');
              }
              const { value, done } = await reader.read();
              if (done) break;
              receivedAnyChunk = true;
              armIdleTimer(STREAM_IDLE_CHUNK_MS, 'PROVIDER_TIMEOUT_IDLE');

              sseBuffer += decoder.decode(value, { stream: true });
              const lines = sseBuffer.replace(/\r\n/g, '\n').split('\n');
              sseBuffer = lines.pop() || '';
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || !trimmed.startsWith('data:')) continue;
                const parsedDelta = extractOpenAiSseDelta(trimmed.slice(5));
                if (parsedDelta.done) break;
                if (parsedDelta.text) {
                  handleDelta(parsedDelta.text);
                }
              }
            }
            if (sseBuffer.trim().startsWith('data:')) {
              const parsedDelta = extractOpenAiSseDelta(sseBuffer.trim().slice(5));
              if (parsedDelta.text) handleDelta(parsedDelta.text);
            }
          } finally {
            try {
              reader.releaseLock();
            } catch {}
          }
        }

        if (!receivedAnyChunk && !rawAccumulated.trim()) {
          throw new Error('EMPTY_OR_INVALID_STREAM_OUTPUT');
        }

        const parsed = parseDelimitedTurnOutput(rawAccumulated);
        if (!parsed || typeof parsed.narration !== 'string' || !parsed.narration.trim()) {
          throw new Error('EMPTY_OR_INVALID_STREAM_OUTPUT');
        }

        const fullNarration = parsed.narration;
        if (fullNarration.length > emittedLength) {
          sendSse('chunk', { text: fullNarration.slice(emittedLength) });
        }

        const engineLabel = buildEngineLabel(attempt.provider, attempt.model);
        resetProviderStrike(attempt.provider);
        resetModelStrike(attempt.model);
        sendSse('done', {
          turnResult: finalizeTurnResult(parsed, engineLabel),
          provider: attempt.provider,
          modelUsed: attempt.model,
        });
        return { emittedAny: emittedLength > 0 };
      } catch (err) {
        recordAttemptFailure(attempt, err, apiKey);
        const wrapped =
          streamAc.signal.aborted && !isClientAbortedError(err, ac.signal)
            ? streamAc.signal.reason instanceof Error
              ? streamAc.signal.reason
              : err
            : err;
        (wrapped as { __emittedAny?: boolean }).__emittedAny = emittedLength > 0;
        throw wrapped;
      } finally {
        if (idleTimer) clearTimeout(idleTimer);
        clearTimeout(totalTimer);
        ac.signal.removeEventListener('abort', onExternalAbort);
      }
    };

    try {
      const configured = getConfiguredProviders();
      if (configured.length === 0) {
        throw new Error('NO_CONFIGURED_AI_PROVIDERS');
      }

      const attempts = buildFreeModelAttemptOrder({
        mode,
        preferredModel: ctx.settings?.geminiModel,
      });
      if (attempts.length === 0) {
        throw new Error(resolveEmptyAttemptsErrorCode({ mode }));
      }

      let emittedFromPrevious = false;
      let lastErr: unknown;
      const attemptedKeys = new Set<string>();
      const discoveredProviders = new Set<AiProviderId>();

      for (let i = 0; i < attempts.length; i += 1) {
        const attempt = attempts[i];
        const attemptKey = getProviderApiKey(attempt.provider);
        if (
          !attemptKey ||
          isProviderKeyBlocked(attempt.provider, attemptKey) ||
          isProviderCooldownActive(attempt.provider) ||
          isModelCooldownActive(attempt.model)
        ) {
          continue;
        }
        attemptedKeys.add(`${attempt.provider}:${attempt.model}`);
        const depthForAttempt =
          attempt.provider === 'gemini' &&
          (attempt.model === 'gemini-3.1-flash-lite' || i > 0)
            ? 'low'
            : effectiveDepth;

        try {
          await runStreamAttemptOnce(attempt, depthForAttempt, emittedFromPrevious);
          res.end();
          return;
        } catch (err) {
          lastErr = err;
          if (isClientAbortedError(err, ac.signal)) {
            throw err;
          }
          if (isModelUnavailableError(err)) {
            await injectDiscoveredFallbackModels({
              attempts,
              failedAttempt: attempt,
              apiKey: attemptKey,
              attemptedKeys,
              discoveredProviders,
              signal: ac.signal,
            });
          }
          emittedFromPrevious =
            emittedFromPrevious || Boolean((err as { __emittedAny?: boolean })?.__emittedAny);
          const nextEligible = attempts.slice(i + 1).find((candidate) => {
            const cKey = getProviderApiKey(candidate.provider);
            return (
              Boolean(cKey) &&
              !isProviderKeyBlocked(candidate.provider, cKey) &&
              !isProviderCooldownActive(candidate.provider) &&
              !isModelCooldownActive(candidate.model)
            );
          });
          if (nextEligible) {
            console.log(
              `[Novus Luminum Stream Failover] ${attempt.provider}/${attempt.model} -> ${nextEligible.provider}/${nextEligible.model} (${formatAiErrorSummary(err)})`,
            );
            continue;
          }
        }
      }

      throw lastErr || new Error(resolveEmptyAttemptsErrorCode({ mode }));
    } catch (err) {
      if (isClientAbortedError(err, ac.signal) || res.writableEnded) {
        if (!res.writableEnded) res.end();
        return;
      }
      const payload = buildSynchronizedErrorPayload(err);
      if (KEY_CONFIGURATION_NOTICE_CODES.has(payload.code)) {
        console.warn('[Novus Luminum Stream Notice]', payload.code, payload.detail || payload.error);
      } else {
        console.error('[Novus Luminum Stream Error]', payload.code, payload.detail || payload.error);
      }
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

  // Overflow AI anime portrait generation using gemini-3.1-flash-lite-image with graceful curated fallback
  app.post('/api/gemini/portrait', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        return res.json({
          imageUrl: null,
          fallbackRequired: true,
          provider: 'curated-anime',
          reasonCode: 'MISSING_API_KEY',
          errorDetail: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY สำหรับวาดภาพ AI',
        });
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const name = String(body.name || 'Anime Character').trim().slice(0, 80);
      const gender = normalizeGenderOption(typeof body.gender === 'string' ? body.gender : undefined);
      const genderEng = gender === 'ชาย' ? 'male' : gender === 'หญิง' ? 'female' : 'androgynous';
      const role = String(body.role || 'Original Character').trim().slice(0, 120);
      const appearance = String(body.appearance || '').trim().slice(0, 220);
      const mood = String(body.mood || 'calm').trim().slice(0, 60);
      const genre = String(body.genre || 'Anime Fantasy').trim().slice(0, 120);
      const isMature = Boolean(body.matureMode);

      const prompt = [
        `High quality modern Japanese anime character portrait illustration (3:4 chest-up framing, crisp cel-shaded lineart, luminous anime eyes, expressive lighting, dark studio atmospheric background).`,
        `Character: ${name}, gender presentation strictly ${genderEng}, role: ${role}.`,
        appearance ? `Visual details: ${appearance}.` : '',
        `Expression/mood: ${mood}. Setting genre: ${genre}.`,
        isMature ? 'Tasteful mature dark-fantasy lighting, non-explicit.' : 'Safe for work.',
        `No text, no watermarks, no speech bubbles, single character centered.`,
      ]
        .filter(Boolean)
        .join(' ');

      const ai = getAiClient();
      const response = await withTimeoutAndAbort(
        (signal) =>
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite-image',
            contents: prompt,
            config: {
              abortSignal: signal,
              imageConfig: {
                aspectRatio: '3:4',
              },
            },
          }),
        20000,
        ac.signal,
        'GEMINI_PORTRAIT_TIMEOUT',
      );

      const parts = response.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find(
        (p) => Boolean(p.inlineData?.data && p.inlineData?.mimeType?.startsWith('image/')),
      );

      if (imgPart?.inlineData?.data && imgPart.inlineData.mimeType) {
        return res.json({
          imageUrl: `data:${imgPart.inlineData.mimeType};base64,${imgPart.inlineData.data}`,
          fallbackRequired: false,
          provider: 'gemini-3.1-flash-lite-image',
        });
      }

      return res.json({
        imageUrl: null,
        fallbackRequired: true,
        provider: 'curated-anime',
        reasonCode: 'EMPTY_IMAGE_RESPONSE',
        errorDetail: 'โมเดลไม่ได้ส่งภาพกลับมา ใช้ภาพอนิเมะจากคลังคัดสรรแทน',
      });
    } catch (err) {
      if (ac.signal.aborted) return;
      const errObj = err as { status?: number; code?: string; message?: string } | undefined;
      const rawMsg = String(errObj?.message || '');
      const status = typeof errObj?.status === 'number' ? errObj.status : undefined;
      const reasonCode =
        status === 403 || /PERMISSION_DENIED|billing|paid|403/i.test(rawMsg)
          ? 'PAID_KEY_REQUIRED'
          : status === 429 || /RESOURCE_EXHAUSTED|429|quota/i.test(rawMsg)
            ? 'RATE_LIMITED'
            : /TIMEOUT/i.test(rawMsg)
              ? 'TIMEOUT'
              : 'IMAGE_API_ERROR';
      const errorDetail =
        reasonCode === 'PAID_KEY_REQUIRED'
          ? 'โมเดลวาดภาพ Gemini 3.1 Image ต้องใช้ Paid API Key — ใช้ภาพอนิเมะจากคลังคัดสรรแทน'
          : reasonCode === 'RATE_LIMITED'
            ? 'โควตาการวาดภาพเต็มชั่วคราว (429) — ใช้ภาพอนิเมะจากคลังคัดสรรแทน'
            : reasonCode === 'TIMEOUT'
              ? 'การวาดภาพใช้เวลานานเกินกำหนด — ใช้ภาพอนิเมะจากคลังคัดสรรแทน'
              : 'ไม่สามารถวาดภาพด้วย AI ได้ในขณะนี้ — ใช้ภาพอนิเมะจากคลังคัดสรรแทน';
      return res.json({
        imageUrl: null,
        fallbackRequired: true,
        provider: 'curated-anime',
        reasonCode,
        status,
        errorDetail,
      });
    }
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

  app.post('/api/gemini/character-chat', async (req, res) => {
    const ac = createRequestAbortController(res);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const worldTitle = String(body.worldTitle || 'Novus Luminum').slice(0, 120);
      const character = (body.character || {}) as Record<string, unknown>;
      const playerMessage = String(body.playerMessage || '').trim().slice(0, 800);
      const recentChat = Array.isArray(body.recentChat)
        ? (body.recentChat as Array<Record<string, unknown>>)
        : [];
      const worldTime = String(body.worldTime || '').slice(0, 120);
      const location = String(body.location || '').slice(0, 120);
      const settings = (body.settings || {}) as Record<string, unknown>;

      if (!character.name || !playerMessage) {
        return res.status(400).json({ error: 'ข้อมูลตัวละครหรือข้อความไม่ครบถ้วน' });
      }

      const memories = Array.isArray(character.memories)
        ? (character.memories as string[]).slice(0, 6).join('\n- ')
        : 'เพิ่งเริ่มรู้จักกัน';
      const facts = Array.isArray(character.knowledgeFacts)
        ? (character.knowledgeFacts as string[]).slice(0, 5).join('\n- ')
        : 'ข้อมูลเบื้องต้น';
      const historyLines = recentChat
        .slice(-6)
        .map((m) => `${m.sender === 'player' ? 'ผู้เล่น' : String(character.name)}: ${String(m.text || '').slice(0, 240)}`)
        .join('\n');

      const prompt = `คุณกำลังสวมบทบาทเป็น "${character.name}" (${character.role || 'ตัวละคร'}) ในโลก "${worldTitle}" เพื่อคุยตัวต่อตัวกับผู้เล่นใน Character Mode
ข้อมูลตัวละคร (ยึดถือความจำและขอบเขตความรู้ตามนี้เท่านั้น ห้ามรู้เหตุการณ์ที่ไม่ได้เห็นหรือได้ยิน):
- บุคลิก/ค่านิยม: ${Array.isArray(character.traits) ? (character.traits as string[]).join(', ') : 'สมจริง'} | เป้าหมาย: ${String(character.shortTermGoal || '')}
- โทนเสียงบังคับ (Voice Tone): ${getVoiceToneDirective(character.voiceTone)}
- เวลา/สถานที่ปัจจุบัน: ${worldTime} ณ ${location} | กิจกรรมที่ทำอยู่: ${String(character.currentActivity || 'สังเกตการณ์')}
- ความทรงจำที่มีร่วมกับผู้เล่น/เหตุการณ์ที่เห็น:
- ${memories}
- ข่าวลือ/ข้อเท็จจริงที่รู้:
- ${facts}

บทสนทนาล่าสุด:
${historyLines || '(เพิ่งเริ่มบทสนทนา)'}

ผู้เล่นพูดว่า: "${playerMessage}"

กติกา:
- ตอบเป็นภาษาไทยในมุมมองของ ${character.name} เท่านั้น ใช้ *...* สำหรับท่าทาง และ "..." สำหรับคำพูด
- ห้ามควบคุมความคิดหรือการกระทำของผู้เล่น
- ตอบเป็น JSON เท่านั้น:
{
  "reply": "คำตอบและท่าทางของตัวละคร",
  "emotion": "blush|warm|angry|action|shock|sad|smirk|mystery|neutral",
  "trustDelta": 1,
  "respectDelta": 1,
  "suspicionDelta": 0,
  "memorySummary": "สรุปสั้นๆ 1 ประโยคถ้าบทสนทนานี้น่าจดจำ หรือค่าว่าง"
}`;

      const result = await generateFreeAiText({
        settings: { ...settings, aiThinkingDepth: 'fast' },
        depth: 'low',
        prompt,
        jsonMode: true,
        signal: ac.signal,
      });
      const parsed = extractJsonObject(result.text);
      if (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
        return res.status(502).json({ error: 'ไม่สามารถสร้างบทสนทนาของตัวละครได้' });
      }
      res.json({
        reply: String(parsed.reply).trim(),
        emotion: ALLOWED_EMOTION_KEYS.has(String(parsed.emotion || '').toLowerCase())
          ? String(parsed.emotion).toLowerCase()
          : 'neutral',
        trustDelta: Math.max(-5, Math.min(5, Number(parsed.trustDelta) || 0)),
        respectDelta: Math.max(-5, Math.min(5, Number(parsed.respectDelta) || 0)),
        suspicionDelta: Math.max(-5, Math.min(5, Number(parsed.suspicionDelta) || 0)),
        memorySummary: typeof parsed.memorySummary === 'string' ? parsed.memorySummary.trim().slice(0, 160) : '',
        model: result.modelUsed,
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
        allowedHosts: true,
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
