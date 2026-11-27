import test from 'node:test';
import assert from 'node:assert/strict';
import { AiRequestManager, resolveNormalizedFreeMode } from './requestManager';

test('AiRequestManager propagates 429 errors without silent offline fallback and records cooldown telemetry', async () => {
  const mgr = new AiRequestManager(2, 30_000);
  let remoteCalls = 0;

  await assert.rejects(
    () =>
      mgr.execute({
        mode: 'auto',
        remoteCall: async () => {
          remoteCalls += 1;
          const err = new Error('RESOURCE_EXHAUSTED 429') as Error & { status?: number; code?: string };
          err.status = 429;
          err.code = 'RATE_LIMITED';
          throw err;
        },
      }),
    /RESOURCE_EXHAUSTED 429/,
  );

  assert.equal(remoteCalls, 1);
  assert.equal(mgr.isCooldownActive(), true);

  // Explicit retry still calls remoteCall so server-side multi-provider failover can run
  const retryRes = await mgr.execute({
    mode: 'auto',
    remoteCall: async () => {
      remoteCalls += 1;
      return 'gemini-ok';
    },
  });

  assert.equal(retryRes.data, 'gemini-ok');
  assert.equal(retryRes.source, 'gemini');
  assert.equal(remoteCalls, 2);
  assert.equal(mgr.isCooldownActive(), false);
});

test('AiRequestManager caches identical cacheKey results cleanly', async () => {
  const mgr = new AiRequestManager(2, 30_000);
  let calls = 0;

  const r1 = await mgr.execute({
    mode: 'auto',
    cacheKey: 'suggestions:turn:1',
    remoteCall: async () => {
      calls += 1;
      return ['A', 'B', 'C'];
    },
  });
  const r2 = await mgr.execute({
    mode: 'auto',
    cacheKey: 'suggestions:turn:1',
    remoteCall: async () => {
      calls += 1;
      return ['X'];
    },
  });

  assert.deepEqual(r1.data, ['A', 'B', 'C']);
  assert.deepEqual(r2.data, ['A', 'B', 'C']);
  assert.equal(r2.fromCache, true);
  assert.equal(calls, 1);
});

test('AiRequestManager enforces concurrency limit of 2 in-flight remote calls', async () => {
  const mgr = new AiRequestManager(2, 30_000);
  let active = 0;
  let maxObserved = 0;

  const task = (id: number) =>
    mgr.execute({
      mode: 'auto',
      remoteCall: async () => {
        active += 1;
        maxObserved = Math.max(maxObserved, active);
        await new Promise((r) => setTimeout(r, 25));
        active -= 1;
        return id;
      },
    });

  const results = await Promise.all([task(1), task(2), task(3), task(4)]);
  assert.equal(maxObserved, 2);
  assert.deepEqual(
    results.map((r) => r.data),
    [1, 2, 3, 4],
  );
});

test('resolveNormalizedFreeMode migrates legacy offline/hybrid/community modes to free AI auto', () => {
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: false, freeAiMode: 'auto' }), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'hybrid' as never }), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'multi' as never }), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'community' as never }), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'offline' as never }), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'gemini' }), 'gemini');
});

test('AiRequestManager stays online when Gemini is cooling down if another free provider is ready', () => {
  const mgr = new AiRequestManager(2, 30_000);
  mgr.enterCooldown('old cooldown', 60_000);
  assert.equal(mgr.isCooldownActive(), true);

  mgr.setServerHealth({
    aiConfigured: true,
    configuredProviders: ['gemini', 'groq'],
    providerStatuses: {
      gemini: { configured: true, cooldownActive: true, remainingMs: 55_000, reason: '429', keyBlocked: false },
      groq: { configured: true, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
      openrouter: { configured: false, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
      mistral: { configured: false, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
      cerebras: { configured: false, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
    },
  });

  assert.equal(mgr.isCooldownActive(), false);
  assert.deepEqual(mgr.getSnapshot().configuredProviders, ['gemini', 'groq']);
});

test('AiRequestManager surfaces FREE_TIER_UNAVAILABLE reason when all configured keys are blocked for free tier', () => {
  const mgr = new AiRequestManager(2, 30_000);
  mgr.setServerHealth({
    aiConfigured: true,
    configuredProviders: ['gemini'],
    providerStatuses: {
      gemini: {
        configured: true,
        cooldownActive: false,
        remainingMs: 900_000,
        reason: '',
        keyBlocked: true,
        blockedReason: 'FREE_TIER_UNAVAILABLE',
      },
      groq: { configured: false, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
      openrouter: { configured: false, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
      mistral: { configured: false, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
      cerebras: { configured: false, cooldownActive: false, remainingMs: 0, reason: '', keyBlocked: false },
    },
  });

  const snap = mgr.getSnapshot();
  assert.equal(snap.cooldownActive, true);
  assert.match(snap.cooldownReason, /Free Tier|Billing/);
});
