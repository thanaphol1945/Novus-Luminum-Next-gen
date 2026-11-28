import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FREE_MODEL,
  FREE_MODEL_CATALOG,
  buildFreeModelAttemptOrder,
  clearAllProviderCooldowns,
  clearGeminiKeyBlock,
  clearGeminiQuotaCooldown,
  extractOpenAiSseDelta,
  filterDiscoveredChatModels,
  getConfiguredProviders,
  getGeminiQuotaCooldownInfo,
  getMinimumActiveCooldownInfo,
  getProviderPacingDelayMs,
  getProviderStatuses,
  isGeminiQuotaCooldownActive,
  isGeminiTemporarilyBlocked,
  isProviderCooldownActive,
  isProviderWideQuotaError,
  markAdaptiveProviderCooldown,
  markGeminiKeyBlocked,
  markGeminiQuotaCooldown,
  markModelCooldown,
  markProviderAttempted,
  markProviderCooldown,
  markProviderKeyBlocked,
  resetProviderStrike,
  resolveEmptyAttemptsErrorCode,
  resolveFreeAiMode,
  resolveFreeModel,
} from './aiFailover';

test('Gemini temporary key blocking respects fingerprint and expiry', () => {
  clearGeminiKeyBlock();
  const keyA = 'AIzaTestKeyA_1234567890';
  const keyB = 'AIzaTestKeyB_0987654321';

  assert.equal(isGeminiTemporarilyBlocked(keyA, 1000), false);
  markGeminiKeyBlocked(keyA, 5000, 1000);
  assert.equal(isGeminiTemporarilyBlocked(keyA, 3000), true);
  assert.equal(isGeminiTemporarilyBlocked(keyB, 3000), false);
  assert.equal(isGeminiTemporarilyBlocked(keyA, 7000), false);
  clearGeminiKeyBlock();
});

test('Gemini Free Tier quota cooldown activates and expires cleanly on 429 errors', () => {
  clearGeminiQuotaCooldown();
  assert.equal(isGeminiQuotaCooldownActive(1000), false);

  markGeminiQuotaCooldown('GEMINI_QUOTA_EXHAUSTED_429', 90_000, 1000);
  assert.equal(isGeminiQuotaCooldownActive(5000), true);
  const info = getGeminiQuotaCooldownInfo(5000);
  assert.equal(info.active, true);
  assert.equal(info.remainingMs, 86_000);
  assert.equal(info.reason, 'GEMINI_QUOTA_EXHAUSTED_429');

  assert.equal(isGeminiQuotaCooldownActive(92_000), false);
  clearGeminiQuotaCooldown();
});

