import { EMOTION_PROFILES, SCENE_BACKDROPS } from '../data/presets';
import {
  buildDefaultEndings,
  buildDefaultWorldMeters,
  resolveDungeonMindCheck,
} from './gameSystems';
import {
  buildEmotionalSuggestion,
  buildInitialEconomy,
  buildInitialPolitics,
  buildInitialRealmsAndNodes,
  normalizeSkill,
  normalizeSuggestedActions,
  recalculateEconomyNetWorth,
} from './simulationEngine';
import {
  inferDefaultVoiceTone,
  normalizeVoiceToneId,
  resolveCharacterAnimePortrait,
} from './voiceTone';
import { normalizeAdultProfile } from './adultContent';
import {
  buildCrossPowerSummary,
  buildStarterSkillsFromWorld,
} from './genrePowerEncyclopedia';
import {
  buildInitialHaremState,
  inferArchetypeFromVoiceAndTraits,
  normalizeHaremConfig,
} from './haremEngine';
import {
  BAG_TIER_CATALOG,
  DEFAULT_INVENTORY_SLOTS,
  STARTER_RACE_CATALOG,
  buildDefaultPersonalityProfile,
  buildInitialRaces,
  createDefaultStatMastery,
  generateNpcFullProfile,
  normalizeQuestEntry,
  normalizeStatMastery,
} from './dynamicRpgEngine';
import { buildInitialFamilyTree } from './relationships/familyTreeEngine';
import {
  buildInitialKingdomState,
  buildInitialMarriages,
  buildInitialVentures,
} from './sovereign/sovereignEngine';
import { normalizeGenderOption } from './voiceTone';
import type {
  CastMember,
  DynamicOpeningResult,
  EmotionKey,
  EpisodeSummary,
  MapNode,
  RpgState,
  SceneVisualKey,
  SessionState,
  SuggestedActionItem,
  TurnResult,
  TurnSnapshot,
  VoiceToneId,
  WorldConfig,
  WorldMapState,
} from '../types';
import {
  createInitialWorldClock,
  formatWorldClockThai,
  getTimeOfDayLabelThai,
} from './worldClock/worldClock';
import { enrichCastMember, initializeNpcToNpcRelationships } from './npcSimulation/npcEngine';
import { buildInitialStronghold } from './crafting/craftingAndBaseEngine';
import { buildInitialInvestigationState } from './investigation/investigationEngine';
import { buildDefaultPartyLineup, buildInitialTacticalState } from './tactical/combatEngine';
import { normalizeNodeExplorationState } from './map/travelEncounterEngine';

export function getRelationshipTier(affinity: number, recentEmotion?: EmotionKey): string {
  const clamped = Math.max(0, Math.min(100, affinity));
  if (clamped >= 80) {
    return recentEmotion === 'blush' || recentEmotion === 'warm'
      ? 'คู่ใจ & หวั่นไหว'
      : 'คู่หูร่วมเป็นร่วมตาย';
  }
  if (clamped >= 60) return 'สนิทสนม';
  if (clamped >= 40) return 'เริ่มไว้ใจ';
  if (clamped >= 20) return 'ระแวดระวัง';
  return 'คนแปลกหน้า';
}

export function resolveSceneBackdrop(
  sceneKey?: SceneVisualKey,
  world?: WorldConfig,
  locationText = '',
) {
  if (sceneKey && SCENE_BACKDROPS[sceneKey]) {
    return SCENE_BACKDROPS[sceneKey];
  }
  const combined = `${locationText} ${world?.location || ''} ${world?.genre || ''} ${world?.title || ''}`.toLowerCase();
  if (/(cyber|neon|ชิบุยะ|บาร์|2099|แฮก|sci-fi|ใต้ดิน|เทคโนโลยี|สลัม)/.test(combined)) {
    return SCENE_BACKDROPS.cyberpunk_bar;
  }
  if (/(palace|royal|กุหลาบ|ราชวัง|เต้นรำ|ขุนนาง|valtheria|political|คฤหาสน์|ปราสาท|บัลลังก์|ห้องโถง)/.test(combined)) {
    return SCENE_BACKDROPS.royal_palace;
  }
  if (/(rooftop|ดาดฟ้า|สถาบัน|ฮันเตอร์|hunter|academy|arcadia|หอคอย|สนามประลอง|โรงเรียน)/.test(combined)) {
    return SCENE_BACKDROPS.hunter_rooftop;
  }
  if (/(shrine|ศาลเจ้า|ป่าหมอก|วิญญาณ|forest|kodama|ดันเจี้ยน|dungeon|mystery|ถ้ำ|ซากปรัก|เขาวงกต|โบราณสถาน)/.test(combined)) {
    return SCENE_BACKDROPS.mystic_shrine;
  }
  if (world?.coverKey && SCENE_BACKDROPS[world.coverKey]) {
    return SCENE_BACKDROPS[world.coverKey];
  }
  return SCENE_BACKDROPS.isekai_plaza;
}

export function inferSceneKeyForLocation(
  locationText: string,
  nodeType?: MapNode['type'],
  world?: WorldConfig,
  explicitSceneKey?: SceneVisualKey | null,
): SceneVisualKey {
  if (explicitSceneKey && SCENE_BACKDROPS[explicitSceneKey]) {
    return explicitSceneKey;
  }
  const fromKeywords = resolveSceneBackdrop(undefined, world, locationText).key;
  if (fromKeywords !== (world?.coverKey || 'isekai_plaza')) {
    return fromKeywords;
  }
  if (nodeType === 'mystery' || nodeType === 'danger') {
    const g = (world?.genre || '').toLowerCase();
    if (/(cyber|sci-fi)/.test(g)) return 'cyberpunk_bar';
    if (/(academy|hunter)/.test(g)) return 'hunter_rooftop';
    if (/(political|romance|royal)/.test(g)) return 'royal_palace';
    return 'mystic_shrine';
  }
  if (nodeType === 'sanctuary') {
    const g = (world?.genre || '').toLowerCase();
    if (/(political|romance|royal)/.test(g)) return 'royal_palace';
    return 'mystic_shrine';
  }
  return fromKeywords;
}

export function computeAutoNodeCoordinates(existingNodes: MapNode[]): { x: number; y: number } {
  const idx = existingNodes.length;
  const angle = (idx * 1.45) % (Math.PI * 2);
  const radius = 84 + (idx % 3) * 32;
  const candidateX = Math.max(46, Math.min(274, Math.round(160 + Math.cos(angle) * radius)));
  const candidateY = Math.max(38, Math.min(202, Math.round(120 + Math.sin(angle) * (radius * 0.65))));
  const tooClose = existingNodes.some(
    (n) => Math.hypot(n.x - candidateX, n.y - candidateY) < 34,
  );
  if (!tooClose) return { x: candidateX, y: candidateY };
  const shiftedAngle = angle + 0.55;
  return {
    x: Math.max(46, Math.min(274, Math.round(160 + Math.cos(shiftedAngle) * (radius + 14)))),
    y: Math.max(38, Math.min(202, Math.round(120 + Math.sin(shiftedAngle) * ((radius + 14) * 0.65)))),
  };
}

