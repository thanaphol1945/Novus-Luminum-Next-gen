import { EMOTION_PROFILES } from '../data/presets';
import type {
  AdultContentProfile,
  AppSettings,
  CastMember,
  CharacterChatMessage,
  CustomPowerSpec,
  DynamicOpeningResult,
  EmotionKey,
  EpisodeSummary,
  HaremConfig,
  MapIconKey,
  MapNode,
  SceneVisualKey,
  SessionState,
  SovereignStartingPreset,
  StorytellerGenesisInput,
  SuggestedActionInput,
  SuggestedActionItem,
  TurnResult,
  VoiceToneId,
  WorldConfig,
  WorldScale,
} from '../types';
import { detectEmotionFromText } from '../utils/storyEngine';
import { resolveDungeonMindCheck } from '../utils/gameSystems';
import { normalizeSuggestedActions } from '../utils/simulationEngine';
import { normalizeGenderOption } from '../utils/voiceTone';
import { parseRetryAfterHeaderValue } from '../utils/aiErrorUtils';
import { compactSessionWithRelevance } from './ai/promptCompactor';
import {
  aiRequestManager,
  type ServerHealthInfo,
} from './ai/requestManager';
import {
  computeTurnBackoffDecision,
  TURN_STREAM_MAX_RETRIES,
} from './ai/turnBackoff';

export { aiRequestManager };

export class ApiError extends Error {
  status: number;
  code?: string;
  detail?: string;
  retryAfterMs?: number;
  cooldownUntil?: number;

  constructor(
    message: string,
    status: number,
    code?: string,
    detail?: string,
    retryAfterMs?: number,
    cooldownUntil?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.retryAfterMs = retryAfterMs;
    this.cooldownUntil = cooldownUntil;
  }
}

export function isAbortError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && (err.name === 'AbortError' || /USER_ABORTED/i.test(err.message))) {
    return true;
  }
  return false;
}

const DEFAULT_CLIENT_TIMEOUT_MS = 45000;
const STREAM_CLIENT_TIMEOUT_MS = 95000;

function compactSessionForApi(session: SessionState, userInput = '') {
  return compactSessionWithRelevance(session, userInput);
}

function createLinkedController(timeoutMs: number, externalSignal?: AbortSignal) {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(new DOMException('Aborted by user', 'AbortError'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort(new Error('CLIENT_TIMEOUT'));
  }, timeoutMs);

  const cleanup = () => {
    globalThis.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  };

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup,
  };
}

async function postJson<T>(
  url: string,
  body: unknown,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  const { signal: externalSignal, timeoutMs = DEFAULT_CLIENT_TIMEOUT_MS } = options;
  const linked = createLinkedController(timeoutMs, externalSignal);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: linked.signal,
    });
  } catch (err) {
    linked.cleanup();
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    if (linked.didTimeout()) {
      throw new ApiError(
        'การเชื่อมต่อใช้เวลานานเกินกำหนด กรุณาลองใหม่หรือปรับระดับการคิดของ AI เป็น "ตอบไว"',
        504,
        'CLIENT_TIMEOUT',
      );
    }
    throw err;
  }

  let rawText = '';
  try {
    rawText = await res.text().catch(() => '');
  } finally {
    linked.cleanup();
  }

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted by user', 'AbortError');
  }

  let data: Record<string, unknown> = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    const serverMsg = typeof data?.error === 'string' ? data.error : '';
    const code = typeof data?.code === 'string' ? data.code : undefined;
    const detail = typeof data?.detail === 'string' ? data.detail : undefined;
    const retryAfterMs = typeof data?.retryAfterMs === 'number' ? data.retryAfterMs : undefined;
    const cooldownUntil = typeof data?.cooldownUntil === 'number' ? data.cooldownUntil : undefined;
    if (serverMsg) {
      throw new ApiError(serverMsg, res.status, code, detail, retryAfterMs, cooldownUntil);
    }
    if (res.status === 403) {
      throw new ApiError(
        'การเชื่อมต่อถูกปฏิเสธ (403 Forbidden) กรุณาตรวจสอบ API Key ใน Settings > Secrets',
        403,
        'PROXY_FORBIDDEN',
      );
    }
    throw new ApiError(
      `เซิร์ฟเวอร์ตอบกลับผิดพลาด (${res.status})`,
      res.status,
      code,
      detail,
      retryAfterMs,
      cooldownUntil,
    );
  }
  return data as T;
}

