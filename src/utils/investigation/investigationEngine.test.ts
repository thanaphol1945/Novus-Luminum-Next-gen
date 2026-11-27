import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import { deduceCaseTruth, discoverInvestigationClue } from './investigationEngine';

test('discoverInvestigationClue deduplicates titles and deduceCaseTruth unlocks truth, rewards, flags, and follow-up case', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const openCase = base.investigationCases![0];

  // Attempt early deduction with only 1 initial clue -> fails cleanly
  const early = deduceCaseTruth(base, openCase.id);
  assert.equal(early.ok, false);

  const clue1 = discoverInvestigationClue(base, {
    caseId: openCase.id,
    title: 'ใบเสร็จลับจากท่าเรือ',
    detail: 'ระบุชื่อผู้ส่งสินค้าเป็นตัวแทนกลุ่มอำนาจ',
    sourceSystem: 'private_chat',
    sourceLabel: 'แชทส่วนตัว',
    reliability: 'corroborated',
  });
  assert.equal(clue1.added, true);

  // Dedupe check
  const dup = discoverInvestigationClue(clue1.session, {
    caseId: openCase.id,
    title: 'ใบเสร็จลับจากท่าเรือ',
    detail: 'ซ้ำ',
    sourceSystem: 'story',
    sourceLabel: 'เรื่องราว',
  });
  assert.equal(dup.added, false);

  const clue2 = discoverInvestigationClue(clue1.session, {
    caseId: openCase.id,
    title: 'ร่องรอยตราประทับปลอม',
    detail: 'พบบนกล่องสินค้าบริเวณจุดตรวจ',
    sourceSystem: 'map_scout',
    sourceLabel: 'สำรวจแผนที่',
    reliability: 'verified',
  });
  assert.equal(clue2.added, true);

  const solved = deduceCaseTruth(clue2.session, openCase.id);
  assert.equal(solved.ok, true);
  assert.equal(solved.solvedCase?.status, 'solved');
  assert.ok(solved.session.rpg.gold > base.rpg.gold);
  assert.ok((solved.session.consequenceFlags || []).some((f) => f.key === `truth_${openCase.id}`));
  assert.ok((solved.session.investigationCases || []).some((c) => c.status === 'open' && c.id !== openCase.id));
});
