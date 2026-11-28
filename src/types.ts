import type {
  PortraitAnimationSettings,
  PortraitManifest,
  PortraitProfileId,
} from './utils/portraitAnimation/types';

export type GenderOption = 'ชาย' | 'หญิง' | 'ไม่ระบุ';

export type EmotionKey =
  | 'blush'
  | 'warm'
  | 'angry'
  | 'action'
  | 'shock'
  | 'sad'
  | 'smirk'
  | 'mystery'
  | 'neutral';

export type InputMode = 'ic' | 'ooc';

export type WorkspaceTab = 'history' | 'discover' | 'play' | 'settings';

export type StoryTab =
  | 'stage'
  | 'character'
  | 'relationships'
  | 'character_mode'
  | 'map'
  | 'economy_politics'
  | 'world_events'
  | 'achievements';

export type PlayViewMode = 'stage' | 'novel' | 'manga' | 'feed';

export type TropeCategory = 'all' | 'isekai' | 'action' | 'rofan' | 'scifi' | 'custom' | 'favorites';

export type EndingRank = 'N' | 'R' | 'SR' | 'SSR';

export type StatRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS' | 'Transcendent';

export type SkillEvolutionStage = 'Basic' | 'Awakened' | 'Evolved' | 'Mythic' | 'Origin';

export type AchievementCategory =
  | 'dialogue'
  | 'combat_mastery'
  | 'exploration'
  | 'economy'
  | 'politics'
  | 'relationship'
  | 'chronicle';

export type AchievementRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export type NarrativeDirectorStyle = 'balanced' | 'shonen' | 'rofan' | 'seinen';

export type ContentFilterMode = 'all' | 'sfw';

export type WorldScale = 'local' | 'kingdom' | 'planetary' | 'cosmic' | 'multiverse';

export type AdultToneAxis = 'violence' | 'oppression' | 'sensual' | 'psychological';

export interface AdultContentProfile {
  enabled: boolean;
  violence: boolean;
  oppression: boolean;
  sensual: boolean;
  psychological: boolean;
  intensity: 'balanced' | 'intense' | 'extreme';
}

export type GenreCategoryId =
  | 'isekai'
  | 'dark'
  | 'action'
  | 'scifi'
  | 'romance'
  | 'mystery';

export type PowerCategoryId =
  | 'arcana'
  | 'murim'
  | 'anime'
  | 'system'
  | 'occult'
  | 'scifi';

export type HaremTone = 'romantic' | 'dramatic' | 'adult';

export type HaremStatus = 'none' | 'candidate' | 'member' | 'devoted' | 'soulbound';

export type HeroineArchetypeId =
  | 'tsundere'
  | 'kuudere'
  | 'ara_ara'
  | 'ojousama'
  | 'genki'
  | 'stoic_knight'
  | 'playful_fox'
  | 'melancholic'
  | 'devoted_yandere'
  | 'sweet_healer';

export interface HaremConfig {
  enabled: boolean;
  progressionMode: 'organic_solo' | 'organic_duo';
  castPreference: 'male_pro_multi_heroine' | 'open_custom';
  tone: HaremTone;
}

export interface HaremState {
  enabled: boolean;
  tone: HaremTone;
  harmony: number;
  recentJealousyNote?: string;
}

export type StorytellerStarterTemplateId =
  | 'isekai_dark_sovereign'
  | 'medieval_merchant_baron'
  | 'fallen_noble_marriage'
  | 'crimson_harem_warlord'
  | 'sandbox_freeform';

export type SovereignStartingPreset =
  | 'wanderer'
  | 'merchant_founder'
  | 'noble_house'
  | 'secret_realm';

export interface CustomPowerSpec {
  id: string;
  encyclopediaId?: string;
  name: string;
  category?: PowerCategoryId;
  description: string;
  originOrActivation?: string;
  limitationOrCost?: string;
}

export interface GenreCohesionResult {
  genres: string[];
  harmonizedSummary: string;
  worldLawAnchor: string;
  socialHierarchyRule: string;
  powerInteractionRule: string;
  recommendedToneBalance: string;
  aiDirectorBlock: string;
}

export interface StorytellerGenesisInput {
  promptText: string;
  genres: string[];
  worldScale: WorldScale;
  outerWorldConcept: string;
  powerSystems: string[];
  powerSpecs?: CustomPowerSpec[];
  templateId?: StorytellerStarterTemplateId;
  sovereignPreset?: SovereignStartingPreset;
  adultProfile: AdultContentProfile;
  protagonistName?: string;
  protagonistGender?: GenderOption;
  protagonistPortraitUrl?: string;
  companionMode: 'auto' | 'solo' | 'companion';
  companionNote?: string;
  haremEnabled?: boolean;
  haremTone?: HaremTone;
}

export type SceneVisualKey =
  | 'isekai_plaza'
  | 'hunter_rooftop'
  | 'royal_palace'
  | 'cyberpunk_bar'
  | 'mystic_shrine';

export type ProseLength = 'concise' | 'balanced' | 'rich';

export type ThemeMode = 'luminum' | 'emerald' | 'gold';

export type FreeAiMode = 'auto' | 'gemini';

export type AiThinkingDepth = 'fast' | 'balanced' | 'deep';

export type VoiceToneId =
  | 'tsundere'
  | 'kuudere'
  | 'genki'
  | 'ojousama'
  | 'ara_ara'
  | 'stoic'
  | 'playful'
  | 'melancholic'
  | 'dramatic'
  | 'neutral';

export type MapIconKey =
  | 'citadel'
  | 'city'
  | 'harbor'
  | 'port'
  | 'market'
  | 'shrine'
  | 'academy'
  | 'tavern'
  | 'fortress'
  | 'guild'
  | 'ruins'
  | 'dungeon'
  | 'slum'
  | 'palace'
  | 'gate'
  | 'workshop'
  | 'landmark';

export type SubLocationDistrictType =
  | 'guild'
  | 'market'
  | 'palace'
  | 'tavern'
  | 'shrine'
  | 'slum'
  | 'academy'
  | 'dock'
  | 'gate'
  | 'workshop'
  | 'dungeon'
  | 'plaza'
  | 'sanctuary';

export type FactionDiplomaticStatus = 'Allied' | 'Neutral' | 'Tense' | 'Rival' | 'At War';

