export interface ApiErrorPayload {
  status: number;
  error: string;
  code: string;
  detail?: string;
  retryAfterMs?: number;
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

export function isGeminiPermanentKeyError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (/response_format|json_object/i.test(msg)) return false;
  return /MISSING_GEMINI_API_KEY|MISSING_PROVIDER_API_KEY|NO_CONFIGURED_AI_PROVIDERS|free tier is not available|ACCESS_TOKEN_SCOPE_INSUFFICIENT|PERMISSION_DENIED|API_KEY_INVALID|invalid_api_key|Incorrect API key|Authentication Fails|"status"\s*:\s*(400|401|403)\b|\bHTTP\s*(400|401|403)\b|\bstatus\s+(400|401|403)\b|\((400|401|403)\)/i.test(
    msg,
  );
}

export function isGeminiFallbackEligibleError(err: unknown, signal?: AbortSignal): boolean {
  if (isClientAbortedError(err, signal)) return false;
  if (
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

export function computeRetryDelayMs(attempt: number, baseMs = 900, jitterMs = 250): number {
  const exp = baseMs * Math.pow(2, Math.max(0, attempt));
  const jitter = Math.floor(Math.random() * Math.max(0, jitterMs));
  return Math.min(4500, exp + jitter);
}

export function resolveApiErrorPayload(err: unknown): ApiErrorPayload {
  const rawMsg = err instanceof Error ? err.message : String(err || 'Unknown server error');
  const safeMsg = redactApiKeys(rawMsg);
  const summary = formatAiErrorSummary(err, 220);

  if (safeMsg === 'OFFLINE_MODE_REQUESTED') {
    return {
      status: 503,
      error: 'กำลังใช้งาน Offline Template Engine ตามที่ตั้งค่าไว้',
      code: 'OFFLINE_MODE',
    };
  }
  if (safeMsg === 'NO_CONFIGURED_AI_PROVIDERS' || safeMsg === 'MISSING_GEMINI_API_KEY') {
    return {
      status: 503,
      error: 'ยังไม่ได้ตั้งค่าคีย์ Free AI บนเซิร์ฟเวอร์ ระบบจะสลับไปใช้ Offline Narrative Engine อัตโนมัติ',
      code: 'MISSING_API_KEY',
    };
  }
  if (safeMsg === 'ALL_PROVIDERS_COOLDOWN') {
    return {
      status: 429,
      error:
        'โมเดล Free Tier ทุกตัวที่ตั้งค่าไว้อยู่ในช่วง Cooldown ชั่วคราว ระบบจะเล่นต่อผ่าน Offline Engine อัตโนมัติ',
      code: 'RATE_LIMITED',
      retryAfterMs: 60_000,
    };
  }
  if (/free tier is not available/i.test(safeMsg)) {
    return {
      status: 403,
      error:
        'โปรเจกต์ของ API Key นี้ยังไม่ได้เปิดใช้งาน Free Tier ระบบจะเล่นต่อผ่าน Offline Engine อัตโนมัติ',
      code: 'FREE_TIER_UNAVAILABLE',
      detail: summary,
    };
  }
  if (/ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(safeMsg)) {
    return {
      status: 403,
      error: 'ไม่พบ API Key ที่ใช้งานได้ ระบบจะสลับไปใช้ Offline Engine อัตโนมัติ',
      code: 'MISSING_OR_INVALID_KEY_SCOPE',
      detail: summary,
    };
  }
  if (/401|403|PERMISSION_DENIED|Authentication Fails|invalid_api_key/i.test(safeMsg)) {
    return {
      status: 403,
      error: 'API Key ไม่มีสิทธิ์ใช้งานโมเดลนี้ ระบบจะสลับไปใช้ Offline Engine อัตโนมัติ',
      code: 'PERMISSION_DENIED',
      detail: summary,
    };
  }
  if (isQuotaExhaustedError(err)) {
    return {
      status: 429,
      error:
        'โควตา Free Tier เต็มชั่วคราว ระบบเข้าสู่ช่วง Cooldown และสลับไปใช้ Offline Engine อัตโนมัติ',
      code: 'RATE_LIMITED',
      detail: summary,
      retryAfterMs: 90_000,
    };
  }
  if (isTimeoutError(err)) {
    return {
      status: 504,
      error: 'AI ตอบสนองช้าเกินเวลาที่กำหนด สามารถเล่นต่อในโหมดออฟไลน์หรือลองใหม่ภายหลัง',
      code: 'AI_TIMEOUT',
      detail: summary,
    };
  }
  if (/503|UNAVAILABLE|SERVICE_UNAVAILABLE|high demand|overloaded/i.test(safeMsg)) {
    return {
      status: 503,
      error: 'โมเดล Free Tier กำลังมีผู้ใช้งานหนาแน่นชั่วคราว (503) ระบบพร้อมสลับไปใช้โหมดออฟไลน์',
      code: 'AI_SERVICE_BUSY',
      detail: summary,
    };
  }
  if (/400|API_KEY_INVALID/i.test(safeMsg)) {
    return {
      status: 400,
      error: 'API Key ไม่ถูกต้อง กรุณาตรวจสอบที่ Settings > Secrets หรือเล่นต่อในโหมดออฟไลน์',
      code: 'INVALID_KEY',
    };
  }
  return {
    status: 502,
    error: 'ไม่สามารถเชื่อมต่อกับผู้ให้บริการ AI ออนไลน์ได้ในขณะนี้ ระบบพร้อมใช้งานโหมดออฟไลน์ฟรี 100%',
    code: 'UPSTREAM_ERROR',
    detail: summary,
  };
}
