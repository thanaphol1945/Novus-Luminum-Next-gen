import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_WORLDS } from '../data/presets';
import { compactSessionWithRelevance } from '../services/ai/promptCompactor';
import { AiRequestManager, resolveNormalizedFreeMode } from '../services/ai/requestManager';
import {
  createFullBackupPayload,
  recoverCorruptedSaveJson,
  validateImportedBackup,
  validateStoryCardJson,
} from '../services/storage/storageManager';
import type { CastMember, WorldConfig } from '../types';
import {
  ALLOWED_FREE_MODELS,
  DEFAULT_FREE_MODEL,
  FALLBACK_FREE_MODEL,
  resolveFreeAiMode,
} from './aiFailover';
import {
  canNpcKnowFact,
  compactCharacterMemories,
  recordCharacterMemory,
  recordWitnessedEvent,
} from './characterMemory/memoryEngine';
import {
  applyCharacterModeInteraction,
  buildCharacterQuickStarters,
  clearCharacterChatThread,
  generateOfflineCharacterReply,
  performPrivateChatAction,
  rewindCharacterChatLastTurn,
} from './characterModeEngine';
import { propagatePoliticalIncident } from './consequenceEngine/consequenceEngine';
import { enrichCastMember, simulateNpcStep } from './npcSimulation/npcEngine';
import { normalizeSession, normalizeWorldConfig } from './saveCompatibility';
import {
  evaluateDynamicAchievements,
  performPoliticalAction,
  tradeCommodity,
} from './simulationEngine';
import {
  createInitialSession,
  generateLocalDynamicOpening,
  generateLocalTurn,
} from './storyEngine';
import { createInitialWorldClock, formatWorldClockThai } from './worldClock/worldClock';
import { runWorldTick } from './worldTick/worldTick';

test('AT1: Free AI primary execution supports dynamic opening, economy & politics cleanly', async () => {
  const manager = new AiRequestManager(2, 10_000);
  const world = PRESET_WORLDS[0];
  let remoteCalled = false;

  const execRes = await manager.execute({
    mode: 'auto',
    remoteCall: async () => {
      remoteCalled = true;
      return generateLocalDynamicOpening(world);
    },
  });

  assert.equal(remoteCalled, true);
  assert.equal(execRes.source, 'gemini');
  assert.ok(execRes.data.openingNarration.length > 20);

  const session = createInitialSession(world);
  const fundedSession = {
    ...session,
    rpg: { ...session.rpg, gold: 500 },
    economy: session.economy ? { ...session.economy, wallet: 500 } : session.economy,
  };
  const localTurn = generateLocalTurn(fundedSession, 'สำรวจตลาดและพูดคุยกับพันธมิตร', 'ic', {
    dungeonMindEnabled: true,
  });
  assert.ok(localTurn.narration.length > 20);
  assert.match(localTurn.engineLabel, /LOCAL TEMPLATE ENGINE/i);

  const commodity = fundedSession.economy!.tradeCommodities[0];
  const trade = tradeCommodity(fundedSession, commodity.id, 'buy', 1);
  assert.equal(trade.ok, true);

  const faction = trade.session.politics!.factions[0];
  const pol = performPoliticalAction(trade.session, faction.id, 'negotiate');
  assert.equal(pol.ok, true);
});

