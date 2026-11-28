import { PRESET_WORLDS } from '../data/presets';
import type {
  PlayHistoryItem,
  RpgState,
  SaveSlot,
  SessionState,
  SuggestedActionInput,
  TurnSnapshot,
  WorldConfig,
} from '../types';
import {
  BAG_TIER_CATALOG,
  DEFAULT_INVENTORY_SLOTS,
  buildDefaultPersonalityProfile,
  buildInitialRaces,
  computeNpcKnowledgePercent,
  generateNpcFullProfile,
  normalizeQuestEntry,
  normalizeStatMastery,
} from './dynamicRpgEngine';
import { buildDefaultWorldMeters } from './gameSystems';
import {
  buildInitialEconomy,
  buildInitialPolitics,
  buildInitialRealmsAndNodes,
  migrateEndingsToAchievements,
  normalizeSkill,
  normalizeSuggestedActions,
} from './simulationEngine';
import {
  buildInitialRpgState,
  getRelationshipTier,
  inferSceneKeyForLocation,
  resolveSceneBackdrop,
} from './storyEngine';
import {
  inferDefaultVoiceTone,
  normalizeVoiceToneId,
  resolveCharacterAnimePortrait,
  resolveUniqueCharacterPortrait,
} from './voiceTone';
import { createInitialWorldClock } from './worldClock/worldClock';
import { enrichCastMember, initializeNpcToNpcRelationships } from './npcSimulation/npcEngine';
import { normalizeAdultProfile } from './adultContent';
import { buildInitialHaremState, normalizeHaremConfig } from './haremEngine';
import { buildInitialFamilyTree } from './relationships/familyTreeEngine';
import { buildInitialStronghold } from './crafting/craftingAndBaseEngine';
import { buildInitialInvestigationState } from './investigation/investigationEngine';
import { buildDefaultPartyLineup, buildInitialTacticalState } from './tactical/combatEngine';
import { normalizeNodeExplorationState } from './map/travelEncounterEngine';
import {
  buildInitialKingdomState,
  buildInitialMarriages,
  buildInitialVentures,
} from './sovereign/sovereignEngine';
import { normalizeGenderOption } from './voiceTone';

export const MAX_ACTIVE_SNAPSHOTS = 35;
export const MAX_INLINE_CG_SNAPSHOTS = 5;
export const MAX_HISTORY_NESTED_SNAPSHOTS = 3;

export function toFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function safeWriteLocalStorage(
  key: string,
  value: unknown,
  storage?: Pick<Storage, 'setItem'>,
): { ok: boolean; quotaExceeded: boolean } {
  const target =
    storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!target) return { ok: false, quotaExceeded: false };
  try {
    target.setItem(key, JSON.stringify(value));
    return { ok: true, quotaExceeded: false };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
    };
  }
}

export function sanitizePortraitMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cleaned: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (
      typeof key === 'string' &&
      key.trim() &&
      typeof val === 'string' &&
      val.trim() &&
      !val.startsWith('data:image/svg+xml')
    ) {
      cleaned[key] = val;
    }
  }
  return cleaned;
}

export function pruneSnapshotsForStorage(
  snapshots: TurnSnapshot[] | undefined | null,
  maxSnapshots = MAX_ACTIVE_SNAPSHOTS,
  maxCgInlineCount = MAX_INLINE_CG_SNAPSHOTS,
): TurnSnapshot[] {
  if (!Array.isArray(snapshots) || snapshots.length === 0) return [];
  const sliced = snapshots.length > maxSnapshots ? snapshots.slice(-maxSnapshots) : [...snapshots];
  const keepCgFromIndex = Math.max(0, sliced.length - maxCgInlineCount);
  return sliced.map((snap, idx) => {
    if (
      idx < keepCgFromIndex &&
      typeof snap.sceneCgUrl === 'string' &&
      snap.sceneCgUrl.startsWith('data:image/')
    ) {
      return {
        ...snap,
        sceneCgUrl: undefined,
      };
    }
    return snap;
  });
}

export function compactHistoryItemForStorage(item: PlayHistoryItem): PlayHistoryItem {
  if (!item?.session) return item;
  const trimmedSnapshots = pruneSnapshotsForStorage(
    item.session.turnSnapshots,
    MAX_HISTORY_NESTED_SNAPSHOTS,
    1,
  );
  return {
    ...item,
    session: {
      ...item.session,
      turnSnapshots: trimmedSnapshots,
    },
  };
}

export function persistHistorySafely(
  storageKey: string,
  history: PlayHistoryItem[],
  storage?: Pick<Storage, 'setItem'>,
): { ok: boolean; keptCount: number; quotaExceeded: boolean } {
  const compacted = history.map((item) => compactHistoryItemForStorage(item));
  const primary = safeWriteLocalStorage(storageKey, compacted, storage);
  if (primary.ok) {
    return { ok: true, keptCount: compacted.length, quotaExceeded: false };
  }
  if (!primary.quotaExceeded) {
    return { ok: false, keptCount: compacted.length, quotaExceeded: false };
  }

  const limits = [15, 8, 3, 1];
  for (const limit of limits) {
    const trimmed = compacted.slice(0, limit).map((item, idx) => ({
      ...item,
      session: {
        ...item.session,
        turnSnapshots: idx === 0 ? item.session.turnSnapshots.slice(-1) : [],
        messages:
          idx === 0
            ? item.session.messages
            : Array.isArray(item.session.messages)
              ? item.session.messages.slice(-8)
              : [],
        sceneCgUrl:
          idx === 0 || !item.session.sceneCgUrl?.startsWith('data:image/')
            ? item.session.sceneCgUrl
            : undefined,
      },
    }));
    const attempt = safeWriteLocalStorage(storageKey, trimmed, storage);
    if (attempt.ok) {
      return { ok: true, keptCount: trimmed.length, quotaExceeded: true };
    }
  }

  return { ok: false, keptCount: 0, quotaExceeded: true };
}

