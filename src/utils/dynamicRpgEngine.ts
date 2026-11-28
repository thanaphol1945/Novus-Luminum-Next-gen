import type {
  BagTier,
  CastMember,
  DynamicPersonalityProfile,
  EmotionKey,
  GenderOption,
  NpcKnowledgeField,
  NpcKnowledgeProfile,
  NpcStance,
  PersonalityTendencyKey,
  RaceDiscoverySource,
  RaceEntry,
  RpgQuest,
  RpgState,
  RpgStats,
  SessionState,
  StatMasteryMap,
  TurnQuestUpdateInput,
  TurnResult,
  VoiceToneId,
  WorldConfig,
} from '../types';
import { buildInitialEconomy, recalculateEconomyNetWorth } from './simulationEngine';
import {
  inferDefaultVoiceTone,
  normalizeVoiceToneId,
  resolveUniqueCharacterPortrait,
} from './voiceTone';

export const DEFAULT_INVENTORY_SLOTS = 6;

export const BAG_TIER_CATALOG: BagTier[] = [
  {
    id: 'bag-starter',
    name: 'กระเป๋าผ้าเริ่มต้น',
    slots: 6,
    price: 0,
    rarity: 'Common',
    description: 'กระเป๋าผ้าใบกะทัดรัด พกพาของจำเป็นได้สูงสุด 6 ชิ้น',
  },
  {
    id: 'bag-leather',
    name: 'กระเป๋าหนังนักเดินทาง',
    slots: 10,
    price: 45,
    rarity: 'Uncommon',
    description: 'เย็บเสริมช่องลับและสายรัดทนทาน เพิ่มความจุเป็น 10 ช่อง',
  },
  {
    id: 'bag-guild',
    name: 'เป้สะพายกิลด์เสริมช่อง',
    slots: 14,
    price: 110,
    rarity: 'Rare',
    description: 'เป้มาตรฐานนักผจญภัยมืออาชีพ แยกช่องจัดเก็บเป็นระเบียบ 14 ช่อง',
  },
  {
    id: 'bag-dimensional',
    name: 'หีบมิติพกพา (Spatial Satchel)',
    slots: 20,
    price: 240,
    rarity: 'Epic',
    description: 'กระเป๋าลงอักขระย่อส่วนพื้นที่ภายใน เก็บสัมภาระได้ถึง 20 ช่อง',
  },
  {
    id: 'bag-arcane',
    name: 'แหวนมิติอาร์เคนนิรันดร์',
    slots: 28,
    price: 480,
    rarity: 'Legendary',
    description: 'คลังมิติพกพาระดับสูง บรรจุของได้มากถึง 28 ช่องโดยไม่เพิ่มน้ำหนัก',
  },
];

export const STARTER_RACE_CATALOG: Array<{
  id: string;
  name: string;
  category: string;
  summary: string;
  traits: string[];
  racialBonuses: string;
  culturalNotes: string;
}> = [
  {
    id: 'race-human',
    name: 'Human (มนุษย์)',
    category: 'Mortal Realm',
    summary: 'เผ่าพันธุ์ที่ปรับตัวเก่ง เรียนรู้ทักษะหลากหลายได้รวดเร็วแม้ไร้พรสวรรค์เฉพาะทางแต่กำเนิด',
    traits: ['ปรับตัวไว', 'เรียนรู้หลากหลาย', 'พลังใจยืดหยุ่น'],
    racialBonuses: 'XP และการเรียนรู้ทักษะใหม่สมดุลทุกสาย',
    culturalNotes: 'กระจายตัวอยู่ในทุกอาณาจักร กิลด์ และนครการค้า',
  },
  {
    id: 'race-elf',
    name: 'Elf (เอลฟ์)',
    category: 'Sylvan & Arcane',
    summary: 'เผ่าพันธุ์อายุยืนผู้มีประสาทสัมผัสละเอียดอ่อนและผูกพันกับกระแสมานาและธรรมชาติ',
    traits: ['สัมผัสเวทเฉียบคม', 'เคลื่อนไหวพริ้วไหว', 'อายุยืนยาว'],
    racialBonuses: 'ถนัดสาย INT และ AGI รวมถึงการรับรู้กระแสพลังรอบตัว',
    culturalNotes: 'มักอาศัยในเขตป่าโบราณ ศาลเจ้า หรือสถาบันเวทมนตร์ชั้นสูง',
  },
  {
    id: 'race-demon',
    name: 'Demon (ปีศาจ / มาร)',
    category: 'Abyssal Lineage',
    summary: 'เผ่าพันธุ์ผู้ครอบครองพลังแฝงรุนแรง ออร่ากดดัน และประวัติศาสตร์อันซับซ้อนกับมนุษย์',
    traits: ['พลังแฝงสูง', 'แรงกดดันสูง', 'ฟื้นตัวใต้เงามืด'],
    racialBonuses: 'โดดเด่นด้านพลังโจมตี เวทมืด และแรงข่มขู่ในการเจรจา',
    culturalNotes: 'มักถูกหวาดระแวงในเมืองหลวงหรือซ่อนตัวในเขตรอยแยกมิติ',
  },
  {
    id: 'race-beastkin',
    name: 'Beastkin (ครึ่งสัตว์)',
    category: 'Wilderness Kin',
    summary: 'เผ่าพันธุ์นักรบผู้มีสัญชาตญาณสัตว์ป่า ประสาทรับกลิ่นและการตอบสนองเหนือคนทั่วไป',
    traits: ['สัญชาตญาณไว', 'พละกำลังปะทะสูง', 'ซื่อสัตย์ต่อพวกพ้อง'],
    racialBonuses: 'ได้เปรียบด้าน STR, AGI และการแกะรอยในสนามรบ',
    culturalNotes: 'มักรวมกลุ่มตามเมืองชายแดน กองทหารรับจ้าง และโรงเตี๊ยมนักผจญภัย',
  },
  {
    id: 'race-dragonkin',
    name: 'Dragonkin (สายเลือดมังกร)',
    category: 'Ancient Bloodline',
    summary: 'ผู้สืบเชื้อสายมังกรโบราณที่มีเกล็ดแกร่ง ลมหายใจธาตุ และความภาคภูมิใจในสายเลือด',
    traits: ['กายาแกร่ง', 'แก่นมานาเข้มข้น', 'เกียรติยศสูงส่ง'],
    racialBonuses: 'ต้านทานความเสียหายและพลังเวทธาตุระดับสูง',
    culturalNotes: 'หาพบได้ยาก มักปรากฏตัวในตำนานหรือตำแหน่งผู้พิทักษ์โบราณสถาน',
  },
];

