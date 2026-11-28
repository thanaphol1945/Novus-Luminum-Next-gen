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

test('buildTurnPromptContext injects universePrompt, outerWorldConcept, unboundCreativity, and multi-axis Adult 18+ directives', () => {
  const ctx = buildTurnPromptContext({
    userInput: 'เจรจากับนายหน้าตลาดมืดนอกกำแพงเมือง',
    mode: 'ic',
    settings: { contentFilter: 'all', proseLength: 'balanced' },
    session: {
      turn: 2,
      location: 'ตลาดมืดใต้หอคอยดำ',
      objective: 'สืบหาเส้นทางหลบหนี',
      tension: 65,
      matureMode: true,
      adultProfile: {
        enabled: true,
        violence: true,
        oppression: true,
        sensual: true,
        psychological: false,
        intensity: 'extreme',
      },
      world: {
        title: 'Crimson Chain',
        genre: 'Dark Fantasy',
        worldScale: 'multiverse',
        outerWorldConcept: 'เหนือท้องฟ้ามีทวยเทพภายนอกคอยจับตามองรอยแยกมิติ',
        universePrompt: 'โทนดาร์กแฟนตาซีดิบเถื่อนและไร้กรอบกฎเกณฑ์ตายตัว',
        unboundCreativity: true,
        powerTags: ['เวทมนตร์ & อักขระโบราณ', 'ลมปราณ / ศาสตร์เซียน / มูริม'],
        worldRules: 'กฎแห่งการอยู่รอดและพันธสัญญาเลือด',
        protagonist: { name: 'คาเอล', gender: 'ชาย', role: 'นักดาบเร่ร่อน', persona: 'เยือกเย็น' },
      },
    },
  });

  assert.match(ctx.jsonSystemInstruction, /ทวยเทพภายนอก/);
  assert.match(ctx.jsonSystemInstruction, /Unbound Creativity/);
  assert.match(ctx.jsonSystemInstruction, /Adult Mode 18\+/);
  assert.match(ctx.jsonSystemInstruction, /ตลาดมืด|ค้าทาส/);
  assert.match(ctx.jsonSystemInstruction, /ความล่อแหลมและเสน่หาผู้ใหญ่/);
  assert.doesNotMatch(ctx.jsonSystemInstruction, /Psychological Grit/);
});

test('buildTurnPromptContext forces PG-13 SFW filter over mature adultProfile when contentFilter is sfw', () => {
  const ctx = buildTurnPromptContext({
    userInput: 'เดินสำรวจลานกลางเมือง',
    mode: 'ic',
    settings: { contentFilter: 'sfw' },
    session: {
      turn: 1,
      location: 'ลานน้ำพุ',
      objective: 'สำรวจ',
      tension: 20,
      matureMode: true,
      adultProfile: {
        enabled: true,
        violence: true,
        oppression: true,
        sensual: true,
        psychological: true,
        intensity: 'extreme',
      },
      world: {
        title: 'Safe Check World',
        genre: 'Fantasy',
        worldRules: 'เวทมนตร์ทั่วไป',
        protagonist: { name: 'ลูนา', gender: 'หญิง', role: 'นักเดินทาง', persona: 'สุภาพ' },
      },
    },
  });

  assert.match(ctx.jsonSystemInstruction, /PG-13/);
  assert.doesNotMatch(ctx.jsonSystemInstruction, /Sensual\/Mature Romance/);
});

test('sanitizeServerTurnResult coerces object entries like {name, description, rarity} into plain strings', () => {
  const clean = sanitizeServerTurnResult(
    {
      narration: 'พบหีบสมบัติโบราณ',
      emotion: 'warm',
      newItems: [
        { name: 'เข็มทิศมิติต้องห้าม', description: 'ชี้ทางสู่รอยแยกมิติ', rarity: 'Rare' },
        'น้ำยาฟื้นฟูระดับกลาง',
      ],
      removedItems: [{ name: 'คบเพลิงเก่า', description: 'มอดดับแล้ว', rarity: 'Common' }],
      newMemory: { summary: 'ค้นพบเข็มทิศมิติในซากโบราณสถาน' },
      newCharacters: [
        {
          name: 'ไลลา',
          role: 'นักล่าสมบัติ',
          appearance: 'ผมสั้นสีทองแดง',
          mood: 'ตื่นเต้น',
          personalityTraits: [{ name: 'ช่างสังเกต', rarity: 'Common' }, 'ใจถึง'],
        },
      ],
    },
    'GEMINI · TEST',
  );

  assert.deepEqual(clean.newItems, ['เข็มทิศมิติต้องห้าม', 'น้ำยาฟื้นฟูระดับกลาง']);
  assert.deepEqual(clean.removedItems, ['คบเพลิงเก่า']);
  assert.equal(clean.newMemory, 'ค้นพบเข็มทิศมิติในซากโบราณสถาน');
  const chars = clean.newCharacters as Array<{ personalityTraits: string[] }>;
  assert.deepEqual(chars[0].personalityTraits, ['ช่างสังเกต', 'ใจถึง']);
});

test('buildTurnPromptContext injects OOC DIRECTOR MODE rules and characterChatHighlights into prompts', () => {
  const ctx = buildTurnPromptContext({
    userInput: 'ข้ามเวลาไปเช้าวันถัดไป แล้วโฟกัสท่าทีของไคร่า',
    mode: 'ooc',
    settings: { dungeonMindEnabled: true, proseLength: 'balanced' },
    session: {
      turn: 3,
      location: 'ห้องสมุดหอคอย',
      objective: 'ถอดรหัสอักขระ',
      tension: 30,
      characterChatHighlights: [
        {
          characterId: 'c1',
          characterName: 'ไคร่า',
          recent: [
            { sender: 'player', text: 'เมื่อคืนขอบใจที่ช่วยนะ' },
            { sender: 'npc', text: 'ฉันแค่อยากให้แผนสำเร็จ' },
          ],
        },
      ],
      world: {
        title: 'Silver Spire',
        genre: 'Fantasy',
        worldRules: 'กฎแห่งมานา',
        protagonist: { name: 'เร็น', gender: 'ชาย', role: 'นักเดินทาง', persona: 'รอบคอบ' },
      },
    },
  });

  assert.match(ctx.jsonPrompt, /OOC DIRECTOR MODE/);
  assert.match(ctx.streamPrompt, /OOC DIRECTOR MODE/);
  assert.match(ctx.jsonSystemInstruction, /worldTimeAdvanceMinutes/);
  assert.match(ctx.jsonSystemInstruction, /บทสนทนาส่วนตัวล่าสุด/);
  assert.match(ctx.jsonSystemInstruction, /ไคร่า: ฉันแค่อยากให้แผนสำเร็จ/);
  assert.match(ctx.jsonPrompt, /OOC DIRECTOR/);
});