export interface SuggestedActionItem {
  id: string;
  emoji: string;
  emotionTag: string;
  emotionTone: EmotionKey;
  text: string;
  linkedStat?: keyof RpgStats;
  linkedSkillId?: string;
}

export type SuggestedActionInput =
  | SuggestedActionItem
  | (Omit<SuggestedActionItem, 'id'> & { id?: string })
  | string;

export interface DynamicTraitEntry {
  id: string;
  label: string;
  description: string;
  intensity: number; // 1-100
  originTurn: number;
  lastUpdatedTurn: number;
  sourceDecision: string;
}

export type PersonalityTendencyKey = 'bold' | 'cautious' | 'empathetic' | 'cunning' | 'curious';

export interface DynamicPersonalityProfile {
  traits: DynamicTraitEntry[];
  tendencies: Record<PersonalityTendencyKey, number>;
  summary: string;
}

export type RaceDiscoverySource = 'innate' | 'heard_rumor' | 'read_book' | 'encounter' | 'lore_study';

export interface RaceEntry {
  id: string;
  name: string;
  category: string;
  summary: string;
  traits: string[];
  racialBonuses: string;
  culturalNotes: string;
  discoverySource: RaceDiscoverySource;
  discoveryDetail: string;
  discoveredAtTurn: number;
  knowledgeDepth: number; // 1-3
}

export interface ProtagonistConfig {
  name: string;
  gender: GenderOption;
  role: string;
  raceId?: string;
  raceName?: string;
  appearance: string;
  persona: string;
  personalityProfile?: DynamicPersonalityProfile;
  currentEmotion?: EmotionKey;
  voiceTone?: VoiceToneId;
  portraitUrl?: string;
  portraitManifest?: PortraitManifest;
  animationProfileId?: PortraitProfileId;
}

export interface CompanionConfig {
  name: string;
  gender: GenderOption;
  role: string;
  appearance: string;
  personality: string;
  initialMood: string;
  voiceTone?: VoiceToneId;
  portraitUrl?: string;
  portraitManifest?: PortraitManifest;
  animationProfileId?: PortraitProfileId;
}

export interface WorldMeter {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  tone: 'accent' | 'rose' | 'amber' | 'emerald' | 'sky';
  category?: 'reputation' | 'threat' | 'economy' | 'politics' | 'arcane' | 'social' | 'world' | 'custom';
  isDynamic?: boolean;
  originReason?: string;
  lastDelta?: number;
  createdAtTurn?: number;
  linkedFactionId?: string;
  linkedRegionId?: string;
}

export type DynamicTracker = WorldMeter;

export interface EndingDefinition {
  id: string;
  rank: EndingRank;
  title: string;
  conditionSummary: string;
  minTurn?: number;
  minAffinity?: number;
  minTension?: number;
  maxTension?: number;
  requiredCompletedQuests?: number;
  meterCondition?: {
    meterId: string;
    min?: number;
    max?: number;
  };
  epilogueTemplate: string;
}

export interface UnlockedEnding {
  id: string;
  worldId: string;
  worldTitle: string;
  rank: EndingRank;
  title: string;
  epilogue: string;
  unlockedAt: string;
  turn: number;
  protagonistName: string;
}

export interface AchievementEntry {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  worldId: string;
  worldTitle: string;
  protagonistName: string;
  unlockedAt: string;
  turn: number;
  triggerContext: string;
  rewardSummary: string;
  isDynamic?: boolean;
}

export interface CustomCivilizationConfig {
  id: string;
  name: string;
  culture: string;
  religion: string;
  governance: string;
  description: string;
}

export interface CustomFactionConfig {
  id: string;
  name: string;
  ideology: string;
  leaderName: string;
  territory: string;
}

export interface CustomWorldLocationConfig {
  name: string;
  type: 'hub' | 'danger' | 'mystery' | 'sanctuary';
  description: string;
}

export interface CustomWorldQuestConfig {
  title: string;
  description: string;
  category?: QuestCategory;
}

export interface WorldConfig {
  id: string;
  title: string;
  badge?: string;
  synopsis?: string;
  tropeCategory?: Exclude<TropeCategory, 'all' | 'favorites'>;
  coverKey?: SceneVisualKey;
  isCustom?: boolean;
  isSandbox?: boolean;
  isStorytellerBlank?: boolean;
  isMature?: boolean;
  hasCompanion?: boolean;
  accentHex?: string;
  genre: string;
  toneTags?: string[];
  worldScale?: WorldScale;
  outerWorldConcept?: string;
  universePrompt?: string;
  powerTags?: string[];
  powerSpecs?: CustomPowerSpec[];
  sovereignPreset?: SovereignStartingPreset;
  genreCohesion?: GenreCohesionResult;
  unboundCreativity?: boolean;
  startingLocationPool?: string[];
  openingHookPool?: string[];
  adultProfile?: AdultContentProfile;
  haremConfig?: HaremConfig;
  worldRules: string;
  worldBoundaries: string;
  powerSystem: string;
  location: string;
  initialObjective: string;
  initialItems: string[];
  scenarioTag?: string;
  protagonist: ProtagonistConfig;
  companion: CompanionConfig | null;
  openingNarration: string;
  initialSuggestions: SuggestedActionInput[];
  worldMeters?: WorldMeter[];
  endingDefinitions?: EndingDefinition[];
  civilizations?: CustomCivilizationConfig[];
  customFactions?: CustomFactionConfig[];
  customRaces?: Array<{
    name: string;
    category?: string;
    summary: string;
    traits?: string[];
    racialBonuses?: string;
    culturalNotes?: string;
  }>;
  socialSystem?: string;
  lawSystem?: string;
  economicSystem?: string;
  religionAndCulture?: string;
  protagonistBackground?: string;
  customLocations?: CustomWorldLocationConfig[];
  customQuests?: CustomWorldQuestConfig[];
}

export type NpcStance = 'พันธมิตร' | 'คู่แข่ง' | 'คนรัก' | 'น่าสงสัย' | 'เป็นกลาง';

export type NpcKnowledgeField =
  | 'name'
  | 'appearance'
  | 'race'
  | 'role'
  | 'stats'
  | 'skills'
  | 'traits'
  | 'backstory'
  | 'secret';

export interface NpcKnowledgeProfile {
  knownFields: NpcKnowledgeField[];
  revealedTraits: string[];
  revealedStats: Array<keyof RpgStats>;
  revealedSkills: string[];
  revealedBackstory?: string;
  revealedSecret?: string;
  knowledgePercent: number;
}

