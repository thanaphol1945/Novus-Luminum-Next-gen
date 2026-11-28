import crypto from 'crypto';
import type { FreeAiMode } from '../types';
import {
  ALLOWED_FREE_MODELS,
  ALLOWED_FREE_MODES,
  DEFAULT_FREE_MODEL,
  FALLBACK_FREE_MODEL,
  FREE_MODEL_CATALOG,
  FREE_MODEL_MAP,
  FREE_PROVIDER_ORDER,
  FREE_PROVIDER_SPECS,
  getDynamicFreeModelSpec,
  getFreeModelSpec,
  resolveFreeAiMode,
  resolveFreeModel,
  type AiProviderId,
  type FreeModelSpec,
} from './aiProviders';

export {
  ALLOWED_FREE_MODELS,
  ALLOWED_FREE_MODES,
  DEFAULT_FREE_MODEL,
  FALLBACK_FREE_MODEL,
  FREE_MODEL_CATALOG,
  FREE_MODEL_MAP,
  FREE_PROVIDER_ORDER,
  FREE_PROVIDER_SPECS,
  getDynamicFreeModelSpec,
  getFreeModelSpec,
  resolveFreeAiMode,
  resolveFreeModel,
};
export type { AiProviderId, FreeModelSpec };

interface CooldownEntry {
  until: number;
  reason: string;
}

const blockedProviderKeyFingerprints = new Map<
  AiProviderId,
  { hash: string; until: number; reason: string }
>();
const providerCooldowns = new Map<AiProviderId, CooldownEntry>();
const modelCooldowns = new Map<string, CooldownEntry>();
const providerRateLimitStrikes = new Map<AiProviderId, { count: number; lastHitAt: number }>();
const modelRateLimitStrikes = new Map<string, { count: number; lastHitAt: number }>();
const providerLastAttemptAt = new Map<AiProviderId, number>();

const STRIKE_DECAY_WINDOW_MS = 3 * 60_000;
const ADAPTIVE_BURST_SCHEDULE_MS = [12_000, 30_000, 75_000];

export function getKeyFingerprint(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
}

export function getProviderKeyBlockInfo(
  provider: AiProviderId,
  apiKey: string,
  now = Date.now(),
): { blocked: boolean; remainingMs: number; reason: string } {
  if (!apiKey) return { blocked: false, remainingMs: 0, reason: '' };
  const entry = blockedProviderKeyFingerprints.get(provider);
  if (!entry || now > entry.until) {
    if (entry && now > entry.until) {
      blockedProviderKeyFingerprints.delete(provider);
    }
    return { blocked: false, remainingMs: 0, reason: '' };
  }
  if (entry.hash !== getKeyFingerprint(apiKey)) {
    return { blocked: false, remainingMs: 0, reason: '' };
  }
  return {
    blocked: true,
    remainingMs: Math.max(0, entry.until - now),
    reason: entry.reason || 'KEY_BLOCKED',
  };
}

export function isProviderKeyBlocked(
  provider: AiProviderId,
  apiKey: string,
  now = Date.now(),
): boolean {
  return getProviderKeyBlockInfo(provider, apiKey, now).blocked;
}

export function markProviderKeyBlocked(
  provider: AiProviderId,
  apiKey: string,
  durationMs = 2 * 60 * 1000,
  now = Date.now(),
  reason = 'KEY_BLOCKED',
) {
  if (!apiKey) return;
  blockedProviderKeyFingerprints.set(provider, {
    hash: getKeyFingerprint(apiKey),
    until: now + Math.max(1000, durationMs),
    reason,
  });
}

export function clearProviderKeyBlock(provider: AiProviderId) {
  blockedProviderKeyFingerprints.delete(provider);
}

export function isProviderCooldownActive(provider: AiProviderId, now = Date.now()): boolean {
  const entry = providerCooldowns.get(provider);
  if (!entry || now >= entry.until) {
    if (entry && now >= entry.until) {
      providerCooldowns.delete(provider);
    }
    return false;
  }
  return true;
}

export function getProviderCooldownInfo(
  provider: AiProviderId,
  now = Date.now(),
): {
  active: boolean;
  remainingMs: number;
  reason: string;
} {
  if (!isProviderCooldownActive(provider, now)) {
    return { active: false, remainingMs: 0, reason: '' };
  }
  const entry = providerCooldowns.get(provider)!;
  return {
    active: true,
    remainingMs: Math.max(0, entry.until - now),
    reason: entry.reason,
  };
}

