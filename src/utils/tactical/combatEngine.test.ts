import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import {
  computeEffectiveStats,
  detectComboChain,
  executeTacticalClash,
  setPartyMemberRole,
  toggleTacticalSkillSelection,
} from './combatEngine';
import { craftRecipe } from '../crafting/craftingAndBaseEngine';

test('computeEffectiveStats sums base stats, gear bonuses, stronghold bonuses, and perks', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const prepared = {
    ...base,
    rpg: { ...base.rpg, gold: 300 },
    economy: {
      ...base.economy!,
      wallet: 300,
      tradeCommodities: base.economy!.tradeCommodities.map((c) => ({ ...c, playerQty: 2 })),
    },
    equippedPerkIds: ['perk-combo-vanguard'],
  };
  const crafted = craftRecipe(prepared, 'recipe-iron-edge');
  assert.equal(crafted.ok, true);

  const eff = computeEffectiveStats(crafted.session);
  // weapon gives +3 STR +1 AGI; perk gives +2 STR +1 AGI
  assert.equal(eff.gearBonuses.str, 3);
  assert.equal(eff.perkBonuses.str, 2);
  assert.equal(eff.stats.str, eff.baseStats.str + 5);
  assert.equal(eff.combatPowerBonusPercent, 15);
});

test('detectComboChain computes multiplier & guard break bonus, and executeTacticalClash defeats enemy and clears node', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  let session = setPartyMemberRole(base, 'protagonist', 'striker');
  // Ensure first two skills selected
  const firstTwo = session.rpg.skills.slice(0, 2);
  const combo = detectComboChain(firstTwo, session.partyLineup);
  assert.ok(combo);
  assert.ok(combo.multiplier >= 1.35);

  // Boost stats for clean deterministic victory in a couple of clashes
  session = {
    ...session,
    rpg: {
      ...session.rpg,
      mp: 120,
      maxMp: 120,
      stats: { ...session.rpg.stats, str: 55, agi: 40, int: 45, cha: 35, lck: 25 },
    },
  };

  // Toggle skill selection sanity check
  const toggled = toggleTacticalSkillSelection(session, firstTwo[0].id);
  assert.equal(toggled.tacticalState?.selectedSkillIds.includes(firstTwo[0].id), false);

  const clash1 = executeTacticalClash(session, 'combo_strike');
  assert.equal(clash1.ok, true);
  assert.ok(clash1.damageDealt > 0);
  assert.ok(clash1.comboTriggered);

  let cur = clash1.session;
  let guard = 0;
  let won = clash1.victory;
  while (!won && guard < 5) {
    const next = executeTacticalClash(cur, 'combo_strike');
    cur = next.session;
    won = next.victory;
    guard += 1;
  }
  assert.equal(won, true);
  assert.ok((cur.tacticalState?.victoriesCount || 0) >= 1);
  const currentNode = cur.map.nodes.find((n) => n.id === cur.map.currentNodeId);
  assert.equal(currentNode?.isCleared, true);
});
