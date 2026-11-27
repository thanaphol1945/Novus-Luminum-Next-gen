import type {
  CastMember,
  ConsequenceFlag,
  PoliticalEdict,
  PoliticalFaction,
  RpgQuest,
  SessionState,
  StoryBranchRecord,
  WorldClockState,
  WorldEventCategory,
  WorldEventLedgerEntry,
} from '../../types';
import { formatWorldClockThai } from '../worldClock/worldClock';
import { recordWorldEvent } from '../worldEvents/worldEventsEngine';
import { recordCharacterMemory, propagateRumorToNpc } from '../characterMemory/memoryEngine';
import { applyRelationshipDimensionDeltas } from '../npcSimulation/npcEngine';

export function setConsequenceFlag(
  flags: ConsequenceFlag[] | undefined,
  nextFlag: ConsequenceFlag,
): ConsequenceFlag[] {
  const list = Array.isArray(flags) ? [...flags] : [];
  const idx = list.findIndex((f) => f.key === nextFlag.key);
  if (idx >= 0) {
    list[idx] = nextFlag;
    return list;
  }
  return [...list, nextFlag].slice(-40);
}

export function recordStoryBranch(
  branches: StoryBranchRecord[] | undefined,
  record: Omit<StoryBranchRecord, 'id'>,
): StoryBranchRecord[] {
  const list = Array.isArray(branches) ? [...branches] : [];
  return [
    ...list,
    {
      ...record,
      id: `branch-${record.turn}-${list.length + 1}`,
    },
  ].slice(-30);
}

export type PoliticalIncidentKind = 'assassination' | 'coup' | 'scandal' | 'treaty' | 'embargo';

export interface PoliticalIncidentResult {
  nextSession: SessionState;
  ledgerEntry: WorldEventLedgerEntry;
  summary: string;
}

