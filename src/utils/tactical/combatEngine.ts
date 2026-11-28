import type {
  CastMember,
  PartyMemberAssignment,
  PartyRole,
  RpgSkill,
  RpgStats,
  SessionState,
  SkillComboDefinition,
  TacticalCombatState,
  TacticalEnemyState,
  TurnResult,
} from '../../types';
import { computePerkModifiers } from '../achievements/perkEngine';
import { computeStrongholdBonuses } from '../crafting/craftingAndBaseEngine';
import { grantSkillMastery } from '../simulationEngine';

export interface EffectiveStatsSummary {
  stats: RpgStats;
  baseStats: RpgStats;
  gearBonuses: RpgStats;
  perkBonuses: RpgStats;
  strongholdBonuses: RpgStats;
  partyPowerBonus: number;
  maxHpBonus: number;
  maxMpBonus: number;
  combatPowerBonusPercent: number;
}

export function buildDefaultPartyLineup(
  protagonistName: string,
  cast: CastMember[] = [],
): PartyMemberAssignment[] {
  const members: PartyMemberAssignment[] = [
    {
      id: 'protagonist',
      name: protagonistName || 'ตัวเอก',
      role: 'striker',
      isProtagonist: true,
      bonusTag: 'Combo Leader (+12% DMG)',
    },
  ];
  const allies = cast.filter((c) => c.stance !== 'คู่แข่ง' && (c.affinity ?? 35) >= 25).slice(0, 3);
  const roles: PartyRole[] = ['vanguard', 'tactician', 'support'];
  const roleBonusTags: Record<PartyRole, string> = {
    vanguard: 'ลดความเสียหายเข้า -20% & เสริม Break',
    striker: 'เพิ่มพลังโจมตีผสาน +12%',
    tactician: 'เพิ่มโอกาสเจาะจุดอ่อน & ตรวจเบาะแส',
    support: 'ฟื้น MP +4 ต่อเทิร์นปะทะ & เสริมบัฟ',
  };

  allies.forEach((ally, idx) => {
    const role = roles[idx % roles.length];
    members.push({
      id: ally.id,
      name: ally.name,
      role,
      bonusTag: roleBonusTags[role],
    });
  });
  return members;
}

export function setPartyMemberRole(
  session: SessionState,
  memberId: string,
  role: PartyRole,
): SessionState {
  const lineup =
    Array.isArray(session.partyLineup) && session.partyLineup.length > 0
      ? [...session.partyLineup]
      : buildDefaultPartyLineup(session.world.protagonist.name, session.cast);

  const roleBonusTags: Record<PartyRole, string> = {
    vanguard: 'ลดความเสียหายเข้า -20% & เสริม Break',
    striker: 'เพิ่มพลังโจมตีผสาน +12%',
    tactician: 'เพิ่มโอกาสเจาะจุดอ่อน & ตรวจเบาะแส',
    support: 'ฟื้น MP +4 ต่อเทิร์นปะทะ & เสริมบัฟ',
  };

  return {
    ...session,
    partyLineup: lineup.map((m) =>
      m.id === memberId ? { ...m, role, bonusTag: roleBonusTags[role] } : m,
    ),
  };
}

