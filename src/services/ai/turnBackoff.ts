import { parseRetryAfterMs } from '../../utils/aiErrorUtils';

export const TURN_STREAM_MAX_RETRIES = 3;
export const TURN_STREAM_BASE_DELAY_MS = 2_000;
export const TURN_STREAM_BACKOFF_MULTIPLIER = 2.2;
export const TURN_STREAM_MAX_AUTO_WAIT_MS = 30_000;
export const TURN_STREAM_JITTER_MAX_MS = 500;

export type TurnBackoffErrorKind =
  | 'rate_limit'
  | 'transient'
  | 'non_retryable'
  | 'aborted';

export interface TurnBackoffDecision {
  shouldRetry: boolean;
  kind: TurnBackoffErrorKind;
  delayMs: number;
  attempt: number;
  maxAttempts: number;
  reason: string;
  errorCode?: string;
  skipReason?: 'aborted' | 'non_retryable' | 'max_retries' | 'long_cooldown';
}

export interface ComputeTurnBackoffOptions {
  err: unknown;
  retryIndex: number;
  maxRetries?: number;
  baseDelayMs?: number;
  multiplier?: number;
  maxAutoWaitMs?: number;
  jitterMaxMs?: number;
  jitterFn?: () => number;
  now?: number;
  signal?: AbortSignal;
}

export class TurnRetrySkippedError extends Error {
  code = 'RETRY_WAIT_SKIPPED';

  constructor(message = 'ข้ามการรออัตโนมัติและบันทึกคำสั่งเข้ากล่องค้างส่งแล้ว') {
    super(message);
    this.name = 'TurnRetrySkippedError';
  }
}

export function isTurnRetrySkippedError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof TurnRetrySkippedError) return true;
  const e = err as { name?: string; code?: string };
  return e.name === 'TurnRetrySkippedError' || e.code === 'RETRY_WAIT_SKIPPED';
}

export function classifyTurnStreamError(
  err: unknown,
  signal?: AbortSignal,
): TurnBackoffErrorKind {
  if (isTurnRetrySkippedError(err)) {
    return 'non_retryable';
  }
  if (signal?.aborted) {
    return 'aborted';
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return 'aborted';
  }
  if (err instanceof Error && (err.name === 'AbortError' || /USER_ABORTED/i.test(err.message))) {
    return 'aborted';
  }

  const e = err as { status?: number; code?: string; message?: string };
  const status = typeof e?.status === 'number' ? e.status : undefined;
  const code = String(e?.code || '').toUpperCase();
  const msg = e?.message || String(err || '');

  if (
    code === 'FREE_TIER_UNAVAILABLE' ||
    code === 'MISSING_API_KEY' ||
    code === 'PERMISSION_DENIED' ||
    code === 'INVALID_KEY' ||
    code === 'MISSING_OR_INVALID_KEY_SCOPE' ||
    code === 'PROXY_FORBIDDEN' ||
    code === 'MODEL_UNAVAILABLE' ||
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404
  ) {
    return 'non_retryable';
  }

  if (
    status === 429 ||
    code === 'RATE_LIMITED' ||
    /\b429\b|RESOURCE_EXHAUSTED|RATE_LIMITED|ALL_PROVIDERS_COOLDOWN|Too Many Requests/i.test(msg)
  ) {
    return 'rate_limit';
  }

  if (
    status === 408 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    code === 'AI_SERVICE_BUSY' ||
    code === 'AI_TIMEOUT' ||
    code === 'CLIENT_TIMEOUT' ||
    code === 'INCOMPLETE_STREAM' ||
    code === 'STREAM_ERROR' ||
    code === 'AI_INVALID_OUTPUT' ||
    (err instanceof TypeError && /fetch|network/i.test(msg)) ||
    /502|503|504|UNAVAILABLE|high demand|overloaded|timed out|TIMEOUT|INCOMPLETE_STREAM|EMPTY_OR_INVALID_STREAM_OUTPUT|fetch failed|ECONNRESET|network/i.test(
      msg,
    )
  ) {
    return 'transient';
  }

  return 'non_retryable';
}

