import type {
  AffinityLogEntry,
  CastMember,
  HaremConfig,
  HaremState,
  HaremStatus,
  HaremTone,
  HeroineArchetypeId,
  SessionState,
  TurnResult,
  VoiceToneId,
  WorldConfig,
} from '../types.ts';
import { applyRelationshipDimensionDeltas, clamp100 } from './npcSimulation/npcEngine.ts';

export interface HeroineArchetypeSpec {
  id: HeroineArchetypeId;
  label: string;
  shortLabel: string;
  defaultVoiceTone: VoiceToneId;
  traits: string[];
  description: string;
  jealousyStyle: string;
}

export const HEROINE_ARCHETYPE_CATALOG: HeroineArchetypeSpec[] = [
  {
    id: 'tsundere',
    label: 'Tsundere (ซึนเดเระ — ปากแข็งใจอ่อน)',
    shortLabel: 'ซึนเดเระ',
    defaultVoiceTone: 'tsundere',
    traits: ['ปากไม่ตรงกับใจ', 'ห่วงใยลึกๆ', 'เขินแล้วโวยวายกลบเกลื่อน'],
    description: 'ชอบบ่นหรือประชดเวลาเข้าใกล้ แต่เป็นคนแรกที่ยื่นมือช่วยยามคับขัน',
    jealousyStyle: 'เบือนหน้าหนี พองแก้ม และพูดประชดใส่ตัวเอกเวลาเห็นสนิทกับคนอื่น',
  },
  {
    id: 'kuudere',
    label: 'Kuudere (คูลเดเระ — เยือกเย็นแฝงความซื่อตรง)',
    shortLabel: 'คูลเดเระ',
    defaultVoiceTone: 'kuudere',
    traits: ['พูดน้อยตรงประเด็น', 'สุขุม', 'แสดงความรักผ่านการกระทำ'],
    description: 'ภายนอกดูเย็นชาไร้ความรู้สึก แต่เก็บทุกรายละเอียดของตัวเอกไว้ในใจ',
    jealousyStyle: 'เงียบขรึมผิดปกติและจ้องเขม็งด้วยสายตาเย็นเฉียบ',
  },
  {
    id: 'ara_ara',
    label: 'Ara-Ara / Onee-san (พี่สาวเย้ายวนอบอุ่น)',
    shortLabel: 'พี่สาวเย้ายวน',
    defaultVoiceTone: 'ara_ara',
    traits: ['อบอุ่นลุ่มลึก', 'ชอบหยอกล้อ', 'พึ่งพาได้เสมอ'],
    description: 'คอยดูแลและหยอดมุกชวนใจเต้นด้วยรอยยิ้มรู้ทัน',
    jealousyStyle: 'ยิ้มหวานแผ่รังสีกดดันพร้อมรุกชิงจังหวะใกล้ชิดคืน',
  },
  {
    id: 'ojousama',
    label: 'Ojousama (คุณหนูผู้สูงศักดิ์)',
    shortLabel: 'คุณหนูผู้ดี',
    defaultVoiceTone: 'ojousama',
    traits: ['สง่างามมีศักดิ์ศรี', 'มั่นใจในตัวเอง', 'แพ้ความจริงใจ'],
    description: 'ถือตัวตามจารีตชนชั้นสูง แต่ยอมลดทิฐิลงเฉพาะต่อหน้าตัวเอก',
    jealousyStyle: 'เชิดหน้าทวงสิทธิ์และแข่งเอาชนะด้วยความสง่างาม',
  },
  {
    id: 'genki',
    label: 'Genki (สาวร่าเริงพลังบวก)',
    shortLabel: 'ร่าเริงสดใส',
    defaultVoiceTone: 'genki',
    traits: ['กระตือรือร้น', 'ซื่อตรงต่อความรู้สึก', 'สร้างเสียงหัวเราะ'],
    description: 'เข้าหาอย่างเปิดเผย จริงใจ และเติมพลังใจให้กลุ่มเสมอ',
    jealousyStyle: 'ซึมลงเล็กน้อยก่อนรีบเข้ามากอดแขนขอเวลาคุยด้วย',
  },
  {
    id: 'stoic_knight',
    label: 'Stoic Knight (อัศวิน/องครักษ์ผู้ซื่อสัตย์)',
    shortLabel: 'อัศวินผู้ภักดี',
    defaultVoiceTone: 'stoic',
    traits: ['ภักดีดุจคมดาบ', 'พร้อมปกป้องด้วยชีวิต', 'เขินเมื่อถูกชมเรื่องความสวย'],
    description: 'เคร่งครัดในหน้าที่และความภักดี แต่ใจอ่อนยวบเมื่อตัวเอกเอาใจใส่ในฐานะผู้หญิง',
    jealousyStyle: 'ยืนกุมด้ามดาบเฝ้ามองเงียบๆ และขอติดตามใกล้ชิดกว่าเดิม',
  },
  {
    id: 'playful_fox',
    label: 'Playful Fox / Trickster (สาวเจ้าเล่ห์ขี้แกล้ง)',
    shortLabel: 'เจ้าเล่ห์ขี้หยอด',
    defaultVoiceTone: 'playful',
    traits: ['อ่านใจเก่ง', 'ชอบแกล้งหยอด', 'มีแผนซ่อนเสมอ'],
    description: 'ยั่วยวนและชวนคุยเล่นแบบหักมุมเพื่อดูปฏิกิริยาตัวเอก',
    jealousyStyle: 'แกล้งขัดจังหวะด้วยมุกสองแง่สองง่ามและเข้ามาคลอเคลีย',
  },
  {
    id: 'melancholic',
    label: 'Melancholic Mystic (สาวลึกลับผู้บอบบาง)',
    shortLabel: 'ลึกลับอ่อนโยน',
    defaultVoiceTone: 'melancholic',
    traits: ['อ่อนโยนเงียบงัน', 'แบกรับอดีต', 'ยึดตัวเอกเป็นที่พักใจ'],
    description: 'มีบรรยากาศชวนปกป้องและมักเปิดใจเฉพาะในยามค่ำคืน',
    jealousyStyle: 'หลบสายตาอย่างน้อยใจจนทำให้อีกฝ่ายต้องรีบตามไปง้อ',
  },
  {
    id: 'devoted_yandere',
    label: 'Devoted / Possessive (รักแรงหวงแรง)',
    shortLabel: 'ทุ่มเท/ขี้หวง',
    defaultVoiceTone: 'dramatic',
    traits: ['ทุ่มเทสุดหัวใจ', 'หวงแหนรุนแรง', 'ไม่ยอมเสียคนรักให้ใคร'],
    description: 'ยึดมั่นในตัวเอกเหนือสิ่งอื่นใด พร้อมกำจัดอุปสรรคที่เข้ามาขวาง',
    jealousyStyle: 'แผ่จิตสังหารอ่อนๆ ใส่คู่แข่งและรุกยึดพื้นที่ข้างกายทันที',
  },
  {
    id: 'sweet_healer',
    label: 'Gentle Healer (ผู้เยียวยาใจดี)',
    shortLabel: 'อ่อนโยนใจดี',
    defaultVoiceTone: 'neutral',
    traits: ['ห่วงใยทุกคน', 'ใจเย็น', 'แอบเก็บความปรารถนาไว้ลึกๆ'],
    description: 'คอยเยียวยาทั้งบาดแผลและจิตใจของตัวเอกอย่างใกล้ชิด',
    jealousyStyle: 'แอบบีบชายเสื้อเงียบๆ และดูแลตัวเอกเป็นพิเศษเพื่อให้ถูกมองเห็น',
  },
];

