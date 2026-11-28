import type {
  BaseFacilityId,
  BaseFacilityState,
  CraftingRecipe,
  EquipmentSlot,
  GearItem,
  MapNode,
  RpgStats,
  SessionState,
  StrongholdState,
  WorldConfig,
} from '../../types';
import { computePerkModifiers } from '../achievements/perkEngine';
import { resolveSessionCoherence } from '../coherence/worldCoherenceEngine';
import { recalculateEconomyNetWorth } from '../simulationEngine';

export function getCoherentFacilityName(
  session: SessionState,
  facilityId: BaseFacilityId,
  fallbackName: string,
): string {
  const coherence = resolveSessionCoherence(session);
  return coherence.labels.facilityNames[facilityId] || fallbackName;
}

export function buildInitialStronghold(
  nodes: MapNode[] = [],
  world?: Pick<WorldConfig, 'title' | 'genre'>,
): StrongholdState {
  const homeNode =
    nodes.find((n) => n.type === 'hub' || n.type === 'sanctuary') || nodes[0];
  const nodeId = homeNode?.id || 'node-start';
  const nodeName = homeNode?.name || world?.title || 'ฐานบัญชาการหลัก';

  const facilities: BaseFacilityState[] = [
    {
      id: 'forge',
      name: 'โรงหลอมและแปรธาตุ (Arcane Forge)',
      level: 1,
      maxLevel: 5,
      bonusSummary: 'ปลดล็อกสูตรคราฟต์อาวุธ/เกราะ และลดต้นทุนคราฟต์ 5% ต่อระดับ',
      upgradeGoldCost: 45,
      materialQtyCost: 1,
    },
    {
      id: 'guildhall',
      name: 'หอการค้าและกิลด์ (Trade Guildhall)',
      level: 0,
      maxLevel: 5,
      bonusSummary: 'สร้างรายได้ปันผลปลอดภาษี +6G ต่อระดับทุก WorldTick',
      upgradeGoldCost: 40,
      materialQtyCost: 1,
    },
    {
      id: 'intel_bureau',
      name: 'สำนักข่าวกรอง (Intel Bureau)',
      level: 0,
      maxLevel: 5,
      bonusSummary: 'ช่วยค้นพบเบาะแสคดีและเปิดหมอกพื้นที่รอบฐานอัตโนมัติ',
      upgradeGoldCost: 50,
      materialQtyCost: 1,
    },
    {
      id: 'training_grounds',
      name: 'ลานฝึกยุทธ์ (Training Grounds)',
      level: 0,
      maxLevel: 5,
      bonusSummary: 'เพิ่ม STR/AGI +1 ต่อระดับในสนามรบและเพิ่ม Skill Mastery XP',
      upgradeGoldCost: 55,
      materialQtyCost: 1,
    },
    {
      id: 'infirmary',
      name: 'เรือนโอสถและฟื้นฟู (Sanctuary Infirmary)',
      level: 0,
      maxLevel: 5,
      bonusSummary: 'ฟื้นฟู HP/MP อัตโนมัติทุกเทิร์นและเวลาพักผ่อน',
      upgradeGoldCost: 40,
      materialQtyCost: 1,
    },
  ];

  return {
    name: `ที่มั่นแห่ง ${nodeName.split('—')[0].trim()}`,
    outpostNodeId: nodeId,
    outpostNodeName: nodeName,
    totalLevel: facilities.reduce((sum, f) => sum + f.level, 0),
    facilities,
  };
}

export function getFacilityLevel(stronghold: StrongholdState | undefined, id: BaseFacilityId): number {
  return stronghold?.facilities?.find((f) => f.id === id)?.level || 0;
}

