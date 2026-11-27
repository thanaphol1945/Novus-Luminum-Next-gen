import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../data/presets';
import {
  DEFAULT_INVENTORY_SLOTS,
  applyDynamicPersonalityShifts,
  applyDynamicQuestUpdates,
  applyNpcKnowledgeReveal,
  applyStatMasteryGains,
  buildDefaultPersonalityProfile,
  buildInitialRaces,
  generateNpcFullProfile,
  mergeDiscoveredRaces,
  purchaseBagUpgrade,
} from './dynamicRpgEngine';
import { createInitialSession } from './storyEngine';

test('applyStatMasteryGains accumulates mastery and grants +1 stat point on overflow', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const initialStr = session.rpg.stats.str;

  const first = applyStatMasteryGains(session.rpg, [
    { stat: 'str', amount: 65, reason: 'ฟันทะลุโล่เหล็ก' },
  ]);
  assert.equal(first.nextRpg.stats.str, initialStr);
  assert.equal(first.nextRpg.statMastery?.str.progress, 65);
  assert.equal(first.nextRpg.statMastery?.str.totalUses, 1);

  const second = applyStatMasteryGains(first.nextRpg, [
    { stat: 'str', amount: 50, reason: 'ปะทะบอสเต็มแรง' },
  ]);
  assert.equal(second.nextRpg.stats.str, initialStr + 1);
  assert.equal(second.nextRpg.statMastery?.str.progress, 15);
  assert.equal(second.nextRpg.statMastery?.str.totalUses, 2);
  assert.equal(second.leveledStats.length, 1);
  assert.equal(second.leveledStats[0].stat, 'str');
});

test('inventory starts at 6 slots and bag upgrades expand capacity & deduct gold', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  assert.equal(session.rpg.maxInventorySlots, DEFAULT_INVENTORY_SLOTS);
  assert.equal(DEFAULT_INVENTORY_SLOTS, 6);

  const poorSession = {
    ...session,
    rpg: { ...session.rpg, gold: 10 },
  };
  const failed = purchaseBagUpgrade(poorSession, 'bag-leather');
  assert.equal(failed.ok, false);

  const richSession = {
    ...session,
    rpg: { ...session.rpg, gold: 120 },
  };
  const bought = purchaseBagUpgrade(richSession, 'bag-leather');
  assert.equal(bought.ok, true);
  assert.equal(bought.session.rpg.maxInventorySlots, 10);
  assert.equal(bought.session.rpg.gold, 75);
  assert.equal(bought.session.rpg.equippedBagId, 'bag-leather');
});

test('NPC auto-generates hidden profile on encounter and reveals progressively via chat & affinity', () => {
  const npc = generateNpcFullProfile({
    name: 'ลิลิธ',
    gender: 'หญิง',
    role: 'สายลับราชสำนัก',
    raceName: 'Elf (เอลฟ์)',
    appearance: 'ผมเงิน ตาสีเขียวมรกต',
    mood: 'สุขุม',
    stance: 'น่าสงสัย',
    secret: 'กำลังตามหามงกุฎที่หายไป',
    initialEmotion: 'mystery',
    isNewlyEncountered: true,
  });

  assert.equal(npc.currentEmotion, 'mystery');
  assert.ok(npc.stats && npc.stats.str >= 5);
  assert.ok(npc.skills && npc.skills.length >= 2);
  assert.deepEqual(npc.knowledgeProfile?.knownFields, ['name', 'appearance']);
  assert.equal(npc.knowledgeProfile?.knowledgePercent, 22);

  // Chat reveal unlocks race and role
  const afterChat = applyNpcKnowledgeReveal(
    npc,
    {
      characterName: 'ลิลิธ',
      unlockFields: ['race', 'role', 'traits'],
      revealedTraits: ['พูดจาอ้อมค้อมแต่รักษาสัญญา'],
      detailNote: 'สังเกตเห็นใบหูเรียวยาวและตราประจำราชสำนัก',
    },
    38,
  );
  assert.ok(afterChat.updated.knowledgeProfile?.knownFields.includes('race'));
  assert.ok(afterChat.updated.knowledgeProfile?.knownFields.includes('role'));
  assert.ok(afterChat.updated.knowledgeProfile?.revealedTraits.includes('พูดจาอ้อมค้อมแต่รักษาสัญญา'));
  assert.ok((afterChat.updated.knowledgeProfile?.knowledgePercent || 0) > 22);

  // High affinity unlocks stats, backstory, and secret
  const afterHighTrust = applyNpcKnowledgeReveal(afterChat.updated, null, 90);
  assert.ok(afterHighTrust.updated.knowledgeProfile?.knownFields.includes('stats'));
  assert.ok(afterHighTrust.updated.knowledgeProfile?.knownFields.includes('backstory'));
  assert.ok(afterHighTrust.updated.knowledgeProfile?.knownFields.includes('secret'));
  assert.equal(afterHighTrust.updated.knowledgeProfile?.knowledgePercent, 100);
});

