import test from 'node:test';
import assert from 'node:assert/strict';
import type { CastMember } from '../../types';
import {
  canNpcKnowFact,
  compactCharacterMemories,
  propagateRumorToNpc,
  recordCharacterMemory,
  recordWitnessedEvent,
} from './memoryEngine';

function makeNpc(id: string, name: string, locationNodeId: string): CastMember {
  return {
    id,
    name,
    gender: 'หญิง',
    role: 'จอมเวท',
    appearance: 'ผมเงิน',
    mood: 'สงบ',
    affinity: 50,
    relationshipTier: 'เริ่มไว้ใจ',
    trustNotes: [],
    currentLocationNodeId: locationNodeId,
    characterMemories: [],
    knowledgeFacts: [],
  };
}

test('witness gating prevents absent NPCs from learning secret/local events', () => {
  const presentNpc = makeNpc('npc-1', 'เซเลน่า', 'node-plaza');
  const absentNpc = makeNpc('npc-2', 'คารอน', 'node-fortress');

  const { nextCast, witnessedBy } = recordWitnessedEvent([presentNpc, absentNpc], {
    summary: 'ตัวเอกเปิดผนึกอักขระลับใต้จัตุรัส',
    factText: 'ตัวเอกครอบครองกุญแจศิลาจารึก',
    witnessNames: ['เซเลน่า'],
    locationNodeId: 'node-plaza',
    locationLabel: 'จัตุรัสกลาง',
    worldTime: 'วันที่ 1 · 18:30',
    turn: 4,
    importance: 9,
  });

  assert.deepEqual(witnessedBy, ['เซเลน่า']);
  assert.equal(canNpcKnowFact(nextCast[0], 'กุญแจศิลา').known, true);
  assert.equal(canNpcKnowFact(nextCast[0], 'กุญแจศิลา').factStatus, 'established_fact');

  // Absent NPC does not know unless told via rumor
  assert.equal(canNpcKnowFact(nextCast[1], 'กุญแจศิลา').known, false);

  const afterRumor = propagateRumorToNpc(nextCast[1], {
    rumorText: 'มีคนลือว่าตัวเอกครอบครองกุญแจศิลาจารึก',
    sourceName: 'พ่อค้าเร่',
    locationLabel: 'ป้อมชายแดน',
    worldTime: 'วันที่ 2 · 09:00',
    turn: 6,
  });

  const rumorCheck = canNpcKnowFact(afterRumor, 'กุญแจศิลา');
  assert.equal(rumorCheck.known, true);
  assert.equal(rumorCheck.factStatus, 'rumor');
});

test('compactCharacterMemories preserves permanent high-importance memories while summarizing overflow', () => {
  let npc = makeNpc('npc-mem', 'เอลิเซีย', 'node-1');
  npc = recordCharacterMemory(npc, {
    summary: 'คำสาบานใต้หอคอยจันทร์คราม',
    location: 'หอคอย',
    worldTime: 'วันที่ 1 · 21:00',
    turn: 1,
    importance: 10,
    emotionalImpact: 9,
    permanent: true,
    category: 'long_term',
  });

  for (let i = 2; i <= 24; i++) {
    npc = recordCharacterMemory(npc, {
      summary: `คุยเรื่องทั่วไปรอบที่ ${i}`,
      location: 'ตลาด',
      worldTime: `วันที่ ${i} · 10:00`,
      turn: i,
      importance: 3,
      emotionalImpact: 1,
      permanent: false,
      category: 'short_term',
    });
  }

  const compacted = compactCharacterMemories(npc.characterMemories || [], 12);
  assert.ok(compacted.length <= 12);
  assert.ok(compacted.some((m) => m.summary.includes('คำสาบานใต้หอคอยจันทร์คราม')));
  assert.ok(compacted.some((m) => m.summary.includes('ความทรงจำรวม')));
});
