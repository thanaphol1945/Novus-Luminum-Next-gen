export interface ApiErrorPayload {
  status: number;
  error: string;
  code: string;
  detail?: string;
  retryAfterMs?: number;
  cooldownUntil?: number;
}

function tryExtractNestedErrorFields(
  raw: string,
  depth = 0,
): { code?: string | number; status?: string; message?: string } | null {
  if (depth > 3) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    const jsonStart = trimmed.indexOf('{');
    if (jsonStart === -1) return null;
    return tryExtractNestedErrorFields(trimmed.slice(jsonStart), depth + 1);
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const inner =
      parsed.error && typeof parsed.error === 'object'
        ? (parsed.error as Record<string, unknown>)
        : parsed;

    const code =
      typeof inner.code === 'number' || typeof inner.code === 'string' ? inner.code : undefined;
    const status = typeof inner.status === 'string' ? inner.status : undefined;
    const msg = typeof inner.message === 'string' ? inner.message : undefined;

    if (msg && msg.trim().startsWith('{')) {
      const deeper = tryExtractNestedErrorFields(msg, depth + 1);
      if (deeper) {
        return {
          code: deeper.code ?? code,
          status: deeper.status ?? status,
          message: deeper.message ?? msg,
        };
      }
    }

    if (code !== undefined || status || msg) {
      return { code, status, message: msg };
    }
  } catch {
    // Not valid JSON (e.g. truncated JSON); fall back to regex cleanup
  }
  return null;
}

export function redactApiKeys(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/gsk_[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/sk-or-(?:v1-)?[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/\bcsk-[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/\bsk-[0-9A-Za-z_-]{16,}/g, '[REDACTED_KEY]')
    .replace(/(Bearer\s+)[0-9A-Za-z._-]{10,}/gi, '$1[REDACTED_KEY]');
}

export function formatAiErrorSummary(err: unknown, maxLen = 180): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown server error');
  const redacted = redactApiKeys(raw);

  const extracted = tryExtractNestedErrorFields(redacted);
  if (extracted) {
    const parts = [
      extracted.code !== undefined ? String(extracted.code) : '',
      extracted.status || '',
      extracted.message ? extracted.message.replace(/\s+/g, ' ').trim() : '',
    ].filter(Boolean);
    if (parts.length > 0) {
      return parts.join(' ').slice(0, maxLen);
    }
  }

  const compact = redacted
    .replace(/\\n/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return compact.slice(0, maxLen);
}

export function isClientAbortedError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted && /CLIENT_ABORTED/i.test(String(signal.reason || ''))) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  return /CLIENT_ABORTED/i.test(msg);
}

export function isTimeoutError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /GEMINI_TIMEOUT|PROVIDER_TIMEOUT|AI_TIMEOUT|ETIMEDOUT|TimeoutError|timed out/i.test(msg);
}

export function isQuotaExhaustedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /\b429\b|RESOURCE_EXHAUSTED|GEMINI_QUOTA_COOLDOWN|PROVIDER_QUOTA_COOLDOWN|ALL_PROVIDERS_COOLDOWN|quota exceeded|rateLimitExceeded|rate_limit_exceeded|Too Many Requests/i.test(
    msg,
  );
}

export function isTransientAiError(err: unknown): boolean {
  if (isQuotaExhaustedError(err)) return false;
  const msg = err instanceof Error ? err.message : String(err || '');
  return /503|UNAVAILABLE|high demand|overloaded|500|502|504|408|INTERNAL|ECONNRESET|ETIMEDOUT|TimeoutError|fetch failed|network/i.test(
    msg,
  );
}

export function isModelUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /NO_ACCESSIBLE_MODELS|model_not_found|model_decommissioned|does not exist or you do not have access to it|not found for API version|unknown model|"status"\s*:\s*404\b|\bHTTP\s*404\b|\bstatus\s+404\b/i.test(
    msg,
  );
}

export function isFreeTierUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /free tier is not available|GEMINI_FREE_TIER_UNAVAILABLE/i.test(msg);
}

export function isGeminiPermanentKeyError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (/response_format|json_object/i.test(msg)) return false;
  if (isModelUnavailableError(err)) return false;
  return /MISSING_GEMINI_API_KEY|MISSING_PROVIDER_API_KEY|NO_CONFIGURED_AI_PROVIDERS|GEMINI_FREE_TIER_UNAVAILABLE|PROVIDER_KEY_PERMISSION_DENIED|free tier is not available|ACCESS_TOKEN_SCOPE_INSUFFICIENT|PERMISSION_DENIED|API_KEY_INVALID|invalid_api_key|Incorrect API key|Authentication Fails|"status"\s*:\s*(400|401|403)\b|\bHTTP\s*(400|401|403)\b|\bstatus\s+(400|401|403)\b|\((400|401|403)\)/i.test(
    msg,
  );
}