export function createDefaultStatMastery(): StatMasteryMap {
  return {
    str: { progress: 0, totalUses: 0 },
    agi: { progress: 0, totalUses: 0 },
    int: { progress: 0, totalUses: 0 },
    cha: { progress: 0, totalUses: 0 },
    lck: { progress: 0, totalUses: 0 },
  };
}

export function normalizeStatMastery(raw?: Partial<StatMasteryMap> | null): StatMasteryMap {
  const base = createDefaultStatMastery();
  if (!raw || typeof raw !== 'object') return base;
  (['str', 'agi', 'int', 'cha', 'lck'] as Array<keyof RpgStats>).forEach((key) => {
    const entry = raw[key];
    if (entry && typeof entry === 'object') {
      base[key] = {
        progress: Math.max(0, Math.min(99, Math.round(Number(entry.progress) || 0))),
        totalUses: Math.max(0, Math.round(Number(entry.totalUses) || 0)),
        lastReason: typeof entry.lastReason === 'string' ? entry.lastReason : undefined,
      };
    }
  });
  return base;
}

export function applyStatMasteryGains(
  rpg: RpgState,
  gains?: Array<{ stat: keyof RpgStats; amount: number; reason?: string }>,
): {
  nextRpg: RpgState;
  leveledStats: Array<{ stat: keyof RpgStats; pointsGained: number; reason: string }>;
  masteryEvents: Array<{ stat: keyof RpgStats; amount: number; reason: string }>;
} {
  const mastery = normalizeStatMastery(rpg.statMastery);
  const nextStats: RpgStats = { ...rpg.stats };
  const leveledStats: Array<{ stat: keyof RpgStats; pointsGained: number; reason: string }> = [];
  const masteryEvents: Array<{ stat: keyof RpgStats; amount: number; reason: string }> = [];

  if (!Array.isArray(gains) || gains.length === 0) {
    return {
      nextRpg: { ...rpg, statMastery: mastery },
      leveledStats,
      masteryEvents,
    };
  }

  for (const g of gains) {
    if (!g || !g.stat || !(g.stat in mastery)) continue;
    const gainAmount = Math.max(2, Math.min(85, Math.round(Number(g.amount) || 0)));
    if (gainAmount <= 0) continue;

    const reason = (g.reason || `ใช้งานค่า ${g.stat.toUpperCase()} ในสถานการณ์จริง`).trim();
    let totalProgress = mastery[g.stat].progress + gainAmount;
    let statUps = 0;
    while (totalProgress >= 100) {
      totalProgress -= 100;
      statUps += 1;
    }

    if (statUps > 0) {
      nextStats[g.stat] = (nextStats[g.stat] || 10) + statUps;
      leveledStats.push({ stat: g.stat, pointsGained: statUps, reason });
    }

    mastery[g.stat] = {
      progress: totalProgress,
      totalUses: mastery[g.stat].totalUses + 1,
      lastReason: reason,
    };
    masteryEvents.push({ stat: g.stat, amount: gainAmount, reason });
  }

  return {
    nextRpg: {
      ...rpg,
      stats: nextStats,
      statMastery: mastery,
    },
    leveledStats,
    masteryEvents,
  };
}