test('AT2: 429 quota error propagates without silent offline fallback and preserves zero-cost free-tier models only', async () => {
  assert.ok(ALLOWED_FREE_MODELS.has(DEFAULT_FREE_MODEL));
  assert.ok(ALLOWED_FREE_MODELS.has(FALLBACK_FREE_MODEL));
  assert.ok(ALLOWED_FREE_MODELS.size >= 5);
  for (const paidOrDeprecated of [
    'gemini-4-neon',
    'gemini-4-carbon',
    'gemini-4-argon',
    'gemini-3.1-flash-lite-image',
    'gemini-1.5-pro',
    'gemini-2.0-flash',
    'gpt-4o',
  ]) {
    assert.equal(ALLOWED_FREE_MODELS.has(paidOrDeprecated), false);
  }
  assert.equal(resolveFreeAiMode('community'), 'auto');
  assert.equal(resolveFreeAiMode('offline'), 'auto');
  assert.equal(resolveFreeAiMode('hybrid'), 'auto');
  assert.equal(resolveNormalizedFreeMode({ aiEnabled: false, freeAiMode: 'auto' }), 'auto');

  const manager = new AiRequestManager(2, 10_000);
  let calls = 0;

  await assert.rejects(
    () =>
      manager.execute({
        mode: 'auto',
        remoteCall: async () => {
          calls += 1;
          const err = new Error('RESOURCE_EXHAUSTED 429') as Error & {
            status?: number;
            code?: string;
            retryAfterMs?: number;
          };
          err.status = 429;
          err.code = 'RATE_LIMITED';
          err.retryAfterMs = 60_000;
          throw err;
        },
      }),
    /RESOURCE_EXHAUSTED 429/,
  );

  assert.equal(calls, 1);
  assert.equal(manager.isCooldownActive(), true);

  const retryRes = await manager.execute({
    mode: 'auto',
    remoteCall: async () => {
      calls += 1;
      return 'remote-ok';
    },
  });

  assert.equal(calls, 2);
  assert.equal(retryRes.source, 'gemini');
  assert.equal(retryRes.data, 'remote-ok');
});

test('AT3: Living NPCs maintain schedules, goals, and autonomous NPC-to-NPC interactions', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const baseCast: CastMember[] = [
    enrichCastMember(
      {
        id: 'npc-a',
        name: 'เอลิเซีย',
        gender: 'หญิง',
        role: 'อัศวินองครักษ์',
        appearance: 'ผมเงิน',
        mood: 'ตื่นตัว',
        affinity: 52,
        relationshipTier: 'คนคุ้นเคย',
        trustNotes: [],
      },
      { mapNodes: session.map.nodes, factions: session.politics?.factions, timeOfDay: 'morning' },
    ),
    enrichCastMember(
      {
        id: 'npc-b',
        name: 'คาเอล',
        gender: 'ชาย',
        role: 'พ่อค้าข่าวสาร',
        appearance: 'ผ้าคลุมดำ',
        mood: 'ระวังตัว',
        affinity: 40,
        relationshipTier: 'คนรู้จัก',
        trustNotes: [],
      },
      { mapNodes: session.map.nodes, factions: session.politics?.factions, timeOfDay: 'morning' },
    ),
  ];

  // Force co-location on same node to test autonomous NPC-to-NPC interaction
  const coLocated = baseCast.map((c) => ({
    ...c,
    currentLocationNodeId: session.map.currentNodeId,
  }));
  const eveningClock = {
    ...createInitialWorldClock(session.world),
    hour: 19,
    timeOfDay: 'evening' as const,
  };

  const step = simulateNpcStep(coLocated, {
    nextClock: eveningClock,
    worldTimeLabel: formatWorldClockThai(eveningClock),
    turn: 3,
    mapNodes: session.map.nodes,
    playerNodeId: session.map.currentNodeId,
    factions: session.politics?.factions || [],
    latestRumor: 'มีเรือลับเทียบท่าตะวันตก',
  });

  assert.equal(step.nextCast.length, 2);
  assert.ok(step.nextCast[0].currentActivity && step.nextCast[0].currentActivity.length > 0);
  assert.ok(step.nextCast[0].goals?.shortTerm);
  assert.ok(step.npcInteractions.length >= 1);
  assert.ok(
    (step.nextCast[0].characterMemories || []).some((m) => m.category === 'social') ||
      (step.nextCast[1].characterMemories || []).some((m) => m.category === 'social'),
  );
});

