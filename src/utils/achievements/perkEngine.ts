import type {
  AchievementCategory,
  AchievementEntry,
  AchievementPerk,
  RpgStats,
  SessionState,
} from '../../types';

export interface MasteryTrackProgress {
  id: string;
  label: string;
  domain: string;
  current: number;
  target: number;
  tier: number;
  summary: string;
}

export const ACHIEVEMENT_PERK_CATALOG: AchievementPerk[] = [
  {
    id: 'perk-silver-tongue',
    name: 'วาจาสะกดใจ (Chronicle Orator)',
    domain: 'dialogue',
    description: 'ปลดล็อกเมื่อมีความสำเร็จสายบทสนทนา: CHA +2 และเพิ่มโอกาสเปิดใจ NPC / เจรจา',
    statBonuses: { cha: 2 },
    clueBonusPercent: 10,
    requiredCategoryCount: 1,
  },
  {
    id: 'perk-combo-vanguard',
    name: 'คมดาบผสาน (Tactical Maestro)',
    domain: 'combat_mastery',
    description: 'ปลดล็อกเมื่อมีความสำเร็จสายต่อสู้: STR +2, AGI +1 และโบนัสพลังคอมโบ +15%',
    statBonuses: { str: 2, agi: 1 },
    combatPowerBonusPercent: 15,
    requiredCategoryCount: 1,
  },
  {
    id: 'perk-horizon-pathfinder',
    name: 'เนตรนักสำรวจ (Pathfinder Sight)',
    domain: 'exploration',
    description: 'ปลดล็อกเมื่อมีความสำเร็จสายสำรวจ: AGI +2, LCK +1 และเปิดเบาะแสจากแผนที่ดีขึ้น +15%',
    statBonuses: { agi: 2, lck: 1 },
    clueBonusPercent: 15,
    requiredCategoryCount: 1,
  },
  {
    id: 'perk-guild-patron',
    name: 'ตราประทับวานิช (Guild Charter)',
    domain: 'economy',
    description: 'ปลดล็อกเมื่อมีความสำเร็จสายเศรษฐกิจ: CHA +1, LCK +1 และลดราคาคราฟต์/การค้า 12%',
    statBonuses: { cha: 1, lck: 1 },
    tradeDiscountPercent: 12,
    requiredCategoryCount: 1,
  },
  {
    id: 'perk-shadow-diplomat',
    name: 'เงาแห่งสภา (Sovereign Envoy)',
    domain: 'politics',
    description: 'ปลดล็อกเมื่อมีความสำเร็จสายการเมือง: INT +2, CHA +1 และหนุนเบาะแสการสืบสวน +15%',
    statBonuses: { int: 2, cha: 1 },
    clueBonusPercent: 15,
    requiredCategoryCount: 1,
  },
  {
    id: 'perk-soul-resonance',
    name: 'พันธะประสานใจ (Bond Resonance)',
    domain: 'relationship',
    description: 'ปลดล็อกเมื่อมีความสำเร็จสายความสัมพันธ์: CHA +2 และโบนัสพลังทีมเมื่อสู้ร่วมกัน +10%',
    statBonuses: { cha: 2 },
    combatPowerBonusPercent: 10,
    requiredCategoryCount: 1,
  },
  {
    id: 'perk-akashic-witness',
    name: 'พยานแห่งบันทึกโลก (Akashic Keeper)',
    domain: 'chronicle',
    description: 'ปลดล็อกเมื่อมีความสำเร็จสายบันทึกโลก: ทุกสเตตัส +1 และโบนัสสืบสวน +20%',
    statBonuses: { str: 1, agi: 1, int: 1, cha: 1, lck: 1 },
    clueBonusPercent: 20,
    requiredCategoryCount: 1,
  },
];

export const MAX_EQUIPPED_PERK_SLOTS = 3;

export function getUnlockedAchievementPerks(achievements: AchievementEntry[]): AchievementPerk[] {
  const countsByCategory = new Map<AchievementCategory, number>();
  for (const ach of achievements || []) {
    countsByCategory.set(ach.category, (countsByCategory.get(ach.category) || 0) + 1);
  }
  const totalCount = (achievements || []).length;

  return ACHIEVEMENT_PERK_CATALOG.filter((perk) => {
    const catCount = countsByCategory.get(perk.domain) || 0;
    // Also allow unlocking perks through overall milestone accumulation (every 2 achievements unlocks additional domains)
    const totalThreshold = ACHIEVEMENT_PERK_CATALOG.indexOf(perk) * 2 + 2;
    return catCount >= perk.requiredCategoryCount || totalCount >= totalThreshold;
  });
}

