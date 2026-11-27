import type {
  ConsequenceFlag,
  EventBusLogEntry,
  FactionDiplomaticStatus,
  SessionState,
  StoryDomainEvent,
  StoryDomainEventType,
  WorldEventLedgerEntry,
} from '../../types';
import { getFamilyLineageBonuses } from '../relationships/familyTreeEngine';
import { formatWorldClockThai } from '../worldClock/worldClock';

export type StoryBusListener = (event: StoryDomainEvent) => void;

export interface StoryEventBusInstance {
  subscribe: (
    type: StoryDomainEventType | '*',
    listener: StoryBusListener,
  ) => () => void;
  publish: (event: StoryDomainEvent) => void;
  getRecentEvents: () => StoryDomainEvent[];
}

export function createStoryEventBus(): StoryEventBusInstance {
  const listeners = new Map<StoryDomainEventType | '*', Set<StoryBusListener>>();
  const recent: StoryDomainEvent[] = [];

  return {
    subscribe(type, listener) {
      const set = listeners.get(type) || new Set<StoryBusListener>();
      set.add(listener);
      listeners.set(type, set);
      return () => {
        set.delete(listener);
      };
    },
    publish(event) {
      recent.unshift(event);
      if (recent.length > 50) recent.length = 50;
      listeners.get(event.type)?.forEach((fn) => fn(event));
      listeners.get('*')?.forEach((fn) => fn(event));
    },
    getRecentEvents() {
      return [...recent];
    },
  };
}

function resolveDiplomaticStatusFromStanding(standing: number): FactionDiplomaticStatus {
  if (standing >= 45) return 'Allied';
  if (standing >= 10) return 'Neutral';
  if (standing >= -20) return 'Tense';
  if (standing >= -55) return 'Rival';
  return 'At War';
}

function upsertConsequenceFlag(
  flags: ConsequenceFlag[],
  nextFlag: ConsequenceFlag,
): ConsequenceFlag[] {
  const idx = flags.findIndex((f) => f.key === nextFlag.key);
  if (idx >= 0) {
    const copy = [...flags];
    copy[idx] = nextFlag;
    return copy;
  }
  return [nextFlag, ...flags].slice(0, 40);
}

/**
 * Pure cross-system cascade reducer connecting Relationships, Family Tree,
 * Economy, Politics, Map/Travel, Quests, World Meters, and Consequence Flags
 * consistently across every Story (preset or Storyteller).
 */