test('AT4: Witness gating blocks absent NPCs from private witnessed events & compacts overflowing memories', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const presentNpc: CastMember = {
    id: 'npc-present',
    name: 'ลูมินา',
    gender: 'หญิง',
    role: 'นักเวท',
    appearance: 'ผ้าคลุมน้ำเงิน',
    mood: 'สงบ',
    affinity: 50,
    relationshipTier: 'คนคุ้นเคย',
    trustNotes: [],
    currentLocationNodeId: session.map.currentNodeId,
  };
  const absentNpc: CastMember = {
    id: 'npc-absent',
    name: 'วาเลน',
    gender: 'ชาย',
    role: 'ขุนนาง',
    appearance: 'เสื้อคลุมทอง',
    mood: 'เย่อหยิ่ง',
    affinity: 35,
    relationshipTier: 'คนรู้จัก',
    trustNotes: [],
    currentLocationNodeId: 'distant-citadel-node',
  };

  const res = recordWitnessedEvent([presentNpc, absentNpc], {
    summary: 'ผู้เล่นพบตราประทับลับใต้วิหารร้าง',
    factText: 'ตราประทับลับใต้วิหารร้างถูกเปิดผนึกแล้ว',
    witnessNames: ['ลูมินา'],
    locationNodeId: session.map.currentNodeId,
    locationLabel: 'วิหารร้าง',
    worldTime: 'วันที่ 1 · 10:00',
    turn: 5,
    importance: 9,
  });

  assert.equal(canNpcKnowFact(res.nextCast[0], 'ตราประทับลับ').known, true);
  assert.equal(canNpcKnowFact(res.nextCast[0], 'ตราประทับลับ').factStatus, 'established_fact');
  assert.equal(canNpcKnowFact(res.nextCast[1], 'ตราประทับลับ').known, false);

  let npcWithMany = presentNpc;
  for (let i = 1; i <= 25; i++) {
    npcWithMany = recordCharacterMemory(npcWithMany, {
      summary: `เหตุการณ์ลำดับที่ ${i}`,
      location: 'ลานเมือง',
      worldTime: `วันที่ 1 · ${String(i % 24).padStart(2, '0')}:00`,
      turn: i,
      importance: i === 2 ? 9 : 4,
      permanent: i === 2,
    });
  }
  const compacted = compactCharacterMemories(npcWithMany.characterMemories || [], 18);
  assert.ok(compacted.length <= 18);
  assert.ok(compacted.some((m) => m.summary.includes('เหตุการณ์ลำดับที่ 2')));
  assert.ok(compacted.some((m) => m.summary.includes('ความทรงจำรวม')));
});

test('AT5: Political assassination cascades across faction leader, realm stability, edicts, economy, quests, ledger, and NPC rumors', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const initialLeader = session.politics!.factions[0].leaderName;
  const initialTax = session.economy!.taxRatePercent;
  const initialPrice = session.economy!.tradeCommodities[0].currentPrice;
  const initialStability = session.map.realms?.[0]?.stability ?? 80;

  const incident = propagatePoliticalIncident(session, {
    kind: 'assassination',
    targetFactionId: session.politics!.factions[0].id,
    culpritName: 'มือสังหารเงา',
    clock: session.worldClock || createInitialWorldClock(session.world),
  });

  const next = incident.nextSession;
  assert.notEqual(next.politics!.factions[0].leaderName, initialLeader);
  assert.equal(next.politics!.factions[0].diplomaticStatus, 'At War');
  assert.ok(next.economy!.taxRatePercent > initialTax);
  assert.ok(next.economy!.tradeCommodities[0].currentPrice > initialPrice);
  assert.ok((next.map.realms?.[0]?.stability ?? 80) < initialStability);
  assert.ok(next.politics!.activeEdicts.some((e) => e.title.includes('กฎอัยการศึก')));
  assert.ok(next.rpg.quests.some((q) => q.category === 'world_event'));
  assert.ok((next.worldEventLedger || []).length > (session.worldEventLedger || []).length);
  assert.ok((next.consequenceFlags || []).some((f) => f.key.startsWith('leader_assassinated_')));
  if (next.cast.length > 0) {
    assert.ok((next.cast[0].knowledgeFacts || []).some((f) => f.factStatus === 'rumor'));
  }
});

test('AT6: WorldTick 10-step pipeline advances time/weather, economy pricing, and ledger', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const initialHour = session.worldClock?.hour ?? 8;

  const { nextSession, report } = runWorldTick(session, 180, {
    reason: 'manual_advance',
    forceWorldEvent: true,
  });

  assert.equal(report.minutesAdvanced, 180);
  assert.notEqual(nextSession.worldClock?.hour, initialHour);
  assert.ok(report.generatedEvents.length >= 1);
  assert.ok((nextSession.worldEventLedger || []).length >= 1);
  assert.ok(nextSession.economy!.netWorth >= 0);
});