export type WorldTimeOfDay = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';

export type WorldSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export type WorldWeather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'snow';

export interface WorldClockState {
  year: number;
  month: number;
  day: number;
  weekdayIndex: number;
  hour: number;
  minute: number;
  timeOfDay: WorldTimeOfDay;
  season: WorldSeason;
  weather: WorldWeather;
  regionalOffsets?: Record<string, number>;
  totalMinutesElapsed: number;
}

export type FactStatus = 'established_fact' | 'rumor' | 'assumption';

export interface RelationshipDimensions {
  trust: number; // 0-100
  respect: number; // 0-100
  fear: number; // 0-100
  friendship: number; // 0-100
  romanticInterest: number; // 0-100
  loyalty: number; // 0-100
  suspicion: number; // 0-100
  rivalry: number; // 0-100
}

export interface NpcScheduleSlot {
  timeOfDay: WorldTimeOfDay;
  locationNodeId?: string;
  subLocationId?: string;
  locationLabel?: string;
  activity: string;
  summary: string;
}

export interface NpcToNpcRelation {
  targetCharId: string;
  targetName: string;
  attitude: 'ally' | 'friend' | 'neutral' | 'rival' | 'hostile' | 'respectful' | 'suspicious';
  affinity: number; // 0-100
  trust: number; // 0-100
  rivalry: number; // 0-100
  friendship: number; // 0-100
  lastInteractionTime?: string;
  summary: string;
}

export type CharacterMemoryCategory = 'short_term' | 'long_term' | 'emotional' | 'social';

export interface CharacterMemoryEntry {
  id: string;
  summary: string;
  involvedCharacters: string[];
  location: string;
  worldTime: string;
  turn: number;
  importance: number; // 1-10
  emotionalImpact: number; // -10 to +10
  category: CharacterMemoryCategory;
  permanent: boolean;
  witnessed: boolean;
  factStatus: FactStatus;
}

export interface CharacterKnowledgeFact {
  id: string;
  fact: string;
  factStatus: FactStatus;
  source: string;
  learnedAtTurn: number;
  worldTime: string;
}

export interface CastMember {
  id: string;
  name: string;
  gender: GenderOption;
  role: string;
  raceId?: string;
  raceName?: string;
  appearance: string;
  mood: string;
  currentEmotion?: EmotionKey;
  affinity: number;
  relationshipTier: string;
  trustNotes: string[];
  isPrimary?: boolean;
  stance?: NpcStance;
  secret?: string;
  voiceTone?: VoiceToneId;
  portraitUrl?: string;
  pendingAiPortrait?: boolean;
  portraitSeed?: string;
  portraitManifest?: PortraitManifest;
  animationProfileId?: PortraitProfileId;
  stats?: RpgStats;
  skills?: Array<{ name: string; description: string }>;
  personalityTraits?: string[];
  backstory?: string;
  knowledgeProfile?: NpcKnowledgeProfile;
  importance?: 'major' | 'minor' | 'background';
  goals?: {
    shortTerm: string;
    longTerm: string;
  };
  motivations?: string[];
  fears?: string[];
  personalValues?: string[];
  pastExperiences?: string[];
  dailySchedule?: NpcScheduleSlot[];
  currentActivity?: string;
  currentPlan?: string;
  currentLocationNodeId?: string;
  currentSubLocationId?: string;
  residenceNodeId?: string;
  affiliationFactionId?: string;
  occupation?: string;
  relationshipDimensions?: RelationshipDimensions;
  opinionAboutPlayer?: string;
  npcRelationships?: Record<string, NpcToNpcRelation>;
  characterMemories?: CharacterMemoryEntry[];
  knowledgeFacts?: CharacterKnowledgeFact[];
  haremStatus?: HaremStatus;
  haremArchetype?: HeroineArchetypeId;
  jealousy?: number;
  haremJoinedTurn?: number;
  familyRelationToPlayer?: FamilyRelationType | 'none';
  clanAffiliation?: string;
  compatibilityTraits?: string[];
  giftPreferences?: string[];
}

export type FamilyRelationType =
  | 'parent'
  | 'child'
  | 'sibling'
  | 'spouse'
  | 'partner'
  | 'ancestor'
  | 'adopted'
  | 'blood_oath';

export interface FamilyNode {
  id: string;
  name: string;
  gender: GenderOption;
  roleTitle: string;
  generationTier: number; // -2 ancestor, -1 parent, 0 protagonist/peers, +1 child, +2 grandchild
  status: 'alive' | 'missing' | 'deceased';
  isProtagonist?: boolean;
  linkedCastId?: string;
  portraitUrl?: string;
  clanName?: string;
  traits?: string[];
  bondStrength: number; // 0-100
  notes?: string;
}

export interface FamilyEdge {
  id: string;
  fromId: string;
  toId: string;
  relationType: FamilyRelationType;
  label: string;
  formedAtTurn: number;
}

export interface FamilyTreeState {
  clanName: string;
  lineageRank: string;
  nodes: FamilyNode[];
  edges: FamilyEdge[];
}

export type StoryDomainEventType =
  | 'relationship_changed'
  | 'family_bond_added'
  | 'economy_traded'
  | 'economy_invested'
  | 'politics_acted'
  | 'politics_incident'
  | 'map_traveled'
  | 'quest_progressed'
  | 'combat_resolved'
  | 'item_crafted'
  | 'gear_equipped'
  | 'base_upgraded'
  | 'clue_discovered'
  | 'case_solved'
  | 'npc_drama_resolved'
  | 'travel_encounter_resolved'
  | 'fog_cleared'
  | 'business_established'
  | 'political_marriage_proposed'
  | 'political_marriage_finalized'
  | 'kingdom_decree_enacted'
  | 'kingdom_developed';

export interface StoryDomainEvent {
  id: string;
  type: StoryDomainEventType;
  sourceSystem:
    | 'relationships'
    | 'family'
    | 'economy'
    | 'politics'
    | 'map'
    | 'quests'
    | 'narrative'
    | 'combat'
    | 'crafting'
    | 'base'
    | 'investigation'
    | 'npc_drama'
    | 'sovereign';
  turn: number;
  summary: string;
  payload: Record<string, unknown>;
}