export const DEFAULT_HAREM_CONFIG: HaremConfig = {
  enabled: false,
  progressionMode: 'organic_solo',
  castPreference: 'male_pro_multi_heroine',
  tone: 'romantic',
};

export function normalizeHaremConfig(
  raw?: Partial<HaremConfig> | null,
  fallbackEnabled = false,
): HaremConfig {
  const enabled = typeof raw?.enabled === 'boolean' ? raw.enabled : fallbackEnabled;
  const progressionMode =
    raw?.progressionMode === 'organic_duo' ? 'organic_duo' : 'organic_solo';
  const castPreference =
    raw?.castPreference === 'open_custom' ? 'open_custom' : 'male_pro_multi_heroine';
  const tone: HaremTone =
    raw?.tone === 'dramatic' || raw?.tone === 'adult' ? raw.tone : 'romantic';
  return {
    enabled,
    progressionMode,
    castPreference,
    tone,
  };
}

export function buildInitialHaremState(world: WorldConfig, sfwFiltered = false): HaremState {
  const cfg = normalizeHaremConfig(world.haremConfig, false);
  const resolvedTone: HaremTone =
    sfwFiltered && cfg.tone === 'adult' ? 'romantic' : cfg.tone;
  return {
    enabled: cfg.enabled,
    tone: resolvedTone,
    harmony: 75,
  };
}