test('AT7: Anti-railroading & bidirectional Character Mode <-> Story Mode continuity', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const targetNpc = session.cast[0];
  assert.ok(targetNpc);

  const reply = generateOfflineCharacterReply(
    session,
    targetNpc,
    'ฉันพร้อมช่วยสนับสนุนแผนของคุณนะ เรามาปกป้องเมืองไปด้วยกัน',
  );
  assert.ok(reply.replyText.length > 10);
  assert.ok(reply.trustDelta > 0);

  const afterChat = applyCharacterModeInteraction(
    session,
    targetNpc.id,
    'ฉันพร้อมช่วยสนับสนุนแผนของคุณนะ เรามาปกป้องเมืองไปด้วยกัน',
    reply,
  );

  const baseFriendship = targetNpc.relationshipDimensions?.friendship ?? 45;
  assert.equal((afterChat.characterChats?.[targetNpc.id] || []).length, 2);
  const updatedNpc = afterChat.cast.find((c) => c.id === targetNpc.id)!;
  assert.ok((updatedNpc.characterMemories || []).length >= 1);
  assert.ok((updatedNpc.relationshipDimensions?.friendship ?? 0) > baseFriendship);

  const compacted = compactSessionWithRelevance(afterChat, 'ช่วยสนับสนุนแผน');
  assert.ok(compacted.cast[0].trustNotes.length > 0);

  const turn = generateLocalTurn(afterChat, 'เลือกเดินหน้าสืบข่าวตามเส้นทางอิสระของตัวเอง', 'ic', {
    dungeonMindEnabled: true,
  });
  assert.equal(turn.endingTrigger ?? null, null);
});

test('AT8: Custom World Systems builder preserves custom systems & validates Story Card JSON', () => {
  const customInput: Partial<WorldConfig> = {
    id: 'custom-world-systems-test',
    title: 'อาณาจักรนาฬิกาจันทรา',
    genre: 'Dark Fantasy',
    protagonist: {
      name: 'เรย์',
      gender: 'ชาย',
      role: 'ช่างซ่อมนาฬิกาพเนจร',
      appearance: 'เสื้อโค้ตสีกรมท่า',
      persona: 'ช่างสังเกต',
      voiceTone: 'stoic',
    },
    economicSystem: 'ระบบกิลด์เฟืองทองคำควบคุมราคาแร่',
    lawSystem: 'ศาลเวลาแห่งสภาหอคอย',
    socialSystem: 'แบ่งชนชั้นตามระดับความเสถียรของแกนเวลา',
    religionAndCulture: 'บูชานาฬิกาจันทราโบราณ',
    customFactions: [
      {
        id: 'cfac-1',
        name: 'ภาคีเข็มเที่ยง',
        ideology: 'คุมระเบียบเมืองหลวง',
        leaderName: 'อัครมหาเสนา',
        territory: 'เขตเมืองหลวง',
      },
    ],
    customLocations: [
      { name: 'หอนาฬิกากลาง', type: 'hub', description: 'ศูนย์กลางเวลาและตลาดเฟือง' },
    ],
    customQuests: [
      {
        title: 'ซ่อมแซมฟันเฟืองต้องห้ามก่อนเที่ยงคืน',
        description: 'ภารกิจซ่อมแกนเวลาที่เสียหาย',
        category: 'personal',
      },
    ],
  };

  const normalized = normalizeWorldConfig(customInput);
  assert.equal(normalized.protagonist.role, 'ช่างซ่อมนาฬิกาพเนจร');
  assert.equal(normalized.customFactions?.length, 1);
  assert.equal(normalized.economicSystem, 'ระบบกิลด์เฟืองทองคำควบคุมราคาแร่');

  const session = createInitialSession(normalized);
  assert.ok(session.politics?.factions.some((f) => f.name === 'ภาคีเข็มเที่ยง'));
  assert.ok(session.map.nodes.some((n) => n.name === 'หอนาฬิกากลาง'));
  assert.ok(session.rpg.quests.some((q) => q.title.includes('ฟันเฟืองต้องห้าม')));

  const invalidCard = validateStoryCardJson({ invalid: true });
  assert.equal(invalidCard.ok, false);
  const validCard = validateStoryCardJson(normalized);
  assert.equal(validCard.ok, true);
  assert.equal(validCard.world?.title, 'อาณาจักรนาฬิกาจันทรา');
});