export interface EventBusLogEntry {
  id: string;
  turn: number;
  timestamp: string;
  sourceSystem: StoryDomainEvent['sourceSystem'];
  eventType: StoryDomainEventType;
  summary: string;
  cascades: string[];
}

export type WorldEventCategory =
  | 'political'
  | 'economic'
  | 'military'
  | 'disaster'
  | 'social'
  | 'criminal'
  | 'religious'
  | 'technological'
  | 'magical'
  | 'personal_npc'
  | 'environmental'
  | 'diplomatic';

export interface WorldEventLedgerEntry {
  id: string;
  title: string;
  summary: string;
  category: WorldEventCategory;
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  turn: number;
  worldTime: string;
  location: string;
  involvedFactions: string[];
  involvedCharacters: string[];
  consequences: string[];
  isRumor?: boolean;
  resolved?: boolean;
}

export interface ConsequenceFlag {
  key: string;
  label: string;
  value: string | boolean | number;
  originTurn: number;
  originEvent: string;
  category: WorldEventCategory | 'story';
}

export interface StoryBranchRecord {
  id: string;
  turn: number;
  choiceSummary: string;
  consequences: string[];
  category: string;
}

export interface CharacterChatMessage {
  id: string;
  characterId: string;
  sender: 'player' | 'npc';
  text: string;
  emotion: EmotionKey;
  worldTime: string;
  timestamp: string;
  memoryCreated?: string;
}

export interface RpgStats {
  str: number;
  agi: number;
  int: number;
  cha: number;
  lck: number;
}

export interface SkillEvolutionRequirement {
  minMasteryLevel: number;
  minStatKey: keyof RpgStats;
  minStatValue: number;
  storyConditionLabel: string;
}

export interface RpgSkill {
  id: string;
  name: string;
  mpCost: number;
  description: string;
  awakened?: boolean;
  fusedFrom?: string[];
  tier?: SkillEvolutionStage;
  masteryLevel?: number;
  masteryXp?: number;
  masteryXpToNext?: number;
  useCount?: number;
  evolutionStage?: SkillEvolutionStage;
  evolutionRequirement?: SkillEvolutionRequirement;
  evolvedName?: string;
  catalystUnlocked?: boolean;
  powerOrigin?: string;
  powerCategory?: PowerCategoryId;
  synergyDomains?: PowerCategoryId[];
  isCrossDiscipline?: boolean;
}

export interface SystemTitle {
  id: string;
  name: string;
  description: string;
  bonusLabel: string;
  unlockedAt: string;
}

export interface StatMasteryEntry {
  progress: number; // 0-99 toward next +1 stat point
  totalUses: number;
  lastReason?: string;
}

export type StatMasteryMap = Record<keyof RpgStats, StatMasteryEntry>;

export interface BagTier {
  id: string;
  name: string;
  slots: number;
  price: number;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
  description: string;
}

export type QuestCategory = 'personal' | 'npc_request' | 'world_event';

export interface QuestMilestone {
  id: string;
  label: string;
  done: boolean;
}

export interface RpgQuest {
  id: string;
  title: string;
  status: 'active' | 'completed' | 'failed';
  category?: QuestCategory;
  description?: string;
  giverNpcName?: string;
  milestones?: QuestMilestone[];
  progressPercent?: number;
  rewardSummary?: string;
  originTurn?: number;
  lastUpdateNote?: string;
}

export interface RpgState {
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  unspentPoints: number;
  stats: RpgStats;
  statMastery?: StatMasteryMap;
  maxInventorySlots?: number;
  equippedBagId?: string;
  equippedBagName?: string;
  skills: RpgSkill[];
  quests: RpgQuest[];
  titles?: SystemTitle[];
  activeTitleId?: string;
}

export interface WorldRealm {
  id: string;
  name: string;
  biome: string;
  controllingFactionId?: string;
  taxRate: number;
  stability: number;
  description: string;
  colorHex: string;
}

export interface CitySubLocation {
  id: string;
  name: string;
  iconKey: MapIconKey;
  districtType: SubLocationDistrictType;
  description: string;
  priceMultiplier: number;
  requiredStanding?: number;
  controllingFactionId?: string;
  npcNames: string[];
  sceneKey?: SceneVisualKey;
}

export type NodeExplorationState = 'fogged' | 'rumored' | 'charted' | 'mastered';

export interface MapNode {
  id: string;
  name: string;
  type: 'hub' | 'danger' | 'mystery' | 'sanctuary';
  x: number;
  y: number;
  connectedTo: string[];
  sceneKey?: SceneVisualKey;
  description?: string;
  biome?: string;
  dangerLevel?: number;
  discoveredAtTurn?: number;
  visitCount?: number;
  isCleared?: boolean;
  explorationState?: NodeExplorationState;
  lastScoutedTurn?: number;
  hasStrongholdOutpost?: boolean;
  notes?: string;
  cgUrl?: string;
  realmId?: string;
  kingdomName?: string;
  iconKey?: MapIconKey;
  controllingFactionId?: string;
  marketModifier?: number;
  subLocations?: CitySubLocation[];
}

export interface WorldMapState {
  currentNodeId: string;
  currentSubLocationId?: string;
  realms?: WorldRealm[];
  nodes: MapNode[];
}

export interface TradeCommodity {
  id: string;
  name: string;
  category: 'provision' | 'arcane' | 'luxury' | 'contraband' | 'material';
  basePrice: number;
  currentPrice: number;
  supply: number;
  demand: number;
  playerQty: number;
  trend: 'up' | 'down' | 'stable';
  description: string;
}

export interface EconomyInvestment {
  id: string;
  name: string;
  realmId?: string;
  investedAmount: number;
  expectedReturnRate: number;
  incomePerTurn: number;
  status: 'active' | 'matured';
}

export interface EconomyLedgerEntry {
  id: string;
  turn: number;
  type: 'trade' | 'tax' | 'income' | 'investment' | 'quest' | 'bounty';
  label: string;
  amountDelta: number;
  balanceAfter: number;
}

export interface EconomyState {
  currencyName: string;
  wallet: number;
  netWorth: number;
  taxRatePercent: number;
  inflationIndex: number;
  tradeCommodities: TradeCommodity[];
  investments: EconomyInvestment[];
  debtsOrBounties: number;
  ledgerLogs: EconomyLedgerEntry[];
}

