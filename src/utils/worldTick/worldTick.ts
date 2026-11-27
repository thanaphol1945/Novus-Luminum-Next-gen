import type {
  SessionState,
  WorldClockState,
  WorldEventLedgerEntry,
} from '../../types';
import {
  advanceWorldClock,
  createInitialWorldClock,
  formatWorldClockThai,
} from '../worldClock/worldClock';
import { simulateNpcStep } from '../npcSimulation/npcEngine';
import {
  generateDynamicWorldEvent,
  recordWorldEvent,
} from '../worldEvents/worldEventsEngine';
import { propagatePoliticalIncident } from '../consequenceEngine/consequenceEngine';
import {
  getCurrentRealmAndSubLocation,
  recalculateEconomyNetWorth,
} from '../simulationEngine';
import { computeStrongholdBonuses } from '../crafting/craftingAndBaseEngine';
import { discoverInvestigationClue } from '../investigation/investigationEngine';
import { evaluateAndQueueNpcDrama } from '../npcSimulation/npcDramaEngine';

export interface WorldTickReport {
  previousClock: WorldClockState;
  nextClock: WorldClockState;
  minutesAdvanced: number;
  phaseChanged: boolean;
  dayChanged: boolean;
  worldTimeLabel: string;
  npcMovements: string[];
  npcInteractions: Array<{
    actorA: string;
    actorB: string;
    location: string;
    summary: string;
    attitudeShift: string;
  }>;
  arrivalsAtPlayerLocation: string[];
  generatedEvents: WorldEventLedgerEntry[];
  economySummary: string;
  politicsSummary: string;
}

export interface RunWorldTickOptions {
  reason?: 'player_turn' | 'travel' | 'manual_advance' | 'rest';
  forceWorldEvent?: boolean;
  triggerPoliticalIncident?: 'assassination' | 'treaty' | 'scandal';
}

/**
 * 10-step deterministic WorldTick pipeline:
 * 1. Time & weather progression
 * 2. NPC daily schedule & movement
 * 3. NPC goal & plan evaluation
 * 4. Autonomous NPC-to-NPC interactions & rumor sharing
 * 5. Faction relations & realm stability updates
 * 6. Political incident resolution (if triggered or high instability)
 * 7. Economy supply, demand, inflation & dynamic commodity price shifts
 * 8. Quest/deadline progression
 * 9. Dynamic world event / rumor generation
 * 10. Consequence propagation & persistent World Event Ledger recording
 */