test('AT9: Legacy save migration, sanitized Full Backup export/import, and corrupted save recovery', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const legacyRaw: Partial<typeof base> = {
    sessionId: base.sessionId,
    world: base.world,
    turn: 7,
    messages: base.messages,
  };
  delete (legacyRaw as Record<string, unknown>).worldClock;
  delete (legacyRaw as Record<string, unknown>).worldEventLedger;
  delete (legacyRaw as Record<string, unknown>).characterChats;

  const migrated = normalizeSession(legacyRaw);
  assert.ok(migrated.worldClock);
  assert.ok(Array.isArray(migrated.worldEventLedger));
  assert.ok(Array.isArray(migrated.consequenceFlags));
  assert.ok(Array.isArray(migrated.storyBranches));
  assert.equal(typeof migrated.characterChats, 'object');

  const pollutedSession = {
    ...migrated,
    apiKey: 'AIzaSyFakeLeakySecretKey1234567890',
    GEMINI_API_KEY: 'AIzaSyAnotherSecretKey9876543210',
  } as unknown as typeof migrated;

  const backup = createFullBackupPayload({
    activeSession: pollutedSession,
    saves: [{ id: 's1', label: 'Slot 1', savedAt: '2026-01-01', session: pollutedSession }],
    playHistory: [],
    customWorlds: [],
    favoriteWorldIds: [PRESET_WORLDS[0].id],
  });

  const backupJson = JSON.stringify(backup);
  assert.equal(backupJson.includes('AIzaSyFakeLeakySecretKey'), false);
  assert.equal(backupJson.includes('GEMINI_API_KEY'), false);

  const imported = validateImportedBackup(JSON.parse(backupJson));
  assert.equal(imported.ok, true);
  assert.equal(imported.backup?.saves.length, 1);

  const corruptedPayload = JSON.stringify([
    { id: 'good-slot', label: 'Valid', savedAt: 'today', session: migrated },
    { id: 'broken-slot', label: 'Broken', session: null },
    'not-an-object',
  ]);
  const rescued = recoverCorruptedSaveJson(corruptedPayload);
  assert.equal(rescued.recovered.length, 1);
  assert.equal(rescued.droppedCount, 2);
});

test('AT10: Character Mode coordinate_favor logs NPC memory, and rewind/clear/starters work cleanly', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const npc = session.cast[0];
  assert.ok(npc);

  const starters = buildCharacterQuickStarters(npc, session);
  assert.equal(starters.length, 4);

  const favor = performPrivateChatAction(session, npc.id, 'coordinate_favor');
  assert.equal(favor.ok, true);
  assert.ok((favor.session.characterChats?.[npc.id] || []).length === 2);
  const updatedNpc = favor.session.cast.find((c) => c.id === npc.id)!;
  assert.ok((updatedNpc.characterMemories || []).some((m) => m.summary.includes('ประสานเครือข่าย')));
  assert.ok(favor.session.memories.some((m) => m.includes(`[Character Mode · ${npc.name}]`)));

  const rewound = rewindCharacterChatLastTurn(favor.session, npc.id);
  assert.equal(rewound.ok, true);
  assert.equal((rewound.session.characterChats?.[npc.id] || []).length, 0);
  assert.ok((rewound.lastPlayerText || '').length > 0);

  const cleared = clearCharacterChatThread(favor.session, npc.id);
  assert.equal((cleared.characterChats?.[npc.id] || []).length, 0);

  const achCheck = evaluateDynamicAchievements(favor.session, []);
  assert.equal(
    achCheck.unlocked.some(
      (a) => a.id.startsWith('ach-skill-evo-') || a.id.startsWith('ach-tycoon-'),
    ),
    false,
  );
});

