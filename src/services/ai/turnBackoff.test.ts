import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTurnStreamError,
  computeTurnBackoffDecision,
  isTurnRetrySkippedError,
  TurnRetrySkippedError,
} from './turnBackoff';
import { ApiError, aiRequestManager, requestAiTurnStream, type TurnRetryInfo } from '../api';
import { DEFAULT_SETTINGS, PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../../utils/storyEngine';

test('classifyTurnStreamError distinguishes rate_limit, transient, non_retryable, and aborted errors', () => {
  assert.equal(classifyTurnStreamError(new ApiError('Rate limit', 429, 'RATE_LIMITED')), 'rate_limit');
  assert.equal(classifyTurnStreamError(new ApiError('Busy', 503, 'AI_SERVICE_BUSY')), 'transient');
  assert.equal(classifyTurnStreamError(new ApiError('Incomplete', 502, 'INCOMPLETE_STREAM')), 'transient');
  assert.equal(classifyTurnStreamError(new TypeError('fetch failed')), 'transient');
  assert.equal(classifyTurnStreamError(new ApiError('Forbidden', 403, 'FREE_TIER_UNAVAILABLE')), 'non_retryable');
  assert.equal(classifyTurnStreamError(new ApiError('Bad key', 401, 'INVALID_KEY')), 'non_retryable');
  assert.equal(classifyTurnStreamError(new TurnRetrySkippedError()), 'non_retryable');

  const ac = new AbortController();
  ac.abort();
  assert.equal(classifyTurnStreamError(new Error('anything'), ac.signal), 'aborted');
});

test('computeTurnBackoffDecision escalates delays exponentially up to 3 retries and fast-fails long 429 cooldowns', () => {
  const transientErr = new ApiError('503 Service Unavailable', 503, 'AI_SERVICE_BUSY');

  const d0 = computeTurnBackoffDecision({ err: transientErr, retryIndex: 0, jitterFn: () => 0 });
  const d1 = computeTurnBackoffDecision({ err: transientErr, retryIndex: 1, jitterFn: () => 0 });
  const d2 = computeTurnBackoffDecision({ err: transientErr, retryIndex: 2, jitterFn: () => 0 });
  const d3 = computeTurnBackoffDecision({ err: transientErr, retryIndex: 3, jitterFn: () => 0 });

  assert.equal(d0.shouldRetry, true);
  assert.equal(d0.attempt, 1);
  assert.equal(d0.maxAttempts, 3);
  assert.equal(d0.delayMs, 2000);

  assert.equal(d1.shouldRetry, true);
  assert.equal(d1.attempt, 2);
  assert.equal(d1.delayMs, 4400);

  assert.equal(d2.shouldRetry, true);
  assert.equal(d2.attempt, 3);
  assert.equal(d2.delayMs, 9680);

  assert.equal(d3.shouldRetry, false);
  assert.equal(d3.skipReason, 'max_retries');

  // Short 429 Retry-After (5s) auto-waits and escalates beyond 5s on repeat
  const short429 = new ApiError('429', 429, 'RATE_LIMITED', undefined, 5_000);
  const r0 = computeTurnBackoffDecision({ err: short429, retryIndex: 0, jitterFn: () => 0 });
  const r2 = computeTurnBackoffDecision({ err: short429, retryIndex: 2, jitterFn: () => 0 });
  assert.equal(r0.shouldRetry, true);
  assert.equal(r0.delayMs, 5_000);
  assert.equal(r2.shouldRetry, true);
  assert.equal(r2.delayMs, 9_680);

  // Medium 429 Retry-After (25s <= 30s cap) auto-waits cleanly instead of failing early
  const medium429 = new ApiError('429', 429, 'RATE_LIMITED', undefined, 25_000);
  const mediumDecision = computeTurnBackoffDecision({ err: medium429, retryIndex: 0, jitterFn: () => 0 });
  assert.equal(mediumDecision.shouldRetry, true);
  assert.equal(mediumDecision.delayMs, 25_000);

  // Long 429 Retry-After (> 30s) fast-fails immediately so action saves to Outbox
  const long429 = new ApiError('429', 429, 'RATE_LIMITED', undefined, 45_000);
  const longDecision = computeTurnBackoffDecision({ err: long429, retryIndex: 0, jitterFn: () => 0 });
  assert.equal(longDecision.shouldRetry, false);
  assert.equal(longDecision.skipReason, 'long_cooldown');
  assert.equal(longDecision.delayMs, 45_000);
});

test('requestAiTurnStream dynamically escalates wait times on repeated 429/503, publishes manager state, and recovers', async () => {
  aiRequestManager.clearCooldown();
  const originalFetch = globalThis.fetch;
  const session = createInitialSession(PRESET_WORLDS[0]);
  const retryEvents: TurnRetryInfo[] = [];
  const observedManagerSnapshots: Array<{ retrying: boolean; attempt: number; max: number }> = [];
  const recordedDelays: number[] = [];

  let callCount = 0;
  globalThis.fetch = (async () => {
    callCount += 1;
    if (callCount === 1) {
      return new Response(
        JSON.stringify({ error: 'Rate limit hit', code: 'RATE_LIMITED', retryAfterMs: 4000 }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (callCount === 2) {
      return new Response(
        JSON.stringify({ error: 'Model overloaded', code: 'AI_SERVICE_BUSY' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (callCount === 3) {
      return new Response(
        JSON.stringify({ error: 'Rate limit hit again', code: 'RATE_LIMITED', retryAfterMs: 4000 }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      );
    }
    const sse =
      `event: done\ndata: ${JSON.stringify({
        turnResult: {
          narration: 'กู้คืนการเชื่อมต่อสำเร็จและเล่าเรื่องต่อได้ทันที',
          emotion: 'calm',
          mood: 'สงบ',
          affinityDelta: 1,
          tensionDelta: 0,
        },
      })}\n\n`;
    return new Response(sse, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
    });
  }) as typeof fetch;

  try {
    const result = await requestAiTurnStream(
      session,
      'ทดสอบสตรีมต่อเนื่อง',
      'ic',
      DEFAULT_SETTINGS,
      '',
      {
        onRetry: (info) => retryEvents.push(info),
        backoffOptions: {
          jitterFn: () => 0,
          sleepImpl: async (ms) => {
            recordedDelays.push(ms);
            const snap = aiRequestManager.getSnapshot();
            observedManagerSnapshots.push({
              retrying: snap.autoRetrying,
              attempt: snap.autoRetryAttempt,
              max: snap.autoRetryMaxAttempts,
            });
          },
        },
      },
    );

    assert.equal(callCount, 4);
    assert.equal(result.narration, 'กู้คืนการเชื่อมต่อสำเร็จและเล่าเรื่องต่อได้ทันที');
    assert.equal(retryEvents.length, 3);
    assert.equal(retryEvents[0].attempt, 1);
    assert.equal(retryEvents[0].kind, 'rate_limit');
    assert.equal(retryEvents[0].delayMs, 4000);
    assert.equal(retryEvents[1].attempt, 2);
    assert.equal(retryEvents[1].kind, 'transient');
    assert.equal(retryEvents[1].delayMs, 4400);
    assert.equal(retryEvents[2].attempt, 3);
    assert.equal(retryEvents[2].kind, 'rate_limit');
    assert.equal(retryEvents[2].delayMs, 9680);
    assert.ok(recordedDelays[1] > recordedDelays[0]);
    assert.ok(recordedDelays[2] > recordedDelays[1]);
    assert.deepEqual(observedManagerSnapshots, [
      { retrying: true, attempt: 1, max: 3 },
      { retrying: true, attempt: 2, max: 3 },
      { retrying: true, attempt: 3, max: 3 },
    ]);
    assert.equal(aiRequestManager.getSnapshot().autoRetrying, false);
  } finally {
    globalThis.fetch = originalFetch;
    aiRequestManager.clearCooldown();
    aiRequestManager.dispose();
  }
});

test('requestAiTurnStream routes long 429 directly to failure without sleeping and honors requestSkipAutoRetry', async () => {
  aiRequestManager.clearCooldown();
  const originalFetch = globalThis.fetch;
  const session = createInitialSession(PRESET_WORLDS[0]);

  // 1) Long 429 (> 30s) should NOT retry or sleep
  let fetchCalls = 0;
  let sleepCalled = false;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response(
      JSON.stringify({ error: 'Long rate limit', code: 'RATE_LIMITED', retryAfterMs: 45_000 }),
      { status: 429, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    await assert.rejects(
      requestAiTurnStream(session, 'ทดสอบพักนาน', 'ic', DEFAULT_SETTINGS, '', {
        backoffOptions: {
          sleepImpl: async () => {
            sleepCalled = true;
          },
        },
      }),
      (err: unknown) => err instanceof ApiError && err.code === 'RATE_LIMITED',
    );
    assert.equal(fetchCalls, 1);
    assert.equal(sleepCalled, false);
    assert.equal(aiRequestManager.getSnapshot().cooldownActive, true);

    // 2) Manual skip during real waitRetryBackoff immediately rejects with TurnRetrySkippedError
    aiRequestManager.clearCooldown();
    fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(
        JSON.stringify({ error: 'Transient 503', code: 'AI_SERVICE_BUSY' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    setTimeout(() => {
      aiRequestManager.requestSkipAutoRetry();
    }, 30);

    await assert.rejects(
      requestAiTurnStream(session, 'ทดสอบข้ามไป Outbox', 'ic', DEFAULT_SETTINGS),
      (err: unknown) => isTurnRetrySkippedError(err),
    );
    assert.equal(fetchCalls, 1);
    assert.equal(aiRequestManager.getSnapshot().autoRetrying, false);
  } finally {
    globalThis.fetch = originalFetch;
    aiRequestManager.clearCooldown();
    aiRequestManager.dispose();
  }
});