export function isGeminiFallbackEligibleError(err: unknown, signal?: AbortSignal): boolean {
  if (isClientAbortedError(err, signal)) return false;
  if (
    isModelUnavailableError(err) ||
    isGeminiPermanentKeyError(err) ||
    isQuotaExhaustedError(err) ||
    isTimeoutError(err) ||
    isTransientAiError(err)
  ) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  return /EMPTY_OR_INVALID_STREAM_OUTPUT/i.test(msg);
}

const MIN_RETRY_AFTER_MS = 4_000;
const MAX_RETRY_AFTER_MS = 180_000;

export function clampRetryAfterMs(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return MIN_RETRY_AFTER_MS;
  return Math.max(MIN_RETRY_AFTER_MS, Math.min(MAX_RETRY_AFTER_MS, Math.round(ms)));
}

export function parseRetryAfterHeaderValue(headerVal: string | null | undefined, now = Date.now()): number | undefined {
  if (!headerVal) return undefined;
  const trimmed = headerVal.trim();
  if (!trimmed) return undefined;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds > 0) {
    return clampRetryAfterMs(seconds * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs) && dateMs > now) {
    return clampRetryAfterMs(dateMs - now);
  }
  return undefined;
}

export function parseRetryAfterMs(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const rec = err as { retryAfterMs?: unknown };
    if (typeof rec.retryAfterMs === 'number' && Number.isFinite(rec.retryAfterMs) && rec.retryAfterMs > 0) {
      return clampRetryAfterMs(rec.retryAfterMs);
    }
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  if (!msg) return undefined;

  // Match JSON fields like "retryDelay":"12s" or "retryAfterMs":15000 or "retry_after":8
  const retryDelayMatch = msg.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (retryDelayMatch) {
    return clampRetryAfterMs(Number(retryDelayMatch[1]) * 1000);
  }
  const retryAfterMsMatch = msg.match(/"retryAfterMs"\s*:\s*(\d+)/i);
  if (retryAfterMsMatch) {
    return clampRetryAfterMs(Number(retryAfterMsMatch[1]));
  }
  const retryAfterHeaderMatch = msg.match(/\bRetry-After\s*[:=]\s*(\d+(?:\.\d+)?)\s*(ms|s)?/i);
  if (retryAfterHeaderMatch) {
    const val = Number(retryAfterHeaderMatch[1]);
    const unit = (retryAfterHeaderMatch[2] || 's').toLowerCase();
    return clampRetryAfterMs(unit === 'ms' ? val : val * 1000);
  }
  // Match natural phrases like "Please retry in 14.5s" or "try again in 8 seconds"
  const phraseMatch = msg.match(/(?:retry|try again)\s+in\s+(\d+(?:\.\d+)?)\s*(ms|s|sec|seconds|m|min|minutes)?/i);
  if (phraseMatch) {
    const val = Number(phraseMatch[1]);
    const unit = (phraseMatch[2] || 's').toLowerCase();
    if (unit === 'ms') return clampRetryAfterMs(val);
    if (unit === 'm' || unit === 'min' || unit === 'minutes') return clampRetryAfterMs(val * 60_000);
    return clampRetryAfterMs(val * 1000);
  }
  return undefined;
}

export function attachRetryAfterHint(err: unknown, retryAfterMs?: number): Error {
  const errorObj = err instanceof Error ? err : new Error(String(err || 'Unknown error'));
  if (typeof retryAfterMs === 'number' && Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
    (errorObj as Error & { retryAfterMs?: number }).retryAfterMs = clampRetryAfterMs(retryAfterMs);
  }
  return errorObj;
}

export function computeRetryDelayMs(attempt: number, baseMs = 900, jitterMs = 250): number {
  const exp = baseMs * Math.pow(2, Math.max(0, attempt));
  const jitter = Math.floor(Math.random() * Math.max(0, jitterMs));
  return Math.min(4500, exp + jitter);
}

