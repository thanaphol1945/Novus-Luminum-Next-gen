import test from 'node:test';
import assert from 'node:assert/strict';
import { AiRequestManager, resolveNormalizedFreeMode } from './requestManager';

test('AiRequestManager enters cooldown on 429 and falls back to offline immediately without retrying', async () => {
  const mgr = new AiRequestManager(2, 30_000);
  let remoteCalls = 0;

  const first = await mgr.execute({
    mode: 'auto',
    aiEnabled: true,
    remoteCall: async () => {
      remoteCalls += 1;
      const err = new Error('RESOURCE_EXHAUSTED 429') as Error & { status?: number; code?: string };
      err.status = 429;
      err.code = 'RATE_LIMITED';
      throw err;
    },
    offlineFallback: () => 'offline-turn-1',
  });

  assert.equal(first.data, 'offline-turn-1');
  assert.equal(first.source, 'offline');
  assert.equal(remoteCalls, 1);
  assert.equal(mgr.isCooldownActive(), true);

  // Subsequent call during cooldown must bypass remoteCall completely
  const second = await mgr.execute({
    mode: 'auto',
    aiEnabled: true,
    remoteCall: async () => {
      remoteCalls += 1;
      return 'gemini-should-not-run';
    },
    offlineFallback: () => 'offline-turn-2',
  });

  assert.equal(second.data, 'offline-turn-2');
  assert.equal(second.source, 'offline');
  assert.equal(remoteCalls, 1);
});

test('AiRequestManager caches identical cacheKey results and respects offline mode directly', async () => {
  const mgr = new AiRequestManager(2, 30_000);
  let calls = 0;

  const r1 = await mgr.execute({
    mode: 'auto',
    aiEnabled: true,
    cacheKey: 'suggestions:turn:1',
    remoteCall: async () => {
      calls += 1;
      return ['A', 'B', 'C'];
    },
    offlineFallback: () => ['fallback'],
  });
  const r2 = await mgr.execute({
    mode: 'auto',
    aiEnabled: true,
    cacheKey: 'suggestions:turn:1',
    remoteCall: async () => {
      calls += 1;
      return ['X'];
    },
    offlineFallback: () => ['fallback'],
  });

  assert.deepEqual(r1.data, ['A', 'B', 'C']);
  assert.deepEqual(r2.data, ['A', 'B', 'C']);
  assert.equal(r2.fromCache, true);
  assert.equal(calls, 1);

  const offlineRes = await mgr.execute({
    mode: 'offline',
    aiEnabled: true,
    remoteCall: async () => {
      calls += 1;
      return ['remote'];
    },
    offlineFallback: () => ['pure-offline'],
  });
  assert.deepEqual(offlineRes.data, ['pure-offline']);
  assert.equal(offlineRes.source, 'offline');
  assert.equal(calls, 1);
});

test('AiRequestManager enforces concurrency limit of 2 in-flight remote calls', async () => {
  const mgr = new AiRequestManager(2, 30_000);
  let active = 0;
  let maxObserved = 0;

  const task = (id: number) =>
    mgr.execute({
      mode: 'auto',
      aiEnabled: true,
      remoteCall: async () => {
        active += 1;
        maxObserved = Math.max(maxObserved, active);
        await new Promise((r) => setTimeout(r, 25));
        active -= 1;
        return id;
      },
      offlineFallback: () => -id,
    });

  const results = await Promise.all([task(1), task(2), task(3), task(4)]);
  assert.equal(maxObserved, 2);
  assert.deepEqual(
    results.map((r) => r.data),
    [1, 2, 3, 4],
  );
});

test('resolveNormalizedFreeMode migrates legacy hybrid/community cleanly', () => {
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: false, freeAiMode: 'auto' }), 'offline');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'hybrid' as never }), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'multi' as never }), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: true, freeAiMode: 'community' as never }), 'offline');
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
