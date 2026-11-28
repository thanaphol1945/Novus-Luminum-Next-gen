import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../data/presets';
import type { SessionState, TurnSnapshot } from '../types';
import { createInitialSession, createSnapshot } from './storyEngine';
import {
  MAX_ACTIVE_SNAPSHOTS,
  compactHistoryItemForStorage,
  normalizePlayHistoryList,
  normalizeSaveSlots,
  normalizeSession,
  persistHistorySafely,
  pruneSnapshotsForStorage,
  restoreSessionFromSnapshot,
  sanitizePortraitMap,
  toFiniteNumber,
} from './saveCompatibility';
import { buildPlayHistoryItem } from './simulationEngine';

test('toFiniteNumber safely parses finite numbers and rejects NaN or garbage', () => {
  assert.equal(toFiniteNumber(42, 0), 42);
  assert.equal(toFiniteNumber('15', 0), 15);
  assert.equal(toFiniteNumber('-8', 0), -8);
  assert.equal(toFiniteNumber('abc', 10), 10);
  assert.equal(toFiniteNumber(Number.NaN, 5), 5);
  assert.equal(toFiniteNumber(Number.POSITIVE_INFINITY, 7), 7);
  assert.equal(toFiniteNumber(null, 3), 3);
});

test('normalizeSession safely migrates minimal v1 legacy saves and prevents >6 item deadlock', () => {
  const legacyRaw = {
    world: {
      id: 'legacy-world',
      title: 'Legacy Kingdom',
      protagonist: {
        name: 'อาร์ธ',
        gender: 'ชาย',
        role: 'อัศวิน',
        appearance: 'ผมดำ ตาฟ้า',
        persona: 'กล้าหาญ',
      },
      companion: {
        name: 'ซีร่า',
        gender: 'หญิง',
        role: 'นักเวท',
        appearance: 'ผมทอง',
        personality: 'สุขุม',
        initialMood: 'สงบ',
      },
    },
    turn: 4,
    items: ['1', '2', '3', '4', '5', '6', '7', '8'],
    cast: [
      {
        id: 'comp-1',
        name: 'ซีร่า',
        gender: 'หญิง',
        role: 'นักเวท',
        appearance: 'ผมทอง',
        mood: 'สงบ',
        affinity: 48,
        relationshipTier: 'เริ่มไว้ใจ',
        trustNotes: ['ช่วยกันสู้'],
        isPrimary: true,
      },
    ],
    unlockedEndings: [
      {
        worldId: 'legacy-world',
        worldTitle: 'Legacy Kingdom',
        endingId: 'end-1',
        rank: 'R' as const,
        title: 'ผู้รอดชีวิตแห่งหอคอย',
        unlockedAt: '2026-01-01',
      },
    ],
  } as unknown as Partial<SessionState>;

  const migrated = normalizeSession(legacyRaw, PRESET_WORLDS[0]);
  assert.equal(migrated.turn, 4);
  assert.equal(migrated.rpg.level, 1);
  assert.equal(migrated.rpg.maxInventorySlots, 8);
  assert.equal(migrated.items.length, 8);
  assert.ok(migrated.cast[0].knowledgeProfile);
  assert.ok(migrated.cast[0].stats);
  assert.ok(migrated.cast[0].skills && migrated.cast[0].skills.length >= 2);
  assert.ok(migrated.economy && migrated.economy.wallet === migrated.rpg.gold);
  assert.ok(migrated.politics && migrated.politics.factions.length >= 2);
  assert.ok(migrated.races && migrated.races.length >= 1);
  assert.equal(migrated.achievements?.length, 1);
});

test('normalizeSession keeps new games with <=6 items at 6 starting slots', () => {
  const fresh = createInitialSession(PRESET_WORLDS[0]);
  const normalized = normalizeSession(fresh);
  assert.equal(normalized.rpg.maxInventorySlots, 6);
});

