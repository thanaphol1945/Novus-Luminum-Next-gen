import type {
  CastMember,
  MapNode,
  NpcScheduleSlot,
  NpcStance,
  NpcToNpcRelation,
  PoliticalFaction,
  RelationshipDimensions,
  WorldClockState,
  WorldTimeOfDay,
} from '../../types';
import { recordCharacterMemory, propagateRumorToNpc } from '../characterMemory/memoryEngine';

export function clamp100(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function createDefaultRelationshipDimensions(
  affinity = 35,
  stance?: NpcStance,
): RelationshipDimensions {
  const base = clamp100(affinity);
  return {
    trust: clamp100(stance === 'พันธมิตร' ? Math.max(base, 55) : stance === 'น่าสงสัย' ? Math.max(10, base - 18) : base),
    respect: clamp100(base + 4),
    fear: clamp100(stance === 'คู่แข่ง' ? 28 : 10),
    friendship: clamp100(stance === 'พันธมิตร' ? base + 12 : base),
    romanticInterest: clamp100(stance === 'คนรัก' ? Math.max(68, base) : Math.max(0, base - 35)),
    loyalty: clamp100(stance === 'พันธมิตร' ? Math.max(50, base) : Math.max(12, base - 10)),
    suspicion: clamp100(stance === 'น่าสงสัย' ? 52 : stance === 'คู่แข่ง' ? 35 : Math.max(5, 45 - Math.floor(base * 0.4))),
    rivalry: clamp100(stance === 'คู่แข่ง' ? 62 : 12),
  };
}

export function computeAffinityFromDimensions(dims: RelationshipDimensions): number {
  const positive =
    dims.trust * 0.32 +
    dims.friendship * 0.28 +
    dims.respect * 0.2 +
    dims.loyalty * 0.15 +
    dims.romanticInterest * 0.15;
  const friction = dims.suspicion * 0.12 + dims.rivalry * 0.08 + dims.fear * 0.05;
  return clamp100(positive - friction + 14);
}

export function summarizeOpinionAboutPlayer(
  member: CastMember,
  dims: RelationshipDimensions,
): string {
  if (dims.romanticInterest >= 68 && dims.trust >= 55) {
    return `${member.name} มีความผูกพันลึกซึ้งและหวั่นไหวต่อคุณอย่างชัดเจน`;
  }
  if (dims.loyalty >= 70 && dims.trust >= 65) {
    return `${member.name} เชื่อใจและพร้อมยืนเคียงข้างคุณในสถานการณ์วิกฤต`;
  }
  if (dims.suspicion >= 60) {
    return `${member.name} ยังจับตาดูแรงจูงใจของคุณด้วยความระแวดระวัง`;
  }
  if (dims.rivalry >= 55) {
    return `${member.name} มองคุณเป็นคู่แข่งที่ต้องวัดฝีมือให้รู้ผล`;
  }
  if (dims.respect >= 60) {
    return `${member.name} ยอมรับในความสามารถและการตัดสินใจของคุณ`;
  }
  return `${member.name} กำลังประเมินตัวตนและบทบาทของคุณในโลกนี้`;
}

export function applyRelationshipDimensionDeltas(
  member: CastMember,
  deltas: Partial<RelationshipDimensions>,
  note?: string,
): CastMember {
  const current =
    member.relationshipDimensions ||
    createDefaultRelationshipDimensions(member.affinity, member.stance);

  const nextDims: RelationshipDimensions = {
    trust: clamp100(current.trust + (deltas.trust || 0)),
    respect: clamp100(current.respect + (deltas.respect || 0)),
    fear: clamp100(current.fear + (deltas.fear || 0)),
    friendship: clamp100(current.friendship + (deltas.friendship || 0)),
    romanticInterest: clamp100(current.romanticInterest + (deltas.romanticInterest || 0)),
    loyalty: clamp100(current.loyalty + (deltas.loyalty || 0)),
    suspicion: clamp100(current.suspicion + (deltas.suspicion || 0)),
    rivalry: clamp100(current.rivalry + (deltas.rivalry || 0)),
  };

  const nextAffinity = computeAffinityFromDimensions(nextDims);
  const nextTier =
    nextAffinity >= 80
      ? nextDims.romanticInterest >= 60
        ? 'คู่ใจ & หวั่นไหว'
        : 'คู่หูร่วมเป็นร่วมตาย'
      : nextAffinity >= 60
        ? 'สนิทสนม'
        : nextAffinity >= 40
          ? 'เริ่มไว้ใจ'
          : nextAffinity >= 20
            ? 'ระแวดระวัง'
            : 'คนแปลกหน้า';

  return {
    ...member,
    relationshipDimensions: nextDims,
    affinity: nextAffinity,
    relationshipTier: nextTier,
    opinionAboutPlayer: note || summarizeOpinionAboutPlayer(member, nextDims),
  };
}

export function buildDefaultDailySchedule(
  member: CastMember,
  nodes: MapNode[],
  homeNodeId?: string,
): NpcScheduleSlot[] {
  const primaryNode = nodes.find((n) => n.id === homeNodeId) || nodes[0];
  const altNode = nodes.find((n) => n.id !== primaryNode?.id && n.type !== 'danger') || primaryNode;
  const thirdNode = nodes[nodes.length - 1] || primaryNode;
  const roleLower = (member.role || '').toLowerCase();

  const isMerchant = /(ค้า|พ่อค้า|ช่าง|นายหน้า|merchant|shop)/.test(roleLower);
  const isGuardOrKnight = /(อัศวิน|ทหาร|ฮันเตอร์|องครักษ์|knight|guard|hunter)/.test(roleLower);
  const isScholarOrMage = /(เวท|นักสืบ|บัณฑิต|นักบวช|mage|scholar|detective)/.test(roleLower);

  return [
    {
      timeOfDay: 'dawn',
      locationNodeId: primaryNode?.id,
      locationLabel: primaryNode?.name || 'ที่พำนัก',
      activity: isGuardOrKnight
        ? 'ตรวจเวรยามและเตรียมยุทโธปกรณ์ยามเช้าตรู่'
        : isScholarOrMage
          ? 'ทบทวนบันทึกและรวบรวมข้อมูลก่อนฟ้าสาง'
          : 'เตรียมตัวและจัดระเบียบสัมภาระประจำวัน',
      summary: 'ช่วงเริ่มต้นวันใหม่',
    },
    {
      timeOfDay: 'morning',
      locationNodeId: altNode?.id || primaryNode?.id,
      locationLabel: altNode?.name || primaryNode?.name || 'ย่านชุมชน',
      activity: isMerchant
        ? 'เปิดแผงเจรจาราคาและประเมินสินค้าในตลาด'
        : isGuardOrKnight
          ? 'ลาดตระเวนและแลกเปลี่ยนข่าวกรองกับแนวร่วม'
          : 'ปฏิบัติภารกิจหลักและพบปะผู้คนในพื้นที่',
      summary: 'ช่วงเคลื่อนไหวหลักยามเช้า',
    },
    {
      timeOfDay: 'afternoon',
      locationNodeId: thirdNode?.id || primaryNode?.id,
      locationLabel: thirdNode?.name || primaryNode?.name || 'จุดยุทธศาสตร์',
      activity: isScholarOrMage
        ? 'สืบค้นเบาะแสและวิเคราะห์ร่องรอยในพื้นที่'
        : 'ติดตามข่าวสาร ฝึกฝน หรือเจรจาธุระสำคัญ',
      summary: 'ช่วงทำภารกิจยามบ่าย',
    },
    {
      timeOfDay: 'evening',
      locationNodeId: primaryNode?.id,
      locationLabel: primaryNode?.name || 'ย่านที่พัก',
      activity: 'รวบรวมข้อมูลตลอดวันและพูดคุยแลกเปลี่ยนข่าวลือ',
      summary: 'ช่วงพลบค่ำและสรุปผล',
    },
    {
      timeOfDay: 'night',
      locationNodeId: homeNodeId || primaryNode?.id,
      locationLabel: primaryNode?.name || 'เขตที่พัก',
      activity: member.isPrimary
        ? 'เฝ้าระวังสถานการณ์และวางแผนก้าวต่อไป'
        : 'พักผ่อนหรือปฏิบัติภารกิจลับยามค่ำคืน',
      summary: 'ช่วงยามวิกาล',
    },
  ];
}

export function enrichCastMember(
  member: CastMember,
  context: {
    mapNodes?: MapNode[];
    factions?: PoliticalFaction[];
    currentNodeId?: string;
    timeOfDay?: WorldTimeOfDay;
    worldTimeLabel?: string;
  } = {},
): CastMember {
  const nodes = context.mapNodes || [];
  const homeNodeId =
    member.residenceNodeId ||
    member.currentLocationNodeId ||
    context.currentNodeId ||
    nodes[0]?.id;
  const schedule =
    Array.isArray(member.dailySchedule) && member.dailySchedule.length >= 3
      ? member.dailySchedule
      : buildDefaultDailySchedule(member, nodes, homeNodeId);

  const activeTime: WorldTimeOfDay = context.timeOfDay || 'morning';
  const currentSlot = schedule.find((s) => s.timeOfDay === activeTime) || schedule[0];
  const dims =
    member.relationshipDimensions ||
    createDefaultRelationshipDimensions(member.affinity, member.stance);

  const factionId =
    member.affiliationFactionId ||
    (context.factions && context.factions.length > 0
      ? context.factions[
          Math.abs(member.name.charCodeAt(0) || 0) % context.factions.length
        ].id
      : undefined);

  const baseMemories =
    Array.isArray(member.characterMemories) && member.characterMemories.length > 0
      ? member.characterMemories
      : (member.trustNotes || []).map((note, idx) => ({
          id: `cmem-init-${member.id}-${idx}`,
          summary: note,
          involvedCharacters: [],
          location: currentSlot?.locationLabel || 'จุดเริ่มต้น',
          worldTime: context.worldTimeLabel || 'วันที่ 1 · เช้า',
          turn: 1,
          importance: 5,
          emotionalImpact: 1,
          category: 'long_term' as const,
          permanent: idx === 0,
          witnessed: true,
          factStatus: 'established_fact' as const,
        }));

  return {
    ...member,
    importance: member.importance || (member.isPrimary ? 'major' : 'minor'),
    occupation: member.occupation || member.role,
    residenceNodeId: homeNodeId,
    currentLocationNodeId:
      member.currentLocationNodeId || currentSlot?.locationNodeId || homeNodeId,
    affiliationFactionId: factionId,
    goals: member.goals || {
      shortTerm: member.isPrimary
        ? `ติดตามเบาะแสและประเมินสถานการณ์ร่วมกับกลุ่ม`
        : `รักษาบทบาทและผลประโยชน์ในสายงาน "${member.role}"`,
      longTerm: member.secret
        ? `คลี่คลายปมลับ: ${member.secret}`
        : `สร้างความมั่นคงและอิทธิพลในฐานะ "${member.role}"`,
    },
    motivations:
      member.motivations && member.motivations.length > 0
        ? member.motivations
        : ['รักษาพันธสัญญา', 'เอาตัวรอดในโลกที่ผันผวน'],
    fears:
      member.fears && member.fears.length > 0
        ? member.fears
        : ['การถูกหักหลัง', 'การสูญเสียคนสำคัญ'],
    personalValues:
      member.personalValues && member.personalValues.length > 0
        ? member.personalValues
        : member.personalityTraits?.slice(0, 2) || ['ความรอบคอบ', 'ศักดิ์ศรี'],
    pastExperiences:
      member.pastExperiences && member.pastExperiences.length > 0
        ? member.pastExperiences
        : member.backstory
          ? [member.backstory]
          : [`สั่งสมประสบการณ์ในบทบาท ${member.role}`],
    dailySchedule: schedule,
    currentActivity: member.currentActivity || currentSlot?.activity || 'สังเกตการณ์รอบพื้นที่',
    currentPlan: member.currentPlan || member.goals?.shortTerm || 'ดำเนินกิจวัตรตามกำหนดการ',
    relationshipDimensions: dims,
    opinionAboutPlayer: member.opinionAboutPlayer || summarizeOpinionAboutPlayer(member, dims),
    npcRelationships: member.npcRelationships || {},
    characterMemories: baseMemories,
    knowledgeFacts: member.knowledgeFacts || [],
  };
}

export function initializeNpcToNpcRelationships(cast: CastMember[]): CastMember[] {
  if (cast.length <= 1) return cast;
  return cast.map((member, idx) => {
    const existing = { ...(member.npcRelationships || {}) };
    cast.forEach((other, jdx) => {
      if (idx === jdx || existing[other.id]) return;
      const sameFaction =
        Boolean(member.affiliationFactionId) &&
        member.affiliationFactionId === other.affiliationFactionId;
      const bothPrimary = Boolean(member.isPrimary && other.isPrimary);
      const attitude: NpcToNpcRelation['attitude'] = sameFaction
        ? 'ally'
        : member.stance === 'คู่แข่ง' || other.stance === 'คู่แข่ง'
          ? 'suspicious'
          : bothPrimary
            ? 'respectful'
            : 'neutral';
      existing[other.id] = {
        targetCharId: other.id,
        targetName: other.name,
        attitude,
        affinity: sameFaction ? 62 : attitude === 'suspicious' ? 32 : 48,
        trust: sameFaction ? 58 : attitude === 'suspicious' ? 28 : 45,
        rivalry: attitude === 'suspicious' ? 48 : 15,
        friendship: sameFaction ? 55 : 40,
        summary: sameFaction
          ? `อยู่ฝ่ายเดียวกันและคอยประสานงานกัน`
          : attitude === 'suspicious'
            ? `ต่างฝ่ายต่างระแวดระวังท่าทีซึ่งกันและกัน`
            : `รู้จักกันในพื้นที่และรักษาระยะห่างอย่างสุภาพ`,
      };
    });
    return {
      ...member,
      npcRelationships: existing,
    };
  });
}

export interface NpcSimulationStepResult {
  nextCast: CastMember[];
  npcInteractions: Array<{
    actorA: string;
    actorB: string;
    location: string;
    summary: string;
    attitudeShift: string;
  }>;
  arrivalsAtPlayerLocation: string[];
  rumorsShared: string[];
}

export function simulateNpcStep(
  rawCast: CastMember[],
  options: {
    nextClock: WorldClockState;
    worldTimeLabel: string;
    turn: number;
    mapNodes: MapNode[];
    playerNodeId: string;
    factions: PoliticalFaction[];
    latestRumor?: string;
  },
): NpcSimulationStepResult {
  const { nextClock, worldTimeLabel, turn, mapNodes, playerNodeId, factions, latestRumor } = options;
  const arrivalsAtPlayerLocation: string[] = [];
  const npcInteractions: NpcSimulationStepResult['npcInteractions'] = [];
  const rumorsShared: string[] = [];

  // 1. Enrich and advance each NPC along their daily schedule
  let cast = initializeNpcToNpcRelationships(
    rawCast.map((m) =>
      enrichCastMember(m, {
        mapNodes,
        factions,
        currentNodeId: playerNodeId,
        timeOfDay: nextClock.timeOfDay,
        worldTimeLabel,
      }),
    ),
  );

  cast = cast.map((member) => {
    const prevNodeId = member.currentLocationNodeId;
    const schedule = member.dailySchedule || [];
    const slot = schedule.find((s) => s.timeOfDay === nextClock.timeOfDay) || schedule[0];

    // Primary companion usually stays near player when affinity >= 45, unless low trust
    const staysWithPlayer =
      member.isPrimary &&
      (member.relationshipDimensions?.trust ?? member.affinity) >= 35;

    const targetNodeId = staysWithPlayer
      ? playerNodeId
      : slot?.locationNodeId || member.currentLocationNodeId || playerNodeId;

    const targetNodeName =
      mapNodes.find((n) => n.id === targetNodeId)?.name ||
      slot?.locationLabel ||
      'พื้นที่ใกล้เคียง';

    if (prevNodeId !== playerNodeId && targetNodeId === playerNodeId) {
      arrivalsAtPlayerLocation.push(member.name);
    }

    return {
      ...member,
      currentLocationNodeId: targetNodeId,
      currentActivity: staysWithPlayer
        ? `ร่วมเดินทางและเฝ้าสังเกตการณ์ ณ ${targetNodeName}`
        : slot?.activity || member.currentActivity || 'ทำกิจวัตรประจำวัน',
      currentPlan:
        member.goals?.shortTerm || slot?.summary || member.currentPlan,
    };
  });

  // 2. Autonomous NPC-to-NPC interactions for co-located pairs (1 deterministic pair per tick)
  for (let i = 0; i < cast.length; i++) {
    for (let j = i + 1; j < cast.length; j++) {
      const a = cast[i];
      const b = cast[j];
      if (!a.currentLocationNodeId || a.currentLocationNodeId !== b.currentLocationNodeId) {
        continue;
      }
      // Deterministic cadence so every tick creates meaningful but bounded social ripple
      if ((turn + i + j) % 2 !== 0 && cast.length > 2) continue;

      const locName =
        mapNodes.find((n) => n.id === a.currentLocationNodeId)?.name || 'จัตุรัสกลาง';
      const relAtoB = a.npcRelationships?.[b.id];
      const relBtoA = b.npcRelationships?.[a.id];
      const isTense =
        (relAtoB?.rivalry || 0) >= 45 ||
        a.stance === 'คู่แข่ง' ||
        b.stance === 'น่าสงสัย';

      const summary = isTense
        ? `${a.name} และ ${b.name} ปะทะคารมเรื่องจุดยืนทางการเมือง ณ ${locName}`
        : latestRumor
          ? `${a.name} แลกเปลี่ยนข่าวลือกับ ${b.name} เรื่อง "${latestRumor.slice(0, 50)}"`
          : `${a.name} พูดคุยประสานข้อมูลงานประจำวันกับ ${b.name} ณ ${locName}`;

      const trustDelta = isTense ? -4 : 4;
      const rivalryDelta = isTense ? 5 : -2;
      const affinityDelta = isTense ? -3 : 4;

      const nextRelA: NpcToNpcRelation = {
        targetCharId: b.id,
        targetName: b.name,
        attitude: isTense ? 'rival' : (relAtoB?.affinity || 50) + affinityDelta >= 65 ? 'ally' : 'friend',
        affinity: clamp100((relAtoB?.affinity ?? 48) + affinityDelta),
        trust: clamp100((relAtoB?.trust ?? 45) + trustDelta),
        rivalry: clamp100((relAtoB?.rivalry ?? 15) + rivalryDelta),
        friendship: clamp100((relAtoB?.friendship ?? 40) + (isTense ? -3 : 4)),
        lastInteractionTime: worldTimeLabel,
        summary,
      };
      const nextRelB: NpcToNpcRelation = {
        targetCharId: a.id,
        targetName: a.name,
        attitude: nextRelA.attitude,
        affinity: clamp100((relBtoA?.affinity ?? 48) + affinityDelta),
        trust: clamp100((relBtoA?.trust ?? 45) + trustDelta),
        rivalry: clamp100((relBtoA?.rivalry ?? 15) + rivalryDelta),
        friendship: clamp100((relBtoA?.friendship ?? 40) + (isTense ? -3 : 4)),
        lastInteractionTime: worldTimeLabel,
        summary,
      };

      let updatedA: CastMember = {
        ...a,
        npcRelationships: { ...(a.npcRelationships || {}), [b.id]: nextRelA },
      };
      let updatedB: CastMember = {
        ...b,
        npcRelationships: { ...(b.npcRelationships || {}), [a.id]: nextRelB },
      };

      updatedA = recordCharacterMemory(updatedA, {
        summary,
        involvedCharacters: [a.name, b.name],
        location: locName,
        worldTime: worldTimeLabel,
        turn,
        importance: 5,
        emotionalImpact: isTense ? -3 : 2,
        category: 'social',
        witnessed: true,
        factStatus: 'established_fact',
      });
      updatedB = recordCharacterMemory(updatedB, {
        summary,
        involvedCharacters: [a.name, b.name],
        location: locName,
        worldTime: worldTimeLabel,
        turn,
        importance: 5,
        emotionalImpact: isTense ? -3 : 2,
        category: 'social',
        witnessed: true,
        factStatus: 'established_fact',
      });

      if (latestRumor) {
        updatedB = propagateRumorToNpc(updatedB, {
          rumorText: latestRumor,
          sourceName: a.name,
          locationLabel: locName,
          worldTime: worldTimeLabel,
          turn,
        });
        rumorsShared.push(`${a.name} → ${b.name}: ${latestRumor}`);
      }

      cast[i] = updatedA;
      cast[j] = updatedB;

      npcInteractions.push({
        actorA: a.name,
        actorB: b.name,
        location: locName,
        summary,
        attitudeShift: isTense ? 'ตึงเครียดขึ้น' : 'สัมพันธ์ดีขึ้น',
      });
      break;
    }
    if (npcInteractions.length >= 2) break;
  }

  return {
    nextCast: cast,
    npcInteractions,
    arrivalsAtPlayerLocation,
    rumorsShared,
  };
}
