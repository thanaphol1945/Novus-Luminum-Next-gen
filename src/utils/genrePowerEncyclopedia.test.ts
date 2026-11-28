import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_WORLDS } from '../data/presets';
import {
  CORE_STORYTELLER_GENRES,
  GENRE_CATEGORIES,
  GENRE_ENCYCLOPEDIA,
  POWER_CATEGORIES,
  POWER_ENCYCLOPEDIA,
  STORYTELLER_STARTER_TEMPLATES,
  buildCrossPowerSummary,
  buildPowerSynergyDirectorBlock,
  buildStarterSkillsFromWorld,
  evaluateCrossPowerTitleAndRole,
  pickRandomGenreMashup,
  pickRandomPowerMashup,
  synthesizeCrossDisciplineFusion,
  synthesizeGenreCohesion,
} from './genrePowerEncyclopedia';
import { createInitialSession } from './storyEngine';

test('Encyclopedia contains massive 60+ genres across 6 categories, 54+ powers, and 5 flagship Storyteller pillars', () => {
  assert.equal(GENRE_CATEGORIES.length, 6);
  assert.equal(POWER_CATEGORIES.length, 6);
  assert.ok(GENRE_ENCYCLOPEDIA.length >= 60, `Expected >=60 genres, got ${GENRE_ENCYCLOPEDIA.length}`);
  assert.ok(POWER_ENCYCLOPEDIA.length >= 54, `Expected >=54 powers, got ${POWER_ENCYCLOPEDIA.length}`);

  const uniqueGenreIds = new Set(GENRE_ENCYCLOPEDIA.map((g) => g.id));
  const uniquePowerIds = new Set(POWER_ENCYCLOPEDIA.map((p) => p.id));
  assert.equal(uniqueGenreIds.size, GENRE_ENCYCLOPEDIA.length);
  assert.equal(uniquePowerIds.size, POWER_ENCYCLOPEDIA.length);

  for (const pillar of CORE_STORYTELLER_GENRES) {
    assert.ok(uniqueGenreIds.has(pillar), `Missing flagship genre pillar: ${pillar}`);
  }
  assert.ok(STORYTELLER_STARTER_TEMPLATES.length >= 5);
});

test('Random mashup pickers draw distinct categories cleanly', () => {
  const gMix = pickRandomGenreMashup(3);
  const pMix = pickRandomPowerMashup(2);
  assert.equal(gMix.length, 3);
  assert.equal(pMix.length, 2);
  assert.equal(new Set(gMix).size, 3);
  assert.equal(new Set(pMix).size, 2);
});

test('Cross-discipline power selection grants stat bonuses, starter skills, seed synergy skill, and title/role evolution', () => {
  const baseWorld = {
    ...PRESET_WORLDS[0],
    powerTags: ['เวทมนตร์ & อักขระโบราณ', 'ลมปราณ / ศาสตร์เซียน / มูริม'],
  };
  const summary = buildCrossPowerSummary(baseWorld.powerTags);
  assert.equal(summary.isHybrid, true);
  assert.ok((summary.statBonuses.int || 0) >= 2);
  assert.ok((summary.statBonuses.str || 0) >= 2);

  const starterSkills = buildStarterSkillsFromWorld(baseWorld);
  assert.ok(starterSkills.length >= 3);
  const crossSeed = starterSkills.find((s) => s.isCrossDiscipline);
  assert.ok(crossSeed, 'Expected cross-discipline seed skill when 2 different power categories chosen');

  const session = createInitialSession(baseWorld);
  assert.ok(session.rpg.skills.some((s) => s.isCrossDiscipline));

  const titleEval = evaluateCrossPowerTitleAndRole(session.rpg, session);
  assert.ok(titleEval.title?.name === 'ผู้หลอมรวมข้ามศาสตร์');
  assert.ok(titleEval.evolvedRole && titleEval.evolvedRole.includes(summary.suggestedRoleTitle));

  const directorText = buildPowerSynergyDirectorBlock(baseWorld, session.rpg.skills);
  assert.match(directorText, /ผสานพลังข้ามศาสตร์/);
});