export function markProviderCooldown(
  provider: AiProviderId,
  reason = 'PROVIDER_QUOTA_COOLDOWN',
  durationMs = 90_000,
  now = Date.now(),
) {
  providerCooldowns.set(provider, {
    until: now + Math.max(1000, durationMs),
    reason,
  });
}

export function clearProviderCooldown(provider: AiProviderId) {
  providerCooldowns.delete(provider);
}

export function isModelCooldownActive(modelId: string, now = Date.now()): boolean {
  const entry = modelCooldowns.get(modelId);
  if (!entry || now >= entry.until) {
    if (entry && now >= entry.until) {
      modelCooldowns.delete(modelId);
    }
    return false;
  }
  return true;
}

export function getModelCooldownReason(modelId: string, now = Date.now()): string {
  if (!isModelCooldownActive(modelId, now)) return '';
  return modelCooldowns.get(modelId)?.reason || '';
}

export function markModelCooldown(
  modelId: string,
  reason = 'MODEL_RATE_LIMITED',
  durationMs = 45_000,
  now = Date.now(),
) {
  modelCooldowns.set(modelId, {
    until: now + Math.max(1000, durationMs),
    reason,
  });
}

export function clearModelCooldown(modelId: string) {
  modelCooldowns.delete(modelId);
}

export function clearAllProviderCooldowns() {
  providerCooldowns.clear();
  modelCooldowns.clear();
  blockedProviderKeyFingerprints.clear();
  providerRateLimitStrikes.clear();
  modelRateLimitStrikes.clear();
  providerLastAttemptAt.clear();
}

export function getProviderPacingDelayMs(
  provider: AiProviderId,
  minGapMs = 1_200,
  now = Date.now(),
): number {
  if (minGapMs <= 0) return 0;
  const lastAt = providerLastAttemptAt.get(provider);
  if (!lastAt || lastAt <= 0) return 0;
  const elapsed = now - lastAt;
  if (elapsed >= minGapMs) return 0;
  return Math.max(0, minGapMs - elapsed);
}

export function markProviderAttempted(provider: AiProviderId, now = Date.now()) {
  providerLastAttemptAt.set(provider, now);
}

export function isProviderWideQuotaError(provider: AiProviderId, errMsg: string): boolean {
  if (provider === 'gemini') {
    // Only treat explicit project/daily/billing limits as provider-wide so per-model RPM/TPM 429s
    // can immediately fail over between Gemini sibling models (e.g. gemini-4-hydrogen -> gemini-3.1-flash-lite).
    return /daily limit|requests per day|PerDay|\bRPD\b|insufficient_quota|billing|credits|monthly limit/i.test(
      errMsg,
    );
  }
  return /insufficient_quota|billing|credits|account|monthly limit|daily limit/i.test(errMsg);
}

export function resetProviderStrike(provider: AiProviderId) {
  providerRateLimitStrikes.delete(provider);
}

export function resetModelStrike(modelId: string) {
  modelRateLimitStrikes.delete(modelId);
}

function nextAdaptiveDurationMs(
  strikeMap: Map<string, { count: number; lastHitAt: number }>,
  key: string,
  hintedRetryAfterMs?: number,
  now = Date.now(),
): number {
  const prev = strikeMap.get(key);
  const decayed = !prev || now - prev.lastHitAt > STRIKE_DECAY_WINDOW_MS;
  const nextCount = decayed ? 1 : prev.count + 1;
  strikeMap.set(key, { count: nextCount, lastHitAt: now });

  if (typeof hintedRetryAfterMs === 'number' && Number.isFinite(hintedRetryAfterMs) && hintedRetryAfterMs > 0) {
    return Math.max(6_000, Math.min(120_000, Math.round(hintedRetryAfterMs)));
  }
  const idx = Math.min(ADAPTIVE_BURST_SCHEDULE_MS.length - 1, Math.max(0, nextCount - 1));
  return ADAPTIVE_BURST_SCHEDULE_MS[idx];
}

export function markAdaptiveProviderCooldown(
  provider: AiProviderId,
  reason = 'PROVIDER_QUOTA_COOLDOWN',
  hintedRetryAfterMs?: number,
  now = Date.now(),
): number {
  const durationMs = nextAdaptiveDurationMs(
    providerRateLimitStrikes as Map<string, { count: number; lastHitAt: number }>,
    provider,
    hintedRetryAfterMs,
    now,
  );
  markProviderCooldown(provider, reason, durationMs, now);
  return durationMs;
}

