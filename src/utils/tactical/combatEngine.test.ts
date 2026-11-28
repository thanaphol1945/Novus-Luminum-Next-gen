import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import {
  buildInitialTacticalState,
  executeTacticalClash,
  fleeTacticalCombat,
  startTacticalEncounter,
} from './combatEngine';

function createBaseSession(turn = 1) {
  const base = createInitialSession(PRESET_WORLDS[0]);
  return {
    ...base,
    turn,
    rpg: {
      ...base.rpg,
      level: 5,
      mp: 100,
      maxMp: 100,
      stats: { str: 24, agi: 20, int: 22, cha: 16, lck: 14 },
    },
  };
}

test('peaceful sessions initialize with tactical combat inactive and no enemy', () => {
  const session = createBaseSession(1);
  const initialTac = buildInitialTacticalState(session);
  assert.equal(initialTac.active, false);
  assert.equal(initialTac.enemy, null);
  assert.equal(session.tacticalState?.active, false);
  assert.equal(session.tacticalState?.enemy, null);

  const blockedClash = executeTacticalClash(session, 'combo_strike');
  assert.equal(blockedClash.ok, false);
  assert.equal(blockedClash.damageDealt, 0);
});

test('startTacticalEncounter enables combat, victory clears enemy, and per-turn reward quota prevents infinite grinding', () => {
  let session = createBaseSession(2);

  // Encounter 1 -> win & earn rewards
  session = startTacticalEncounter(session, 'ai_scene', {
    name: 'นักล่าเงาคนที่ 1',
    archetype: 'duelist',
    weaknessStat: 'str',
  });
  assert.equal(session.tacticalState?.active, true);
  assert.equal(session.tacticalState?.rewardEligible, true);

  let guardLoops = 0;
  let goldBefore = session.rpg.gold;
  let lastVictory = false;
  while (session.tacticalState?.active && guardLoops < 15) {
    const clash = executeTacticalClash(session, 'combo_strike');
    assert.equal(clash.ok, true);
    session = clash.session;
    lastVictory = clash.victory;
    guardLoops += 1;
  }
  assert.equal(lastVictory, true);
  assert.equal(session.tacticalState?.active, false);
  assert.equal(session.tacticalState?.enemy, null);
  assert.equal(session.tacticalState?.encountersResolvedThisTurn, 1);
  assert.ok(session.rpg.gold > goldBefore, '1st encounter in turn should award gold');

  // Encounter 2 in same turn -> win & earn rewards
  session = startTacticalEncounter(session, 'travel_ambush', {
    name: 'นักล่าเงาคนที่ 2',
  });
  assert.equal(session.tacticalState?.rewardEligible, true);
  goldBefore = session.rpg.gold;
  guardLoops = 0;
  while (session.tacticalState?.active && guardLoops < 15) {
    const clash = executeTacticalClash(session, 'combo_strike');
    session = clash.session;
    guardLoops += 1;
  }
  assert.equal(session.tacticalState?.encountersResolvedThisTurn, 2);
  assert.ok(session.rpg.gold > goldBefore, '2nd encounter in turn should award gold');

  // Encounter 3 in SAME turn -> reward quota reached -> gold/xp/mastery capped
  session = startTacticalEncounter(session, 'story_crisis', {
    name: 'นักล่าเงาคนที่ 3',
  });
  assert.equal(session.tacticalState?.rewardEligible, false);
  goldBefore = session.rpg.gold;
  const xpBefore = session.rpg.xp;
  guardLoops = 0;
  while (session.tacticalState?.active && guardLoops < 15) {
    const clash = executeTacticalClash(session, 'combo_strike');
    session = clash.session;
    guardLoops += 1;
  }
  assert.equal(session.rpg.gold, goldBefore, '3rd encounter in same turn must not grant farmable gold');
  assert.equal(session.rpg.xp, xpBefore, '3rd encounter in same turn must not grant farmable XP');

  // Advancing story turn resets per-turn reward quota
  session = { ...session, turn: session.turn + 1 };
  session = startTacticalEncounter(session, 'ai_scene', { name: 'ศัตรูเทิร์นถัดไป' });
  assert.equal(session.tacticalState?.rewardEligible, true);
});

test('fleeTacticalCombat cleanly ends encounter and hides combat tray state', () => {
  let session = createBaseSession(3);
  session = startTacticalEncounter(session, 'travel_ambush', { name: 'โจรดักปล้น' });
  assert.equal(session.tacticalState?.active, true);
  assert.ok(session.tacticalState?.enemy);

  const fled = fleeTacticalCombat(session);
  assert.equal(fled.ok, true);
  assert.equal(fled.session.tacticalState?.active, false);
  assert.equal(fled.session.tacticalState?.enemy, null);
});