test('pruneSnapshotsForStorage caps snapshot history and strips old inline data:image CGs', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const snapshots: TurnSnapshot[] = [];
  for (let i = 1; i <= 42; i++) {
    const snap = createSnapshot(
      {
        ...base,
        turn: i,
        sceneCgUrl: `data:image/png;base64,FAKE_${i}`,
      },
      i * 2,
    );
    snapshots.push(snap);
  }

  const pruned = pruneSnapshotsForStorage(snapshots);
  assert.equal(pruned.length, MAX_ACTIVE_SNAPSHOTS);
  assert.equal(pruned[0].turn, 8);
  assert.equal(pruned[0].sceneCgUrl, undefined);
  assert.equal(pruned[pruned.length - 1].sceneCgUrl, 'data:image/png;base64,FAKE_42');
});

test('restoreSessionFromSnapshot syncs gold/wallet, filters future episodes, and re-normalizes cast', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const snapTurn2 = createSnapshot(
    {
      ...base,
      turn: 2,
      episodeNumber: 1,
      rpg: { ...base.rpg, gold: 40 },
    },
    2,
  );
  // Simulate legacy snapshot lacking economy & cast knowledgeProfile
  delete snapTurn2.economy;
  snapTurn2.cast = snapTurn2.cast.map((c) => {
    const copy = { ...c };
    delete copy.knowledgeProfile;
    return copy;
  });

  const futureSession: SessionState = {
    ...base,
    turn: 7,
    episodeNumber: 2,
    totalTurnsPlayed: 7,
    rpg: { ...base.rpg, gold: 999 },
    economy: base.economy ? { ...base.economy, wallet: 999 } : base.economy,
    episodeArchive: [
      {
        id: 'ep-1',
        arcNumber: 1,
        episodeNumber: 1,
        title: 'บทที่ 1',
        recapBullets: ['ผ่านบทแรก'],
        affinityHighlight: 'ดี',
        nextEpisodeHook: 'ต่อไป',
        completedAtTurn: 5,
      },
    ],
    turnSnapshots: [snapTurn2],
  };

  const restored = restoreSessionFromSnapshot(futureSession, snapTurn2);
  assert.equal(restored.turn, 2);
  assert.equal(restored.rpg.gold, 40);
  assert.equal(restored.economy?.wallet, 40);
  assert.equal(restored.episodeArchive.length, 0);
  assert.equal(restored.totalTurnsPlayed, 2);
  assert.ok(restored.cast[0].knowledgeProfile);
});

test('persistHistorySafely compacts snapshots and trims gracefully when localStorage throws QuotaExceededError', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const history = Array.from({ length: 18 }, (_, idx) => {
    const sess = {
      ...base,
      sessionId: `sess-${idx}`,
      turnSnapshots: Array.from({ length: 12 }, (__, j) => createSnapshot(base, j + 1)),
    };
    return buildPlayHistoryItem(sess);
  });

  const compacted = compactHistoryItemForStorage(history[0]);
  assert.equal(compacted.session.turnSnapshots.length, 3);

  let storedPayloadLen = 0;
  const fakeQuotaStorage = {
    setItem(_key: string, val: string) {
      // Reject payloads bigger than 120KB to simulate tight mobile quota
      if (val.length > 120_000) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      storedPayloadLen = val.length;
    },
  };

  const res = persistHistorySafely('nl_history', history, fakeQuotaStorage);
  assert.equal(res.ok, true);
  assert.ok(res.keptCount > 0 && res.keptCount <= 18);
  assert.ok(storedPayloadLen > 0 && storedPayloadLen <= 120_000);
});

test('normalizeSaveSlots and normalizePlayHistoryList drop invalid entries and normalize sessions', () => {
  const validSession = createInitialSession(PRESET_WORLDS[0]);
  const slots = normalizeSaveSlots([
    null,
    { id: 's1', label: 'Slot 1', savedAt: 'now', session: validSession },
  ]);
  assert.equal(slots.length, 1);
  assert.equal(slots[0].session.rpg.maxInventorySlots, 6);

  const hist = normalizePlayHistoryList([
    { bad: true },
    buildPlayHistoryItem(validSession),
  ]);
  assert.equal(hist.length, 1);
});