export function computePerkModifiers(equippedPerkIds: string[] = []): {
  statBonuses: RpgStats;
  tradeDiscountPercent: number;
  clueBonusPercent: number;
  combatPowerBonusPercent: number;
} {
  const statBonuses: RpgStats = { str: 0, agi: 0, int: 0, cha: 0, lck: 0 };
  let tradeDiscountPercent = 0;
  let clueBonusPercent = 0;
  let combatPowerBonusPercent = 0;

  const activeSet = new Set(equippedPerkIds.slice(0, MAX_EQUIPPED_PERK_SLOTS));
  for (const perk of ACHIEVEMENT_PERK_CATALOG) {
    if (!activeSet.has(perk.id)) continue;
    for (const k of ['str', 'agi', 'int', 'cha', 'lck'] as const) {
      statBonuses[k] += perk.statBonuses[k] || 0;
    }
    tradeDiscountPercent += perk.tradeDiscountPercent || 0;
    clueBonusPercent += perk.clueBonusPercent || 0;
    combatPowerBonusPercent += perk.combatPowerBonusPercent || 0;
  }

  return {
    statBonuses,
    tradeDiscountPercent: Math.min(40, tradeDiscountPercent),
    clueBonusPercent,
    combatPowerBonusPercent,
  };
}

export function toggleEquipAchievementPerk(
  session: SessionState,
  perkId: string,
): { ok: boolean; session: SessionState; message: string } {
  const unlocked = getUnlockedAchievementPerks(session.achievements || []);
  const perk = unlocked.find((p) => p.id === perkId);
  if (!perk) {
    return {
      ok: false,
      session,
      message: 'ยังไม่ได้ปลดล็อก Perk นี้จากความสำเร็จที่เกี่ยวข้อง',
    };
  }

  const currentEquipped = Array.isArray(session.equippedPerkIds) ? [...session.equippedPerkIds] : [];
  if (currentEquipped.includes(perkId)) {
    const nextEquipped = currentEquipped.filter((id) => id !== perkId);
    return {
      ok: true,
      session: {
        ...session,
        equippedPerkIds: nextEquipped,
      },
      message: `ถอด Chronicle Perk "${perk.name}" แล้ว`,
    };
  }

  if (currentEquipped.length >= MAX_EQUIPPED_PERK_SLOTS) {
    return {
      ok: false,
      session,
      message: `ติดตั้ง Chronicle Perk ได้สูงสุด ${MAX_EQUIPPED_PERK_SLOTS} ช่อง กรุณาถอดอันเดิมออกก่อน`,
    };
  }

  return {
    ok: true,
    session: {
      ...session,
      equippedPerkIds: [...currentEquipped, perkId],
    },
    message: `ติดตั้ง Chronicle Perk "${perk.name}" แล้ว (${perk.description})`,
  };
}

export function computeMasteryTracks(session: SessionState): MasteryTrackProgress[] {
  const victories = session.tacticalState?.victoriesCount || 0;
  const gearCount = (session.gearInventory?.length || 0) + Object.keys(session.equippedGear || {}).length;
  const maxAffinity = Math.max(0, ...(session.cast || []).map((c) => c.affinity || 0));
  const chartedNodes = (session.map?.nodes || []).filter(
    (n) =>
      n.explorationState === 'charted' ||
      n.explorationState === 'mastered' ||
      (n.visitCount || 0) > 0,
  ).length;
  const netWorth = session.economy?.netWorth || session.rpg.gold || 0;
  const strongholdLevel = session.stronghold?.totalLevel || 1;
  const solvedCases = (session.investigationCases || []).filter((c) => c.status === 'solved').length;
  const totalClues = (session.investigationClues || []).length;

  const toTrack = (
    id: string,
    label: string,
    domain: string,
    current: number,
    steps: [number, number, number],
    summary: string,
  ): MasteryTrackProgress => {
    const tier = current >= steps[2] ? 3 : current >= steps[1] ? 2 : current >= steps[0] ? 1 : 0;
    const target = tier === 0 ? steps[0] : tier === 1 ? steps[1] : steps[2];
    return { id, label, domain, current, target, tier, summary };
  };

  return [
    toTrack('track-combat', 'เจ้าแห่งสมรภูมิ (Tactical Mastery)', 'เนื้อเรื่อง & Combat', victories, [1, 4, 8], `ชนะศึกรวม ${victories} ครั้ง`),
    toTrack('track-craft', 'ช่างศาสตราเอก (Artisan & Gear)', 'ตัวละคร & คราฟต์', gearCount, [2, 5, 10], `สะสม/คราฟต์อุปกรณ์ ${gearCount} ชิ้น`),
    toTrack('track-bond', 'สายใยชะตากรรม (Soul Bonds)', 'ความสัมพันธ์ & แชทส่วนตัว', maxAffinity, [50, 75, 95], `ความสัมพันธ์สูงสุด ${maxAffinity}%`),
    toTrack('track-explore', 'ผู้เบิกหมอกโลก (Atlas Explorer)', 'แผนที่โลก', chartedNodes, [2, 4, 7], `เปิดแผนที่แล้ว ${chartedNodes} แห่ง`),
    toTrack('track-stronghold', 'เจ้าผู้ครองฐานที่มั่น (Citadel Builder)', 'เศรษฐกิจ & ฐาน', strongholdLevel, [3, 8, 15], `ระดับฐานรวม Lv.${strongholdLevel} · ทรัพย์สิน ${netWorth}`),
    toTrack('track-investigate', 'นักสืบความจริง (Truth Seeker)', 'เหตุการณ์โลก & สืบสวน', totalClues + solvedCases * 3, [3, 7, 14], `เบาะแส ${totalClues} ชิ้น · คลี่คลาย ${solvedCases} คดี`),
  ];
}