export function markAdaptiveModelCooldown(
  modelId: string,
  reason = 'MODEL_RATE_LIMITED',
  hintedRetryAfterMs?: number,
  now = Date.now(),
): number {
  const durationMs = nextAdaptiveDurationMs(modelRateLimitStrikes, modelId, hintedRetryAfterMs, now);
  markModelCooldown(modelId, reason, durationMs, now);
  return durationMs;
}

export function getMinimumActiveCooldownInfo(
  mode: FreeAiMode = 'auto',
  env: Record<string, string | undefined> = process.env,
  now = Date.now(),
): {
  active: boolean;
  minRemainingMs: number;
  cooldownUntil: number;
} {
  const configured = getConfiguredProviders(env);
  const scoped = mode === 'gemini' ? configured.filter((p) => p === 'gemini') : configured;
  if (scoped.length === 0) {
    return { active: false, minRemainingMs: 0, cooldownUntil: 0 };
  }
  const statuses = getProviderStatuses(env, now);
  const readyExists = scoped.some((p) => {
    const st = statuses[p];
    if (!st || !st.configured || st.keyBlocked || st.cooldownActive) return false;
    return FREE_MODEL_CATALOG.some(
      (m) => m.provider === p && !isModelCooldownActive(m.id, now),
    );
  });
  if (readyExists) {
    return { active: false, minRemainingMs: 0, cooldownUntil: 0 };
  }
  const remainingCandidates: number[] = [];
  for (const p of scoped) {
    const st = statuses[p];
    if (st && st.remainingMs > 0) {
      remainingCandidates.push(st.remainingMs);
      continue;
    }
    for (const m of FREE_MODEL_CATALOG) {
      if (m.provider !== p) continue;
      const entry = modelCooldowns.get(m.id);
      if (entry && entry.until > now) {
        remainingCandidates.push(entry.until - now);
      }
    }
  }
  if (remainingCandidates.length === 0) {
    return { active: false, minRemainingMs: 0, cooldownUntil: 0 };
  }
  const minRemainingMs = Math.max(1000, Math.min(...remainingCandidates));
  return {
    active: true,
    minRemainingMs,
    cooldownUntil: now + minRemainingMs,
  };
}

// Legacy Gemini-specific aliases kept for backward compatibility
export function isGeminiTemporarilyBlocked(apiKey: string, now = Date.now()): boolean {
  return isProviderKeyBlocked('gemini', apiKey, now);
}

export function markGeminiKeyBlocked(apiKey: string, durationMs = 2 * 60 * 1000, now = Date.now()) {
  markProviderKeyBlocked('gemini', apiKey, durationMs, now);
}

export function clearGeminiKeyBlock() {
  clearProviderKeyBlock('gemini');
}

export function isGeminiQuotaCooldownActive(now = Date.now()): boolean {
  return isProviderCooldownActive('gemini', now);
}

export function getGeminiQuotaCooldownInfo(now = Date.now()) {
  return getProviderCooldownInfo('gemini', now);
}

export function markGeminiQuotaCooldown(
  reason = 'GEMINI_QUOTA_EXHAUSTED_429',
  durationMs = 90_000,
  now = Date.now(),
) {
  markProviderCooldown('gemini', reason, durationMs, now);
}

export function clearGeminiQuotaCooldown() {
  clearProviderCooldown('gemini');
}

export function getProviderApiKey(
  provider: AiProviderId,
  env: Record<string, string | undefined> = process.env,
): string {
  const spec = FREE_PROVIDER_SPECS[provider];
  if (provider === 'gemini') {
    return (env[spec.envVar] || env.GOOGLE_API_KEY || '').trim();
  }
  return (env[spec.envVar] || '').trim();
}

export function getConfiguredProviders(
  env: Record<string, string | undefined> = process.env,
): AiProviderId[] {
  return FREE_PROVIDER_ORDER.filter((provider) => getProviderApiKey(provider, env).length > 0);
}

export function getProviderStatuses(
  env: Record<string, string | undefined> = process.env,
  now = Date.now(),
): Record<
  AiProviderId,
  {
    configured: boolean;
    cooldownActive: boolean;
    remainingMs: number;
    reason: string;
    keyBlocked: boolean;
    blockedReason: string;
  }