export async function fetchHealth(): Promise<ServerHealthInfo> {
  const res = await fetch('/api/health');
  if (!res.ok) return { ok: false, aiConfigured: false, configuredProviders: [] };
  const payload = (await res.json()) as ServerHealthInfo;
  aiRequestManager.setServerHealth(payload);
  return payload;
}

export async function resetAiCooldown(): Promise<ServerHealthInfo> {
  let payload: ServerHealthInfo = { ok: false, aiConfigured: false, configuredProviders: [] };
  await aiRequestManager.recoverNow(async () => {
    const res = await fetch('/api/ai/reset-cooldown', { method: 'POST' });
    if (!res.ok) return;
    payload = (await res.json()) as ServerHealthInfo;
    aiRequestManager.setServerHealth(payload);
  });
  return payload;
}

if (typeof window !== 'undefined') {
  aiRequestManager.setCooldownExpiredProbe(() => fetchHealth());
}

export async function requestAiWorldBuilder(
  params: {
    promptText: string;
    proName: string;
    proGender: string;
    proPortraitUrl?: string;
    proRaceId?: string;
    proRaceName?: string;
    proVoiceTone?: VoiceToneId | 'auto';
    hasCompanion: boolean;
    compName: string;
    compGender: string;
    compPortraitUrl?: string;
    compVoiceTone?: VoiceToneId | 'auto';
    boundaries: string;
    worldScale?: WorldScale;
    outerWorldConcept?: string;
    powerTags?: string[];
    powerSpecs?: CustomPowerSpec[];
    toneTags?: string[];
    sovereignPreset?: SovereignStartingPreset;
    universePrompt?: string;
    unboundCreativity?: boolean;
    adultProfile?: AdultContentProfile;
    haremConfig?: HaremConfig;
    settings: AppSettings;
  },
  signal?: AbortSignal,
): Promise<WorldConfig> {
  const data = await postJson<{ world: WorldConfig }>('/api/gemini/world-builder', params, {
    signal,
    timeoutMs: 50000,
  });
  return data.world;
}