export function computeStrongholdBonuses(stronghold?: StrongholdState): {
  statBonuses: RpgStats;
  craftingDiscountPercent: number;
  passiveGoldPerTick: number;
  passiveHealHp: number;
  passiveHealMp: number;
  intelDiscoveryPower: number;
  bonusMasteryXp: number;
} {
  const forgeLv = getFacilityLevel(stronghold, 'forge');
  const guildLv = getFacilityLevel(stronghold, 'guildhall');
  const intelLv = getFacilityLevel(stronghold, 'intel_bureau');
  const trainLv = getFacilityLevel(stronghold, 'training_grounds');
  const infLv = getFacilityLevel(stronghold, 'infirmary');

  return {
    statBonuses: {
      str: trainLv,
      agi: trainLv,
      int: intelLv,
      cha: guildLv,
      lck: Math.floor((intelLv + guildLv) / 2),
    },
    craftingDiscountPercent: Math.min(30, forgeLv * 5),
    passiveGoldPerTick: guildLv * 6,
    passiveHealHp: infLv * 6,
    passiveHealMp: infLv * 4,
    intelDiscoveryPower: intelLv,
    bonusMasteryXp: trainLv * 6,
  };
}

export function getCraftingRecipes(
  world?: Pick<WorldConfig, 'genre' | 'powerSystem'>,
  stronghold?: StrongholdState,
): CraftingRecipe[] {
  const genre = (world?.genre || '').toLowerCase();
  const isSciFi = /(cyber|sci-fi|neon|mecha)/.test(genre);
  const isWuxia = /(murim|wuxia|martial)/.test(genre);

  void stronghold;

  return [
    {
      id: 'recipe-iron-edge',
      name: isSciFi
        ? 'ดาบพลาสมา Monofilament'
        : isWuxia
          ? 'กระบี่เหล็กกล้าลมปราณ'
          : 'ดาบกล้าแสงจันทรา (Moonsteel Blade)',
      resultType: 'gear',
      gearSlot: 'weapon',
      rarity: 'Uncommon',
      requiredForgeLevel: 1,
      goldCost: 22,
      requiredCommodities: [{ commodityId: 'com-2', label: 'แร่/แก่นเวท', qty: 1 }],
      statBonuses: { str: 3, agi: 1 },
      traitLabel: 'คมดาบเจาะเกราะ (+Break)',
      description: 'อาวุธประจำกายที่ตีขึ้นอย่างประณีต ช่วยเพิ่มพลังโจมตีและการทำลาย Guard',
    },
    {
      id: 'recipe-warden-coat',
      name: isSciFi ? 'แจ็กเก็ตนาโนไฟเบอร์' : 'เสื้อคลุมผู้พิทักษ์รุ่งอรุณ',
      resultType: 'gear',
      gearSlot: 'armor',
      rarity: 'Uncommon',
      requiredForgeLevel: 1,
      goldCost: 20,
      requiredCommodities: [{ commodityId: 'com-1', label: 'เสบียง/วัตถุดิบ', qty: 1 }],
      statBonuses: { agi: 2 },
      hpBonus: 24,
      traitLabel: 'เกราะกันกระแทก',
      description: 'เครื่องป้องกันน้ำหนักเบา เพิ่ม Max HP และความคล่องตัวในสนามรบ',
    },
    {
      id: 'recipe-scholar-charm',
      name: 'จี้เข็มทิศปัญญา (Insight Charm)',
      resultType: 'gear',
      gearSlot: 'accessory',
      rarity: 'Rare',
      requiredForgeLevel: 1,
      goldCost: 28,
      requiredCommodities: [{ commodityId: 'com-2', label: 'แร่/แก่นเวท', qty: 1 }],
      statBonuses: { int: 3, lck: 2 },
      mpBonus: 18,
      traitLabel: 'ตาข่ายวิเคราะห์',
      description: 'เครื่องรางเสริมสมาธิ เพิ่ม Max MP, INT และ LCK สำหรับการสืบสวนและใช้สกิล',
    },
    {
      id: 'recipe-gift-bouquet',
      name: 'กล่องของขวัญอัญมณีแห่งคำมั่น',
      resultType: 'gift',
      rarity: 'Rare',
      requiredForgeLevel: 1,
      goldCost: 18,
      requiredCommodities: [{ commodityId: 'com-3', label: 'สินค้าหรูหรา', qty: 1 }],
      description: 'ของขวัญล้ำค่าสำหรับมอบให้ตัวละครใน Private Chat เพื่อเร่ง Trust & Romance',
    },
    {
      id: 'recipe-field-elixir',
      name: 'โอสถฟื้นพลังฉุกเฉิน (Lumen Elixir)',
      resultType: 'item',
      rarity: 'Common',
      requiredForgeLevel: 1,
      goldCost: 12,
      requiredCommodities: [{ commodityId: 'com-1', label: 'เสบียง/วัตถุดิบ', qty: 1 }],
      description: 'ไอเทมฟื้นฟู HP/MP ทันทีระหว่างการเดินทางหรือการปะทะ',
    },
    {
      id: 'recipe-astral-relic',
      name: isSciFi ? 'คอร์ประมวลผล Quantum Relic' : 'เรลิกผนึกดารา (Astral Seal)',
      resultType: 'gear',
      gearSlot: 'relic',
      rarity: 'Epic',
      requiredForgeLevel: 2,
      goldCost: 55,
      requiredCommodities: [
        { commodityId: 'com-2', label: 'แร่/แก่นเวท', qty: 2 },
        { commodityId: 'com-3', label: 'สินค้าหรูหรา', qty: 1 },
      ],
      statBonuses: { str: 2, agi: 2, int: 4, cha: 2, lck: 2 },
      hpBonus: 20,
      mpBonus: 25,
      traitLabel: 'Resonance Overdrive',
      description: 'โบราณวัตถุระดับ Epic ที่เร่งพลังผสานคอมโบและสกิลทุกสาย',
    },
  ];
}

