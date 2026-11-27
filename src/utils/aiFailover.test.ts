import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FREE_MODEL,
  clearCommunityAiCooldown,
  clearGeminiKeyBlock,
  getCommunityCooldownInfo,
  isCommunityAiInCooldown,
  isCommunityBudgetOrRateError,
  isCommunityDefinitiveBudgetError,
  isGeminiTemporarilyBlocked,
  markCommunityAiCooldown,
  markGeminiKeyBlocked,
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

test('Community AI circuit breaker activates and expires cleanly on budget/429 errors', () => {
  clearCommunityAiCooldown();
  assert.equal(isCommunityAiInCooldown(1000), false);

  const budgetErr = new Error('POLLINATIONS_RATE_LIMITED_BUDGET: reached its budget');
  assert.equal(isCommunityBudgetOrRateError(budgetErr), true);
  assert.equal(isCommunityDefinitiveBudgetError(budgetErr), true);

  markCommunityAiCooldown('POLLINATIONS_RATE_LIMITED_BUDGET', 10_000, 1000);
  assert.equal(isCommunityAiInCooldown(5000), true);
  const info = getCommunityCooldownInfo(5000);
  assert.equal(info.active, true);
  assert.equal(info.remainingMs, 6000);

  assert.equal(isCommunityAiInCooldown(12_000), false);
  clearCommunityAiCooldown();
});

test('resolveFreeAiMode and resolveFreeModel strictly enforce allowed zero-cost options', () => {
  assert.equal(resolveFreeAiMode('gemini'), 'gemini');
  assert.equal(resolveFreeAiMode('community'), 'community');
  assert.equal(resolveFreeAiMode('invalid'), 'hybrid');

  assert.equal(resolveFreeModel('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
  assert.equal(resolveFreeModel('gemini-1.5-pro'), DEFAULT_FREE_MODEL);
  assert.equal(resolveFreeModel('gemini-3.1-flash-lite-image'), DEFAULT_FREE_MODEL);
});