export function dispatchStoryBusEvents(
  session: SessionState,
  events: StoryDomainEvent[],
): {
  session: SessionState;
  newLogs: EventBusLogEntry[];
} {
  if (!Array.isArray(events) || events.length === 0) {
    return { session, newLogs: [] };
  }

  let nextCast = session.cast.map((c) => ({
    ...c,
    relationshipDimensions: c.relationshipDimensions
      ? { ...c.relationshipDimensions }
      : undefined,
  }));
  let nextPolitics = session.politics
    ? {
        ...session.politics,
        factions: session.politics.factions.map((f) => ({ ...f })),
        activeEdicts: session.politics.activeEdicts.map((e) => ({ ...e })),
        politicalEvents: [...(session.politics.politicalEvents || [])],
      }
    : undefined;
  let nextEconomy = session.economy
    ? {
        ...session.economy,
        tradeCommodities: session.economy.tradeCommodities.map((c) => ({ ...c })),
        investments: session.economy.investments.map((i) => ({ ...i })),
        ledgerLogs: [...(session.economy.ledgerLogs || [])],
      }
    : undefined;
  let nextQuests = session.rpg.quests.map((q) => ({
    ...q,
    milestones: q.milestones ? q.milestones.map((m) => ({ ...m })) : undefined,
  }));
  let nextWorldMeters = (session.worldMeters || []).map((m) => ({ ...m }));
  let nextFlags = [...(session.consequenceFlags || [])];
  let nextLedger = [...(session.worldEventLedger || [])];
  const nextBusLogs: EventBusLogEntry[] = [...(session.eventBusLogs || [])];
  const emittedLogs: EventBusLogEntry[] = [];

  const worldTimeLabel = session.worldClock
    ? formatWorldClockThai(session.worldClock)
    : `เทิร์น ${session.turn}`;
  const locationLabel = session.location.split('—')[0].trim();

  for (const event of events) {
    const cascades: string[] = [];

    if (event.type === 'relationship_changed' || event.type === 'family_bond_added') {
      const charName = String(event.payload.characterName || '');
      const delta = Number(event.payload.delta || 0);
      const newAffinity = Number(event.payload.newAffinity || 50);
      const factionId = event.payload.factionId
        ? String(event.payload.factionId)
        : nextCast.find((c) => c.name === charName)?.affiliationFactionId;

      if (factionId && nextPolitics) {
        const facIdx = nextPolitics.factions.findIndex((f) => f.id === factionId);
        if (facIdx >= 0) {
          const standingDelta =
            event.type === 'family_bond_added'
              ? 6
              : delta > 0
                ? Math.max(1, Math.round(delta / 2))
                : delta < 0
                  ? Math.min(-1, Math.round(delta / 2))
                  : 0;
          if (standingDelta !== 0) {
            const fac = nextPolitics.factions[facIdx];
            const nextStanding = Math.max(-100, Math.min(100, fac.playerStanding + standingDelta));
            nextPolitics.factions[facIdx] = {
              ...fac,
              playerStanding: nextStanding,
              diplomaticStatus: resolveDiplomaticStatusFromStanding(nextStanding),
            };
            cascades.push(
              `การเมือง: ชื่อเสียงใน ${fac.name} ${standingDelta > 0 ? `+${standingDelta}` : standingDelta}`,
            );
          }
        }
      }

      if (event.type === 'family_bond_added') {
        const bonuses = getFamilyLineageBonuses(session.familyTree);
        if (nextEconomy && bonuses.tradeDiscountPercent > 0) {
          nextEconomy.taxRatePercent = Math.max(2, nextEconomy.taxRatePercent - 1);
          cascades.push(`เศรษฐกิจ: เครือญาติช่วยลดภาระภาษีเหลือ ${nextEconomy.taxRatePercent}%`);
        }
        nextFlags = upsertConsequenceFlag(nextFlags, {
          key: `family_bond_${charName.toLowerCase().replace(/\s+/g, '_')}`,
          label: `สายสัมพันธ์ตระกูล: ${charName}`,
          value: String(event.payload.relationType || 'blood_oath'),
          originTurn: event.turn,
          originEvent: event.summary,
          category: 'personal_npc',
        });
        const ledgerEntry: WorldEventLedgerEntry = {
          id: `wevt-bus-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          title: `สายสัมพันธ์ใหม่ในตระกูล: ${charName}`,
          summary: event.summary,
          category: 'personal_npc',
          severity: 'moderate',
          turn: event.turn,
          worldTime: worldTimeLabel,
          location: locationLabel,
          involvedFactions: factionId ? [factionId] : [],
          involvedCharacters: charName ? [charName] : [],
          consequences: ['เสริมอำนาจต่อรองทางการเมืองและส่วนลดการค้าตระกูล'],
          isRumor: false,
        };
        nextLedger = [ledgerEntry, ...nextLedger].slice(0, 60);
      }

      // Auto-progress NPC request quests when affinity crosses threshold
      if (charName && delta > 0) {
        let progressedTitle = '';
        nextQuests = nextQuests.map((q) => {
          if (
            q.status === 'active' &&
            (q.giverNpcName === charName || q.title.includes(charName)) &&
            (q.progressPercent || 0) < 100
          ) {
            const nextPct = Math.min(100, (q.progressPercent || 0) + 25);
            progressedTitle = q.title;
            return {
              ...q,
              progressPercent: nextPct,
              lastUpdateNote: `ความไว้วางใจของ ${charName} (${newAffinity}%) ช่วยขับเคลื่อนภารกิจ`,
            };
          }
          return q;
        });
        if (progressedTitle) {
          cascades.push(`เควส: "${progressedTitle}" คืบหน้าจากสายสัมพันธ์`);
        }
      }
    }

    if (event.type === 'economy_traded' || event.type === 'economy_invested') {
      const amount = Math.abs(Number(event.payload.amount || 0));
      const factionId = event.payload.factionId ? String(event.payload.factionId) : '';
      if (nextPolitics && nextPolitics.factions.length > 0) {
        const targetFacIdx = factionId
          ? nextPolitics.factions.findIndex((f) => f.id === factionId)
          : 0;
        if (targetFacIdx >= 0 && amount >= 80) {
          const fac = nextPolitics.factions[targetFacIdx];
          const boost = event.type === 'economy_invested' ? 4 : 2;
          const nextStanding = Math.min(100, fac.playerStanding + boost);
          nextPolitics.factions[targetFacIdx] = {
            ...fac,
            playerStanding: nextStanding,
            diplomaticStatus: resolveDiplomaticStatusFromStanding(nextStanding),
          };
          cascades.push(`การเมือง: ${fac.name} ตอบรับอิทธิพลเศรษฐกิจ (+${boost})`);
        }
      }

      if (amount >= 100) {
        nextCast = nextCast.map((member) => {
          const dims = member.relationshipDimensions;
          if (!dims) return member;
          const isRelevant =
            (factionId && member.affiliationFactionId === factionId) ||
            member.occupation?.includes('ค้า') ||
            member.isPrimary;
          if (!isRelevant) return member;
          return {
            ...member,
            relationshipDimensions: {
              ...dims,
              respect: Math.min(100, dims.respect + 2),
              trust: Math.min(100, dims.trust + 1),
            },
          };
        });
        cascades.push('ตัวละคร: NPC สายการค้าและคู่หูให้ความนับถือมากขึ้น');
      }

      nextQuests = nextQuests.map((q) => {
        if (
          q.status === 'active' &&
          (q.title.includes('ค้า') || q.title.includes('ทุน') || q.title.includes('เศรษฐกิจ'))
        ) {
          const nextPct = Math.min(100, (q.progressPercent || 0) + 20);
          cascades.push(`เควส: "${q.title}" คืบหน้า ${nextPct}%`);
          return { ...q, progressPercent: nextPct };
        }
        return q;
      });
    }

    if (event.type === 'politics_acted' || event.type === 'politics_incident') {
      const factionId = String(event.payload.factionId || '');
      const factionName = String(event.payload.factionName || 'กลุ่มอำนาจ');
      const standingDelta = Number(event.payload.standingDelta || 0);
      const trustImpact = standingDelta >= 0 ? 3 : -4;

      let touchedNpc = 0;
      nextCast = nextCast.map((member) => {
        if (member.affiliationFactionId !== factionId || !member.relationshipDimensions) {
          return member;
        }
        touchedNpc += 1;
        const dims = member.relationshipDimensions;
        return {
          ...member,
          affinity: Math.max(0, Math.min(100, member.affinity + Math.round(trustImpact / 2))),
          relationshipDimensions: {
            ...dims,
            trust: Math.max(0, Math.min(100, dims.trust + trustImpact)),
            suspicion: Math.max(0, Math.min(100, dims.suspicion - trustImpact)),
          },
          opinionAboutPlayer:
            standingDelta >= 0
              ? `พอใจกับท่าทีของคุณต่อ ${factionName}`
              : `ระแวงการเคลื่อนไหวของคุณต่อ ${factionName}`,
        };
      });
      if (touchedNpc > 0) {
        cascades.push(`ความสัมพันธ์: สมาชิกใน ${factionName} (${touchedNpc} คน) ปรับความไว้วางใจ`);
      }

      if (nextEconomy && Math.abs(standingDelta) >= 6) {
        const priceShift = standingDelta > 0 ? 0.98 : 1.03;
        nextEconomy.tradeCommodities = nextEconomy.tradeCommodities.map((item) => ({
          ...item,
          currentPrice: Math.max(8, Math.round(item.currentPrice * priceShift)),
          trend: priceShift < 1 ? 'down' : 'up',
        }));
        cascades.push(
          priceShift < 1
            ? 'เศรษฐกิจ: ความสัมพันธ์ทางการเมืองที่ดีช่วยลดต้นทุนสินค้า'
            : 'เศรษฐกิจ: ความตึงเครียดทางการเมืองทำให้ราคาตลาดขยับสูงขึ้น',
        );
      }

      if (nextWorldMeters.length > 0 && standingDelta !== 0) {
        nextWorldMeters = nextWorldMeters.map((m) =>
          m.category === 'politics' || m.category === 'reputation' || m.linkedFactionId === factionId
            ? {
                ...m,
                value: Math.max(m.min, Math.min(m.max, m.value + (standingDelta > 0 ? 2 : -2))),
                lastDelta: standingDelta > 0 ? 2 : -2,
              }
            : m,
        );
      }
    }

    if (event.type === 'map_traveled') {
      const destName = String(event.payload.nodeName || locationLabel);
      const subName = event.payload.subLocationName
        ? String(event.payload.subLocationName)
        : '';
      nextQuests = nextQuests.map((q) => {
        if (
          q.status === 'active' &&
          (q.description?.includes(destName) || q.title.includes(destName))
        ) {
          const nextPct = Math.min(100, (q.progressPercent || 0) + 30);
          cascades.push(`เควส: ถึงพื้นที่เป้าหมาย "${destName}" (${nextPct}%)`);
          return {
            ...q,
            progressPercent: nextPct,
            lastUpdateNote: `เดินทางถึง ${subName || destName}`,
          };
        }
        return q;
      });
      if (subName) {
        cascades.push(`แผนที่ & พื้นที่: เขต ${subName} ปรับตัวคูณราคาและ NPC ประจำจุด`);
      }
    }

    const logEntry: EventBusLogEntry = {
      id: `bus-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      turn: event.turn,
      timestamp: worldTimeLabel,
      sourceSystem: event.sourceSystem,
      eventType: event.type,
      summary: event.summary,
      cascades: cascades.length > 0 ? cascades : ['บันทึกสถานะข้ามระบบแล้ว'],
    };
    emittedLogs.push(logEntry);
    nextBusLogs.unshift(logEntry);
  }

  return {
    session: {
      ...session,
      cast: nextCast,
      politics: nextPolitics,
      economy: nextEconomy,
      rpg: {
        ...session.rpg,
        quests: nextQuests,
      },
      worldMeters: nextWorldMeters,
      consequenceFlags: nextFlags,
      worldEventLedger: nextLedger,
      eventBusLogs: nextBusLogs.slice(0, 60),
    },
    newLogs: emittedLogs,
  };
}