export function getHeroineArchetypeSpec(id?: HeroineArchetypeId | string): HeroineArchetypeSpec | undefined {
  if (!id) return undefined;
  return HEROINE_ARCHETYPE_CATALOG.find((a) => a.id === id);
}

export function inferArchetypeFromVoiceAndTraits(
  voiceTone?: VoiceToneId,
  traits: string[] = [],
): HeroineArchetypeId {
  if (voiceTone === 'tsundere') return 'tsundere';
  if (voiceTone === 'kuudere') return 'kuudere';
  if (voiceTone === 'ara_ara') return 'ara_ara';
  if (voiceTone === 'ojousama') return 'ojousama';
  if (voiceTone === 'genki') return 'genki';
  if (voiceTone === 'stoic') return 'stoic_knight';
  if (voiceTone === 'playful') return 'playful_fox';
  if (voiceTone === 'melancholic') return 'melancholic';
  if (voiceTone === 'dramatic') return 'devoted_yandere';
  const joined = traits.join(' ').toLowerCase();
  if (/(ซึน|ปากแข็ง)/.test(joined)) return 'tsundere';
  if (/(เย็นชา|เยือกเย็น|พูดน้อย)/.test(joined)) return 'kuudere';
  if (/(คุณหนู|สูงศักดิ์)/.test(joined)) return 'ojousama';
  if (/(ร่าเริง|สดใส)/.test(joined)) return 'genki';
  if (/(หวง|ยึดติด)/.test(joined)) return 'devoted_yandere';
  return 'sweet_healer';
}

