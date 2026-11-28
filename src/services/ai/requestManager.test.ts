import test from 'node:test';
import assert from 'node:assert/strict';
import { AiRequestManager } from './requestManager';

test('AiRequestManager preempts lower-priority tasks so story turns overtake background jobs', async () => {
  const manager = new AiRequestManager(1, 10_000, { minBackgroundGapMs: 0 });
  const executionOrder: string[] = [];

  let releaseFirst!: () => void;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });

  const first = manager.execute({
    priority: 'interactive',
    remoteCall: async () => {
      executionOrder.push('interactive-1');
      await firstGate;
      return 'first';
    },
  });

  const bg = manager.execute({
    priority: 'background',
    remoteCall: async () => {
      executionOrder.push('background-portrait');
      return 'bg';
    },
  });

  const story = manager.execute({
    priority: 'story',
    remoteCall: async () => {
      executionOrder.push('story-turn');
      return 'story';
    },
  });

  await new Promise((r) => setTimeout(r, 20));
  const snapDuringQueue = manager.getSnapshot();
  assert.equal(snapDuringQueue.storyQueuedCount, 1);
  assert.equal(snapDuringQueue.backgroundQueuedCount, 1);

  releaseFirst();
  await Promise.all([first, bg, story]);

  assert.deepEqual(executionOrder, ['interactive-1', 'story-turn', 'background-portrait']);
  manager.dispose();
});

test('Background 429 isolates cooldown to background lane without locking story turns', async () => {
  const manager = new AiRequestManager(2, 10_000, {
    minBackgroundGapMs: 0,
    backgroundDeferMs: 5_000,
  });

  await assert.rejects(
    manager.execute({
      priority: 'background',
      remoteCall: async () => {
        const err = new Error('RATE_LIMITED') as Error & { status?: number; code?: string; retryAfterMs?: number };
        err.status = 429;
        err.code = 'RATE_LIMITED';
        err.retryAfterMs = 20_000;
        throw err;
      },
    }),
  );

  const snap = manager.getSnapshot();
  assert.equal(snap.cooldownActive, false);
  assert.equal(snap.backgroundDeferredActive, true);
  assert.ok(snap.backgroundDeferredRemainingMs > 0);

  const storyResult = await manager.execute({
    priority: 'story',
    remoteCall: async () => 'story-ok',
  });
  assert.equal(storyResult.data, 'story-ok');
  manager.dispose();
});

test('In-flight coalescing shares one remote call across duplicate concurrent keys', async () => {
  const manager = new AiRequestManager(2, 10_000, { minBackgroundGapMs: 0 });
  let callCount = 0;

  const makeCall = () =>
    manager.execute({
      priority: 'background',
      coalesceKey: 'portrait:hero-1',
      remoteCall: async () => {
        callCount += 1;
        await new Promise((r) => setTimeout(r, 25));
        return `img-${callCount}`;
      },
    });

  const [a, b, c] = await Promise.all([makeCall(), makeCall(), makeCall()]);
  assert.equal(callCount, 1);
  assert.equal(a.data, 'img-1');
  assert.equal(b.data, 'img-1');
  assert.equal(c.data, 'img-1');
  manager.dispose();
});

test('autoRetryShortCooldown retries once on short burst 429/503 and succeeds', async () => {
  const manager = new AiRequestManager(2, 10_000, {
    minBackgroundGapMs: 0,
    shortRetryCapMs: 5_000,
  });
  let attempts = 0;

  const result = await manager.execute({
    priority: 'story',
    autoRetryShortCooldown: true,
    maxAutoRetries: 1,
    remoteCall: async () => {
      attempts += 1;
      if (attempts === 1) {
        const err = new Error('Short rate limit') as Error & {
          status?: number;
          code?: string;
          retryAfterMs?: number;
        };
        err.status = 429;
        err.code = 'RATE_LIMITED';
        err.retryAfterMs = 1_500;
        throw err;
      }
      return 'recovered-turn';
    },
  });

  assert.equal(attempts, 2);
  assert.equal(result.data, 'recovered-turn');
  assert.equal(result.retried, true);
  assert.equal(manager.getSnapshot().cooldownActive, false);
  manager.dispose();
});

