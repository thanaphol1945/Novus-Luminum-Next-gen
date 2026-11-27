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
  getFreeModelSpec,
  resolveFreeAiMode,
  resolveFreeModel,
};
export type { AiProviderId, FreeModelSpec };

interface CooldownEntry {
  until: number;
  reason: string;
}

const blockedProviderKeyFingerprints = new Map<AiProviderId, { hash: string; until: number }>();
const providerCooldowns = new Map<AiProviderId, CooldownEntry>();
const modelCooldowns = new Map<string, CooldownEntry>();

export function getKeyFingerprint(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
}

export function isProviderKeyBlocked(
  provider: AiProviderId,
  apiKey: string,
  now = Date.now(),
): boolean {
  if (!apiKey) return false;
  const entry = blockedProviderKeyFingerprints.get(provider);
  if (!entry || now > entry.until) {
    if (entry && now > entry.until) {
      blockedProviderKeyFingerprints.delete(provider);
    }
    return false;
  }
  return entry.hash === getKeyFingerprint(apiKey);
}

export function markProviderKeyBlocked(
  provider: AiProviderId,
  apiKey: string,
  durationMs = 2 * 60 * 1000,
  now = Date.now(),
) {
  if (!apiKey) return;
  blockedProviderKeyFingerprints.set(provider, {
    hash: getKeyFingerprint(apiKey),
    until: now + Math.max(1000, durationMs),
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
    }
  >;
  for (const provider of FREE_PROVIDER_ORDER) {
    const key = getProviderApiKey(provider, env);
    const cd = getProviderCooldownInfo(provider, now);
    out[provider] = {
      configured: key.length > 0,
      cooldownActive: cd.active,
      remainingMs: cd.remainingMs,
      reason: cd.reason,
      keyBlocked: key.length > 0 ? isProviderKeyBlocked(provider, key, now) : false,
    };
  }
  return out;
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