export function propagatePoliticalIncident(
  session: SessionState,
  options: {
    kind: PoliticalIncidentKind;
    targetFactionId?: string;
    culpritName?: string;
    clock: WorldClockState;
  },
): PoliticalIncidentResult {
  const { kind, targetFactionId, culpritName, clock } = options;
  const worldTime = formatWorldClockThai(clock);
  const politics = session.politics;
  const factions: PoliticalFaction[] = politics?.factions ? [...politics.factions] : [];
  const targetIdx =
    targetFactionId
      ? Math.max(0, factions.findIndex((f) => f.id === targetFactionId))
      : 0;
  const targetFaction = factions[targetIdx];
  const rivalIdx = factions.length > 1 ? (targetIdx + 1) % factions.length : -1;
  const rivalFaction = rivalIdx >= 0 ? factions[rivalIdx] : undefined;
  const realms = session.map?.realms ? [...session.map.realms] : [];
  const locationShort = session.location.split('—')[0].trim() || 'นครหลวง';

  let title = '';
  let summary = '';
  const consequences: string[] = [];
  let category: WorldEventCategory = 'political';
  let severity: WorldEventLedgerEntry['severity'] = 'major';
  let nextEdicts: PoliticalEdict[] = politics?.activeEdicts ? [...politics.activeEdicts] : [];
  let nextQuests: RpgQuest[] = [...(session.rpg.quests || [])];
  let nextCast: CastMember[] = [...session.cast];
  let nextFlags = [...(session.consequenceFlags || [])];
  let nextEconomy = session.economy
    ? {
        ...session.economy,
        tradeCommodities: session.economy.tradeCommodities.map((c) => ({ ...c })),
      }
    : undefined;

  if (targetFaction && kind === 'assassination') {
    const formerLeader = targetFaction.leaderName;
    const successorName = `ผู้สำเร็จราชการแทน (${targetFaction.name})`;
    title = `เหตุลอบสังหารผู้นำ "${formerLeader}" แห่ง ${targetFaction.name}`;
    summary = `${formerLeader} ถูกลอบสังหารอย่างอุกอาจ${culpritName ? ` (ต้องสงสัยว่าเกี่ยวข้องกับ ${culpritName})` : ''} ทำให้ ${successorName} ขึ้นรักษาการท่ามกลางความโกลาหล`;
    severity = 'critical';
    consequences.push(
      `เปลี่ยนตัวผู้นำ ${targetFaction.name}: ${formerLeader} → ${successorName}`,
      `เสถียรภาพอาณาจักรลดลงและตลาดสินค้าผันผวนหนัก`,
      rivalFaction ? `${rivalFaction.name} ฉวยโอกาสชิงส่วนแบ่งอำนาจ (+8%)` : 'ขั้วอำนาจเกิดสุญญากาศ',
      `ข่าวลือและการสอบสวนแพร่กระจายทั่ว ${locationShort}`,
    );

    factions[targetIdx] = {
      ...targetFaction,
      leaderName: successorName,
      powerShare: Math.max(10, targetFaction.powerShare - 10),
      diplomaticStatus: 'At War',
    };
    if (rivalFaction && rivalIdx >= 0) {
      factions[rivalIdx] = {
        ...rivalFaction,
        powerShare: Math.min(80, rivalFaction.powerShare + 10),
        diplomaticStatus: 'Rival',
      };
    }

    // Realm stability drops
    for (let i = 0; i < realms.length; i++) {
      if (realms[i].controllingFactionId === targetFaction.id || i === 0) {
        realms[i] = {
          ...realms[i],
          stability: Math.max(15, realms[i].stability - 18),
        };
      }
    }

    // Economy shock: emergency war tax & price spike
    if (nextEconomy) {
      nextEconomy.taxRatePercent = Math.min(35, nextEconomy.taxRatePercent + 3);
      nextEconomy.inflationIndex = Number((nextEconomy.inflationIndex + 0.08).toFixed(2));
      nextEconomy.tradeCommodities = nextEconomy.tradeCommodities.map((c) => {
        const mult = c.category === 'provision' || c.category === 'arcane' ? 1.25 : 1.12;
        const nextPrice = Math.max(4, Math.round(c.currentPrice * mult));
        return {
          ...c,
          currentPrice: nextPrice,
          supply: Math.max(5, c.supply - 15),
          demand: Math.min(100, c.demand + 18),
          trend: 'up',
        };
      });
    }

    // Emergency curfew edict
    nextEdicts = [
      {
        id: `edict-assassination-${session.turn}-${Date.now()}`,
        title: `ประกาศกฎอัยการศึกหลังเหตุลอบสังหาร ${formerLeader}`,
        issuerFactionId: targetFaction.id,
        effectSummary: 'เพิ่มภาษีฉุกเฉิน +3% และตรวจค้นเข้มงวดทุกเขต',
        taxDelta: 3,
        priceImpactPercent: 12,
        restrictedSubTypes: ['slum'],
        active: true,
        enactedAtTurn: session.turn,
      },
      ...nextEdicts,
    ];

    // Reactive quest
    const questTitle = `เงาเบื้องหลังการลอบสังหาร ${formerLeader}`;
    if (!nextQuests.some((q) => q.title === questTitle)) {
      nextQuests = [
        {
          id: `q-incident-${session.turn}`,
          title: questTitle,
          status: 'active',
          category: 'world_event',
          description: `บ้านเมืองกำลังสั่นคลอนหลังการจากไปของ ${formerLeader} คุณสามารถเลือกสืบหาคนบงการ ปกป้องหรือตักตวงโอกาสจากวิกฤตนี้`,
          milestones: [
            { id: 'ms-1', label: 'รวบรวมข่าวลือและพยานในพื้นที่', done: false },
            { id: 'ms-2', label: 'ตัดสินใจเลือกข้างหรือเปิดโปงความจริง', done: false },
          ],
          progressPercent: 10,
          rewardSummary: '+60 XP · ชื่อเสียงทางการเมือง',
          originTurn: session.turn,
          lastUpdateNote: 'เกิดเหตุวิกฤตระดับโลก',
        },
        ...nextQuests,
      ];
    }

    nextFlags = setConsequenceFlag(nextFlags, {
      key: `leader_assassinated_${targetFaction.id}`,
      label: `ผู้นำ ${targetFaction.name} ถูกลอบสังหาร (${formerLeader})`,
      value: true,
      originTurn: session.turn,
      originEvent: title,
      category: 'political',
    });
  } else if (targetFaction && kind === 'treaty') {
    category = 'diplomatic';
    severity = 'moderate';
    title = `สนธิสัญญาสันติภาพการค้าแห่ง ${targetFaction.name}`;
    summary = `${targetFaction.name} ลงนามลดความตึงเครียดกับ ${rivalFaction?.name || 'เมืองพันธมิตร'} ช่วยฟื้นฟูเส้นทางขนส่งและลดภาษีการค้า`;
    consequences.push('ความสัมพันธ์ทางการทูตดีขึ้นเป็น Allied', 'ราคาสินค้าฟุ่มเฟือยและเสบียงผ่อนคลายลง');
    factions[targetIdx] = { ...targetFaction, diplomaticStatus: 'Allied' };
    if (rivalFaction && rivalIdx >= 0) {
      factions[rivalIdx] = { ...rivalFaction, diplomaticStatus: 'Allied' };
    }
    if (nextEconomy) {
      nextEconomy.taxRatePercent = Math.max(2, nextEconomy.taxRatePercent - 2);
      nextEconomy.tradeCommodities = nextEconomy.tradeCommodities.map((c) => ({
        ...c,
        currentPrice: Math.max(4, Math.round(c.currentPrice * 0.92)),
        supply: Math.min(100, c.supply + 12),
        trend: 'down',
      }));
    }
    nextFlags = setConsequenceFlag(nextFlags, {
      key: `peace_treaty_${targetFaction.id}`,
      label: `สนธิสัญญาสันติภาพกับ ${targetFaction.name}`,
      value: true,
      originTurn: session.turn,
      originEvent: title,
      category: 'diplomatic',
    });
  } else {
    title = `เหตุการณ์พลิกผันทางการเมืองใน ${targetFaction?.name || locationShort}`;
    summary = `เกิดกระแสข่าวฉาวและการปรับโครงสร้างอำนาจภายใน ${targetFaction?.name || 'สภาปกครอง'}`;
    severity = 'moderate';
    consequences.push('อำนาจต่อรองในสภาเปลี่ยนทิศ', 'ชาวเมืองเริ่มตั้งข้อสงสัยต่อผู้ปกครอง');
    if (targetFaction) {
      factions[targetIdx] = {
        ...targetFaction,
        powerShare: Math.max(12, targetFaction.powerShare - 5),
        diplomaticStatus: 'Tense',
      };
    }
    nextFlags = setConsequenceFlag(nextFlags, {
      key: `political_shift_${session.turn}`,
      label: title,
      value: kind,
      originTurn: session.turn,
      originEvent: title,
      category: 'political',
    });
  }

  // Propagate rumors & memory updates to NPCs cleanly
  nextCast = nextCast.map((npc) => {
    let updated = propagateRumorToNpc(npc, {
      rumorText: summary,
      sourceName: 'ข่าวด่วนทั่วเมือง',
      locationLabel: locationShort,
      worldTime,
      turn: session.turn,
    });
    if (npc.affiliationFactionId === targetFaction?.id && kind === 'assassination') {
      updated = applyRelationshipDimensionDeltas(
        updated,
        { suspicion: 8, fear: 6 },
        `${npc.name} กำลังตื่นตัวและระแวงหลังเหตุลอบสังหารผู้นำฝ่ายตน`,
      );
      updated = recordCharacterMemory(updated, {
        summary: `สูญเสียผู้นำฝ่าย (${title})`,
        involvedCharacters: [targetFaction.leaderName],
        location: locationShort,
        worldTime,
        turn: session.turn,
        importance: 9,
        emotionalImpact: -7,
        category: 'emotional',
        permanent: true,
        witnessed: false,
        factStatus: 'rumor',
      });
    }
    return updated;
  });

  const ledgerEntry: WorldEventLedgerEntry = {
    id: `wevt-pol-${session.turn}-${Date.now()}`,
    title,
    summary,
    category,
    severity,
    turn: session.turn,
    worldTime,
    location: locationShort,
    involvedFactions: [targetFaction?.name, rivalFaction?.name].filter(Boolean) as string[],
    involvedCharacters: [],
    consequences,
    isRumor: false,
  };

  const nextLedger = recordWorldEvent(session.worldEventLedger, ledgerEntry);

  const nextSession: SessionState = {
    ...session,
    map: {
      ...session.map,
      realms,
    },
    economy: nextEconomy,
    politics: politics
      ? {
          ...politics,
          factions,
          activeEdicts: nextEdicts,
          politicalEvents: [title, ...(politics.politicalEvents || [])].slice(0, 14),
        }
      : politics,
    rpg: {
      ...session.rpg,
      quests: nextQuests,
    },
    cast: nextCast,
    worldEventLedger: nextLedger,
    consequenceFlags: nextFlags,
    storyBranches: recordStoryBranch(session.storyBranches, {
      turn: session.turn,
      choiceSummary: title,
      consequences,
      category: 'political_incident',
    }),
  };

  return { nextSession, ledgerEntry, summary };
}
