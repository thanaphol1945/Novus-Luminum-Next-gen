import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS, STORYTELLER_FANTASY_WORLD } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import {
  buildCoherenceDirectorBlock,
  getNextRoleMilestone,
  resolveAuthorityTier,
  resolveSessionCoherence,
  resolveSettingArchetype,
} from './worldCoherenceEngine';

function getPreset(id: string) {
  const found = PRESET_WORLDS.find((w) => w.id === id);
  assert.ok(found, `Expected preset ${id} to exist`);
  return found;
}

test('resolveAuthorityTier maps preset protagonist roles accurately without premature ruler rights', () => {
  const arcadia = createInitialSession(getPreset('arcadia-hunter'));
  assert.equal(resolveAuthorityTier(arcadia), 'none_commoner');
  const arcadiaCoh = resolveSessionCoherence(arcadia);
  assert.equal(arcadiaCoh.settingArchetype, 'modern_academy');
  assert.equal(arcadiaCoh.canEnactRoyalDecrees, false);
  assert.equal(arcadiaCoh.canDevelopKingdomDistricts, false);
  assert.equal(arcadiaCoh.canEstablishBusiness, false);
  assert.equal(arcadiaCoh.canPoliticalMarriage, false);
  assert.equal(arcadiaCoh.showMilestoneCard, true);

  const neon = createInitialSession(getPreset('neon-ghost-2099'));
  assert.equal(resolveAuthorityTier(neon), 'none_commoner');
  const neonCoh = resolveSessionCoherence(neon);
  assert.equal(neonCoh.settingArchetype, 'cyberpunk_scifi');
  assert.equal(neonCoh.canEnactRoyalDecrees, false);
  assert.ok(neonCoh.labels.overviewTitle.includes('Corporate'));

  const kodama = createInitialSession(getPreset('kodama-shrine'));
  assert.equal(resolveAuthorityTier(kodama), 'none_commoner');
  assert.equal(resolveSettingArchetype(kodama.world), 'folklore_mystery');

  const aetheria = createInitialSession(getPreset('aetheria-isekai'));
  assert.equal(resolveAuthorityTier(aetheria), 'merchant_guild');
  const aetheriaCoh = resolveSessionCoherence(aetheria);
  assert.equal(aetheriaCoh.canEstablishBusiness, true);
  assert.equal(aetheriaCoh.canManageStronghold, true);
  assert.equal(aetheriaCoh.canEnactRoyalDecrees, false);

  const valtheria = createInitialSession(getPreset('valtheria-court'));
  assert.equal(resolveAuthorityTier(valtheria), 'noble_house');
  const valtheriaCoh = resolveSessionCoherence(valtheria);
  assert.equal(valtheriaCoh.canManageNobleHouse, true);
  assert.equal(valtheriaCoh.canPoliticalMarriage, true);
  assert.equal(valtheriaCoh.canEnactRoyalDecrees, false);
  assert.equal(valtheriaCoh.canDevelopKingdomDistricts, false);
});

test('sovereign_ruler unlocks decrees and districts while Storyteller Fantasy allows hybrid sandbox freedom', () => {
  const storyteller = createInitialSession(STORYTELLER_FANTASY_WORLD);
  const stfCoh = resolveSessionCoherence(storyteller);
  assert.equal(stfCoh.settingArchetype, 'hybrid_sandbox');
  assert.equal(stfCoh.canEstablishBusiness, true);
  assert.equal(stfCoh.canPoliticalMarriage, true);
  assert.equal(stfCoh.canEnactRoyalDecrees, false);

  const sovereignSession = createInitialSession({
    ...getPreset('valtheria-court'),
    protagonist: {
      ...getPreset('valtheria-court').protagonist,
      role: 'จักรพรรดิผู้สถาปนาอาณาจักร',
    },
  });
  const sovCoh = resolveSessionCoherence(sovereignSession);
  assert.equal(sovCoh.authorityTier, 'sovereign_ruler');
  assert.equal(sovCoh.canEnactRoyalDecrees, true);
  assert.equal(sovCoh.canDevelopKingdomDistricts, true);
  assert.equal(sovCoh.showMilestoneCard, false);
  assert.equal(getNextRoleMilestone(sovereignSession, sovCoh), null);
});

test('getNextRoleMilestone computes realistic numeric progress and director guardrails', () => {
  const neon = createInitialSession(getPreset('neon-ghost-2099'));
  const milestone = getNextRoleMilestone(neon);
  assert.ok(milestone);
  assert.equal(milestone.currentTier, 'none_commoner');
  assert.equal(milestone.nextTier, 'merchant_guild');
  assert.equal(milestone.requirements.length, 3);
  assert.equal(milestone.readyForPromotion, false);

  const directorBlock = buildCoherenceDirectorBlock(neon);
  assert.ok(directorBlock.includes('cyberpunk_scifi'));
  assert.ok(directorBlock.includes('ห้ามให้ตัวเอกออกพระบรมราชโองการ'));
  assert.ok(directorBlock.includes('tacticalEnemyHint'));
});
