import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRetryDelayMs,
  formatAiErrorSummary,
  isClientAbortedError,
  isFreeTierUnavailableError,
  isGeminiFallbackEligibleError,
  isGeminiPermanentKeyError,
  isModelUnavailableError,
  isQuotaExhaustedError,
  isTransientAiError,
  parseRetryAfterHeaderValue,
  parseRetryAfterMs,
  resolveApiErrorPayload,
} from './aiErrorUtils';

const SAMPLE_503_GEMINI_ERROR = new Error(
  JSON.stringify({
    error: {
      message: JSON.stringify(
        {
          error: {
            code: 503,
            message:
              'This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.',
            status: 'UNAVAILABLE',
          },
        },
        null,
        2,
      ),
    },
  }),
);

test('formatAiErrorSummary extracts clean single-line summary from nested Gemini 503 JSON and redacts keys', () => {
  const summary = formatAiErrorSummary(SAMPLE_503_GEMINI_ERROR);
  assert.match(summary, /503/);
  assert.match(summary, /UNAVAILABLE/);
  assert.match(summary, /high demand/i);
  assert.doesNotMatch(summary, /[\r\n]/);

  const secretErr = new Error('Auth failed for key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234');
  const redacted = formatAiErrorSummary(secretErr);
  assert.match(redacted, /\[REDACTED_KEY\]/);
  assert.doesNotMatch(redacted, /AIzaSy/);
});

test('transient 503 high demand error is classified as transient and eligible for fallback, not permanent key error', () => {
  assert.equal(isTransientAiError(SAMPLE_503_GEMINI_ERROR), true);
  assert.equal(isQuotaExhaustedError(SAMPLE_503_GEMINI_ERROR), false);
  assert.equal(isGeminiPermanentKeyError(SAMPLE_503_GEMINI_ERROR), false);
  assert.equal(isGeminiFallbackEligibleError(SAMPLE_503_GEMINI_ERROR), true);
});

test('429 RESOURCE_EXHAUSTED is NOT retried as transient and returns 429 cooldown payload', () => {
  const err429 = new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"Quota exceeded"}}');
  assert.equal(isQuotaExhaustedError(err429), true);
  assert.equal(isTransientAiError(err429), false);
  assert.equal(isGeminiFallbackEligibleError(err429), true);

  const payload = resolveApiErrorPayload(err429);
  assert.equal(payload.status, 429);
  assert.equal(payload.code, 'RATE_LIMITED');
  assert.ok((payload.retryAfterMs || 0) >= 60_000);
});

test('resolveApiErrorPayload maps Gemini 503 high demand cleanly to status 503 AI_SERVICE_BUSY', () => {
  const payload = resolveApiErrorPayload(SAMPLE_503_GEMINI_ERROR);
  assert.equal(payload.status, 503);
  assert.equal(payload.code, 'AI_SERVICE_BUSY');
  assert.match(payload.error, /503/);
  assert.ok(payload.detail && payload.detail.includes('high demand'));
});

test('client aborted errors never trigger fallback', () => {
  const ac = new AbortController();
  ac.abort(new Error('CLIENT_ABORTED'));
  const abortErr = new Error('CLIENT_ABORTED');
  assert.equal(isClientAbortedError(abortErr, ac.signal), true);
  assert.equal(isGeminiFallbackEligibleError(abortErr, ac.signal), false);
});

test('computeRetryDelayMs grows exponentially within safe cap', () => {
  const d0 = computeRetryDelayMs(0, 900, 0);
  const d1 = computeRetryDelayMs(1, 900, 0);
  const d3 = computeRetryDelayMs(3, 900, 0);
  assert.equal(d0, 900);
  assert.equal(d1, 1800);
  assert.equal(d3, 4500);
});

