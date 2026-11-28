import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_WORLDS, STORYTELLER_FANTASY_WORLD } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import {
  applySovereignTurnUpdates,
  developKingdomDomain,
  enactSovereignDecree,
  establishBusinessVenture,
  finalizePoliticalMarriage,
  getVentureNetIncome,
  proposePoliticalMarriage,
  upgradeBusinessVenture,
} from './sovereignEngine';

test('Kingdom and business venture setup, passive turn income, and upgrades update treasury and prosperity', () => {
  const world = {
    ...STORYTELLER_FANTASY_WORLD,
    sovereignPreset: 'merchant_founder' as const,
  };
  let session = createInitialSession(world);
  assert.ok(session.kingdom, 'Initial session should initialize kingdom state');
  assert.ok((session.ventures || []).length >= 1, 'Merchant preset starts with a starter venture');

  const initialGold = session.rpg.gold;
  const bizRes = establishBusinessVenture(session, {
    name: 'หอโอสถจันทรา',
    sector: 'alchemy_lab',
    locationName: 'เมืองท่าแวลอเรีย',
  });
  session = bizRes.nextSession;
  assert.ok(session.ventures!.some((v) => v.name === 'หอโอสถจันทรา'));
  assert.ok(session.rpg.gold < initialGold);
  assert.ok(bizRes.events.some((e) => e.type === 'business_established'));

  session = {
    ...session,
    rpg: { ...session.rpg, gold: session.rpg.gold + 320 },
    economy: session.economy ? { ...session.economy, wallet: session.rpg.gold + 320 } : undefined,
  };
  const upgradeRes = upgradeBusinessVenture(session, bizRes.venture.id);
  session = upgradeRes.nextSession;
  assert.equal(upgradeRes.venture.level, 2);
  assert.ok(getVentureNetIncome(upgradeRes.venture) > getVentureNetIncome(bizRes.venture));

  const goldBeforeTurn = session.rpg.gold;
  const treasuryBeforeTurn = session.kingdom!.treasury;
  session = applySovereignTurnUpdates(session, {
    kingdomDeltas: { militaryDelta: 5, prosperityDelta: 3 },
  });
  assert.ok(session.rpg.gold > goldBeforeTurn);
  assert.ok(session.kingdom!.treasury > treasuryBeforeTurn);
});

test('Political marriage proposes, finalizes, and syncs FamilyTree, CastMember, and Politics factions', () => {
  let session = createInitialSession(PRESET_WORLDS[0]);
  const primaryFaction = session.politics?.factions[0];
  const initialStanding = primaryFaction?.playerStanding ?? 0;
  const targetCast = session.cast[0];

  const proposal = proposePoliticalMarriage(session, {
    partnerName: targetCast?.name || 'ไคร่า แวนการ์ด',
    partnerCastId: targetCast?.id,
    partnerGender: targetCast?.gender || 'หญิง',
    houseOrFactionName: primaryFaction?.name || 'ตระกูลแวนการ์ด',
    factionId: primaryFaction?.id,
    allianceTerms: 'รวมกำลังป้องกันชายแดนและแบ่งปันสัมปทานการค้า',
    dowryOrTribute: 400,
  });
  session = proposal.nextSession;
  assert.equal(proposal.contract.status, 'proposed');

  const finalized = finalizePoliticalMarriage(session, proposal.contract.id);
  session = finalized.nextSession;

  assert.equal(finalized.contract.status, 'married');
  assert.ok(session.familyTree?.edges.some((e) => e.relationType === 'spouse'));
  const updatedCast = session.cast.find((c) => c.id === targetCast?.id);
  assert.equal(updatedCast?.familyRelationToPlayer, 'spouse');
  if (primaryFaction) {
    const updatedFaction = session.politics?.factions.find((f) => f.id === primaryFaction.id);
    assert.ok((updatedFaction?.playerStanding || 0) > initialStanding);
    assert.equal(updatedFaction?.diplomaticStatus, 'Allied');
  }
});

test('Kingdom decrees and domain development adjust metrics and rank cleanly', () => {
  let session = createInitialSession({
    ...PRESET_WORLDS[1],
    sovereignPreset: 'noble_house',
  });
  const startingOrder = session.kingdom!.publicOrder;
  const decreeRes = enactSovereignDecree(session, 'civic_granary_relief');
  session = decreeRes.nextSession;
  assert.ok(session.kingdom!.publicOrder > startingOrder);
  assert.equal(session.kingdom!.activeDecrees.length, 1);

  const startingMilitary = session.kingdom!.military;
  const devRes = developKingdomDomain(session, 'royal_barracks');
  session = devRes.nextSession;
  assert.ok(session.kingdom!.military > startingMilitary);
  assert.equal(
    session.kingdom!.districts.find((d) => d.type === 'royal_barracks')?.level,
    1,
  );
});