test('protagonist dynamic personality builds traits from player decisions', () => {
  const initial = buildDefaultPersonalityProfile('รอการก่อตัวจากการกระทำ');
  assert.equal(initial.traits.length, 0);

  const shifted = applyDynamicPersonalityShifts(
    initial,
    [
      {
        label: 'สุขุมเยือกเย็น',
        description: 'วิเคราะห์สถานการณ์ก่อนลงมือเสมอ',
        delta: 20,
        tendency: 'cautious',
        reason: 'เลือกสังเกตกับดักก่อนบุกเข้าวิหาร',
      },
    ],
    3,
  );

  assert.equal(shifted.profile.traits.length, 1);
  assert.equal(shifted.profile.traits[0].label, 'สุขุมเยือกเย็น');
  assert.ok(shifted.profile.tendencies.cautious > 50);
  assert.ok(shifted.profile.summary.includes('สุขุมเยือกเย็น'));
});

test('races codex initializes starter race and merges dynamically discovered races', () => {
  const world = {
    ...PRESET_WORLDS[0],
    protagonist: {
      ...PRESET_WORLDS[0].protagonist,
      raceId: 'race-elf',
      raceName: 'Elf (เอลฟ์)',
    },
  };
  const initialRaces = buildInitialRaces(world);
  assert.ok(initialRaces.some((r) => r.id === 'race-elf'));

  const merged = mergeDiscoveredRaces(
    initialRaces,
    [
      {
        name: 'Demon (ปีศาจเงา)',
        summary: 'เผ่าพันธุ์จากหุบเหวมิติ',
        traits: ['พลังมืด'],
        racialBonuses: 'เวทมืดแรงขึ้น',
        culturalNotes: 'อาศัยตามเขตรอยแยก',
        discoverySource: 'read_book',
        discoveryDetail: 'อ่านพบในหอสมุดต้องห้าม',
      },
    ],
    4,
  );

  assert.equal(merged.newlyDiscovered.length, 1);
  assert.equal(merged.newlyDiscovered[0].discoverySource, 'read_book');
  assert.ok(merged.races.some((r) => /Demon/i.test(r.name)));
});

test('applyDynamicQuestUpdates tracks categories, milestones, and completion percent', () => {
  const created = applyDynamicQuestUpdates(
    [],
    [
      {
        title: 'สืบหาตราลับแห่งหอคอย',
        category: 'npc_request',
        giverNpcName: 'เอลิเซีย',
        description: 'ช่วยเอลิเซียสืบหาที่มาของตราสัญลักษณ์ต้องห้าม',
        addMilestones: ['สอบถามช่างตีเหล็ก', 'ตรวจสอบหอจดหมายเหตุ'],
        rewardSummary: '150G + ความไว้วางใจจากเอลิเซีย',
        updateNote: 'รับคำขอจากเอลิเซียในโรงเตี๊ยม',
      },
    ],
    2,
  );

  assert.equal(created.quests.length, 1);
  assert.equal(created.quests[0].category, 'npc_request');
  assert.equal(created.quests[0].progressPercent, 0);

  const progressed = applyDynamicQuestUpdates(
    created.quests,
    [
      {
        title: 'สืบหาตราลับแห่งหอคอย',
        completeMilestones: ['สอบถามช่างตีเหล็ก'],
        updateNote: 'ได้เบาะแสเรื่องช่างทำตราโบราณ',
      },
    ],
    3,
  );

  assert.equal(progressed.quests[0].progressPercent, 50);
  assert.equal(progressed.quests[0].milestones?.filter((m) => m.done).length, 1);
});