test('CustomPowerSpec entries hydrate into starter skills and AI director prompt with limitations', () => {
  const customWorld = {
    ...PRESET_WORLDS[0],
    toneTags: ['Isekai', 'Dark Fantasy', 'Fantasy', 'Harem / Multi-Heroine', 'Medieval'],
    worldScale: 'kingdom' as const,
    powerSpecs: [
      {
        id: 'cp-1',
        name: 'เนตรบัญชาสัญญาเลือด',
        category: 'occult' as const,
        description: 'อ่านความปรารถนาลับและบังคับใช้คำสัตย์ทางการเมือง',
        originOrActivation: 'ปลุกขึ้นจากตราประจำตระกูลต้องสาป',
        limitationOrCost: 'เสียพลังชีวิตเมื่อผู้ร่ายผิดคำสัญญาเอง',
      },
      {
        id: 'cp-2',
        name: 'รูนแปรธาตุพาณิชย์',
        category: 'arcana' as const,
        description: 'ประทับอักขระเพิ่มมูลค่าสินค้าและเกราะเวท',
        originOrActivation: 'สืบทอดจากห้องทดลองต่างโลก',
        limitationOrCost: 'ต้องใช้มานาและผงแร่บริสุทธิ์ทุกครั้ง',
      },
    ],
  };

  const skills = buildStarterSkillsFromWorld(customWorld);
  assert.equal(skills[0].name, 'เนตรบัญชาสัญญาเลือด');
  assert.match(skills[0].description, /ข้อจำกัด: เสียพลังชีวิต/);
  assert.ok(skills.some((s) => s.isCrossDiscipline), 'Two different custom power categories should unlock cross seed skill');

  const cohesion = synthesizeGenreCohesion(customWorld.toneTags, customWorld.powerSpecs, 'kingdom');
  assert.match(cohesion.harmonizedSummary, /Isekai/);
  assert.match(cohesion.aiDirectorBlock, /ทำธุรกิจ|สร้างอาณาจักร|แต่งงานทางการเมือง/);

  const directorBlock = buildPowerSynergyDirectorBlock(customWorld, skills);
  assert.match(directorBlock, /เนตรบัญชาสัญญาเลือด/);
  assert.match(directorBlock, /ข้อจำกัด\/ราคา: เสียพลังชีวิต/);
  assert.match(directorBlock, /Multi-Genre Cohesion Blueprint/);
});

test('synthesizeCrossDisciplineFusion applies -35% MP efficiency on cross-domain and -28% on pure-domain', () => {
  const arcanaSkill = {
    id: 'sk-a',
    name: 'วงแหวนเพลิงอักขระ',
    mpCost: 20,
    description: 'ร่ายวงแหวนไฟ',
    powerOrigin: 'วงแหวนเวท & อักขระ',
    powerCategory: 'arcana' as const,
  };
  const murimSkill = {
    id: 'sk-b',
    name: 'ปราณกระบี่ทลายฟ้า',
    mpCost: 20,
    description: 'ฟันด้วยปราณกระบี่',
    powerOrigin: 'ปราณกระบี่/ดาบ',
    powerCategory: 'murim' as const,
  };
  const sameDomainArcana = {
    id: 'sk-c',
    name: 'โล่รูนวารี',
    mpCost: 20,
    description: 'กางรูนป้องกัน',
    powerOrigin: 'วงแหวนเวท & อักขระ',
    powerCategory: 'arcana' as const,
  };

  const cross = synthesizeCrossDisciplineFusion(arcanaSkill, murimSkill);
  assert.equal(cross.isCrossDiscipline, true);
  assert.equal(cross.skill.mpCost, 26); // (20 + 20) * 0.65
  assert.equal(cross.skill.isCrossDiscipline, true);

  const pure = synthesizeCrossDisciplineFusion(arcanaSkill, sameDomainArcana);
  assert.equal(pure.isCrossDiscipline, false);
  assert.equal(pure.skill.mpCost, 29); // Math.round(40 * 0.72)
});