const COMMODITY_REQ_CATEGORIES: Record<string, Array<'provision' | 'material' | 'arcane' | 'luxury' | 'contraband'>> = {
  'com-1': ['provision', 'material'],
  'com-2': ['arcane', 'material'],
  'com-3': ['luxury', 'contraband', 'arcane'],
};

export function findMatchingCommodity<T extends { id: string; name: string; category: string }>(
  commodities: T[],
  req: { commodityId: string; label: string },
): T | undefined {
  const byId = commodities.find((c) => c.id === req.commodityId);
  if (byId) return byId;
  const byName = commodities.find((c) => c.name.includes(req.label));
  if (byName) return byName;
  const cats = COMMODITY_REQ_CATEGORIES[req.commodityId] || ['material', 'provision'];
  for (const cat of cats) {
    const matched = commodities.find((c) => c.category === cat);
    if (matched) return matched;
  }
  return undefined;
}

export function computeCraftingCostGold(session: SessionState, baseGoldCost: number): number {
  const baseDiscount = computeStrongholdBonuses(session.stronghold).craftingDiscountPercent;
  const perkDiscount = computePerkModifiers(session.equippedPerkIds || []).tradeDiscountPercent;
  const totalDiscount = Math.min(45, baseDiscount + perkDiscount);
  return Math.max(4, Math.round(baseGoldCost * (1 - totalDiscount / 100)));
}

export function canCraftRecipe(
  session: SessionState,
  recipe: CraftingRecipe,
): { ok: boolean; reason?: string; finalGoldCost: number } {
  const forgeLv = getFacilityLevel(session.stronghold, 'forge');
  const finalGoldCost = computeCraftingCostGold(session, recipe.goldCost);
  if (forgeLv < recipe.requiredForgeLevel) {
    return {
      ok: false,
      reason: `ต้องอัปเกรดโรงหลอม (Forge) ถึง Lv.${recipe.requiredForgeLevel} ก่อน`,
      finalGoldCost,
    };
  }
  if (session.rpg.gold < finalGoldCost) {
    return {
      ok: false,
      reason: `ต้องใช้เงิน ${finalGoldCost} ${session.economy?.currencyName || 'G'}`,
      finalGoldCost,
    };
  }
  const commodities = session.economy?.tradeCommodities || [];
  for (const req of recipe.requiredCommodities) {
    const found = findMatchingCommodity(commodities, req);
    const held = found?.playerQty || 0;
    if (held < req.qty) {
      return {
        ok: false,
        reason: `ขาดวัตถุดิบ "${found?.name || req.label}" (มี ${held}/${req.qty})`,
        finalGoldCost,
      };
    }
  }
  return { ok: true, finalGoldCost };
}