export function normalizeWorldConfig(
  rawWorld: Partial<WorldConfig> | null | undefined,
  fallbackWorld: WorldConfig = PRESET_WORLDS[0],
): WorldConfig {
  const base = rawWorld && typeof rawWorld === 'object' ? rawWorld : {};
  const fallbackPro = fallbackWorld.protagonist;
  const rawPro =
    base.protagonist && typeof base.protagonist === 'object'
      ? base.protagonist
      : fallbackPro;

  const proGender = normalizeGenderOption(rawPro?.gender || fallbackPro.gender);
  const normalizedPro = {
    ...fallbackPro,
    ...rawPro,
    name: rawPro?.name || fallbackPro.name,
    gender: proGender,
    role: rawPro?.role || fallbackPro.role || 'ผู้เริ่มต้นเส้นทาง',
    appearance: rawPro?.appearance || fallbackPro.appearance || '',
    persona: rawPro?.persona || 'รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง',
    raceId: rawPro?.raceId || 'race-human',
    raceName: rawPro?.raceName || 'Human (มนุษย์)',
    personalityProfile:
      rawPro?.personalityProfile ||
      buildDefaultPersonalityProfile(rawPro?.persona),
    voiceTone: rawPro?.voiceTone
      ? normalizeVoiceToneId(rawPro.voiceTone)
      : inferDefaultVoiceTone({
          gender: proGender,
          role: rawPro?.role,
          personality: rawPro?.persona,
        }),
    portraitUrl: resolveCharacterAnimePortrait({
      name: rawPro?.name || fallbackPro.name,
      gender: proGender,
      role: rawPro?.role,
      appearance: rawPro?.appearance,
      genre: base.genre || fallbackWorld.genre,
      explicitUrl: rawPro?.portraitUrl,
    }),
  };

  const rawComp = base.companion;
  const normalizedComp =
    base.hasCompanion === false || rawComp === null
      ? null
      : rawComp && typeof rawComp === 'object'
        ? (() => {
            const compGender = normalizeGenderOption(rawComp.gender);
            return {
              ...rawComp,
              name: rawComp.name || 'คู่หูนิรนาม',
              gender: compGender,
              role: rawComp.role || 'คู่บทบาทหลัก',
              appearance: rawComp.appearance || '',
              personality: rawComp.personality || 'ระแวดระวัง',
              initialMood: rawComp.initialMood || 'สังเกตการณ์',
              voiceTone: rawComp.voiceTone
                ? normalizeVoiceToneId(rawComp.voiceTone)
                : inferDefaultVoiceTone({
                    gender: compGender,
                    role: rawComp.role,
                    personality: rawComp.personality,
                  }),
              portraitUrl: resolveCharacterAnimePortrait({
                name: rawComp.name || 'คู่หูนิรนาม',
                gender: compGender,
                role: rawComp.role,
                appearance: rawComp.appearance,
                mood: rawComp.initialMood,
                genre: base.genre || fallbackWorld.genre,
                explicitUrl: rawComp.portraitUrl,
                excludeUrls: [normalizedPro.portraitUrl],
              }),
            };
          })()
        : null;

  return {
    ...fallbackWorld,
    ...base,
    id: base.id || fallbackWorld.id,
    title: base.title || fallbackWorld.title,
    genre: base.genre || fallbackWorld.genre,
    location: base.location || fallbackWorld.location,
    initialObjective: base.initialObjective || fallbackWorld.initialObjective,
    worldRules: base.worldRules || fallbackWorld.worldRules,
    worldBoundaries: base.worldBoundaries || base.worldRules || fallbackWorld.worldBoundaries,
    powerSystem: base.powerSystem || fallbackWorld.powerSystem,
    worldScale: base.worldScale || fallbackWorld.worldScale,
    outerWorldConcept: base.outerWorldConcept ?? fallbackWorld.outerWorldConcept,
    universePrompt: base.universePrompt ?? fallbackWorld.universePrompt,
    powerTags: Array.isArray(base.powerTags) ? base.powerTags : fallbackWorld.powerTags,
    powerSpecs: Array.isArray(base.powerSpecs) ? base.powerSpecs : fallbackWorld.powerSpecs,
    sovereignPreset: base.sovereignPreset || fallbackWorld.sovereignPreset,
    genreCohesion: base.genreCohesion || fallbackWorld.genreCohesion,
    unboundCreativity: base.unboundCreativity ?? fallbackWorld.unboundCreativity,
    isStorytellerBlank: base.isStorytellerBlank ?? fallbackWorld.isStorytellerBlank,
    startingLocationPool: Array.isArray(base.startingLocationPool)
      ? base.startingLocationPool
      : fallbackWorld.startingLocationPool,
    openingHookPool: Array.isArray(base.openingHookPool)
      ? base.openingHookPool
      : fallbackWorld.openingHookPool,
    adultProfile: normalizeAdultProfile(
      base.adultProfile || fallbackWorld.adultProfile,
      Boolean(base.isMature || fallbackWorld.isMature),
    ),
    haremConfig:
      base.haremConfig || fallbackWorld.haremConfig
        ? normalizeHaremConfig(
            base.haremConfig || fallbackWorld.haremConfig,
            Boolean((base.haremConfig || fallbackWorld.haremConfig)?.enabled),
          )
        : undefined,
    hasCompanion: base.hasCompanion ?? Boolean(normalizedComp),
    protagonist: normalizedPro,
    companion: normalizedComp,
    initialItems: Array.isArray(base.initialItems) ? base.initialItems : fallbackWorld.initialItems || [],
    initialSuggestions: Array.isArray(base.initialSuggestions)
      ? base.initialSuggestions
      : fallbackWorld.initialSuggestions || [],
  };
}