export function computeEffectiveStats(session: SessionState): EffectiveStatsSummary {
  const baseStats: RpgStats = {
    str: session.rpg?.stats?.str ?? 10,
    agi: session.rpg?.stats?.agi ?? 10,
    int: session.rpg?.stats?.int ?? 10,
    cha: session.rpg?.stats?.cha ?? 10,
    lck: session.rpg?.stats?.lck ?? 10,
  };
  const gearBonuses: RpgStats = { str: 0, agi: 0, int: 0, cha: 0, lck: 0 };
  let maxHpBonus = 0;
  let maxMpBonus = 0;

  for (const gear of Object.values(session.equippedGear || {})) {
    if (!gear) continue;
    for (const k of ['str', 'agi', 'int', 'cha', 'lck'] as const) {
      gearBonuses[k] += gear.statBonuses?.[k] || 0;
    }
    maxHpBonus += gear.hpBonus || 0;
    maxMpBonus += gear.mpBonus || 0;
  }

  const perkMods = computePerkModifiers(session.equippedPerkIds || []);
  const baseMods = computeStrongholdBonuses(session.stronghold);

  const stats: RpgStats = {
    str: baseStats.str + gearBonuses.str + perkMods.statBonuses.str + baseMods.statBonuses.str,
    agi: baseStats.agi + gearBonuses.agi + perkMods.statBonuses.agi + baseMods.statBonuses.agi,
    int: baseStats.int + gearBonuses.int + perkMods.statBonuses.int + baseMods.statBonuses.int,
    cha: baseStats.cha + gearBonuses.cha + perkMods.statBonuses.cha + baseMods.statBonuses.cha,
    lck: baseStats.lck + gearBonuses.lck + perkMods.statBonuses.lck + baseMods.statBonuses.lck,
  };

  const partyLineup = session.partyLineup || [];
  const partyPowerBonus = Math.max(0, partyLineup.length - 1) * 8;

  return {
    stats,
    baseStats,
    gearBonuses,
    perkBonuses: perkMods.statBonuses,
    strongholdBonuses: baseMods.statBonuses,
    partyPowerBonus,
    maxHpBonus,
    maxMpBonus,
    combatPowerBonusPercent: perkMods.combatPowerBonusPercent,
  };
}

export function detectComboChain(
  selectedSkills: RpgSkill[],
  partyLineup: PartyMemberAssignment[] = [],
): SkillComboDefinition | null {
  if (selectedSkills.length < 2) return null;
  const distinctDomains = new Set(selectedSkills.map((s) => s.powerCategory || 'anime'));
  const hasAwakened = selectedSkills.some((s) => s.awakened || s.isCrossDiscipline);
  const strikerCount = partyLineup.filter((p) => p.role === 'striker').length;
  const tacticianCount = partyLineup.filter((p) => p.role === 'tactician').length;

  const baseMult = selectedSkills.length >= 3 ? 1.65 : 1.35;
  const crossBonus = distinctDomains.size >= 2 ? 0.15 : 0.05;
  const awakenedBonus = hasAwakened ? 0.1 : 0;
  const partyBonus = strikerCount * 0.05 + tacticianCount * 0.04;
  const multiplier = Number((baseMult + crossBonus + awakenedBonus + partyBonus).toFixed(2));
  const guardBreakBonus = selectedSkills.length * 14 + (distinctDomains.size >= 2 ? 12 : 4);

  const label =
    selectedSkills.length >= 3
      ? 'Trinity Resonance Chain'
      : distinctDomains.size >= 2
        ? 'Cross-Domain Combo Chain'
        : 'Twin Sync Burst';

  return {
    id: `combo-${selectedSkills.map((s) => s.id).join('-')}`,
    name: `${label}: ${selectedSkills.map((s) => s.name.split('(')[0].trim()).join(' → ')}`,
    skillNames: selectedSkills.map((s) => s.name),
    multiplier,
    guardBreakBonus,
    effectNote: `พลังคอมโบ ×${multiplier} · ทำลาย Guard +${guardBreakBonus}`,
  };
}

