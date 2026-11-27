import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import {
  claimStrongholdOutpost,
  computeCraftingCostGold,
  computeStrongholdBonuses,
  craftRecipe,
  equipGearItem,
  unequipGearSlot,
  upgradeBaseFacility,
} from './craftingAndBaseEngine';

test('craftRecipe deducts gold and commodities, auto-equips empty slot, and updates maxHp', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const readySession = {
    ...base,
    rpg: { ...base.rpg, gold: 200 },
    economy: {
      ...base.economy!,
      wallet: 200,
      tradeCommodities: base.economy!.tradeCommodities.map((c) => ({ ...c, playerQty: 3 })),
    },
  };

  const craftArmor = craftRecipe(readySession, 'recipe-warden-coat');
  assert.equal(craftArmor.ok, true);
  assert.ok(craftArmor.craftedGear);
  assert.equal(craftArmor.session.equippedGear?.armor?.id, craftArmor.craftedGear?.id);
  assert.ok(craftArmor.session.rpg.maxHp > base.rpg.maxHp);
  assert.ok(craftArmor.session.rpg.gold < 200);

  // Craft another armor?Wait: craft weapon should auto-equip in weapon slot
  const craftWeapon = craftRecipe(craftArmor.session, 'recipe-iron-edge');
  assert.equal(craftWeapon.ok, true);
  assert.ok(craftWeapon.session.equippedGear?.weapon);

  // Unequip weapon moves to gearInventory and re-equip restores it
  const unequipped = unequipGearSlot(craftWeapon.session, 'weapon');
  assert.equal(unequipped.ok, true);
  assert.equal(unequipped.session.equippedGear?.weapon, undefined);
  assert.equal(unequipped.session.gearInventory?.length, 1);

  const reEquipped = equipGearItem(unequipped.session, unequipped.session.gearInventory![0].id);
  assert.equal(reEquipped.ok, true);
  assert.ok(reEquipped.session.equippedGear?.weapon);
  assert.equal(reEquipped.session.gearInventory?.length, 0);
});

test('upgradeBaseFacility increases level, reduces crafting gold cost, and claimStrongholdOutpost claims cleared danger node', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const rich = {
    ...base,
    rpg: { ...base.rpg, gold: 500 },
    economy: { ...base.economy!, wallet: 500 },
    map: {
      ...base.map,
      nodes: base.map.nodes.map((n, idx) => (idx === 1 ? { ...n, isCleared: true } : n)),
    },
  };

  const costBefore = computeCraftingCostGold(rich, 100);
  const upg = upgradeBaseFacility(rich, 'forge');
  assert.equal(upg.ok, true);
  assert.equal(upg.newLevel, 2);
  const costAfter = computeCraftingCostGold(upg.session, 100);
  assert.ok(costAfter < costBefore);

  const bonuses = computeStrongholdBonuses(upg.session.stronghold);
  assert.equal(bonuses.craftingDiscountPercent, 10);

  const claimRes = claimStrongholdOutpost(upg.session, upg.session.map.nodes[1].id);
  assert.equal(claimRes.ok, true);
  assert.equal(claimRes.session.stronghold?.outpostNodeId, upg.session.map.nodes[1].id);
});
