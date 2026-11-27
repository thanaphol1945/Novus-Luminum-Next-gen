import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import { createStoryEventBus, dispatchStoryBusEvents } from './storyEventBus';

describe('storyEventBus', () => {
  it('supports runtime pub/sub listeners and recent event buffer', () => {
    const bus = createStoryEventBus();
    const seen: string[] = [];
    const unsub = bus.subscribe('economy_traded', (evt) => seen.push(evt.summary));
    bus.publish({
      id: 'evt-1',
      type: 'economy_traded',
      sourceSystem: 'economy',
      turn: 1,
      summary: 'ซื้อเสบียง 120 เหรียญ',
      payload: { amount: 120 },
    });
    unsub();
    bus.publish({
      id: 'evt-2',
      type: 'economy_traded',
      sourceSystem: 'economy',
      turn: 2,
      summary: 'ขายอัญมณี 200 เหรียญ',
      payload: { amount: 200 },
    });
    assert.deepEqual(seen, ['ซื้อเสบียง 120 เหรียญ']);
    assert.equal(bus.getRecentEvents().length, 2);
  });

  it('cascades family_bond_added into politics standing, economy tax, consequence flags, and ledger', () => {
    const session = createInitialSession(PRESET_WORLDS[0]);
    const faction = session.politics!.factions[0];
    const castMember = session.cast[0];
    const initialStanding = faction.playerStanding;
    const initialTax = session.economy!.taxRatePercent;

    const { session: cascaded, newLogs } = dispatchStoryBusEvents(session, [
      {
        id: 'evt-fam-1',
        type: 'family_bond_added',
        sourceSystem: 'family',
        turn: session.turn,
        summary: `ผูกสายสัมพันธ์ตระกูลกับ ${castMember.name}`,
        payload: {
          castId: castMember.id,
          characterName: castMember.name,
          delta: 10,
          newAffinity: 65,
          factionId: faction.id,
          relationType: 'partner',
        },
      },
    ]);

    assert.equal(newLogs.length, 1);
    assert.ok(cascaded.politics!.factions[0].playerStanding > initialStanding);
    assert.ok(cascaded.economy!.taxRatePercent <= initialTax);
    assert.ok((cascaded.consequenceFlags?.length || 0) >= 1);
    assert.ok((cascaded.eventBusLogs?.length || 0) >= 1);
  });

  it('cascades politics_acted into faction NPCs trust and commodity prices', () => {
    const base = createInitialSession(PRESET_WORLDS[0]);
    const faction = base.politics!.factions[0];
    const session = {
      ...base,
      cast: base.cast.map((c, idx) =>
        idx === 0 ? { ...c, affiliationFactionId: faction.id } : c,
      ),
    };
    const beforeTrust = session.cast[0].relationshipDimensions?.trust || 50;

    const { session: cascaded } = dispatchStoryBusEvents(session, [
      {
        id: 'evt-pol-1',
        type: 'politics_acted',
        sourceSystem: 'politics',
        turn: session.turn,
        summary: `เจรจาการทูตกับ ${faction.name}`,
        payload: {
          factionId: faction.id,
          factionName: faction.name,
          standingDelta: 10,
        },
      },
    ]);

    const afterTrust = cascaded.cast[0].relationshipDimensions?.trust || 50;
    assert.ok(afterTrust > beforeTrust);
    assert.ok((cascaded.eventBusLogs?.length || 0) >= 1);
  });

  it('cascades combat_resolved, base_upgraded, and case_solved across story systems', () => {
    const base = createInitialSession(PRESET_WORLDS[0]);
    const initialStanding = base.politics!.factions[0].playerStanding;

    const { session: afterEvents, newLogs } = dispatchStoryBusEvents(base, [
      {
        id: 'evt-combat-1',
        type: 'combat_resolved',
        sourceSystem: 'combat',
        turn: base.turn,
        summary: 'ชนะการประลองยุทธ์',
        payload: { victory: true, enemyName: 'อัศวินเงา' },
      },
      {
        id: 'evt-base-1',
        type: 'base_upgraded',
        sourceSystem: 'base',
        turn: base.turn,
        summary: 'อัปเกรดสำนักข่าวกรอง',
        payload: { facilityName: 'สำนักข่าวกรอง', newLevel: 2 },
      },
      {
        id: 'evt-case-1',
        type: 'case_solved',
        sourceSystem: 'investigation',
        turn: base.turn,
        summary: 'คลี่คลายคดีลับ',
        payload: { caseTitle: 'บัญชีเงา', factionId: base.politics!.factions[0].id },
      },
    ]);

    assert.equal(newLogs.length, 3);
    assert.ok(afterEvents.politics!.factions[0].playerStanding > initialStanding);
    assert.ok((afterEvents.worldEventLedger || []).some((e) => e.title.includes('ชนะศึก')));
    assert.ok((afterEvents.consequenceFlags || []).some((f) => f.key === 'base_expanded'));
  });
});