export interface PoliticalFaction {
  id: string;
  name: string;
  ideology: string;
  powerShare: number;
  playerStanding: number;
  diplomaticStatus: FactionDiplomaticStatus;
  leaderName: string;
  controlledRealms: string[];
  colorHex: string;
}

export interface PoliticalEdict {
  id: string;
  title: string;
  issuerFactionId: string;
  effectSummary: string;
  taxDelta: number;
  priceImpactPercent: number;
  restrictedSubTypes: SubLocationDistrictType[];
  active: boolean;
  enactedAtTurn: number;
}

export interface PoliticsState {
  factions: PoliticalFaction[];
  activeEdicts: PoliticalEdict[];
  politicalEvents: string[];
}

export interface LoreEntry {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
}

export interface MemoryAnchor {
  id: string;
  summary: string;
  pinned: boolean;
  arcEpisode: string;
  turnRange: string;
}

export interface EpisodeSummary {
  id: string;
  arcNumber: number;
  episodeNumber: number;
  title: string;
  recapBullets: string[];
  affinityHighlight: string;
  nextEpisodeHook: string;
  completedAtTurn: number;
}

export interface AffinityLogEntry {
  id: string;
  turn: number;
  arcNumber: number;
  episodeNumber: number;
  characterId: string;
  characterName: string;
  delta: number;
  previousAffinity: number;
  newAffinity: number;
  tier: string;
  description: string;
}

export interface DungeonMindCheck {
  id: string;
  stat: keyof RpgStats;
  dc: number;
  d20: number;
  modifier: number;
  total: number;
  passed: boolean;
  isCritSuccess: boolean;
  isCritFail: boolean;
  reason: string;
}

export type EquipmentSlot = 'weapon' | 'armor' | 'accessory' | 'relic';

export type GearRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';

export interface GearItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: GearRarity;
  statBonuses: Partial<RpgStats>;
  hpBonus?: number;
  mpBonus?: number;
  traitLabel?: string;
  description: string;
  craftedAtTurn?: number;
  valueGold: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  resultType: 'gear' | 'item' | 'gift';
  gearSlot?: EquipmentSlot;
  rarity: GearRarity;
  requiredForgeLevel: number;
  goldCost: number;
  requiredCommodities: Array<{ commodityId: string; label: string; qty: number }>;
  requiredItems?: string[];
  statBonuses?: Partial<RpgStats>;
  hpBonus?: number;
  mpBonus?: number;
  traitLabel?: string;
  description: string;
}

export type PartyRole = 'vanguard' | 'striker' | 'tactician' | 'support';

export interface PartyMemberAssignment {
  id: string; // 'protagonist' or castId
  name: string;
  role: PartyRole;
  isProtagonist?: boolean;
  bonusTag: string;
}

export interface TacticalEnemyState {
  id: string;
  name: string;
  archetype: 'duelist' | 'guardian' | 'arcanist' | 'boss' | 'bandit';
  hp: number;
  maxHp: number;
  guard: number;
  maxGuard: number;
  attackPower: number;
  weaknessStat: keyof RpgStats;
  weaknessPower?: PowerCategoryId;
  intentLabel: string;
  rewardGold: number;
  rewardXp: number;
  lootItem?: string;
  broken?: boolean;
}

export interface SkillComboDefinition {
  id: string;
  name: string;
  skillNames: string[];
  multiplier: number;
  guardBreakBonus: number;
  effectNote: string;
}

export interface TacticalCombatState {
  active: boolean;
  round: number;
  selectedSkillIds: string[];
  enemy: TacticalEnemyState | null;
  encounterId?: string;
  encounterSource?: 'ai_scene' | 'travel_ambush' | 'story_crisis';
  combatRewardsTurn?: number;
  encountersResolvedThisTurn?: number;
  lastVictoryTurn?: number;
  rewardEligible?: boolean;
  lastClashSummary?: string;
  lastComboName?: string;
  totalDamageDealt: number;
  victoriesCount: number;
}

export type BaseFacilityId =
  | 'forge'
  | 'guildhall'
  | 'intel_bureau'
  | 'training_grounds'
  | 'infirmary';

export interface BaseFacilityState {
  id: BaseFacilityId;
  name: string;
  level: number; // 0-5
  maxLevel: number;
  bonusSummary: string;
  upgradeGoldCost: number;
  materialQtyCost: number;
}

export interface StrongholdState {
  name: string;
  outpostNodeId: string;
  outpostNodeName: string;
  totalLevel: number;
  facilities: BaseFacilityState[];
  lastMaintenanceTurn?: number;
}

export type ClueSourceSystem =
  | 'story'
  | 'private_chat'
  | 'map_scout'
  | 'intel_bureau'
  | 'politics'
  | 'combat';

export type ClueReliability = 'rumor' | 'corroborated' | 'verified';

export interface InvestigationClue {
  id: string;
  caseId: string;
  title: string;
  detail: string;
  sourceSystem: ClueSourceSystem;
  sourceLabel: string;
  reliability: ClueReliability;
  discoveredAtTurn: number;
  relatedNpcName?: string;
  relatedFactionId?: string;
}

export interface InvestigationCase {
  id: string;
  title: string;
  mysterySummary: string;
  suspects: string[];
  linkedFactionId?: string;
  requiredClues: number;
  status: 'open' | 'deduced' | 'solved';
  deducedTruth?: string;
  rewardGold: number;
  rewardXp: number;
  solvedAtTurn?: number;
}

export interface TravelEncounterChoice {
  id: string;
  label: string;
  style: 'combat' | 'negotiate' | 'sneak' | 'pay';
  statCheck?: keyof RpgStats;
  goldCost?: number;
  riskNote: string;
}

export interface TravelEncounterEvent {
  id: string;
  title: string;
  description: string;
  kind: 'ambush' | 'merchant' | 'shrine' | 'intel_courier' | 'checkpoint';
  targetNodeId: string;
  targetNodeName: string;
  targetSubLocationId?: string;
  dangerLevel: number;
  choices: TravelEncounterChoice[];
}

export interface NpcDramaEvent {
  id: string;
  kind: 'jealousy' | 'rivalry' | 'romance_milestone' | 'secret_pact' | 'faction_clash';
  title: string;
  summary: string;
  involvedCastIds: string[];
  involvedNames: string[];
  triggeredAtTurn: number;
  resolved: boolean;
  resolutionNote?: string;
  choices: Array<{
    id: string;
    label: string;
    affinityDelta: number;
    harmonyDelta: number;
    rivalryDelta: number;
    standingDelta?: number;
    outcomeText: string;
  }>;
}

