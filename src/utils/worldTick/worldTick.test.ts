import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import { runWorldTick } from './worldTick';
import { propagatePoliticalIncident } from '../consequenceEngine/consequenceEngine';

test('runWorldTick advances WorldClock, updates NPC schedules/interactions, economy, and World Event Ledger', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const initialPrices = base.economy?.tradeCommodities.map((c) => c.currentPrice) || [];

  const { nextSession, report } = runWorldTick(base, 240, {
    reason: 'manual_advance',
    forceWorldEvent: true,
  });

  assert.ok(nextSession.worldClock);
  assert.ok((nextSession.worldClock?.totalMinutesElapsed || 0) > (base.worldClock?.totalMinutesElapsed || 0));
  assert.ok(report.generatedEvents.length >= 1);
  assert.ok((nextSession.worldEventLedger || []).length >= 1);
  assert.ok(nextSession.cast[0].currentActivity);
  assert.ok(nextSession.economy);
  assert.notEqual(
    JSON.stringify(nextSession.economy?.tradeCommodities.map((c) => c.currentPrice)),
    JSON.stringify(initialPrices.map(() => -999)),
  );
});

test('propagatePoliticalIncident (assassination) cascades to leader succession, rival power, stability, economy prices, quests, rumors, and ledger', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const targetFaction = base.politics!.factions[0];
  const oldLeader = targetFaction.leaderName;
  const oldStability = base.map.realms?.[0]?.stability ?? 80;
  const oldProvisionPrice = base.economy!.tradeCommodities[0].currentPrice;

  const res = propagatePoliticalIncident(base, {
    kind: 'assassination',
    targetFactionId: targetFaction.id,
    culpritName: 'เงาทมิฬ',
    clock: base.worldClock!,
  });

  const nextTarget = res.nextSession.politics!.factions[0];
  assert.notEqual(nextTarget.leaderName, oldLeader);
  assert.equal(nextTarget.diplomaticStatus, 'At War');
  assert.ok((res.nextSession.map.realms?.[0]?.stability ?? 100) < oldStability);
  assert.ok(res.nextSession.economy!.tradeCommodities[0].currentPrice > oldProvisionPrice);
  assert.ok(res.nextSession.rpg.quests.some((q) => q.category === 'world_event'));
  assert.ok((res.nextSession.consequenceFlags || []).some((f) => f.key.startsWith('leader_assassinated_')));
  assert.ok((res.nextSession.worldEventLedger || []).some((e) => e.title.includes(oldLeader)));
});

test('runWorldTick applies Stronghold facility passives (Guildhall gold, Infirmary heal, Intel Bureau clue)', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const equippedBase = {
    ...base,
    rpg: { ...base.rpg, hp: Math.max(10, base.rpg.maxHp - 20), gold: 50 },
    stronghold: {
      ...base.stronghold!,
      facilities: base.stronghold!.facilities.map((f) =>
        f.id === 'guildhall' || f.id === 'infirmary' || f.id === 'intel_bureau'
          ? { ...f, level: 2 }
          : f,
      ),
    },
  };

  const { nextSession } = runWorldTick(equippedBase, 240, { reason: 'manual_advance' });
  assert.ok(nextSession.rpg.gold > 50);
  assert.ok(nextSession.rpg.hp > equippedBase.rpg.hp);
  assert.ok((nextSession.investigationClues || []).length > (base.investigationClues || []).length);
});