export async function requestAiStorytellerGenesis(
  input: StorytellerGenesisInput,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<{ world: WorldConfig; opening: DynamicOpeningResult }> {
  const data = await postJson<{ world: WorldConfig; opening: DynamicOpeningResult }>(
    '/api/gemini/storyteller-genesis',
    { input, settings },
    { signal, timeoutMs: 55000 },
  );
  const op = data.opening;
  const emoKey = String(op.emotion || '').toLowerCase() as EmotionKey;
  const resolvedEmotion: EmotionKey = EMOTION_PROFILES[emoKey]
    ? emoKey
    : detectEmotionFromText(op.openingNarration || '', op.mood || '').key;

  return {
    world: data.world,
    opening: {
      scenarioTag: String(op.scenarioTag || 'Storyteller Genesis').trim(),
      location: String(op.location || data.world.location || 'จุดเริ่มต้น').trim(),
      mood: String(op.mood || 'ตื่นตัว').trim(),
      emotion: resolvedEmotion,
      objective: String(op.objective || data.world.initialObjective || 'ก้าวเข้าสู่เรื่องราว').trim(),
      openingNarration: String(op.openingNarration || '').trim(),
      suggestedActions: normalizeSuggestedActions(
        Array.isArray(op.suggestedActions) && op.suggestedActions.length > 0
          ? op.suggestedActions
          : data.world.initialSuggestions || [],
        [],
      ),
      engineLabel: op.engineLabel || 'STORYTELLER GENESIS · GEMINI',
    },
  };
}

export async function requestAiDynamicOpening(
  world: WorldConfig,
  settings: AppSettings,
  previousSnippet = '',
  signal?: AbortSignal,
  adultProfile?: AdultContentProfile,
): Promise<DynamicOpeningResult> {
  const data = await postJson<{ opening: DynamicOpeningResult }>(
    '/api/gemini/dynamic-opening',
    {
      world,
      settings,
      previousSnippet,
      adultProfile: adultProfile || world.adultProfile,
    },
    { signal },
  );
  const op = data.opening;
  const emoKey = String(op.emotion || '').toLowerCase() as EmotionKey;
  const resolvedEmotion: EmotionKey = EMOTION_PROFILES[emoKey]
    ? emoKey
    : detectEmotionFromText(op.openingNarration || '', op.mood || '').key;

  return {
    scenarioTag: String(op.scenarioTag || 'ฉากเปิดสุ่มใหม่').trim(),
    location: String(op.location || world.location || 'จุดเริ่มต้น').trim(),
    mood: String(op.mood || world.companion?.initialMood || 'ตื่นตัว').trim(),
    emotion: resolvedEmotion,
    objective: String(op.objective || world.initialObjective || 'สำรวจสถานการณ์ตรงหน้า').trim(),
    openingNarration: String(op.openingNarration || '').trim(),
    suggestedActions: normalizeSuggestedActions(
      Array.isArray(op.suggestedActions) && op.suggestedActions.length > 0
        ? op.suggestedActions
        : world.initialSuggestions || [],
      [],
    ),
    engineLabel: op.engineLabel || 'OPEN-END OPENING · GEMINI',
  };
}

function normalizeTurnResult(
  session: SessionState,
  settings: AppSettings,
  tr: TurnResult,
): TurnResult {
  const emoKey = String(tr.emotion || '').toLowerCase() as EmotionKey;
  const resolvedEmotion: EmotionKey = EMOTION_PROFILES[emoKey]
    ? emoKey
    : detectEmotionFromText(tr.narration || '', tr.mood || '').key;

  const resolvedDmCheck =
    tr.dungeonMindCheck ||
    (settings.dungeonMindEnabled && tr.dungeonMindTrigger?.stat
      ? resolveDungeonMindCheck(
          session.rpg,
          tr.dungeonMindTrigger.stat,
          typeof tr.dungeonMindTrigger.dc === 'number' ? tr.dungeonMindTrigger.dc : 12,
          tr.dungeonMindTrigger.reason || 'ทดสอบสถานการณ์ Dungeon Mind',
        )
      : null);

  const normalizedSuggestions = normalizeSuggestedActions(tr.suggestedActions, session.rpg.skills);
  const toSafeNum = (val: unknown, fallback: number): number => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      const n = Number(val);
      if (Number.isFinite(n)) return n;
    }
    return fallback;
  };
  const rawRpgDelta = tr.rpgDelta;
  const safeRpgDelta = rawRpgDelta
    ? {
        ...rawRpgDelta,
        hpDelta: Math.round(toSafeNum(rawRpgDelta.hpDelta, 0)),
        mpDelta: Math.round(toSafeNum(rawRpgDelta.mpDelta, 0)),
        xpDelta: Math.max(0, Math.round(toSafeNum(rawRpgDelta.xpDelta, 0))),
        goldDelta: Math.round(toSafeNum(rawRpgDelta.goldDelta, 0)),
      }
    : rawRpgDelta;

  const coerceText = (val: unknown): string => {
    if (typeof val === 'string') return val.trim();
    if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const candidate =
        obj.name ?? obj.title ?? obj.label ?? obj.summary ?? obj.text ?? obj.description;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
    return '';
  };
  const coerceTextList = (arr: unknown): string[] | undefined => {
    if (!Array.isArray(arr)) return undefined;
    const out: string[] = [];
    const seen = new Set<string>();
    for (const entry of arr) {
      const t = coerceText(entry);
      if (t && !seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
    return out;
  };

  return {
    ...tr,
    narration: coerceText(tr.narration),
    emotion: resolvedEmotion,
    mood: coerceText(tr.mood) || session.mood || 'ตั้งใจ',
    location: tr.location ? coerceText(tr.location) : tr.location,
    objective: tr.objective ? coerceText(tr.objective) : tr.objective,
    relationshipNote: tr.relationshipNote ? coerceText(tr.relationshipNote) : tr.relationshipNote,
    newMemory: tr.newMemory ? coerceText(tr.newMemory) : tr.newMemory,
    sfxCallout: tr.sfxCallout ? coerceText(tr.sfxCallout) : tr.sfxCallout,
    regenerationSource: tr.regenerationSource ? coerceText(tr.regenerationSource) : null,
    newItems: coerceTextList(tr.newItems),
    removedItems: coerceTextList(tr.removedItems),
    tension: Math.max(0, Math.min(100, Math.round(toSafeNum(tr.tension, session.tension)))),
    affinityDelta: Math.max(-15, Math.min(15, Math.round(toSafeNum(tr.affinityDelta, 0)))),
    rpgDelta: safeRpgDelta,
    dungeonMindCheck: resolvedDmCheck,
    newClues: Array.isArray(tr.newClues)
      ? tr.newClues
          .filter((c) => c && typeof c === 'object' && typeof c.title === 'string' && c.title.trim())
          .map((c) => ({
            title: coerceText(c.title),
            detail: coerceText(c.detail) || coerceText(c.title),
            sourceLabel: coerceText(c.sourceLabel) || 'เบาะแสจากเนื้อเรื่อง',
            reliability: c.reliability,
            relatedNpcName: c.relatedNpcName ? coerceText(c.relatedNpcName) : undefined,
          }))
      : undefined,
    tacticalEnemyHint:
      tr.tacticalEnemyHint && typeof tr.tacticalEnemyHint === 'object' && tr.tacticalEnemyHint.name
        ? tr.tacticalEnemyHint
        : null,
    npcDramaTriggered:
      tr.npcDramaTriggered && typeof tr.npcDramaTriggered === 'object' && tr.npcDramaTriggered.title
        ? tr.npcDramaTriggered
        : null,
    craftedLoot: Array.isArray(tr.craftedLoot) ? tr.craftedLoot : undefined,
    protagonistUpdate: tr.protagonistUpdate
      ? {
          ...tr.protagonistUpdate,
          ...(tr.protagonistUpdate.gender
            ? { gender: normalizeGenderOption(tr.protagonistUpdate.gender) }
            : {}),
        }
      : tr.protagonistUpdate,
    kingdomDeltas: tr.kingdomDeltas || null,
    businessUpdates: Array.isArray(tr.businessUpdates) ? tr.businessUpdates : [],
    marriageUpdates: Array.isArray(tr.marriageUpdates) ? tr.marriageUpdates : [],
    suggestedActions:
      normalizedSuggestions.length > 0
        ? normalizedSuggestions
        : Array.isArray(session.suggestedActions)
          ? session.suggestedActions
          : [],
  };
}

export async function requestAiTurn(
  session: SessionState,
  userInput: string,
  mode: 'ic' | 'ooc',
  settings: AppSettings,
  rerollPrevious = '',
  signal?: AbortSignal,
): Promise<TurnResult> {
  const data = await postJson<{ turnResult: TurnResult }>(
    '/api/gemini/turn',
    {
      session: compactSessionForApi(session, userInput),
      userInput,
      mode,
      settings,
      rerollPrevious,
    },
    { signal },
  );
  return normalizeTurnResult(session, settings, data.turnResult);
}

export interface TurnRetryInfo {
  attempt: number;
  maxAttempts: number;
  delayMs: number;
  nextRetryAt: number;
  kind: 'rate_limit' | 'transient';
  reason: string;
  errorCode?: string;
  errorMessage: string;
}

export interface TurnStreamBackoffOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  multiplier?: number;
  maxAutoWaitMs?: number;
  jitterMaxMs?: number;
  jitterFn?: () => number;
  syncManager?: boolean;
  sleepImpl?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export interface TurnStreamCallbacks {
  signal?: AbortSignal;
  onStatus?: (status: {
    stage: 'connecting' | 'streaming' | 'fallback' | 'retrying';
    provider?: string;
    model?: string;
    label?: string;
    reset?: boolean;
  }) => void;
  onChunk?: (accumulatedNarration: string) => void;
  onRetry?: (info: TurnRetryInfo) => void;
  backoffOptions?: TurnStreamBackoffOptions;
}

async function executeSingleTurnStreamAttempt(
  session: SessionState,
  userInput: string,
  mode: 'ic' | 'ooc',
  settings: AppSettings,
  rerollPrevious: string,
  callbacks: Pick<TurnStreamCallbacks, 'signal' | 'onStatus' | 'onChunk'>,
): Promise<TurnResult> {
  const { signal: externalSignal, onStatus, onChunk } = callbacks;
  const linked = createLinkedController(STREAM_CLIENT_TIMEOUT_MS, externalSignal);

  let res: Response;
  try {
    res = await fetch('/api/gemini/turn-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session: compactSessionForApi(session, userInput),
        userInput,
        mode,
        settings,
        rerollPrevious,
      }),
      signal: linked.signal,
    });
  } catch (err) {
    linked.cleanup();
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    if (linked.didTimeout()) {
      throw new ApiError(
        'การเชื่อมต่อใช้เวลานานเกินกำหนด กรุณาลองใหม่อีกครั้ง',
        504,
        'CLIENT_TIMEOUT',
      );
    }
    throw err;
  }

  const contentType = res.headers?.get?.('content-type') || '';
  if (!res.ok || !res.body || !contentType.includes('text/event-stream')) {
    const retryAfterHeaderMs = parseRetryAfterHeaderValue(res.headers?.get?.('retry-after'));
    const rawText = await res.text().catch(() => '');
    linked.cleanup();
    let data: Record<string, unknown> = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        data = {};
      }
    }
    const serverMsg = typeof data?.error === 'string' ? data.error : '';
    const code = typeof data?.code === 'string' ? data.code : undefined;
    const detail = typeof data?.detail === 'string' ? data.detail : undefined;
    const retryAfterMs =
      typeof data?.retryAfterMs === 'number' ? data.retryAfterMs : retryAfterHeaderMs;
    const cooldownUntil = typeof data?.cooldownUntil === 'number' ? data.cooldownUntil : undefined;
    throw new ApiError(
      serverMsg || `เซิร์ฟเวอร์ตอบกลับผิดพลาด (${res.status})`,
      res.status || 502,
      code,
      detail,
      retryAfterMs,
      cooldownUntil,
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulatedNarration = '';
  let finalResult: TurnResult | null = null;

  const processEventBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'status') {
      const stage = payload.stage;
      if (stage === 'connecting' || stage === 'streaming' || stage === 'fallback') {
        if (payload.reset) {
          accumulatedNarration = '';
          onChunk?.('');
        }
        onStatus?.({
          stage,
          provider: typeof payload.provider === 'string' ? payload.provider : undefined,
          model: typeof payload.model === 'string' ? payload.model : undefined,
          label: typeof payload.label === 'string' ? payload.label : undefined,
          reset: Boolean(payload.reset),
        });
      }
    } else if (eventName === 'chunk') {
      const delta = typeof payload.text === 'string' ? payload.text : '';
      if (delta) {
        accumulatedNarration += delta;
        onChunk?.(accumulatedNarration);
      }
    } else if (eventName === 'done') {
      if (payload.turnResult && typeof payload.turnResult === 'object') {
        finalResult = normalizeTurnResult(
          session,
          settings,
          payload.turnResult as TurnResult,
        );
      }
    } else if (eventName === 'error') {
      const msg =
        typeof payload.error === 'string'
          ? payload.error
          : 'ไม่สามารถสร้างเรื่องราวต่อได้ในขณะนี้';
      const status = typeof payload.status === 'number' ? payload.status : 502;
      const code = typeof payload.code === 'string' ? payload.code : 'STREAM_ERROR';
      const detail = typeof payload.detail === 'string' ? payload.detail : undefined;
      const retryAfterMs = typeof payload.retryAfterMs === 'number' ? payload.retryAfterMs : undefined;
      const cooldownUntil = typeof payload.cooldownUntil === 'number' ? payload.cooldownUntil : undefined;
      throw new ApiError(msg, status, code, detail, retryAfterMs, cooldownUntil);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const normalized = buffer.replace(/\r\n/g, '\n');
      const parts = normalized.split('\n\n');
      buffer = parts.pop() || '';
      for (const block of parts) {
        if (block.trim()) processEventBlock(block);
      }
    }
    if (buffer.trim()) {
      processEventBlock(buffer.replace(/\r\n/g, '\n'));
    }
  } catch (err) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    if (linked.didTimeout()) {
      throw new ApiError(
        'AI ตอบสนองช้าเกินเวลาที่กำหนด กรุณากด "ลองใหม่" หรือปรับระดับ Thinking เป็น "ตอบไว"',
        504,
        'CLIENT_TIMEOUT',
      );
    }
    throw err;
  } finally {
    linked.cleanup();
    try {
      reader.releaseLock();
    } catch {}
  }

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted by user', 'AbortError');
  }

  if (!finalResult) {
    throw new ApiError(
      'การสตรีมข้อมูลสิ้นสุดก่อนได้รับผลลัพธ์สมบูรณ์ กรุณาลองใหม่อีกครั้ง',
      502,
      'INCOMPLETE_STREAM',
    );
  }

  return finalResult;
}