export function pickUnusedHeroineArchetype(existingCast: CastMember[]): HeroineArchetypeSpec {
  const used = new Set(existingCast.map((c) => c.haremArchetype).filter(Boolean));
  const remaining = HEROINE_ARCHETYPE_CATALOG.filter((a) => !used.has(a.id));
  const pool = remaining.length > 0 ? remaining : HEROINE_ARCHETYPE_CATALOG;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getHaremStatusLabelThai(status?: HaremStatus): string {
  switch (status) {
    case 'soulbound':
      return 'คู่ชีวิตนิรันดร์';
    case 'devoted':
      return 'ภักดี & ลึกซึ้ง';
    case 'member':
      return 'สมาชิกฮาเร็ม';
    case 'candidate':
      return 'กำลังสานสัมพันธ์';
    default:
      return 'ทั่วไป';
  }
}

export function computeHaremStatusForMember(
  member: CastMember,
  haremEnabled: boolean,
  explicitJoin = false,
): HaremStatus {
  const current = member.haremStatus || 'none';
  if (!haremEnabled && current === 'none' && !explicitJoin) {
    return 'none';
  }
  const aff = member.affinity ?? 35;
  const rom = member.relationshipDimensions?.romanticInterest ?? 0;

  if (aff >= 90 && rom >= 78 && (current === 'devoted' || current === 'soulbound' || current === 'member')) {
    return 'soulbound';
  }
  if (aff >= 75 && rom >= 62 && (current === 'member' || current === 'devoted' || explicitJoin)) {
    return 'devoted';
  }
  if (
    explicitJoin ||
    current === 'member' ||
    current === 'devoted' ||
    current === 'soulbound' ||
    (haremEnabled && aff >= 55 && rom >= 42)
  ) {
    return 'member';
  }
  if (haremEnabled && (member.gender === 'หญิง' || rom >= 25 || member.isPrimary)) {
    return 'candidate';
  }
  return current;
}

export function computeHaremHarmony(cast: CastMember[]): number {
  const haremMembers = cast.filter(
    (c) =>
      c.haremStatus === 'member' ||
      c.haremStatus === 'devoted' ||
      c.haremStatus === 'soulbound',
  );
  if (haremMembers.length <= 1) return 85;
  const avgJealousy =
    haremMembers.reduce((acc, c) => acc + (c.jealousy || 0), 0) / haremMembers.length;
  const avgTrust =
    haremMembers.reduce((acc, c) => acc + (c.relationshipDimensions?.trust || c.affinity || 50), 0) /
    haremMembers.length;
  return clamp100(Math.round(62 + avgTrust * 0.35 - avgJealousy * 0.45));
}

export function buildHaremDirectorBlock(session: {
  cast: CastMember[];
  harem?: HaremState;
  world: Pick<WorldConfig, 'haremConfig' | 'protagonist'>;
  matureMode?: boolean;
}): string {
  const enabled = Boolean(session.harem?.enabled ?? session.world.haremConfig?.enabled);
  if (!enabled) return '';

  const tone = session.harem?.tone || session.world.haremConfig?.tone || 'romantic';
  const cast = session.cast || [];
  const members = cast.filter(
    (c) =>
      c.haremStatus === 'member' ||
      c.haremStatus === 'devoted' ||
      c.haremStatus === 'soulbound',
  );
  const candidates = cast.filter((c) => c.haremStatus === 'candidate');
  const unusedArchetypes = HEROINE_ARCHETYPE_CATALOG.filter(
    (a) => !cast.some((c) => c.haremArchetype === a.id),
  )
    .slice(0, 5)
    .map((a) => `${a.id}(${a.shortLabel})`)
    .join(', ');

  const toneGuidance =
    tone === 'adult'
      ? 'ฮาเร็มผู้ใหญ่ 18+: เต็มไปด้วยแรงดึงดูดทางเพศ สายตา เสียงกระซิบ ความปรารถนา และความใกล้ชิดลึกซึ้งแบบผู้ใหญ่ที่ยินยอม'
      : tone === 'dramatic'
        ? 'ฮาเร็มดราม่าและชิงความโปรดปราน: มีความหึงหวง การแข่งขันเชิงอารมณ์ และการเมืองความสัมพันธ์ชัดเจน'
        : 'ฮาเร็มโรแมนติกอนิเมะ: อบอุ่น หยอกล้อ น่าเอ็นดู มีจังหวะใจเต้นและเคมีต่างบุคลิก';

  const rosterLines =
    cast.length > 0
      ? cast
          .slice(0, 6)
          .map(
            (c) =>
              `  * ${c.name} (${c.gender}|${c.haremArchetype || c.voiceTone || 'neutral'}|${getHaremStatusLabelThai(c.haremStatus)}|Aff:${c.affinity}|Rom:${c.relationshipDimensions?.romanticInterest ?? 0}|Jealousy:${c.jealousy ?? 0})`,
          )
          .join('\n')
      : '  * (ยังไม่มีสมาชิก — เริ่มต้นแบบฉายเดี่ยวและพร้อมพบปะนางเอกคนแรกตามจังหวะเรื่อง)';

  return `
- โหมดฮาเร็มแบบสะสมตัวละคร (Organic Multi-Heroine Harem):
  * รูปแบบหลัก: ${session.world.haremConfig?.castPreference === 'open_custom' ? 'เปิดกว้างตามผู้เล่น' : 'ตัวเอกชายกับคู่บทบาทหญิงหลายคนที่มีบุคลิกแตกต่างกัน'} | โทน: ${toneGuidance}
  * ความกลมเกลียวกลุ่ม (Harmony): ${session.harem?.harmony ?? 75}% | สมาชิกในฮาเร็ม: ${members.length} คน | กำลังสานสัมพันธ์: ${candidates.length} คน
${rosterLines}
  * กติกาสำคัญ:
    1. ห้ามเสกตัวละคร 4-5 คนมารักตัวเอกทันทีในเทิร์นเดียว แต่ให้ค่อยๆ เปิดตัวตัวละครหญิงใหม่ที่มีเสน่ห์และบทบาทสมจริงในจังหวะที่เหมาะผ่าน newCharacters (ใส่ isHeroine: true, gender: "หญิง", heroineArchetype จาก: [${unusedArchetypes || 'tsundere,kuudere,ara_ara,ojousama,genki'}], voiceTone ที่เข้ากับบุคลิก และ hidden profile ครบ)
    2. อัปเดตความรู้สึกของทุกคนที่อยู่ในฉากหรือรู้ข่าวผ่าน npcRelationshipUpdates ([{characterName, affinityDelta, romanticDelta, jealousyDelta, trustDelta, haremJoin, note}]) หากตัวเอกเอาใจคนหนึ่งมากๆ คนที่มีความหวั่นไหวอยู่แล้วอาจเกิดอาการหึงหวงหรือน้อยใจตามบุคลิก
    3. เมื่อมีนางเอกอยู่ด้วยกันหลายคนหรือมีฉากกลุ่ม ให้ส่ง haremEvent ({title, summary, participants, harmonyDelta, moodTag}) เพื่อบันทึกโมเมนต์ฮาเร็ม`;
}

export function applyHaremTurnUpdates(params: {
  session: SessionState;
  cast: CastMember[];
  turnResult: TurnResult;
  nextTurn: number;
}): {
  cast: CastMember[];
  harem: HaremState | undefined;
  affinityEntries: AffinityLogEntry[];
  memoriesAdded: string[];
} {
  const { session, turnResult, nextTurn } = params;
  const haremEnabled = Boolean(session.harem?.enabled ?? session.world.haremConfig?.enabled);
  const currentHarmony = session.harem?.harmony ?? 75;
  const affinityEntries: AffinityLogEntry[] = [];
  const memoriesAdded: string[] = [];

  const updateLookup = new Map<
    string,
    NonNullable<TurnResult['npcRelationshipUpdates']>[number]
  >();
  if (Array.isArray(turnResult.npcRelationshipUpdates)) {
    for (const upd of turnResult.npcRelationshipUpdates) {
      if (upd.characterName) {
        updateLookup.set(upd.characterName.trim().toLowerCase(), upd);
      }
    }
  }

  // Detect if player strongly favored one spotlight character to calculate organic jealousy ripple
  const primaryChar = params.cast.find((c) => c.isPrimary) || params.cast[0];
  const primaryRomanticBump =
    (primaryChar && updateLookup.get(primaryChar.name.toLowerCase())?.romanticDelta) ||
    ((turnResult.affinityDelta || 0) >= 5 &&
    (turnResult.emotion === 'blush' || turnResult.emotion === 'warm')
      ? 4
      : 0);

  let latestJealousyNote = session.harem?.recentJealousyNote;

  const updatedCast = params.cast.map((member) => {
    const upd = updateLookup.get(member.name.toLowerCase());
    let nextMember = { ...member };

    if (
      haremEnabled &&
      (!nextMember.haremArchetype || nextMember.haremStatus === undefined) &&
      (nextMember.gender === 'หญิง' || nextMember.isPrimary)
    ) {
      nextMember.haremArchetype =
        nextMember.haremArchetype ||
        inferArchetypeFromVoiceAndTraits(nextMember.voiceTone, nextMember.personalityTraits);
    }

    const explicitAffinityDelta =
      typeof upd?.affinityDelta === 'number' ? Math.max(-15, Math.min(15, Math.round(upd.affinityDelta))) : 0;
    const explicitRomDelta =
      typeof upd?.romanticDelta === 'number'
        ? Math.max(-15, Math.min(20, Math.round(upd.romanticDelta)))
        : member.isPrimary && (turnResult.emotion === 'blush' || turnResult.emotion === 'warm') && (turnResult.affinityDelta || 0) > 0
          ? Math.max(2, Math.round((turnResult.affinityDelta || 0) * 0.8))
          : 0;
    const explicitTrustDelta =
      typeof upd?.trustDelta === 'number' ? Math.max(-15, Math.min(15, Math.round(upd.trustDelta))) : 0;

    if (explicitAffinityDelta !== 0 || explicitRomDelta !== 0 || explicitTrustDelta !== 0) {
      const prevAff = nextMember.affinity;
      nextMember = applyRelationshipDimensionDeltas(
        nextMember,
        {
          romanticInterest: explicitRomDelta,
          trust: explicitTrustDelta + (explicitAffinityDelta > 0 ? Math.ceil(explicitAffinityDelta * 0.5) : 0),
          friendship: explicitAffinityDelta > 0 ? Math.ceil(explicitAffinityDelta * 0.6) : explicitAffinityDelta,
        },
        upd?.note,
      );
      if (explicitAffinityDelta !== 0) {
        nextMember.affinity = clamp100(prevAff + explicitAffinityDelta);
      }
      if (upd?.note && !nextMember.trustNotes.includes(upd.note)) {
        nextMember.trustNotes = [...nextMember.trustNotes, upd.note].slice(-8);
      }
      if (!member.isPrimary && (explicitAffinityDelta !== 0 || upd?.note)) {
        affinityEntries.push({
          id: `aff-harem-${Date.now()}-${member.id}`,
          turn: nextTurn,
          arcNumber: session.arcNumber,
          episodeNumber: session.episodeNumber,
          characterId: member.id,
          characterName: member.name,
          delta: nextMember.affinity - prevAff,
          previousAffinity: prevAff,
          newAffinity: nextMember.affinity,
          tier: nextMember.relationshipTier,
          description: upd?.note || `ความรู้สึกของ ${member.name} เปลี่ยนแปลง`,
        });
      }
    }

    // Jealousy updates
    let nextJealousy = nextMember.jealousy ?? 0;
    if (typeof upd?.jealousyDelta === 'number') {
      nextJealousy = clamp100(nextJealousy + upd.jealousyDelta);
    } else if (
      haremEnabled &&
      primaryChar &&
      member.id !== primaryChar.id &&
      primaryRomanticBump >= 4 &&
      (member.haremStatus === 'member' ||
        member.haremStatus === 'devoted' ||
        member.haremStatus === 'soulbound' ||
        (member.relationshipDimensions?.romanticInterest ?? 0) >= 35)
    ) {
      const arch = nextMember.haremArchetype;
      const jealousyRate =
        arch === 'devoted_yandere' ? 7 : arch === 'tsundere' || arch === 'ojousama' ? 5 : 3;
      nextJealousy = clamp100(nextJealousy + jealousyRate);
      if (nextJealousy >= 45) {
        latestJealousyNote = `${member.name} แอบหึงหวงเมื่อเห็นคุณใกล้ชิดกับ ${primaryChar.name}`;
      }
    } else if (member.id === primaryChar?.id && primaryRomanticBump > 0) {
      nextJealousy = clamp100(nextJealousy - 4);
    }
    nextMember.jealousy = nextJealousy;

    const prevStatus = nextMember.haremStatus || 'none';
    const nextStatus = computeHaremStatusForMember(
      nextMember,
      haremEnabled,
      Boolean(upd?.haremJoin),
    );
    if (nextStatus !== prevStatus) {
      nextMember.haremStatus = nextStatus;
      if (
        (nextStatus === 'member' || nextStatus === 'devoted' || nextStatus === 'soulbound') &&
        !nextMember.haremJoinedTurn
      ) {
        nextMember.haremJoinedTurn = nextTurn;
        memoriesAdded.push(
          `${nextMember.name} เปิดใจเข้าร่วมสายสัมพันธ์ฮาเร็มของคุณ (${getHaremStatusLabelThai(nextStatus)})`,
        );
      }
    } else {
      nextMember.haremStatus = nextStatus;
    }

    return nextMember;
  });

  if (turnResult.haremEvent?.title) {
    memoriesAdded.push(
      `[Harem Event] ${turnResult.haremEvent.title}: ${turnResult.haremEvent.summary}`,
    );
  }

  const nextHarem: HaremState | undefined = haremEnabled
    ? {
        enabled: true,
        tone: session.harem?.tone || session.world.haremConfig?.tone || 'romantic',
        harmony: clamp100(
          typeof turnResult.haremEvent?.harmonyDelta === 'number'
            ? currentHarmony + turnResult.haremEvent.harmonyDelta
            : computeHaremHarmony(updatedCast),
        ),
        recentJealousyNote: latestJealousyNote,
      }
    : session.harem;

  return {
    cast: updatedCast,
    harem: nextHarem,
    affinityEntries,
    memoriesAdded,
  };
}

export function switchSpotlightCharacterInSession(
  session: SessionState,
  targetCharId: string,
): SessionState {
  const target = session.cast.find((c) => c.id === targetCharId);
  if (!target) return session;
  return {
    ...session,
    activeSpotlightCastId: target.id,
    cast: session.cast.map((c) => ({
      ...c,
      isPrimary: c.id === target.id,
    })),
  };
}