export function extractServerRetryAfterMs(
  err: unknown,
  now = Date.now(),
): number | undefined {
  const fromUtils = parseRetryAfterMs(err);
  if (typeof fromUtils === 'number' && fromUtils > 0) {
    return fromUtils;
  }
  if (err && typeof err === 'object') {
    const rec = err as { retryAfterMs?: unknown; cooldownUntil?: unknown };
    if (
      typeof rec.retryAfterMs === 'number' &&
      Number.isFinite(rec.retryAfterMs) &&
      rec.retryAfterMs > 0
    ) {
      return Math.round(rec.retryAfterMs);
    }
    if (
      typeof rec.cooldownUntil === 'number' &&
      Number.isFinite(rec.cooldownUntil) &&
      rec.cooldownUntil > now
    ) {
      return Math.round(rec.cooldownUntil - now);
    }
  }
  return undefined;
}

export function computeTurnBackoffDecision(
  options: ComputeTurnBackoffOptions,
): TurnBackoffDecision {
  const {
    err,
    retryIndex,
    maxRetries = TURN_STREAM_MAX_RETRIES,
    baseDelayMs = TURN_STREAM_BASE_DELAY_MS,
    multiplier = TURN_STREAM_BACKOFF_MULTIPLIER,
    maxAutoWaitMs = TURN_STREAM_MAX_AUTO_WAIT_MS,
    jitterMaxMs = TURN_STREAM_JITTER_MAX_MS,
    jitterFn = Math.random,
    now = Date.now(),
    signal,
  } = options;

  const e = err as { code?: string };
  const errorCode = typeof e?.code === 'string' && e.code ? e.code : undefined;
  const kind = classifyTurnStreamError(err, signal);
  const nextAttempt = Math.max(1, retryIndex + 1);

  if (kind === 'aborted') {
    return {
      shouldRetry: false,
      kind,
      delayMs: 0,
      attempt: nextAttempt,
      maxAttempts: maxRetries,
      reason: 'คำสั่งถูกยกเลิกโดยผู้ใช้',
      errorCode,
      skipReason: 'aborted',
    };
  }

  if (kind === 'non_retryable') {
    return {
      shouldRetry: false,
      kind,
      delayMs: 0,
      attempt: nextAttempt,
      maxAttempts: maxRetries,
      reason: 'ข้อผิดพลาดนี้ไม่สามารถกู้คืนด้วยการลองซ้ำอัตโนมัติได้',
      errorCode,
      skipReason: 'non_retryable',
    };
  }

  const serverRetryAfterMs = extractServerRetryAfterMs(err, now);

  if (retryIndex >= maxRetries) {
    return {
      shouldRetry: false,
      kind,
      delayMs: serverRetryAfterMs || 0,
      attempt: maxRetries,
      maxAttempts: maxRetries,
      reason:
        kind === 'rate_limit'
          ? 'โควตา AI หนาแน่นต่อเนื่อง (429)'
          : 'ระบบ AI ตอบสนองขัดข้องต่อเนื่อง',
      errorCode,
      skipReason: 'max_retries',
    };
  }

  if (
    kind === 'rate_limit' &&
    typeof serverRetryAfterMs === 'number' &&
    serverRetryAfterMs > maxAutoWaitMs
  ) {
    return {
      shouldRetry: false,
      kind,
      delayMs: serverRetryAfterMs,
      attempt: nextAttempt,
      maxAttempts: maxRetries,
      reason: 'โควตา AI ต้องพักนานเกินกว่าจะรออัตโนมัติ — บันทึกเข้ากล่องค้างส่งแล้ว',
      errorCode,
      skipReason: 'long_cooldown',
    };
  }

  const rawExp = Math.round(baseDelayMs * Math.pow(multiplier, Math.max(0, retryIndex)));
  const clampedRandom = Math.max(0, Math.min(1, jitterFn()));
  const jitter = Math.round(clampedRandom * Math.max(0, jitterMaxMs));

  const baselineMs =
    kind === 'rate_limit' && typeof serverRetryAfterMs === 'number' && serverRetryAfterMs > 0
      ? Math.max(rawExp, serverRetryAfterMs)
      : rawExp;

  const delayMs = Math.min(maxAutoWaitMs, Math.max(500, baselineMs + jitter));

  return {
    shouldRetry: true,
    kind,
    delayMs,
    attempt: nextAttempt,
    maxAttempts: maxRetries,
    reason:
      kind === 'rate_limit'
        ? 'โควตา AI หนาแน่นชั่วคราว (429) — กำลังขยายเวลารออัตโนมัติ'
        : 'ระบบ AI ตอบสนองขัดข้องชั่วคราว — กำลังรอลองซ้ำอัตโนมัติ',
    errorCode,
  };
}