export async function requestAiTurnStream(
  session: SessionState,
  userInput: string,
  mode: 'ic' | 'ooc',
  settings: AppSettings,
  rerollPrevious = '',
  callbacks: TurnStreamCallbacks = {},
): Promise<TurnResult> {
  const { signal: externalSignal, onStatus, onChunk, onRetry, backoffOptions } = callbacks;
  const syncManager = backoffOptions?.syncManager !== false;
  const maxRetries = backoffOptions?.maxRetries ?? TURN_STREAM_MAX_RETRIES;
  const sleep =
    backoffOptions?.sleepImpl ??
    ((ms: number, sig?: AbortSignal) => aiRequestManager.waitRetryBackoff(ms, sig));

  let retryIndex = 0;

  while (true) {
    if (retryIndex > 0) {
      onChunk?.('');
      onStatus?.({
        stage: 'connecting',
        label: `กำลังลองเชื่อมต่อใหม่ (ครั้งที่ ${retryIndex}/${maxRetries})...`,
        reset: true,
      });
    }

    try {
      const result = await executeSingleTurnStreamAttempt(
        session,
        userInput,
        mode,
        settings,
        rerollPrevious,
        { signal: externalSignal, onStatus, onChunk },
      );
      if (syncManager) {
        aiRequestManager.clearAutoRetryState();
      }
      return result;
    } catch (err) {
      const decision = computeTurnBackoffDecision({
        err,
        retryIndex,
        maxRetries,
        baseDelayMs: backoffOptions?.baseDelayMs,
        multiplier: backoffOptions?.multiplier,
        maxAutoWaitMs: backoffOptions?.maxAutoWaitMs,
        jitterMaxMs: backoffOptions?.jitterMaxMs,
        jitterFn: backoffOptions?.jitterFn,
        signal: externalSignal,
      });

      if (!decision.shouldRetry) {
        if (syncManager) {
          aiRequestManager.clearAutoRetryState();
          if (decision.kind === 'rate_limit' && decision.delayMs > 0) {
            aiRequestManager.enterCooldown('โควตา Free Tier เต็มชั่วคราว', decision.delayMs);
            aiRequestManager.deferBackground(Math.max(decision.delayMs, 45_000));
          }
        }
        throw err;
      }

      const errorMessage =
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างสตรีมข้อมูล';
      const retryInfo: TurnRetryInfo = {
        attempt: decision.attempt,
        maxAttempts: decision.maxAttempts,
        delayMs: decision.delayMs,
        nextRetryAt: Date.now() + decision.delayMs,
        kind: decision.kind === 'rate_limit' ? 'rate_limit' : 'transient',
        reason: decision.reason,
        errorCode: decision.errorCode,
        errorMessage,
      };

      onRetry?.(retryInfo);
      onStatus?.({
        stage: 'retrying',
        label: `${decision.reason} (${decision.attempt}/${decision.maxAttempts})`,
        reset: true,
      });

      if (syncManager) {
        aiRequestManager.setAutoRetryState({
          attempt: decision.attempt,
          maxAttempts: decision.maxAttempts,
          delayMs: decision.delayMs,
          reason: decision.reason,
          errorCode: decision.errorCode,
        });
      }

      try {
        await sleep(decision.delayMs, externalSignal);
      } finally {
        if (syncManager) {
          aiRequestManager.clearAutoRetryState();
        }
      }

      retryIndex += 1;
    }
  }
}