test('recoverNow clears cooldown immediately and invokes singleflight health probe', async () => {
  const manager = new AiRequestManager(2, 10_000, { minBackgroundGapMs: 0 });
  manager.enterCooldown('Test cooldown', 60_000);
  manager.deferBackground(30_000);
  assert.equal(manager.getSnapshot().cooldownActive, true);
  assert.equal(manager.getSnapshot().backgroundDeferredActive, true);

  let probeCount = 0;
  const probe = async () => {
    probeCount += 1;
    await new Promise((r) => setTimeout(r, 20));
    return { aiConfigured: true };
  };

  await Promise.all([manager.recoverNow(probe), manager.recoverNow(probe)]);

  assert.equal(probeCount, 1);
  const snap = manager.getSnapshot();
  assert.equal(snap.cooldownActive, false);
  assert.equal(snap.backgroundDeferredActive, false);
  assert.equal(snap.circuitState, 'closed');
  manager.dispose();
});

test('setAutoRetryState exposes attempt/delay/reason and requestSkipAutoRetry rejects waiter cleanly', async () => {
  const manager = new AiRequestManager(2, 10_000, { minBackgroundGapMs: 0 });
  manager.setAutoRetryState({
    attempt: 2,
    maxAttempts: 3,
    delayMs: 4_500,
    reason: 'โควตา AI หนาแน่นชั่วคราว (429)',
    errorCode: 'RATE_LIMITED',
  });

  const snap = manager.getSnapshot();
  assert.equal(snap.autoRetrying, true);
  assert.equal(snap.autoRetryAttempt, 2);
  assert.equal(snap.autoRetryMaxAttempts, 3);
  assert.equal(snap.autoRetryDelayMs, 4_500);
  assert.equal(snap.autoRetryReason, 'โควตา AI หนาแน่นชั่วคราว (429)');
  assert.equal(snap.autoRetryErrorCode, 'RATE_LIMITED');
  assert.ok(snap.autoRetryRemainingMs > 0);

  const waitPromise = manager.waitRetryBackoff(10_000);
  manager.requestSkipAutoRetry();

  await assert.rejects(waitPromise, (err: unknown) => {
    const e = err as { code?: string };
    return e?.code === 'RETRY_WAIT_SKIPPED';
  });

  const afterSkip = manager.getSnapshot();
  assert.equal(afterSkip.autoRetrying, false);
  assert.equal(afterSkip.autoRetryAttempt, 0);
  assert.equal(afterSkip.autoRetryMaxAttempts, 0);
  manager.dispose();
});

test('AiRequestManager enforces minRequestGapMs between consecutive requests and postStoryBackgroundGraceMs for background lane', async () => {
  const manager = new AiRequestManager(1, 10_000, {
    minRequestGapMs: 60,
    postStoryBackgroundGraceMs: 120,
    minBackgroundGapMs: 0,
  });

  const timestamps: Array<{ label: string; at: number }> = [];
  await manager.execute({
    priority: 'story',
    remoteCall: async () => {
      timestamps.push({ label: 'story-1', at: Date.now() });
      return 's1';
    },
  });

  const bgPromise = manager.execute({
    priority: 'background',
    remoteCall: async () => {
      timestamps.push({ label: 'bg-1', at: Date.now() });
      return 'bg1';
    },
  });

  const interactivePromise = manager.execute({
    priority: 'interactive',
    remoteCall: async () => {
      timestamps.push({ label: 'interactive-1', at: Date.now() });
      return 'i1';
    },
  });

  await Promise.all([bgPromise, interactivePromise]);

  assert.equal(timestamps[0].label, 'story-1');
  assert.equal(timestamps[1].label, 'interactive-1');
  assert.equal(timestamps[2].label, 'bg-1');
  assert.ok(timestamps[1].at - timestamps[0].at >= 45, 'interactive waited for minRequestGapMs');
  assert.ok(timestamps[2].at - timestamps[0].at >= 100, 'background waited for postStoryBackgroundGraceMs');
  manager.dispose();
});

test('setAutoRetryState automatically defers background tasks while turn backoff is active', () => {
  const manager = new AiRequestManager(1, 10_000, {
    minRequestGapMs: 0,
    minBackgroundGapMs: 0,
    backgroundDeferMs: 10_000,
  });

  assert.equal(manager.getSnapshot().backgroundDeferredActive, false);
  manager.setAutoRetryState({
    attempt: 1,
    maxAttempts: 3,
    delayMs: 4_000,
    reason: 'โควตา AI หนาแน่นชั่วคราว (429)',
    errorCode: 'RATE_LIMITED',
  });

  const snap = manager.getSnapshot();
  assert.equal(snap.autoRetrying, true);
  assert.equal(snap.backgroundDeferredActive, true);
  assert.ok(snap.backgroundDeferredRemainingMs >= 9_000);
  manager.dispose();
});

