import type {
  BusinessSectorId,
  BusinessVenture,
  CastMember,
  EconomyState,
  KingdomDecreeEntry,
  KingdomDistrictType,
  KingdomState,
  PoliticalMarriageContract,
  PoliticalMarriageStatus,
  PoliticsState,
  SessionState,
  SovereignStartingPreset,
  StoryDomainEvent,
  TurnResult,
  WorldConfig,
  WorldEventLedgerEntry,
} from '../../types';
import { addFamilyMember, updateFamilyNode } from '../relationships/familyTreeEngine';
import { getRelationshipTier } from '../storyEngine';
import {
  collectUsedPortraitUrls,
  normalizeGenderOption,
  resolveUniqueCharacterPortrait,
} from '../voiceTone';
import { formatWorldClockThai } from '../worldClock/worldClock';
import { resolveSessionCoherence } from '../coherence/worldCoherenceEngine';

export interface SovereignPresetMeta {
  id: SovereignStartingPreset;
  label: string;
  shortLabel: string;
  description: string;
  sovereignRank: string;
  startingProsperity: number;
  startingMilitary: number;
  startingOrder: number;
  startingLegitimacy: number;
  startingTreasury: number;
  starterSector?: BusinessSectorId;
}

export const SOVEREIGN_STARTING_PRESETS: SovereignPresetMeta[] = [
  {
    id: 'wanderer',
    label: 'ผู้พเนจรอิสระ (ไต่เต้าจากศูนย์)',
    shortLabel: 'ผู้พเนจรอิสระ',
    description: 'เริ่มต้นแบบไร้สังกัด สามารถตั้งธุรกิจ สะสมชื่อเสียง หรือเข้าสู่วงการเมืองได้ตามจังหวะเรื่อง',
    sovereignRank: 'ผู้บุกเบิกอิสระ',
    startingProsperity: 22,
    startingMilitary: 18,
    startingOrder: 45,
    startingLegitimacy: 15,
    startingTreasury: 180,
  },
  {
    id: 'merchant_founder',
    label: 'พ่อค้าตั้งตัวและเจ้าสำนักพาณิชย์',
    shortLabel: 'พ่อค้าตั้งตัว',
    description: 'เริ่มพร้อมกิจการการค้าแรกเริ่ม เงินทุนหมุนเวียน และเครือข่ายคาราวานสำหรับขยายอำนาจเศรษฐกิจ',
    sovereignRank: 'นายห้างผู้ทรงอิทธิพล',
    startingProsperity: 48,
    startingMilitary: 24,
    startingOrder: 58,
    startingLegitimacy: 34,
    startingTreasury: 720,
    starterSector: 'merchant_caravan',
  },
  {
    id: 'noble_house',
    label: 'ขุนนางเจ้าแคว้นและราชสำนัก',
    shortLabel: 'ขุนนางเจ้าแคว้น',
    description: 'เริ่มต้นในฐานะผู้ครองแคว้นหรือทายาทตระกูลใหญ่ พร้อมคลังหลวง กองกำลัง และสิทธิ์เจรจาวิวาห์การเมือง',
    sovereignRank: 'ลอร์ดผู้ครองแคว้นชายแดน',
    startingProsperity: 52,
    startingMilitary: 54,
    startingOrder: 62,
    startingLegitimacy: 64,
    startingTreasury: 950,
    starterSector: 'noble_estate',
  },
  {
    id: 'secret_realm',
    label: 'ผู้สร้างอาณาจักรลับ / จอมทัพเอกราช',
    shortLabel: 'ผู้สร้างอาณาจักรลับ',
    description: 'ก่อตั้งฐานอำนาจและกองกำลังลับนอกสายตาราชสำนัก เพื่อยึดครองและสถาปนาอาณาจักรใหม่',
    sovereignRank: 'จ้าวป้อมปราการเอกราช',
    startingProsperity: 38,
    startingMilitary: 66,
    startingOrder: 52,
    startingLegitimacy: 42,
    startingTreasury: 640,
    starterSector: 'shadow_network',
  },
];

export interface BusinessSectorMeta {
  id: BusinessSectorId;
  label: string;
  description: string;
  setupCost: number;
  baseIncome: number;
  baseUpkeep: number;
  baseRisk: number;
}

export const BUSINESS_SECTOR_CATALOG: Record<BusinessSectorId, BusinessSectorMeta> = {
  guild_tavern: {
    id: 'guild_tavern',
    label: 'โรงเตี๊ยมและสำนักข่าวสารกิลด์',
    description: 'แหล่งรวมนักผจญภัย พ่อค้า และสายลับ ทำรายได้สม่ำเสมอพร้อมได้ยินข่าวลือในเมืองก่อนใคร',
    setupCost: 180,
    baseIncome: 65,
    baseUpkeep: 18,
    baseRisk: 14,
  },
  alchemy_lab: {
    id: 'alchemy_lab',
    label: 'โรงปรุงโอสถและเวชภัณฑ์เวท',
    description: 'ผลิตยาฟื้นฟู โอสถมานา และสารสกัดหายากขายให้กิลด์และกองทัพ',
    setupCost: 260,
    baseIncome: 92,
    baseUpkeep: 26,
    baseRisk: 20,
  },
  merchant_caravan: {
    id: 'merchant_caravan',
    label: 'กองคาราวานการค้าระหว่างเมือง',
    description: 'ขนส่งแร่มานาและสินค้าฟุ่มเฟือยเชื่อมเส้นทางการค้า ทำกำไรสูงเมื่อความสงบมั่นคง',
    setupCost: 300,
    baseIncome: 110,
    baseUpkeep: 34,
    baseRisk: 28,
  },
  arcane_forge: {
    id: 'arcane_forge',
    label: 'โรงตีศาสตราเวทและยุทโธปกรณ์',
    description: 'หลอมอาวุธ ชุดเกราะ และรูนสงคราม เสริมกำลังทหารของอาณาจักรไปพร้อมกับกำไร',
    setupCost: 340,
    baseIncome: 122,
    baseUpkeep: 38,
    baseRisk: 24,
  },
  noble_estate: {
    id: 'noble_estate',
    label: 'คฤหาสน์และที่ดินศักดินาเก็บภาษี',
    description: 'ครอบครองกรรมสิทธิ์ที่ดิน ไร่นา และเขตการค้า เพิ่มความชอบธรรมและรายได้มั่นคงระยะยาว',
    setupCost: 420,
    baseIncome: 145,
    baseUpkeep: 42,
    baseRisk: 12,
  },
  shadow_network: {
    id: 'shadow_network',
    label: 'เครือข่ายการค้ามืดและข่าวกรอง',
    description: 'ดำเนินธุรกิจใต้ดิน ข้อมูลลับ และตลาดมืด ผลตอบแทนสูงแต่มีความเสี่ยงทางการเมือง',
    setupCost: 280,
    baseIncome: 128,
    baseUpkeep: 36,
    baseRisk: 45,
  },
};