export interface AchievementPerk {
  id: string;
  name: string;
  domain: AchievementCategory;
  description: string;
  statBonuses: Partial<RpgStats>;
  tradeDiscountPercent?: number;
  clueBonusPercent?: number;
  combatPowerBonusPercent?: number;
  requiredCategoryCount: number;
}

export type BusinessSectorId =
  | 'guild_tavern'
  | 'alchemy_lab'
  | 'merchant_caravan'
  | 'arcane_forge'
  | 'noble_estate'
  | 'shadow_network';

export interface BusinessVenture {
  id: string;
  name: string;
  sector: BusinessSectorId;
  locationName: string;
  level: number;
  upkeepPerTurn: number;
  incomePerTurn: number;
  riskLevel: number; // 0-100
  status: 'active' | 'strained' | 'booming';
  managerNpcName?: string;
  foundedTurn: number;
  notes?: string;
}

export type PoliticalMarriageStatus = 'proposed' | 'negotiating' | 'betrothed' | 'married' | 'dissolved';

export interface PoliticalMarriageContract {
  id: string;
  partnerName: string;
  partnerCastId?: string;
  partnerGender: GenderOption;
  houseOrFactionName: string;
  factionId?: string;
  status: PoliticalMarriageStatus;
  allianceTerms: string;
  dowryOrTribute: number;
  legitimacyGain: number;
  formedAtTurn: number;
  isPrimarySpouse?: boolean;
  notes?: string;
}

export type KingdomDistrictType =
  | 'citadel_wall'
  | 'trade_market'
  | 'mage_academy'
  | 'royal_barracks'
  | 'granary_farmland';

export interface KingdomDecreeEntry {
  id: string;
  title: string;
  summary: string;
  enactedTurn: number;
  taxStanceImpact?: number;
  prosperityImpact?: number;
  orderImpact?: number;
}

export interface KingdomState {
  realmName: string;
  sovereignRank: string;
  prosperity: number; // 0-100
  military: number; // 0-100
  publicOrder: number; // 0-100
  royalLegitimacy: number; // 0-100
  treasury: number;
  taxRatePercent: number;
  districts: Array<{
    id: string;
    type: KingdomDistrictType;
    name: string;
    level: number;
    effectSummary: string;
  }>;
  activeDecrees: KingdomDecreeEntry[];
}

export interface TurnSnapshot {
  id: string;
  messageIndex: number;
  turn: number;
  arcNumber: number;
  episodeNumber: number;
  turnsInEpisode: number;
  location: string;
  objective: string;
  mood: string;
  tension: number;
  sceneKey: SceneVisualKey;
  sceneCgUrl?: string;
  portraitImages?: Record<string, string>;
  matureMode?: boolean;
  adultProfile?: AdultContentProfile;
  protagonist?: ProtagonistConfig;
  protagonistEmotion?: EmotionKey;
  items: string[];
  cast: CastMember[];
  races?: RaceEntry[];
  memories: string[];
  memoryAnchors?: MemoryAnchor[];
  worldMeters?: WorldMeter[];
  lorebook: LoreEntry[];
  rpg: RpgState;
  map: WorldMapState;
  economy?: EconomyState;
  politics?: PoliticsState;
  kingdom?: KingdomState;
  ventures?: BusinessVenture[];
  marriages?: PoliticalMarriageContract[];
  achievements?: AchievementEntry[];
  affinityHistory?: AffinityLogEntry[];
  worldClock?: WorldClockState;
  worldEventLedger?: WorldEventLedgerEntry[];
  consequenceFlags?: ConsequenceFlag[];
  storyBranches?: StoryBranchRecord[];
  harem?: HaremState;
  activeSpotlightCastId?: string;
  familyTree?: FamilyTreeState;
  eventBusLogs?: EventBusLogEntry[];
  gearInventory?: GearItem[];
  equippedGear?: Partial<Record<EquipmentSlot, GearItem>>;
  partyLineup?: PartyMemberAssignment[];
  tacticalState?: TacticalCombatState;
  stronghold?: StrongholdState;
  investigationCases?: InvestigationCase[];
  investigationClues?: InvestigationClue[];
  activeTravelEncounter?: TravelEncounterEvent | null;
  npcDramaQueue?: NpcDramaEvent[];
  equippedPerkIds?: string[];
  suggestedActions: SuggestedActionItem[];
}

export interface StoryMessage {
  id: string;
  sender: 'narrator' | 'player' | 'system';
  mode?: InputMode;
  turn: number;
  text: string;
  emotion?: EmotionKey;
  scenarioTag?: string;
  engineLabel?: string;
  isOpeningLoading?: boolean;
  snapshotId?: string;
  affinityDelta?: number;
  sfxCallout?: string;
  dungeonMindCheck?: DungeonMindCheck;
}

export interface SessionState {
  sessionId: string;
  world: WorldConfig;
  turn: number;
  arcNumber: number;
  episodeNumber: number;
  turnsInEpisode: number;
  createdAt?: string;
  lastPlayedAt?: string;
  currentChapterTitle?: string;
  totalTurnsPlayed?: number;
  episodeArchive: EpisodeSummary[];
  location: string;
  objective: string;
  mood: string;
  tension: number;
  protagonistEmotion?: EmotionKey;
  sceneKey: SceneVisualKey;
  sceneCgUrl?: string;
  portraitImages?: Record<string, string>;
  matureMode?: boolean;
  adultProfile?: AdultContentProfile;
  storytellerPendingSetup?: boolean;
  items: string[];
  cast: CastMember[];
  races?: RaceEntry[];
  memories: string[];
  memoryAnchors: MemoryAnchor[];
  worldMeters: WorldMeter[];
  unlockedEndings?: UnlockedEnding[];
  achievements: AchievementEntry[];
  economy?: EconomyState;
  politics?: PoliticsState;
  kingdom?: KingdomState;
  ventures?: BusinessVenture[];
  marriages?: PoliticalMarriageContract[];
  lorebook: LoreEntry[];
  rpg: RpgState;
  map: WorldMapState;
  messages: StoryMessage[];
  turnSnapshots: TurnSnapshot[];
  affinityHistory: AffinityLogEntry[];
  suggestedActions: SuggestedActionItem[];
  worldClock?: WorldClockState;
  worldEventLedger?: WorldEventLedgerEntry[];
  consequenceFlags?: ConsequenceFlag[];
  storyBranches?: StoryBranchRecord[];
  harem?: HaremState;
  activeSpotlightCastId?: string;
  familyTree?: FamilyTreeState;
  eventBusLogs?: EventBusLogEntry[];
  characterChats?: Record<string, CharacterChatMessage[]>;
  gearInventory?: GearItem[];
  equippedGear?: Partial<Record<EquipmentSlot, GearItem>>;
  partyLineup?: PartyMemberAssignment[];
  tacticalState?: TacticalCombatState;
  stronghold?: StrongholdState;
  investigationCases?: InvestigationCase[];
  investigationClues?: InvestigationClue[];
  activeTravelEncounter?: TravelEncounterEvent | null;
  npcDramaQueue?: NpcDramaEvent[];
  equippedPerkIds?: string[];
}