export function syncMapWithTurnLocation({
  map,
  world,
  nextLocation,
  explicitSceneKey,
  mapNodeHint,
  turn,
  tension,
}: {
  map: WorldMapState;
  world: WorldConfig;
  nextLocation: string;
  explicitSceneKey?: SceneVisualKey | null;
  mapNodeHint?: {
    name: string;
    type: MapNode['type'];
    description?: string;
    dangerLevel?: number;
  } | null;
  turn: number;
  tension: number;
}): { map: WorldMapState; activeNode: MapNode; syncedSceneKey: SceneVisualKey } {
  const cleanLocBase = (nextLocation || '').split('—')[0].trim();
  const targetName = (mapNodeHint?.name || cleanLocBase || 'พื้นที่ใหม่').trim();
  const existingIdx = map.nodes.findIndex(
    (n) =>
      n.name.toLowerCase() === targetName.toLowerCase() ||
      (cleanLocBase.length >= 4 && n.name.toLowerCase().includes(cleanLocBase.toLowerCase())),
  );

  if (existingIdx >= 0) {
    const existing = map.nodes[existingIdx];
    const resolvedScene = inferSceneKeyForLocation(
      nextLocation || existing.name,
      existing.type,
      world,
      explicitSceneKey || existing.sceneKey,
    );
    const updatedNode: MapNode = {
      ...existing,
      sceneKey: resolvedScene,
      visitCount: (existing.visitCount || 1) + 1,
      explorationState: existing.explorationState === 'mastered' ? 'mastered' : 'charted',
      description: mapNodeHint?.description || existing.description,
    };
    const nextNodes = map.nodes.map((n, i) => (i === existingIdx ? updatedNode : n));
    const subFromLocation = updatedNode.subLocations?.find((s) =>
      (nextLocation || '').toLowerCase().includes(s.name.toLowerCase()),
    )?.id;
    const preserveCurrentSub =
      map.currentNodeId === updatedNode.id &&
      updatedNode.subLocations?.some((s) => s.id === map.currentSubLocationId)
        ? map.currentSubLocationId
        : undefined;
    return {
      map: {
        ...map,
        currentNodeId: updatedNode.id,
        currentSubLocationId:
          subFromLocation || preserveCurrentSub || updatedNode.subLocations?.[0]?.id || map.currentSubLocationId,
        nodes: nextNodes,
      },
      activeNode: updatedNode,
      syncedSceneKey: resolvedScene,
    };
  }

  const currentExistingNode = map.nodes.find((n) => n.id === map.currentNodeId) || map.nodes[0];
  const shouldCreateNewNode =
    Boolean(mapNodeHint?.name) ||
    (cleanLocBase.length > 0 &&
      cleanLocBase !== (currentExistingNode?.name || '').split('—')[0].trim());
  if (!shouldCreateNewNode && currentExistingNode) {
    const resolvedScene = inferSceneKeyForLocation(
      nextLocation || currentExistingNode.name,
      currentExistingNode.type,
      world,
      explicitSceneKey || currentExistingNode.sceneKey,
    );
    const updated = { ...currentExistingNode, sceneKey: resolvedScene };
    return {
      map: {
        ...map,
        nodes: map.nodes.map((n) => (n.id === updated.id ? updated : n)),
      },
      activeNode: updated,
      syncedSceneKey: resolvedScene,
    };
  }

  const coords = computeAutoNodeCoordinates(map.nodes);
  const inferredType: MapNode['type'] =
    mapNodeHint?.type ||
    (tension >= 70
      ? 'danger'
      : /(ปลอดภัย|ที่พัก|บ้าน|ศาล|วิหาร|ร้าน|บาร์)/.test(targetName)
        ? 'sanctuary'
        : /(เมือง|จัตุรัส|กิลด์|สถาบัน|ตลาด)/.test(targetName)
          ? 'hub'
          : 'mystery');
  const resolvedScene = inferSceneKeyForLocation(
    nextLocation || targetName,
    inferredType,
    world,
    explicitSceneKey,
  );
  const inferredIconKey =
    inferredType === 'danger'
      ? 'dungeon'
      : inferredType === 'sanctuary'
        ? 'shrine'
        : inferredType === 'hub'
          ? 'city'
          : 'landmark';
  const newNodeId = `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const defaultSubId = `sub-${newNodeId}-main`;
  const newNode: MapNode = {
    id: newNodeId,
    name: targetName,
    type: inferredType,
    x: coords.x,
    y: coords.y,
    connectedTo: map.currentNodeId ? [map.currentNodeId] : [],
    sceneKey: resolvedScene,
    description: mapNodeHint?.description || `พื้นที่ที่ค้นพบระหว่างเหตุการณ์: ${nextLocation}`,
    biome: SCENE_BACKDROPS[resolvedScene].label,
    realmId: currentExistingNode?.realmId || map.realms?.[0]?.id,
    kingdomName: currentExistingNode?.kingdomName || map.realms?.[0]?.name,
    iconKey: inferredIconKey,
    marketModifier: inferredType === 'hub' ? 1.0 : inferredType === 'danger' ? 1.18 : 1.05,
    dangerLevel:
      typeof mapNodeHint?.dangerLevel === 'number'
        ? Math.max(1, Math.min(5, mapNodeHint.dangerLevel))
        : inferredType === 'danger'
          ? 4
          : inferredType === 'mystery'
            ? 3
            : inferredType === 'hub'
              ? 2
              : 1,
    discoveredAtTurn: turn,
    visitCount: 1,
    isCleared: false,
    explorationState: 'charted',
    subLocations: [
      {
        id: defaultSubId,
        name: `เขตศูนย์กลาง ${targetName}`,
        iconKey: inferredIconKey,
        districtType: inferredType === 'hub' ? 'plaza' : inferredType === 'danger' ? 'dungeon' : 'shrine',
        description: mapNodeHint?.description || `จุดสำรวจหลักของ ${targetName}`,
        priceMultiplier: 1.0,
        npcNames: [],
        sceneKey: resolvedScene,
      },
    ],
  };

  return {
    map: {
      ...map,
      currentNodeId: newNodeId,
      currentSubLocationId: defaultSubId,
      nodes: [...map.nodes, newNode],
    },
    activeNode: newNode,
    syncedSceneKey: resolvedScene,
  };
}

export function detectEmotionFromText(text = '', mood = ''): { key: EmotionKey; label: string } {
  const combined = `${text} ${mood}`.toLowerCase();
  if (/(เขิน|หน้าแดง|หวั่นไหว|สบตา|หัวใจเต้น|แก้มแดง|blush)/.test(combined)) {
    return { key: 'blush', label: EMOTION_PROFILES.blush.label };
  }
  if (/(โกรธ|เดือด|ตึงเครียด|ขมวดคิ้ว|คำราม|กัดฟัน|angry)/.test(combined)) {
    return { key: 'angry', label: EMOTION_PROFILES.angry.label };
  }
  if (/(ดาบ|ปะทะ|พุ่ง|ต่อสู้|ยิง|หลบ|ระเบิด|โจมตี|action|วิกฤต)/.test(combined)) {
    return { key: 'action', label: EMOTION_PROFILES.action.label };
  }
  if (/(ตกใจ|ตะลึง|เบิกตา|ไม่จริง|ฉับพลัน|shock)/.test(combined)) {
    return { key: 'shock', label: EMOTION_PROFILES.shock.label };
  }
  if (/(เศร้า|น้ำตา|สูญเสีย|หดหู่|เงียบเหงา|sad)/.test(combined)) {
    return { key: 'sad', label: EMOTION_PROFILES.sad.label };
  }
  if (/(ยิ้มมุมปาก|เจ้าเล่ห์|หยั่งเชิง|หัวเราะเบา|ท้าทาย|smirk)/.test(combined)) {
    return { key: 'smirk', label: EMOTION_PROFILES.smirk.label };
  }
  if (/(ปริศนา|เงา|ลึกลับ|กระซิบ|ร่องรอย|สัญญาณ|mystery|ระแวดระวัง)/.test(combined)) {
    return { key: 'mystery', label: EMOTION_PROFILES.mystery.label };
  }
  if (/(ยิ้ม|อบอุ่น|อ่อนโยน|โล่งใจ|สงบ|ผ่อนคลาย|warm)/.test(combined)) {
    return { key: 'warm', label: EMOTION_PROFILES.warm.label };
  }
  return { key: 'neutral', label: EMOTION_PROFILES.neutral.label };
}

export function buildInitialRpgState(world: WorldConfig): RpgState {
  const genre = (world.genre || '').toLowerCase();
  const isAction = /(action|hunter|cyberpunk|isekai)/.test(genre);
  const isIntrigue = /(political|mystery|romance)/.test(genre);
  const powerTags = Array.isArray(world.powerTags) ? world.powerTags : [];
  const powerSummary = buildCrossPowerSummary(powerTags);
  const powerStarterSkills = buildStarterSkillsFromWorld(world);

  const baseStats = {
    str: (isAction ? 12 : 8) + (powerSummary.statBonuses.str || 0),
    agi: (isAction ? 11 : 10) + (powerSummary.statBonuses.agi || 0),
    int: (isIntrigue ? 13 : 10) + (powerSummary.statBonuses.int || 0),
    cha: (isIntrigue ? 12 : 9) + (powerSummary.statBonuses.cha || 0),
    lck: 10 + (powerSummary.statBonuses.lck || 0),
  };

  const baseSkills = [
    normalizeSkill({
      id: 'skill-sense',
      name: 'วิเคราะห์สถานการณ์',
      mpCost: 8,
      description: 'อ่านเจตนา จุดอ่อน และเบาะแสที่ซ่อนอยู่ในฉาก',
    }),
    normalizeSkill({
      id: 'skill-burst',
      name: isIntrigue ? 'วาจาพลิกเกม' : 'เร่งปฏิกิริยาฉับพลัน',
      mpCost: 15,
      description: isIntrigue
        ? 'โต้กลับด้วยตรรกะและแรงกดดันทางจิตวิทยา'
        : 'ปลดปล่อยพลังประจำตัวในเสี้ยววินาทีเพื่อชิงความได้เปรียบ',
    }),
  ];

  const mergedSkills = [...baseSkills];
  for (const pSkill of powerStarterSkills) {
    if (!mergedSkills.some((s) => s.name.toLowerCase() === pSkill.name.toLowerCase())) {
      mergedSkills.push(normalizeSkill(pSkill));
    }
  }

  return {
    level: 1,
    xp: 0,
    xpToNext: 100,
    hp: 100,
    maxHp: 100,
    mp: 60 + powerStarterSkills.length * 10,
    maxMp: 60 + powerStarterSkills.length * 10,
    gold: 25,
    unspentPoints: 0,
    stats: baseStats,
    statMastery: createDefaultStatMastery(),
    maxInventorySlots: DEFAULT_INVENTORY_SLOTS,
    equippedBagId: BAG_TIER_CATALOG[0].id,
    equippedBagName: BAG_TIER_CATALOG[0].name,
    skills: mergedSkills,
    quests: [
      normalizeQuestEntry(
        {
          id: 'quest-main-1',
          title: world.initialObjective || 'สำรวจเหตุการณ์ตรงหน้าและก้าวแรกในโลกนี้',
          status: 'active',
          category: 'personal',
          description: `เป้าหมายเริ่มต้นใน ${world.title} ที่จะแตกแขนงตามการตัดสินใจของคุณ`,
          milestones: [
            { id: 'ms-init-1', label: 'ประเมินสถานการณ์และพื้นที่เริ่มต้น', done: false },
            { id: 'ms-init-2', label: 'ตัดสินใจเลือกแนวทางของตนเอง', done: false },
          ],
          rewardSummary: 'XP และค่าประสบการณ์ทักษะตามสถานการณ์',
          originTurn: 1,
        },
        1,
      ),
    ],
    titles: [
      {
        id: 'title-init',
        name: 'ผู้เริ่มต้นเส้นทาง',
        description: `ก้าวแรกในโลก "${world.title}"`,
        bonusLabel: 'พร้อมปลุกพลัง System',
        unlockedAt: 'ARC 1 · EP.1',
      },
    ],
    activeTitleId: 'title-init',
  };
}

export function createSnapshot(session: SessionState, messageIndex: number): TurnSnapshot {
  return {
    id: `snap-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    messageIndex,
    turn: session.turn,
    arcNumber: session.arcNumber,
    episodeNumber: session.episodeNumber,
    turnsInEpisode: session.turnsInEpisode,
    location: session.location,
    objective: session.objective,
    mood: session.mood,
    tension: session.tension,
    sceneKey: session.sceneKey,
    sceneCgUrl: session.sceneCgUrl,
    portraitImages: session.portraitImages ? { ...session.portraitImages } : undefined,
    matureMode: Boolean(session.matureMode),
    adultProfile: session.adultProfile ? { ...session.adultProfile } : undefined,
    harem: session.harem
      ? {
          ...session.harem,
        }
      : undefined,
    activeSpotlightCastId: session.activeSpotlightCastId,
    protagonist: { ...session.world.protagonist },
    protagonistEmotion: session.protagonistEmotion || session.world.protagonist.currentEmotion || 'neutral',
    items: [...session.items],
    cast: session.cast.map((c) => ({
      ...c,
      trustNotes: [...(c.trustNotes || [])],
      knowledgeProfile: c.knowledgeProfile
        ? {
            ...c.knowledgeProfile,
            knownFields: [...c.knowledgeProfile.knownFields],
            revealedTraits: [...c.knowledgeProfile.revealedTraits],
            revealedStats: [...c.knowledgeProfile.revealedStats],
            revealedSkills: [...c.knowledgeProfile.revealedSkills],
          }
        : undefined,
    })),
    races: (session.races || []).map((r) => ({ ...r, traits: [...r.traits] })),
    memories: [...session.memories],
    memoryAnchors: (session.memoryAnchors || []).map((a) => ({ ...a })),
    worldMeters: (session.worldMeters || []).map((m) => ({ ...m })),
    lorebook: session.lorebook.map((l) => ({ ...l })),
    rpg: {
      ...session.rpg,
      stats: { ...session.rpg.stats },
      statMastery: normalizeStatMastery(session.rpg.statMastery),
      skills: session.rpg.skills.map((s) => ({
        ...s,
        evolutionRequirement: s.evolutionRequirement ? { ...s.evolutionRequirement } : undefined,
      })),
      quests: session.rpg.quests.map((q) => ({
        ...q,
        milestones: q.milestones ? q.milestones.map((m) => ({ ...m })) : undefined,
      })),
      titles: (session.rpg.titles || []).map((t) => ({ ...t })),
    },
    map: {
      currentNodeId: session.map.currentNodeId,
      currentSubLocationId: session.map.currentSubLocationId,
      realms: (session.map.realms || []).map((r) => ({ ...r })),
      nodes: session.map.nodes.map((n) => ({
        ...n,
        connectedTo: [...n.connectedTo],
        subLocations: n.subLocations ? n.subLocations.map((s) => ({ ...s, npcNames: [...(s.npcNames || [])] })) : undefined,
      })),
    },
    economy: session.economy
      ? {
          ...session.economy,
          tradeCommodities: session.economy.tradeCommodities.map((c) => ({ ...c })),
          investments: session.economy.investments.map((inv) => ({ ...inv })),
          ledgerLogs: (session.economy.ledgerLogs || []).map((l) => ({ ...l })),
        }
      : undefined,
    politics: session.politics
      ? {
          ...session.politics,
          factions: session.politics.factions.map((f) => ({ ...f })),
          activeEdicts: session.politics.activeEdicts.map((e) => ({
            ...e,
            restrictedSubTypes: [...(e.restrictedSubTypes || [])],
          })),
          politicalEvents: [...(session.politics.politicalEvents || [])],
        }
      : undefined,
    kingdom: session.kingdom
      ? {
          ...session.kingdom,
          districts: session.kingdom.districts.map((d) => ({ ...d })),
          activeDecrees: session.kingdom.activeDecrees.map((dec) => ({ ...dec })),
        }
      : undefined,
    ventures: (session.ventures || []).map((v) => ({ ...v })),
    marriages: (session.marriages || []).map((m) => ({ ...m })),
    achievements: (session.achievements || []).map((a) => ({ ...a })),
    affinityHistory: (session.affinityHistory || []).map((entry) => ({ ...entry })),
    worldClock: session.worldClock ? { ...session.worldClock } : undefined,
    worldEventLedger: (session.worldEventLedger || []).map((e) => ({ ...e })),
    consequenceFlags: (session.consequenceFlags || []).map((f) => ({ ...f })),
    storyBranches: (session.storyBranches || []).map((b) => ({ ...b })),
    familyTree: session.familyTree
      ? {
          ...session.familyTree,
          nodes: session.familyTree.nodes.map((n) => ({ ...n, traits: [...(n.traits || [])] })),
          edges: session.familyTree.edges.map((e) => ({ ...e })),
        }
      : undefined,
    eventBusLogs: (session.eventBusLogs || []).map((log) => ({
      ...log,
      cascades: [...(log.cascades || [])],
    })),
    gearInventory: (session.gearInventory || []).map((g) => ({ ...g, statBonuses: { ...g.statBonuses } })),
    equippedGear: session.equippedGear
      ? Object.fromEntries(
          Object.entries(session.equippedGear).map(([k, v]) => [
            k,
            v ? { ...v, statBonuses: { ...v.statBonuses } } : undefined,
          ]),
        )
      : {},
    partyLineup: (session.partyLineup || []).map((p) => ({ ...p })),
    tacticalState: session.tacticalState
      ? {
          ...session.tacticalState,
          selectedSkillIds: [...(session.tacticalState.selectedSkillIds || [])],
          enemy: session.tacticalState.enemy ? { ...session.tacticalState.enemy } : null,
        }
      : undefined,
    stronghold: session.stronghold
      ? {
          ...session.stronghold,
          facilities: session.stronghold.facilities.map((f) => ({ ...f })),
        }
      : undefined,
    investigationCases: (session.investigationCases || []).map((c) => ({ ...c, suspects: [...c.suspects] })),
    investigationClues: (session.investigationClues || []).map((cl) => ({ ...cl })),
    activeTravelEncounter: session.activeTravelEncounter
      ? { ...session.activeTravelEncounter, choices: session.activeTravelEncounter.choices.map((ch) => ({ ...ch })) }
      : null,
    npcDramaQueue: (session.npcDramaQueue || []).map((d) => ({
      ...d,
      involvedCastIds: [...d.involvedCastIds],
      involvedNames: [...d.involvedNames],
      choices: d.choices.map((ch) => ({ ...ch })),
    })),
    equippedPerkIds: [...(session.equippedPerkIds || [])],
    suggestedActions: Array.isArray(session.suggestedActions)
      ? session.suggestedActions.map((s) => ({ ...s }))
      : [],
  };
}