export function normalizeSession(
  rawInput: Partial<SessionState> | null | undefined,
  fallbackWorld: WorldConfig = PRESET_WORLDS[0],
): SessionState {
  const raw = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Partial<SessionState>;
  const safeWorld = normalizeWorldConfig(raw.world, fallbackWorld);

  const turn = Math.max(1, Math.round(toFiniteNumber(raw.turn, 1)));
  const arcNumber = Math.max(1, Math.round(toFiniteNumber(raw.arcNumber, 1)));
  const episodeNumber = Math.max(1, Math.round(toFiniteNumber(raw.episodeNumber, 1)));
  const turnsInEpisode = Math.max(1, Math.round(toFiniteNumber(raw.turnsInEpisode, 1)));
  const coerceDisplayText = (val: unknown): string => {
    if (typeof val === 'string') return val.trim();
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const candidate =
        obj.name ?? obj.title ?? obj.label ?? obj.summary ?? obj.text ?? obj.description;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
    return '';
  };
  const safeItems = Array.isArray(raw.items)
    ? raw.items.map(coerceDisplayText).filter((item) => item.length > 0)
    : [];
  const safeLocation = raw.location || safeWorld.location || 'จุดเริ่มต้น';
  const sceneKey = resolveSceneBackdrop(raw.sceneKey, safeWorld, safeLocation).key;

  const usedCastPortraits = new Set<string>(
    [safeWorld.protagonist?.portraitUrl].filter((u): u is string => Boolean(u)),
  );
  const cast = Array.isArray(raw.cast)
    ? raw.cast.map((c) => {
        const aff = Math.max(0, Math.min(100, Math.round(toFiniteNumber(c.affinity, 35))));
        const resolvedTone = c.voiceTone
          ? normalizeVoiceToneId(c.voiceTone)
          : inferDefaultVoiceTone({
              gender: c.gender,
              role: c.role,
              personality: `${c.mood || ''} ${c.stance || ''}`,
            });
        const portraitRes = resolveUniqueCharacterPortrait({
          name: c.name,
          gender: c.gender,
          role: c.role,
          appearance: c.appearance,
          mood: c.mood,
          genre: safeWorld.genre,
          explicitUrl: c.portraitUrl,
          excludeUrls: usedCastPortraits,
          seed: c.id || c.name,
        });
        usedCastPortraits.add(portraitRes.url);
        if (!c.knowledgeProfile || !c.stats || !c.skills) {
          return generateNpcFullProfile({
            id: c.id,
            name: c.name || 'ตัวละครนิรนาม',
            gender: c.gender || 'ไม่ระบุ',
            role: c.role || 'ตัวละครในเรื่อง',
            raceName: c.raceName,
            appearance: c.appearance || '',
            mood: c.mood || 'สังเกตการณ์',
            affinity: aff,
            relationshipTier: c.relationshipTier || getRelationshipTier(aff),
            trustNotes: Array.isArray(c.trustNotes)
              ? c.trustNotes.map(coerceDisplayText).filter(Boolean)
              : [],
            isPrimary: c.isPrimary,
            stance: c.stance,
            secret: c.secret,
            voiceTone: resolvedTone,
            portraitUrl: portraitRes.url,
            genre: safeWorld.genre,
            stats: c.stats,
            skills: c.skills,
            personalityTraits: Array.isArray(c.personalityTraits)
              ? c.personalityTraits.map(coerceDisplayText).filter(Boolean)
              : c.personalityTraits,
            backstory: c.backstory,
            initialEmotion: c.currentEmotion || 'neutral',
            initialKnownFields: c.knowledgeProfile?.knownFields,
          });
        }
        return {
          ...c,
          raceName: c.raceName || 'Human (มนุษย์)',
          currentEmotion: c.currentEmotion || 'neutral',
          voiceTone: resolvedTone,
          portraitUrl: portraitRes.url,
          ...(portraitRes.exhaustedCatalog ? { pendingAiPortrait: true } : {}),
          affinity: aff,
          relationshipTier: c.relationshipTier || getRelationshipTier(aff),
          trustNotes: Array.isArray(c.trustNotes)
            ? c.trustNotes.map(coerceDisplayText).filter(Boolean)
            : [],
          personalityTraits: Array.isArray(c.personalityTraits)
            ? c.personalityTraits.map(coerceDisplayText).filter(Boolean)
            : c.personalityTraits,
          haremStatus: c.haremStatus || 'none',
          haremArchetype: c.haremArchetype,
          jealousy: typeof c.jealousy === 'number' ? c.jealousy : 0,
          haremJoinedTurn: c.haremJoinedTurn,
          knowledgeProfile: {
            ...c.knowledgeProfile,
            knowledgePercent: computeNpcKnowledgePercent(c.knowledgeProfile),
          },
        };
      })
    : [];

  const baseRpg = buildInitialRpgState(safeWorld);
  const rawInputRpg = raw.rpg && typeof raw.rpg === 'object' ? (raw.rpg as Partial<RpgState>) : null;
  const rawRpg = (rawInputRpg || baseRpg) as Partial<RpgState>;
  const hasExplicitSlots =
    typeof rawInputRpg?.maxInventorySlots === 'number' &&
    Number.isFinite(rawInputRpg.maxInventorySlots) &&
    rawInputRpg.maxInventorySlots >= DEFAULT_INVENTORY_SLOTS;
  // Preserve legacy saves that held >6 items prior to the slot-limit system without deadlocking them.
  const migratedMaxSlots = hasExplicitSlots
    ? rawInputRpg!.maxInventorySlots!
    : safeItems.length > DEFAULT_INVENTORY_SLOTS
      ? Math.min(28, safeItems.length)
      : DEFAULT_INVENTORY_SLOTS;

  const maxHp = Math.max(1, Math.round(toFiniteNumber(rawRpg.maxHp, baseRpg.maxHp)));
  const maxMp = Math.max(0, Math.round(toFiniteNumber(rawRpg.maxMp, baseRpg.maxMp)));
  const normalizedRpg: RpgState = {
    level: Math.max(1, Math.round(toFiniteNumber(rawRpg.level, baseRpg.level))),
    xp: Math.max(0, Math.round(toFiniteNumber(rawRpg.xp, 0))),
    xpToNext: Math.max(10, Math.round(toFiniteNumber(rawRpg.xpToNext, baseRpg.xpToNext))),
    hp: Math.max(0, Math.min(maxHp, Math.round(toFiniteNumber(rawRpg.hp, maxHp)))),
    maxHp,
    mp: Math.max(0, Math.min(maxMp, Math.round(toFiniteNumber(rawRpg.mp, maxMp)))),
    maxMp,
    gold: Math.max(0, Math.round(toFiniteNumber(rawRpg.gold, baseRpg.gold))),
    unspentPoints: Math.max(0, Math.round(toFiniteNumber(rawRpg.unspentPoints, 0))),
    stats: {
      str: Math.max(1, Math.round(toFiniteNumber(rawRpg.stats?.str, baseRpg.stats.str))),
      agi: Math.max(1, Math.round(toFiniteNumber(rawRpg.stats?.agi, baseRpg.stats.agi))),
      int: Math.max(1, Math.round(toFiniteNumber(rawRpg.stats?.int, baseRpg.stats.int))),
      cha: Math.max(1, Math.round(toFiniteNumber(rawRpg.stats?.cha, baseRpg.stats.cha))),
      lck: Math.max(1, Math.round(toFiniteNumber(rawRpg.stats?.lck, baseRpg.stats.lck))),
    },
    statMastery: normalizeStatMastery(rawRpg.statMastery),
    maxInventorySlots: migratedMaxSlots,
    equippedBagId: rawRpg.equippedBagId || BAG_TIER_CATALOG[0].id,
    equippedBagName: rawRpg.equippedBagName || BAG_TIER_CATALOG[0].name,
    skills:
      Array.isArray(rawRpg.skills) && rawRpg.skills.length > 0
        ? rawRpg.skills.map((s) => normalizeSkill(s))
        : baseRpg.skills,
    quests: Array.isArray(rawRpg.quests)
      ? rawRpg.quests.map((q) => normalizeQuestEntry(q, turn))
      : [],
    titles:
      Array.isArray(rawRpg.titles) && rawRpg.titles.length > 0
        ? rawRpg.titles
        : [
            {
              id: 'title-init',
              name: 'ผู้เริ่มต้นเส้นทาง',
              description: `ก้าวแรกในโลก "${safeWorld.title}"`,
              bonusLabel: 'พร้อมปลุกพลัง System',
              unlockedAt: 'ARC 1 · EP.1',
            },
          ],
    activeTitleId: rawRpg.activeTitleId || 'title-init',
  };

  const worldMeters =
    Array.isArray(raw.worldMeters) && raw.worldMeters.length > 0
      ? raw.worldMeters
      : Array.isArray(safeWorld.worldMeters) && safeWorld.worldMeters.length > 0
        ? safeWorld.worldMeters
        : buildDefaultWorldMeters(safeWorld.genre);

  const initialAtlas = buildInitialRealmsAndNodes(safeWorld, safeLocation, sceneKey);
  const realms =
    Array.isArray(raw.map?.realms) && raw.map.realms.length > 0
      ? raw.map.realms
      : initialAtlas.realms;

  const normalizedMapNodes =
    Array.isArray(raw.map?.nodes) && raw.map.nodes.length > 0
      ? raw.map.nodes.map((n, idx) => ({
          ...n,
          connectedTo: Array.isArray(n.connectedTo) ? n.connectedTo : [],
          sceneKey:
            n.sceneKey ||
            inferSceneKeyForLocation(n.name || safeLocation, n.type, safeWorld),
          realmId: n.realmId || realms[idx % realms.length]?.id,
          kingdomName:
            n.kingdomName ||
            realms.find((r) => r.id === (n.realmId || realms[idx % realms.length]?.id))?.name,
          biome:
            n.biome ||
            realms.find((r) => r.id === (n.realmId || realms[idx % realms.length]?.id))?.biome,
          iconKey:
            n.iconKey ||
            (n.type === 'danger' ? 'dungeon' : n.type === 'sanctuary' ? 'shrine' : 'city'),
          subLocations:
            Array.isArray(n.subLocations) && n.subLocations.length > 0
              ? n.subLocations
              : initialAtlas.nodes[idx]?.subLocations || [
                  {
                    id: `sub-${n.id}-plaza`,
                    name: `ลานกลาง ${String(n.name || safeLocation).split('—')[0].trim()}`,
                    iconKey: 'market' as const,
                    districtType: 'market' as const,
                    description: `พื้นที่ศูนย์กลางประจำ ${n.name}`,
                    priceMultiplier: 1.0,
                    npcNames: [],
                    sceneKey: n.sceneKey || sceneKey,
                  },
                ],
          visitCount: typeof n.visitCount === 'number' ? n.visitCount : idx === 0 ? 1 : 0,
          explorationState: normalizeNodeExplorationState(
            n,
            n.id === (raw.map?.currentNodeId || 'node-start') || idx === 0,
          ),
          hasStrongholdOutpost: Boolean(n.hasStrongholdOutpost || idx === 0),
          dangerLevel:
            typeof n.dangerLevel === 'number'
              ? n.dangerLevel
              : n.type === 'danger'
                ? 4
                : n.type === 'mystery'
                  ? 3
                  : 1,
        }))
      : initialAtlas.nodes.map((n, idx) => ({
          ...n,
          explorationState: normalizeNodeExplorationState(n, idx === 0),
          hasStrongholdOutpost: idx === 0,
        }));

  const currentNodeId = raw.map?.currentNodeId || normalizedMapNodes[0]?.id || 'node-start';
  const activeNodeObj =
    normalizedMapNodes.find((n) => n.id === currentNodeId) || normalizedMapNodes[0];
  const currentSubLocationId =
    raw.map?.currentSubLocationId ||
    activeNodeObj?.subLocations?.[0]?.id ||
    initialAtlas.currentSubLocationId;

  const politics =
    raw.politics && Array.isArray(raw.politics.factions) && raw.politics.factions.length > 0
      ? raw.politics
      : buildInitialPolitics(safeWorld, realms);
  const economy =
    raw.economy &&
    Array.isArray(raw.economy.tradeCommodities) &&
    raw.economy.tradeCommodities.length > 0
      ? {
          ...raw.economy,
          wallet: normalizedRpg.gold,
          ledgerLogs: Array.isArray(raw.economy.ledgerLogs) ? raw.economy.ledgerLogs : [],
          investments: Array.isArray(raw.economy.investments) ? raw.economy.investments : [],
        }
      : buildInitialEconomy(safeWorld, normalizedRpg.gold);

  const achievements = Array.isArray(raw.achievements)
    ? raw.achievements
    : Array.isArray(raw.unlockedEndings) && raw.unlockedEndings.length > 0
      ? migrateEndingsToAchievements(raw.unlockedEndings)
      : [];

  const normalizedRaces =
    Array.isArray(raw.races) && raw.races.length > 0
      ? raw.races
      : buildInitialRaces(safeWorld);

  const nowIso = new Date().toISOString();
  const createdAt = raw.createdAt || nowIso;
  const lastPlayedAt = raw.lastPlayedAt || createdAt;
  const tension = Math.max(0, Math.min(100, Math.round(toFiniteNumber(raw.tension, 25))));

  const worldClock =
    raw.worldClock && typeof raw.worldClock === 'object'
      ? {
          ...createInitialWorldClock(safeWorld),
          ...raw.worldClock,
        }
      : createInitialWorldClock(safeWorld);

  const enrichedCast = initializeNpcToNpcRelationships(
    cast.map((member) =>
      enrichCastMember(member, {
        mapNodes: normalizedMapNodes,
        factions: politics.factions,
        currentNodeId,
        timeOfDay: worldClock.timeOfDay,
      }),
    ),
  );

  return {
    sessionId: raw.sessionId || `sess-${Date.now()}`,
    world: {
      ...safeWorld,
      worldMeters,
    },
    arcNumber,
    episodeNumber,
    turnsInEpisode,
    createdAt,
    lastPlayedAt,
    currentChapterTitle:
      raw.currentChapterTitle ||
      `บทที่ ${episodeNumber}: ${safeLocation.split('—')[0].trim()}`,
    totalTurnsPlayed: Math.max(
      1,
      Math.round(toFiniteNumber(raw.totalTurnsPlayed, turn)),
    ),
    episodeArchive: Array.isArray(raw.episodeArchive) ? raw.episodeArchive : [],
    turn,
    location: safeLocation,
    objective: raw.objective || safeWorld.initialObjective || 'สำรวจสถานการณ์ตรงหน้า',
    mood: raw.mood || safeWorld.companion?.initialMood || 'สังเกตการณ์',
    tension,
    sceneKey,
    sceneCgUrl: raw.sceneCgUrl,
    portraitImages: sanitizePortraitMap(raw.portraitImages),
    protagonistEmotion: raw.protagonistEmotion || 'neutral',
    matureMode: Boolean(raw.matureMode || safeWorld.isMature || raw.adultProfile?.enabled),
    adultProfile: normalizeAdultProfile(
      raw.adultProfile || safeWorld.adultProfile,
      Boolean(raw.matureMode || safeWorld.isMature),
    ),
    harem:
      raw.harem && typeof raw.harem === 'object'
        ? {
            ...buildInitialHaremState(safeWorld),
            ...raw.harem,
          }
        : buildInitialHaremState(safeWorld),
    activeSpotlightCastId:
      raw.activeSpotlightCastId && enrichedCast.some((c) => c.id === raw.activeSpotlightCastId)
        ? raw.activeSpotlightCastId
        : enrichedCast.find((c) => c.isPrimary)?.id || enrichedCast[0]?.id,
    storytellerPendingSetup: Boolean(raw.storytellerPendingSetup),
    rpg: normalizedRpg,
    cast: enrichedCast,
    races: normalizedRaces,
    map: {
      currentNodeId,
      currentSubLocationId,
      realms,
      nodes: normalizedMapNodes,
    },
    economy,
    politics,
    kingdom:
      raw.kingdom && typeof raw.kingdom === 'object'
        ? {
            ...buildInitialKingdomState(safeWorld),
            ...raw.kingdom,
            districts: Array.isArray(raw.kingdom.districts)
              ? raw.kingdom.districts
              : buildInitialKingdomState(safeWorld).districts,
            activeDecrees: Array.isArray(raw.kingdom.activeDecrees) ? raw.kingdom.activeDecrees : [],
          }
        : buildInitialKingdomState(safeWorld),
    ventures: Array.isArray(raw.ventures) ? raw.ventures : buildInitialVentures(safeWorld),
    marriages: Array.isArray(raw.marriages)
      ? raw.marriages
      : buildInitialMarriages(safeWorld, enrichedCast),
    achievements,
    unlockedEndings: Array.isArray(raw.unlockedEndings) ? raw.unlockedEndings : [],
    turnSnapshots: pruneSnapshotsForStorage(raw.turnSnapshots),
    affinityHistory: Array.isArray(raw.affinityHistory) ? raw.affinityHistory : [],
    memories: Array.isArray(raw.memories)
      ? raw.memories.map(coerceDisplayText).filter(Boolean)
      : [],
    memoryAnchors: Array.isArray(raw.memoryAnchors) ? raw.memoryAnchors : [],
    worldMeters,
    lorebook: Array.isArray(raw.lorebook) ? raw.lorebook : [],
    items: safeItems,
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    worldClock,
    worldEventLedger: Array.isArray(raw.worldEventLedger) ? raw.worldEventLedger : [],
    consequenceFlags: Array.isArray(raw.consequenceFlags) ? raw.consequenceFlags : [],
    storyBranches: Array.isArray(raw.storyBranches) ? raw.storyBranches : [],
    familyTree:
      raw.familyTree && Array.isArray(raw.familyTree.nodes)
        ? {
            ...raw.familyTree,
            nodes: raw.familyTree.nodes.map((n) => ({ ...n, traits: [...(n.traits || [])] })),
            edges: Array.isArray(raw.familyTree.edges)
              ? raw.familyTree.edges.map((e) => ({ ...e }))
              : [],
          }
        : buildInitialFamilyTree(safeWorld, enrichedCast, turn),
    eventBusLogs: Array.isArray(raw.eventBusLogs) ? raw.eventBusLogs : [],
    gearInventory: Array.isArray(raw.gearInventory) ? raw.gearInventory : [],
    equippedGear: raw.equippedGear && typeof raw.equippedGear === 'object' ? raw.equippedGear : {},
    partyLineup:
      Array.isArray(raw.partyLineup) && raw.partyLineup.length > 0
        ? raw.partyLineup
        : buildDefaultPartyLineup(safeWorld.protagonist.name, enrichedCast),
    stronghold:
      raw.stronghold && Array.isArray(raw.stronghold.facilities) && raw.stronghold.facilities.length > 0
        ? raw.stronghold
        : buildInitialStronghold(normalizedMapNodes, safeWorld),
    investigationCases: (() => {
      if (Array.isArray(raw.investigationCases) && raw.investigationCases.length > 0) {
        return raw.investigationCases;
      }
      return buildInitialInvestigationState(safeWorld, enrichedCast, politics.factions).cases;
    })(),
    investigationClues: (() => {
      if (Array.isArray(raw.investigationClues)) {
        return raw.investigationClues;
      }
      return buildInitialInvestigationState(safeWorld, enrichedCast, politics.factions).clues;
    })(),
    activeTravelEncounter: raw.activeTravelEncounter || null,
    npcDramaQueue: Array.isArray(raw.npcDramaQueue) ? raw.npcDramaQueue : [],
    equippedPerkIds: Array.isArray(raw.equippedPerkIds) ? raw.equippedPerkIds.slice(0, 3) : [],
    tacticalState: (() => {
      if (raw.tacticalState && typeof raw.tacticalState === 'object') {
        const isActive = Boolean(raw.tacticalState.active && raw.tacticalState.enemy);
        return {
          ...raw.tacticalState,
          active: isActive,
          enemy: isActive ? raw.tacticalState.enemy : null,
        };
      }
      return buildInitialTacticalState({
        world: safeWorld,
        rpg: normalizedRpg,
        map: { currentNodeId, currentSubLocationId, realms, nodes: normalizedMapNodes },
        tension,
        turn,
      } as SessionState);
    })(),
    characterChats:
      raw.characterChats && typeof raw.characterChats === 'object' ? raw.characterChats : {},
    suggestedActions: normalizeSuggestedActions(
      raw.suggestedActions as SuggestedActionInput[],
      normalizedRpg.skills,
    ),
  };
}

