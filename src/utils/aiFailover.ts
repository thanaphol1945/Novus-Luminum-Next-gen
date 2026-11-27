import crypto from 'crypto';

export type FreeAiMode = 'hybrid' | 'gemini' | 'community';

export const DEFAULT_FREE_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_FREE_MODEL = 'gemini-3.1-flash-lite';
export const ALLOWED_FREE_MODELS = new Set<string>([DEFAULT_FREE_MODEL, FALLBACK_FREE_MODEL]);
export const ALLOWED_FREE_MODES = new Set<string>(['hybrid', 'gemini', 'community']);

let blockedGeminiKeyHash: string | null = null;
let blockedGeminiUntil = 0;

let communityCooldownUntil = 0;
let communityCooldownReason = '';

export function getKeyFingerprint(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
}

export function isGeminiTemporarilyBlocked(apiKey: string, now = Date.now()): boolean {
  if (!apiKey || !blockedGeminiKeyHash || now > blockedGeminiUntil) return false;
  return blockedGeminiKeyHash === getKeyFingerprint(apiKey);
}

export function markGeminiKeyBlocked(apiKey: string, durationMs = 2 * 60 * 1000, now = Date.now()) {
  if (!apiKey) return;
  blockedGeminiKeyHash = getKeyFingerprint(apiKey);
  blockedGeminiUntil = now + Math.max(1000, durationMs);
}

export function clearGeminiKeyBlock() {
  blockedGeminiKeyHash = null;
  blockedGeminiUntil = 0;
}

export function isCommunityBudgetOrRateError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /POLLINATIONS_RATE_LIMITED_BUDGET|POLLINATIONS_RATE_LIMITED_429/i.test(msg);
}

export function isCommunityDefinitiveBudgetError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /POLLINATIONS_RATE_LIMITED_BUDGET/i.test(msg);
}

export function isCommunityAiInCooldown(now = Date.now()): boolean {
  if (!communityCooldownUntil || now >= communityCooldownUntil) {
    if (communityCooldownUntil && now >= communityCooldownUntil) {
      communityCooldownUntil = 0;
      communityCooldownReason = '';
    }
    return false;
  }
  return true;
}

export function getCommunityCooldownInfo(now = Date.now()): {
  active: boolean;
  remainingMs: number;
  reason: string;
} {
  if (!isCommunityAiInCooldown(now)) {
    return { active: false, remainingMs: 0, reason: '' };
  }
  return {
    active: true,
    remainingMs: Math.max(0, communityCooldownUntil - now),
    reason: communityCooldownReason,
  };
}

export function markCommunityAiCooldown(
  reason = 'POLLINATIONS_RATE_LIMITED_429',
  durationMs = 30_000,
  now = Date.now(),
) {
  communityCooldownUntil = now + Math.max(1000, durationMs);
  communityCooldownReason = reason;
}

export function clearCommunityAiCooldown() {
  communityCooldownUntil = 0;
  communityCooldownReason = '';
}

export function resolveFreeAiMode(requested?: unknown): FreeAiMode {
  if (typeof requested === 'string' && ALLOWED_FREE_MODES.has(requested)) {
    return requested as FreeAiMode;
  }
  return 'hybrid';
}

export function resolveFreeModel(requested?: unknown): string {
  if (typeof requested === 'string' && ALLOWED_FREE_MODELS.has(requested)) {
    return requested;
  }
  return DEFAULT_FREE_MODEL;
}
