import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import type { SessionState } from '../../types';
import { createInitialSession } from '../storyEngine';
import {
  MAX_EQUIPPED_PERK_SLOTS,
  computeMasteryTracks,
  computePerkModifiers,
  getUnlockedAchievementPerks,
  toggleEquipAchievementPerk,
} from './perkEngine';

test('getUnlockedAchievementPerks unlocks matching category perks and toggleEquipAchievementPerk enforces 3-slot limit', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const session = {
    ...base,
    achievements: [
      {
        id: 'ach-1',
        title: 'บทสนทนาแรก',
        description: 'test',
        category: 'dialogue' as const,
        rarity: 'Common' as const,
        worldId: base.world.id,
        worldTitle: base.world.title,
        protagonistName: base.world.protagonist.name,
        unlockedAt: 'now',
        turn: 2,
        triggerContext: 'test',
        rewardSummary: '+10 XP',
        isDynamic: false,
      },
      {
        id: 'ach-2',
        title: 'นักรบแนวหน้า',
        description: 'test',
        category: 'combat_mastery' as const,
        rarity: 'Rare' as const,
        worldId: base.world.id,
        worldTitle: base.world.title,
        protagonistName: base.world.protagonist.name,
        unlockedAt: 'now',
        turn: 3,
        triggerContext: 'test',
        rewardSummary: '+20 XP',
        isDynamic: false,
      },
      {
        id: 'ach-3',
        title: 'นายทุน',
        description: 'test',
        category: 'economy' as const,
        rarity: 'Rare' as const,
        worldId: base.world.id,
        worldTitle: base.world.title,
        protagonistName: base.world.protagonist.name,
        unlockedAt: 'now',
        turn: 4,
        triggerContext: 'test',
        rewardSummary: '+20 XP',
        isDynamic: false,
      },
      {
        id: 'ach-4',
        title: 'นักการทูต',
        description: 'test',
        category: 'politics' as const,
        rarity: 'Epic' as const,
        worldId: base.world.id,
        worldTitle: base.world.title,
        protagonistName: base.world.protagonist.name,
        unlockedAt: 'now',
        turn: 5,
        triggerContext: 'test',
        rewardSummary: '+30 XP',
        isDynamic: false,
      },
    ],
  };

  const unlocked = getUnlockedAchievementPerks(session.achievements);
  assert.ok(unlocked.some((p) => p.id === 'perk-silver-tongue'));
  assert.ok(unlocked.some((p) => p.id === 'perk-combo-vanguard'));
  assert.ok(unlocked.some((p) => p.id === 'perk-guild-patron'));
  assert.ok(unlocked.some((p) => p.id === 'perk-shadow-diplomat'));

  let current: SessionState = session;
  for (const id of ['perk-silver-tongue', 'perk-combo-vanguard', 'perk-guild-patron']) {
    const res = toggleEquipAchievementPerk(current, id);
    assert.equal(res.ok, true);
    current = res.session;
  }
  assert.equal(current.equippedPerkIds?.length, MAX_EQUIPPED_PERK_SLOTS);

  // 4th equip must fail until one is unequipped
  const fourth = toggleEquipAchievementPerk(current, 'perk-shadow-diplomat');
  assert.equal(fourth.ok, false);

  const mods = computePerkModifiers(current.equippedPerkIds);
  assert.equal(mods.statBonuses.cha, 3); // 2 + 1
  assert.equal(mods.statBonuses.str, 2);
  assert.equal(mods.tradeDiscountPercent, 12);
  assert.equal(mods.combatPowerBonusPercent, 15);

  // Unequip one and re-verify
  const unequip = toggleEquipAchievementPerk(current, 'perk-silver-tongue');
  assert.equal(unequip.ok, true);
  assert.equal(unequip.session.equippedPerkIds?.length, 2);

  const tracks = computeMasteryTracks(unequip.session);
  assert.equal(tracks.length, 6);
});