export function runWorldTick(
  session: SessionState,
  minutesDelta: number,
  options: RunWorldTickOptions = {},
): { nextSession: SessionState; report: WorldTickReport } {
  const previousClock = session.worldClock || createInitialWorldClock(session.world);
  // Step 1: Time & Weather Progression
  const { nextClock, phaseChanged, dayChanged } = advanceWorldClock(previousClock, minutesDelta);
  const worldTimeLabel = formatWorldClockThai(nextClock);

  const mapNodes = session.map?.nodes || [];
  const playerNodeId = session.map?.currentNodeId || mapNodes[0]?.id || 'node-start';
  const factions = session.politics?.factions ? [...session.politics.factions] : [];
  let workingLedger = Array.isArray(session.worldEventLedger)
    ? [...session.worldEventLedger]
    : [];
  const generatedEvents: WorldEventLedgerEntry[] = [];

  // Pre-seed latest rumor for NPC social circulation
  const latestRumor = workingLedger.find((e) => e.isRumor)?.title || workingLedger[0]?.title;

  // Steps 2, 3, 4: NPC schedule movement, goal updates, and autonomous NPC-to-NPC interactions
  const npcStep = simulateNpcStep(session.cast, {
    nextClock,
    worldTimeLabel,
    turn: session.turn,
    mapNodes,
    playerNodeId,
    factions,
    latestRumor,
  });

  const npcMovements = npcStep.nextCast.map((npc) => {
    const nodeName =
      mapNodes.find((n) => n.id === npc.currentLocationNodeId)?.name || 'พื้นที่ใกล้เคียง';
    return `${npc.name}: ${npc.currentActivity || 'ทำกิจวัตร'} (${nodeName})`;
  });

  // Step 5: Faction relations & realm stability drift
  let realms = session.map?.realms ? [...session.map.realms] : [];
  let politicsSummary = 'การเมืองทรงตัว';
  if (phaseChanged && realms.length > 0) {
    realms = realms.map((r, idx) => {
      const drift = nextClock.weather === 'storm' ? -2 : (session.turn + idx) % 3 === 0 ? 1 : 0;
      return {
        ...r,
        stability: Math.max(15, Math.min(100, r.stability + drift)),
      };
    });
  }

  let workingSession: SessionState = {
    ...session,
    worldClock: nextClock,
    cast: npcStep.nextCast,
    map: {
      ...session.map,
      realms,
    },
    worldEventLedger: workingLedger,
  };

  // Step 6: Political Incident resolution (explicit or severe instability)
  const lowestStability = realms.reduce((min, r) => Math.min(min, r.stability), 100);
  if (
    options.triggerPoliticalIncident ||
    (phaseChanged && lowestStability < 32 && session.turn % 4 === 0)
  ) {
    const incidentRes = propagatePoliticalIncident(workingSession, {
      kind: options.triggerPoliticalIncident || 'scandal',
      clock: nextClock,
    });
    workingSession = incidentRes.nextSession;
    workingLedger = workingSession.worldEventLedger || [];
    generatedEvents.push(incidentRes.ledgerEntry);
    politicsSummary = incidentRes.ledgerEntry.title;
  } else if (npcStep.npcInteractions.length > 0) {
    politicsSummary = npcStep.npcInteractions[0].summary;
  }

  // Step 7: Economy supply/demand/price tick (when time advances >= 30m or phase changes)
  let economySummary = 'ราคาตลาดคงที่';
  if (workingSession.economy && (minutesDelta >= 30 || phaseChanged)) {
    const prevEconomy = workingSession.economy;
    const stormPressure = nextClock.weather === 'storm' ? 1.04 : nextClock.weather === 'rain' ? 1.02 : 1.0;
    const taxPressure = 1 + Math.max(0, prevEconomy.taxRatePercent - 6) * 0.004;

    const updatedCommodities = prevEconomy.tradeCommodities.map((c, idx) => {
      const wave = ((nextClock.hour + idx * 3 + session.turn) % 5) - 2; // -2 .. +2
      const supply = Math.max(8, Math.min(100, c.supply + (nextClock.weather === 'storm' ? -3 : wave)));
      const demand = Math.max(8, Math.min(100, c.demand + (phaseChanged ? 2 - wave : 0)));
      const ratio = demand / Math.max(10, supply);
      const rawNextPrice = Math.round(c.basePrice * (0.72 + ratio * 0.36) * stormPressure * taxPressure);
      const clampedPrice = Math.max(Math.max(4, Math.round(c.basePrice * 0.55)), Math.min(Math.round(c.basePrice * 2.4), rawNextPrice));
      const trend: 'up' | 'down' | 'stable' =
        clampedPrice > c.currentPrice ? 'up' : clampedPrice < c.currentPrice ? 'down' : 'stable';
      return {
        ...c,
        supply,
        demand,
        currentPrice: clampedPrice,
        trend,
      };
    });

    const { currentNode, currentRealm, currentSubLocation } =
      getCurrentRealmAndSubLocation(workingSession);
    const recalculated = recalculateEconomyNetWorth(
      {
        ...prevEconomy,
        wallet: workingSession.rpg.gold,
        tradeCommodities: updatedCommodities,
      },
      workingSession.politics,
      currentNode,
      currentSubLocation,
      currentRealm,
    );
    const movers = recalculated.tradeCommodities.filter((c) => c.trend !== 'stable').slice(0, 2);
    economySummary =
      movers.length > 0
        ? movers.map((m) => `${m.name} ${m.trend === 'up' ? '▲' : '▼'} ${m.currentPrice}`).join(' · ')
        : 'ตลาดสมดุล';

    workingSession = {
      ...workingSession,
      economy: recalculated,
    };
  }

  // Step 8: Quest / deadline progression note when days change
  if (dayChanged && workingSession.rpg.quests.length > 0) {
    workingSession = {
      ...workingSession,
      rpg: {
        ...workingSession.rpg,
        quests: workingSession.rpg.quests.map((q) =>
          q.status === 'active'
            ? {
                ...q,
                lastUpdateNote: q.lastUpdateNote || `เข้าสู่วันที่ ${nextClock.day} — ยังดำเนินการอยู่`,
              }
            : q,
        ),
      },
    };
  }

  // Step 9 & 10: Dynamic world event & World Event Ledger recording
  const shouldEmitEvent =
    options.forceWorldEvent ||
    (phaseChanged && (minutesDelta >= 60 || workingSession.turn % 2 === 0)) ||
    options.reason === 'manual_advance';

  if (shouldEmitEvent && generatedEvents.length === 0) {
    const evt = generateDynamicWorldEvent(
      workingSession,
      nextClock,
      lowestStability < 45 ? 'instability' : 'time_tick',
    );
    workingLedger = recordWorldEvent(workingLedger, evt);
    generatedEvents.push(evt);
  }

  // Also record significant NPC interactions into the World Event Ledger when manual_advance or phaseChanged
  if (phaseChanged && npcStep.npcInteractions.length > 0) {
    const inter = npcStep.npcInteractions[0];
    const socialEvt: WorldEventLedgerEntry = {
      id: `wevt-npc-${workingSession.turn}-${nextClock.totalMinutesElapsed}`,
      title: `ความเคลื่อนไหวของ ${inter.actorA} และ ${inter.actorB}`,
      summary: inter.summary,
      category: 'personal_npc',
      severity: 'minor',
      turn: workingSession.turn,
      worldTime: worldTimeLabel,
      location: inter.location,
      involvedFactions: [],
      involvedCharacters: [inter.actorA, inter.actorB],
      consequences: [inter.attitudeShift],
      isRumor: false,
    };
    workingLedger = recordWorldEvent(workingLedger, socialEvt);
  }

  workingSession = {
    ...workingSession,
    worldEventLedger: workingLedger,
  };

  // Step 11: Stronghold Passives (Guildhall dividends, Infirmary recovery, Intel Bureau clue trickle) & NPC Drama evaluation
  const basePassives = computeStrongholdBonuses(workingSession.stronghold);
  if (
    workingSession.stronghold &&
    (basePassives.passiveGoldPerTick > 0 ||
      basePassives.passiveHealHp > 0 ||
      basePassives.intelDiscoveryPower > 0) &&
    (minutesDelta >= 20 || phaseChanged)
  ) {
    const nextGoldWithDiv = workingSession.rpg.gold + basePassives.passiveGoldPerTick;
    workingSession = {
      ...workingSession,
      rpg: {
        ...workingSession.rpg,
        gold: nextGoldWithDiv,
        hp: Math.min(workingSession.rpg.maxHp, workingSession.rpg.hp + basePassives.passiveHealHp),
        mp: Math.min(workingSession.rpg.maxMp, workingSession.rpg.mp + basePassives.passiveHealMp),
      },
      economy: workingSession.economy
        ? {
            ...workingSession.economy,
            wallet: nextGoldWithDiv,
          }
        : workingSession.economy,
    };
    if (basePassives.intelDiscoveryPower > 0 && phaseChanged) {
      const intelClueRes = discoverInvestigationClue(workingSession, {
        title: `รายงานสายข่าวจากฐานที่มั่น (เทิร์น ${workingSession.turn})`,
        detail: `สำนักข่าวกรองตรวจพบความเคลื่อนไหวเชื่อมโยงกับ ${factions[0]?.name || 'เครือข่ายลับ'} ณ ${
          mapNodes.find((n) => n.id === playerNodeId)?.name || 'พื้นที่ใกล้เคียง'
        }`,
        sourceSystem: 'intel_bureau',
        sourceLabel: 'สำนักข่าวกรองฐานที่มั่น',
        reliability: basePassives.intelDiscoveryPower >= 3 ? 'verified' : 'corroborated',
      });
      if (intelClueRes.added) {
        workingSession = intelClueRes.session;
      }
    }
  }

  workingSession = evaluateAndQueueNpcDrama(workingSession);

  return {
    nextSession: workingSession,
    report: {
      previousClock,
      nextClock,
      minutesAdvanced: minutesDelta,
      phaseChanged,
      dayChanged,
      worldTimeLabel,
      npcMovements,
      npcInteractions: npcStep.npcInteractions,
      arrivalsAtPlayerLocation: npcStep.arrivalsAtPlayerLocation,
      generatedEvents,
      economySummary,
      politicsSummary,
    },
  };
}
