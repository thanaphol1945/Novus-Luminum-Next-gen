import test from 'node:test';
import assert from 'node:assert/strict';
import type { CastMember, MapNode, PoliticalFaction, WorldClockState } from '../../types';
import {
  applyRelationshipDimensionDeltas,
  enrichCastMember,
  simulateNpcStep,
} from './npcEngine';

const TEST_NODES: MapNode[] = [
  { id: 'node-1', name: 'จัตุรัสกลาง', type: 'hub', x: 100, y: 100, connectedTo: ['node-2'] },
  { id: 'node-2', name: 'ตลาดท่าเรือ', type: 'hub', x: 200, y: 120, connectedTo: ['node-1'] },
];

const TEST_FACTIONS: PoliticalFaction[] = [
  {
    id: 'fac-1',
    name: 'ภาคีอัศวิน',
    ideology: 'ความสงบ',
    powerShare: 50,
    playerStanding: 10,
    diplomaticStatus: 'Neutral',
    leaderName: 'ท่านนายพล',
    controlledRealms: [],
    colorHex: '#38bdf8',
  },
];

test('Living NPC enrichment populates personality values, goals, schedule, and multidimensional relationships', () => {
  const raw: CastMember = {
    id: 'npc-a',
    name: 'ไอริส',
    gender: 'หญิง',
    role: 'พ่อค้าข่าวสาร',
    appearance: 'ผมสั้นสีน้ำตาล',
    mood: 'ร่าเริง',
    affinity: 45,
    relationshipTier: 'เริ่มไว้ใจ',
    trustNotes: [],
  };

  const enriched = enrichCastMember(raw, {
    mapNodes: TEST_NODES,
    factions: TEST_FACTIONS,
    currentNodeId: 'node-1',
    timeOfDay: 'morning',
  });

  assert.ok(enriched.goals?.shortTerm);
  assert.ok(enriched.goals?.longTerm);
  assert.ok((enriched.dailySchedule || []).length >= 5);
  assert.ok(enriched.relationshipDimensions);
  assert.ok(enriched.opinionAboutPlayer);

  const updated = applyRelationshipDimensionDeltas(enriched, {
    trust: 25,
    friendship: 20,
    loyalty: 25,
  });
  assert.ok(updated.affinity > enriched.affinity);
  assert.ok((updated.relationshipDimensions?.trust || 0) > (enriched.relationshipDimensions?.trust || 0));
});

test('simulateNpcStep moves NPCs per schedule and executes autonomous NPC-to-NPC interactions', () => {
  const npc1: CastMember = {
    id: 'npc-1',
    name: 'เซเลน่า',
    gender: 'หญิง',
    role: 'นักสืบข่าวกรอง',
    appearance: 'ผมเงิน',
    mood: 'สุขุม',
    affinity: 50,
    relationshipTier: 'เริ่มไว้ใจ',
    trustNotes: [],
    isPrimary: true,
    currentLocationNodeId: 'node-1',
  };
  const npc2: CastMember = {
    id: 'npc-2',
    name: 'ลูคัส',
    gender: 'ชาย',
    role: 'ทหารลาดตระเวน',
    appearance: 'ผมดำ',
    mood: 'ตื่นตัว',
    affinity: 40,
    relationshipTier: 'เริ่มไว้ใจ',
    trustNotes: [],
    isPrimary: true,
    currentLocationNodeId: 'node-1',
  };

  const eveningClock: WorldClockState = {
    year: 1,
    month: 3,
    day: 2,
    weekdayIndex: 1,
    hour: 19,
    minute: 0,
    timeOfDay: 'evening',
    season: 'spring',
    weather: 'clear',
    totalMinutesElapsed: 1800,
  };

  const res = simulateNpcStep([npc1, npc2], {
    nextClock: eveningClock,
    worldTimeLabel: 'ปี 1 เดือน 3 วันที่ 2 · 19:00',
    turn: 2,
    mapNodes: TEST_NODES,
    playerNodeId: 'node-1',
    factions: TEST_FACTIONS,
    latestRumor: 'คลังเสบียงเมืองตะวันออกถูกปล้น',
  });

  assert.equal(res.npcInteractions.length >= 1, true);
  assert.ok(res.nextCast[0].npcRelationships?.['npc-2']);
  assert.ok((res.nextCast[1].characterMemories || []).some((m) => m.factStatus === 'rumor'));
});
