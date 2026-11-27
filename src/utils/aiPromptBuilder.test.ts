import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTurnPromptContext, sanitizeServerTurnResult } from './aiPromptBuilder';
import { TURN_STATE_DELIMITER } from './streamParser';

test('buildTurnPromptContext builds token-compact prompts including tendencies and knownFields', () => {
  const ctx = buildTurnPromptContext({
    userInput: 'ถามไคร่าเรื่องอดีตและสำรวจแท่นบูชา',
    mode: 'ic',
    settings: { dungeonMindEnabled: true, proseLength: 'balanced' },
    session: {
      turn: 5,
      arcNumber: 1,
      episodeNumber: 2,
      turnsInEpisode: 2,
      location: 'ศาลเจ้ากลางป่าหมอก',
      objective: 'ไขความลับศิลา',
      tension: 42,
      protagonistEmotion: 'mystery',
      items: ['ดาบสั้น', 'แผนที่'],
      races: [{ name: 'Human (มนุษย์)', discoverySource: 'innate' }],
      memories: Array.from({ length: 20 }, (_, i) => `ความทรงจำที่ ${i + 1}`),
      lorebook: Array.from({ length: 10 }, (_, i) => ({
        title: `บันทึก ${i + 1}`,
        detail: `รายละเอียด ${i + 1}`,
      })),
      cast: [
        {
          id: 'c1',
          name: 'ไคร่า',
          gender: 'หญิง',
          role: 'นักเวท',
          raceName: 'Elf (เอลฟ์)',
          mood: 'สงบ',
          currentEmotion: 'mystery',
          affinity: 48,
          relationshipTier: 'เริ่มไว้ใจ',
          voiceTone: 'tsundere',
          knownFields: ['name', 'appearance', 'race'],
          secret: 'ทายาทผู้พิทักษ์โบราณ',
        },
      ],
      rpg: {
        level: 2,
        xp: 40,
        xpToNext: 135,
        hp: 90,
        maxHp: 115,
        mp: 55,
        maxMp: 70,
        maxInventorySlots: 6,
        stats: { str: 11, agi: 12, int: 14, cha: 10, lck: 10 },
        skills: [{ id: 's1', name: 'วิเคราะห์', mpCost: 5, masteryLevel: 2 }],
        quests: [
          { title: 'ตามหาศิลา', status: 'active', category: 'personal', progressPercent: 50 },
          { title: 'เควสเก่า', status: 'completed', progressPercent: 100 },
        ],
      },
      world: {
        title: 'ป่าหมอกอาถรรพ์',
        genre: 'Fantasy',
        worldRules: 'กฎแห่งมานา',
        protagonist: {
          name: 'เร็น',
          gender: 'ชาย',
          raceName: 'Human (มนุษย์)',
          role: 'นักเดินทาง',
          persona: 'กล้าตัดสินใจ',
          personalityProfile: {
            traits: [{ label: 'กล้าหาญ', intensity: 65 }],
            tendencies: { bold: 72, cautious: 44, empathetic: 55, cunning: 40, curious: 68 },
          },
        },
      },
    },
  });

  assert.equal(ctx.turnNumber, 6);
  assert.match(ctx.streamSystemInstruction, new RegExp(TURN_STATE_DELIMITER));
  assert.match(ctx.jsonSystemInstruction, /รู้แล้ว:\[name,appearance,race\]/);
  assert.match(ctx.jsonSystemInstruction, /bold:72/);
  assert.match(ctx.jsonSystemInstruction, /สำเร็จแล้ว 1 เควส/);
  assert.doesNotMatch(ctx.jsonSystemInstruction, /ความทรงจำที่ 1\s/);
  assert.match(ctx.jsonSystemInstruction, /ความทรงจำที่ 20/);
  assert.match(ctx.jsonSystemInstruction, /Dungeon Mind/);
});

test('sanitizeServerTurnResult clamps tension, affinityDelta, sceneKey, and numeric rpgDelta', () => {
  const clean = sanitizeServerTurnResult(
    {
      narration: '  เร็นก้าวไปข้างหน้า  ',
      emotion: 'INVALID_EMO',
      protagonistEmotion: 'action',
      sceneKey: 'not_a_valid_scene',
      tension: 180,
      affinityDelta: -50,
      rpgDelta: {
        hpDelta: '12.6',
        mpDelta: -4,
        xpDelta: -20,
        goldDelta: '15',
      },
    },
    'GEMINI · GEMINI-4-HYDROGEN',
    35,
  );

  assert.equal(clean.narration, 'เร็นก้าวไปข้างหน้า');
  assert.equal(clean.emotion, 'neutral');
  assert.equal(clean.protagonistEmotion, 'action');
  assert.equal(clean.sceneKey, null);
  assert.equal(clean.tension, 100);
  assert.equal(clean.affinityDelta, -15);
  assert.equal(clean.engineLabel, 'GEMINI · GEMINI-4-HYDROGEN');
  const delta = clean.rpgDelta as Record<string, number>;
  assert.equal(delta.hpDelta, 13);
  assert.equal(delta.mpDelta, -4);
  assert.equal(delta.xpDelta, 0);
  assert.equal(delta.goldDelta, 15);
});