test('resolveFreeAiMode migrates legacy modes and enforces zero-cost free-tier models across companies', () => {
  assert.equal(resolveFreeAiMode('auto'), 'auto');
  assert.equal(resolveFreeAiMode('gemini'), 'gemini');
  assert.equal(resolveFreeAiMode('offline'), 'auto');
  assert.equal(resolveFreeAiMode('hybrid'), 'auto');
  assert.equal(resolveFreeAiMode('multi'), 'auto');
  assert.equal(resolveFreeAiMode('community'), 'auto');
  assert.equal(resolveFreeAiMode('invalid'), 'auto');

  assert.equal(resolveFreeModel('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
  assert.equal(resolveFreeModel('openai/gpt-oss-120b'), 'openai/gpt-oss-120b');
  assert.equal(resolveFreeModel('openrouter/free'), 'openrouter/free');
  assert.equal(resolveFreeModel('deepseek/deepseek-chat-v3-0324:free'), 'deepseek/deepseek-chat-v3-0324:free');
  assert.equal(resolveFreeModel('mistral-small-latest'), 'mistral-small-latest');
  assert.equal(resolveFreeModel('llama-3.3-70b'), 'llama-3.3-70b');
  // Paid / unsupported models must always fall back to DEFAULT_FREE_MODEL
  assert.equal(resolveFreeModel('gemini-1.5-pro'), DEFAULT_FREE_MODEL);
  assert.equal(resolveFreeModel('gemini-4-carbon'), DEFAULT_FREE_MODEL);
  assert.equal(resolveFreeModel('gemini-3.1-flash-lite-image'), DEFAULT_FREE_MODEL);
  assert.equal(resolveFreeModel('openai/gpt-4o'), DEFAULT_FREE_MODEL);
  // Deprecated / restricted Groq Llama models migrate smoothly to active Groq production models
  assert.equal(resolveFreeModel('llama-3.1-8b-instant'), 'openai/gpt-oss-20b');
  assert.equal(resolveFreeModel('llama-3.3-70b-versatile'), 'openai/gpt-oss-120b');
  assert.equal(
    FREE_MODEL_CATALOG.some((m) => m.id === 'llama-3.1-8b-instant' || m.id === 'llama-3.3-70b-versatile'),
    false,
  );

  // Every OpenRouter model in catalog must be openrouter/free or carry :free suffix
  const openRouterModels = FREE_MODEL_CATALOG.filter((m) => m.provider === 'openrouter');
  assert.ok(openRouterModels.length >= 4);
  for (const m of openRouterModels) {
    assert.ok(m.id === 'openrouter/free' || m.id.endsWith(':free'), `OpenRouter model ${m.id} must be free`);
  }
});

test('per-provider and per-model cooldowns isolate failures and cascade across configured free companies', () => {
  clearAllProviderCooldowns();
  const env = {
    GEMINI_API_KEY: 'AIzaTest_1234567890',
    GROQ_API_KEY: 'gsk_test_1234567890',
    OPENROUTER_API_KEY: 'sk-or-v1-test_1234567890',
  };

  assert.deepEqual(getConfiguredProviders(env), ['gemini', 'groq', 'openrouter']);

  // In auto mode, Gemini is prioritized first when ready
  const initialAuto = buildFreeModelAttemptOrder({ mode: 'auto', preferredModel: 'gemini-4-hydrogen', env });
  assert.equal(initialAuto[0]?.provider, 'gemini');
  assert.equal(initialAuto[0]?.model, 'gemini-4-hydrogen');

  // When Gemini enters cooldown, Groq & OpenRouter :free remain ready and prioritized!
  markProviderCooldown('gemini', 'GEMINI_QUOTA_429', 60_000, 1000);
  assert.equal(isProviderCooldownActive('gemini', 2000), true);
  assert.equal(isProviderCooldownActive('groq', 2000), false);

  const autoAfterGemini429 = buildFreeModelAttemptOrder({
    mode: 'auto',
    preferredModel: 'gemini-4-hydrogen',
    env,
    now: 2000,
  });
  assert.equal(autoAfterGemini429.some((a) => a.provider === 'gemini'), false);
  assert.equal(autoAfterGemini429[0]?.provider, 'groq');
  assert.equal(autoAfterGemini429[0]?.model, 'openai/gpt-oss-120b');
  assert.ok(autoAfterGemini429.some((a) => a.provider === 'openrouter'));

  // In gemini-only mode, cooled Gemini yields empty list -> client falls back offline
  assert.deepEqual(
    buildFreeModelAttemptOrder({
      mode: 'gemini',
      preferredModel: 'gemini-4-hydrogen',
      env,
      now: 2000,
    }),
    [],
  );

  // Per-model cooldown on OpenRouter :free leaves sibling :free models on OpenRouter usable
  markModelCooldown('deepseek/deepseek-chat-v3-0324:free', 'MODEL_429', 45_000, 2000);
  const orOnlyEnv = { OPENROUTER_API_KEY: 'sk-or-v1-test_1234567890' };
  const orCascade = buildFreeModelAttemptOrder({
    mode: 'auto',
    preferredModel: 'deepseek/deepseek-chat-v3-0324:free',
    env: orOnlyEnv,
    now: 3000,
  });
  assert.ok(orCascade.length >= 3);
  assert.equal(
    orCascade.some((a) => a.model === 'deepseek/deepseek-chat-v3-0324:free'),
    false,
  );
  assert.ok(orCascade.some((a) => a.model === 'meta-llama/llama-3.3-70b-instruct:free'));

  clearAllProviderCooldowns();
});

test('extractOpenAiSseDelta parses text deltas and [DONE] markers cleanly', () => {
  assert.deepEqual(
    extractOpenAiSseDelta('{"choices":[{"delta":{"content":"สวัสดี"}}]}'),
    { done: false, text: 'สวัสดี' },
  );
  assert.deepEqual(extractOpenAiSseDelta('[DONE]'), { done: true, text: '' });
  assert.deepEqual(extractOpenAiSseDelta('{malformed'), { done: false, text: '' });
});

test('resolveEmptyAttemptsErrorCode distinguishes FREE_TIER_UNAVAILABLE key block from 429 rate-limit cooldown', () => {
  clearAllProviderCooldowns();
  const geminiOnlyEnv = { GEMINI_API_KEY: 'AIzaNoFreeTier_1234567890' };

  markProviderKeyBlocked(
    'gemini',
    geminiOnlyEnv.GEMINI_API_KEY,
    15 * 60_000,
    1000,
    'FREE_TIER_UNAVAILABLE',
  );

  const statuses = getProviderStatuses(geminiOnlyEnv, 2000);
  assert.equal(statuses.gemini.keyBlocked, true);
  assert.equal(statuses.gemini.blockedReason, 'FREE_TIER_UNAVAILABLE');

  assert.deepEqual(
    buildFreeModelAttemptOrder({ mode: 'auto', preferredModel: 'gemini-4-hydrogen', env: geminiOnlyEnv, now: 2000 }),
    [],
  );
  assert.equal(
    resolveEmptyAttemptsErrorCode({ mode: 'auto', env: geminiOnlyEnv, now: 2000 }),
    'GEMINI_FREE_TIER_UNAVAILABLE',
  );

  // If Gemini is key-blocked and Groq models all failed with _UNAVAILABLE, do NOT falsely report RATE_LIMITED
  const geminiAndGroqEnv = {
    GEMINI_API_KEY: 'AIzaNoFreeTier_1234567890',
    GROQ_API_KEY: 'gsk_test_1234567890',
  };
  for (const m of FREE_MODEL_CATALOG.filter((spec) => spec.provider === 'groq')) {
    markModelCooldown(m.id, `${m.id}_UNAVAILABLE`, 15 * 60_000, 2000);
  }
  assert.equal(
    resolveEmptyAttemptsErrorCode({ mode: 'auto', env: geminiAndGroqEnv, now: 2500 }),
    'NO_ACCESSIBLE_MODELS',
  );

  // filterDiscoveredChatModels strips audio/guard/paid models and keeps prioritized chat models
  assert.deepEqual(
    filterDiscoveredChatModels('groq', [
      'whisper-large-v3',
      'meta-llama/llama-guard-4-12b',
      'openai/gpt-oss-20b',
      'openai/gpt-oss-120b',
    ]),
    ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
  );
  assert.deepEqual(
    filterDiscoveredChatModels('openrouter', [
      'openai/gpt-4o',
      'anthropic/claude-3.5-sonnet',
      'deepseek/deepseek-chat-v3-0324:free',
      'openrouter/free',
    ]),
    ['openrouter/free', 'deepseek/deepseek-chat-v3-0324:free'],
  );

  clearAllProviderCooldowns();
});

test('adaptive provider strike schedule escalates short cooldowns cleanly and computes minimum active cooldown', () => {
  clearAllProviderCooldowns();
  const env = {
    GEMINI_API_KEY: 'AIzaTest_1234567890',
    GROQ_API_KEY: 'gsk_test_1234567890',
  };

  const d1 = markAdaptiveProviderCooldown('gemini', 'RATE_LIMIT', undefined, 1_000);
  const d2 = markAdaptiveProviderCooldown('gemini', 'RATE_LIMIT', undefined, 2_000);
  const d3 = markAdaptiveProviderCooldown('gemini', 'RATE_LIMIT', undefined, 3_000);
  assert.equal(d1, 12_000);
  assert.equal(d2, 30_000);
  assert.equal(d3, 75_000);

  // Still ready because Groq is not cooled
  assert.equal(getMinimumActiveCooldownInfo('auto', env, 4_000).active, false);

  // Cool Groq with a shorter explicit hint -> minimum remaining across all cooled providers is Groq's 14s
  const groqDur = markAdaptiveProviderCooldown('groq', 'RATE_LIMIT', 14_000, 4_000);
  assert.equal(groqDur, 14_000);
  const minInfo = getMinimumActiveCooldownInfo('auto', env, 4_000);
  assert.equal(minInfo.active, true);
  assert.equal(minInfo.minRemainingMs, 14_000);

  // Reset strike resets back to first 12s tier on next failure
  resetProviderStrike('gemini');
  const dAfterReset = markAdaptiveProviderCooldown('gemini', 'RATE_LIMIT', undefined, 5_000);
  assert.equal(dAfterReset, 12_000);

  clearAllProviderCooldowns();
});

test('Gemini RPM 429 isolates per-model cooldown for sibling failover while daily exhaustion triggers provider-wide cooldown', () => {
  clearAllProviderCooldowns();
  const geminiOnlyEnv = { GEMINI_API_KEY: 'AIzaTest_1234567890' };

  assert.equal(
    isProviderWideQuotaError('gemini', '429 RESOURCE_EXHAUSTED: GenerateRequestsPerMinutePerProjectPerModel'),
    false,
  );
  assert.equal(
    isProviderWideQuotaError('gemini', '429 RESOURCE_EXHAUSTED: GenerateRequestsPerDayPerProject'),
    true,
  );

  // Cooling gemini-4-hydrogen leaves gemini-3.1-flash-lite immediately ready in both gemini & auto modes
  markModelCooldown('gemini-4-hydrogen', 'gemini-4-hydrogen_RATE_LIMITED_429', 30_000, 1_000);
  const geminiCascade = buildFreeModelAttemptOrder({
    mode: 'gemini',
    preferredModel: 'gemini-4-hydrogen',
    env: geminiOnlyEnv,
    now: 2_000,
  });
  assert.equal(geminiCascade.length, 1);
  assert.equal(geminiCascade[0]?.model, 'gemini-3.1-flash-lite');
  assert.equal(getProviderStatuses(geminiOnlyEnv, 2_000).gemini.cooldownActive, false);

  // Once all Gemini models are rate-limited, provider status reflects cooldownActive cleanly
  markModelCooldown('gemini-3.1-flash-lite', 'gemini-3.1-flash-lite_RATE_LIMITED_429', 15_000, 2_000);
  const fullCoolStatus = getProviderStatuses(geminiOnlyEnv, 3_000).gemini;
  assert.equal(fullCoolStatus.cooldownActive, true);
  assert.equal(fullCoolStatus.reason, 'ALL_MODELS_COOLDOWN');
  assert.equal(fullCoolStatus.remainingMs, 14_000);

  // Provider pacing helper computes remaining gap cleanly
  markProviderAttempted('gemini', 10_000);
  assert.equal(getProviderPacingDelayMs('gemini', 1_200, 10_400), 800);
  assert.equal(getProviderPacingDelayMs('gemini', 1_200, 11_500), 0);

  clearAllProviderCooldowns();
});