export function buildDefaultPersonalityProfile(initialPersona?: string): DynamicPersonalityProfile {
  const clean = (initialPersona || '').trim();
  const hasSeed =
    clean.length > 0 &&
    !/(รอการก่อตัว|ปรับเปลี่ยนตามการตัดสินใจ|ตามการกระทำ|blank)/i.test(clean);

  return {
    traits: hasSeed
      ? [
          {
            id: 'trait-seed',
            label: clean.slice(0, 32),
            description: `บุคลิกตั้งต้นก่อนเริ่มเรื่อง: ${clean}`,
            intensity: 35,
            originTurn: 1,
            lastUpdatedTurn: 1,
            sourceDecision: 'พื้นเพเริ่มต้นของตัวละคร',
          },
        ]
      : [],
    tendencies: {
      bold: 50,
      cautious: 50,
      empathetic: 50,
      cunning: 50,
      curious: 50,
    },
    summary: hasSeed
      ? clean
      : 'ตัวตนยังเปิดกว้าง — นิสัยและจุดยืนของคุณจะค่อยๆ ก่อตัวขึ้นจากการตัดสินใจและคำพูดในเรื่อง',
  };
}

export function applyDynamicPersonalityShifts(
  existing: DynamicPersonalityProfile | undefined,
  shifts: TurnResult['protagonistTraitShifts'],
  turn: number,
  fallbackActionText = '',
): { profile: DynamicPersonalityProfile; newlyAddedLabels: string[] } {
  const base: DynamicPersonalityProfile = existing
    ? {
        traits: (existing.traits || []).map((t) => ({ ...t })),
        tendencies: {
          bold: existing.tendencies?.bold ?? 50,
          cautious: existing.tendencies?.cautious ?? 50,
          empathetic: existing.tendencies?.empathetic ?? 50,
          cunning: existing.tendencies?.cunning ?? 50,
          curious: existing.tendencies?.curious ?? 50,
        },
        summary: existing.summary || '',
      }
    : buildDefaultPersonalityProfile();

  const newlyAddedLabels: string[] = [];

  if (Array.isArray(shifts) && shifts.length > 0) {
    for (const shift of shifts) {
      if (!shift || !shift.label?.trim()) continue;
      const cleanLabel = shift.label.trim().slice(0, 40);
      const delta = Math.max(5, Math.min(35, Math.round(Number(shift.delta) || 14)));
      const idx = base.traits.findIndex(
        (t) => t.label.toLowerCase() === cleanLabel.toLowerCase(),
      );

      if (idx >= 0) {
        const current = base.traits[idx];
        base.traits[idx] = {
          ...current,
          intensity: Math.min(100, current.intensity + delta),
          lastUpdatedTurn: turn,
          description: shift.description?.trim() || current.description,
          sourceDecision: shift.reason?.trim() || current.sourceDecision,
        };
      } else {
        base.traits.unshift({
          id: `trait-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          label: cleanLabel,
          description: shift.description?.trim() || shift.reason?.trim() || 'ก่อตัวขึ้นจากการตัดสินใจในเหตุการณ์',
          intensity: Math.min(100, 22 + delta),
          originTurn: turn,
          lastUpdatedTurn: turn,
          sourceDecision: shift.reason?.trim() || fallbackActionText.slice(0, 60) || `จังหวะที่ ${turn}`,
        });
        newlyAddedLabels.push(cleanLabel);
      }

      if (shift.tendency && shift.tendency in base.tendencies) {
        const key: PersonalityTendencyKey = shift.tendency;
        base.tendencies[key] = Math.min(100, base.tendencies[key] + Math.max(3, Math.round(delta / 2)));
      }
    }
  } else if (fallbackActionText.trim().length > 2) {
    // Subtle heuristic tendency drift if AI didn't emit explicit shifts
    const lower = fallbackActionText.toLowerCase();
    if (/(บุก|สู้|ฟัน|ท้า|ไม่ถอย|ลุย)/.test(lower)) {
      base.tendencies.bold = Math.min(100, base.tendencies.bold + 3);
    } else if (/(สังเกต|วิเคราะห์|ซุ่ม|ตรวจ|รอ|อ่าน)/.test(lower)) {
      base.tendencies.cautious = Math.min(100, base.tendencies.cautious + 3);
      base.tendencies.curious = Math.min(100, base.tendencies.curious + 2);
    } else if (/(ช่วย|ปลอบ|ขอบคุณ|ปกป้อง|เป็นห่วง|รักษา)/.test(lower)) {
      base.tendencies.empathetic = Math.min(100, base.tendencies.empathetic + 3);
    } else if (/(ต่อรอง|หลอก|ความลับ|สืบ|ดีล|ติดสินบน)/.test(lower)) {
      base.tendencies.cunning = Math.min(100, base.tendencies.cunning + 3);
    }
  }

  // Keep top 12 traits sorted by intensity
  base.traits = base.traits
    .sort((a, b) => b.intensity - a.intensity)
    .slice(0, 12);

  if (base.traits.length > 0) {
    base.summary = base.traits
      .slice(0, 3)
      .map((t) => t.label)
      .join(' · ');
  }

  return { profile: base, newlyAddedLabels };
}

export function buildInitialRaces(world: WorldConfig): RaceEntry[] {
  const proRaceName = (world.protagonist?.raceName || '').trim();
  const proRaceId = (world.protagonist?.raceId || '').trim();
  const matchedCatalog =
    STARTER_RACE_CATALOG.find(
      (r) => r.id === proRaceId || r.name.toLowerCase() === proRaceName.toLowerCase(),
    ) || STARTER_RACE_CATALOG[0];

  const protagonistRace: RaceEntry = {
    id: matchedCatalog.id,
    name: proRaceName || matchedCatalog.name,
    category: matchedCatalog.category,
    summary: matchedCatalog.summary,
    traits: [...matchedCatalog.traits],
    racialBonuses: matchedCatalog.racialBonuses,
    culturalNotes: matchedCatalog.culturalNotes,
    discoverySource: 'innate',
    discoveryDetail: `เผ่าพันธุ์กำเนิดของ ${world.protagonist?.name || 'ตัวเอก'}`,
    discoveredAtTurn: 1,
    knowledgeDepth: 3,
  };

  const baselineHuman: RaceEntry | null =
    protagonistRace.id !== 'race-human'
      ? {
          ...STARTER_RACE_CATALOG[0],
          discoverySource: 'innate',
          discoveryDetail: 'เผ่าพันธุ์พื้นฐานที่พบเห็นได้ทั่วไปในโลกนี้',
          discoveredAtTurn: 1,
          knowledgeDepth: 2,
        }
      : null;

  return baselineHuman ? [protagonistRace, baselineHuman] : [protagonistRace];
}

export function mergeDiscoveredRaces(
  existing: RaceEntry[] | undefined,
  discovered: TurnResult['discoveredRaces'],
  turn: number,
): { races: RaceEntry[]; newlyDiscovered: RaceEntry[] } {
  const list = Array.isArray(existing) ? existing.map((r) => ({ ...r })) : [];
  const newlyDiscovered: RaceEntry[] = [];

  if (!Array.isArray(discovered) || discovered.length === 0) {
    return { races: list, newlyDiscovered };
  }

  for (const item of discovered) {
    if (!item || !item.name?.trim()) continue;
    const cleanName = item.name.trim();
    const existingIdx = list.findIndex(
      (r) =>
        r.name.toLowerCase() === cleanName.toLowerCase() ||
        r.name.toLowerCase().includes(cleanName.toLowerCase()) ||
        cleanName.toLowerCase().includes(r.name.split('(')[0].trim().toLowerCase()),
    );

    if (existingIdx >= 0) {
      const prev = list[existingIdx];
      list[existingIdx] = {
        ...prev,
        summary: item.summary?.trim() || prev.summary,
        traits:
          Array.isArray(item.traits) && item.traits.length > 0
            ? Array.from(new Set([...prev.traits, ...item.traits.map((t) => t.trim())])).slice(0, 6)
            : prev.traits,
        racialBonuses: item.racialBonuses?.trim() || prev.racialBonuses,
        culturalNotes: item.culturalNotes?.trim() || prev.culturalNotes,
        knowledgeDepth: Math.min(3, prev.knowledgeDepth + 1),
        discoveryDetail: item.discoveryDetail?.trim() || prev.discoveryDetail,
      };
    } else {
      const created: RaceEntry = {
        id: `race-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: cleanName,
        category: item.category?.trim() || 'Discovered Lineage',
        summary: item.summary?.trim() || 'เผ่าพันธุ์ใหม่ที่เพิ่งได้รับการบันทึกในสารานุกรม',
        traits:
          Array.isArray(item.traits) && item.traits.length > 0
            ? item.traits.map((t) => t.trim()).slice(0, 5)
            : ['เอกลักษณ์เฉพาะเผ่าพันธุ์'],
        racialBonuses: item.racialBonuses?.trim() || 'รายละเอียดพลังประจำเผ่าพันธุ์รอการค้นคว้าเพิ่มเติม',
        culturalNotes: item.culturalNotes?.trim() || 'ข้อมูลวัฒนธรรมและถิ่นกำเนิดที่ได้รับทราบเบื้องต้น',
        discoverySource: item.discoverySource || 'encounter',
        discoveryDetail: item.discoveryDetail?.trim() || `ค้นพบในเหตุการณ์จังหวะที่ ${turn}`,
        discoveredAtTurn: turn,
        knowledgeDepth: item.discoverySource === 'encounter' ? 2 : 1,
      };
      list.push(created);
      newlyDiscovered.push(created);
    }
  }

  return { races: list, newlyDiscovered };
}

export function getRaceDiscoverySourceLabel(source: RaceDiscoverySource): string {
  switch (source) {
    case 'innate':
      return 'ความรู้พื้นฐาน / กำเนิด';
    case 'heard_rumor':
      return 'ได้ยินจากเรื่องเล่าและข่าวลือ';
    case 'read_book':
      return 'ศึกษาจากตำราและบันทึก';
    case 'encounter':
      return 'พบเจอด้วยตนเองในฉาก';
    case 'lore_study':
      return 'วิเคราะห์จากโบราณวัตถุและร่องรอย';
    default:
      return 'บันทึกการค้นพบ';
  }
}

const ALL_KNOWLEDGE_FIELDS: NpcKnowledgeField[] = [
  'name',
  'appearance',
  'race',
  'role',
  'traits',
  'skills',
  'stats',
  'backstory',
  'secret',
];

export function computeNpcKnowledgePercent(profile: NpcKnowledgeProfile): number {
  const unique = new Set(profile.knownFields);
  return Math.min(100, Math.round((unique.size / ALL_KNOWLEDGE_FIELDS.length) * 100));
}

export function buildNpcFallbackStats(role = '', raceName = ''): RpgStats {
  const combined = `${role} ${raceName}`.toLowerCase();
  const base: RpgStats = { str: 10, agi: 10, int: 10, cha: 10, lck: 10 };
  if (/(อัศวิน|นักรบ|ทหาร|beastkin|บอดี้การ์ด|องครักษ์)/.test(combined)) {
    base.str += 4;
    base.agi += 2;
  }
  if (/(จอมเวท|นักบวช|นักวิชาการ|elf|เอลฟ์|แฮกเกอร์)/.test(combined)) {
    base.int += 4;
    base.agi += 1;
  }
  if (/(ขุนนาง|พ่อค้า|ราชเลขา|บาร์เทนเดอร์|สายข่าว|เจ้าหญิง)/.test(combined)) {
    base.cha += 4;
    base.lck += 2;
  }
  if (/(ปีศาจ|demon|มังกร|dragon|นักฆ่า|ลึกลับ)/.test(combined)) {
    base.str += 2;
    base.int += 3;
    base.agi += 2;
  }
  return base;
}

export function generateNpcFullProfile(input: {
  id?: string;
  name: string;
  gender: GenderOption;
  role: string;
  raceName?: string;
  appearance: string;
  mood: string;
  affinity?: number;
  relationshipTier?: string;
  trustNotes?: string[];
  isPrimary?: boolean;
  stance?: NpcStance;
  secret?: string;
  voiceTone?: VoiceToneId;
  portraitUrl?: string;
  genre?: string;
  stats?: Partial<RpgStats>;
  skills?: Array<{ name: string; description: string }>;
  personalityTraits?: string[];
  backstory?: string;
  initialEmotion?: EmotionKey;
  initialKnownFields?: NpcKnowledgeField[];
  isNewlyEncountered?: boolean;
  excludeUrls?: Iterable<string>;
}): CastMember {
  const fallbackStats = buildNpcFallbackStats(input.role, input.raceName);
  const stats: RpgStats = {
    str: Math.max(5, Math.round(input.stats?.str ?? fallbackStats.str)),
    agi: Math.max(5, Math.round(input.stats?.agi ?? fallbackStats.agi)),
    int: Math.max(5, Math.round(input.stats?.int ?? fallbackStats.int)),
    cha: Math.max(5, Math.round(input.stats?.cha ?? fallbackStats.cha)),
    lck: Math.max(5, Math.round(input.stats?.lck ?? fallbackStats.lck)),
  };

  const raceName = (input.raceName || '').trim() || 'Human (มนุษย์)';
  const traits =
    Array.isArray(input.personalityTraits) && input.personalityTraits.length > 0
      ? input.personalityTraits.map((t) => t.trim()).filter(Boolean).slice(0, 5)
      : [
          input.stance === 'คู่แข่ง'
            ? 'ทะเยอทะยานและท้าทาย'
            : input.stance === 'น่าสงสัย'
              ? 'ระแวดระวังและซ่อนความนัย'
              : 'ช่างสังเกตและมีเป้าหมายของตัวเอง',
          'มีหลักการเฉพาะตัว',
        ];

  const skills =
    Array.isArray(input.skills) && input.skills.length > 0
      ? input.skills.slice(0, 3)
      : [
          {
            name: `ความเชี่ยวชาญแห่ง${input.role.split(' ')[0] || 'สายอาชีพ'}`,
            description: `ทักษะเฉพาะทางที่สอดคล้องกับบทบาท ${input.role}`,
          },
          {
            name: 'สัญชาตญาณอ่านสถานการณ์',
            description: 'ประเมินเจตนาและจุดอ่อนของคู่สนทนาได้อย่างรวดเร็ว',
          },
        ];

  const backstory =
    (input.backstory || '').trim() ||
    `${input.name} เป็น${raceName}ผู้มีอดีตเกี่ยวพันกับบทบาท "${input.role}" และกำลังเฝ้ารอจังหวะเปลี่ยนชะตาในพื้นที่นี้`;

  const secret =
    (input.secret || '').trim() ||
    'มีแรงจูงใจแอบแฝงที่ยังไม่เปิดเผยให้คนแปลกหน้าล่วงรู้';

  const voiceTone = input.voiceTone
    ? normalizeVoiceToneId(input.voiceTone)
    : inferDefaultVoiceTone({
        role: input.role,
        mood: input.mood,
        gender: input.gender,
      });

  const portraitRes = resolveUniqueCharacterPortrait({
    name: input.name,
    gender: input.gender,
    role: input.role,
    appearance: input.appearance,
    mood: input.mood,
    genre: input.genre,
    explicitUrl: input.portraitUrl,
    excludeUrls: input.excludeUrls,
    seed: input.id || input.name,
  });
  const portraitUrl = portraitRes.url;

  const baseKnownFields: NpcKnowledgeField[] =
    Array.isArray(input.initialKnownFields) && input.initialKnownFields.length > 0
      ? Array.from(new Set<NpcKnowledgeField>(['name', 'appearance', ...input.initialKnownFields]))
      : input.isPrimary && !input.isNewlyEncountered
        ? ['name', 'appearance', 'role', 'race']
        : ['name', 'appearance'];

  const knowledgeProfile: NpcKnowledgeProfile = {
    knownFields: baseKnownFields,
    revealedTraits: baseKnownFields.includes('traits') ? traits.slice(0, 1) : [],
    revealedStats: baseKnownFields.includes('stats') ? ['str', 'agi', 'int', 'cha', 'lck'] : [],
    revealedSkills: baseKnownFields.includes('skills') ? skills.slice(0, 1).map((s) => s.name) : [],
    revealedBackstory: baseKnownFields.includes('backstory') ? backstory : undefined,
    revealedSecret: baseKnownFields.includes('secret') ? secret : undefined,
    knowledgePercent: 0,
  };
  knowledgeProfile.knowledgePercent = computeNpcKnowledgePercent(knowledgeProfile);

  return {
    id: input.id || `npc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: input.name,
    gender: input.gender,
    role: input.role,
    raceName,
    appearance: input.appearance,
    mood: input.mood,
    currentEmotion: input.initialEmotion || 'neutral',
    affinity: typeof input.affinity === 'number' ? input.affinity : 35,
    relationshipTier: input.relationshipTier || 'เริ่มสังเกต',
    trustNotes: Array.isArray(input.trustNotes) ? input.trustNotes : [],
    isPrimary: input.isPrimary,
    stance: input.stance || 'เป็นกลาง',
    secret,
    voiceTone,
    portraitUrl,
    ...(portraitRes.exhaustedCatalog ? { pendingAiPortrait: true } : {}),
    portraitSeed: `${input.name}-${input.role}`.slice(0, 64),
    stats,
    skills,
    personalityTraits: traits,
    backstory,
    knowledgeProfile,
  };
}

export function applyNpcKnowledgeReveal(
  member: CastMember,
  reveal?: NonNullable<TurnResult['npcKnowledgeReveals']>[number] | null,
  newAffinity?: number,
): { updated: CastMember; newlyUnlocked: string[] } {
  const affinity = typeof newAffinity === 'number' ? newAffinity : member.affinity;
  const currentKp: NpcKnowledgeProfile = member.knowledgeProfile
    ? {
        knownFields: [...member.knowledgeProfile.knownFields],
        revealedTraits: [...member.knowledgeProfile.revealedTraits],
        revealedStats: [...member.knowledgeProfile.revealedStats],
        revealedSkills: [...member.knowledgeProfile.revealedSkills],
        revealedBackstory: member.knowledgeProfile.revealedBackstory,
        revealedSecret: member.knowledgeProfile.revealedSecret,
        knowledgePercent: member.knowledgeProfile.knowledgePercent,
      }
    : {
        knownFields: ['name', 'appearance'],
        revealedTraits: [],
        revealedStats: [],
        revealedSkills: [],
        knowledgePercent: 22,
      };

  const knownSet = new Set<NpcKnowledgeField>(currentKp.knownFields);
  const newlyUnlocked: string[] = [];

  const addField = (field: NpcKnowledgeField, label: string) => {
    if (!knownSet.has(field)) {
      knownSet.add(field);
      newlyUnlocked.push(label);
    }
  };

  if (reveal) {
    for (const f of reveal.unlockFields || []) {
      const labelMap: Record<NpcKnowledgeField, string> = {
        name: 'ชื่อจริง',
        appearance: 'รูปลักษณ์',
        race: 'เผ่าพันธุ์',
        role: 'บทบาทแท้จริง',
        traits: 'ลักษณะนิสัย',
        skills: 'สกิลเฉพาะตัว',
        stats: 'ค่าพลัง (Stats)',
        backstory: 'ภูมิหลัง',
        secret: 'ความลับ',
      };
      addField(f, labelMap[f] || f);
    }

    for (const tr of reveal.revealedTraits || []) {
      const clean = tr.trim();
      if (clean && !currentKp.revealedTraits.includes(clean)) {
        currentKp.revealedTraits.push(clean);
        addField('traits', 'ลักษณะนิสัย');
      }
    }

    for (const st of reveal.revealedStats || []) {
      if (!currentKp.revealedStats.includes(st)) {
        currentKp.revealedStats.push(st);
        addField('stats', `ค่า ${st.toUpperCase()}`);
      }
    }

    for (const sk of reveal.revealedSkills || []) {
      const clean = sk.trim();
      if (clean && !currentKp.revealedSkills.includes(clean)) {
        currentKp.revealedSkills.push(clean);
        addField('skills', 'สกิลเฉพาะตัว');
      }
    }
  }

  // Organic affinity milestone unlocks
  if (affinity >= 42) {
    addField('race', 'เผ่าพันธุ์');
    addField('role', 'บทบาทแท้จริง');
  }
  if (affinity >= 52 && member.personalityTraits?.length) {
    addField('traits', 'ลักษณะนิสัย');
    if (currentKp.revealedTraits.length === 0) {
      currentKp.revealedTraits.push(member.personalityTraits[0]);
    }
  }
  if (affinity >= 65 && member.skills?.length) {
    addField('skills', 'สกิลเฉพาะตัว');
    if (currentKp.revealedSkills.length === 0) {
      currentKp.revealedSkills.push(member.skills[0].name);
    }
  }
  if (affinity >= 72) {
    addField('stats', 'ค่าพลัง (Stats)');
    if (currentKp.revealedStats.length === 0) {
      currentKp.revealedStats = ['str', 'agi', 'int', 'cha', 'lck'];
    }
    if (member.backstory) {
      addField('backstory', 'ภูมิหลัง');
      currentKp.revealedBackstory = member.backstory;
    }
  }
  if (affinity >= 88 && member.secret) {
    addField('secret', 'ความลับ');
    currentKp.revealedSecret = member.secret;
  }

  if (knownSet.has('traits') && currentKp.revealedTraits.length === 0 && member.personalityTraits?.length) {
    currentKp.revealedTraits = [...member.personalityTraits];
  }
  if (knownSet.has('skills') && currentKp.revealedSkills.length === 0 && member.skills?.length) {
    currentKp.revealedSkills = member.skills.map((s) => s.name);
  }
  if (knownSet.has('stats') && currentKp.revealedStats.length === 0) {
    currentKp.revealedStats = ['str', 'agi', 'int', 'cha', 'lck'];
  }
  if (knownSet.has('backstory') && !currentKp.revealedBackstory && member.backstory) {
    currentKp.revealedBackstory = member.backstory;
  }
  if (knownSet.has('secret') && !currentKp.revealedSecret && member.secret) {
    currentKp.revealedSecret = member.secret;
  }

  currentKp.knownFields = Array.from(knownSet);
  currentKp.knowledgePercent = computeNpcKnowledgePercent(currentKp);

  const trustNotes = [...(member.trustNotes || [])];
  if (reveal?.detailNote?.trim() && !trustNotes.includes(reveal.detailNote.trim())) {
    trustNotes.push(reveal.detailNote.trim());
  }

  return {
    updated: {
      ...member,
      trustNotes,
      knowledgeProfile: currentKp,
    },
    newlyUnlocked,
  };
}

export function normalizeQuestEntry(raw: RpgQuest, turn = 1): RpgQuest {
  const milestones = Array.isArray(raw.milestones)
    ? raw.milestones.map((m, idx) => ({
        id: m.id || `ms-${idx}`,
        label: m.label,
        done: Boolean(m.done),
      }))
    : [];
  const doneCount = milestones.filter((m) => m.done).length;
  const progressPercent =
    raw.status === 'completed'
      ? 100
      : milestones.length > 0
        ? Math.round((doneCount / milestones.length) * 100)
        : raw.progressPercent ?? 0;

  return {
    ...raw,
    category: raw.category || 'personal',
    status: raw.status || 'active',
    milestones,
    progressPercent,
    originTurn: raw.originTurn || turn,
  };
}

export function applyDynamicQuestUpdates(
  existingQuests: RpgQuest[],
  updates: TurnQuestUpdateInput[] | undefined,
  turn: number,
): { quests: RpgQuest[]; changedTitles: string[] } {
  const list = existingQuests.map((q) => normalizeQuestEntry(q, turn));
  const changedTitles: string[] = [];

  if (!Array.isArray(updates) || updates.length === 0) {
    return { quests: list, changedTitles };
  }

  for (const qu of updates) {
    if (!qu || !qu.title?.trim()) continue;
    const cleanTitle = qu.title.trim();
    const idx = list.findIndex(
      (q) =>
        q.title.toLowerCase() === cleanTitle.toLowerCase() ||
        q.title.toLowerCase().includes(cleanTitle.toLowerCase()) ||
        cleanTitle.toLowerCase().includes(q.title.toLowerCase()),
    );

    if (idx >= 0) {
      const prev = list[idx];
      let nextMilestones = [...(prev.milestones || [])];

      for (const addLabel of qu.addMilestones || []) {
        const c = addLabel.trim();
        if (c && !nextMilestones.some((m) => m.label.toLowerCase() === c.toLowerCase())) {
          nextMilestones.push({
            id: `ms-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            label: c,
            done: false,
          });
        }
      }

      for (const compLabel of qu.completeMilestones || []) {
        const c = compLabel.trim().toLowerCase();
        if (!c) continue;
        let matched = false;
        nextMilestones = nextMilestones.map((m) => {
          if (m.label.toLowerCase().includes(c) || c.includes(m.label.toLowerCase())) {
            matched = true;
            return { ...m, done: true };
          }
          return m;
        });
        if (!matched) {
          nextMilestones.push({
            id: `ms-done-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            label: compLabel.trim(),
            done: true,
          });
        }
      }

      const nextStatus = qu.status || prev.status;
      if (nextStatus === 'completed') {
        nextMilestones = nextMilestones.map((m) => ({ ...m, done: true }));
      }

      const doneCount = nextMilestones.filter((m) => m.done).length;
      const progressPercent =
        nextStatus === 'completed'
          ? 100
          : nextMilestones.length > 0
            ? Math.round((doneCount / nextMilestones.length) * 100)
            : prev.progressPercent ?? 25;

      list[idx] = {
        ...prev,
        status: nextStatus,
        category: qu.category || prev.category || 'personal',
        description: qu.description?.trim() || prev.description,
        giverNpcName: qu.giverNpcName?.trim() || prev.giverNpcName,
        rewardSummary: qu.rewardSummary?.trim() || prev.rewardSummary,
        milestones: nextMilestones,
        progressPercent,
        lastUpdateNote: qu.updateNote?.trim() || prev.lastUpdateNote,
      };
      changedTitles.push(list[idx].title);
    } else {
      const initialMilestones = [
        ...(qu.addMilestones || []).map((label, mIdx) => ({
          id: `ms-${Date.now()}-${mIdx}`,
          label: label.trim(),
          done: false,
        })),
        ...(qu.completeMilestones || []).map((label, mIdx) => ({
          id: `ms-c-${Date.now()}-${mIdx}`,
          label: label.trim(),
          done: true,
        })),
      ].filter((m) => Boolean(m.label));

      const status = qu.status || 'active';
      const doneCount = initialMilestones.filter((m) => m.done).length;
      const progressPercent =
        status === 'completed'
          ? 100
          : initialMilestones.length > 0
            ? Math.round((doneCount / initialMilestones.length) * 100)
            : 10;

      list.unshift({
        id: `q-dyn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: cleanTitle,
        status,
        category: qu.category || (qu.giverNpcName ? 'npc_request' : 'personal'),
        description: qu.description?.trim(),
        giverNpcName: qu.giverNpcName?.trim(),
        milestones: initialMilestones,
        progressPercent,
        rewardSummary: qu.rewardSummary?.trim(),
        originTurn: turn,
        lastUpdateNote: qu.updateNote?.trim(),
      });
      changedTitles.push(cleanTitle);
    }
  }

  return { quests: list, changedTitles };
}