export function createInitialSession(world: WorldConfig): SessionState {
  const comp = world.hasCompanion !== false && world.companion ? world.companion : null;
  const startLocation = world.location || 'จุดเริ่มต้น';
  const startMood = comp?.initialMood || 'สังเกตการณ์';
  const openingText =
    world.openingNarration ||
    (comp
      ? `*สายลมพัดผ่านฉากเปิดเรื่องของ ${world.title}*\n\n*${comp.name} หันมามองคุณแล้วเอ่ยทักทายด้วยน้ำเสียงเป็นธรรมชาติ*`
      : `*สายลมพัดผ่าน${startLocation}ในโลก ${world.title} คุณยืนอยู่เพียงลำพังพร้อมเส้นทางข้างหน้าที่รอให้คุณลิขิตเอง*`);

  const initialEmotion = detectEmotionFromText(openingText, startMood).key;
  const initialSceneKey = resolveSceneBackdrop(world.coverKey, world, startLocation).key;

  const nowIso = new Date().toISOString();
  const baseMeters =
    Array.isArray(world.worldMeters) && world.worldMeters.length > 0
      ? world.worldMeters.map((m) => ({ ...m, category: m.category || ('world' as const), lastDelta: 0 }))
      : buildDefaultWorldMeters(world.genre).map((m) => ({ ...m, category: 'world' as const, lastDelta: 0 }));

  const initialPersonality = buildDefaultPersonalityProfile(world.protagonist?.persona);
  const normalizedHaremCfg = normalizeHaremConfig(
    world.haremConfig,
    Boolean(world.haremConfig?.enabled),
  );
  const proGender = normalizeGenderOption(world.protagonist?.gender);
  const proPortraitUrl = resolveCharacterAnimePortrait({
    name: world.protagonist?.name,
    gender: proGender,
    role: world.protagonist?.role,
    appearance: world.protagonist?.appearance,
    genre: world.genre,
    explicitUrl: world.protagonist?.portraitUrl,
  });
  const normalizedComp = comp
    ? {
        ...comp,
        gender: normalizeGenderOption(comp.gender),
        portraitUrl: resolveCharacterAnimePortrait({
          name: comp.name,
          gender: normalizeGenderOption(comp.gender),
          role: comp.role,
          appearance: comp.appearance,
          mood: comp.initialMood,
          genre: world.genre,
          explicitUrl: comp.portraitUrl,
          excludeUrls: [proPortraitUrl],
        }),
      }
    : null;

  const normalizedWorld: WorldConfig = {
    ...world,
    haremConfig: normalizedHaremCfg,
    protagonist: {
      ...world.protagonist,
      gender: proGender,
      portraitUrl: proPortraitUrl,
      raceId: world.protagonist?.raceId || 'race-human',
      raceName: world.protagonist?.raceName || 'Human (มนุษย์)',
      persona:
        world.protagonist?.persona?.trim() ||
        initialPersonality.summary,
      personalityProfile: world.protagonist?.personalityProfile || initialPersonality,
      currentEmotion: initialEmotion,
    },
    companion: normalizedComp,
    worldMeters: baseMeters,
    endingDefinitions:
      Array.isArray(world.endingDefinitions) && world.endingDefinitions.length > 0
        ? world.endingDefinitions
        : buildDefaultEndings(world.title, comp?.name),
  };
  const haremState = buildInitialHaremState(normalizedWorld);

  const initialRpg = buildInitialRpgState(normalizedWorld);
  const sovBonus =
    normalizedWorld.sovereignPreset === 'merchant_founder'
      ? 320
      : normalizedWorld.sovereignPreset === 'noble_house'
        ? 220
        : normalizedWorld.sovereignPreset === 'secret_realm'
          ? 180
          : 0;
  if (sovBonus > 0) {
    initialRpg.gold += sovBonus;
  }
  const initialRaces = buildInitialRaces(normalizedWorld);
  const { realms, nodes, currentSubLocationId } = buildInitialRealmsAndNodes(
    normalizedWorld,
    startLocation,
    initialSceneKey,
  );
  const politics = buildInitialPolitics(normalizedWorld, realms);
  const rawEconomy = buildInitialEconomy(normalizedWorld, initialRpg.gold);
  const activeNode = nodes[0];
  const activeSub = activeNode?.subLocations?.find((s) => s.id === currentSubLocationId) || activeNode?.subLocations?.[0] || null;
  const activeRealm = realms.find((r) => r.id === activeNode?.realmId) || realms[0] || null;
  const economy = recalculateEconomyNetWorth(rawEconomy, politics, activeNode, activeSub, activeRealm);

  const initialClock = createInitialWorldClock(normalizedWorld);
  const worldTimeLabel = formatWorldClockThai(initialClock);

  // Merge custom factions / locations / quests / races from World Creator if provided
  if (Array.isArray(normalizedWorld.customFactions) && normalizedWorld.customFactions.length > 0) {
    const customFactions = normalizedWorld.customFactions.map((cf, idx) => ({
      id: cf.id || `fac-custom-${idx + 1}`,
      name: cf.name,
      ideology: cf.ideology || 'ผลประโยชน์และระเบียบใหม่',
      powerShare: Math.max(15, Math.floor(100 / Math.max(2, normalizedWorld.customFactions!.length))),
      playerStanding: 0,
      diplomaticStatus: 'Neutral' as const,
      leaderName: cf.leaderName || 'ผู้นำฝ่าย',
      controlledRealms: realms[0] ? [realms[0].id] : [],
      colorHex: ['#7c5cff', '#38bdf8', '#f59e0b', '#10b981'][idx % 4],
    }));
    politics.factions = customFactions;
  }

  if (Array.isArray(normalizedWorld.customLocations) && normalizedWorld.customLocations.length > 0) {
    const baseNodesCount = nodes.length;
    normalizedWorld.customLocations.forEach((loc, idx) => {
      if (!loc.name?.trim()) return;
      const nodeId = `node-custom-${idx + 1}`;
      const coords = computeAutoNodeCoordinates(nodes);
      nodes.push({
        id: nodeId,
        name: loc.name.trim(),
        type: loc.type || 'hub',
        x: coords.x,
        y: coords.y,
        connectedTo: [nodes[0]?.id || 'node-start'],
        sceneKey: inferSceneKeyForLocation(loc.name, loc.type, normalizedWorld),
        description: loc.description || `พื้นที่สำคัญใน ${normalizedWorld.title}`,
        dangerLevel: loc.type === 'danger' ? 4 : 2,
        realmId: realms[0]?.id,
        visitCount: 0,
      });
      if (nodes[0] && !nodes[0].connectedTo.includes(nodeId)) {
        nodes[0].connectedTo.push(nodeId);
      }
      void baseNodesCount;
    });
  }

  if (Array.isArray(normalizedWorld.customQuests) && normalizedWorld.customQuests.length > 0) {
    normalizedWorld.customQuests.forEach((cq, idx) => {
      if (!cq.title?.trim()) return;
      initialRpg.quests.push({
        id: `quest-custom-${idx + 1}`,
        title: cq.title.trim(),
        status: 'active',
        category: cq.category || 'personal',
        description: cq.description || 'เป้าหมายที่กำหนดไว้ในโลกนี้',
        milestones: [{ id: `ms-c-${idx}`, label: 'เริ่มต้นดำเนินการ', done: false }],
        progressPercent: 0,
        originTurn: 1,
      });
    });
  }

  if (Array.isArray(normalizedWorld.customRaces) && normalizedWorld.customRaces.length > 0) {
    normalizedWorld.customRaces.forEach((cr, idx) => {
      if (!cr.name?.trim()) return;
      if (!initialRaces.some((r) => r.name.toLowerCase() === cr.name.trim().toLowerCase())) {
        initialRaces.push({
          id: `race-custom-${idx + 1}`,
          name: cr.name.trim(),
          category: cr.category || 'Custom Lineage',
          summary: cr.summary || 'เผ่าพันธุ์ท้องถิ่นของโลกนี้',
          traits: cr.traits || ['เอกลักษณ์เฉพาะถิ่น'],
          racialBonuses: cr.racialBonuses || 'พัฒนาตามประสบการณ์',
          culturalNotes: cr.culturalNotes || 'มีวัฒนธรรมเฉพาะตัว',
          discoverySource: 'innate',
          discoveryDetail: 'กำหนดขึ้นตอนสร้างโลก',
          discoveredAtTurn: 1,
          knowledgeDepth: 2,
        });
      }
    });
  }

  const rawInitialCast: CastMember[] = comp
    ? [
        generateNpcFullProfile({
          id: 'primary-companion',
          name: comp.name,
          gender: comp.gender || 'ไม่ระบุ',
          role: comp.role || 'คู่บทบาทหลัก',
          appearance: comp.appearance || '',
          mood: comp.initialMood || 'สังเกตการณ์',
          affinity: 35,
          relationshipTier: getRelationshipTier(35, initialEmotion),
          trustNotes: [`พบกันครั้งแรก ณ ${startLocation}`],
          isPrimary: true,
          stance: 'เป็นกลาง',
          personalityTraits: comp.personality
            ? comp.personality
                .split(/[,•·และ]/)
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 4)
            : undefined,
          initialEmotion,
          initialKnownFields: ['name', 'appearance', 'role'],
          voiceTone: comp.voiceTone,
          portraitUrl: comp.portraitUrl,
          genre: normalizedWorld.genre,
        }),
      ]
    : [];

  const initialCast = initializeNpcToNpcRelationships(
    rawInitialCast.map((member) => {
      const enriched = enrichCastMember(member, {
        mapNodes: nodes,
        factions: politics.factions,
        currentNodeId: 'node-start',
        timeOfDay: initialClock.timeOfDay,
        worldTimeLabel,
      });
      if (haremState.enabled && enriched.gender !== 'ชาย') {
        const inferredArchetype =
          enriched.haremArchetype ||
          inferArchetypeFromVoiceAndTraits(enriched.voiceTone, enriched.personalityTraits);
        return {
          ...enriched,
          haremStatus: enriched.haremStatus || 'candidate',
          haremArchetype: inferredArchetype,
          jealousy: typeof enriched.jealousy === 'number' ? enriched.jealousy : 0,
        };
      }
      return enriched;
    }),
  );

  const fallbackSuggestions: SuggestedActionItem[] = [
    buildEmotionalSuggestion(
      '*สำรวจสภาพแวดล้อมรอบตัวและประเมินสถานการณ์ตรงหน้าอย่างละเอียด*',
      'mystery',
      '🔍',
      'ช่างสังเกต · วิเคราะห์',
      'int',
      initialRpg.skills[0]?.id,
      0,
    ),
    buildEmotionalSuggestion(
      comp
        ? `*หันไปสบตา ${comp.name} แล้วเอ่ยถาม* "เราควรเริ่มจากตรงไหนก่อนดี?"`
        : '*มุ่งหน้าไปยังย่านการค้าหรือจุดศูนย์กลางเพื่อรวบรวมข่าวสาร*',
      comp ? 'warm' : 'neutral',
      comp ? '💬' : '🧭',
      comp ? 'เป็นมิตร · เปิดใจ' : 'รอบคอบ · วางแผน',
      'cha',
      undefined,
      1,
    ),
    buildEmotionalSuggestion(
      '*เตรียมพลังและสกิลประจำตัวให้พร้อมรับมือสิ่งไม่คาดฝัน*',
      'action',
      '⚡',
      'ตื่นตัว · มุ่งมั่น',
      'agi',
      initialRpg.skills[1]?.id,
      2,
    ),
  ];

  const initialSuggestions =
    normalizedWorld.initialSuggestions && normalizedWorld.initialSuggestions.length > 0
      ? normalizeSuggestedActions(normalizedWorld.initialSuggestions, initialRpg.skills)
      : fallbackSuggestions;

  const normalizedNodes: MapNode[] = nodes.map((n, idx) => ({
    ...n,
    explorationState: normalizeNodeExplorationState(n, n.id === 'node-start' || idx === 0),
    hasStrongholdOutpost: n.id === 'node-start',
  }));
  const initialStronghold = buildInitialStronghold(normalizedNodes, normalizedWorld);
  const initialInvestigation = buildInitialInvestigationState(
    normalizedWorld,
    initialCast,
    politics.factions,
  );
  const initialParty = buildDefaultPartyLineup(normalizedWorld.protagonist.name, initialCast);

  const baseSession: SessionState = {
    sessionId: `session-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    createdAt: nowIso,
    lastPlayedAt: nowIso,
    currentChapterTitle: normalizedWorld.scenarioTag || `บทนำ: ${startLocation.split('—')[0].trim()}`,
    totalTurnsPlayed: 0,
    world: normalizedWorld,
    turn: 1,
    arcNumber: 1,
    episodeNumber: 1,
    turnsInEpisode: 1,
    episodeArchive: [],
    location: startLocation,
    objective: normalizedWorld.initialObjective || 'สำรวจและกำหนดเส้นทางของคุณ',
    mood: startMood,
    tension: 25,
    protagonistEmotion: initialEmotion,
    sceneKey: initialSceneKey,
    matureMode: Boolean(normalizedWorld.isMature || normalizedWorld.adultProfile?.enabled),
    adultProfile: normalizeAdultProfile(
      normalizedWorld.adultProfile,
      Boolean(normalizedWorld.isMature),
    ),
    harem: haremState,
    activeSpotlightCastId: initialCast[0]?.id,
    storytellerPendingSetup: Boolean(normalizedWorld.isStorytellerBlank),
    items: [...(normalizedWorld.initialItems || [])].slice(0, DEFAULT_INVENTORY_SLOTS),
    cast: initialCast,
    races: initialRaces,
    memories: [
      `เริ่มต้นเรื่องราวใน "${normalizedWorld.title}" ณ ${startLocation}`,
      comp ? `พบกับ ${comp.name} (${comp.role})` : 'เริ่มต้นการเดินทางแบบฉายเดี่ยว (Solo Journey)',
    ],
    memoryAnchors: [],
    worldMeters: baseMeters,
    unlockedEndings: [],
    achievements: [],
    lorebook: [
      {
        id: 'lore-world-rules',
        title: `กฎของ ${normalizedWorld.title}`,
        detail: normalizedWorld.worldRules || normalizedWorld.worldBoundaries,
        createdAt: 'ARC 1 · EP.1',
      },
      {
        id: 'lore-power-system',
        title: 'ระบบพลังของโลก',
        detail: normalizedWorld.powerSystem || 'พัฒนาตามการกระทำของผู้เล่น',
        createdAt: 'ARC 1 · EP.1',
      },
      ...(normalizedWorld.universePrompt || normalizedWorld.outerWorldConcept
        ? [
            {
              id: 'lore-universe-cosmos',
              title: 'อัตลักษณ์จักรวาล & นอกโลก',
              detail: [normalizedWorld.universePrompt, normalizedWorld.outerWorldConcept]
                .filter(Boolean)
                .join(' · นอกโลก: '),
              createdAt: 'ARC 1 · EP.1',
            },
          ]
        : []),
    ],
    rpg: initialRpg,
    map: {
      currentNodeId: 'node-start',
      currentSubLocationId,
      realms,
      nodes: normalizedNodes,
    },
    economy,
    politics,
    kingdom: buildInitialKingdomState(normalizedWorld),
    ventures: buildInitialVentures(normalizedWorld),
    marriages: buildInitialMarriages(normalizedWorld, initialCast),
    worldClock: initialClock,
    familyTree: buildInitialFamilyTree(normalizedWorld, initialCast, 1),
    eventBusLogs: [],
    gearInventory: [],
    equippedGear: {},
    partyLineup: initialParty,
    stronghold: initialStronghold,
    investigationCases: initialInvestigation.cases,
    investigationClues: initialInvestigation.clues,
    activeTravelEncounter: null,
    npcDramaQueue: [],
    equippedPerkIds: [],
    worldEventLedger: [
      {
        id: `wevt-init-${Date.now()}`,
        title: `เริ่มต้นบันทึกโลก: ${normalizedWorld.title}`,
        summary: `บรรยากาศเริ่มต้น ณ ${startLocation} ในช่วง${getTimeOfDayLabelThai(initialClock.timeOfDay)}`,
        category: 'social',
        severity: 'minor',
        turn: 1,
        worldTime: worldTimeLabel,
        location: startLocation.split('—')[0].trim(),
        involvedFactions: [],
        involvedCharacters: comp ? [comp.name] : [],
        consequences: ['โลกเริ่มเคลื่อนไหวตามเวลาจริง'],
        isRumor: false,
      },
    ],
    consequenceFlags: [],
    storyBranches: [],
    characterChats: {},
    messages: [
      {
        id: `narrator-init-${Date.now()}`,
        sender: 'narrator',
        turn: 1,
        text: openingText,
        emotion: initialEmotion,
        scenarioTag: normalizedWorld.scenarioTag || 'บทนำ',
        engineLabel: 'OPEN-END PROLOGUE',
      },
    ],
    turnSnapshots: [],
    affinityHistory: comp
      ? [
          {
            id: `aff-init-${Date.now()}`,
            turn: 1,
            arcNumber: 1,
            episodeNumber: 1,
            characterId: 'primary-companion',
            characterName: comp.name,
            delta: 0,
            previousAffinity: 35,
            newAffinity: 35,
            tier: getRelationshipTier(35, initialEmotion),
            description: `เริ่มต้นความสัมพันธ์ ณ ${startLocation}`,
          },
        ]
      : [],
    suggestedActions: initialSuggestions,
  };

  return {
    ...baseSession,
    tacticalState: buildInitialTacticalState(baseSession),
  };
}

export function buildLocalWorldFromPrompt({
  promptText,
  proName,
  proGender,
  proRaceId,
  proRaceName,
  proVoiceTone,
  hasCompanion,
  compName,
  compGender,
  compVoiceTone,
  boundaries,
}: {
  promptText: string;
  proName: string;
  proGender: WorldConfig['protagonist']['gender'];
  proRaceId?: string;
  proRaceName?: string;
  proVoiceTone?: VoiceToneId;
  hasCompanion: boolean;
  compName: string;
  compGender: WorldConfig['protagonist']['gender'];
  compVoiceTone?: VoiceToneId;
  boundaries: string;
}): WorldConfig {
  const cleanPrompt = (promptText || '').trim();
  const shortTitle = cleanPrompt
    ? `${cleanPrompt.slice(0, 26)}${cleanPrompt.length > 26 ? '…' : ''}`
    : 'Chronicles of New Lumen';
  const defaultApp =
    proGender === 'หญิง'
      ? 'ผมยาวสีดำขลับ ดวงตาคมสีฟ้าอมเทา สวมเสื้อคลุมเดินทางเข้ารูปสีเข้ม'
      : proGender === 'ชาย'
        ? 'ผมสั้นสีดำยุ่งเล็กน้อย ดวงตาสีเทาเข้ม สวมเสื้อคลุมเดินทางสีดำหม่น'
        : 'ผมประบ่าสีเงินหม่น ดวงตาสีอำพัน สวมชุดคลุมลึกลับสีกรมท่า';

  const coverKey = resolveSceneBackdrop(undefined, undefined, cleanPrompt).key;
  const resolvedProTone = proVoiceTone
    ? normalizeVoiceToneId(proVoiceTone)
    : inferDefaultVoiceTone({ gender: proGender, role: cleanPrompt });
  const matchedRace = proRaceId
    ? STARTER_RACE_CATALOG.find((r) => r.id === proRaceId)
    : undefined;
  const resolvedRaceId = matchedRace?.id || proRaceId || 'race-human';
  const resolvedRaceName = matchedRace?.name || proRaceName || 'Human (มนุษย์)';
  const resolvedCompName = compName || (compGender === 'ชาย' ? 'เรย์ คาริส' : 'อาริสะ ลูเมน');
  const resolvedCompAppearance =
    compGender === 'ชาย'
      ? 'ผมสีเงินสั้น ตาสีทอง สวมแจ็กเก็ตเกราะเบา'
      : 'ผมยาวสีขาวเงิน ตาสีอเมทิสต์ สวมชุดคลุมนักเดินทาง';
  const resolvedCompTone = compVoiceTone
    ? normalizeVoiceToneId(compVoiceTone)
    : inferDefaultVoiceTone({ gender: compGender, personality: 'พูดตรงไปตรงมา', role: cleanPrompt });

  const localProPortrait = resolveCharacterAnimePortrait({
    name: proName,
    gender: proGender,
    appearance: defaultApp,
    genre: cleanPrompt,
  });

  return {
    id: `custom-${Date.now()}`,
    title: shortTitle,
    badge: hasCompanion ? 'CUSTOM STORY' : 'SOLO STORY',
    synopsis: cleanPrompt || 'เรื่องราวอนิเมะต้นฉบับที่สร้างขึ้นเอง',
    tropeCategory: 'custom',
    coverKey,
    isCustom: true,
    hasCompanion,
    accentHex: '#7c5cff',
    genre: 'Anime RPG • Custom World',
    worldRules: cleanPrompt || 'โลกใบใหม่ที่ทุกการกระทำของผู้เล่นกำหนดชะตากรรมของเรื่องราว',
    worldBoundaries: boundaries || cleanPrompt || 'ยึดบรรยากาศและกฎของโลกที่สร้างขึ้นอย่างเคร่งครัด',
    powerSystem: 'พัฒนาสายพลังและสกิลตามการกระทำของผู้เล่น',
    location: 'จุดเริ่มต้นแห่งโชคชะตา — ยามค่ำคืน',
    initialObjective: 'สำรวจสภาพแวดล้อมและค้นหาจุดเริ่มต้นของปริศนาในโลกนี้',
    initialItems: ['ของติดตัวปริศนา', 'แผนที่เก่าขาดวิ่น', 'เหรียญติดตัว'],
    scenarioTag: 'จุดเริ่มต้นบทใหม่',
    protagonist: {
      name: proName,
      gender: proGender || 'ไม่ระบุ',
      raceId: resolvedRaceId,
      raceName: resolvedRaceName,
      role: 'ผู้เริ่มต้นเส้นทาง (พัฒนาตามการกระทำ)',
      appearance: defaultApp,
      persona: 'รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง',
      voiceTone: resolvedProTone,
      portraitUrl: localProPortrait,
    },
    companion: hasCompanion
      ? {
          name: resolvedCompName,
          gender: compGender || 'หญิง',
          role: 'พันธมิตรผู้ร่วมชะตากรรม',
          appearance: resolvedCompAppearance,
          personality: 'ช่างสังเกต พูดตรงไปตรงมา และซ่อนความลับบางอย่างไว้',
          initialMood: 'สังเกตการณ์',
          voiceTone: resolvedCompTone,
          portraitUrl: resolveCharacterAnimePortrait({
            name: resolvedCompName,
            gender: compGender,
            appearance: resolvedCompAppearance,
            genre: cleanPrompt,
            excludeUrls: [localProPortrait],
          }),
        }
      : null,
    openingNarration: '',
    initialSuggestions: [],
    worldMeters: buildDefaultWorldMeters(cleanPrompt),
    endingDefinitions: buildDefaultEndings(shortTitle, hasCompanion ? compName || undefined : undefined),
  };
}

export function generateLocalDynamicOpening(world: WorldConfig): DynamicOpeningResult {
  const hasComp = world.hasCompanion !== false && Boolean(world.companion?.name);
  const comp = hasComp ? world.companion : null;
  const pro = world.protagonist || { name: 'ตัวเอก', gender: 'ไม่ระบุ' as const };
  const baseLoc = (world.location || 'พื้นที่เริ่มต้น').split('—')[0].trim();

  const variants: Array<{
    scenarioTag: string;
    time: string;
    mood: string;
    emotion: EmotionKey;
    objective: string;
    soloText: string;
    compText: string;
  }> = [
    {
      scenarioTag: 'สัญญาณลับใต้เงามืด',
      time: 'ยามดึกหลังฝนซา',
      mood: 'ระแวดระวัง',
      emotion: 'mystery',
      objective: `แกะรอยสัญญาณปริศนาที่เพิ่งปรากฏรอบ${baseLoc}`,
      soloText: `*หมอกบางลอยต่ำปกคลุม${baseLoc}ในยามดึกหลังฝนซา กลิ่นอายเฉพาะตัวของโลก "${world.title}" แผ่ซ่านอยู่ในอากาศเงียบงัน*\n\n*ขณะที่คุณ (${pro.name}) กำลังตรวจสอบรอบข้าง วัตถุประหลาดชิ้นหนึ่งกลับเรืองแสงวูบวาบขึ้นใกล้ปลายเท้า พร้อมเสียงฝีเท้าแผ่วเบาที่หยุดลงตรงมุมอับไม่ไกลนัก*`,
      compText: `*หมอกบางลอยต่ำปกคลุม${baseLoc}ในยามดึกหลังฝนซา แสงไฟริบหรี่สะท้อนเงาของใครบางคนที่กำลังรีบเดินเข้ามา*\n\n*${comp?.name}ชะลอฝีเท้าลงตรงหน้าคุณ สีหน้าเต็มไปด้วยความระแวดระวัง* "${pro.name}... โชคดีที่เจอตัวก่อน รอบนี้สถานการณ์มันไม่เหมือนปกติเลย ฉันเพิ่งเห็นร่องรอยแปลกๆ แถวนี้ เราต้องรีบตัดสินใจแล้วว่าจะตามรอยไปหรือเปลี่ยนเส้นทาง"`,
    },
    {
      scenarioTag: 'ข้อเสนอที่คาดไม่ถึง',
      time: 'ยามสายท่ามกลางความวุ่นวาย',
      mood: 'หยั่งเชิง',
      emotion: 'smirk',
      objective: `ประเมินข้อเสนอและหาความจริงเบื้องหลังความเคลื่อนไหวใน${baseLoc}`,
      soloText: `*เสียงผู้คนและแรงสั่นสะเทือนของเหตุการณ์บางอย่างดังก้องทั่ว${baseLoc} ในช่วงเวลานี้ทุกคนต่างรีบเร่งราวกับมีข่าวใหญ่เพิ่งแพร่สะพัด*\n\n*ซองสารปิดผนึกไร้ชื่อถูกสอดไว้ข้างตัวคุณตั้งแต่เมื่อไหร่ไม่รู้ ข้อความสั้นๆ ด้านในท้าทายให้ ${pro.name} เลือกข้างก่อนที่เวลาจะหมดลง*`,
      compText: `*ท่ามกลางความวุ่นวายของ${baseLoc} ${comp?.name}เดินแทรกฝูงชนเข้ามาหยุดข้างคุณพร้อมยิ้มมุมปากแบบอ่านใจไม่ออก*\n\n"ดูเหมือนวันนี้ดวงเราจะสมพงษ์กับเรื่องยุ่งยากนะ ${pro.name}" *${comp?.name}ลดเสียงลงให้ได้ยินกันแค่สองคน* "มีคนกำลังตามหาตัวคนที่มีคุณสมบัติแบบพวกเราอยู่พอดี... สนใจจะลองฟังข้อเสนอ หรือจะชิงลงมือก่อนล่ะ?"`,
    },
    {
      scenarioTag: 'เหตุวิกฤตเฉพาะหน้า',
      time: 'ช่วงพลบค่ำฟ้าเปลี่ยนสี',
      mood: 'ตื่นตัวสูง',
      emotion: 'action',
      objective: `รับมือความโกลาหลกะทันหันที่เกิดขึ้น ณ ${baseLoc}`,
      soloText: `*ท้องฟ้าเหนือ${baseLoc}เปลี่ยนสีฉับพลันพร้อมแรงกดดันประหลาดที่สอดคล้องกับกฎของ "${world.title}" เสียงเตือนภัยดังแทรกความเงียบ*\n\n*${pro.name}ตั้งหลักอย่างรวดเร็ว เบื้องหน้ามีสองเส้นทาง—ทางหนึ่งนำไปสู่ต้นตอของเหตุการณ์ ส่วนอีกทางคือจุดซุ่มดูสถานการณ์ที่ปลอดภัยกว่า*`,
      compText: `*แรงสั่นสะเทือนเบาๆ แล่นผ่านพื้นใต้เท้าที่${baseLoc} ${comp?.name}ขยับตัวเข้ามาตั้งท่าพร้อมรับมือทันที*\n\n"เฮ้ ${pro.name}! อย่าเพิ่งเหม่อสิ ดูตรงนั้น!" *${comp?.name}ชี้ไปยังจุดที่บรรยากาศเริ่มบิดเบี้ยวผิดปกติ* "ถ้าปล่อยไว้แบบนี้เรื่องบานปลายแน่ นายจะบุกเข้าไปจัดการตรงๆ หรือให้ฉันช่วยเปิดทางให้ก่อนดี?"`,
    },
    {
      scenarioTag: 'บทสนทนาใต้แสงจันทร์',
      time: 'คืนเดือนหงายเงียบสงัด',
      mood: 'สงบนิ่ง',
      emotion: 'warm',
      objective: `เตรียมความพร้อมและวางแผนก้าวต่อไปจาก${baseLoc}`,
      soloText: `*แสงจันทร์สาดส่องลงบน${baseLoc}อย่างเงียบสงบ เป็นช่วงเวลาไม่กี่นาทีที่ความวุ่นวายของ "${world.title}" ดูเหมือนจะหยุดนิ่ง*\n\n*แต่ในความสงบนี้เอง ${pro.name}กลับสังเกตเห็นเงาความเคลื่อนไหวไกลออกไป ซึ่งเป็นจุดเริ่มต้นของเส้นทางใหม่ที่กำลังรออยู่*`,
      compText: `*ลมเย็นยามค่ำคืนพัดผ่าน${baseLoc}อย่างแผ่วเบา ${comp?.name}หันมามองคุณด้วยแววตาที่ผ่อนคลายกว่าปกติเล็กน้อย*\n\n"คืนนี้เงียบแปลกๆ นะว่าไหม ${pro.name}?" *${comp?.name}เอนหลังพิงกำแพงพลางหันมาสบตา* "ก่อนที่เรื่องวุ่นวายรอบใหม่จะเริ่มขึ้น... อยากคุยเรื่องแผนของเรา หรือมีอะไรที่นายอยากถามฉันก่อนไหม?"`,
    },
  ];

  const pick = variants[Math.floor(Math.random() * variants.length)];
  const loc = `${baseLoc} — ${pick.time}`;
  return {
    scenarioTag: pick.scenarioTag,
    location: loc,
    mood: pick.mood,
    emotion: pick.emotion,
    objective: pick.objective,
    openingNarration: comp ? pick.compText : pick.soloText,
    suggestedActions: comp
      ? [
          buildEmotionalSuggestion(
            `*สบตา${comp.name}แล้วตอบกลับอย่างมั่นใจ* "งั้นลุยกันเลย ฉันไม่ปล่อยให้โอกาสนี้หลุดมือแน่"`,
            'action',
            '🔥',
            'มุ่งมั่น · รุกคืบ',
            'str',
            undefined,
            0,
          ),
          buildEmotionalSuggestion(
            `*กวาดตามองรอบ${baseLoc}อย่างละเอียด* "เดี๋ยวก่อน ลองตรวจสอบสถานการณ์และราคาข่าวสารรอบข้างก่อนดีกว่า"`,
            'mystery',
            '🔍',
            'สุขุม · วิเคราะห์',
            'int',
            'skill-sense',
            1,
          ),
          buildEmotionalSuggestion(
            `*ถามกลับด้วยน้ำเสียงชวนเชื่อใจ* "แล้วเธอรู้เบื้องหลังของฝ่ายที่คุมที่นี่มากแค่ไหนกัน ${comp.name}?"`,
            'warm',
            '💬',
            'เปิดใจ · เชื่อมโยง',
            'cha',
            undefined,
            2,
          ),
        ]
      : [
          buildEmotionalSuggestion(
            '*เดินเข้าไปตรวจสอบต้นตอของเหตุการณ์ตรงหน้าอย่างไม่ลังเล*',
            'action',
            '⚡',
            'กล้าหาญ · เชิงรุก',
            'agi',
            undefined,
            0,
          ),
          buildEmotionalSuggestion(
            '*ถอยเข้ามุมอับเพื่อซุ่มสังเกตการณ์และเก็บข้อมูลการเมืองในพื้นที่ก่อนลงมือ*',
            'mystery',
            '🕵️',
            'รอบคอบ · ลับคม',
            'int',
            'skill-sense',
            1,
          ),
          buildEmotionalSuggestion(
            '*เตรียมอุปกรณ์และตรวจเช็คสภาพพลังก่อนออกสำรวจย่านถัดไป*',
            'neutral',
            '🛡️',
            'เตรียมพร้อม · มั่นคง',
            'str',
            undefined,
            2,
          ),
        ],
    engineLabel: 'OPEN-END OPENING · OFFLINE',
  };
}

export function generateLocalTurn(
  session: SessionState,
  userInput: string,
  mode: 'ic' | 'ooc',
  options?: { dungeonMindEnabled?: boolean },
): TurnResult {
  const comp = session.cast[0];
  const pro = session.world.protagonist;
  const trimmed = userInput.trim();
  const isAction = /(โจมตี|บุก|วิ่ง|ฟัน|ยิง|หลบ|ใช้สกิล|ตรวจ|ค้น|ปะทะ)/.test(trimmed);
  const isWarm = /(ช่วย|ปกป้อง|ขอบคุณ|ไว้ใจ|ยิ้ม|ถามไถ่|ปลอบ|เจรจา|สานสัมพันธ์)/.test(trimmed);
  const isPolitical = /(กฎหมาย|ภาษี|สภา|ขุนนาง|ฝ่าย|ข่าวกรอง|แฉ|ติดสินบน|คำสาบาน|ต่อรอง|แต่งงานทางการเมือง|วิวาห์|พันธมิตร|อาณาจักร)/.test(trimmed);
  const isEconomic = /(ซื้อ|ขาย|ตลาด|ค้าขาย|ลงทุน|ราคา|เหรียญ|ประมูล|ธุรกิจ|กิจการ|โรงเตี๊ยม|คาราวาน)/.test(trimmed);

  const emotion: EmotionKey =
    mode === 'ooc'
      ? 'neutral'
      : isAction
        ? 'action'
        : isWarm
          ? 'warm'
          : isPolitical
            ? 'smirk'
            : comp
              ? 'smirk'
              : 'mystery';
  const mood = isAction
    ? 'ตื่นตัว'
    : isWarm
      ? 'เปิดใจขึ้น'
      : isPolitical
        ? 'ชิงไหวชิงพริบ'
        : comp
          ? 'ตั้งใจฟัง'
          : 'ระแวดระวัง';
  const affinityDelta = comp ? (isWarm ? 6 : isAction ? 3 : 2) : 0;

  let dungeonMindCheck = null;
  if (options?.dungeonMindEnabled && mode === 'ic' && (isAction || isPolitical || (session.turn + 1) % 2 === 0)) {
    const stat = isAction ? 'agi' : isWarm || isPolitical ? 'cha' : 'int';
    dungeonMindCheck = resolveDungeonMindCheck(
      session.rpg,
      stat,
      isAction ? 12 : 10,
      isAction ? 'ประเมินจังหวะปะทะและหลบหลีก' : isPolitical ? 'อ่านเกมการเมืองและต่อรอง' : 'วิเคราะห์ท่าทีและโอกาสในฉาก',
    );
  }

  const dmLine = dungeonMindCheck
    ? `\n\n*[Dungeon Mind · ${dungeonMindCheck.stat.toUpperCase()} ${dungeonMindCheck.d20}+${dungeonMindCheck.modifier}=${dungeonMindCheck.total} vs DC ${dungeonMindCheck.dc} → ${dungeonMindCheck.passed ? 'สำเร็จ' : 'ตึงมือ'}]*`
    : '';

  const locShort = session.location.split('—')[0].trim();
  const cleanActionText = trimmed.replace(/\*+/g, '').trim();
  const currentNodeId = session.map?.currentNodeId || 'node-start';
  const presentNpc = session.cast.find(
    (c) => c.currentLocationNodeId === currentNodeId || c.isPrimary,
  ) || comp;
  const recentNpcMem = presentNpc?.characterMemories?.slice(-1)[0];
  const memoryCallback = recentNpcMem
    ? ` (นึกถึงเหตุการณ์ก่อนหน้า: "${recentNpcMem.summary.slice(0, 42)}")`
    : '';
  const narration =
    mode === 'ooc'
      ? `*[คำสั่งผู้กำกับ OOC]* ปรับทิศทางฉากตามที่ระบุ: "${cleanActionText}"\n\n*บรรยากาศรอบ ${session.location} เปลี่ยนแปลงไปตามบทใหม่ที่วางไว้ ${presentNpc ? `${presentNpc.name} ขยับเข้ามาสมทบด้วยท่าทีสอดคล้องกับสถานการณ์` : `${pro.name} เตรียมพร้อมรับความเปลี่ยนแปลงตรงหน้า`}*`
      : (presentNpc
          ? `*${pro.name} ดำเนินการตามที่คุณเลือก: ${cleanActionText}*\n\n*${presentNpc.name} สังเกตผลลัพธ์ตรงหน้าอย่างใกล้ชิด${memoryCallback}* "ดูเหมือนความเคลื่อนไหวรอบ ${locShort} กำลังเปลี่ยนไปตามการตัดสินใจครั้งนี้แล้ว... แล้วก้าวต่อไปคุณจะจัดการกับสถานการณ์นี้ยังไงต่อ?"`
          : `*${pro.name} ดำเนินการตามที่คุณเลือก: ${cleanActionText}*\n\n*ผลลัพธ์เริ่มสะท้อนทั่ว ${locShort} ทั้งเสียงซุบซิบในตลาดและบรรยากาศรอบข้างต่างเปิดช่องทางใหม่ให้คุณเลือกเดินต่อตามต้องการ*`) +
        dmLine;

  const shouldEvolve = (session.turn + 1) % 4 === 0;
  const protagonistUpdate = shouldEvolve
    ? {
        role: isAction
          ? `${pro.role.split('(')[0].trim()} (นักรบแนวหน้า)`
          : isWarm || isPolitical
            ? `${pro.role.split('(')[0].trim()} (ผู้กุมดุลอำนาจ)`
            : undefined,
        persona: isAction
          ? 'เด็ดเดี่ยว กล้าชนกับวิกฤตตรงหน้า'
          : isWarm
            ? 'เปิดใจและสร้างเครือข่ายพันธมิตรได้อย่างลึกซึ้ง'
            : undefined,
      }
    : null;

  const worldMeterDeltas: Record<string, number> = {};
  (session.worldMeters || []).forEach((meter, idx) => {
    worldMeterDeltas[meter.id] = idx === 0 ? (isAction ? 8 : 6) : isAction ? 7 : 3;
  });

  // Dynamic tracker spawn on milestone narrative cues
  const existingIds = new Set((session.worldMeters || []).map((m) => m.id));
  const newTrackers: TurnResult['newTrackers'] = [];
  if (/(แฉ|ความลับ|ติดสินบน|ขู่|ปฏิวัติ|ค่าหัว)/.test(trimmed) && !existingIds.has('dyn_rumor_wave')) {
    newTrackers.push({
      id: 'dyn_rumor_wave',
      label: 'กระแสข่าวลือและแรงกดดันลับ',
      value: 35,
      min: 0,
      max: 100,
      tone: 'amber',
      category: 'politics',
      originReason: `เกิดจากการตัดสินใจ: "${trimmed.slice(0, 42)}"`,
    });
  } else if (isEconomic && !existingIds.has('dyn_trade_boom')) {
    newTrackers.push({
      id: 'dyn_trade_boom',
      label: 'อิทธิพลเครือข่ายตลาดการค้า',
      value: 28,
      min: 0,
      max: 100,
      tone: 'emerald',
      category: 'economy',
      originReason: 'เกิดจากการเคลื่อนไหวทางเศรษฐกิจและการเจรจาราคา',
    });
  }

  // Skill mastery progression matched to action
  const targetSkill = isAction && session.rpg.skills[1] ? session.rpg.skills[1] : session.rpg.skills[0];
  const skillMasteryGains = targetSkill
    ? [{ skillId: targetSkill.id, skillName: targetSkill.name, xp: dungeonMindCheck?.passed ? 26 : 18 }]
    : [];

  // Coupled economy & politics ripple
  const primaryFaction = session.politics?.factions?.[0];
  const politicsDeltas =
    isPolitical && primaryFaction
      ? {
          standingDeltas: { [primaryFaction.id]: 6 },
          powerDeltas: { [primaryFaction.id]: 3 },
          eventNote: `การเคลื่อนไหวของ ${pro.name} ส่งแรงกระเพื่อมต่อ ${primaryFaction.name}`,
        }
      : undefined;

  const firstCommodity = session.economy?.tradeCommodities?.[0];
  const economyDeltas =
    isEconomic && firstCommodity
      ? {
          walletDelta: 12,
          priceShocks: { [firstCommodity.id]: 3 },
          ledgerNote: `ผลพวงการค้าและข่าวสาร ณ ${locShort}`,
        }
      : undefined;

  // Dynamic achievement trigger on standout dialogue/action
  const achievementUnlocked =
    /(สาบาน|หักหลัง|เปิดโปง|ปกป้อง|สัญญา|ปฏิญาณ)/.test(trimmed)
      ? {
          title: `คำมั่นแห่ง "${trimmed.slice(0, 18)}"`,
          description: `บรรลุจุดเปลี่ยนสำคัญจากบทสนทนาและการตัดสินใจในบทที่ ${session.arcNumber}.${session.episodeNumber}`,
          rarity: 'Rare' as const,
          category: 'dialogue' as const,
          triggerContext: trimmed.slice(0, 80),
          rewardSummary: '+25 XP · +1 CHA',
          rewardXp: 25,
          rewardStat: { cha: 1 },
        }
      : null;

  const sfxCallout = isAction ? 'เคร้ง!!' : isWarm ? 'วิ้ง~' : isPolitical ? 'ฟึ่บ...' : 'ซ่าาา...';

  const isRestOrHeal = /(นอน|พัก|หลับ|ทำสมาธิ|นั่งสมาธิ|ดื่มยา|น้ำยา|โพชั่น|รักษา|ฮีล|สมุนไพร)/.test(trimmed);
  const regenerationSource = isRestOrHeal
    ? /(นอน|หลับ|พัก)/.test(trimmed)
      ? 'การพักผ่อนฟื้นกำลังในฉาก'
      : /(สมาธิ)/.test(trimmed)
        ? 'การทำสมาธิรวบรวมมานา'
        : 'การใช้น้ำยา/เวทย์ฟื้นฟูในฉาก'
    : null;

  const statMasteryGains: TurnResult['statMasteryGains'] = isAction
    ? [
        { stat: 'str', amount: dungeonMindCheck?.passed ? 24 : 14, reason: 'ลงมือปะทะและออกแรงจริง' },
        { stat: 'agi', amount: 12, reason: 'เคลื่อนไหวและตอบสนองในสถานการณ์ตึงเครียด' },
      ]
    : isPolitical || isWarm
      ? [{ stat: 'cha', amount: 18, reason: 'สนทนา ต่อรอง และสร้างอิทธิพลทางอารมณ์' }]
      : isRestOrHeal
        ? [{ stat: 'int', amount: 10, reason: 'ควบคุมลมหายใจและกระแสพลังภายใน' }]
        : [{ stat: 'int', amount: 14, reason: 'สังเกตและวิเคราะห์เบาะแสในฉาก' }];

  const protagonistTraitShifts: TurnResult['protagonistTraitShifts'] = isAction
    ? [{ label: 'กล้าเผชิญหน้า', description: 'ตัดสินใจพุ่งชนปัญหาโดยไม่ลังเล', delta: 14, tendency: 'bold', reason: cleanActionText.slice(0, 48) }]
    : isWarm
      ? [{ label: 'เห็นอกเห็นใจ', description: 'ใส่ใจความรู้สึกและสร้างสายสัมพันธ์กับผู้อื่น', delta: 14, tendency: 'empathetic', reason: cleanActionText.slice(0, 48) }]
      : isPolitical
        ? [{ label: 'เจ้าแผนการ', description: 'อ่านเกมและเจรจาอย่างมีชั้นเชิง', delta: 14, tendency: 'cunning', reason: cleanActionText.slice(0, 48) }]
        : [{ label: 'ช่างสังเกต', description: 'ชอบเก็บรายละเอียดก่อนตัดสินใจ', delta: 12, tendency: 'curious', reason: cleanActionText.slice(0, 48) }];

  const npcKnowledgeReveals: TurnResult['npcKnowledgeReveals'] =
    comp && (isWarm || isPolitical || (session.turn + 1) % 2 === 0)
      ? [
          {
            characterName: comp.name,
            unlockFields: isWarm ? ['traits', 'race'] : ['role'],
            detailNote: `${comp.name} เปิดเผยท่าทีและตัวตนมากขึ้นระหว่างการสนทนา`,
          },
        ]
      : undefined;

  const discoveredRaces: TurnResult['discoveredRaces'] = [];
  const lowerTrimmed = trimmed.toLowerCase();
  const knownRaceNames = new Set((session.races || []).map((r) => r.name.toLowerCase()));
  const maybeAddRace = (
    pattern: RegExp,
    entry: NonNullable<TurnResult['discoveredRaces']>[number],
  ) => {
    if (
      pattern.test(lowerTrimmed) &&
      !Array.from(knownRaceNames).some((name) => name.includes(entry.name.split(' ')[0].toLowerCase()))
    ) {
      discoveredRaces.push(entry);
    }
  };

  maybeAddRace(/(เอลฟ์|elf|ตำรา|หนังสือ|ข่าวลือ)/, {
    name: 'Elf (เอลฟ์)',
    category: 'Sylvan & Arcane',
    summary: 'เผ่าพันธุ์ผู้เชี่ยวชาญกระแสมานาและสัมผัสธรรมชาติอันเฉียบคม',
    traits: ['สัมผัสเวทเฉียบคม', 'เคลื่อนไหวพริ้วไหว'],
    racialBonuses: 'โดดเด่นด้าน INT และ AGI',
    culturalNotes: 'ปรากฏในตำนานป่าโบราณและสถาบันเวทมนตร์',
    discoverySource: /(ตำรา|หนังสือ)/.test(trimmed) ? 'read_book' : 'heard_rumor',
    discoveryDetail: `รับรู้เรื่องราวของเผ่า Elf จากเหตุการณ์: "${cleanActionText.slice(0, 40)}"`,
  });
  maybeAddRace(/(ปีศาจ|demon|มาร)/, {
    name: 'Demon (ปีศาจ / มาร)',
    category: 'Abyssal Lineage',
    summary: 'เผ่าพันธุ์ผู้ถือครองมานาสีเข้มและแรงกดดันระดับสูง',
    traits: ['พลังแฝงสูง', 'แรงกดดันสูง'],
    racialBonuses: 'โดดเด่นด้านพลังโจมตีและแรงข่มขู่',
    culturalNotes: 'มักซ่อนตัวหรือเคลื่อนไหวใต้มิติลับ',
    discoverySource: 'heard_rumor',
    discoveryDetail: `รับรู้ร่องรอยเผ่า Demon จากเหตุการณ์: "${cleanActionText.slice(0, 40)}"`,
  });
  maybeAddRace(/(ครึ่งสัตว์|beastkin|จิ้งจอก|หมาป่า|หูสัตว์)/, {
    name: 'Beastkin (ครึ่งสัตว์)',
    category: 'Wilderness Kin',
    summary: 'เผ่าพันธุ์นักรบผู้มีสัญชาตญาณและประสาทสัมผัสเฉียบคม',
    traits: ['สัญชาตญาณไว', 'พละกำลังปะทะสูง'],
    racialBonuses: 'ได้เปรียบด้าน STR และ AGI',
    culturalNotes: 'รวมตัวตามเมืองชายแดนและกิลด์นักผจญภัย',
    discoverySource: 'heard_rumor',
    discoveryDetail: `ได้ยินเบาะแสเผ่า Beastkin ระหว่างเหตุการณ์: "${cleanActionText.slice(0, 40)}"`,
  });
  maybeAddRace(/(มังกร|dragonkin|เกล็ดมังกร)/, {
    name: 'Dragonkin (สายเลือดมังกร)',
    category: 'Ancient Bloodline',
    summary: 'ผู้สืบสายเลือดมังกรโบราณที่มีแก่นมานาเข้มข้นและเกียรติยศสูง',
    traits: ['กายาแกร่ง', 'แก่นมานาเข้มข้น'],
    racialBonuses: 'ต้านทานความเสียหายและเวทธาตุระดับสูง',
    culturalNotes: 'มักเฝ้ารักษาโบราณสถานหรือเป็นยอดฝีมือในตำนาน',
    discoverySource: /(ตำรา|หนังสือ)/.test(trimmed) ? 'read_book' : 'lore_study',
    discoveryDetail: `สืบค้นพบตำนานเผ่า Dragonkin จากเหตุการณ์: "${cleanActionText.slice(0, 40)}"`,
  });
  maybeAddRace(/(ภูต|วิญญาณ|spirit|fae|แฟรี่)/, {
    name: 'Spirit (ภูตวิญญาณ)',
    category: 'Ethereal Realm',
    summary: 'สิ่งมีชีวิตกึ่งมานาที่ผูกพันกับธาตุและสถานที่ศักดิ์สิทธิ์',
    traits: ['ไร้ตัวตนชั่วขณะ', 'ควบคุมมานาธาตุ'],
    racialBonuses: 'เชี่ยวชาญการร่ายเวทและฟื้นฟูมานาธรรมชาติ',
    culturalNotes: 'มักปรากฏกายเฉพาะผู้มีสัมผัสละเอียดอ่อน ณ ศาลเจ้าหรือป่าลึก',
    discoverySource: 'lore_study',
    discoveryDetail: `รับรู้การมีอยู่ของเผ่า Spirit ณ ${locShort}`,
  });

  // Offline Dynamic NPC Encounter with hidden profile (progressive reveal ready)
  const nextTurnNum = session.turn + 1;
  const isEncounterCue = /(พบ|เจอ|ทัก|คุยกับ|ถามคน|ร้าน|พ่อค้า|คนแปลกหน้า|สำรวจ|ตรวจสอบ)/.test(trimmed);
  let newCharacters: TurnResult['newCharacters'];
  if (
    mode === 'ic' &&
    session.cast.length < 4 &&
    ((!comp && nextTurnNum >= 2 && session.cast.length === 0) ||
      (isEncounterCue && nextTurnNum % 2 === 0) ||
      nextTurnNum % 4 === 0)
  ) {
    const npcTemplates: Array<NonNullable<TurnResult['newCharacters']>[number]> = [
      {
        name: 'ลูคัส เวนท์',
        gender: 'ชาย',
        role: 'นักสืบข่าวกรองอิสระ',
        raceName: 'Human (มนุษย์)',
        appearance: 'ชายหนุ่มผมสีน้ำตาลเข้ม ดวงตาสีเขียว สวมโค้ตยาวสีเทาหม่น',
        mood: 'ช่างสังเกต',
        stance: 'เป็นกลาง',
        secret: 'กำลังสืบหาเบาะแสของกลุ่มอิทธิพลลับในย่านนี้',
        voiceTone: 'playful',
        personalityTraits: ['รอบคอบ', 'พูดติดตลกแต่แฝงคม'],
        backstory: `เคยทำงานให้สภาข่าวกรองประจำ ${locShort} ก่อนออกมาเป็นสายอิสระ`,
        initialEmotion: 'smirk',
        initialKnownFields: ['name', 'appearance'],
      },
      {
        name: 'เซเรน่า ซิลเวอร์ลีฟ',
        gender: 'หญิง',
        role: 'นักจดบันทึกอักขระโบราณ',
        raceName: 'Elf (เอลฟ์)',
        appearance: 'หญิงสาวผมยาวสีเงิน ดวงตาสีอำพัน มีหูเรียวเล็กซ่อนใต้ผ้าคลุม',
        mood: 'ระมัดระวัง',
        stance: 'น่าสงสัย',
        secret: 'กำลังตามหาชิ้นส่วนศิลาที่ถูกขโมยมาจากวิหารป่า',
        voiceTone: 'kuudere',
        personalityTraits: ['เยือกเย็น', 'รักษาคำพูด'],
        backstory: `เดินทางมายัง ${locShort} เพื่อตรวจสอบความผันผวนของกระแสมานา`,
        initialEmotion: 'mystery',
        initialKnownFields: ['name', 'appearance'],
      },
      {
        name: 'คารอน เร้ดแฟงก์',
        gender: 'ชาย',
        role: 'ทหารรับจ้างลาดตระเวน',
        raceName: 'Beastkin (ครึ่งสัตว์)',
        appearance: 'นักรบร่างสูงโปร่ง ผมสีแดงเพลิง ดวงตาสีทองคมกริบ',
        mood: 'ตื่นตัว',
        stance: 'พันธมิตร',
        secret: 'มีค่าหัวเก่าติดตัวจากเหตุการณ์ปะทะที่เมืองชายแดน',
        voiceTone: 'stoic',
        personalityTraits: ['ซื่อสัตย์', 'ตรงไปตรงมา'],
        backstory: `รับจ้างคุ้มกันเส้นทางรอบ ${locShort} เพื่อปกป้องชาวเมือง`,
        initialEmotion: 'action',
        initialKnownFields: ['name', 'appearance'],
      },
    ];
    const candidate = npcTemplates.find(
      (tpl) => !session.cast.some((c) => c.name.toLowerCase() === tpl.name.toLowerCase()),
    );
    if (candidate) {
      newCharacters = [candidate];
    }
  }

  // Offline Overhauled Dynamic Quest Updates
  const activeQuest = session.rpg.quests.find((q) => q.status === 'active');
  const isQuestAction = isAction || isPolitical || isEconomic || /(สำรวจ|ค้นหา|เบาะแส|ช่วย|เจรจา|สืบ)/.test(trimmed);
  const questUpdates: NonNullable<TurnResult['rpgDelta']>['questUpdates'] = [];
  if (activeQuest && isQuestAction && mode === 'ic') {
    const pendingMilestone = (activeQuest.milestones || []).find((m) => !m.done);
    const currentPct = activeQuest.progressPercent ?? 0;
    const willComplete = currentPct >= 66 && (isAction || isWarm || isPolitical);
    questUpdates.push({
      title: activeQuest.title,
      status: willComplete ? 'completed' : 'active',
      category: activeQuest.category || 'personal',
      completeMilestones: pendingMilestone ? [pendingMilestone.label] : undefined,
      addMilestones:
        !willComplete && !pendingMilestone ? [`คืบหน้า ณ ${locShort}: ${cleanActionText.slice(0, 28)}`] : undefined,
      updateNote: willComplete
        ? `สำเร็จภารกิจจากการตัดสินใจในจังหวะที่ ${nextTurnNum}`
        : `คืบหน้าจากการกระทำ: "${cleanActionText.slice(0, 32)}"`,
    });
  } else if (!activeQuest && mode === 'ic') {
    const newNpc = newCharacters?.[0];
    questUpdates.push({
      title: newNpc ? `คำขอของ ${newNpc.name}` : `ปริศนาแห่ง ${locShort}`,
      status: 'active',
      category: newNpc ? 'npc_request' : 'personal',
      description: newNpc
        ? `${newNpc.name} ต้องการผู้ช่วยตรวจสอบความเคลื่อนไหวผิดปกติใน ${locShort}`
        : `แกะรอยเหตุการณ์ที่เพิ่งเกิดขึ้นรอบ ${locShort}`,
      giverNpcName: newNpc?.name,
      addMilestones: ['สืบหาเบาะแสเบื้องต้น', 'เผชิญหน้าต้นตอของเหตุการณ์'],
      rewardSummary: '+40 XP · +25 G · ความไว้วางใจ',
      updateNote: 'ได้รับภารกิจใหม่ระหว่างการเดินทาง',
    });
  }

  // Realistic Gold & Optional Loot Items (no free gold on pure rest/idle turns)
  const isLootCue = /(ค้น|เก็บ|สมบัติ|หีบ|รางวัล|ล่า|ซาก)/.test(trimmed);
  const goldDelta = isRestOrHeal ? 0 : isEconomic ? 14 : isAction || isLootCue ? 8 : 0;
  const maxSlots = session.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS;
  const newItems: string[] = [];
  if (isLootCue && !isRestOrHeal && session.items.length < maxSlots && nextTurnNum % 2 === 0) {
    const lootPool = ['สมุนไพรฟื้นพลัง', 'ผลึกมานาขนาดเล็ก', 'บันทึกเบาะแสเก่า', 'เหรียญตราปริศนา'];
    const picked = lootPool.find((item) => !session.items.includes(item));
    if (picked) newItems.push(picked);
  }

  return {
    narration,
    emotion,
    protagonistEmotion: isAction ? 'action' : isWarm ? 'warm' : isRestOrHeal ? 'neutral' : emotion,
    npcEmotions: comp ? { [comp.name]: emotion } : undefined,
    mood,
    tension: Math.min(95, Math.max(15, session.tension + (isAction ? 10 : isRestOrHeal ? -12 : -3))),
    affinityDelta,
    relationshipNote: isWarm && comp ? `${comp.name} รู้สึกประทับใจในท่าทีของคุณ` : undefined,
    sfxCallout,
    regenerationSource,
    protagonistUpdate,
    protagonistTraitShifts,
    statMasteryGains,
    newCharacters,
    npcKnowledgeReveals,
    discoveredRaces: discoveredRaces.length > 0 ? discoveredRaces : undefined,
    newItems: newItems.length > 0 ? newItems : undefined,
    rpgDelta: {
      hpDelta: isRestOrHeal ? 28 : 0,
      mpDelta: isRestOrHeal ? 24 : isAction ? -5 : 0,
      xpDelta: dungeonMindCheck?.passed ? 32 : 22,
      goldDelta,
      questUpdates: questUpdates.length > 0 ? questUpdates : undefined,
    },
    skillMasteryGains,
    worldMeterDeltas,
    trackerDeltas: worldMeterDeltas,
    newTrackers: newTrackers.length > 0 ? newTrackers : undefined,
    politicsDeltas,
    economyDeltas,
    achievementUnlocked,
    dungeonMindCheck,
    newMemory: `ตอนที่ ${session.turn + 1}: ${trimmed.slice(0, 65)}`,
    worldTimeAdvanceMinutes: isRestOrHeal ? 180 : isAction ? 25 : 20,
    suggestedActions: comp
      ? [
          buildEmotionalSuggestion(
            `*หันไปส่งสัญญาณให้ ${comp.name}* "เดินหน้าต่อกันเถอะ อย่าให้เสียจังหวะนี้"`,
            'action',
            '🔥',
            'ฮึกเหิม · ลุยต่อ',
            'str',
            session.rpg.skills[1]?.id,
            0,
          ),
          buildEmotionalSuggestion(
            '*ตรวจสอบกระแสข่าว เบาะแส และราคาสินค้าในเขตนี้ให้ละเอียด*',
            'mystery',
            '🔍',
            'รอบคอบ · ไขปริศนา',
            'int',
            session.rpg.skills[0]?.id,
            1,
          ),
          buildEmotionalSuggestion(
            '*หยั่งเชิงเจรจากับผู้มีอิทธิพลในพื้นที่เพื่อเปิดทางหรือลดแรงเสียดทานทางการเมือง*',
            'smirk',
            '🤝',
            'ลูกล่อลูกชน · การทูต',
            'cha',
            undefined,
            2,
          ),
        ]
      : [
          buildEmotionalSuggestion(
            '*ก้าวต่อไปยังจุดที่มีร่องรอยชัดเจนที่สุด*',
            'action',
            '⚡',
            'เด็ดเดี่ยว · รุกคืบ',
            'agi',
            session.rpg.skills[1]?.id,
            0,
          ),
          buildEmotionalSuggestion(
            '*หยุดซุ่มสังเกตการณ์เพื่อจับจังหวะศัตรูและความเคลื่อนไหวทางการเมือง*',
            'mystery',
            '🕵️',
            'ระมัดระวัง · สืบสวน',
            'int',
            session.rpg.skills[0]?.id,
            1,
          ),
          buildEmotionalSuggestion(
            '*แวะประเมินราคาสินค้าในตลาดท้องถิ่นและพูดคุยแลกเปลี่ยนข่าวกรอง*',
            'warm',
            '🪙',
            'เจรจา · การค้า',
            'cha',
            undefined,
            2,
          ),
        ],
    engineLabel: 'LOCAL TEMPLATE ENGINE · OFFLINE',
  };
}

export function generateLocalEpisodeRecap(session: SessionState): EpisodeSummary {
  const comp = session.cast[0];
  const recentMems = session.memories.slice(-4);
  return {
    id: `ep-${Date.now()}`,
    arcNumber: session.arcNumber,
    episodeNumber: session.episodeNumber,
    title: `บทที่ ${session.episodeNumber}: เงาที่เปลี่ยนไป ณ ${session.location.split('—')[0].trim()}`,
    recapBullets:
      recentMems.length > 0
        ? recentMems
        : [`${session.world.protagonist.name} ก้าวผ่านเหตุการณ์สำคัญใน ${session.location}`],
    affinityHighlight: comp
      ? `${comp.name} อยู่ในระดับ "${comp.relationshipTier}" (${comp.affinity}%)`
      : 'เดินทางฉายเดี่ยวและสั่งสมประสบการณ์อย่างต่อเนื่อง',
    nextEpisodeHook: `ตอนต่อไป: เป้าหมาย "${session.objective}" กำลังจะเปิดเผยความจริงอีกด้านที่ไม่มีใครคาดคิด`,
    completedAtTurn: session.turn,
  };
}

export function generateProceduralAnimePortraitDataUrl({
  name,
  gender = '',
  role = '',
  appearance = '',
  mood = '',
  genre = '',
  variantOffset = 0,
}: {
  name: string;
  gender?: string;
  role?: string;
  appearance?: string;
  mood?: string;
  genre?: string;
  accentHex?: string;
  variantOffset?: number;
}): string {
  return resolveCharacterAnimePortrait({
    name,
    gender,
    role,
    appearance,
    mood,
    genre,
    variantOffset,
  });
}

export function generateProceduralSceneCgDataUrl({
  location,
  mood,
  accentHex = '#7c5cff',
}: {
  location: string;
  mood: string;
  accentHex?: string;
}): string {
  const combined = `${location} ${mood}`.toLowerCase();
  const skyTop = /(แดง|วิกฤต|ปะทะ|โกรธ|blood|crimson)/.test(combined) ? '#260812' : '#090d1e';
  const skyBottom = /(นีออน|ไซเบอร์|cyber|neon)/.test(combined) ? '#0e7490' : accentHex;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="68%" stop-color="${skyBottom}" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#090b10"/>
      </linearGradient>
      <radialGradient id="moon" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
        <stop offset="60%" stop-color="${skyBottom}" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="${skyBottom}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="800" height="450" fill="url(#sky)"/>
    <circle cx="590" cy="128" r="105" fill="url(#moon)"/>
    <circle cx="590" cy="128" r="38" fill="#f8fafc" opacity="0.9"/>
    <path d="M0,335 L110,270 L215,310 L340,235 L465,305 L610,245 L725,295 L800,260 L800,450 L0,450Z" fill="#0d1120" opacity="0.78"/>
    <path d="M0,380 L160,340 L310,370 L500,325 L660,365 L800,335 L800,450 L0,450Z" fill="#07090f"/>
    <g fill="#ffffff" opacity="0.55">
      <circle cx="140" cy="90" r="1.8"/><circle cx="230" cy="64" r="1.4"/><circle cx="380" cy="112" r="2"/>
      <circle cx="480" cy="58" r="1.5"/><circle cx="710" cy="84" r="2"/><circle cx="290" cy="180" r="2.4"/>
    </g>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