> {
  const out = {} as Record<
    AiProviderId,
    {
      configured: boolean;
      cooldownActive: boolean;
      remainingMs: number;
      reason: string;
      keyBlocked: boolean;
      blockedReason: string;
    }
  >;
  for (const provider of FREE_PROVIDER_ORDER) {
    const key = getProviderApiKey(provider, env);
    const cd = getProviderCooldownInfo(provider, now);
    const blockInfo =
      key.length > 0
        ? getProviderKeyBlockInfo(provider, key, now)
        : { blocked: false, remainingMs: 0, reason: '' };

    let cooldownActive = cd.active;
    let remainingMs = cd.active ? cd.remainingMs : blockInfo.remainingMs;
    let reason = cd.reason;

    if (!cooldownActive && !blockInfo.blocked && key.length > 0) {
      const providerModels = FREE_MODEL_CATALOG.filter((m) => m.provider === provider);
      if (providerModels.length > 0) {
        const activeInfos = providerModels.map((m) => {
          const active = isModelCooldownActive(m.id, now);
          const entry = active ? modelCooldowns.get(m.id) : undefined;
          return {
            active,
            remainingMs: entry ? Math.max(0, entry.until - now) : 0,
            reason: entry?.reason || '',
          };
        });
        const allCooled = activeInfos.every((info) => info.active);
        const hasRateOrBusy = activeInfos.some(
          (info) => info.active && !/_UNAVAILABLE/i.test(info.reason),
        );
        if (allCooled && hasRateOrBusy) {
          const rateWaitCandidates = activeInfos
            .filter((info) => !/_UNAVAILABLE/i.test(info.reason) && info.remainingMs > 0)
            .map((info) => info.remainingMs);
          cooldownActive = true;
          remainingMs =
            rateWaitCandidates.length > 0 ? Math.min(...rateWaitCandidates) : remainingMs;
          reason = 'ALL_MODELS_COOLDOWN';
        }
      }
    }

    out[provider] = {
      configured: key.length > 0,
      cooldownActive,
      remainingMs,
      reason,
      keyBlocked: blockInfo.blocked,
      blockedReason: blockInfo.reason,
    };
  }
  return out;
}

export function resolveEmptyAttemptsErrorCode(params: {
  mode: FreeAiMode;
  env?: Record<string, string | undefined>;
  now?: number;
}): string {
  const { mode, env = process.env, now = Date.now() } = params;
  const configured = getConfiguredProviders(env);
  const scopedProviders =
    mode === 'gemini' ? configured.filter((p) => p === 'gemini') : configured;
  if (scopedProviders.length === 0) {
    return mode === 'gemini' ? 'MISSING_GEMINI_API_KEY' : 'NO_CONFIGURED_AI_PROVIDERS';
  }

  const statuses = getProviderStatuses(env, now);
  const allKeyBlocked = scopedProviders.every((p) => statuses[p]?.keyBlocked);
  if (allKeyBlocked) {
    if (scopedProviders.some((p) => statuses[p]?.blockedReason === 'FREE_TIER_UNAVAILABLE')) {
      return 'GEMINI_FREE_TIER_UNAVAILABLE';
    }
    return 'PROVIDER_KEY_PERMISSION_DENIED';
  }

  let hasRateLimited = false;
  let hasModelUnavailable = false;
  for (const p of scopedProviders) {
    if (statuses[p]?.keyBlocked) continue;
    if (statuses[p]?.cooldownActive) {
      hasRateLimited = true;
      continue;
    }
    const providerModels = FREE_MODEL_CATALOG.filter((m) => m.provider === p);
    for (const m of providerModels) {
      const reason = getModelCooldownReason(m.id, now);
      if (!reason) continue;
      if (/_UNAVAILABLE/i.test(reason)) {
        hasModelUnavailable = true;
      } else {
        hasRateLimited = true;
      }
    }
  }

  if (hasRateLimited) {
    return mode === 'gemini' ? 'GEMINI_QUOTA_COOLDOWN_ACTIVE' : 'ALL_PROVIDERS_COOLDOWN';
  }
  if (hasModelUnavailable) {
    return 'NO_ACCESSIBLE_MODELS';
  }
  return mode === 'gemini' ? 'GEMINI_QUOTA_COOLDOWN_ACTIVE' : 'ALL_PROVIDERS_COOLDOWN';
}

const NON_CHAT_MODEL_RE =
  /whisper|tts|audio|transcribe|embed|rerank|guard|moderation|ocr|voxtral|realtime|dall-e|flux|diffusion|sora|veo/i;