export function purchaseBagUpgrade(
  session: SessionState,
  bagId: string,
): { session: SessionState; ok: boolean; message: string } {
  const targetBag = BAG_TIER_CATALOG.find((b) => b.id === bagId);
  if (!targetBag) {
    return { session, ok: false, message: 'ไม่พบข้อมูลกระเป๋าที่เลือก' };
  }

  const currentSlots = session.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS;
  if (targetBag.slots <= currentSlots) {
    return {
      session,
      ok: false,
      message: `คุณมีกระเป๋าความจุ ${currentSlots} ช่องอยู่แล้ว`,
    };
  }

  const wallet = session.rpg.gold;
  if (wallet < targetBag.price) {
    return {
      session,
      ok: false,
      message: `เงินไม่พอซื้อ ${targetBag.name} (ต้องการ ${targetBag.price} · มี ${wallet})`,
    };
  }

  const nextWallet = wallet - targetBag.price;
  const baseEconomy = session.economy || buildInitialEconomy(session.world, nextWallet);
  const updatedEconomy = recalculateEconomyNetWorth(
    {
      ...baseEconomy,
      wallet: nextWallet,
      ledgerLogs: [
        {
          id: `led-bag-${Date.now()}`,
          turn: session.turn,
          type: 'trade' as const,
          label: `ซื้อกระเป๋า ${targetBag.name} (${targetBag.slots} ช่อง)`,
          amountDelta: -targetBag.price,
          balanceAfter: nextWallet,
        },
        ...baseEconomy.ledgerLogs,
      ].slice(0, 20),
    },
    session.politics,
  );

  return {
    ok: true,
    message: `อัปเกรดกระเป๋าเป็น "${targetBag.name}" (${targetBag.slots} ช่อง) สำเร็จ!`,
    session: {
      ...session,
      rpg: {
        ...session.rpg,
        gold: nextWallet,
        maxInventorySlots: targetBag.slots,
        equippedBagId: targetBag.id,
        equippedBagName: targetBag.name,
      },
      economy: updatedEconomy,
      memories: [
        ...session.memories,
        `ซื้อ ${targetBag.name} ขยายช่องเก็บสัมภาระเป็น ${targetBag.slots} ช่อง (-${targetBag.price})`,
      ],
    },
  };
}
