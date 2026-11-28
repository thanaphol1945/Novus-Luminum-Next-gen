import type { CastMember, SessionState } from '../../types';
import {
  getCurrentRealmAndSubLocation,
  getEffectiveTaxRate,
} from '../../utils/simulationEngine';

function scoreMemoryRelevance(text: string, queryKeywords: string[]): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  let score = 1;
  for (const kw of queryKeywords) {
    if (kw && lower.includes(kw)) score += 3;
  }
  return score;
}

function selectRelevantCharacterMemories(
  member: CastMember,
  locationName: string,
  queryKeywords: string[],
) {
  const entries = Array.isArray(member.characterMemories) ? member.characterMemories : [];
  if (entries.length === 0) {
    return (member.trustNotes || []).slice(-4);
  }
  const scored = [...entries]
    .map((m) => ({
      entry: m,
      score:
        (m.permanent ? 8 : 0) +
        m.importance * 1.4 +
        Math.abs(m.emotionalImpact || 0) * 0.6 +
        (m.witnessed ? 2 : 0) +
        (locationName && m.location.toLowerCase().includes(locationName.toLowerCase()) ? 2 : 0) +
        scoreMemoryRelevance(m.summary, queryKeywords),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(
      ({ entry }) =>
        `[${entry.factStatus === 'rumor' ? 'ข่าวลือ' : 'ความจริง'}] ${entry.summary}`,
    );
  return scored;
}

export function compactSessionWithRelevance(session: SessionState, userInput = '') {
  const queryKeywords = userInput
    .toLowerCase()
    .split(/[\s,."'*!?]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2)
    .slice(0, 8);

  const allMemories = Array.isArray(session.memories) ? session.memories : [];
  const headMemories = allMemories.slice(0, 2);
  const tailMemories = allMemories.slice(-14);
  const relevantOlder = allMemories
    .slice(2, Math.max(2, allMemories.length - 14))
    .map((m) => ({ text: m, score: scoreMemoryRelevance(m, queryKeywords) }))
    .filter((item) => item.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((item) => item.text);
  const combinedMemories = Array.from(new Set([...headMemories, ...relevantOlder, ...tailMemories]));

  const anchors = Array.isArray(session.memoryAnchors) ? session.memoryAnchors : [];
  const pinnedAnchors = anchors.filter((a) => a.pinned);
  const recentUnpinned = anchors.filter((a) => !a.pinned).slice(0, 4);
  const { currentRealm, currentSubLocation } = getCurrentRealmAndSubLocation(session);
  const effectiveTax = getEffectiveTaxRate(session.economy, session.politics, currentRealm);

  const recentEvents = Array.isArray(session.worldEventLedger)
    ? session.worldEventLedger.slice(0, 6).map((e) => ({
        title: e.title,
        category: e.category,
        severity: e.severity,
        worldTime: e.worldTime,
        summary: e.summary,
        consequences: e.consequences.slice(0, 2),
      }))
    : [];

  const activeFlags = Array.isArray(session.consequenceFlags)
    ? session.consequenceFlags.slice(-10).map((f) => ({
        key: f.key,
        label: f.label,
        value: f.value,
      }))
    : [];

  return {
    turn: session.turn,
    arcNumber: session.arcNumber,
    episodeNumber: session.episodeNumber,
    turnsInEpisode: session.turnsInEpisode,
    matureMode: Boolean(session.matureMode),
    adultProfile: session.adultProfile || session.world.adultProfile || null,
    location: session.location,
    objective: session.objective,
    mood: session.mood,
    tension: session.tension,
    sceneKey: session.sceneKey,
    protagonistEmotion: session.protagonistEmotion || 'neutral',
    harem: session.harem || null,
    activeSpotlightCastId: session.activeSpotlightCastId || null,
    worldClock: session.worldClock || null,
    worldEventLedger: recentEvents,
    consequenceFlags: activeFlags,
    equippedGear: Object.entries(session.equippedGear || {}).map(([slot, g]) =>
      g ? { slot, name: g.name, rarity: g.rarity } : null,
    ).filter(Boolean),
    partyLineup: (session.partyLineup || []).map((p) => ({ name: p.name, role: p.role })),
    stronghold: session.stronghold
      ? {
          name: session.stronghold.name,
          outpostNodeName: session.stronghold.outpostNodeName,
          totalLevel: session.stronghold.totalLevel,
        }
      : null,
    openCases: (session.investigationCases || [])
      .filter((c) => c.status === 'open')
      .slice(0, 3)
      .map((c) => ({
        title: c.title,
        cluesHeld: (session.investigationClues || []).filter((cl) => cl.caseId === c.id).length,
        requiredClues: c.requiredClues,
      })),
    equippedPerkIds: (session.equippedPerkIds || []).slice(0, 3),
    items: session.items,
    races: (session.races || []).map((r) => ({
      name: r.name,
      category: r.category,
      discoverySource: r.discoverySource,
      knowledgeDepth: r.knowledgeDepth,
    })),
    memories: combinedMemories,
    memoryAnchors: [...pinnedAnchors, ...recentUnpinned],
    episodeArchive: (session.episodeArchive || []).slice(0, 4).map((ep) => ({
      arcNumber: ep.arcNumber,
      episodeNumber: ep.episodeNumber,
      title: ep.title,
      recapBullets: ep.recapBullets.slice(0, 3),
      affinityHighlight: ep.affinityHighlight,
    })),
    worldMeters: (session.worldMeters || []).map((m) => ({
      id: m.id,
      label: m.label,
      value: m.value,
      max: m.max,
      category: m.category,
      isDynamic: m.isDynamic,
      originReason: m.originReason,
    })),
    lorebook: session.lorebook.slice(-8).map((l) => ({
      title: l.title,
      detail: l.detail,
    })),
    cast: session.cast.slice(0, 8).map((c) => ({
      id: c.id,
      name: c.name,
      gender: c.gender,
      role: c.role,
      raceName: c.raceName,
      appearance: c.appearance,
      mood: c.mood,
      currentEmotion: c.currentEmotion,
      affinity: c.affinity,
      relationshipTier: c.relationshipTier,
      trustNotes: selectRelevantCharacterMemories(c, session.location, queryKeywords),
      isPrimary: c.isPrimary,
      stance: c.stance,
      voiceTone: c.voiceTone,
      secret: c.secret,
      currentActivity: c.currentActivity,
      goals: c.goals,
      currentLocationNodeId: c.currentLocationNodeId,
      relationshipDimensions: c.relationshipDimensions,
      knownFields: c.knowledgeProfile?.knownFields || ['name', 'appearance'],
      haremStatus: c.haremStatus || 'none',
      haremArchetype: c.haremArchetype || null,
      jealousy: c.jealousy ?? 0,
      knowledgeFacts: (c.knowledgeFacts || []).slice(-4).map((kf) => ({
        fact: kf.fact,
        factStatus: kf.factStatus,
      })),
    })),
    familyTree: session.familyTree
      ? {
          clanName: session.familyTree.clanName,
          lineageRank: session.familyTree.lineageRank,
          members: session.familyTree.nodes.slice(0, 10).map((n) => ({
            name: n.name,
            roleTitle: n.roleTitle,
            generationTier: n.generationTier,
            status: n.status,
          })),
          edges: session.familyTree.edges.slice(0, 12).map((e) => ({
            fromId: e.fromId,
            toId: e.toId,
            relationType: e.relationType,
            label: e.label,
          })),
        }
      : null,
    messages: session.messages.slice(-10).map((m) => ({
      sender: m.sender,
      mode: m.mode,
      text: m.text,
    })),
    characterChatHighlights: Object.entries(session.characterChats || {})
      .filter(([, thread]) => Array.isArray(thread) && thread.length > 0)
      .slice(0, 6)
      .map(([charId, thread]) => {
        const charName =
          session.cast.find((c) => c.id === charId)?.name || charId;
        return {
          characterId: charId,
          characterName: charName,
          recent: thread.slice(-4).map((msg) => ({
            sender: msg.sender,
            text: String(msg.text || '').replace(/\s+/g, ' ').trim().slice(0, 90),
            worldTime: msg.worldTime,
          })),
        };
      }),
    currentRealm: currentRealm
      ? {
          id: currentRealm.id,
          name: currentRealm.name,
          biome: currentRealm.biome,
          taxRate: currentRealm.taxRate,
          stability: currentRealm.stability,
        }
      : null,
    currentSubLocation: currentSubLocation
      ? {
          id: currentSubLocation.id,
          name: currentSubLocation.name,
          districtType: currentSubLocation.districtType,
          priceMultiplier: currentSubLocation.priceMultiplier,
          npcNames: currentSubLocation.npcNames,
        }
      : null,
    map: {
      currentNodeId: session.map?.currentNodeId,
      currentSubLocationId: session.map?.currentSubLocationId,
      realms: (session.map?.realms || []).map((r) => ({
        id: r.id,
        name: r.name,
        biome: r.biome,
        taxRate: r.taxRate,
      })),
      nodes: (session.map?.nodes || []).slice(-12).map((n) => ({
        id: n.id,
        name: n.name,
        type: n.type,
        realmId: n.realmId,
        connectedTo: n.connectedTo,
        sceneKey: n.sceneKey,
        dangerLevel: n.dangerLevel,
        isCleared: n.isCleared,
        explorationState: n.explorationState || 'charted',
        hasStrongholdOutpost: Boolean(n.hasStrongholdOutpost),
        subLocationNames: (n.subLocations || []).map((s) => s.name),
      })),
    },
    economy: session.economy
      ? {
          wallet: session.rpg.gold,
          currencyName: session.economy.currencyName,
          taxRatePercent: effectiveTax,
          inflationIndex: session.economy.inflationIndex,
          netWorth: session.economy.netWorth,
          commodities: session.economy.tradeCommodities.slice(0, 6).map((c) => ({
            id: c.id,
            name: c.name,
            currentPrice: c.currentPrice,
            playerQty: c.playerQty,
          })),
        }
      : null,
    politics: session.politics
      ? {
          factions: session.politics.factions.map((f) => ({
            id: f.id,
            name: f.name,
            powerShare: f.powerShare,
            playerStanding: f.playerStanding,
            diplomaticStatus: f.diplomaticStatus,
          })),
          activeEdicts: session.politics.activeEdicts
            .filter((e) => e.active)
            .map((e) => ({
              id: e.id,
              title: e.title,
              effectSummary: e.effectSummary,
              taxDelta: e.taxDelta,
              priceImpactPercent: e.priceImpactPercent,
            })),
        }
      : null,
    achievements: (session.achievements || []).slice(0, 6).map((a) => a.title),
    kingdom: session.kingdom
      ? {
          realmName: session.kingdom.realmName,
          sovereignRank: session.kingdom.sovereignRank,
          prosperity: session.kingdom.prosperity,
          military: session.kingdom.military,
          publicOrder: session.kingdom.publicOrder,
          royalLegitimacy: session.kingdom.royalLegitimacy,
          treasury: session.kingdom.treasury,
          taxRatePercent: session.kingdom.taxRatePercent,
          activeDecrees: session.kingdom.activeDecrees.slice(0, 5),
        }
      : null,
    ventures: (session.ventures || []).slice(0, 8),
    marriages: (session.marriages || []).slice(0, 8),
    rpg: session.rpg,
    world: {
      id: session.world.id,
      title: session.world.title,
      genre: session.world.genre,
      worldRules: session.world.worldRules,
      worldBoundaries: session.world.worldBoundaries,
      powerSystem: session.world.powerSystem,
      location: session.world.location,
      initialObjective: session.world.initialObjective,
      hasCompanion: session.world.hasCompanion,
      isMature: Boolean(session.world.isMature || session.matureMode),
      isStorytellerBlank: Boolean(session.world.isStorytellerBlank),
      worldScale: session.world.worldScale,
      outerWorldConcept: session.world.outerWorldConcept,
      universePrompt: session.world.universePrompt,
      powerTags: session.world.powerTags,
      powerSpecs: session.world.powerSpecs,
      toneTags: session.world.toneTags,
      sovereignPreset: session.world.sovereignPreset,
      genreCohesion: session.world.genreCohesion,
      unboundCreativity: Boolean(session.world.unboundCreativity),
      adultProfile: session.adultProfile || session.world.adultProfile,
      haremConfig: session.world.haremConfig || null,
      protagonist: session.world.protagonist,
      companion: session.world.companion,
      socialSystem: session.world.socialSystem,
      lawSystem: session.world.lawSystem,
      economicSystem: session.world.economicSystem,
      religionAndCulture: session.world.religionAndCulture,
    },
  };
}