export function craftRecipe(
  session: SessionState,
  recipeId: string,
): {
  ok: boolean;
  message: string;
  session: SessionState;
  craftedGear?: GearItem;
  craftedItemName?: string;
} {
  const recipes = getCraftingRecipes(session.world, session.stronghold);
  const recipe = recipes.find((r) => r.id === recipeId);
  if (!recipe) {
    return { ok: false, message: 'ไม่พบสูตรคราฟต์ที่เลือก', session };
  }

  const check = canCraftRecipe(session, recipe);
  if (!check.ok) {
    return { ok: false, message: check.reason || 'ไม่สามารถคราฟต์ได้', session };
  }

  const nextGold = Math.max(0, session.rpg.gold - check.finalGoldCost);
  const matchedDeductIds = new Map<string, number>();
  const currentCommodities = session.economy?.tradeCommodities || [];
  for (const req of recipe.requiredCommodities) {
    const matched = findMatchingCommodity(currentCommodities, req);
    if (matched) {
      matchedDeductIds.set(matched.id, (matchedDeductIds.get(matched.id) || 0) + req.qty);
    }
  }

  let nextEconomy = session.economy
    ? {
        ...session.economy,
        wallet: nextGold,
        tradeCommodities: session.economy.tradeCommodities.map((c) => {
          const deductQty = matchedDeductIds.get(c.id) || 0;
          return deductQty > 0 ? { ...c, playerQty: Math.max(0, c.playerQty - deductQty) } : c;
        }),
        ledgerLogs: [
          {
            id: `led-craft-${Date.now()}`,
            turn: session.turn,
            type: 'trade' as const,
            label: `คราฟต์ ${recipe.name}`,
            amountDelta: -check.finalGoldCost,
            balanceAfter: nextGold,
          },
          ...(session.economy.ledgerLogs || []),
        ].slice(0, 20),
      }
    : session.economy;

  if (nextEconomy) {
    nextEconomy = recalculateEconomyNetWorth(nextEconomy, session.politics);
  }

  if (recipe.resultType === 'gear' && recipe.gearSlot) {
    const newGear: GearItem = {
      id: `gear-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: recipe.name,
      slot: recipe.gearSlot,
      rarity: recipe.rarity,
      statBonuses: { ...(recipe.statBonuses || {}) },
      hpBonus: recipe.hpBonus || 0,
      mpBonus: recipe.mpBonus || 0,
      traitLabel: recipe.traitLabel,
      description: recipe.description,
      craftedAtTurn: session.turn,
      valueGold: Math.max(check.finalGoldCost + 12, Math.round(check.finalGoldCost * 1.4)),
    };

    const nextEquipped = { ...(session.equippedGear || {}) };
    const autoEquipped = !nextEquipped[newGear.slot];
    if (autoEquipped) {
      nextEquipped[newGear.slot] = newGear;
    }

    const nextMaxHp = session.rpg.maxHp + (autoEquipped ? newGear.hpBonus || 0 : 0);
    const nextMaxMp = session.rpg.maxMp + (autoEquipped ? newGear.mpBonus || 0 : 0);

    return {
      ok: true,
      craftedGear: newGear,
      message: autoEquipped
        ? `คราฟต์และสวมใส่ "${newGear.name}" เรียบร้อยแล้ว (-${check.finalGoldCost} G)`
        : `คราฟต์ "${newGear.name}" สำเร็จและเก็บเข้าคลังอุปกรณ์แล้ว (-${check.finalGoldCost} G)`,
      session: {
        ...session,
        rpg: {
          ...session.rpg,
          gold: nextGold,
          maxHp: nextMaxHp,
          hp: Math.min(nextMaxHp, session.rpg.hp + (autoEquipped ? newGear.hpBonus || 0 : 0)),
          maxMp: nextMaxMp,
          mp: Math.min(nextMaxMp, session.rpg.mp + (autoEquipped ? newGear.mpBonus || 0 : 0)),
        },
        economy: nextEconomy,
        gearInventory: autoEquipped
          ? [...(session.gearInventory || [])]
          : [newGear, ...(session.gearInventory || [])],
        equippedGear: nextEquipped,
        memories: [...session.memories, `หลอมสร้างอุปกรณ์ "${newGear.name}" ด้วยตนเอง`],
      },
    };
  }

  const maxSlots = session.rpg.maxInventorySlots || 8;
  if (session.items.length >= maxSlots) {
    return {
      ok: false,
      message: `กระเป๋าสัมภาระเต็ม (${session.items.length}/${maxSlots} ช่อง) กรุณาอัปเกรดกระเป๋าหรือเคลียร์ช่องก่อน`,
      session,
    };
  }

  return {
    ok: true,
    craftedItemName: recipe.name,
    message: `สร้าง "${recipe.name}" เข้ากระเป๋าสัมภาระแล้ว (-${check.finalGoldCost} G)`,
    session: {
      ...session,
      rpg: {
        ...session.rpg,
        gold: nextGold,
      },
      economy: nextEconomy,
      items: [...session.items, recipe.name],
      memories: [...session.memories, `สร้างไอเทม "${recipe.name}" ที่โรงหลอม`],
    },
  };
}

export function equipGearItem(
  session: SessionState,
  gearId: string,
): { ok: boolean; message: string; session: SessionState; equipped?: GearItem } {
  const inventory = [...(session.gearInventory || [])];
  const idx = inventory.findIndex((g) => g.id === gearId);
  if (idx === -1) {
    return { ok: false, message: 'ไม่พบอุปกรณ์ชิ้นนี้ในคลัง', session };
  }
  const target = inventory[idx];
  inventory.splice(idx, 1);

  const prevEquipped = session.equippedGear?.[target.slot];
  if (prevEquipped) {
    inventory.unshift(prevEquipped);
  }

  const hpDelta = (target.hpBonus || 0) - (prevEquipped?.hpBonus || 0);
  const mpDelta = (target.mpBonus || 0) - (prevEquipped?.mpBonus || 0);
  const nextMaxHp = Math.max(40, session.rpg.maxHp + hpDelta);
  const nextMaxMp = Math.max(20, session.rpg.maxMp + mpDelta);

  return {
    ok: true,
    equipped: target,
    message: `สวมใส่ "${target.name}" ในช่อง ${target.slot.toUpperCase()} แล้ว`,
    session: {
      ...session,
      rpg: {
        ...session.rpg,
        maxHp: nextMaxHp,
        hp: Math.min(nextMaxHp, Math.max(1, session.rpg.hp + Math.max(0, hpDelta))),
        maxMp: nextMaxMp,
        mp: Math.min(nextMaxMp, Math.max(0, session.rpg.mp + Math.max(0, mpDelta))),
      },
      gearInventory: inventory,
      equippedGear: {
        ...(session.equippedGear || {}),
        [target.slot]: target,
      },
    },
  };
}

export function unequipGearSlot(
  session: SessionState,
  slot: EquipmentSlot,
): { ok: boolean; message: string; session: SessionState } {
  const prevEquipped = session.equippedGear?.[slot];
  if (!prevEquipped) {
    return { ok: false, message: 'ไม่มีอุปกรณ์สวมใส่อยู่ในช่องนี้', session };
  }
  const nextEquipped = { ...(session.equippedGear || {}) };
  delete nextEquipped[slot];

  const nextMaxHp = Math.max(40, session.rpg.maxHp - (prevEquipped.hpBonus || 0));
  const nextMaxMp = Math.max(20, session.rpg.maxMp - (prevEquipped.mpBonus || 0));

  return {
    ok: true,
    message: `ถอด "${prevEquipped.name}" เก็บเข้าคลังอุปกรณ์แล้ว`,
    session: {
      ...session,
      rpg: {
        ...session.rpg,
        maxHp: nextMaxHp,
        hp: Math.min(nextMaxHp, session.rpg.hp),
        maxMp: nextMaxMp,
        mp: Math.min(nextMaxMp, session.rpg.mp),
      },
      gearInventory: [prevEquipped, ...(session.gearInventory || [])],
      equippedGear: nextEquipped,
    },
  };
}

export function upgradeBaseFacility(
  session: SessionState,
  facilityId: BaseFacilityId,
): { ok: boolean; message: string; session: SessionState; newLevel?: number; facilityName?: string } {
  const baseStronghold =
    session.stronghold || buildInitialStronghold(session.map?.nodes, session.world);
  const target = baseStronghold.facilities.find((f) => f.id === facilityId);
  if (!target) {
    return { ok: false, message: 'ไม่พบสิ่งปลูกสร้างที่เลือก', session };
  }
  if (target.level >= target.maxLevel) {
    return { ok: false, message: `${target.name} อยู่ที่ระดับสูงสุดแล้ว (Lv.${target.maxLevel})`, session };
  }

  const goldCost = target.upgradeGoldCost;
  if (session.rpg.gold < goldCost) {
    return {
      ok: false,
      message: `ต้องใช้เงิน ${goldCost} ${session.economy?.currencyName || 'G'} เพื่ออัปเกรด ${target.name}`,
      session,
    };
  }

  const nextLevel = target.level + 1;
  const nextGold = Math.max(0, session.rpg.gold - goldCost);
  const nextFacilities = baseStronghold.facilities.map((f) =>
    f.id === facilityId
      ? {
          ...f,
          level: nextLevel,
          upgradeGoldCost: Math.round(f.upgradeGoldCost * 1.45),
        }
      : f,
  );
  const nextTotalLevel = nextFacilities.reduce((s, f) => s + f.level, 0);

  const nextStronghold: StrongholdState = {
    ...baseStronghold,
    totalLevel: nextTotalLevel,
    facilities: nextFacilities,
    lastMaintenanceTurn: session.turn,
  };

  let nextEconomy = session.economy
    ? {
        ...session.economy,
        wallet: nextGold,
        ledgerLogs: [
          {
            id: `led-base-${Date.now()}`,
            turn: session.turn,
            type: 'investment' as const,
            label: `อัปเกรด ${target.name} Lv.${nextLevel}`,
            amountDelta: -goldCost,
            balanceAfter: nextGold,
          },
          ...(session.economy.ledgerLogs || []),
        ].slice(0, 20),
      }
    : session.economy;
  if (nextEconomy) {
    nextEconomy = recalculateEconomyNetWorth(nextEconomy, session.politics);
  }

  const nextMap = {
    ...session.map,
    nodes: (session.map?.nodes || []).map((n) =>
      n.id === nextStronghold.outpostNodeId ? { ...n, hasStrongholdOutpost: true } : n,
    ),
  };

  return {
    ok: true,
    newLevel: nextLevel,
    facilityName: target.name,
    message: `อัปเกรด ${target.name} ขึ้นเป็น Lv.${nextLevel} สำเร็จ! (-${goldCost} G)`,
    session: {
      ...session,
      rpg: {
        ...session.rpg,
        gold: nextGold,
      },
      economy: nextEconomy,
      stronghold: nextStronghold,
      map: nextMap,
      memories: [...session.memories, `พัฒนาฐานที่มั่น "${target.name}" สู่ระดับ ${nextLevel}`],
    },
  };
}

export function claimStrongholdOutpost(
  session: SessionState,
  nodeId: string,
): { ok: boolean; message: string; session: SessionState } {
  const node = session.map?.nodes.find((n) => n.id === nodeId);
  if (!node) {
    return { ok: false, message: 'ไม่พบพื้นที่บนแผนที่', session };
  }
  const canClaim = node.type === 'hub' || node.type === 'sanctuary' || Boolean(node.isCleared);
  if (!canClaim) {
    return {
      ok: false,
      message: `ต้องเคลียร์อันตรายของ "${node.name}" ให้เรียบร้อยก่อนตั้งฐานที่มั่น`,
      session,
    };
  }
  const baseStronghold =
    session.stronghold || buildInitialStronghold(session.map?.nodes, session.world);
  const nextStronghold: StrongholdState = {
    ...baseStronghold,
    name: `ที่มั่นแห่ง ${node.name.split('—')[0].trim()}`,
    outpostNodeId: node.id,
    outpostNodeName: node.name,
  };
  return {
    ok: true,
    message: `ตั้งฐานที่มั่น "${nextStronghold.name}" ณ ${node.name} สำเร็จ!`,
    session: {
      ...session,
      stronghold: nextStronghold,
      map: {
        ...session.map,
        nodes: session.map.nodes.map((n) => ({
          ...n,
          hasStrongholdOutpost: n.id === node.id ? true : n.hasStrongholdOutpost,
        })),
      },
    },
  };
}