export interface KingdomDecreePreset {
  id: string;
  title: string;
  summary: string;
  cost: number;
  taxRateDelta: number;
  prosperityDelta: number;
  militaryDelta: number;
  orderDelta: number;
  legitimacyDelta: number;
}

export const KINGDOM_DECREE_CATALOG: KingdomDecreePreset[] = [
  {
    id: 'free_trade_charter',
    title: 'กฎบัตรเสรีการค้าและกิลด์',
    summary: 'ลดภาษีสินค้านำเข้าและคุ้มครองกองคาราวาน เพิ่มความเจริญรุ่งเรืองและรายได้ธุรกิจ',
    cost: 120,
    taxRateDelta: -2,
    prosperityDelta: 8,
    militaryDelta: 0,
    orderDelta: 4,
    legitimacyDelta: 5,
  },
  {
    id: 'royal_conscription',
    title: 'ประกาศเสริมกำลังป้อมปราการและองครักษ์',
    summary: 'ระดมทุนจัดตั้งหน่วยลาดตระเวนและฝึกกองอัศวิน เพิ่มอำนาจทางทหารและความสงบชายแดน',
    cost: 150,
    taxRateDelta: 1,
    prosperityDelta: -2,
    militaryDelta: 11,
    orderDelta: 7,
    legitimacyDelta: 4,
  },
  {
    id: 'civic_granary_relief',
    title: 'พระราชกฤษฎีกาคลังเสบียงและลดภาระราษฎร',
    summary: 'แจกจ่ายเสบียงและยกเว้นภาษีฉุกเฉิน ปลุกศรัทธาประชาชนและความชอบธรรมในการครองราชย์',
    cost: 140,
    taxRateDelta: -3,
    prosperityDelta: 5,
    militaryDelta: 0,
    orderDelta: 10,
    legitimacyDelta: 9,
  },
  {
    id: 'sovereign_war_tax',
    title: 'จัดเก็บภาษีพิเศษเพื่อคลังหลวง',
    summary: 'เร่งระดมทุนเข้าคลังอาณาจักรอย่างรวดเร็ว แลกกับแรงกดดันต่อความสงบของเมือง',
    cost: 0,
    taxRateDelta: 4,
    prosperityDelta: -4,
    militaryDelta: 3,
    orderDelta: -6,
    legitimacyDelta: -3,
  },
];

export const KINGDOM_DISTRICT_INFO: Record<
  KingdomDistrictType,
  { name: string; baseCost: number; effectSummary: string; deltas: Partial<Record<'prosperity' | 'military' | 'publicOrder' | 'royalLegitimacy', number>> }
> = {
  citadel_wall: {
    name: 'กำแพงป้อมปราการศิลา',
    baseCost: 220,
    effectSummary: 'เพิ่มความสงบและป้องกันการรุกรานของอสูรและกองทัพศัตรู',
    deltas: { military: 7, publicOrder: 6, royalLegitimacy: 3 },
  },
  trade_market: {
    name: 'จัตุรัสตลาดกลางและสมาคมพ่อค้า',
    baseCost: 200,
    effectSummary: 'ยกระดับการค้า เพิ่มความเจริญรุ่งเรืองและกำไรของกิจการทั้งหมด',
    deltas: { prosperity: 9, publicOrder: 3 },
  },
  mage_academy: {
    name: 'หอคอยปราชญ์และสถาบันอักขระ',
    baseCost: 260,
    effectSummary: 'สร้างบุคลากรเวทมนตร์และเสริมเกียรติภูมิของแคว้น',
    deltas: { prosperity: 6, military: 5, royalLegitimacy: 6 },
  },
  royal_barracks: {
    name: 'ค่ายฝึกอัศวินและกองลาดตระเวน',
    baseCost: 230,
    effectSummary: 'เสริมกำลังพลแนวหน้าและยกระดับความมั่นคง',
    deltas: { military: 10, publicOrder: 4 },
  },
  granary_farmland: {
    name: 'เขตเกษตรกรรมและคลังเสบียงหลวง',
    baseCost: 180,
    effectSummary: 'สร้างความมั่นคงทางอาหาร ลดโอกาสกบฏและโรคระบาด',
    deltas: { prosperity: 6, publicOrder: 8, royalLegitimacy: 4 },
  },
};