export function generateWorldEnemy(
  session: SessionState,
  hint?: TurnResult['tacticalEnemyHint'] | null,
): TacticalEnemyState {
  const currentNode = session.map?.nodes?.find((n) => n.id === session.map.currentNodeId);
  const danger = Math.max(1, Math.min(5, currentNode?.dangerLevel || (session.tension >= 65 ? 4 : 2)));
  const levelScale = Math.max(1, session.rpg.level);
  const maxHp = Math.round((58 + danger * 22) * (1 + (levelScale - 1) * 0.18));
  const maxGuard = Math.round(30 + danger * 14);
  const genreLower = (session.world?.genre || '').toLowerCase();

  const defaultName = hint?.name?.trim()
    ? hint.name.trim()
    : /(cyber|sci-fi|neon)/.test(genreLower)
      ? danger >= 4
        ? 'หน่วยจู่โจมไซเบอร์เนติก Alpha'
        : 'ทหารรับจ้างเงา (Syndicate Enforcer)'
      : /(murim|wuxia)/.test(genreLower)
        ? danger >= 4
          ? 'จอมยุทธ์พรรคมารชุดดำ'
          : 'มือสังหารเงาสำนักนอกรีต'
        : danger >= 4
          ? 'อัศวินทมิฬแห่งห้วงอเวจี'
          : 'นักรบกองโจรผู้เฝ้าด่าน';

  const weaknessCycle: Array<keyof RpgStats> = ['str', 'agi', 'int', 'cha'];
  const weaknessStat = hint?.weaknessStat || weaknessCycle[(session.turn + danger) % weaknessCycle.length];

  return {
    id: `enemy-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: defaultName,
    archetype: hint?.archetype || (danger >= 4 ? 'boss' : 'duelist'),
    hp: maxHp,
    maxHp,
    guard: maxGuard,
    maxGuard,
    attackPower: Math.round(8 + danger * 4 + levelScale * 1.5),
    weaknessStat,
    intentLabel: hint?.intentLabel || 'เตรียมจู่โจมประชิด (Heavy Strike)',
    rewardGold: 22 + danger * 12,
    rewardXp: 28 + danger * 14,
    lootItem: danger >= 3 ? 'แก่นพลังศัตรู (Enemy Core)' : 'ตราสัญลักษณ์กองโจร',
    broken: false,
  };
}

export function buildInitialTacticalState(session: SessionState): TacticalCombatState {
  const firstTwoSkills = (session.rpg?.skills || []).slice(0, 2).map((s) => s.id);
  return {
    active: false,
    round: 1,
    selectedSkillIds: firstTwoSkills,
    enemy: null,
    encounterId: undefined,
    encounterSource: undefined,
    combatRewardsTurn: session.turn || 1,
    encountersResolvedThisTurn: 0,
    rewardEligible: false,
    totalDamageDealt: 0,
    victoriesCount: 0,
  };
}

export function startTacticalEncounter(
  session: SessionState,
  source: 'ai_scene' | 'travel_ambush' | 'story_crisis',
  hint?: TurnResult['tacticalEnemyHint'] | null,
): SessionState {
  const prevTac = session.tacticalState || buildInitialTacticalState(session);
  const currentTurn = session.turn || 1;
  const sameTurn = (prevTac.combatRewardsTurn ?? 0) === currentTurn;
  const resolvedThisTurn = sameTurn ? prevTac.encountersResolvedThisTurn || 0 : 0;
  const rewardEligible = resolvedThisTurn < 2;
  const enemy = generateWorldEnemy(session, hint);
  const encounterId = `enc-${currentTurn}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  return {
    ...session,
    tacticalState: {
      ...prevTac,
      active: true,
      round: 1,
      selectedSkillIds:
        prevTac.selectedSkillIds && prevTac.selectedSkillIds.length > 0
          ? prevTac.selectedSkillIds
          : (session.rpg?.skills || []).slice(0, 2).map((s) => s.id),
      enemy,
      encounterId,
      encounterSource: source,
      combatRewardsTurn: currentTurn,
      encountersResolvedThisTurn: resolvedThisTurn,
      rewardEligible,
      lastClashSummary: `เผชิญหน้าศัตรู: ${enemy.name}${
        rewardEligible ? '' : ' (โควต้ารางวัลต่อเทิร์นเต็มแล้ว — ปะทะเพื่อเอาตัวรอด)'
      }`,
    },
  };
}

export function fleeTacticalCombat(session: SessionState): {
  ok: boolean;
  message: string;
  session: SessionState;
} {
  const baseTac = session.tacticalState || buildInitialTacticalState(session);
  if (!baseTac.active || !baseTac.enemy) {
    return {
      ok: false,
      message: 'ขณะนี้ไม่มีการปะทะที่ต้องถอนตัว',
      session,
    };
  }
  const enemyName = baseTac.enemy.name;
  const msg = `ถอนตัวออกจากการปะทะกับ ${enemyName} สำเร็จ`;
  return {
    ok: true,
    message: msg,
    session: {
      ...session,
      tacticalState: {
        ...baseTac,
        active: false,
        round: 1,
        enemy: null,
        encounterId: undefined,
        encounterSource: undefined,
        rewardEligible: false,
        lastClashSummary: msg,
      },
      memories: [...(session.memories || []), msg],
    },
  };
}

export function toggleTacticalSkillSelection(
  session: SessionState,
  skillId: string,
): SessionState {
  const baseTac = session.tacticalState || buildInitialTacticalState(session);
  const current = [...(baseTac.selectedSkillIds || [])];
  const exists = current.includes(skillId);
  const nextSelected = exists
    ? current.filter((id) => id !== skillId)
    : [...current.slice(-2), skillId];

  return {
    ...session,
    tacticalState: {
      ...baseTac,
      selectedSkillIds: nextSelected,
    },
  };
}

export function executeTacticalClash(
  session: SessionState,
  action: 'combo_strike' | 'break_guard' | 'defend_counter' = 'combo_strike',
): {
  ok: boolean;
  message: string;
  session: SessionState;
  victory: boolean;
  damageDealt: number;
  comboTriggered?: SkillComboDefinition | null;
} {
  const baseTac = session.tacticalState || buildInitialTacticalState(session);
  if (!baseTac.active || !baseTac.enemy) {
    return {
      ok: false,
      victory: false,
      damageDealt: 0,
      message: 'ขณะนี้ไม่มีศัตรูอยู่ในฉากปะทะ — ดำเนินเนื้อเรื่องหรือสำรวจพื้นที่เสี่ยงเพื่อเข้าสู่การต่อสู้จริง',
      session,
    };
  }
  const enemy = baseTac.enemy;
  const partyLineup =
    Array.isArray(session.partyLineup) && session.partyLineup.length > 0
      ? session.partyLineup
      : buildDefaultPartyLineup(session.world.protagonist.name, session.cast);

  const selectedSkills = (session.rpg.skills || []).filter((s) =>
    (baseTac.selectedSkillIds || []).includes(s.id),
  );
  const activeSkills =
    selectedSkills.length > 0 ? selectedSkills : (session.rpg.skills || []).slice(0, 1);

  const combo = action === 'combo_strike' ? detectComboChain(activeSkills, partyLineup) : null;
  const rawMpCost =
    action === 'defend_counter'
      ? 0
      : action === 'break_guard'
        ? 6
        : Math.max(4, activeSkills.reduce((sum, s) => sum + Math.round((s.mpCost || 8) * 0.65), 0));

  if (session.rpg.mp < rawMpCost) {
    return {
      ok: false,
      victory: false,
      damageDealt: 0,
      message: `MP ไม่เพียงพอ (ต้องการ ${rawMpCost} MP · ปัจจุบัน ${session.rpg.mp}) ลองใช้ "ตั้งรับและสวนกลับ" เพื่อฟื้น MP`,
      session,
    };
  }

  const eff = computeEffectiveStats(session);
  const primaryPower =
    Math.max(eff.stats.str, eff.stats.int, eff.stats.agi) +
    Math.floor(eff.stats[enemy.weaknessStat] * 0.45);
  const masteryAvg =
    activeSkills.reduce((sum, s) => sum + (s.masteryLevel || 1), 0) /
    Math.max(1, activeSkills.length);

  const baseDmg =
    action === 'defend_counter'
      ? Math.round(primaryPower * 0.9 + eff.stats.agi * 0.5)
      : action === 'break_guard'
        ? Math.round(primaryPower * 1.15 + masteryAvg * 4)
        : Math.round(primaryPower * 1.35 + masteryAvg * 6 + eff.partyPowerBonus);

  const perkMult = 1 + eff.combatPowerBonusPercent / 100;
  const comboMult = combo ? combo.multiplier : 1;
  const breakBonusMult = enemy.broken ? 1.45 : 1;
  const damageDealt = Math.max(8, Math.round(baseDmg * perkMult * comboMult * breakBonusMult));

  const guardDmg =
    action === 'break_guard'
      ? Math.round(28 + eff.stats.str * 0.9)
      : combo
        ? 18 + combo.guardBreakBonus
        : 14;

  const nextGuard = Math.max(0, enemy.guard - guardDmg);
  const nowBroken = enemy.broken || nextGuard === 0;
  const nextEnemyHp = Math.max(0, enemy.hp - damageDealt);
  const victory = nextEnemyHp === 0;

  // Support party member restores a bit of MP; defend_counter restores extra MP
  const supportCount = partyLineup.filter((p) => p.role === 'support').length;
  const vanguardCount = partyLineup.filter((p) => p.role === 'vanguard').length;
  const mpRecover = (action === 'defend_counter' ? 12 : 0) + supportCount * 4;

  // Counterattack if enemy survives and wasn't freshly guard-broken this clash
  const freshlyBroken = !enemy.broken && nowBroken;
  let playerDamageTaken = 0;
  if (!victory && !freshlyBroken) {
    const rawIncoming = enemy.attackPower;
    const defendMitigation = action === 'defend_counter' ? 0.55 : 0.9;
    const vanguardMitigation = Math.max(0.5, 1 - vanguardCount * 0.18 - eff.stats.agi * 0.01);
    playerDamageTaken = Math.max(2, Math.round(rawIncoming * defendMitigation * vanguardMitigation));
  }

  const nextHp = Math.max(1, Math.min(session.rpg.maxHp, session.rpg.hp - playerDamageTaken));
  const nextMp = Math.max(0, Math.min(session.rpg.maxMp, session.rpg.mp - rawMpCost + mpRecover));

  const currentTurn = session.turn || 1;
  const sameTurn = (baseTac.combatRewardsTurn ?? currentTurn) === currentTurn;
  const prevResolvedThisTurn = sameTurn ? baseTac.encountersResolvedThisTurn || 0 : 0;
  const canGrantRewards = baseTac.rewardEligible !== false && prevResolvedThisTurn < 2;

  // Grant skill mastery XP for skills chained in combat (respecting per-turn cap on mastery spam when cap reached)
  const trainedIds = new Set(activeSkills.map((s) => s.id));
  const bonusTrainXp = computeStrongholdBonuses(session.stronghold).bonusMasteryXp;
  const nextSkills =
    canGrantRewards
      ? session.rpg.skills.map((s) =>
          trainedIds.has(s.id)
            ? grantSkillMastery(s, (combo ? 32 : 20) + bonusTrainXp, { incrementUse: true }).skill
            : s,
        )
      : session.rpg.skills;

  let nextGold = session.rpg.gold;
  let nextXp = session.rpg.xp;
  let nextLevel = session.rpg.level;
  let nextUnspent = session.rpg.unspentPoints || 0;
  let nextXpToNext = session.rpg.xpToNext;
  let nextMaxHp = session.rpg.maxHp;
  let nextMaxMp = session.rpg.maxMp;
  const nextItems = [...session.items];
  let nextMap = session.map;

  if (victory) {
    if (canGrantRewards) {
      nextGold += enemy.rewardGold;
      nextXp += enemy.rewardXp;
      while (nextXp >= nextXpToNext) {
        nextXp -= nextXpToNext;
        nextLevel += 1;
        nextUnspent += 2;
        nextXpToNext = Math.round(nextXpToNext * 1.35);
        nextMaxHp += 15;
        nextMaxMp += 10;
      }
      if (
        enemy.lootItem &&
        !nextItems.includes(enemy.lootItem) &&
        nextItems.length < (session.rpg.maxInventorySlots || 8)
      ) {
        nextItems.push(enemy.lootItem);
      }
    }
    nextMap = {
      ...session.map,
      nodes: session.map.nodes.map((n) =>
        n.id === session.map.currentNodeId
          ? {
              ...n,
              isCleared: true,
              explorationState: n.explorationState === 'mastered' ? 'mastered' : 'charted',
            }
          : n,
      ),
    };
  }

  const summary = victory
    ? canGrantRewards
      ? `พิชิต ${enemy.name} ด้วยความเสียหาย ${damageDealt}${combo ? ` (${combo.name})` : ''}! ได้รับ +${enemy.rewardGold}G · +${enemy.rewardXp}XP`
      : `พิชิต ${enemy.name} ด้วยความเสียหาย ${damageDealt}${combo ? ` (${combo.name})` : ''}! (โควต้ารางวัลต่อเทิร์นเต็มแล้ว — ดำเนินเนื้อเรื่องต่อเพื่อรีเซ็ต)`
    : `${
        action === 'defend_counter'
          ? 'ตั้งรับและสวนกลับ'
          : action === 'break_guard'
            ? 'ทลาย Guard'
            : combo
              ? `คอมโบ ${combo.name}`
              : 'โจมตีประชิด'
      } ทำ ${damageDealt} DMG${freshlyBroken ? ' · GUARD BREAK!' : ''}${
        playerDamageTaken > 0 ? ` · รับสวนกลับ -${playerDamageTaken} HP` : ''
      }`;

  const nextCombatState: TacticalCombatState = victory
    ? {
        active: false,
        round: 1,
        selectedSkillIds: baseTac.selectedSkillIds,
        enemy: null,
        encounterId: undefined,
        encounterSource: undefined,
        combatRewardsTurn: currentTurn,
        encountersResolvedThisTurn: prevResolvedThisTurn + 1,
        lastVictoryTurn: currentTurn,
        rewardEligible: false,
        lastClashSummary: summary,
        lastComboName: combo?.name,
        totalDamageDealt: (baseTac.totalDamageDealt || 0) + damageDealt,
        victoriesCount: (baseTac.victoriesCount || 0) + 1,
      }
    : {
        ...baseTac,
        active: true,
        round: baseTac.round + 1,
        selectedSkillIds: baseTac.selectedSkillIds,
        enemy: {
          ...enemy,
          hp: nextEnemyHp,
          guard: nextGuard,
          broken: nowBroken,
          intentLabel: nowBroken ? 'เสียหลัก (Staggered)' : 'เตรียมโจมตีโต้กลับ',
        },
        lastClashSummary: summary,
        lastComboName: combo?.name,
        totalDamageDealt: (baseTac.totalDamageDealt || 0) + damageDealt,
        victoriesCount: baseTac.victoriesCount || 0,
      };

  return {
    ok: true,
    victory,
    damageDealt,
    comboTriggered: combo,
    message: summary,
    session: {
      ...session,
      rpg: {
        ...session.rpg,
        level: nextLevel,
        xp: nextXp,
        xpToNext: nextXpToNext,
        unspentPoints: nextUnspent,
        maxHp: nextMaxHp,
        hp: victory && nextLevel > session.rpg.level ? nextMaxHp : nextHp,
        maxMp: nextMaxMp,
        mp: victory && nextLevel > session.rpg.level ? nextMaxMp : nextMp,
        gold: nextGold,
        skills: nextSkills,
      },
      economy: session.economy ? { ...session.economy, wallet: nextGold } : session.economy,
      items: nextItems,
      map: nextMap,
      partyLineup,
      tacticalState: nextCombatState,
      memories: victory ? [...session.memories, summary] : session.memories,
    },
  };
}