test('formatAiErrorSummary and resolveApiErrorPayload handle multi-provider keys and response_format 400 safely', () => {
  const multiSecret = new Error(
    'Failed gsk_AbCdEf1234567890 and sk-or-v1-AbCdEf1234567890 with Bearer my_secret_token_999',
  );
  const summary = formatAiErrorSummary(multiSecret);
  assert.doesNotMatch(summary, /gsk_AbCd/);
  assert.doesNotMatch(summary, /sk-or-v1/);
  assert.doesNotMatch(summary, /my_secret_token/);
  assert.match(summary, /Bearer \[REDACTED_KEY\]/);

  const rfErr = new Error('HTTP 400: response_format json_object is not supported on this model');
  assert.equal(isGeminiPermanentKeyError(rfErr), false);

  const noKeysPayload = resolveApiErrorPayload(new Error('NO_CONFIGURED_AI_PROVIDERS'));
  assert.equal(noKeysPayload.status, 503);
  assert.equal(noKeysPayload.code, 'MISSING_API_KEY');

  const allCoolPayload = resolveApiErrorPayload(new Error('ALL_PROVIDERS_COOLDOWN'));
  assert.equal(allCoolPayload.status, 429);
  assert.equal(allCoolPayload.code, 'RATE_LIMITED');
});

test('model_not_found / inaccessible model errors trigger fallback without blocking provider API keys', () => {
  const err404 = new Error(
    'HTTP 404: {"error":{"message":"The model `llama-3.1-8b-instant` does not exist or you do not have access to it.","type":"invalid_request_error","code":"model_not_found"}}',
  );
  const err400 = new Error(
    'HTTP 400: {"error":{"code":"model_not_found","message":"The model `llama-3.1-8b-instant` does not exist or you do not have access to it."}}',
  );

  for (const err of [err404, err400]) {
    assert.equal(isModelUnavailableError(err), true);
    assert.equal(isGeminiPermanentKeyError(err), false);
    assert.equal(isGeminiFallbackEligibleError(err), true);
    const payload = resolveApiErrorPayload(err);
    assert.equal(payload.code, 'MODEL_UNAVAILABLE');
  }
});

test('FREE_TIER_UNAVAILABLE 403 error maps to FREE_TIER_UNAVAILABLE and marks key blocked with Secrets guidance', () => {
  const errFreeTier = new Error(
    '403 PERMISSION_DENIED The Gemini API free tier is not available for this project. To use the Gemini API, please set up billing to upgrade to the paid tier at https://aistudio.google.com/billing.',
  );
  assert.equal(isFreeTierUnavailableError(errFreeTier), true);
  assert.equal(isGeminiPermanentKeyError(errFreeTier), true);
  assert.equal(isGeminiFallbackEligibleError(errFreeTier), true);

  const payload = resolveApiErrorPayload(errFreeTier);
  assert.equal(payload.status, 403);
  assert.equal(payload.code, 'FREE_TIER_UNAVAILABLE');
  assert.match(payload.error, /Settings > Secrets/);

  const blockedPayload = resolveApiErrorPayload(new Error('GEMINI_FREE_TIER_UNAVAILABLE'));
  assert.equal(blockedPayload.status, 403);
  assert.equal(blockedPayload.code, 'FREE_TIER_UNAVAILABLE');
});

test('parseRetryAfterMs and parseRetryAfterHeaderValue clamp hints and propagate cooldownUntil', () => {
  assert.equal(parseRetryAfterHeaderValue('18'), 18_000);
  assert.equal(parseRetryAfterHeaderValue('1'), 4_000); // clamped to MIN_RETRY_AFTER_MS
  assert.equal(parseRetryAfterHeaderValue('999'), 180_000); // clamped to MAX_RETRY_AFTER_MS

  assert.equal(
    parseRetryAfterMs(new Error('Please retry in 14.5s due to RPM quota')),
    14_500,
  );
  assert.equal(
    parseRetryAfterMs(new Error('{"details":[{"retryDelay":"22s"}]}')),
    22_000,
  );

  const payload = resolveApiErrorPayload(new Error('ALL_PROVIDERS_COOLDOWN'), {
    retryAfterMs: 12_000,
    now: 100_000,
  });
  assert.equal(payload.retryAfterMs, 12_000);
  assert.equal(payload.cooldownUntil, 112_000);
});