function clampMeter(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function getSovereignPresetMeta(presetId?: SovereignStartingPreset): SovereignPresetMeta {
  return (
    SOVEREIGN_STARTING_PRESETS.find((item) => item.id === presetId) || SOVEREIGN_STARTING_PRESETS[0]
  );
}

export function inferSovereignPresetFromWorld(world: WorldConfig): SovereignStartingPreset {
  if (world.sovereignPreset) return world.sovereignPreset;
  const roleText = (world.protagonist?.role || '').toLowerCase();
  const domainText = `${world.title} ${world.genre} ${(world.toneTags || []).join(' ')} ${world.economicSystem || ''}`.toLowerCase();
  if (/(ราชสำนัก|ดยุก|ขุนนาง|บัลลังก์|villainess|noble house|royal court)/.test(`${roleText} ${domainText}`)) {
    return 'noble_house';
  }
  if (/(พ่อค้า|นายห้าง|กิลด์มาสเตอร์|ผู้ประกอบการ|merchant|guild master|เศรษฐี)/.test(`${roleText} ${world.economicSystem || ''}`)) {
    return 'merchant_founder';
  }
  if (/(จอมทัพ|ผู้บัญชาการ|ราชาปีศาจ|จ้าวป้อม|dark lord|overlord)/.test(roleText)) {
    return 'secret_realm';
  }
  return 'wanderer';
}

export function computeSovereignRank(kingdom: Pick<KingdomState, 'prosperity' | 'military' | 'royalLegitimacy'>, ventureCount: number, marriageCount: number): string {
  const powerScore =
    kingdom.prosperity * 0.35 +
    kingdom.military * 0.3 +
    kingdom.royalLegitimacy * 0.35 +
    ventureCount * 4 +
    marriageCount * 6;
  if (powerScore >= 92) return 'จักรพรรดิผู้ทรงอำนาจ (Sovereign Emperor)';
  if (powerScore >= 76) return 'ราชา / จอมทัพผู้ครองแผ่นดิน';
  if (powerScore >= 60) return 'อาร์ชดยุก / ประมุขสภาพันธมิตร';
  if (powerScore >= 44) return 'ลอร์ดเจ้าแคว้นและเจ้าสำนักพาณิชย์';
  if (powerScore >= 28) return 'นายห้าง / ขุนนางผู้ตั้งตัว';
  return 'ผู้บุกเบิกอิสระ';
}

export function buildInitialKingdomState(world: WorldConfig): KingdomState {
  const presetId = inferSovereignPresetFromWorld(world);
  const preset = getSovereignPresetMeta(presetId);
  const realmName =
    world.location?.split('·')[0]?.trim() ||
    world.customLocations?.[0]?.name ||
    `ดินแดนแห่ง${world.title.slice(0, 24)}`;

  return {
    realmName,
    sovereignRank: preset.sovereignRank,
    prosperity: preset.startingProsperity,
    military: preset.startingMilitary,
    publicOrder: preset.startingOrder,
    royalLegitimacy: preset.startingLegitimacy,
    treasury: preset.startingTreasury,
    taxRatePercent: presetId === 'merchant_founder' ? 8 : 12,
    districts: (Object.keys(KINGDOM_DISTRICT_INFO) as KingdomDistrictType[]).map((type) => ({
      id: `dist-${type}`,
      type,
      name: KINGDOM_DISTRICT_INFO[type].name,
      level: presetId === 'noble_house' && (type === 'citadel_wall' || type === 'trade_market') ? 1 : 0,
      effectSummary: KINGDOM_DISTRICT_INFO[type].effectSummary,
    })),
    activeDecrees: [],
  };
}

export function buildInitialVentures(world: WorldConfig): BusinessVenture[] {
  const presetId = inferSovereignPresetFromWorld(world);
  const preset = getSovereignPresetMeta(presetId);
  if (!preset.starterSector) return [];
  const meta = BUSINESS_SECTOR_CATALOG[preset.starterSector];
  const loc = world.location?.split('·')[0]?.trim() || 'เมืองหลวงเริ่มต้น';
  return [
    {
      id: `venture-starter-${preset.starterSector}`,
      name:
        preset.starterSector === 'merchant_caravan'
          ? 'กองคาราวานดาวรุ่ง'
          : preset.starterSector === 'noble_estate'
            ? 'ที่ดินและคลังภาษีตระกูลหลัก'
            : 'เครือข่ายข่าวกรองและตลาดลับ',
      sector: preset.starterSector,
      locationName: loc,
      level: 1,
      upkeepPerTurn: meta.baseUpkeep,
      incomePerTurn: meta.baseIncome,
      riskLevel: meta.baseRisk,
      status: 'active',
      foundedTurn: 1,
      notes: 'กิจการตั้งต้นตามภูมิหลังเริ่มต้น',
    },
  ];
}

export function buildInitialMarriages(
  world: WorldConfig,
  cast: CastMember[] = [],
): PoliticalMarriageContract[] {
  const text = `${world.title} ${world.synopsis || ''} ${world.genre}`.toLowerCase();
  const primary = cast.find((c) => c.isPrimary) || cast[0];
  if (
    primary &&
    /(แต่งงาน|วิวาห์|คู่หมั้น|arranged marriage|villainess|ราชสำนัก)/.test(text)
  ) {
    return [
      {
        id: 'marriage-starter-1',
        partnerName: primary.name,
        partnerCastId: primary.id,
        partnerGender: normalizeGenderOption(primary.gender),
        houseOrFactionName: primary.clanAffiliation || 'ตระกูลขุนนางพันธมิตร',
        factionId: primary.affiliationFactionId,
        status: 'betrothed',
        allianceTerms: 'สัญญาหมั้นหมายเชื่อมอำนาจและคุ้มครองผลประโยชน์ร่วมกันในราชสำนัก',
        dowryOrTribute: 320,
        legitimacyGain: 12,
        formedAtTurn: 1,
        notes: 'พันธะการเมืองตั้งต้นของเรื่อง',
      },
    ];
  }
  return [];
}

export function ensureSovereignState(session: SessionState): {
  kingdom: KingdomState;
  ventures: BusinessVenture[];
  marriages: PoliticalMarriageContract[];
} {
  const kingdom = session.kingdom || buildInitialKingdomState(session.world);
  const ventures = Array.isArray(session.ventures) ? session.ventures : buildInitialVentures(session.world);
  const marriages = Array.isArray(session.marriages)
    ? session.marriages
    : buildInitialMarriages(session.world, session.cast);
  return { kingdom, ventures, marriages };
}

export function getVentureNetIncome(venture: BusinessVenture): number {
  const statusMultiplier =
    venture.status === 'booming' ? 1.25 : venture.status === 'strained' ? 0.7 : 1;
  return Math.round(venture.incomePerTurn * statusMultiplier - venture.upkeepPerTurn);
}

export function establishBusinessVenture(
  session: SessionState,
  input: {
    name: string;
    sector: BusinessSectorId;
    locationName?: string;
    managerNpcName?: string;
    useKingdomTreasury?: boolean;
  },
): {
  nextSession: SessionState;
  venture: BusinessVenture;
  summary: string;
  events: StoryDomainEvent[];
} {
  const meta = BUSINESS_SECTOR_CATALOG[input.sector];
  const current = ensureSovereignState(session);
  const wallet = session.economy?.wallet ?? session.rpg.gold;
  const availableBudget = input.useKingdomTreasury ? current.kingdom.treasury : wallet;

  if (availableBudget < meta.setupCost) {
    throw new Error(`เงินทุนไม่พอสำหรับก่อตั้งกิจการ (ต้องการ ${meta.setupCost})`);
  }

  const venture: BusinessVenture = {
    id: `venture-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: input.name.trim() || meta.label,
    sector: input.sector,
    locationName: input.locationName?.trim() || session.location,
    level: 1,
    upkeepPerTurn: meta.baseUpkeep,
    incomePerTurn: meta.baseIncome,
    riskLevel: meta.baseRisk,
    status: 'active',
    managerNpcName: input.managerNpcName?.trim() || undefined,
    foundedTurn: session.turn,
    notes: meta.description,
  };

  const nextKingdom: KingdomState = {
    ...current.kingdom,
    treasury: input.useKingdomTreasury
      ? Math.max(0, current.kingdom.treasury - meta.setupCost)
      : current.kingdom.treasury,
    prosperity: clampMeter(current.kingdom.prosperity + 4),
    sovereignRank: computeSovereignRank(
      { ...current.kingdom, prosperity: clampMeter(current.kingdom.prosperity + 4) },
      current.ventures.length + 1,
      current.marriages.filter((m) => m.status === 'married' || m.status === 'betrothed').length,
    ),
  };

  const nextWallet = input.useKingdomTreasury ? wallet : Math.max(0, wallet - meta.setupCost);
  const nextEconomy: EconomyState | undefined = session.economy
    ? {
        ...session.economy,
        wallet: nextWallet,
        ledgerLogs: [
          {
            id: `led-biz-${Date.now()}`,
            turn: session.turn,
            type: 'investment' as const,
            label: `ก่อตั้งกิจการ: ${venture.name}`,
            amountDelta: input.useKingdomTreasury ? 0 : -meta.setupCost,
            balanceAfter: nextWallet,
          },
          ...(session.economy.ledgerLogs || []),
        ].slice(0, 30),
      }
    : undefined;

  const summary = `ก่อตั้งกิจการ "${venture.name}" (${meta.label}) ที่ ${venture.locationName} · รายได้สุทธิ +${getVentureNetIncome(venture)}/เทิร์น`;
  const clockLabel = session.worldClock ? formatWorldClockThai(session.worldClock) : `Turn ${session.turn}`;
  const ledgerEntry: WorldEventLedgerEntry = {
    id: `evt-biz-${Date.now()}`,
    title: `เปิดตัวกิจการใหม่: ${venture.name}`,
    summary,
    category: 'economic',
    severity: 'minor',
    turn: session.turn,
    worldTime: clockLabel,
    location: venture.locationName,
    involvedFactions: [],
    involvedCharacters: venture.managerNpcName ? [venture.managerNpcName] : [],
    consequences: [`ความเจริญรุ่งเรืองแคว้น +4`],
  };

  const events: StoryDomainEvent[] = [
    {
      id: `bus-evt-biz-${Date.now()}`,
      type: 'business_established',
      sourceSystem: 'sovereign',
      turn: session.turn,
      summary,
      payload: { ventureName: venture.name, sector: venture.sector, cost: meta.setupCost },
    },
  ];

  const nextSession: SessionState = {
    ...session,
    rpg: input.useKingdomTreasury ? session.rpg : { ...session.rpg, gold: nextWallet },
    economy: nextEconomy,
    kingdom: nextKingdom,
    ventures: [...current.ventures, venture],
    marriages: current.marriages,
    worldEventLedger: [ledgerEntry, ...(session.worldEventLedger || [])].slice(0, 40),
  };

  return { nextSession, venture, summary, events };
}

export function upgradeBusinessVenture(
  session: SessionState,
  ventureId: string,
): {
  nextSession: SessionState;
  venture: BusinessVenture;
  summary: string;
  events: StoryDomainEvent[];
} {
  const current = ensureSovereignState(session);
  const existing = current.ventures.find((v) => v.id === ventureId);
  if (!existing) throw new Error('ไม่พบกิจการที่ต้องการขยายขนาด');

  const meta = BUSINESS_SECTOR_CATALOG[existing.sector];
  const upgradeCost = Math.round(meta.setupCost * (0.75 + existing.level * 0.45));
  const wallet = session.economy?.wallet ?? session.rpg.gold;
  if (wallet < upgradeCost) {
    throw new Error(`เงินไม่พอสำหรับขยายกิจการ (ต้องการ ${upgradeCost})`);
  }

  const nextVenture: BusinessVenture = {
    ...existing,
    level: existing.level + 1,
    incomePerTurn: Math.round(existing.incomePerTurn * 1.38),
    upkeepPerTurn: Math.round(existing.upkeepPerTurn * 1.25),
    status: existing.level + 1 >= 3 ? 'booming' : 'active',
  };

  const nextWallet = wallet - upgradeCost;
  const nextKingdom: KingdomState = {
    ...current.kingdom,
    prosperity: clampMeter(current.kingdom.prosperity + 3),
  };

  const summary = `ขยายกิจการ "${nextVenture.name}" สู่ Lv.${nextVenture.level} · รายได้สุทธิ +${getVentureNetIncome(nextVenture)}/เทิร์น`;

  const nextSession: SessionState = {
    ...session,
    rpg: { ...session.rpg, gold: nextWallet },
    economy: session.economy
      ? {
          ...session.economy,
          wallet: nextWallet,
          ledgerLogs: [
            {
              id: `led-biz-up-${Date.now()}`,
              turn: session.turn,
              type: 'investment' as const,
              label: `ขยายกิจการ: ${nextVenture.name} Lv.${nextVenture.level}`,
              amountDelta: -upgradeCost,
              balanceAfter: nextWallet,
            },
            ...(session.economy.ledgerLogs || []),
          ].slice(0, 30),
        }
      : undefined,
    kingdom: nextKingdom,
    ventures: current.ventures.map((v) => (v.id === ventureId ? nextVenture : v)),
    marriages: current.marriages,
  };

  return {
    nextSession,
    venture: nextVenture,
    summary,
    events: [
      {
        id: `bus-evt-bizup-${Date.now()}`,
        type: 'business_established',
        sourceSystem: 'sovereign',
        turn: session.turn,
        summary,
        payload: { ventureId: nextVenture.id, level: nextVenture.level },
      },
    ],
  };
}

export function proposePoliticalMarriage(
  session: SessionState,
  input: {
    partnerName: string;
    partnerCastId?: string;
    partnerGender?: string;
    houseOrFactionName: string;
    factionId?: string;
    allianceTerms: string;
    dowryOrTribute?: number;
    status?: PoliticalMarriageStatus;
  },
): {
  nextSession: SessionState;
  contract: PoliticalMarriageContract;
  summary: string;
  events: StoryDomainEvent[];
} {
  const current = ensureSovereignState(session);
  const matchedCast =
    (input.partnerCastId && session.cast.find((c) => c.id === input.partnerCastId)) ||
    session.cast.find((c) => c.name.trim().toLowerCase() === input.partnerName.trim().toLowerCase());

  const partnerGender = normalizeGenderOption(input.partnerGender || matchedCast?.gender);
  const matchedFaction =
    (input.factionId && session.politics?.factions.find((f) => f.id === input.factionId)) ||
    session.politics?.factions.find((f) =>
      f.name.toLowerCase().includes(input.houseOrFactionName.trim().toLowerCase()),
    );

  const contract: PoliticalMarriageContract = {
    id: `marriage-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    partnerName: input.partnerName.trim() || matchedCast?.name || 'ทายาทตระกูลพันธมิตร',
    partnerCastId: matchedCast?.id,
    partnerGender,
    houseOrFactionName: input.houseOrFactionName.trim() || matchedFaction?.name || 'ตระกูลขุนนางพันธมิตร',
    factionId: matchedFaction?.id,
    status: input.status || 'proposed',
    allianceTerms: input.allianceTerms.trim() || 'สนธิสัญญาพันธมิตรทางการเมืองและการค้าร่วมระหว่างสองตระกูล',
    dowryOrTribute: Math.max(0, Math.round(input.dowryOrTribute ?? 280)),
    legitimacyGain: 10,
    formedAtTurn: session.turn,
  };

  let nextPolitics: PoliticsState | undefined = session.politics;
  if (nextPolitics && matchedFaction) {
    nextPolitics = {
      ...nextPolitics,
      factions: nextPolitics.factions.map((f) =>
        f.id === matchedFaction.id
          ? { ...f, playerStanding: Math.min(100, (f.playerStanding ?? 0) + 10) }
          : f,
      ),
    };
  }

  const summary = `ยื่นข้อเสนอวิวาห์การเมืองกับ "${contract.partnerName}" แห่ง ${contract.houseOrFactionName}`;
  const nextSession: SessionState = {
    ...session,
    politics: nextPolitics,
    kingdom: current.kingdom,
    ventures: current.ventures,
    marriages: [...current.marriages, contract],
  };

  return {
    nextSession,
    contract,
    summary,
    events: [
      {
        id: `bus-evt-marprop-${Date.now()}`,
        type: 'political_marriage_proposed',
        sourceSystem: 'sovereign',
        turn: session.turn,
        summary,
        payload: { contractId: contract.id, partnerName: contract.partnerName, house: contract.houseOrFactionName },
      },
    ],
  };
}

export function finalizePoliticalMarriage(
  session: SessionState,
  marriageId: string,
): {
  nextSession: SessionState;
  contract: PoliticalMarriageContract;
  summary: string;
  events: StoryDomainEvent[];
} {
  const current = ensureSovereignState(session);
  const existing = current.marriages.find((m) => m.id === marriageId);
  if (!existing) throw new Error('ไม่พบสัญญาวิวาห์การเมืองที่เลือก');

  const isAlreadyMarried = existing.status === 'married';
  const contract: PoliticalMarriageContract = {
    ...existing,
    status: 'married',
    isPrimarySpouse:
      existing.isPrimarySpouse ?? !current.marriages.some((m) => m.status === 'married' && m.isPrimarySpouse),
  };

  const nextMarriages = current.marriages.map((m) => (m.id === marriageId ? contract : m));

  // 1. Update CastMember or link existing cast member
  const matchedCast =
    (contract.partnerCastId && session.cast.find((c) => c.id === contract.partnerCastId)) ||
    session.cast.find((c) => c.name.trim().toLowerCase() === contract.partnerName.trim().toLowerCase());

  let nextCast = [...session.cast];
  let partnerCastId = matchedCast?.id;
  let partnerPortrait = matchedCast?.portraitUrl;

  if (matchedCast) {
    nextCast = nextCast.map((c) =>
      c.id === matchedCast.id
        ? {
            ...c,
            affinity: Math.min(100, (c.affinity ?? 50) + (isAlreadyMarried ? 0 : 18)),
            relationshipTier: getRelationshipTier(Math.min(100, (c.affinity ?? 50) + 18)),
            stance: 'คนรัก',
            familyRelationToPlayer: 'spouse',
            clanAffiliation: contract.houseOrFactionName,
            trustNotes: [
              ...c.trustNotes,
              `สมรสทางการเมืองแห่ง ${contract.houseOrFactionName} (Turn ${session.turn})`,
            ].slice(-6),
            relationshipDimensions: {
              ...(c.relationshipDimensions || {
                trust: 50,
                respect: 50,
                fear: 10,
                friendship: 50,
                romanticInterest: 45,
                loyalty: 55,
                suspicion: 15,
                rivalry: 10,
              }),
              loyalty: Math.min(100, (c.relationshipDimensions?.loyalty ?? 55) + 16),
              trust: Math.min(100, (c.relationshipDimensions?.trust ?? 50) + 12),
              romanticInterest: Math.min(100, (c.relationshipDimensions?.romanticInterest ?? 45) + 14),
            },
          }
        : c,
    );
  } else {
    const usedUrls = collectUsedPortraitUrls(session);
    const portraitRes = resolveUniqueCharacterPortrait({
      name: contract.partnerName,
      gender: contract.partnerGender,
      role: `คู่สมรสแห่ง ${contract.houseOrFactionName}`,
      genre: session.world.genre,
      excludeUrls: usedUrls,
      seed: contract.id,
    });
    partnerPortrait = portraitRes.url;
    const createdMember: CastMember = {
      id: `cast-spouse-${Date.now()}`,
      name: contract.partnerName,
      gender: contract.partnerGender,
      role: `คู่สมรสทางการเมือง · ${contract.houseOrFactionName}`,
      appearance: `สวมอาภรณ์ขุนนางสูงศักดิ์แห่ง ${contract.houseOrFactionName}`,
      mood: 'สง่างามและจับตามองพันธะ',
      affinity: 68,
      relationshipTier: getRelationshipTier(68),
      trustNotes: [`สมรสเพื่อพันธมิตรแห่ง ${contract.houseOrFactionName}`],
      stance: 'คนรัก',
      portraitUrl: partnerPortrait,
      ...(portraitRes.exhaustedCatalog ? { pendingAiPortrait: true } : {}),
      familyRelationToPlayer: 'spouse',
      clanAffiliation: contract.houseOrFactionName,
      affiliationFactionId: contract.factionId,
    };
    partnerCastId = createdMember.id;
    nextCast.push(createdMember);
  }

  // 2. Sync FamilyTreeState with spouse node & edge
  let nextFamilyTree = session.familyTree;
  if (nextFamilyTree) {
    const protagonistNode = nextFamilyTree.nodes.find((n) => n.isProtagonist) || nextFamilyTree.nodes[0];
    const existingFamNode = nextFamilyTree.nodes.find(
      (n) =>
        (partnerCastId && n.linkedCastId === partnerCastId) ||
        n.name.trim().toLowerCase() === contract.partnerName.trim().toLowerCase(),
    );
    if (existingFamNode) {
      nextFamilyTree = updateFamilyNode(nextFamilyTree, existingFamNode.id, {
        roleTitle: `คู่สมรส · ${contract.houseOrFactionName}`,
        clanName: contract.houseOrFactionName,
        bondStrength: Math.min(100, Math.max(existingFamNode.bondStrength, 78)),
      });
      if (protagonistNode && existingFamNode.id !== protagonistNode.id) {
        const hasSpouseEdge = nextFamilyTree.edges.some(
          (e) =>
            e.relationType === 'spouse' &&
            ((e.fromId === protagonistNode.id && e.toId === existingFamNode.id) ||
              (e.toId === protagonistNode.id && e.fromId === existingFamNode.id)),
        );
        if (!hasSpouseEdge) {
          const filteredEdges = nextFamilyTree.edges.filter(
            (e) =>
              !(
                (e.fromId === protagonistNode.id && e.toId === existingFamNode.id) ||
                (e.toId === protagonistNode.id && e.fromId === existingFamNode.id)
              ),
          );
          nextFamilyTree = {
            ...nextFamilyTree,
            edges: [
              ...filteredEdges,
              {
                id: `fedge-spouse-${Date.now()}`,
                fromId: protagonistNode.id,
                toId: existingFamNode.id,
                relationType: 'spouse',
                label: 'คู่สมรส',
                formedAtTurn: session.turn,
              },
            ],
          };
        }
      }
    } else {
      nextFamilyTree = addFamilyMember(
        nextFamilyTree,
        {
          name: contract.partnerName,
          gender: contract.partnerGender,
          roleTitle: `คู่สมรส · ${contract.houseOrFactionName}`,
          relationType: 'spouse',
          anchorNodeId: protagonistNode?.id,
          generationTier: 0,
          linkedCastId: partnerCastId,
          portraitUrl: partnerPortrait,
          clanName: contract.houseOrFactionName,
          bondStrength: 78,
          notes: contract.allianceTerms,
        },
        session.turn,
      );
    }
  }

  // 3. Sync PoliticsState playerStanding & Allied status
  let nextPolitics = session.politics;
  if (nextPolitics) {
    const targetFaction =
      (contract.factionId && nextPolitics.factions.find((f) => f.id === contract.factionId)) ||
      nextPolitics.factions.find((f) =>
        f.name.toLowerCase().includes(contract.houseOrFactionName.trim().toLowerCase()),
      );
    if (targetFaction) {
      nextPolitics = {
        ...nextPolitics,
        factions: nextPolitics.factions.map((f) =>
          f.id === targetFaction.id
            ? {
                ...f,
                playerStanding: Math.min(100, (f.playerStanding ?? 0) + (isAlreadyMarried ? 0 : 22)),
                diplomaticStatus: 'Allied',
              }
            : f,
        ),
        politicalEvents: [
          `วิวาห์การเมืองระหว่าง ${session.world.protagonist.name} และ ${contract.partnerName} (${contract.houseOrFactionName})`,
          ...(nextPolitics.politicalEvents || []),
        ].slice(0, 12),
      };
    }
  }

  // 4. Boost Kingdom Legitimacy & Treasury
  const treasuryBonus = isAlreadyMarried ? 0 : contract.dowryOrTribute;
  const nextKingdomBase: KingdomState = {
    ...current.kingdom,
    treasury: current.kingdom.treasury + treasuryBonus,
    royalLegitimacy: clampMeter(current.kingdom.royalLegitimacy + (isAlreadyMarried ? 0 : contract.legitimacyGain)),
    prosperity: clampMeter(current.kingdom.prosperity + (isAlreadyMarried ? 0 : 4)),
  };
  nextKingdomBase.sovereignRank = computeSovereignRank(
    nextKingdomBase,
    current.ventures.length,
    nextMarriages.filter((m) => m.status === 'married' || m.status === 'betrothed').length,
  );

  const summary = `บรรลุพิธีวิวาห์การเมืองกับ "${contract.partnerName}" แห่ง ${contract.houseOrFactionName} (+${treasuryBonus} คลังหลวง, ความชอบธรรม +${contract.legitimacyGain})`;
  const clockLabel = session.worldClock ? formatWorldClockThai(session.worldClock) : `Turn ${session.turn}`;
  const ledgerEntry: WorldEventLedgerEntry = {
    id: `evt-marriage-${Date.now()}`,
    title: `วิวาห์พันธมิตร: ${contract.partnerName}`,
    summary,
    category: 'political',
    severity: 'major',
    turn: session.turn,
    worldTime: clockLabel,
    location: session.location,
    involvedFactions: [contract.houseOrFactionName],
    involvedCharacters: [session.world.protagonist.name, contract.partnerName],
    consequences: [
      contract.allianceTerms,
      `ความชอบธรรมอาณาจักร +${contract.legitimacyGain}`,
    ],
  };

  const nextSession: SessionState = {
    ...session,
    cast: nextCast,
    familyTree: nextFamilyTree,
    politics: nextPolitics,
    kingdom: nextKingdomBase,
    ventures: current.ventures,
    marriages: nextMarriages.map((m) =>
      m.id === contract.id ? { ...m, partnerCastId } : m,
    ),
    worldEventLedger: [ledgerEntry, ...(session.worldEventLedger || [])].slice(0, 40),
  };

  return {
    nextSession,
    contract: { ...contract, partnerCastId },
    summary,
    events: [
      {
        id: `bus-evt-marfin-${Date.now()}`,
        type: 'political_marriage_finalized',
        sourceSystem: 'sovereign',
        turn: session.turn,
        summary,
        payload: {
          contractId: contract.id,
          partnerName: contract.partnerName,
          house: contract.houseOrFactionName,
          dowry: treasuryBonus,
        },
      },
    ],
  };
}

export function enactSovereignDecree(
  session: SessionState,
  decreeIdOrCustom:
    | string
    | {
        title: string;
        summary: string;
        cost?: number;
        taxRateDelta?: number;
        prosperityDelta?: number;
        militaryDelta?: number;
        orderDelta?: number;
        legitimacyDelta?: number;
      },
): {
  nextSession: SessionState;
  decree: KingdomDecreeEntry;
  summary: string;
  events: StoryDomainEvent[];
} {
  const current = ensureSovereignState(session);
  const preset =
    typeof decreeIdOrCustom === 'string'
      ? KINGDOM_DECREE_CATALOG.find((d) => d.id === decreeIdOrCustom)
      : null;

  const spec = preset ||
    (typeof decreeIdOrCustom === 'object'
      ? {
          id: `custom-${Date.now()}`,
          title: decreeIdOrCustom.title.trim() || 'พระราชกฤษฎีกาพิเศษ',
          summary: decreeIdOrCustom.summary.trim() || 'ปรับนโยบายการปกครองของแคว้น',
          cost: decreeIdOrCustom.cost ?? 100,
          taxRateDelta: decreeIdOrCustom.taxRateDelta ?? 0,
          prosperityDelta: decreeIdOrCustom.prosperityDelta ?? 4,
          militaryDelta: decreeIdOrCustom.militaryDelta ?? 3,
          orderDelta: decreeIdOrCustom.orderDelta ?? 4,
          legitimacyDelta: decreeIdOrCustom.legitimacyDelta ?? 4,
        }
      : KINGDOM_DECREE_CATALOG[0]);

  if (current.kingdom.treasury < spec.cost) {
    throw new Error(`งบคลังหลวงไม่พอสำหรับประกาศกฤษฎีกา (ต้องการ ${spec.cost})`);
  }

  const decree: KingdomDecreeEntry = {
    id: `decree-${spec.id}-${Date.now()}`,
    title: spec.title,
    summary: spec.summary,
    enactedTurn: session.turn,
    taxStanceImpact: spec.taxRateDelta,
    prosperityImpact: spec.prosperityDelta,
    orderImpact: spec.orderDelta,
  };

  const nextKingdom: KingdomState = {
    ...current.kingdom,
    treasury: current.kingdom.treasury - spec.cost,
    taxRatePercent: clampMeter(current.kingdom.taxRatePercent + spec.taxRateDelta, 2, 35),
    prosperity: clampMeter(current.kingdom.prosperity + spec.prosperityDelta),
    military: clampMeter(current.kingdom.military + spec.militaryDelta),
    publicOrder: clampMeter(current.kingdom.publicOrder + spec.orderDelta),
    royalLegitimacy: clampMeter(current.kingdom.royalLegitimacy + spec.legitimacyDelta),
    activeDecrees: [decree, ...current.kingdom.activeDecrees].slice(0, 8),
  };
  nextKingdom.sovereignRank = computeSovereignRank(
    nextKingdom,
    current.ventures.length,
    current.marriages.filter((m) => m.status === 'married' || m.status === 'betrothed').length,
  );

  const summary = `ประกาศ "${decree.title}" สำเร็จ (${decree.summary})`;
  const nextSession: SessionState = {
    ...session,
    kingdom: nextKingdom,
    ventures: current.ventures,
    marriages: current.marriages,
    economy: session.economy
      ? { ...session.economy, taxRatePercent: nextKingdom.taxRatePercent }
      : undefined,
  };

  return {
    nextSession,
    decree,
    summary,
    events: [
      {
        id: `bus-evt-decree-${Date.now()}`,
        type: 'kingdom_decree_enacted',
        sourceSystem: 'sovereign',
        turn: session.turn,
        summary,
        payload: { title: decree.title },
      },
    ],
  };
}

export function developKingdomDomain(
  session: SessionState,
  districtType: KingdomDistrictType,
): {
  nextSession: SessionState;
  summary: string;
  events: StoryDomainEvent[];
} {
  const current = ensureSovereignState(session);
  const info = KINGDOM_DISTRICT_INFO[districtType];
  const existingDistrict = current.kingdom.districts.find((d) => d.type === districtType) || {
    id: `dist-${districtType}`,
    type: districtType,
    name: info.name,
    level: 0,
    effectSummary: info.effectSummary,
  };

  const cost = Math.round(info.baseCost * (1 + existingDistrict.level * 0.4));
  if (current.kingdom.treasury < cost) {
    throw new Error(`คลังหลวงไม่พอสำหรับพัฒนา ${info.name} (ต้องการ ${cost})`);
  }

  const nextLevel = existingDistrict.level + 1;
  const nextDistricts = current.kingdom.districts.some((d) => d.type === districtType)
    ? current.kingdom.districts.map((d) =>
        d.type === districtType ? { ...d, level: nextLevel } : d,
      )
    : [...current.kingdom.districts, { ...existingDistrict, level: nextLevel }];

  const nextKingdom: KingdomState = {
    ...current.kingdom,
    treasury: current.kingdom.treasury - cost,
    prosperity: clampMeter(current.kingdom.prosperity + (info.deltas.prosperity || 0)),
    military: clampMeter(current.kingdom.military + (info.deltas.military || 0)),
    publicOrder: clampMeter(current.kingdom.publicOrder + (info.deltas.publicOrder || 0)),
    royalLegitimacy: clampMeter(current.kingdom.royalLegitimacy + (info.deltas.royalLegitimacy || 0)),
    districts: nextDistricts,
  };
  nextKingdom.sovereignRank = computeSovereignRank(
    nextKingdom,
    current.ventures.length,
    current.marriages.filter((m) => m.status === 'married' || m.status === 'betrothed').length,
  );

  const summary = `ก่อสร้าง/ยกระดับ "${info.name}" สู่ระดับ ${nextLevel} (-${cost} คลังหลวง)`;
  const nextSession: SessionState = {
    ...session,
    kingdom: nextKingdom,
    ventures: current.ventures,
    marriages: current.marriages,
  };

  return {
    nextSession,
    summary,
    events: [
      {
        id: `bus-evt-dev-${Date.now()}`,
        type: 'kingdom_developed',
        sourceSystem: 'sovereign',
        turn: session.turn,
        summary,
        payload: { districtType, level: nextLevel, cost },
      },
    ],
  };
}

export function applySovereignTurnUpdates(
  session: SessionState,
  turnResult: Partial<TurnResult>,
): SessionState {
  const current = ensureSovereignState(session);
  let nextKingdom: KingdomState = { ...current.kingdom };
  let nextVentures: BusinessVenture[] = [...current.ventures];
  let nextMarriages: PoliticalMarriageContract[] = [...current.marriages];
  let workingSession: SessionState = { ...session };

  // 1. Collect passive net income from active businesses
  const totalNetIncome = nextVentures.reduce((sum, venture) => sum + getVentureNetIncome(venture), 0);
  if (totalNetIncome !== 0) {
    const treasuryShare = Math.round(totalNetIncome * 0.45);
    const personalShare = totalNetIncome - treasuryShare;
    nextKingdom.treasury = Math.max(0, nextKingdom.treasury + treasuryShare);
    workingSession = {
      ...workingSession,
      rpg: {
        ...workingSession.rpg,
        gold: Math.max(0, workingSession.rpg.gold + personalShare),
      },
      economy: workingSession.economy
        ? {
            ...workingSession.economy,
            wallet: Math.max(0, workingSession.economy.wallet + personalShare),
          }
        : undefined,
    };
  }

  const coherence = resolveSessionCoherence(session);

  // 2. Apply AI kingdomDeltas (gated by authority/coherence so non-rulers don't receive arbitrary Crown rank/treasury)
  if (turnResult.kingdomDeltas) {
    const kd = turnResult.kingdomDeltas;
    const allowTreasuryDelta = coherence.canViewRoyalTreasury;
    const allowTitleMutation = coherence.canManageNobleHouse || coherence.canEnactRoyalDecrees;
    nextKingdom = {
      ...nextKingdom,
      prosperity: clampMeter(nextKingdom.prosperity + (kd.prosperityDelta || 0)),
      military: clampMeter(nextKingdom.military + (kd.militaryDelta || 0)),
      publicOrder: clampMeter(nextKingdom.publicOrder + (kd.publicOrderDelta || 0)),
      royalLegitimacy: clampMeter(nextKingdom.royalLegitimacy + (kd.royalLegitimacyDelta || 0)),
      treasury: allowTreasuryDelta
        ? Math.max(0, nextKingdom.treasury + (kd.treasuryDelta || 0))
        : nextKingdom.treasury,
      sovereignRank:
        allowTitleMutation && kd.sovereignRank?.trim()
          ? kd.sovereignRank.trim()
          : nextKingdom.sovereignRank,
      realmName:
        allowTitleMutation && kd.realmName?.trim() ? kd.realmName.trim() : nextKingdom.realmName,
    };
  }

  // 3. Apply AI businessUpdates
  if (Array.isArray(turnResult.businessUpdates)) {
    for (const upd of turnResult.businessUpdates) {
      if (!upd?.name?.trim()) continue;
      const idx = nextVentures.findIndex(
        (v) => v.name.trim().toLowerCase() === upd.name.trim().toLowerCase(),
      );
      if (idx >= 0) {
        const prev = nextVentures[idx];
        nextVentures[idx] = {
          ...prev,
          level: Math.max(1, prev.level + (upd.levelDelta || 0)),
          incomePerTurn: Math.max(15, prev.incomePerTurn + (upd.incomeDelta || 0)),
          status: upd.status || prev.status,
          notes: upd.note || prev.notes,
        };
      } else {
        const sector: BusinessSectorId =
          upd.sector && BUSINESS_SECTOR_CATALOG[upd.sector] ? upd.sector : 'guild_tavern';
        const meta = BUSINESS_SECTOR_CATALOG[sector];
        nextVentures.push({
          id: `venture-ai-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          name: upd.name.trim(),
          sector,
          locationName: upd.locationName?.trim() || workingSession.location,
          level: Math.max(1, 1 + (upd.levelDelta || 0)),
          upkeepPerTurn: meta.baseUpkeep,
          incomePerTurn: Math.max(20, meta.baseIncome + (upd.incomeDelta || 0)),
          riskLevel: meta.baseRisk,
          status: upd.status || 'active',
          foundedTurn: workingSession.turn,
          notes: upd.note || meta.description,
        });
      }
    }
  }

  workingSession = {
    ...workingSession,
    kingdom: nextKingdom,
    ventures: nextVentures,
    marriages: nextMarriages,
  };

  // 4. Apply AI marriageUpdates only when coherent with world/authority or already engaged
  if (
    Array.isArray(turnResult.marriageUpdates) &&
    (coherence.canPoliticalMarriage || nextMarriages.length > 0)
  ) {
    for (const upd of turnResult.marriageUpdates) {
      if (!upd?.partnerName?.trim()) continue;
      const existing = workingSession.marriages?.find(
        (m) => m.partnerName.trim().toLowerCase() === upd.partnerName.trim().toLowerCase(),
      );
      if (existing) {
        if (upd.status === 'married' && existing.status !== 'married') {
          workingSession = finalizePoliticalMarriage(workingSession, existing.id).nextSession;
        } else {
          workingSession = {
            ...workingSession,
            marriages: (workingSession.marriages || []).map((m) =>
              m.id === existing.id
                ? {
                    ...m,
                    status: upd.status,
                    allianceTerms: upd.allianceTerms || m.allianceTerms,
                    notes: upd.note || m.notes,
                  }
                : m,
            ),
          };
        }
      } else {
        const proposed = proposePoliticalMarriage(workingSession, {
          partnerName: upd.partnerName,
          partnerGender: upd.partnerGender,
          houseOrFactionName: upd.houseOrFactionName || 'ตระกูลขุนนางพันธมิตร',
          allianceTerms: upd.allianceTerms || 'พันธมิตรการเมืองจากเหตุการณ์ในเนื้อเรื่อง',
          dowryOrTribute: upd.dowryOrTribute ?? 250,
          status: upd.status,
        });
        workingSession = proposed.nextSession;
        if (upd.status === 'married') {
          workingSession = finalizePoliticalMarriage(workingSession, proposed.contract.id).nextSession;
        }
      }
    }
  }

  const finalKingdom = workingSession.kingdom || nextKingdom;
  const finalVentures = workingSession.ventures || nextVentures;
  const finalMarriages = workingSession.marriages || nextMarriages;
  finalKingdom.sovereignRank = computeSovereignRank(
    finalKingdom,
    finalVentures.length,
    finalMarriages.filter((m) => m.status === 'married' || m.status === 'betrothed').length,
  );

  return {
    ...workingSession,
    kingdom: finalKingdom,
    ventures: finalVentures,
    marriages: finalMarriages,
  };
}

export function buildSovereignDirectorBlock(session: SessionState): string {
  const { kingdom, ventures, marriages } = ensureSovereignState(session);
  const coherence = resolveSessionCoherence(session);
  const netBizIncome = ventures.reduce((sum, v) => sum + getVentureNetIncome(v), 0);
  const ventureList =
    ventures.length > 0
      ? ventures.map((v) => `${v.name} (Lv.${v.level}, +${getVentureNetIncome(v)}/เทิร์น)`).join(', ')
      : 'ยังไม่มีกิจการ';
  const marriageList =
    marriages.length > 0
      ? marriages.map((m) => `${m.partnerName} แห่ง ${m.houseOrFactionName} [${m.status}]`).join(', ')
      : 'ยังไม่มีสัญญาพันธมิตร';

  if (coherence.authorityTier === 'none_commoner') {
    return [
      `[Authority & Standing State — Non-Ruler Role]`,
      `- สถานะปัจจุบัน: "${session.world?.protagonist?.role || 'ผู้เริ่มต้นอิสระ'}" (Tier: ${coherence.authorityTier}) | เงินติดตัว ${session.rpg?.gold ?? 0}`,
      `- กิจการที่มี: ${ventureList}`,
      `- คำสั่งผู้กำกับ: ตัวเอกยังไม่ใช่ผู้ปกครองหรือขุนนาง ห้ามเขียนให้ตัวเอกสั่งการกองทัพหลวง ออกพระราชโองการ หรือเก็บภาษีแผ่นดิน หากต้องการตั้งกิจการหรือไต่เต้า ต้องดำเนินการทีละขั้นตามเหตุผลในเรื่อง`,
    ].join('\n');
  }

  return [
    `[Sovereign · Business · Political Marriage State (${coherence.authorityTier})]`,
    `- ฐานอำนาจ "${kingdom.realmName}" (${kingdom.sovereignRank}): ความเจริญ ${kingdom.prosperity}/100 | กำลัง ${kingdom.military}/100 | ความสงบ ${kingdom.publicOrder}/100 | ความชอบธรรม ${kingdom.royalLegitimacy}/100 | ${coherence.labels.treasuryLabel} ${kingdom.treasury}`,
    `- ธุรกิจและเครือข่าย (${netBizIncome >= 0 ? `+${netBizIncome}` : netBizIncome}/เทิร์น): ${ventureList}`,
    coherence.canPoliticalMarriage
      ? `- ${coherence.labels.marriageSectionTitle}: ${marriageList}`
      : `- สถานะพันธมิตร: โลกนี้ไม่เน้นวิวาห์ราชสำนักยุคกลาง`,
    `- คำสั่งผู้กำกับ: ${
      coherence.canEnactRoyalDecrees
        ? 'ตัวเอกเป็นผู้ปกครองสูงสุด สามารถบริหารอาณาจักร ออกกฤษฎีกา ทำธุรกิจ และเจรจาวิวาห์การเมืองได้เต็มที่ผ่าน kingdomDeltas / businessUpdates / marriageUpdates'
        : 'ตัวเอกเป็นระดับผู้ประกอบการหรือหัวหน้ากลุ่ม/ตระกูล (ยังไม่ใช่องค์อธิปัตย์) สามารถทำธุรกิจและเจรจาพันธมิตรได้ตามจริง แต่ห้ามออกพระราชโองการระดับราชาจนกว่าจะเลื่อนขั้นสำเร็จ'
    }`,
  ].join('\n');
}