export function restoreSessionFromSnapshot(
  current: SessionState,
  snap: TurnSnapshot,
): SessionState {
  const restoredSkills = (snap.rpg.skills || []).map((s) => normalizeSkill(s));
  const safeGold = Math.max(0, Math.round(toFiniteNumber(snap.rpg.gold, current.rpg.gold)));

  const restoredCast = (Array.isArray(snap.cast) ? snap.cast : current.cast || []).map((c) => {
    const aff = Math.max(0, Math.min(100, Math.round(toFiniteNumber(c.affinity, 35))));
    if (!c.knowledgeProfile || !c.stats || !c.skills) {
      return generateNpcFullProfile({
        id: c.id,
        name: c.name,
        gender: c.gender || 'ไม่ระบุ',
        role: c.role || 'ตัวละครในเรื่อง',
        raceName: c.raceName,
        appearance: c.appearance || '',
        mood: c.mood || 'สังเกตการณ์',
        affinity: aff,
        relationshipTier: c.relationshipTier || getRelationshipTier(aff),
        trustNotes: [...(c.trustNotes || [])],
        isPrimary: c.isPrimary,
        stance: c.stance,
        secret: c.secret,
        voiceTone: c.voiceTone,
        portraitUrl: c.portraitUrl,
        genre: current.world.genre,
        stats: c.stats,
        skills: c.skills,
        personalityTraits: c.personalityTraits,
        backstory: c.backstory,
        initialEmotion: c.currentEmotion || 'neutral',
      });
    }
    return {
      ...c,
      raceName: c.raceName || 'Human (มนุษย์)',
      trustNotes: [...(c.trustNotes || [])],
      knowledgeProfile: {
        ...c.knowledgeProfile,
        knownFields: [...(c.knowledgeProfile.knownFields || ['name', 'appearance'])],
        revealedTraits: [...(c.knowledgeProfile.revealedTraits || [])],
        revealedStats: [...(c.knowledgeProfile.revealedStats || [])],
        revealedSkills: [...(c.knowledgeProfile.revealedSkills || [])],
        knowledgePercent: computeNpcKnowledgePercent(c.knowledgeProfile),
      },
    };
  });

  const restoredEconomy = snap.economy
    ? {
        ...snap.economy,
        wallet: safeGold,
        tradeCommodities: snap.economy.tradeCommodities.map((c) => ({ ...c })),
        investments: snap.economy.investments.map((i) => ({ ...i })),
        ledgerLogs: (snap.economy.ledgerLogs || []).map((l) => ({ ...l })),
      }
    : current.economy
      ? {
          ...current.economy,
          wallet: safeGold,
        }
      : current.economy;

  const restoredEpisodeArchive = Array.isArray(current.episodeArchive)
    ? current.episodeArchive.filter((ep) => (ep.completedAtTurn || 0) <= snap.turn)
    : [];

  return {
    ...current,
    world: snap.protagonist
      ? {
          ...current.world,
          protagonist: { ...snap.protagonist },
        }
      : current.world,
    turn: snap.turn,
    arcNumber: snap.arcNumber,
    episodeNumber: snap.episodeNumber,
    turnsInEpisode: snap.turnsInEpisode,
    totalTurnsPlayed: Math.min(current.totalTurnsPlayed || snap.turn, snap.turn),
    currentChapterTitle: `บทที่ ${snap.episodeNumber}: ${(snap.location || 'ก้าวแรก').split('—')[0].trim()}`,
    episodeArchive: restoredEpisodeArchive,
    lastPlayedAt: new Date().toISOString(),
    location: snap.location,
    objective: snap.objective,
    mood: snap.mood,
    tension: snap.tension,
    protagonistEmotion: snap.protagonistEmotion || current.protagonistEmotion || 'neutral',
    sceneKey: snap.sceneKey,
    sceneCgUrl: snap.sceneCgUrl,
    portraitImages: snap.portraitImages
      ? sanitizePortraitMap(snap.portraitImages)
      : sanitizePortraitMap(current.portraitImages),
    matureMode: typeof snap.matureMode === 'boolean' ? snap.matureMode : current.matureMode,
    adultProfile: snap.adultProfile
      ? normalizeAdultProfile(snap.adultProfile, Boolean(snap.matureMode ?? current.matureMode))
      : current.adultProfile,
    harem: snap.harem
      ? {
          ...snap.harem,
        }
      : current.harem,
    activeSpotlightCastId:
      snap.activeSpotlightCastId ||
      restoredCast.find((c) => c.isPrimary)?.id ||
      restoredCast[0]?.id,
    storytellerPendingSetup: false,
    items: (Array.isArray(snap.items) ? snap.items : current.items || [])
      .map((item) =>
        typeof item === 'string'
          ? item.trim()
          : item && typeof item === 'object'
            ? String((item as Record<string, unknown>).name || '').trim()
            : '',
      )
      .filter(Boolean),
    cast: restoredCast,
    races: Array.isArray(snap.races)
      ? snap.races.map((r) => ({ ...r, traits: [...(r.traits || [])] }))
      : current.races,
    memories: (Array.isArray(snap.memories) ? snap.memories : current.memories || [])
      .map((mem) =>
        typeof mem === 'string'
          ? mem.trim()
          : mem && typeof mem === 'object'
            ? String(
                (mem as Record<string, unknown>).summary ||
                  (mem as Record<string, unknown>).name ||
                  '',
              ).trim()
            : '',
      )
      .filter(Boolean),
    memoryAnchors: Array.isArray(snap.memoryAnchors)
      ? snap.memoryAnchors.map((a) => ({ ...a }))
      : current.memoryAnchors || [],
    worldMeters: Array.isArray(snap.worldMeters)
      ? snap.worldMeters.map((m) => ({ ...m }))
      : current.worldMeters || [],
    lorebook: (Array.isArray(snap.lorebook) ? snap.lorebook : current.lorebook || []).map((l) => ({
      ...l,
    })),
    rpg: {
      ...snap.rpg,
      gold: safeGold,
      unspentPoints: typeof snap.rpg.unspentPoints === 'number' ? snap.rpg.unspentPoints : 0,
      stats: { ...snap.rpg.stats },
      statMastery: normalizeStatMastery(snap.rpg.statMastery),
      maxInventorySlots:
        snap.rpg.maxInventorySlots || current.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS,
      equippedBagId: snap.rpg.equippedBagId || current.rpg.equippedBagId || BAG_TIER_CATALOG[0].id,
      equippedBagName:
        snap.rpg.equippedBagName || current.rpg.equippedBagName || BAG_TIER_CATALOG[0].name,
      skills: restoredSkills,
      quests: (snap.rpg.quests || []).map((q) => normalizeQuestEntry(q, snap.turn)),
      titles: (snap.rpg.titles || current.rpg.titles || []).map((t) => ({ ...t })),
    },
    map: {
      currentNodeId: snap.map.currentNodeId,
      currentSubLocationId: snap.map.currentSubLocationId || current.map.currentSubLocationId,
      realms: Array.isArray(snap.map.realms)
        ? snap.map.realms.map((r) => ({ ...r }))
        : current.map.realms,
      nodes: (snap.map.nodes || []).map((n) => ({
        ...n,
        connectedTo: [...(n.connectedTo || [])],
        subLocations: n.subLocations
          ? n.subLocations.map((s) => ({ ...s, npcNames: [...(s.npcNames || [])] }))
          : undefined,
      })),
    },
    economy: restoredEconomy,
    politics: snap.politics
      ? {
          ...snap.politics,
          factions: snap.politics.factions.map((f) => ({ ...f })),
          activeEdicts: snap.politics.activeEdicts.map((e) => ({
            ...e,
            restrictedSubTypes: [...(e.restrictedSubTypes || [])],
          })),
          politicalEvents: [...(snap.politics.politicalEvents || [])],
        }
      : current.politics,
    kingdom: snap.kingdom
      ? {
          ...snap.kingdom,
          districts: snap.kingdom.districts.map((d) => ({ ...d })),
          activeDecrees: snap.kingdom.activeDecrees.map((dec) => ({ ...dec })),
        }
      : current.kingdom,
    ventures: Array.isArray(snap.ventures)
      ? snap.ventures.map((v) => ({ ...v }))
      : current.ventures || [],
    marriages: Array.isArray(snap.marriages)
      ? snap.marriages.map((m) => ({ ...m }))
      : current.marriages || [],
    achievements: Array.isArray(snap.achievements)
      ? snap.achievements.map((a) => ({ ...a }))
      : current.achievements || [],
    messages: current.messages.slice(0, snap.messageIndex),
    turnSnapshots: current.turnSnapshots.filter((s) => s.messageIndex < snap.messageIndex),
    affinityHistory: Array.isArray(snap.affinityHistory)
      ? snap.affinityHistory.map((entry) => ({ ...entry }))
      : (current.affinityHistory || []).filter((entry) => entry.turn <= snap.turn),
    worldClock: snap.worldClock ? { ...snap.worldClock } : current.worldClock,
    worldEventLedger: Array.isArray(snap.worldEventLedger)
      ? snap.worldEventLedger.map((e) => ({ ...e }))
      : current.worldEventLedger || [],
    consequenceFlags: Array.isArray(snap.consequenceFlags)
      ? snap.consequenceFlags.map((f) => ({ ...f }))
      : current.consequenceFlags || [],
    storyBranches: Array.isArray(snap.storyBranches)
      ? snap.storyBranches.map((b) => ({ ...b }))
      : current.storyBranches || [],
    familyTree: snap.familyTree
      ? {
          ...snap.familyTree,
          nodes: snap.familyTree.nodes.map((n) => ({ ...n, traits: [...(n.traits || [])] })),
          edges: snap.familyTree.edges.map((e) => ({ ...e })),
        }
      : current.familyTree,
    eventBusLogs: Array.isArray(snap.eventBusLogs)
      ? snap.eventBusLogs.map((log) => ({ ...log, cascades: [...(log.cascades || [])] }))
      : current.eventBusLogs || [],
    gearInventory: Array.isArray(snap.gearInventory)
      ? snap.gearInventory.map((g) => ({ ...g, statBonuses: { ...g.statBonuses } }))
      : current.gearInventory || [],
    equippedGear: snap.equippedGear ? { ...snap.equippedGear } : current.equippedGear || {},
    partyLineup: Array.isArray(snap.partyLineup)
      ? snap.partyLineup.map((p) => ({ ...p }))
      : current.partyLineup || [],
    tacticalState: snap.tacticalState ? { ...snap.tacticalState } : current.tacticalState,
    stronghold: snap.stronghold
      ? { ...snap.stronghold, facilities: snap.stronghold.facilities.map((f) => ({ ...f })) }
      : current.stronghold,
    investigationCases: Array.isArray(snap.investigationCases)
      ? snap.investigationCases.map((c) => ({ ...c, suspects: [...c.suspects] }))
      : current.investigationCases || [],
    investigationClues: Array.isArray(snap.investigationClues)
      ? snap.investigationClues.map((cl) => ({ ...cl }))
      : current.investigationClues || [],
    activeTravelEncounter: snap.activeTravelEncounter ?? null,
    npcDramaQueue: Array.isArray(snap.npcDramaQueue)
      ? snap.npcDramaQueue.map((d) => ({ ...d }))
      : current.npcDramaQueue || [],
    equippedPerkIds: Array.isArray(snap.equippedPerkIds)
      ? [...snap.equippedPerkIds]
      : current.equippedPerkIds || [],
    suggestedActions: normalizeSuggestedActions(
      (snap.suggestedActions || current.suggestedActions) as SuggestedActionInput[],
      restoredSkills,
    ),
  };
}

export function normalizeSaveSlots(rawSaves: unknown): SaveSlot[] {
  if (!Array.isArray(rawSaves)) return [];
  return rawSaves
    .filter((item): item is SaveSlot =>
      Boolean(
        item &&
          typeof item === 'object' &&
          'session' in item &&
          (item as SaveSlot).session &&
          typeof (item as SaveSlot).session === 'object',
      ),
    )
    .map((slot) => ({
      ...slot,
      id: slot.id || `save-${Date.now()}`,
      label: slot.label || slot.session?.world?.title || 'บันทึกเกม',
      savedAt: slot.savedAt || new Date().toLocaleString('th-TH'),
      session: normalizeSession(slot.session),
    }));
}

export function normalizePlayHistoryList(rawHistory: unknown): PlayHistoryItem[] {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(
      (item): item is PlayHistoryItem =>
        Boolean(item && typeof item === 'object' && 'session' in item && 'sessionId' in item),
    )
    .map((item) => ({
      ...item,
      session: normalizeSession(item.session),
    }));
}