export function resolveApiErrorPayload(
  err: unknown,
  options?: { retryAfterMs?: number; cooldownUntil?: number; now?: number },
): ApiErrorPayload {
  const now = options?.now ?? Date.now();
  const rawMsg = err instanceof Error ? err.message : String(err || 'Unknown server error');
  const safeMsg = redactApiKeys(rawMsg);
  const summary = formatAiErrorSummary(err, 220);
  const parsedHintMs = parseRetryAfterMs(err);
  const explicitMs =
    typeof options?.retryAfterMs === 'number' && options.retryAfterMs > 0
      ? clampRetryAfterMs(options.retryAfterMs)
      : undefined;

  if (safeMsg === 'NO_CONFIGURED_AI_PROVIDERS' || safeMsg === 'MISSING_GEMINI_API_KEY') {
    return {
      status: 503,
      error: 'ยังไม่ได้ตั้งค่า API Key ของ AI ฟรีบนเซิร์ฟเวอร์ กรุณาตั้งค่า GEMINI_API_KEY ใน Settings > Secrets',
      code: 'MISSING_API_KEY',
    };
  }
  if (safeMsg === 'ALL_PROVIDERS_COOLDOWN' || safeMsg === 'GEMINI_QUOTA_COOLDOWN_ACTIVE') {
    const retryMs = explicitMs ?? parsedHintMs ?? 60_000;
    return {
      status: 429,
      error:
        'โมเดล Free Tier ที่ตั้งค่าไว้อยู่ในช่วง Cooldown ชั่วคราว ระบบจะหน่วงจังหวะรอให้อัตโนมัติหรือกดกู้คืนทันทีได้',
      code: 'RATE_LIMITED',
      retryAfterMs: retryMs,
      cooldownUntil: options?.cooldownUntil ?? now + retryMs,
    };
  }
  if (/free tier is not available|GEMINI_FREE_TIER_UNAVAILABLE/i.test(safeMsg)) {
    return {
      status: 403,
      error:
        'โปรเจกต์ของ GEMINI_API_KEY นี้ยังไม่ได้เปิดใช้งาน Free Tier กรุณาตรวจสอบหรือเลือกคีย์ที่เปิด Billing ใน Settings > Secrets (หรือเพิ่มคีย์ฟรีค่ายอื่น เช่น GROQ_API_KEY / OPENROUTER_API_KEY)',
      code: 'FREE_TIER_UNAVAILABLE',
      detail: summary,
    };
  }
  if (/ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(safeMsg)) {
    return {
      status: 403,
      error: 'API Key ไม่มีสิทธิ์ใช้งานโมเดล กรุณาตรวจสอบ GEMINI_API_KEY ใน Settings > Secrets',
      code: 'MISSING_OR_INVALID_KEY_SCOPE',
      detail: summary,
    };
  }
  if (/401|403|PERMISSION_DENIED|PROVIDER_KEY_PERMISSION_DENIED|Authentication Fails|invalid_api_key/i.test(safeMsg)) {
    return {
      status: 403,
      error: 'API Key ไม่มีสิทธิ์ใช้งานโมเดลนี้ กรุณาตรวจสอบคีย์ใน Settings > Secrets',
      code: 'PERMISSION_DENIED',
      detail: summary,
    };
  }
  if (isQuotaExhaustedError(err)) {
    const retryMs = explicitMs ?? parsedHintMs ?? 60_000;
    return {
      status: 429,
      error:
        'โควตา Free Tier เต็มชั่วคราว ระบบจะจัดคิวรอและลองใหม่อัตโนมัติ หรือกดกู้คืนทันทีได้',
      code: 'RATE_LIMITED',
      detail: summary,
      retryAfterMs: retryMs,
      cooldownUntil: options?.cooldownUntil ?? now + retryMs,
    };
  }
  if (isTimeoutError(err)) {
    return {
      status: 504,
      error: 'AI ตอบสนองช้าเกินเวลาที่กำหนด กรุณากด "ลองใหม่" หรือปรับระดับ Thinking เป็น "ตอบไว"',
      code: 'AI_TIMEOUT',
      detail: summary,
    };
  }
  if (/503|UNAVAILABLE|SERVICE_UNAVAILABLE|high demand|overloaded/i.test(safeMsg)) {
    return {
      status: 503,
      error: 'โมเดล Free Tier กำลังมีผู้ใช้งานหนาแน่นชั่วคราว (503) กรุณากด "ลองใหม่"',
      code: 'AI_SERVICE_BUSY',
      detail: summary,
    };
  }
  if (isModelUnavailableError(err)) {
    return {
      status: 502,
      error:
        'โมเดล AI ที่เลือกไม่พร้อมใช้งานหรือไม่มีสิทธิ์เข้าถึงชั่วคราว กรุณาเลือกโหมด "อัตโนมัติ (แนะนำ)" ใน Settings แล้วลองใหม่',
      code: 'MODEL_UNAVAILABLE',
      detail: summary,
    };
  }
  if (/400|API_KEY_INVALID/i.test(safeMsg)) {
    return {
      status: 400,
      error: 'API Key ไม่ถูกต้อง กรุณาตรวจสอบที่ Settings > Secrets',
      code: 'INVALID_KEY',
    };
  }
  return {
    status: 502,
    error: 'ไม่สามารถเชื่อมต่อกับผู้ให้บริการ AI ออนไลน์ได้ในขณะนี้ กรุณากด "ลองใหม่"',
    code: 'UPSTREAM_ERROR',
    detail: summary,
  };
}
