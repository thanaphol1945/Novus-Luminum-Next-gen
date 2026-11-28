import test from 'node:test';
import assert from 'node:assert/strict';
import type { TurnResult } from '../types';
import {
  OOC_DIRECTOR_CHIPS,
  inferOocTimeskipMinutes,
  resolveTurnModeAccounting,
} from './oocTurnPolicy';

function makeTurnResult(overrides: Partial<TurnResult> = {}): TurnResult {
  return {
    narration: 'เหตุการณ์ดำเนินต่อไป',
    emotion: 'neutral',
    mood: 'สงบ',
    tension: 35,
    affinityDelta: 0,
    objective: 'สำรวจเมือง',
    location: 'ลานน้ำพุ',
    suggestedActions: [],
    rpgDelta: {
      xpDelta: 45,
      hpDelta: 0,
      mpDelta: 0,
      goldDelta: 10,
    },
    statMasteryGains: [{ stat: 'int', amount: 25, reason: 'วิเคราะห์เหตุการณ์' }],
    skillMasteryGains: [{ skillName: 'วิเคราะห์', xp: 30 }],
    dungeonMindCheck: {
      id: 'dmc-1',
      stat: 'int',
      d20: 12,
      modifier: 2,
      total: 14,
      dc: 10,
      passed: true,
      isCritSuccess: false,
      isCritFail: false,
      reason: 'สังเกตรายละเอียด',
    },
    engineLabel: 'TEST',
    ...overrides,
  };
}

test('OOC_DIRECTOR_CHIPS provide ready-to-use non-empty director commands', () => {
  assert.ok(OOC_DIRECTOR_CHIPS.length >= 4);
  for (const chip of OOC_DIRECTOR_CHIPS) {
    assert.ok(chip.id.length > 0);
    assert.ok(chip.label.length > 0);
    assert.ok(chip.prompt.includes('OOC'));
  }
});

test('inferOocTimeskipMinutes parses Thai timeskip instructions accurately', () => {
  assert.equal(inferOocTimeskipMinutes('ข้ามเวลาไปเช้าวันถัดไป'), 480);
  assert.equal(inferOocTimeskipMinutes('ตัดฉากไปตอนค่ำ'), 240);
  assert.equal(inferOocTimeskipMinutes('เลื่อนไปช่วงบ่าย'), 180);
  assert.equal(inferOocTimeskipMinutes('ข้าม 3 วันแล้วเริ่มเหตุการณ์ใหม่'), 60 * 24 * 3);
  assert.equal(inferOocTimeskipMinutes('ข้าม 1 สัปดาห์'), 60 * 24 * 7);
  assert.equal(inferOocTimeskipMinutes('เจาะลึกความรู้สึกของคู่สนทนา'), 5);
});

test('resolveTurnModeAccounting freezes episode turns, XP, and passive mastery during OOC beats', () => {
  const result = makeTurnResult();
  const oocPolicy = resolveTurnModeAccounting('ooc', result, 'ข้ามเวลาไปเช้าวันถัดไป');

  assert.equal(oocPolicy.isOoc, true);
  assert.equal(oocPolicy.advanceEpisodeTurn, false);
  assert.equal(oocPolicy.allowPassiveSkillMastery, false);
  assert.equal(oocPolicy.allowTraitShifts, false);
  assert.equal(oocPolicy.effectiveXpDelta, 0);
  assert.deepEqual(oocPolicy.effectiveStatMasteryGains, []);
  assert.deepEqual(oocPolicy.effectiveSkillMasteryGains, []);
  assert.equal(oocPolicy.worldMinutesToAdvance, 480);

  const explicitOocPolicy = resolveTurnModeAccounting(
    'ooc',
    makeTurnResult({ worldTimeAdvanceMinutes: 90 }),
    'ตัดฉากสั้นๆ',
  );
  assert.equal(explicitOocPolicy.worldMinutesToAdvance, 90);
});

test('resolveTurnModeAccounting grants episode turns, XP, mastery, and trait shifts during IC beats', () => {
  const result = makeTurnResult();
  const icPolicy = resolveTurnModeAccounting('ic', result, 'เดินไปตรวจแท่นศิลา');

  assert.equal(icPolicy.isOoc, false);
  assert.equal(icPolicy.advanceEpisodeTurn, true);
  assert.equal(icPolicy.allowPassiveSkillMastery, true);
  assert.equal(icPolicy.allowTraitShifts, true);
  assert.equal(icPolicy.effectiveXpDelta, 45);
  assert.equal(icPolicy.effectiveStatMasteryGains.length, 1);
  assert.equal(icPolicy.effectiveStatMasteryGains[0].stat, 'int');
  assert.equal(icPolicy.effectiveSkillMasteryGains.length, 1);
  assert.equal(icPolicy.worldMinutesToAdvance, 25);
});