export async function requestAiEpisodeRecap(
  session: SessionState,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<EpisodeSummary> {
  const data = await postJson<{
    recap: {
      title: string;
      recapBullets: string[];
      affinityHighlight: string;
      nextEpisodeHook: string;
    };
  }>('/api/gemini/episode-recap', { session: compactSessionForApi(session), settings }, { signal });

  return {
    id: `ep-${Date.now()}`,
    arcNumber: session.arcNumber,
    episodeNumber: session.episodeNumber,
    title: data.recap.title || `Episode ${session.episodeNumber}`,
    recapBullets: Array.isArray(data.recap.recapBullets) ? data.recap.recapBullets : [],
    affinityHighlight: data.recap.affinityHighlight || '',
    nextEpisodeHook: data.recap.nextEpisodeHook || '',
    completedAtTurn: session.turn,
  };
}

export async function requestAiSuggestions(
  session: SessionState,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<SuggestedActionItem[]> {
  const data = await postJson<{ suggestedActions: SuggestedActionInput[] }>(
    '/api/gemini/suggestions',
    {
      session: compactSessionForApi(session),
      settings,
    },
    { signal },
  );
  return normalizeSuggestedActions(data?.suggestedActions, session.rpg.skills);
}

export async function compressImageDataUrl(
  dataUrl: string,
  maxWidth = 384,
  maxHeight = 384,
  quality = 0.84,
): Promise<string> {
  if (!dataUrl || dataUrl.startsWith('data:image/svg+xml') || typeof document === 'undefined') {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth), maxHeight / (img.height || maxHeight));
        const targetW = Math.max(64, Math.round((img.width || maxWidth) * scale));
        const targetH = Math.max(64, Math.round((img.height || maxHeight) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/webp', quality);
        resolve(compressed.startsWith('data:image/webp') ? compressed : canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export interface AiPortraitResponseMeta {
  imageUrl: string | null;
  fallbackRequired: boolean;
  reasonCode?: string;
  status?: number;
  errorDetail?: string;
}

export async function requestAiPortraitWithMeta(
  params: {
    name: string;
    gender: string;
    role: string;
    appearance: string;
    mood: string;
    genre: string;
    voiceTone?: VoiceToneId;
    matureMode?: boolean;
  },
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<AiPortraitResponseMeta> {
  const data = await postJson<{
    imageUrl?: string | null;
    fallbackRequired?: boolean;
    reasonCode?: string;
    status?: number;
    errorDetail?: string;
  }>(
    '/api/gemini/portrait',
    {
      ...params,
      settings,
    },
    { signal, timeoutMs: 50000 },
  );
  if (!data?.imageUrl || data.imageUrl.startsWith('data:image/svg+xml')) {
    return {
      imageUrl: null,
      fallbackRequired: true,
      reasonCode: data?.reasonCode,
      status: data?.status,
      errorDetail: data?.errorDetail,
    };
  }
  const compressed = await compressImageDataUrl(data.imageUrl, 512, 512, 0.88);
  return {
    imageUrl: compressed,
    fallbackRequired: false,
  };
}

export async function requestAiPortrait(
  params: {
    name: string;
    gender: string;
    role: string;
    appearance: string;
    mood: string;
    genre: string;
    voiceTone?: VoiceToneId;
    matureMode?: boolean;
  },
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<string | null> {
  const res = await requestAiPortraitWithMeta(params, settings, signal);
  return res.imageUrl;
}

export async function requestAiSceneCg(
  params: {
    title: string;
    genre: string;
    location: string;
    mood: string;
    narration: string;
    matureMode?: boolean;
  },
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<string> {
  const data = await postJson<{ imageUrl: string }>(
    '/api/gemini/scene-cg',
    {
      ...params,
      settings,
    },
    { signal, timeoutMs: 50000 },
  );
  return compressImageDataUrl(data.imageUrl, 960, 540, 0.82);
}

export async function requestAiMemorySummary(
  session: SessionState,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<string> {
  const data = await postJson<{ summary: string }>(
    '/api/gemini/summarize-memory',
    {
      session: compactSessionForApi(session),
      settings,
    },
    { signal },
  );
  return data.summary;
}

export async function requestAiMapScout(
  session: SessionState,
  fromNode: MapNode,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<{
  name: string;
  type: MapNode['type'];
  sceneKey: SceneVisualKey;
  description: string;
  dangerLevel: number;
  hook?: string;
  iconKey?: MapIconKey;
  realmId?: string;
}> {
  const data = await postJson<{
    scouted: {
      name: string;
      type: MapNode['type'];
      sceneKey: SceneVisualKey;
      description: string;
      dangerLevel: number;
      hook?: string;
      iconKey?: MapIconKey;
      realmId?: string;
    };
  }>(
    '/api/gemini/map-scout',
    {
      session: compactSessionForApi(session),
      fromNode: {
        id: fromNode.id,
        name: fromNode.name,
        type: fromNode.type,
        description: fromNode.description,
        realmId: fromNode.realmId,
      },
      settings,
    },
    { signal },
  );
  return data.scouted;
}

export async function requestAiCharacterChat(
  params: {
    worldTitle: string;
    character: CastMember;
    playerMessage: string;
    recentChat: CharacterChatMessage[];
    worldTime: string;
    location: string;
    settings: AppSettings;
  },
  signal?: AbortSignal,
): Promise<{
  reply: string;
  emotion: EmotionKey;
  trustDelta: number;
  respectDelta: number;
  suspicionDelta: number;
  memorySummary: string;
  model?: string;
}> {
  const { character, worldTitle, playerMessage, recentChat, worldTime, location, settings } = params;
  const memories = (character.characterMemories || [])
    .slice(-8)
    .map((m) => m.summary);
  const knowledgeFacts = (character.knowledgeFacts || [])
    .slice(-6)
    .map((kf) => `[${kf.factStatus === 'rumor' ? 'ข่าวลือ' : 'ข้อเท็จจริง'}] ${kf.fact}`);

  return postJson(
    '/api/gemini/character-chat',
    {
      worldTitle,
      character: {
        name: character.name,
        role: character.role,
        voiceTone: character.voiceTone,
        traits: character.personalityTraits || [],
        shortTermGoal: character.goals?.shortTerm || '',
        currentActivity: character.currentActivity || '',
        memories: memories.length > 0 ? memories : character.trustNotes || [],
        knowledgeFacts,
      },
      playerMessage,
      recentChat: recentChat.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
      worldTime,
      location,
      settings,
    },
    { signal, timeoutMs: 30000 },
  );
}
