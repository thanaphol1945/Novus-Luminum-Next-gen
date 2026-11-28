import type {
  SessionState,
  StoryTab,
  StorytellerGenesisInput,
} from '../types';

export type StorytellerCategoryKey =
  | 'genres'
  | 'powers'
  | 'worldScale'
  | 'character'
  | 'harem'
  | 'adult';

/**
 * Determines which Story sub-tabs should be rendered.
 * - While Storyteller Fantasy is waiting for the user's setup message, only the stage tab is visible.
 * - Once active (or on any preset/custom story), tabs reveal dynamically as data exists so empty panels do not clutter Storyteller starts.
 */
export function getVisibleStoryTabs(session: SessionState): StoryTab[] {
  if (session.storytellerPendingSetup) {
    return ['stage'];
  }

  const isBlankOrigin = Boolean(session.world?.isStorytellerBlank);
  const tabs: StoryTab[] = ['stage', 'character'];

  const hasRelationshipData =
    !isBlankOrigin ||
    session.cast.length > 0 ||
    (session.familyTree?.nodes?.length || 0) > 1 ||
    (session.affinityHistory?.length || 0) > 0 ||
    Boolean(session.harem?.enabled);
  if (hasRelationshipData) {
    tabs.push('relationships');
  }

  if (session.cast.length > 0) {
    tabs.push('character_mode');
  }

  const hasMapOrLore =
    !isBlankOrigin ||
    (session.map?.nodes?.length || 0) > 1 ||
    (session.episodeArchive?.length || 0) > 0 ||
    (session.memoryAnchors?.length || 0) > 0 ||
    (session.lorebook?.length || 0) > 0;
  if (hasMapOrLore) {
    tabs.push('map');
  }

  const hasEconomyOrPolitics =
    !isBlankOrigin ||
    Boolean(session.economy && (session.economy.tradeCommodities.length > 0 || session.economy.ledgerLogs.length > 0)) ||
    Boolean(session.politics && session.politics.factions.length > 0) ||
    Boolean(session.kingdom) ||
    (session.ventures?.length || 0) > 0 ||
    (session.marriages?.length || 0) > 0;
  if (hasEconomyOrPolitics) {
    tabs.push('economy_politics');
  }

  const hasWorldEvents =
    !isBlankOrigin ||
    (session.worldEventLedger?.length || 0) > 0 ||
    (session.consequenceFlags?.length || 0) > 0 ||
    (session.eventBusLogs?.length || 0) > 0;
  if (hasWorldEvents) {
    tabs.push('world_events');
  }

  const hasAchievements = !isBlankOrigin || (session.achievements?.length || 0) > 0;
  if (hasAchievements) {
    tabs.push('achievements');
  }

  return tabs;
}

/**
 * Returns which Storyteller Fantasy setup sub-categories currently hold non-default configuration.
 */
export function getStorytellerActiveCategories(
  draft: StorytellerGenesisInput,
): Record<StorytellerCategoryKey, boolean> {
  return {
    genres: draft.genres.length > 0,
    powers: draft.powerSystems.length > 0 || (draft.powerSpecs?.length || 0) > 0,
    worldScale:
      draft.worldScale !== 'kingdom' ||
      draft.outerWorldConcept.trim().length > 0 ||
      Boolean(draft.sovereignPreset && draft.sovereignPreset !== 'wanderer'),
    character:
      Boolean(draft.protagonistName?.trim()) ||
      Boolean(draft.protagonistGender) ||
      draft.companionMode !== 'auto',
    harem: Boolean(draft.haremEnabled),
    adult: Boolean(draft.adultProfile?.enabled),
  };
}