export interface PlayHistoryItem {
  sessionId: string;
  worldId: string;
  worldTitle: string;
  coverKey: SceneVisualKey;
  protagonistName: string;
  companionName?: string;
  chapterLabel: string;
  currentChapterTitle: string;
  turn: number;
  realmName: string;
  locationLabel: string;
  subLocationName?: string;
  statRank: StatRank;
  wealth: number;
  currencyName: string;
  achievementsCount: number;
  lastPlayedAt: string;
  createdAt: string;
  matureMode?: boolean;
  adultProfile?: AdultContentProfile;
  session: SessionState;
}

export interface AppSettings {
  aiEnabled: boolean;
  freeAiMode: FreeAiMode;
  geminiModel: string;
  aiThinkingDepth: AiThinkingDepth;
  proseLength: ProseLength;
  dramaIntensity: 'grounded' | 'dramatic' | 'intense';
  narrativeDirectorStyle: NarrativeDirectorStyle;
  dungeonMindEnabled: boolean;
  contentFilter: ContentFilterMode;
  ttsAutoPlay: boolean;
  ttsRate: number;
  themeMode: ThemeMode;
  typewriterEnabled: boolean;
  sfxEnabled: boolean;
  ambientEnabled: boolean;
  animationsEnabled: boolean;
  portraitAnimation: PortraitAnimationSettings;
}

export interface StudioCredits {
  mana: number;
  arcane: number;
  totalTurnsPlayed: number;
}

export interface SaveSlot {
  id: string;
  label: string;
  savedAt: string;
  session: SessionState;
}

export interface EmotionProfile {
  key: EmotionKey;
  label: string;
  accentHex: string;
  badgeClass: string;
}

export interface DynamicOpeningResult {
  scenarioTag: string;
  location: string;
  mood: string;
  emotion: EmotionKey;
  objective: string;
  openingNarration: string;
  suggestedActions: SuggestedActionInput[];
  engineLabel: string;
}

export interface TurnQuestUpdateInput {
  title: string;
  status?: 'active' | 'completed' | 'failed';
  category?: QuestCategory;
  description?: string;
  giverNpcName?: string;
  rewardSummary?: string;
  addMilestones?: string[];
  completeMilestones?: string[];
  updateNote?: string;
}