test('createInitialSession & normalizeSession preserve Storyteller Fantasy, starting pools, and multi-axis adultProfile', async () => {
  const { STORYTELLER_FANTASY_WORLD } = await import('../data/presets');
  const storytellerSess = createInitialSession(STORYTELLER_FANTASY_WORLD);
  assert.equal(storytellerSess.storytellerPendingSetup, true);
  assert.equal(storytellerSess.world.isStorytellerBlank, true);
  assert.equal(storytellerSess.world.worldScale, 'kingdom');
  assert.ok((storytellerSess.world.powerSpecs?.length || 0) >= 1);

  const normalizedStoryteller = normalizeSession({
    ...storytellerSess,
    matureMode: true,
    adultProfile: {
      enabled: true,
      violence: true,
      oppression: true,
      sensual: false,
      psychological: true,
      intensity: 'extreme',
    },
  });

  assert.equal(normalizedStoryteller.storytellerPendingSetup, true);
  assert.equal(normalizedStoryteller.adultProfile?.enabled, true);
  assert.equal(normalizedStoryteller.adultProfile?.sensual, false);
  assert.equal(normalizedStoryteller.adultProfile?.intensity, 'extreme');
  assert.ok((PRESET_WORLDS[0].startingLocationPool?.length || 0) >= 3);
  assert.ok((PRESET_WORLDS[0].openingHookPool?.length || 0) >= 3);
});

test('normalizeSession initializes Sovereign defaults for legacy saves and fixes gender-portrait mismatches', async () => {
  const { getPortraitCatalogGender } = await import('./voiceTone');
  const legacySession = {
    ...createInitialSession(PRESET_WORLDS[0]),
    kingdom: undefined,
    ventures: undefined,
    marriages: undefined,
  };
  legacySession.world = {
    ...legacySession.world,
    protagonist: {
      ...legacySession.world.protagonist,
      gender: 'หญิง',
      portraitUrl: '/src/assets/images/anime_portrait_lucas_1795766046102.jpg',
    },
  };

  const normalized = normalizeSession(legacySession);
  assert.ok(normalized.kingdom, 'Legacy saves initialize kingdom state cleanly');
  assert.ok(Array.isArray(normalized.ventures));
  assert.ok(Array.isArray(normalized.marriages));
  assert.equal(normalized.world.protagonist.gender, 'หญิง');
  assert.equal(getPortraitCatalogGender(normalized.world.protagonist.portraitUrl), 'หญิง');
});

test('sanitizePortraitMap drops SVG/empty entries and restoreSessionFromSnapshot preserves session portraits', () => {
  const cleaned = sanitizePortraitMap({
    protagonist: 'data:image/png;base64,PROTAG',
    'npc-1': 'https://example.com/npc1.png',
    broken: 'data:image/svg+xml,<svg></svg>',
    empty: '   ',
  });

  assert.deepEqual(cleaned, {
    protagonist: 'data:image/png;base64,PROTAG',
    'npc-1': 'https://example.com/npc1.png',
  });

  const base = createInitialSession(PRESET_WORLDS[0]);
  const snapTurn1 = createSnapshot(
    {
      ...base,
      turn: 1,
      portraitImages: { protagonist: 'data:image/png;base64,OLD_PROTAG' },
    },
    1,
  );
  const laterSession = normalizeSession({
    ...base,
    turn: 4,
    portraitImages: { protagonist: 'data:image/png;base64,NEW_PROTAG' },
    turnSnapshots: [snapTurn1],
  });

  assert.equal(laterSession.portraitImages?.protagonist, 'data:image/png;base64,NEW_PROTAG');
  const restored = restoreSessionFromSnapshot(laterSession, snapTurn1);
  assert.equal(restored.portraitImages?.protagonist, 'data:image/png;base64,OLD_PROTAG');
});