export function filterDiscoveredChatModels(provider: AiProviderId, rawIds: string[]): string[] {
  const unique = Array.from(
    new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean)),
  ).filter((id) => !NON_CHAT_MODEL_RE.test(id));

  const scoped =
    provider === 'openrouter'
      ? unique.filter((id) => id === 'openrouter/free' || id.endsWith(':free'))
      : unique;

  const scoreModel = (id: string): number => {
    if (id === 'openrouter/free') return 0;
    if (/gpt-oss-120b/i.test(id)) return 1;
    if (/gpt-oss-20b/i.test(id)) return 2;
    if (/llama-4/i.test(id)) return 3;
    if (/deepseek-chat|deepseek-v3/i.test(id)) return 4;
    if (/qwen3|qwen-3|mistral-small/i.test(id)) return 5;
    if (/llama-3\.3|llama/i.test(id)) return 6;
    if (/preview|compound/i.test(id)) return 9;
    return 7;
  };

  return scoped.sort((a, b) => scoreModel(a) - scoreModel(b));
}

export interface FreeModelAttempt {
  provider: AiProviderId;
  model: string;
  spec: FreeModelSpec;
  isPrimary: boolean;
}

/**
 * Builds the prioritized list of free-tier model attempts for a request:
 * - In `'gemini'` mode: only configured & non-cooled Gemini free models.
 * - In `'auto'` mode: user's preferred free model first (if available), followed by
 *   cross-company failover across configured free providers (Gemini, Groq, OpenRouter :free,
 *   Mistral, Cerebras) plus safe secondary free models on active providers.
 */
export function buildFreeModelAttemptOrder(params: {
  mode: FreeAiMode;
  preferredModel?: unknown;
  env?: Record<string, string | undefined>;
  now?: number;
}): FreeModelAttempt[] {
  const { mode, preferredModel, env = process.env, now = Date.now() } = params;

  const resolvedModelId = resolveFreeModel(preferredModel);
  const preferredSpec = getFreeModelSpec(resolvedModelId);
  const configured = new Set(getConfiguredProviders(env));

  const isEligible = (spec: FreeModelSpec): boolean => {
    if (mode === 'gemini' && spec.provider !== 'gemini') return false;
    if (!configured.has(spec.provider)) return false;
    const key = getProviderApiKey(spec.provider, env);
    if (!key || isProviderKeyBlocked(spec.provider, key, now)) return false;
    if (isProviderCooldownActive(spec.provider, now)) return false;
    if (isModelCooldownActive(spec.id, now)) return false;
    return true;
  };

  const ordered: FreeModelAttempt[] = [];
  const seen = new Set<string>();
  const pushIfEligible = (spec: FreeModelSpec | undefined, isPrimary = false) => {
    if (!spec || seen.has(spec.id)) return;
    if (!isEligible(spec)) return;
    seen.add(spec.id);
    ordered.push({
      provider: spec.provider,
      model: spec.id,
      spec,
      isPrimary,
    });
  };

  // 1. User's chosen preferred model first
  pushIfEligible(preferredSpec, true);

  if (mode === 'gemini') {
    for (const spec of FREE_MODEL_CATALOG) {
      if (spec.provider === 'gemini') {
        pushIfEligible(spec, ordered.length === 0);
      }
    }
    return ordered;
  }

  // 2. Primary default model from each configured free provider (cross-company cascade!)
  for (const provider of FREE_PROVIDER_ORDER) {
    const defaultId = FREE_PROVIDER_SPECS[provider].defaultModel;
    pushIfEligible(FREE_MODEL_MAP.get(defaultId), ordered.length === 0);
  }

  // 3. Secondary free models across configured providers (handles per-model 429 on OpenRouter/Groq)
  for (const spec of FREE_MODEL_CATALOG) {
    pushIfEligible(spec, ordered.length === 0);
  }

  return ordered;
}

/**
 * Parses a single OpenAI-compatible SSE `data: ...` payload line into text delta.
 */
export function extractOpenAiSseDelta(dataLine: string): {
  done: boolean;
  text: string;
} {
  const trimmed = dataLine.trim();
  if (!trimmed) return { done: false, text: '' };
  if (trimmed === '[DONE]') return { done: true, text: '' };
  try {
    const parsed = JSON.parse(trimmed) as {
      choices?: Array<{
        delta?: { content?: string | null; reasoning_content?: string | null };
        message?: { content?: string | null };
      }>;
    };
    const choice = parsed?.choices?.[0];
    const deltaText = choice?.delta?.content ?? choice?.message?.content ?? '';
    return {
      done: false,
      text: typeof deltaText === 'string' ? deltaText : '',
    };
  } catch {
    return { done: false, text: '' };
  }
}