export interface TurnResult {
  narration: string;
  emotion: EmotionKey;
  protagonistEmotion?: EmotionKey;
  npcEmotions?: Record<string, EmotionKey>;
  mood: string;
  tension: number;
  location?: string;
  objective?: string;
  sceneKey?: SceneVisualKey;
  affinityDelta?: number;
  relationshipNote?: string;
  sfxCallout?: string;
  regenerationSource?: string | null;
  protagonistUpdate?: {
    role?: string;
    persona?: string;
    gender?: GenderOption;
    appearance?: string;
  } | null;
  protagonistTraitShifts?: Array<{
    label: string;
    description: string;
    delta: number;
    tendency?: PersonalityTendencyKey;
    reason: string;
  }>;
  statMasteryGains?: Array<{
    stat: keyof RpgStats;
    amount: number;
    reason: string;
  }>;
  rpgDelta?: {
    hpDelta?: number;
    mpDelta?: number;
    xpDelta?: number;
    goldDelta?: number;
    statGains?: Partial<RpgStats>;
    newSkill?: {
      name: string;
      mpCost: number;
      description: string;
      powerOrigin?: string;
      powerCategory?: PowerCategoryId;
      synergyDomains?: PowerCategoryId[];
      isCrossDiscipline?: boolean;
    } | null;
    questUpdates?: TurnQuestUpdateInput[];
  };
  worldMeterDeltas?: Record<string, number>;
  trackerDeltas?: Record<string, number>;
  newTrackers?: Array<{
    id?: string;
    label: string;
    value?: number;
    min?: number;
    max?: number;
    tone?: WorldMeter['tone'];
    category?: WorldMeter['category'];
    originReason?: string;
    linkedFactionId?: string;
    linkedRegionId?: string;
  }>;
  skillMasteryGains?: Array<{
    skillId?: string;
    skillName?: string;
    xp: number;
    unlockCatalyst?: boolean;
  }>;
  economyDeltas?: {
    walletDelta?: number;
    taxDelta?: number;
    priceShocks?: Record<string, number>;
    commodityRewards?: Record<string, number>;
    ledgerNote?: string;
  } | null;
  politicsDeltas?: {
    standingDeltas?: Record<string, number>;
    powerDeltas?: Record<string, number>;
    newEdict?: {
      title: string;
      issuerFactionId?: string;
      effectSummary: string;
      taxDelta?: number;
      priceImpactPercent?: number;
      restrictedSubTypes?: SubLocationDistrictType[];
    } | null;
    repealedEdictIds?: string[];
    diplomaticShifts?: Record<string, FactionDiplomaticStatus>;
    eventNote?: string;
  } | null;
  newSubLocations?: Array<{
    nodeId?: string;
    name: string;
    districtType: SubLocationDistrictType;
    iconKey?: MapIconKey;
    description: string;
    priceMultiplier?: number;
    requiredStanding?: number;
    npcNames?: string[];
  }>;
  achievementUnlocked?: {
    id?: string;
    title: string;
    description: string;
    category?: AchievementCategory;
    rarity?: AchievementRarity;
    triggerContext?: string;
    rewardSummary?: string;
    rewardGold?: number;
    rewardXp?: number;
    rewardStat?: Partial<RpgStats>;
  } | null;
  dungeonMindCheck?: DungeonMindCheck | null;
  dungeonMindTrigger?: {
    stat: keyof RpgStats;
    dc: number;
    reason: string;
  } | null;
  systemTitleUnlocked?: {
    name: string;
    description: string;
    bonusLabel: string;
  } | null;
  endingTrigger?: {
    rank?: EndingRank;
    title: string;
    epilogue: string;
  } | null;
  newItems?: string[];
  removedItems?: string[];
  newCharacters?: Array<{
    name: string;
    gender: GenderOption;
    role: string;
    raceName?: string;
    appearance: string;
    mood: string;
    stance?: NpcStance;
    secret?: string;
    voiceTone?: VoiceToneId;
    portraitUrl?: string;
    stats?: Partial<RpgStats>;
    skills?: Array<{ name: string; description: string }>;
    personalityTraits?: string[];
    backstory?: string;
    initialEmotion?: EmotionKey;
    initialKnownFields?: NpcKnowledgeField[];
    isHeroine?: boolean;
    heroineArchetype?: HeroineArchetypeId;
  }>;
  npcRelationshipUpdates?: Array<{
    characterName: string;
    affinityDelta?: number;
    romanticDelta?: number;
    jealousyDelta?: number;
    trustDelta?: number;
    respectDelta?: number;
    loyaltyDelta?: number;
    suspicionDelta?: number;
    haremJoin?: boolean;
    note?: string;
  }>;
  familyUpdates?: Array<{
    name: string;
    gender?: GenderOption;
    roleTitle?: string;
    relationType: FamilyRelationType;
    targetName?: string;
    generationTier?: number;
    clanName?: string;
    status?: 'alive' | 'missing' | 'deceased';
    notes?: string;
  }>;
  npcRelationUpdates?: Array<{
    actorName: string;
    targetName: string;
    attitude?: 'ally' | 'friend' | 'neutral' | 'rival' | 'hostile' | 'respectful' | 'suspicious';
    affinityDelta?: number;
    summary?: string;
  }>;
  haremEvent?: {
    title: string;
    summary: string;
    participants?: string[];
    harmonyDelta?: number;
    moodTag?: string;
  } | null;
  npcKnowledgeReveals?: Array<{
    characterName: string;
    unlockFields?: NpcKnowledgeField[];
    revealedTraits?: string[];
    revealedStats?: Array<keyof RpgStats>;
    revealedSkills?: string[];
    detailNote?: string;
  }>;
  discoveredRaces?: Array<{
    name: string;
    category?: string;
    summary: string;
    traits?: string[];
    racialBonuses?: string;
    culturalNotes?: string;
    discoverySource: RaceDiscoverySource;
    discoveryDetail: string;
  }>;
  newMemory?: string;
  newLore?: { title: string; detail: string } | null;
  mapNode?: {
    name: string;
    type: 'hub' | 'danger' | 'mystery' | 'sanctuary';
    description?: string;
    dangerLevel?: number;
    realmId?: string;
    iconKey?: MapIconKey;
  } | null;
  worldTimeAdvanceMinutes?: number;
  consequenceUpdates?: Array<{
    key: string;
    label: string;
    value: string | boolean | number;
    category?: WorldEventCategory | 'story';
  }>;
  worldEventTriggered?: {
    title: string;
    summary: string;
    category: WorldEventCategory;
    severity?: 'minor' | 'moderate' | 'major' | 'critical';
    consequences?: string[];
  } | null;
  newClues?: Array<{
    caseId?: string;
    title: string;
    detail: string;
    sourceLabel?: string;
    reliability?: ClueReliability;
    relatedNpcName?: string;
  }>;
  tacticalEnemyHint?: {
    name: string;
    archetype?: TacticalEnemyState['archetype'];
    weaknessStat?: keyof RpgStats;
    intentLabel?: string;
  } | null;
  npcDramaTriggered?: {
    kind: NpcDramaEvent['kind'];
    title: string;
    summary: string;
    involvedNames: string[];
  } | null;
  craftedLoot?: {
    name: string;
    slot: EquipmentSlot;
    rarity: GearRarity;
    statBonuses?: Partial<RpgStats>;
    description?: string;
  } | null;
  kingdomDeltas?: {
    prosperityDelta?: number;
    militaryDelta?: number;
    publicOrderDelta?: number;
    royalLegitimacyDelta?: number;
    treasuryDelta?: number;
    sovereignRank?: string;
    realmName?: string;
    note?: string;
  } | null;
  businessUpdates?: Array<{
    name: string;
    sector?: BusinessSectorId;
    locationName?: string;
    levelDelta?: number;
    incomeDelta?: number;
    status?: BusinessVenture['status'];
    note?: string;
  }>;
  marriageUpdates?: Array<{
    partnerName: string;
    partnerGender?: GenderOption;
    houseOrFactionName?: string;
    status: PoliticalMarriageStatus;
    allianceTerms?: string;
    dowryOrTribute?: number;
    note?: string;
  }>;
  suggestedActions: SuggestedActionInput[];
  engineLabel: string;
}

export interface DiceCheckResult {
  id: string;
  stat: keyof RpgStats;
  d20: number;
  modifier: number;
  total: number;
  isCritSuccess: boolean;
  isCritFail: boolean;
  label: string;
}

export interface FloatingStatPopup {
  id: string;
  label: string;
  tone: 'positive' | 'negative' | 'accent' | 'level';
}

export interface StoryCardFile {
  type: 'novus-luminum-story-card';
  version: 1;
  exportedAt: string;
  world: WorldConfig;
}

export interface MangaPanel {
  id: string;
  panelNumber: number;
  layout: 'wide' | 'split';
  narratorBox?: string;
  dialogue?: string;
  speaker?: string;
  sfx?: string;
  emotion: EmotionKey;
}

export type AiRequestPriority = 'story' | 'interactive' | 'background';

export type AiCircuitState = 'closed' | 'open' | 'half_open';

export interface PendingTurnAction {
  id: string;
  sessionId: string;
  userInput: string;
  mode: 'ic' | 'ooc';
  rerollPrevious?: string;
  createdAt: string;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  retryCount: number;
  status: 'queued' | 'retrying' | 'awaiting_user';
}
