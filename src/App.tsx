import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Backpack,
  BookOpen,
  BookText,
  CheckCircle2,
  Circle,
  Coins,
  Compass,
  Dices,
  Download,
  Film,
  Flame,
  FolderOpen,
  Heart,
  History,
  Landmark,
  LayoutGrid,
  List,
  Lock,
  Map as MapIcon,
  MapPin,
  Paintbrush,
  Palette,
  Pencil,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Tv,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AchievementsPanel, AchievementUnlockModal, GlobalAchievementsModal } from './components/AchievementsPanel';
import { AdultModeDrawer } from './components/AdultModeDrawer';
import { AnimePortrait } from './components/AnimePortrait';
import { CharacterModeView } from './components/CharacterModeView';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { DiscoverView } from './components/DiscoverView';
import { EconomyPoliticsPanel } from './components/EconomyPoliticsPanel';
import { EpisodeRecapModal } from './components/EpisodeRecapModal';
import { LightNovelView } from './components/LightNovelView';
import { MangaStage } from './components/MangaStage';
import { PlayHistoryView } from './components/PlayHistoryView';
import { PortraitAnimationSettingsSection } from './components/portrait/PortraitAnimationSettingsSection';
import { StorytellerGenesisBar } from './components/StorytellerGenesisBar';
import { SystemFusionPanel } from './components/SystemFusionPanel';
import { VisualNovelStage } from './components/VisualNovelStage';
import { WorldClockBar, WorldEventsLedgerView } from './components/WorldClockAndLedgerBar';
import { WorldMapAtlas } from './components/WorldMapAtlas';
import { WorldCreatorModal, WorldCustomizerModal } from './components/WorldModals';
import {
  APP_NAME,
  DEFAULT_SETTINGS,
  EMOTION_PROFILES,
  PRESET_WORLDS,
} from './data/presets';
import {
  ApiError,
  aiRequestManager,
  fetchHealth,
  isAbortError,
  requestAiCharacterChat,
  requestAiDynamicOpening,
  requestAiEpisodeRecap,
  requestAiMapScout,
  requestAiMemorySummary,
  requestAiPortrait,
  requestAiSceneCg,
  requestAiStorytellerGenesis,
  requestAiSuggestions,
  requestAiTurnStream,
  resetAiCooldown,
} from './services/api';
import {
  resolveNormalizedFreeMode,
  type AiRuntimeSnapshot,
} from './services/ai/requestManager';
import {
  FREE_MODEL_CATALOG,
  FREE_PROVIDER_ORDER,
  FREE_PROVIDER_SPECS,
  getFreeModelSpec,
  resolveFreeAiMode,
  resolveFreeModel,
} from './utils/aiProviders';
import {
  createFullBackupPayload,
  idbGetItem,
  idbSetItem,
  recoverCorruptedSaveJson,
  stripSensitiveFields,
  validateImportedBackup,
} from './services/storage/storageManager';
import type {
  AchievementEntry,
  AdultContentProfile,
  AffinityLogEntry,
  AppSettings,
  CitySubLocation,
  DiceCheckResult,
  EmotionKey,
  EpisodeSummary,
  FloatingStatPopup,
  HaremTone,
  InputMode,
  MapIconKey,
  MapNode,
  MemoryAnchor,
  PlayHistoryItem,
  PlayViewMode,
  QuestCategory,
  RpgState,
  RpgStats,
  SaveSlot,
  SceneVisualKey,
  SessionState,
  StoryMessage,
  StoryTab,
  StorytellerGenesisInput,
  StudioCredits,
  SubLocationDistrictType,
  TurnResult,
  UnlockedEnding,
  VoiceToneId,
  WorkspaceTab,
  WorldConfig,
} from './types';
import { DEFAULT_ADULT_PROFILE, normalizeAdultProfile } from './utils/adultContent';
import {
  BAG_TIER_CATALOG,
  DEFAULT_INVENTORY_SLOTS,
  applyDynamicPersonalityShifts,
  applyDynamicQuestUpdates,
  applyNpcKnowledgeReveal,
  applyStatMasteryGains,
  generateNpcFullProfile,
  getRaceDiscoverySourceLabel,
  mergeDiscoveredRaces,
  normalizeQuestEntry,
  normalizeStatMastery,
  purchaseBagUpgrade,
} from './utils/dynamicRpgEngine';
import { soundEngine } from './utils/audioEngine';
import {
  evaluateSystemTitleUnlock,
  fuseSkills,
} from './utils/gameSystems';
import {
  evaluateCrossPowerTitleAndRole,
  inferPowerCategoryFromText,
} from './utils/genrePowerEncyclopedia';
import {
  applyHaremTurnUpdates,
  getHaremStatusLabelThai,
  getHeroineArchetypeSpec,
  normalizeHaremConfig,
  pickUnusedHeroineArchetype,
  switchSpotlightCharacterInSession,
} from './utils/haremEngine';
import {
  applyTurnEconomyAndPolitics,
  buildPlayHistoryItem,
  checkTravelAccess,
  evaluateDynamicAchievements,
  evolveSkill,
  formatThaiDateTime,
  getCurrentRealmAndSubLocation,
  getOverallStatRank,
  getStatRank,
  grantSkillMastery,
  investInEnterprise,
  migrateEndingsToAchievements,
  normalizeSkill,
  normalizeSuggestedActions,
  performPoliticalAction,
  recalculateEconomyNetWorth,
  spawnOrUpdateDynamicTrackers,
  tradeCommodity,
} from './utils/simulationEngine';
import {
  normalizePlayHistoryList,
  normalizeSaveSlots,
  normalizeSession,
  normalizeWorldConfig,
  persistHistorySafely,
  pruneSnapshotsForStorage,
  restoreSessionFromSnapshot,
  safeWriteLocalStorage,
  toFiniteNumber,
} from './utils/saveCompatibility';
import { normalizePortraitAnimationSettings } from './utils/portraitAnimation/manifestRegistry';
import {
  computeAutoNodeCoordinates,
  createInitialSession,
  createSnapshot,
  detectEmotionFromText,
  getRelationshipTier,
  inferSceneKeyForLocation,
  resolveSceneBackdrop,
  syncMapWithTurnLocation,
} from './utils/storyEngine';
import {
  applyCharacterModeInteraction,
} from './utils/characterModeEngine';
import { recordWitnessedEvent } from './utils/characterMemory/memoryEngine';
import {
  propagatePoliticalIncident,
  recordStoryBranch,
  setConsequenceFlag,
  type PoliticalIncidentKind,
} from './utils/consequenceEngine/consequenceEngine';
import { enrichCastMember } from './utils/npcSimulation/npcEngine';
import { createInitialWorldClock, formatWorldClockThai } from './utils/worldClock/worldClock';
import { recordWorldEvent } from './utils/worldEvents/worldEventsEngine';
import { runWorldTick } from './utils/worldTick/worldTick';
import {
  VOICE_TONE_OPTIONS,
  computeTtsProsody,
  getVoiceToneProfile,
  normalizeVoiceToneId,
  parseSpeechSegments,
  resolveCharacterAnimePortrait,
} from './utils/voiceTone';

const STORAGE_KEYS = {
  SESSION: 'nl_studio_session_v2',
  CUSTOM_WORLDS: 'nl_studio_custom_worlds_v2',
  SAVES: 'nl_studio_saves_v2',
  SETTINGS: 'nl_studio_settings_v2',
  PORTRAITS: 'nl_studio_portraits_v2',
  VIEW_MODE: 'nl_studio_play_view_v2',
  FAVORITES: 'nl_studio_favorites_v1',
  PLAY_COUNTS: 'nl_studio_play_counts_v1',
  HISTORY: 'nl_studio_play_history_v1',
  ACHIEVEMENTS: 'nl_studio_achievements_v1',
  LEGACY_ENDINGS: 'nl_studio_endings_v1',
  CREDITS: 'nl_studio_credits_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}


function renderFormattedStoryText(text: string) {
  const paragraphs = text.split(/\n+/).filter((p) => p.trim().length > 0);
  return paragraphs.map((para, pIdx) => {
    const tokens = para.split(/(\*[^*]+\*|"[^"]+")/g);
    return (
      <p key={pIdx} className="leading-relaxed text-[15px] text-slate-200">
        {tokens.map((tok, tIdx) => {
          if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
            return (
              <span key={tIdx} className="italic text-slate-400">
                {tok.slice(1, -1)}
              </span>
            );
          }
          if (tok.startsWith('"') && tok.endsWith('"') && tok.length > 2) {
            return (
              <span key={tIdx} className="text-white font-medium">
                {tok}
              </span>
            );
          }
          return <span key={tIdx}>{tok}</span>;
        })}
      </p>
    );
  });
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = readStorage<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {});
    const validModel: AppSettings['geminiModel'] = resolveFreeModel(saved.geminiModel);
    const validFreeMode: AppSettings['freeAiMode'] = resolveFreeAiMode(saved.freeAiMode);
    const validThinkingDepth: AppSettings['aiThinkingDepth'] =
      saved.aiThinkingDepth === 'fast' || saved.aiThinkingDepth === 'deep'
        ? saved.aiThinkingDepth
        : 'balanced';
    const validThemeMode: AppSettings['themeMode'] =
      saved.themeMode === 'emerald' || saved.themeMode === 'gold' ? saved.themeMode : 'luminum';
    const normalizedPortraitAnimation = normalizePortraitAnimationSettings(
      saved.portraitAnimation,
      saved.animationsEnabled,
    );
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      aiEnabled: true,
      geminiModel: validModel,
      freeAiMode: validFreeMode,
      aiThinkingDepth: validThinkingDepth,
      themeMode: validThemeMode,
      animationsEnabled:
        saved.animationsEnabled !== false && normalizedPortraitAnimation.enabled,
      portraitAnimation: normalizedPortraitAnimation,
    };
  });
  const [customWorlds, setCustomWorlds] = useState<WorldConfig[]>(() => {
    const raw = readStorage<WorldConfig[]>(STORAGE_KEYS.CUSTOM_WORLDS, []);
    return Array.isArray(raw) ? raw.map((w) => normalizeWorldConfig(w)) : [];
  });
  const [saves, setSaves] = useState<SaveSlot[]>(() =>
    normalizeSaveSlots(readStorage<SaveSlot[]>(STORAGE_KEYS.SAVES, [])),
  );
  const [portraitImages, setPortraitImages] = useState<Record<string, string>>(() => {
    const saved = readStorage<Record<string, string>>(STORAGE_KEYS.PORTRAITS, {});
    const cleaned: Record<string, string> = {};
    for (const [key, val] of Object.entries(saved)) {
      if (typeof val === 'string' && val && !val.startsWith('data:image/svg+xml')) {
        cleaned[key] = val;
      }
    }
    return cleaned;
  });
  const [playViewMode, setPlayViewMode] = useState<PlayViewMode>(() => {
    const saved = readStorage<string>(STORAGE_KEYS.VIEW_MODE, 'stage');
    return saved === 'novel' || saved === 'manga' || saved === 'feed' ? saved : 'stage';
  });
  const [favoriteWorldIds, setFavoriteWorldIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.FAVORITES, []),
  );
  const [worldPlayCounts, setWorldPlayCounts] = useState<Record<string, number>>(() =>
    readStorage<Record<string, number>>(STORAGE_KEYS.PLAY_COUNTS, {}),
  );
  const [globalAchievements, setGlobalAchievements] = useState<AchievementEntry[]>(() => {
    const saved = readStorage<AchievementEntry[]>(STORAGE_KEYS.ACHIEVEMENTS, []);
    if (saved.length > 0) return saved;
    const legacy = readStorage<UnlockedEnding[]>(STORAGE_KEYS.LEGACY_ENDINGS, []);
    return legacy.length > 0 ? migrateEndingsToAchievements(legacy) : [];
  });
  const [playHistory, setPlayHistory] = useState<PlayHistoryItem[]>(() =>
    normalizePlayHistoryList(readStorage<PlayHistoryItem[]>(STORAGE_KEYS.HISTORY, [])),
  );
  const [credits, setCredits] = useState<StudioCredits>(() =>
    readStorage<StudioCredits>(STORAGE_KEYS.CREDITS, {
      mana: 60,
      arcane: 2,
      totalTurnsPlayed: 0,
    }),
  );
  const [session, setSession] = useState<SessionState>(() =>
    normalizeSession(
      readStorage<SessionState>(STORAGE_KEYS.SESSION, createInitialSession(PRESET_WORLDS[0])),
    ),
  );

  const [aiServerConfigured, setAiServerConfigured] = useState<boolean | null>(null);
  const [aiRuntime, setAiRuntime] = useState<AiRuntimeSnapshot>(() => aiRequestManager.getSnapshot());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('play');
  const [storyTab, setStoryTab] = useState<StoryTab>('stage');
  const [selectedCharModeId, setSelectedCharModeId] = useState<string | null>(null);
  const [isSendingCharChat, setIsSendingCharChat] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    confirmLabel?: string;
    tone?: 'danger' | 'warning';
    onConfirm: () => void;
  } | null>(null);
  const [questCategoryFilter, setQuestCategoryFilter] = useState<'all' | QuestCategory>('all');
  const [affinityFilterCharId, setAffinityFilterCharId] = useState<string>('all');
  const [pendingAchievementModal, setPendingAchievementModal] = useState<AchievementEntry | null>(
    null,
  );
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [isSummarizingMemory, setIsSummarizingMemory] = useState(false);

  const [inputText, setInputText] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('ic');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingOpening, setIsGeneratingOpening] = useState(false);
  const [isRefreshingSug, setIsRefreshingSug] = useState(false);
  const [isGeneratingRecap, setIsGeneratingRecap] = useState(false);

  const [diceStat, setDiceStat] = useState<keyof RpgStats>('str');
  const [lastDiceCheck, setLastDiceCheck] = useState<DiceCheckResult | null>(null);
  const [isRollingDice, setIsRollingDice] = useState(false);

  const [floatingPopups, setFloatingPopups] = useState<FloatingStatPopup[]>([]);
  const [heroEvolvedNotice, setHeroEvolvedNotice] = useState<{
    role?: string;
    persona?: string;
  } | null>(null);
  const [paintingPortraitKey, setPaintingPortraitKey] = useState<string | null>(null);
  const [isPaintingScene, setIsPaintingScene] = useState(false);
  const [isScoutingMap, setIsScoutingMap] = useState(false);
  const [manualMemoryInput, setManualMemoryInput] = useState('');

  const [editingFeedMsgId, setEditingFeedMsgId] = useState<string | null>(null);
  const [editingFeedDraft, setEditingFeedDraft] = useState('');
  const [activeRecap, setActiveRecap] = useState<EpisodeSummary | null>(null);
  const [milestoneEvent, setMilestoneEvent] = useState<{
    milestone: number | null;
    tier: string;
    key: number;
  } | null>(null);

  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [showCreatorModal, setShowCreatorModal] = useState(false);
  const [showAdultDrawer, setShowAdultDrawer] = useState(false);
  const [storytellerDraft, setStorytellerDraft] = useState<StorytellerGenesisInput>(() => ({
    promptText: '',
    genres: [],
    worldScale: 'multiverse',
    outerWorldConcept: '',
    powerSystems: [],
    companionMode: 'auto',
    protagonistName: '',
    protagonistGender: undefined,
    adultProfile: { ...DEFAULT_ADULT_PROFILE },
    haremEnabled: false,
    haremTone: 'romantic',
  }));
  const [customizeDraft, setCustomizeDraft] = useState<
    (WorldConfig & { itemsText: string; hasCompanion: boolean }) | null
  >(null);
  const [saveCustomizedAsCopy, setSaveCustomizedAsCopy] = useState(false);

  const [newLoreTitle, setNewLoreTitle] = useState('');
  const [newLoreDetail, setNewLoreDetail] = useState('');
  const [newSaveLabel, setNewSaveLabel] = useState('');

  const [streamingText, setStreamingText] = useState('');
  const [streamStatusLabel, setStreamStatusLabel] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastStreamedMsgId, setLastStreamedMsgId] = useState<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const [aiErrorBanner, setAiErrorBanner] = useState<{
    message: string;
    code?: string;
    status?: number;
    canRetry?: boolean;
  } | null>(null);
  const retryActionRef = useRef<(() => void) | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(
    null,
  );
  const toastTimerRef = useRef<number | null>(null);
  const speechTokenRef = useRef(0);
  const paintVariantRef = useRef<Record<string, number>>({});
  const storyEndRef = useRef<HTMLDivElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const importBackupRef = useRef<HTMLInputElement>(null);
  const rescueSaveRef = useRef<HTMLInputElement>(null);
  const idbHydratedRef = useRef(false);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  const clearAiError = () => {
    retryActionRef.current = null;
    setAiErrorBanner(null);
  };

  const reportAiError = (err: unknown, fallbackMessage: string, retryFn?: () => void) => {
    if (isAbortError(err)) return;
    const msg = err instanceof Error ? err.message : fallbackMessage;
    retryActionRef.current = retryFn || null;
    if (err instanceof ApiError || retryFn) {
      setAiErrorBanner({
        message: msg,
        code: err instanceof ApiError ? err.code : undefined,
        status: err instanceof ApiError ? err.status : undefined,
        canRetry: Boolean(retryFn),
      });
    }
    showToast(msg, 'error');
  };

  const handleCancelAi = () => {
    const controller = activeAbortRef.current;
    if (!controller) return;
    activeAbortRef.current = null;
    controller.abort(new DOMException('Aborted by user', 'AbortError'));
    setStreamingText('');
    setStreamStatusLabel('');
    setIsGenerating(false);
    setIsGeneratingOpening(false);
    setIsGeneratingRecap(false);
    setIsRefreshingSug(false);
    setIsPaintingScene(false);
    showToast('ยกเลิกคำสั่ง AI แล้ว', 'info');
  };

  const pushFloatingPopups = (items: Array<Omit<FloatingStatPopup, 'id'>>) => {
    if (items.length === 0) return;
    const stamped = items.map((item, idx) => ({
      ...item,
      id: `pop-${Date.now()}-${idx}`,
    }));
    setFloatingPopups(stamped);
    window.setTimeout(() => {
      setFloatingPopups((prev) => prev.filter((p) => !stamped.some((s) => s.id === p.id)));
    }, 2600);
  };

  useEffect(() => {
    const unsubscribe = aiRequestManager.subscribe((snap) => setAiRuntime(snap));
    fetchHealth()
      .then((res) => setAiServerConfigured(res.aiConfigured))
      .catch(() => setAiServerConfigured(false));

    let cancelled = false;
    (async () => {
      try {
        const [idbSession, idbSaves, idbHistory, idbWorlds] = await Promise.all([
          idbGetItem<SessionState>(STORAGE_KEYS.SESSION),
          idbGetItem<SaveSlot[]>(STORAGE_KEYS.SAVES),
          idbGetItem<PlayHistoryItem[]>(STORAGE_KEYS.HISTORY),
          idbGetItem<WorldConfig[]>(STORAGE_KEYS.CUSTOM_WORLDS),
        ]);
        if (cancelled) return;
        if (idbSession && idbSession.world && Array.isArray(idbSession.messages)) {
          setSession((prev) =>
            (idbSession.turn || 0) >= (prev.turn || 0) && prev.turn <= 1
              ? normalizeSession(idbSession)
              : prev,
          );
        }
        if (Array.isArray(idbSaves) && idbSaves.length > 0) {
          setSaves((prev) => (prev.length === 0 ? normalizeSaveSlots(idbSaves) : prev));
        }
        if (Array.isArray(idbHistory) && idbHistory.length > 0) {
          setPlayHistory((prev) =>
            prev.length === 0 ? normalizePlayHistoryList(idbHistory) : prev,
          );
        }
        if (Array.isArray(idbWorlds) && idbWorlds.length > 0) {
          setCustomWorlds((prev) =>
            prev.length === 0 ? idbWorlds.map((w) => normalizeWorldConfig(w)) : prev,
          );
        }
      } finally {
        idbHydratedRef.current = true;
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe();
      activeAbortRef.current?.abort(new DOMException('Unmounted', 'AbortError'));
    };
  }, []);

  useEffect(() => {
    const busy = isGenerating || isGeneratingOpening || isGeneratingRecap || isPaintingScene;
    if (!busy) {
      setElapsedSeconds(0);
      return;
    }
    setElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isGenerating, isGeneratingOpening, isGeneratingRecap, isPaintingScene]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {}
    document.documentElement.dataset.animations = settings.animationsEnabled ? 'on' : 'off';
  }, [settings]);

  useEffect(() => {
    const effectiveTheme =
      activeTab === 'play' && Boolean(session.matureMode)
        ? 'crimson'
        : settings.themeMode === 'emerald' || settings.themeMode === 'gold'
          ? settings.themeMode
          : 'luminum';
    document.documentElement.dataset.theme = effectiveTheme;
  }, [settings.themeMode, activeTab, session.matureMode]);

  useEffect(() => {
    soundEngine.setAmbient(Boolean(settings.ambientEnabled) && activeTab === 'play', session.tension);
    return () => {
      if (!settings.ambientEnabled) {
        soundEngine.stopAmbient();
      }
    };
  }, [settings.ambientEnabled, activeTab, session.tension]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.VIEW_MODE, playViewMode);
  }, [playViewMode]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.CUSTOM_WORLDS, customWorlds);
    if (idbHydratedRef.current) void idbSetItem(STORAGE_KEYS.CUSTOM_WORLDS, customWorlds);
  }, [customWorlds]);

  useEffect(() => {
    const res = safeWriteLocalStorage(STORAGE_KEYS.SAVES, saves);
    if (idbHydratedRef.current) void idbSetItem(STORAGE_KEYS.SAVES, saves);
    if (!res.ok && res.quotaExceeded) {
      showToast('เซฟถูกเก็บลง IndexedDB แล้ว แนะนำส่งออก Full Backup JSON สำรองไว้ด้วย', 'info');
    }
  }, [saves]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.PORTRAITS, portraitImages);
  }, [portraitImages]);

  useEffect(() => {
    const primary = safeWriteLocalStorage(STORAGE_KEYS.SESSION, session);
    if (idbHydratedRef.current) void idbSetItem(STORAGE_KEYS.SESSION, session);
    if (!primary.ok && primary.quotaExceeded) {
      const compactSession: SessionState = {
        ...session,
        turnSnapshots: pruneSnapshotsForStorage(session.turnSnapshots, 8, 1),
      };
      safeWriteLocalStorage(STORAGE_KEYS.SESSION, compactSession);
    }
  }, [session]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.FAVORITES, favoriteWorldIds);
  }, [favoriteWorldIds]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.PLAY_COUNTS, worldPlayCounts);
  }, [worldPlayCounts]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.ACHIEVEMENTS, globalAchievements);
  }, [globalAchievements]);

  useEffect(() => {
    persistHistorySafely(STORAGE_KEYS.HISTORY, playHistory);
    if (idbHydratedRef.current) void idbSetItem(STORAGE_KEYS.HISTORY, playHistory);
  }, [playHistory]);

  useEffect(() => {
    const item = buildPlayHistoryItem(session);
    setPlayHistory((prev) => {
      const idx = prev.findIndex((p) => p.sessionId === item.sessionId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = item;
        return next;
      }
      return [item, ...prev].slice(0, 30);
    });
  }, [session]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.CREDITS, credits);
  }, [credits]);

  useEffect(() => {
    if (activeTab === 'play' && storyTab === 'stage' && playViewMode === 'feed') {
      storyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [session.messages.length, activeTab, storyTab, playViewMode]);

  const stopSpeech = () => {
    speechTokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  };

  const handleSpeakThai = (msg: StoryMessage, forcePlay = false) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (!forcePlay) showToast('เบราว์เซอร์นี้ไม่รองรับเสียงพากย์ Web Speech API', 'error');
      return;
    }

    if (!forcePlay && speakingMsgId === msg.id) {
      stopSpeech();
      return;
    }

    speechTokenRef.current += 1;
    const token = speechTokenRef.current;
    window.speechSynthesis.cancel();

    const segments = parseSpeechSegments(
      msg.text,
      session.cast,
      session.world.protagonist.voiceTone,
      session.world.protagonist.name,
    );
    if (segments.length === 0) return;

    const voices = window.speechSynthesis.getVoices();
    const thaiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('th'));
    const baseRate = settings.ttsRate || 1.0;

    setSpeakingMsgId(msg.id);

    const speakIndex = (idx: number) => {
      if (speechTokenRef.current !== token || idx >= segments.length) {
        if (speechTokenRef.current === token) setSpeakingMsgId(null);
        return;
      }

      const seg = segments[idx];
      const prosody = computeTtsProsody(seg.voiceTone, msg.emotion, baseRate);
      const utter = new SpeechSynthesisUtterance(seg.text);
      utter.lang = 'th-TH';
      const isDialogue = seg.type === 'dialogue';
      utter.rate = isDialogue ? prosody.rate : Math.max(0.75, Math.min(1.5, baseRate));
      utter.pitch = isDialogue ? prosody.pitch : 1.0;
      if (thaiVoice) utter.voice = thaiVoice;

      utter.onend = () => {
        if (speechTokenRef.current !== token) return;
        if (idx + 1 >= segments.length) {
          setSpeakingMsgId(null);
          return;
        }
        if (prosody.pauseMs > 80) {
          window.setTimeout(() => speakIndex(idx + 1), Math.min(350, prosody.pauseMs));
        } else {
          speakIndex(idx + 1);
        }
      };
      utter.onerror = () => {
        if (speechTokenRef.current === token) setSpeakingMsgId(null);
      };
      window.speechSynthesis.speak(utter);
    };

    speakIndex(0);
  };

  const handlePreviewVoiceTone = (voiceTone: VoiceToneId, speakerLabel: string) => {
    const profile = getVoiceToneProfile(voiceTone);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast(`${speakerLabel}: "${profile.sampleLine}"`, 'info');
      return;
    }

    speechTokenRef.current += 1;
    const token = speechTokenRef.current;
    window.speechSynthesis.cancel();

    const prosody = computeTtsProsody(voiceTone, 'neutral', settings.ttsRate || 1.0);
    const utter = new SpeechSynthesisUtterance(profile.sampleLine);
    utter.lang = 'th-TH';
    utter.rate = prosody.rate;
    utter.pitch = prosody.pitch;
    const thaiVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith('th'));
    if (thaiVoice) utter.voice = thaiVoice;

    setSpeakingMsgId(`preview-${voiceTone}`);
    utter.onend = () => {
      if (speechTokenRef.current === token) setSpeakingMsgId(null);
    };
    utter.onerror = () => {
      if (speechTokenRef.current === token) setSpeakingMsgId(null);
    };
    window.speechSynthesis.speak(utter);
    showToast(`ตัวอย่างเสียง ${profile.shortLabel} (${speakerLabel}): "${profile.sampleLine}"`, 'info');
  };

  const handleChangeCastVoiceTone = (charId: string, nextTone: VoiceToneId) => {
    const profile = getVoiceToneProfile(nextTone);
    setSession((prev) => {
      const targetChar = prev.cast.find((c) => c.id === charId);
      const nextCast = prev.cast.map((c) =>
        c.id === charId ? { ...c, voiceTone: nextTone } : c,
      );
      const nextComp =
        targetChar?.isPrimary && prev.world.companion
          ? { ...prev.world.companion, voiceTone: nextTone }
          : prev.world.companion;
      return {
        ...prev,
        cast: nextCast,
        world: {
          ...prev.world,
          companion: nextComp,
        },
      };
    });
    soundEngine.playItemUse(settings.sfxEnabled);
    showToast(`เปลี่ยนโทนเสียงตัวละครเป็น "${profile.label}" แล้ว`, 'success');
  };

  const handleChangeProtagonistVoiceTone = (nextTone: VoiceToneId) => {
    const profile = getVoiceToneProfile(nextTone);
    setSession((prev) => ({
      ...prev,
      world: {
        ...prev.world,
        protagonist: {
          ...prev.world.protagonist,
          voiceTone: nextTone,
        },
      },
    }));
    soundEngine.playItemUse(settings.sfxEnabled);
    showToast(`เปลี่ยนโทนเสียงตัวเอกเป็น "${profile.label}" แล้ว`, 'success');
  };

  const startWorldWithDynamicOpening = async (
    world: WorldConfig,
    options: { skipDynamicCall?: boolean; prevSnippet?: string } = {},
  ) => {
    const { skipDynamicCall = false, prevSnippet = '' } = options;
    stopSpeech();
    setEditingFeedMsgId(null);
    const effectiveWorld: WorldConfig =
      settings.contentFilter === 'sfw'
        ? {
            ...world,
            isMature: false,
            adultProfile: { ...DEFAULT_ADULT_PROFILE, enabled: false },
          }
        : world;
    const baseSession = createInitialSession(effectiveWorld);
    setActiveTab('play');
    setStoryTab('stage');
    setAffinityFilterCharId('all');

    if (effectiveWorld.isStorytellerBlank) {
      setStorytellerDraft({
        promptText: '',
        genres: [],
        worldScale: effectiveWorld.worldScale || 'multiverse',
        outerWorldConcept: '',
        powerSystems: [],
        companionMode: 'auto',
        protagonistName: '',
        protagonistGender: undefined,
        adultProfile: { ...DEFAULT_ADULT_PROFILE },
      });
      setSession({
        ...baseSession,
        storytellerPendingSetup: true,
      });
      clearAiError();
      showToast('เข้าสู่ Storyteller Fantasy แล้ว — เลือกชิปและพิมพ์เล่าเรื่องในแชทได้เลย', 'info');
      return;
    }

    if (skipDynamicCall && effectiveWorld.openingNarration) {
      setSession(baseSession);
      showToast(`เข้าสู่โลก "${effectiveWorld.title}" แล้ว`, 'success');
      return;
    }

    const loadingSession: SessionState = {
      ...baseSession,
      messages: [
        {
          ...baseSession.messages[0],
          text: `*กำลังสุ่มสถานที่ เหตุการณ์เปิดฉาก และบทสนทนาใหม่เฉพาะรอบนี้ ภายใต้จักรวาลของ "${effectiveWorld.title}"...*`,
          scenarioTag: 'กำลังสุ่มสถานการณ์ใหม่',
          engineLabel: 'PREPARING',
          isOpeningLoading: true,
        },
      ],
    };
    activeAbortRef.current?.abort(new DOMException('Superseded', 'AbortError'));
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setSession(loadingSession);
    setStreamStatusLabel('กำลังสร้างฉากเปิดเรื่อง...');
    setIsGeneratingOpening(true);

    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const openingRes = await aiRequestManager.execute({
        mode: freeMode,
        signal: controller.signal,
        remoteCall: () =>
          requestAiDynamicOpening(
            effectiveWorld,
            settings,
            prevSnippet,
            controller.signal,
            effectiveWorld.adultProfile,
          ),
      });
      const opening = openingRes.data;

      if (controller.signal.aborted) return;

      const newOpeningMsg: StoryMessage = {
        id: `narrator-init-${Date.now()}`,
        sender: 'narrator',
        turn: 1,
        text: opening.openingNarration,
        emotion: opening.emotion || detectEmotionFromText(opening.openingNarration, opening.mood).key,
        scenarioTag: opening.scenarioTag,
        engineLabel: opening.engineLabel,
      };

      setSession((prev) => {
        if (prev.sessionId !== loadingSession.sessionId) return prev;
        const nextLoc = opening.location || prev.location;
        const nextMood = opening.mood || prev.mood;
        const nextObj = opening.objective || prev.objective;
        const nextSceneKey = resolveSceneBackdrop(world.coverKey, world, nextLoc).key;
        const updatedCast = prev.cast.map((c) => (c.isPrimary ? { ...c, mood: nextMood } : c));
        const updatedNodes = prev.map.nodes.map((n, idx) =>
          idx === 0 ? { ...n, name: nextLoc } : n,
        );
        const updatedQuests = prev.rpg.quests.map((q, idx) =>
          idx === 0 ? { ...q, title: nextObj } : q,
        );

        return {
          ...prev,
          lastPlayedAt: new Date().toISOString(),
          location: nextLoc,
          mood: nextMood,
          objective: nextObj,
          sceneKey: nextSceneKey,
          cast: updatedCast,
          map: { ...prev.map, nodes: updatedNodes },
          rpg: { ...prev.rpg, quests: updatedQuests },
          memories: [
            `เริ่มต้นเรื่องราวใน "${world.title}" ณ ${nextLoc} (${opening.scenarioTag})`,
            updatedCast[0]
              ? `พบกับ ${updatedCast[0].name} (${updatedCast[0].role})`
              : 'เริ่มต้นการเดินทางแบบฉายเดี่ยว (Solo Journey)',
          ],
          messages: [newOpeningMsg],
          turnSnapshots: [],
          affinityHistory: updatedCast[0]
            ? [
                {
                  id: `aff-init-${Date.now()}`,
                  turn: 1,
                  arcNumber: 1,
                  episodeNumber: 1,
                  characterId: updatedCast[0].id,
                  characterName: updatedCast[0].name,
                  delta: 0,
                  previousAffinity: updatedCast[0].affinity,
                  newAffinity: updatedCast[0].affinity,
                  tier: updatedCast[0].relationshipTier,
                  description: `เริ่มต้นความสัมพันธ์ ณ ${nextLoc} (${opening.scenarioTag})`,
                },
              ]
            : [],
          suggestedActions:
            Array.isArray(opening.suggestedActions) && opening.suggestedActions.length >= 2
              ? normalizeSuggestedActions(opening.suggestedActions, prev.rpg.skills)
              : Array.isArray(prev.suggestedActions)
                ? prev.suggestedActions
                : [],
        };
      });

      clearAiError();
      if (settings.ttsAutoPlay) {
        handleSpeakThai(newOpeningMsg, true);
      }
      showToast(`เริ่มรอบใหม่: ${opening.scenarioTag}`, 'success');
    } catch (err) {
      setSession(baseSession);
      if (isAbortError(err) || controller.signal.aborted) {
        return;
      }
      reportAiError(err, 'ไม่สามารถสุ่มฉากเปิดด้วย AI ได้', () => {
        startWorldWithDynamicOpening(world, options);
      });
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setIsGeneratingOpening(false);
        setStreamStatusLabel('');
      }
    }
  };

  const handleSelectWorld = (world: WorldConfig) => {
    setWorldPlayCounts((prev) => ({
      ...prev,
      [world.id]: (prev[world.id] || 0) + 1,
    }));
    const prevSnippet = session.world.id === world.id ? session.messages[0]?.text || '' : '';
    startWorldWithDynamicOpening(world, { prevSnippet });
  };

  const openWorldCustomizer = (world: WorldConfig) => {
    setCustomizeDraft({
      ...world,
      hasCompanion: world.hasCompanion !== false && Boolean(world.companion?.name),
      worldBoundaries: world.worldBoundaries || world.worldRules || '',
      toneTags: Array.isArray(world.toneTags) ? [...world.toneTags] : [],
      haremConfig: normalizeHaremConfig(world.haremConfig, false),
      protagonist: {
        ...world.protagonist,
        gender: world.protagonist.gender || 'ชาย',
      },
      companion: world.companion
        ? {
            ...world.companion,
            gender: world.companion.gender || 'หญิง',
          }
        : {
            name: '',
            gender: 'หญิง',
            role: 'พันธมิตร',
            appearance: '',
            personality: 'เป็นธรรมชาติ',
            initialMood: 'สังเกตการณ์',
          },
      itemsText: (world.initialItems || []).join(', '),
    });
    setSaveCustomizedAsCopy(false);
  };

  const handleLaunchCustomizedWorld = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customizeDraft) return;

    const parsedItems = (customizeDraft.itemsText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const compObj =
      customizeDraft.hasCompanion && customizeDraft.companion
        ? {
            ...customizeDraft.companion,
            name: (customizeDraft.companion.name || '').trim() || 'คู่บทบาทนิรนาม',
            gender: customizeDraft.companion.gender || 'ไม่ระบุ',
          }
        : null;

    const finalWorld: WorldConfig = {
      ...customizeDraft,
      id: saveCustomizedAsCopy ? `custom-${Date.now()}` : customizeDraft.id,
      isCustom: saveCustomizedAsCopy ? true : Boolean(customizeDraft.isCustom),
      badge: saveCustomizedAsCopy ? 'CUSTOM EDITION' : customizeDraft.badge || 'ANIME WORLD',
      tropeCategory: saveCustomizedAsCopy ? 'custom' : customizeDraft.tropeCategory,
      title: (customizeDraft.title || 'โลกอนิเมะใหม่').trim(),
      worldBoundaries: (customizeDraft.worldBoundaries || customizeDraft.worldRules || '').trim(),
      initialItems: parsedItems,
      companion: compObj,
    };

    if (saveCustomizedAsCopy) {
      setCustomWorlds((prev) => [finalWorld, ...prev]);
    }
    setCustomizeDraft(null);
    startWorldWithDynamicOpening(finalWorld);
  };

  const applyTurnResult = (
    base: SessionState,
    userMessage: StoryMessage,
    result: TurnResult,
    nextTurn: number,
  ): SessionState => {
    const snapshot = createSnapshot(base, base.messages.length);
    const delta = result.rpgDelta || {};
    let nextRpg: RpgState = {
      ...base.rpg,
      stats: { ...base.rpg.stats },
      statMastery: normalizeStatMastery(base.rpg.statMastery),
      maxInventorySlots: base.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS,
      equippedBagId: base.rpg.equippedBagId || BAG_TIER_CATALOG[0].id,
      equippedBagName: base.rpg.equippedBagName || BAG_TIER_CATALOG[0].name,
      skills: [...base.rpg.skills],
      quests: [...base.rpg.quests],
      titles: [...(base.rpg.titles || [])],
      activeTitleId: base.rpg.activeTitleId,
    };

    nextRpg.hp = Math.max(
      0,
      Math.min(nextRpg.maxHp, nextRpg.hp + Math.round(toFiniteNumber(delta.hpDelta, 0))),
    );
    nextRpg.mp = Math.max(
      0,
      Math.min(nextRpg.maxMp, nextRpg.mp + Math.round(toFiniteNumber(delta.mpDelta, 0))),
    );
    nextRpg.gold = Math.max(0, nextRpg.gold + Math.round(toFiniteNumber(delta.goldDelta, 0)));
    nextRpg.xp = Math.max(0, nextRpg.xp + Math.max(0, Math.round(toFiniteNumber(delta.xpDelta, 0))));

    while (nextRpg.xp >= nextRpg.xpToNext) {
      nextRpg.xp -= nextRpg.xpToNext;
      nextRpg.level += 1;
      nextRpg.unspentPoints = (nextRpg.unspentPoints || 0) + 2;
      nextRpg.xpToNext = Math.round(nextRpg.xpToNext * 1.35);
      nextRpg.maxHp += 15;
      nextRpg.hp = nextRpg.maxHp;
      nextRpg.maxMp += 10;
      nextRpg.mp = nextRpg.maxMp;
    }

    if (delta.statGains) {
      for (const key of ['str', 'agi', 'int', 'cha', 'lck'] as const) {
        const gain = Math.round(toFiniteNumber(delta.statGains[key], 0));
        if (gain !== 0) {
          nextRpg.stats[key] = Math.max(1, nextRpg.stats[key] + gain);
        }
      }
    }

    // Usage-based Stat Mastery progression
    const masteryInputs: Array<{ stat: keyof RpgStats; amount: number; reason?: string }> =
      Array.isArray(result.statMasteryGains) && result.statMasteryGains.length > 0
        ? result.statMasteryGains
        : result.dungeonMindCheck?.stat
          ? [
              {
                stat: result.dungeonMindCheck.stat,
                amount: result.dungeonMindCheck.passed ? 24 : 16,
                reason: result.dungeonMindCheck.reason,
              },
            ]
          : [];

    if (masteryInputs.length > 0) {
      const masteryRes = applyStatMasteryGains(nextRpg, masteryInputs);
      nextRpg = masteryRes.nextRpg;
    }

    if (delta.newSkill && delta.newSkill.name) {
      const exists = nextRpg.skills.some((s) => s.name === delta.newSkill?.name);
      if (!exists) {
        const inferredCat =
          delta.newSkill.powerCategory ||
          inferPowerCategoryFromText(
            `${delta.newSkill.powerOrigin || ''} ${delta.newSkill.name} ${delta.newSkill.description || ''}`,
          );
        nextRpg.skills.push(
          normalizeSkill({
            id: `skill-${Date.now()}`,
            name: delta.newSkill.name,
            mpCost: delta.newSkill.mpCost || 10,
            description: delta.newSkill.description || 'สกิลใหม่ที่ปลดล็อกระหว่างเรื่อง',
            powerOrigin: delta.newSkill.powerOrigin,
            powerCategory: inferredCat,
            synergyDomains: delta.newSkill.synergyDomains,
            isCrossDiscipline: delta.newSkill.isCrossDiscipline,
          }),
        );
      }
    }

    // Apply Skill Mastery gains from TurnResult + active skill callouts in user input
    const creditedSkillIds = new Set<string>();
    if (Array.isArray(result.skillMasteryGains)) {
      for (const sm of result.skillMasteryGains) {
        const idx = nextRpg.skills.findIndex(
          (s) =>
            (sm.skillId && s.id === sm.skillId) ||
            (sm.skillName && s.name.toLowerCase().includes(sm.skillName.toLowerCase())),
        );
        const targetIdx = idx >= 0 ? idx : 0;
        if (nextRpg.skills[targetIdx]) {
          const res = grantSkillMastery(nextRpg.skills[targetIdx], sm.xp || 20, {
            incrementUse: true,
            unlockCatalyst: sm.unlockCatalyst,
          });
          nextRpg.skills[targetIdx] = res.skill;
          creditedSkillIds.add(res.skill.id);
        }
      }
    }
    const usedSkillMatch = userMessage.text.match(/ใช้สกิล\s*"([^"]+)"/);
    if (usedSkillMatch?.[1]) {
      const idx = nextRpg.skills.findIndex((s) => s.name === usedSkillMatch[1]);
      if (idx >= 0 && !creditedSkillIds.has(nextRpg.skills[idx].id)) {
        const res = grantSkillMastery(nextRpg.skills[idx], 26, { incrementUse: true });
        nextRpg.skills[idx] = res.skill;
      }
    } else if (creditedSkillIds.size === 0 && nextRpg.skills[0]) {
      const res = grantSkillMastery(nextRpg.skills[0], 10, { incrementUse: false });
      nextRpg.skills[0] = res.skill;
    }

    // Overhauled Dynamic Quests
    const questEval = applyDynamicQuestUpdates(nextRpg.quests, delta.questUpdates, nextTurn);
    nextRpg.quests = questEval.quests;

    // Slot-limited Inventory enforcement
    const maxSlots = nextRpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS;
    let nextItems = [...base.items];
    if (Array.isArray(result.removedItems) && result.removedItems.length > 0) {
      nextItems = nextItems.filter((item) => !result.removedItems?.includes(item));
    }
    if (Array.isArray(result.newItems) && result.newItems.length > 0) {
      for (const item of result.newItems) {
        if (item && !nextItems.includes(item) && nextItems.length < maxSlots) {
          nextItems.push(item);
        }
      }
    }

    const affinityDelta = Math.max(-15, Math.min(15, Math.round(toFiniteNumber(result.affinityDelta, 0))));
    const relNote = (result.relationshipNote || '').trim();
    const newAffinityEntries: AffinityLogEntry[] = [];
    const fallbackEventDesc =
      relNote ||
      (result.newMemory || '').trim() ||
      userMessage.text.replace(/\*/g, '').trim().slice(0, 90) ||
      'เหตุการณ์ระหว่างการเดินทาง';

    const npcEmotionLookup = new Map<string, EmotionKey>();
    if (result.npcEmotions && typeof result.npcEmotions === 'object') {
      for (const [k, v] of Object.entries(result.npcEmotions)) {
        if (k && v && EMOTION_PROFILES[v]) {
          npcEmotionLookup.set(k.trim().toLowerCase(), v);
        }
      }
    }

    const nextCast = base.cast.map((c) => {
      const matchedReveal = Array.isArray(result.npcKnowledgeReveals)
        ? result.npcKnowledgeReveals.find(
            (r) =>
              r.characterName &&
              (r.characterName.trim().toLowerCase() === c.name.toLowerCase() ||
                c.name.toLowerCase().includes(r.characterName.trim().toLowerCase())),
          )
        : undefined;

      const explicitNpcEmotion =
        npcEmotionLookup.get(c.name.toLowerCase()) ||
        npcEmotionLookup.get(c.id.toLowerCase()) ||
        (c.isPrimary && result.emotion && result.emotion !== 'neutral'
          ? result.emotion
          : undefined);
      const nextEmotion = explicitNpcEmotion || c.currentEmotion || 'neutral';

      if (!c.isPrimary) {
        const revealedSecondary = applyNpcKnowledgeReveal(
          { ...c, currentEmotion: nextEmotion },
          matchedReveal,
          c.affinity,
        ).updated;
        return revealedSecondary;
      }

      const prevAff = typeof c.affinity === 'number' ? c.affinity : 35;
      const nextAff = Math.max(0, Math.min(100, prevAff + affinityDelta));
      const actualDelta = nextAff - prevAff;
      const nextTier = getRelationshipTier(nextAff, result.emotion);
      const existingNotes = Array.isArray(c.trustNotes) ? c.trustNotes : [];
      const nextNotes =
        relNote && !existingNotes.includes(relNote)
          ? [...existingNotes, relNote].slice(-8)
          : existingNotes;

      if (actualDelta !== 0 || relNote) {
        newAffinityEntries.push({
          id: `aff-${Date.now()}-${c.id}`,
          turn: nextTurn,
          arcNumber: base.arcNumber,
          episodeNumber: base.episodeNumber,
          characterId: c.id,
          characterName: c.name,
          delta: actualDelta,
          previousAffinity: prevAff,
          newAffinity: nextAff,
          tier: nextTier,
          description: fallbackEventDesc,
        });
      }

      return applyNpcKnowledgeReveal(
        {
          ...c,
          mood: result.mood || c.mood,
          currentEmotion: nextEmotion,
          affinity: nextAff,
          relationshipTier: nextTier,
          trustNotes: nextNotes,
        },
        matchedReveal,
        nextAff,
      ).updated;
    });

    const newlyEncounteredRaces: NonNullable<TurnResult['discoveredRaces']> = [];

    if (Array.isArray(result.newCharacters)) {
      for (const nc of result.newCharacters) {
        if (
          nc.name &&
          !nextCast.some((c) => c.name.toLowerCase() === nc.name.trim().toLowerCase())
        ) {
          const newCharId = `char-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          const initTier = getRelationshipTier(30);
          const generatedNpc = generateNpcFullProfile({
            id: newCharId,
            name: nc.name.trim(),
            gender: nc.gender || 'ไม่ระบุ',
            role: nc.role || 'ตัวละครใหม่',
            raceName: nc.raceName,
            appearance: nc.appearance || '',
            mood: nc.mood || 'สังเกตการณ์',
            affinity: 30,
            relationshipTier: initTier,
            trustNotes: [`พบเจอใน ARC ${base.arcNumber} · EP.${base.episodeNumber}`],
            stance:
              nc.stance === 'พันธมิตร' ||
              nc.stance === 'คู่แข่ง' ||
              nc.stance === 'คนรัก' ||
              nc.stance === 'น่าสงสัย' ||
              nc.stance === 'เป็นกลาง'
                ? nc.stance
                : 'เป็นกลาง',
            secret: nc.secret,
            voiceTone: nc.voiceTone,
            portraitUrl: nc.portraitUrl,
            genre: base.world.genre,
            stats: nc.stats,
            skills: nc.skills,
            personalityTraits: nc.personalityTraits,
            backstory: nc.backstory,
            initialEmotion: nc.initialEmotion || 'neutral',
            initialKnownFields: nc.initialKnownFields,
            isNewlyEncountered: true,
          });
          if (base.harem?.enabled && (nc.isHeroine || nc.gender === 'หญิง')) {
            generatedNpc.haremStatus = 'candidate';
            generatedNpc.haremArchetype =
              nc.heroineArchetype || pickUnusedHeroineArchetype(nextCast).id;
            generatedNpc.jealousy = 0;
          }
          nextCast.push(generatedNpc);

          if (nc.raceName && !/human|มนุษย์/i.test(nc.raceName)) {
            newlyEncounteredRaces.push({
              name: nc.raceName.trim(),
              category: 'Encountered Race',
              summary: `พบเผ่าพันธุ์ "${nc.raceName.trim()}" ผ่านการเผชิญหน้ากับ ${nc.name.trim()}`,
              traits: ['พบเห็นในเหตุการณ์จริง'],
              racialBonuses: 'รายละเอียดพลังประจำเผ่าพันธุ์จะชัดเจนขึ้นเมื่อทำความรู้จักเพิ่มเติม',
              culturalNotes: `ตัวแทนเผ่าพันธุ์ที่พบ: ${nc.name.trim()} (${nc.role || 'ไม่ระบุบทบาท'})`,
              discoverySource: 'encounter',
              discoveryDetail: `พบเจอ ${nc.name.trim()} ในจังหวะที่ ${nextTurn}`,
            });
          }

          newAffinityEntries.push({
            id: `aff-${Date.now()}-${newCharId}`,
            turn: nextTurn,
            arcNumber: base.arcNumber,
            episodeNumber: base.episodeNumber,
            characterId: newCharId,
            characterName: nc.name.trim(),
            delta: 0,
            previousAffinity: 30,
            newAffinity: 30,
            tier: initTier,
            description: `พบตัวละครใหม่: ${nc.name.trim()} (${generatedNpc.knowledgeProfile?.knownFields.includes('role') ? nc.role : 'ยังไม่เปิดเผยบทบาท'})`,
          });
        }
      }
    }

    const haremUpdate = applyHaremTurnUpdates({
      session: base,
      cast: nextCast,
      turnResult: result,
      nextTurn,
    });
    const haremSyncedCast = haremUpdate.cast;
    const nextHaremState = haremUpdate.harem;
    if (haremUpdate.affinityEntries.length > 0) {
      newAffinityEntries.push(...haremUpdate.affinityEntries);
    }

    const basePlusTurnMemories = result.newMemory
      ? [...base.memories, result.newMemory]
      : [...base.memories];
    const nextMemories =
      haremUpdate.memoriesAdded.length > 0
        ? [...basePlusTurnMemories, ...haremUpdate.memoriesAdded]
        : basePlusTurnMemories;

    const nextLorebook =
      result.newLore && result.newLore.title
        ? [
            ...base.lorebook,
            {
              id: `lore-${Date.now()}`,
              title: result.newLore.title,
              detail: result.newLore.detail,
              createdAt: `EP.${base.episodeNumber} · จังหวะ ${nextTurn}`,
            },
          ]
        : base.lorebook;

    const nextLocation = result.location || base.location;
    const syncedMap = syncMapWithTurnLocation({
      map: base.map,
      world: base.world,
      nextLocation,
      explicitSceneKey: result.sceneKey,
      mapNodeHint: result.mapNode,
      turn: nextTurn,
      tension: result.tension,
    });
    let nextMap = syncedMap.map;
    if (Array.isArray(result.newSubLocations) && result.newSubLocations.length > 0) {
      nextMap = {
        ...nextMap,
        nodes: nextMap.nodes.map((node) => {
          const matchesNode =
            node.id === nextMap.currentNodeId ||
            result.newSubLocations?.some((sub) => sub.nodeId === node.id);
          if (!matchesNode) return node;
          const existingSubs = [...(node.subLocations || [])];
          for (const sub of result.newSubLocations || []) {
            if (sub.nodeId && sub.nodeId !== node.id) continue;
            if (!sub.name || existingSubs.some((s) => s.name === sub.name)) continue;
            existingSubs.push({
              id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              name: sub.name,
              iconKey: sub.iconKey || 'market',
              districtType: sub.districtType || 'market',
              description: sub.description || `ย่านใหม่ที่ค้นพบใน ${node.name}`,
              priceMultiplier: sub.priceMultiplier || 1.0,
              requiredStanding: sub.requiredStanding,
              npcNames: sub.npcNames || [],
              sceneKey: node.sceneKey,
            });
          }
          return { ...node, subLocations: existingSubs };
        }),
      };
    }

    const nextSceneKey: SceneVisualKey = syncedMap.syncedSceneKey;
    const nextSceneCgUrl =
      syncedMap.activeNode.cgUrl ||
      (syncedMap.activeNode.id === base.map.currentNodeId ? base.sceneCgUrl : undefined);

    const taggedPlayerMessage: StoryMessage = {
      ...userMessage,
      snapshotId: snapshot.id,
    };

    const narratorMessage: StoryMessage = {
      id: `narrator-${Date.now()}`,
      sender: 'narrator',
      turn: nextTurn,
      text: result.narration,
      emotion: result.emotion,
      engineLabel: result.engineLabel,
      snapshotId: snapshot.id,
      affinityDelta: base.cast.length > 0 ? affinityDelta : 0,
      sfxCallout: result.sfxCallout,
      dungeonMindCheck: result.dungeonMindCheck || undefined,
    };

    const nextProtagonistEmotion: EmotionKey =
      (result.protagonistEmotion && EMOTION_PROFILES[result.protagonistEmotion]
        ? result.protagonistEmotion
        : undefined) ||
      (result.emotion && result.emotion !== 'neutral' ? result.emotion : undefined) ||
      base.protagonistEmotion ||
      'neutral';

    const personalityRes = applyDynamicPersonalityShifts(
      base.world.protagonist.personalityProfile,
      result.protagonistTraitShifts,
      nextTurn,
      userMessage.text,
    );

    const nextProtagonist = {
      ...base.world.protagonist,
      role: result.protagonistUpdate?.role?.trim() || base.world.protagonist.role,
      persona:
        result.protagonistUpdate?.persona?.trim() ||
        (personalityRes.profile.traits.length > 0
          ? personalityRes.profile.summary
          : base.world.protagonist.persona),
      personalityProfile: personalityRes.profile,
      currentEmotion: nextProtagonistEmotion,
    };

    const raceRes = mergeDiscoveredRaces(
      base.races,
      [...(result.discoveredRaces || []), ...newlyEncounteredRaces],
      nextTurn,
    );

    const nextWorldMeters = spawnOrUpdateDynamicTrackers(
      base.worldMeters || [],
      result.trackerDeltas || result.worldMeterDeltas,
      result.newTrackers,
      nextTurn,
    );

    const nowIso = new Date().toISOString();
    const draftSession: SessionState = {
      ...base,
      world: {
        ...base.world,
        protagonist: nextProtagonist,
      },
      turn: nextTurn,
      turnsInEpisode: base.turnsInEpisode + 1,
      lastPlayedAt: nowIso,
      totalTurnsPlayed: (base.totalTurnsPlayed || base.turn) + 1,
      currentChapterTitle: `บทที่ ${base.episodeNumber}: ${nextLocation.split('—')[0].trim()}`,
      location: nextLocation,
      objective: result.objective || base.objective,
      mood: result.mood || base.mood,
      tension: Math.max(0, Math.min(100, Math.round(toFiniteNumber(result.tension, base.tension)))),
      protagonistEmotion: nextProtagonistEmotion,
      sceneKey: nextSceneKey,
      sceneCgUrl: nextSceneCgUrl,
      items: nextItems,
      cast: haremSyncedCast,
      harem: nextHaremState,
      races: raceRes.races,
      memories: nextMemories,
      worldMeters: nextWorldMeters,
      lorebook: nextLorebook,
      rpg: nextRpg,
      map: nextMap,
      messages: [...base.messages, taggedPlayerMessage, narratorMessage],
      turnSnapshots: pruneSnapshotsForStorage([...base.turnSnapshots, snapshot]),
      affinityHistory: [...(base.affinityHistory || []), ...newAffinityEntries],
      suggestedActions:
        Array.isArray(result.suggestedActions) && result.suggestedActions.length > 0
          ? normalizeSuggestedActions(result.suggestedActions, nextRpg.skills)
          : Array.isArray(base.suggestedActions)
            ? base.suggestedActions
            : [],
    };

    const econPol = applyTurnEconomyAndPolitics(draftSession, result, nextTurn);
    nextRpg.gold = econPol.goldAfterPassive;

    const newlyUnlockedTitle = evaluateSystemTitleUnlock(nextRpg, draftSession, result);
    if (newlyUnlockedTitle) {
      nextRpg.titles = [...(nextRpg.titles || []), newlyUnlockedTitle];
      if (!nextRpg.activeTitleId) {
        nextRpg.activeTitleId = newlyUnlockedTitle.id;
      }
    }

    const crossEval = evaluateCrossPowerTitleAndRole(nextRpg, draftSession);
    if (
      crossEval.title &&
      !(nextRpg.titles || []).some((t) => t.name === crossEval.title?.name)
    ) {
      nextRpg.titles = [...(nextRpg.titles || []), crossEval.title];
    }
    const evolvedDraftWorld =
      crossEval.evolvedRole && !result.protagonistUpdate?.role?.trim()
        ? {
            ...draftSession.world,
            protagonist: {
              ...draftSession.world.protagonist,
              role: crossEval.evolvedRole,
            },
          }
        : draftSession.world;

    const preAchSession: SessionState = {
      ...draftSession,
      world: evolvedDraftWorld,
      rpg: nextRpg,
      economy: econPol.economy,
      politics: econPol.politics,
    };

    const achEval = evaluateDynamicAchievements(preAchSession, globalAchievements, result);
    let finalEconomy = econPol.economy;
    if (achEval.unlocked.length > 0) {
      if (achEval.goldBonus > 0) {
        nextRpg.gold += achEval.goldBonus;
        const { currentNode, currentRealm, currentSubLocation } =
          getCurrentRealmAndSubLocation(preAchSession);
        finalEconomy = recalculateEconomyNetWorth(
          { ...finalEconomy, wallet: nextRpg.gold },
          econPol.politics,
          currentNode,
          currentSubLocation,
          currentRealm,
        );
      }
      if (achEval.xpBonus > 0) {
        nextRpg.xp += achEval.xpBonus;
        while (nextRpg.xp >= nextRpg.xpToNext) {
          nextRpg.xp -= nextRpg.xpToNext;
          nextRpg.level += 1;
          nextRpg.unspentPoints = (nextRpg.unspentPoints || 0) + 2;
          nextRpg.xpToNext = Math.round(nextRpg.xpToNext * 1.35);
          nextRpg.maxHp += 15;
          nextRpg.hp = nextRpg.maxHp;
          nextRpg.maxMp += 10;
          nextRpg.mp = nextRpg.maxMp;
        }
      }
      for (const k of ['str', 'agi', 'int', 'cha', 'lck'] as const) {
        const bonus = achEval.statBonuses[k];
        if (bonus) nextRpg.stats[k] += bonus;
      }
    }

    const preTickSession: SessionState = {
      ...preAchSession,
      rpg: nextRpg,
      economy: finalEconomy,
      achievements: [...(base.achievements || []), ...achEval.unlocked],
    };

    // Living World 10-step WorldTick progression
    const minutesToAdvance =
      typeof result.worldTimeAdvanceMinutes === 'number' && result.worldTimeAdvanceMinutes > 0
        ? result.worldTimeAdvanceMinutes
        : userMessage.mode === 'ooc'
          ? 5
          : 25;
    const { nextSession: tickedSession } = runWorldTick(preTickSession, minutesToAdvance, {
      reason: 'player_turn',
    });

    const activeClock = tickedSession.worldClock || createInitialWorldClock(tickedSession.world);
    const worldTimeLabel = formatWorldClockThai(activeClock);
    const activeLocShort = nextLocation.split('—')[0].trim();

    // Witness-gated character memory propagation
    const presentWitnesses = tickedSession.cast
      .filter((c) => c.currentLocationNodeId === tickedSession.map.currentNodeId || c.isPrimary)
      .map((c) => c.name);
    const witnessRes = recordWitnessedEvent(tickedSession.cast, {
      summary: result.newMemory || result.narration.slice(0, 100),
      factText: result.newMemory || undefined,
      witnessNames: [tickedSession.world.protagonist.name, ...presentWitnesses],
      locationNodeId: tickedSession.map.currentNodeId,
      locationLabel: activeLocShort,
      worldTime: worldTimeLabel,
      turn: nextTurn,
      importance: 6,
      emotionalImpact: affinityDelta >= 3 ? 4 : affinityDelta <= -3 ? -4 : 1,
    });

    // Consequence flags & world event triggers from turn result
    let nextFlags = tickedSession.consequenceFlags || [];
    let nextBranches = tickedSession.storyBranches || [];
    if (Array.isArray(result.consequenceUpdates) && result.consequenceUpdates.length > 0) {
      for (const cu of result.consequenceUpdates) {
        nextFlags = setConsequenceFlag(nextFlags, {
          key: cu.key,
          label: cu.label,
          value: cu.value,
          originTurn: nextTurn,
          originEvent: result.newMemory || cu.label,
          category: cu.category || 'story',
        });
      }
      nextBranches = recordStoryBranch(nextBranches, {
        turn: nextTurn,
        choiceSummary: result.consequenceUpdates.map((c) => c.label).join(' · '),
        consequences: result.consequenceUpdates.map((c) => `${c.label}: ${String(c.value)}`),
        category: 'player_choice',
      });
    } else if (userMessage.mode === 'ic' && (Math.abs(affinityDelta) >= 4 || result.mapNode || result.newLore)) {
      nextBranches = recordStoryBranch(nextBranches, {
        turn: nextTurn,
        choiceSummary: userMessage.text.replace(/\*/g, '').slice(0, 80),
        consequences: [result.newMemory || `ส่งผลต่อบรรยากาศ ณ ${activeLocShort}`],
        category: 'player_choice',
      });
    }

    let nextLedger = tickedSession.worldEventLedger || [];
    if (result.worldEventTriggered?.title) {
      nextLedger = recordWorldEvent(nextLedger, {
        id: `wevt-turn-${nextTurn}-${Date.now()}`,
        title: result.worldEventTriggered.title,
        summary: result.worldEventTriggered.summary,
        category: result.worldEventTriggered.category,
        severity: result.worldEventTriggered.severity || 'moderate',
        turn: nextTurn,
        worldTime: worldTimeLabel,
        location: activeLocShort,
        involvedFactions: [],
        involvedCharacters: presentWitnesses,
        consequences: result.worldEventTriggered.consequences || [],
        isRumor: false,
      });
    }

    return {
      ...tickedSession,
      cast: witnessRes.nextCast,
      consequenceFlags: nextFlags,
      storyBranches: nextBranches,
      worldEventLedger: nextLedger,
    };
  };

  const executeTurn = async (
    baseSession: SessionState,
    text: string,
    mode: InputMode,
    rerollPrevious = '',
  ): Promise<boolean> => {
    const cleanText = text.trim();
    if (!cleanText) return false;

    const nextTurn = baseSession.turn + 1;
    const playerMsg: StoryMessage = {
      id: `player-${Date.now()}`,
      sender: 'player',
      mode,
      turn: nextTurn,
      text: cleanText,
      emotion: detectEmotionFromText(cleanText).key,
    };

    activeAbortRef.current?.abort(new DOMException('Superseded', 'AbortError'));
    const controller = new AbortController();
    activeAbortRef.current = controller;

    const freeMode = resolveNormalizedFreeMode(settings);
    const activeModelSpec = getFreeModelSpec(settings.geminiModel);
    const activeProviderLabel = FREE_PROVIDER_SPECS[activeModelSpec.provider].shortName;

    setStreamingText('');
    setStreamStatusLabel(`กำลังเชื่อมต่อ ${activeProviderLabel} Free Tier...`);
    setIsGenerating(true);

    try {
      const turnExec = await aiRequestManager.execute({
        mode: freeMode,
        signal: controller.signal,
        remoteCall: () =>
          requestAiTurnStream(baseSession, cleanText, mode, settings, rerollPrevious, {
            signal: controller.signal,
            onStatus: ({ stage, label }) => {
              const targetName = label || activeProviderLabel;
              if (stage === 'fallback') {
                setStreamStatusLabel(`สลับไปใช้โมเดลสำรองฟรี (${targetName})...`);
              } else if (stage === 'streaming') {
                setStreamStatusLabel(`กำลังเขียนเนื้อเรื่อง (${targetName})...`);
              } else {
                setStreamStatusLabel(`กำลังเชื่อมต่อ ${targetName} Free Tier...`);
              }
            },
            onChunk: (accumulated) => {
              setStreamingText(accumulated);
            },
          }),
      });
      const result = turnExec.data;

      if (controller.signal.aborted) return false;

      const updated = applyTurnResult(baseSession, playerMsg, result, nextTurn);
      const committedNarrator = updated.messages[updated.messages.length - 1];
      if (committedNarrator) {
        setLastStreamedMsgId(committedNarrator.id);
      }
      setSession(updated);

      // Auto-consolidate long-term memory anchor every 4 turns seamlessly in the background
      if (nextTurn >= 4 && nextTurn % 4 === 0 && mode === 'ic') {
        const targetSessionId = updated.sessionId;
        const turnRangeLabel = `จังหวะ ${Math.max(1, nextTurn - 3)}-${nextTurn}`;
        const alreadyConsolidated = (updated.memoryAnchors || []).some(
          (a) => a.turnRange === turnRangeLabel,
        );
        if (!alreadyConsolidated) {
          const commitAutoAnchor = (summaryText: string) => {
            const autoAnchor: MemoryAnchor = {
              id: `anchor-auto-${Date.now()}`,
              summary: summaryText,
              pinned: true,
              arcEpisode: `ARC ${updated.arcNumber} · EP.${updated.episodeNumber}`,
              turnRange: turnRangeLabel,
            };
            setSession((curr) =>
              curr.sessionId !== targetSessionId
                ? curr
                : { ...curr, memoryAnchors: [autoAnchor, ...(curr.memoryAnchors || [])].slice(0, 24) },
            );
          };

          aiRequestManager
            .execute({
              mode: freeMode,
              remoteCall: () => requestAiMemorySummary(updated, settings),
            })
            .then((res) => {
              if (res.data && res.data.trim()) commitAutoAnchor(res.data.trim());
            })
            .catch(() => {});
        }
      }

      const leveledUp = updated.rpg.level > baseSession.rpg.level;
      const prevTitleCount = (baseSession.rpg.titles || []).length;
      const nextTitles = updated.rpg.titles || [];
      const unlockedTitle =
        nextTitles.length > prevTitleCount ? nextTitles[nextTitles.length - 1] : null;
      const prevAchCount = (baseSession.achievements || []).length;
      const nextAchs = updated.achievements || [];
      const newlyUnlockedAchs = nextAchs.slice(prevAchCount);
      const firstNewAch = newlyUnlockedAchs[0] || null;
      const newTrackersCount =
        (updated.worldMeters || []).length - (baseSession.worldMeters || []).length;

      const roleChanged =
        updated.world.protagonist.role !== baseSession.world.protagonist.role;
      const personaChanged =
        updated.world.protagonist.persona !== baseSession.world.protagonist.persona;

      if (roleChanged || personaChanged) {
        setHeroEvolvedNotice({
          role: roleChanged ? updated.world.protagonist.role : undefined,
          persona: personaChanged ? updated.world.protagonist.persona : undefined,
        });
      }

      // Floating Stat Popups + Web Audio SFX
      const popups: Array<Omit<FloatingStatPopup, 'id'>> = [];
      const rDelta = result.rpgDelta || {};
      if (leveledUp) {
        popups.push({ label: `LEVEL UP! LV.${updated.rpg.level} (+2 แต้ม)`, tone: 'level' });
      }
      if (unlockedTitle) {
        popups.push({ label: `ฉายาใหม่: ${unlockedTitle.name}`, tone: 'level' });
      }
      if (firstNewAch) {
        popups.push({ label: `🏆 ความสำเร็จ: ${firstNewAch.title}`, tone: 'level' });
      }
      if (newTrackersCount > 0) {
        popups.push({ label: `World Tracker ใหม่ +${newTrackersCount}`, tone: 'accent' });
      }
      if (result.dungeonMindCheck) {
        const dm = result.dungeonMindCheck;
        popups.push({
          label: `DM ${dm.stat.toUpperCase()} (${dm.total}/${dm.dc} · ${dm.passed ? 'ผ่าน' : 'ตึงมือ'})`,
          tone: dm.passed ? 'positive' : 'negative',
        });
      }
      if (typeof rDelta.xpDelta === 'number' && rDelta.xpDelta > 0) {
        popups.push({ label: `+${rDelta.xpDelta} XP`, tone: 'accent' });
      }
      const prevPrimary = baseSession.cast.find((c) => c.isPrimary);
      const nextPrimary = updated.cast.find((c) => c.isPrimary);

      if (typeof rDelta.hpDelta === 'number' && rDelta.hpDelta !== 0) {
        popups.push({
          label: `${rDelta.hpDelta > 0 ? '+' : ''}${rDelta.hpDelta} HP`,
          tone: rDelta.hpDelta > 0 ? 'positive' : 'negative',
        });
      }
      if (typeof rDelta.mpDelta === 'number' && rDelta.mpDelta !== 0) {
        popups.push({
          label: `${rDelta.mpDelta > 0 ? '+' : ''}${rDelta.mpDelta} MP`,
          tone: rDelta.mpDelta > 0 ? 'accent' : 'negative',
        });
      }
      if (result.regenerationSource && ((rDelta.hpDelta || 0) > 0 || (rDelta.mpDelta || 0) > 0)) {
        popups.push({ label: `ฟื้นฟู: ${result.regenerationSource}`, tone: 'positive' });
      }
      if (typeof rDelta.goldDelta === 'number' && rDelta.goldDelta !== 0) {
        popups.push({
          label: `${rDelta.goldDelta > 0 ? '+' : ''}${rDelta.goldDelta} G`,
          tone: rDelta.goldDelta > 0 ? 'positive' : 'negative',
        });
      }

      if (Array.isArray(result.statMasteryGains) && result.statMasteryGains.length > 0) {
        for (const sg of result.statMasteryGains.slice(0, 2)) {
          popups.push({
            label: `+${sg.amount}% ${sg.stat.toUpperCase()}`,
            tone: 'accent',
          });
        }
      }
      for (const k of ['str', 'agi', 'int', 'cha', 'lck'] as const) {
        const diff = updated.rpg.stats[k] - baseSession.rpg.stats[k];
        if (diff > 0) {
          popups.push({
            label: `STAT UP! +${diff} ${k.toUpperCase()}`,
            tone: 'level',
          });
        }
      }

      const prevRaceCount = (baseSession.races || []).length;
      const nextRaces = updated.races || [];
      if (nextRaces.length > prevRaceCount) {
        const addedRace = nextRaces[nextRaces.length - 1];
        popups.push({ label: `เผ่าพันธุ์ใหม่: ${addedRace.name}`, tone: 'level' });
      }

      const prevTraitCount = baseSession.world.protagonist.personalityProfile?.traits?.length || 0;
      const nextTraits = updated.world.protagonist.personalityProfile?.traits || [];
      if (nextTraits.length > prevTraitCount && nextTraits[0]) {
        popups.push({ label: `นิสัยใหม่: ${nextTraits[0].label}`, tone: 'accent' });
      }

      for (const nextChar of updated.cast) {
        const prevChar = baseSession.cast.find((c) => c.id === nextChar.id);
        const prevPct = prevChar?.knowledgeProfile?.knowledgePercent ?? 22;
        const nextPct = nextChar.knowledgeProfile?.knowledgePercent ?? 22;
        if (prevChar && nextPct > prevPct) {
          popups.push({ label: `รู้จัก ${nextChar.name} ${nextPct}%`, tone: 'positive' });
        }
      }

      const actualAffinityDelta =
        prevPrimary && nextPrimary
          ? (nextPrimary.affinity ?? 35) - (prevPrimary.affinity ?? 35)
          : 0;
      if (actualAffinityDelta !== 0) {
        popups.push({
          label: `${actualAffinityDelta > 0 ? '+' : ''}${actualAffinityDelta}% ความสัมพันธ์`,
          tone: actualAffinityDelta > 0 ? 'positive' : 'negative',
        });
      }
      pushFloatingPopups(popups);

      const maxSlotsAfter = updated.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS;
      const overflowedItems = (result.newItems || []).filter(
        (item) => item && !updated.items.includes(item),
      );
      if (overflowedItems.length > 0 && updated.items.length >= maxSlotsAfter) {
        showToast(
          `กระเป๋าเต็ม (${updated.items.length}/${maxSlotsAfter} ช่อง) ไม่สามารถเก็บ "${overflowedItems[0]}" — ทิ้งของหรือซื้อกระเป๋าใหม่ได้ที่หมวดเศรษฐกิจ`,
          'error',
        );
      } else if (nextRaces.length > prevRaceCount) {
        showToast(
          `บันทึกเผ่าพันธุ์ใหม่ในสารานุกรม: ${nextRaces[nextRaces.length - 1].name}`,
          'success',
        );
      }

      const crossedMilestone =
        prevPrimary && nextPrimary
          ? [90, 75, 50].find(
              (m) => (prevPrimary.affinity ?? 35) < m && (nextPrimary.affinity ?? 35) >= m,
            )
          : undefined;
      const tierLeveledUp =
        prevPrimary &&
        nextPrimary &&
        (nextPrimary.affinity ?? 35) > (prevPrimary.affinity ?? 35) &&
        nextPrimary.relationshipTier !== prevPrimary.relationshipTier;

      if (leveledUp || firstNewAch || unlockedTitle) {
        soundEngine.playLevelUp(settings.sfxEnabled);
      } else if (crossedMilestone !== undefined || tierLeveledUp) {
        soundEngine.playMilestone(settings.sfxEnabled);
      } else if (actualAffinityDelta !== 0) {
        soundEngine.playAffinityChange(settings.sfxEnabled, actualAffinityDelta);
      }

      if (newlyUnlockedAchs.length > 0) {
        setGlobalAchievements((prev) => {
          const existing = new Set(prev.map((a) => `${a.worldId}:${a.title.toLowerCase()}`));
          const additions = newlyUnlockedAchs.filter(
            (a) => !existing.has(`${a.worldId}:${a.title.toLowerCase()}`),
          );
          return additions.length > 0 ? [...additions, ...prev] : prev;
        });
        setPendingAchievementModal(firstNewAch);
        setCredits((prev) => ({
          mana: prev.mana + 15 * newlyUnlockedAchs.length,
          arcane: prev.arcane + 1,
          totalTurnsPlayed: prev.totalTurnsPlayed + 1,
        }));
        showToast(`ปลดล็อกความสำเร็จ: ${firstNewAch!.title}`, 'success');
      } else {
        setCredits((prev) => ({
          ...prev,
          mana: prev.mana + 5,
          totalTurnsPlayed: prev.totalTurnsPlayed + 1,
        }));
      }

      if (!firstNewAch && unlockedTitle) {
        showToast(`THE SYSTEM มอบฉายาใหม่: "${unlockedTitle.name}"`, 'success');
      } else if (!firstNewAch && nextPrimary && (crossedMilestone !== undefined || tierLeveledUp)) {
        const key = Date.now();
        setMilestoneEvent({
          milestone: crossedMilestone ?? null,
          tier: nextPrimary.relationshipTier,
          key,
        });
        window.setTimeout(() => {
          setMilestoneEvent((curr) => (curr?.key === key ? null : curr));
        }, 3200);
        showToast(
          crossedMilestone !== undefined
            ? `ความสัมพันธ์กับ ${nextPrimary.name} ถึง ${crossedMilestone}% (${nextPrimary.relationshipTier})`
            : `ความสัมพันธ์กับ ${nextPrimary.name} เลื่อนขั้นเป็น "${nextPrimary.relationshipTier}" (${nextPrimary.affinity}%)`,
          'success',
        );
      } else if (!firstNewAch && (roleChanged || personaChanged)) {
        showToast(`ตัวตนของ ${updated.world.protagonist.name} พัฒนาขึ้นตามการกระทำแล้ว`, 'success');
      } else if (!firstNewAch && updated.turnsInEpisode === 5) {
        showToast(
          `ถึงจังหวะสรุป Episode ${updated.episodeNumber} แล้ว (สามารถเล่นต่อแบบ Open-End ได้ไม่จำกัด)`,
          'info',
        );
      }

      clearAiError();
      if (settings.ttsAutoPlay) {
        const latestNarrator = updated.messages[updated.messages.length - 1];
        if (latestNarrator) handleSpeakThai(latestNarrator, true);
      }
      return true;
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return false;
      }
      reportAiError(err, 'เกิดข้อผิดพลาดระหว่างสร้างเรื่องราว', async () => {
        const ok = await executeTurn(baseSession, cleanText, mode, rerollPrevious);
        if (ok) setInputText('');
      });
      return false;
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setIsGenerating(false);
        setStreamingText('');
        setStreamStatusLabel('');
      }
    }
  };

  const handleRollDiceCheck = () => {
    if (isRollingDice || isGenerating) return;
    setIsRollingDice(true);
    soundEngine.playDiceRoll(settings.sfxEnabled);

    window.setTimeout(() => {
      const statVal = session.rpg.stats[diceStat] || 10;
      const modifier = Math.floor((statVal - 10) / 2);
      const d20 = Math.floor(Math.random() * 20) + 1;
      const total = d20 + modifier;
      const isCritSuccess = d20 === 20;
      const isCritFail = d20 === 1;
      const modStr = modifier >= 0 ? `+${modifier}` : `${modifier}`;
      const outcomeTag = isCritSuccess
        ? 'CRITICAL SUCCESS'
        : isCritFail
          ? 'CRITICAL FAIL'
          : total >= 14
            ? 'สำเร็จ'
            : 'ตึงมือ';
      const label = `ทอยเต๋า ${diceStat.toUpperCase()} (${d20}${modStr} = ${total} · ${outcomeTag})`;

      if (isCritSuccess) soundEngine.playCritSuccess(settings.sfxEnabled);
      else if (isCritFail) soundEngine.playCritFail(settings.sfxEnabled);

      setLastDiceCheck({
        id: `dice-${Date.now()}`,
        stat: diceStat,
        d20,
        modifier,
        total,
        isCritSuccess,
        isCritFail,
        label,
      });
      setIsRollingDice(false);
    }, 260);
  };

  const handleStorytellerGenesis = async (promptText: string): Promise<boolean> => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt) return false;

    activeAbortRef.current?.abort(new DOMException('Superseded', 'AbortError'));
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setStreamStatusLabel('กำลังเนรมิตโลก ตัวละคร และฉากเปิด Storyteller Fantasy...');
    setIsGeneratingOpening(true);

    const effectiveAdult =
      settings.contentFilter === 'sfw'
        ? { ...DEFAULT_ADULT_PROFILE, enabled: false }
        : normalizeAdultProfile(storytellerDraft.adultProfile, storytellerDraft.adultProfile.enabled);

    const genesisInput: StorytellerGenesisInput = {
      ...storytellerDraft,
      promptText: cleanPrompt,
      adultProfile: effectiveAdult,
    };

    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const exec = await aiRequestManager.execute({
        mode: freeMode,
        signal: controller.signal,
        remoteCall: () => requestAiStorytellerGenesis(genesisInput, settings, controller.signal),
      });
      if (controller.signal.aborted) return false;

      const { world: rawWorld, opening } = exec.data;
      const requestedHaremEnabled = Boolean(
        genesisInput.haremEnabled || rawWorld.haremConfig?.enabled,
      );
      const effectiveHaremConfig = normalizeHaremConfig(
        {
          ...rawWorld.haremConfig,
          enabled: requestedHaremEnabled,
          tone:
            settings.contentFilter === 'sfw' &&
            (genesisInput.haremTone || rawWorld.haremConfig?.tone) === 'adult'
              ? 'romantic'
              : genesisInput.haremTone || rawWorld.haremConfig?.tone || 'romantic',
          progressionMode:
            genesisInput.companionMode === 'companion' ? 'organic_duo' : 'organic_solo',
        },
        requestedHaremEnabled,
      );
      const synthesizedWorld = normalizeWorldConfig({
        ...rawWorld,
        isStorytellerBlank: false,
        unboundCreativity: true,
        isMature: effectiveAdult.enabled || Boolean(rawWorld.isMature),
        adultProfile: effectiveAdult.enabled
          ? effectiveAdult
          : normalizeAdultProfile(rawWorld.adultProfile, Boolean(rawWorld.isMature)),
        haremConfig: effectiveHaremConfig,
      });

      const baseNewSession = createInitialSession(synthesizedWorld);
      const nextLoc = opening.location || synthesizedWorld.location || baseNewSession.location;
      const nextMood = opening.mood || baseNewSession.mood;
      const nextObj = opening.objective || synthesizedWorld.initialObjective || baseNewSession.objective;
      const nextSceneKey = resolveSceneBackdrop(
        synthesizedWorld.coverKey,
        synthesizedWorld,
        nextLoc,
      ).key;

      const playerGenesisMsg: StoryMessage = {
        id: `player-genesis-${Date.now()}`,
        sender: 'player',
        mode: 'ooc',
        turn: 1,
        text: cleanPrompt,
        emotion: 'mystery',
      };
      const openingMsg: StoryMessage = {
        id: `narrator-genesis-${Date.now() + 1}`,
        sender: 'narrator',
        turn: 1,
        text: opening.openingNarration || synthesizedWorld.openingNarration,
        emotion: opening.emotion || detectEmotionFromText(opening.openingNarration, nextMood).key,
        scenarioTag: opening.scenarioTag || 'Storyteller Genesis',
        engineLabel: opening.engineLabel || 'STORYTELLER FANTASY',
      };

      const updatedCast = baseNewSession.cast.map((c) =>
        c.isPrimary ? { ...c, mood: nextMood } : c,
      );
      const updatedNodes = baseNewSession.map.nodes.map((n, idx) =>
        idx === 0 ? { ...n, name: nextLoc, sceneKey: nextSceneKey } : n,
      );
      const updatedQuests = baseNewSession.rpg.quests.map((q, idx) =>
        idx === 0 ? { ...q, title: nextObj } : q,
      );

      const nextMature =
        settings.contentFilter === 'sfw'
          ? false
          : Boolean(synthesizedWorld.isMature || effectiveAdult.enabled);

      const finalSession: SessionState = {
        ...baseNewSession,
        lastPlayedAt: new Date().toISOString(),
        location: nextLoc,
        mood: nextMood,
        objective: nextObj,
        sceneKey: nextSceneKey,
        matureMode: nextMature,
        adultProfile: effectiveAdult,
        storytellerPendingSetup: false,
        cast: updatedCast,
        map: { ...baseNewSession.map, nodes: updatedNodes },
        rpg: { ...baseNewSession.rpg, quests: updatedQuests },
        memories: [
          `คำขอตั้งต้น Storyteller: ${cleanPrompt.slice(0, 140)}`,
          `เปิดฉากใน "${synthesizedWorld.title}" ณ ${nextLoc}`,
        ],
        messages: [playerGenesisMsg, openingMsg],
        suggestedActions: normalizeSuggestedActions(
          opening.suggestedActions,
          baseNewSession.rpg.skills,
        ),
      };

      setSession(finalSession);
      clearAiError();
      if (settings.ttsAutoPlay) {
        handleSpeakThai(openingMsg, true);
      }
      showToast(`เนรมิตโลก "${synthesizedWorld.title}" และเปิดฉากเรียบร้อยแล้ว`, 'success');
      return true;
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return false;
      }
      reportAiError(err, 'ไม่สามารถสร้างโลกจาก Storyteller Fantasy ได้', async () => {
        await handleStorytellerGenesis(cleanPrompt);
      });
      return false;
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setIsGeneratingOpening(false);
        setStreamStatusLabel('');
      }
    }
  };

  const handleSendAction = async (customAction?: string) => {
    const baseText = (customAction ?? inputText).trim();
    if (!baseText && !lastDiceCheck) return;
    if (isGenerating || isGeneratingOpening || isGeneratingRecap) return;

    const text = lastDiceCheck
      ? `[${lastDiceCheck.label}] ${baseText || `*ดำเนินการทดสอบค่า ${lastDiceCheck.stat.toUpperCase()}*`}`
      : baseText;

    if (!customAction) setInputText('');
    const usedDice = lastDiceCheck;
    setLastDiceCheck(null);

    if (session.storytellerPendingSetup) {
      const ok = await handleStorytellerGenesis(text);
      if (!ok && !customAction) {
        setInputText(baseText);
        if (usedDice) setLastDiceCheck(usedDice);
      }
      return;
    }

    const ok = await executeTurn(session, text, inputMode);
    if (!ok && !customAction) {
      setInputText(baseText);
      if (usedDice) setLastDiceCheck(usedDice);
    }
  };

  const handleRewindToSnapshot = (snapshotId: string) => {
    if (isGenerating || isGeneratingOpening || isGeneratingRecap) return;
    const snap = session.turnSnapshots.find((s) => s.id === snapshotId);
    if (!snap) {
      showToast('ไม่พบจุดบันทึกของจังหวะนี้', 'error');
      return;
    }
    stopSpeech();
    setEditingFeedMsgId(null);
    const restored = restoreSessionFromSnapshot(session, snap);
    setSession(restored);
    showToast(`ย้อนเรื่องราวกลับไปยังจังหวะที่ ${snap.turn} แล้ว`, 'info');
  };

  const handleRerollMessage = async (narratorMsg: StoryMessage) => {
    if (isGenerating || isGeneratingOpening || isGeneratingRecap) return;
    if (!narratorMsg.snapshotId) {
      showToast('ไม่สามารถสุ่มคำตอบใหม่สำหรับบทนำนี้ได้', 'error');
      return;
    }
    const snap = session.turnSnapshots.find((s) => s.id === narratorMsg.snapshotId);
    const msgIdx = session.messages.findIndex((m) => m.id === narratorMsg.id);
    const precedingPlayer = msgIdx > 0 ? session.messages[msgIdx - 1] : null;
    if (!snap || !precedingPlayer || precedingPlayer.sender !== 'player') {
      showToast('ไม่พบคำสั่งก่อนหน้าสำหรับสุ่มคำตอบใหม่', 'error');
      return;
    }

    stopSpeech();
    const baseSession = restoreSessionFromSnapshot(session, snap);
    showToast('กำลังสุ่มผลลัพธ์ฉากนี้ใหม่...', 'info');
    await executeTurn(
      baseSession,
      precedingPlayer.text,
      precedingPlayer.mode || 'ic',
      narratorMsg.text,
    );
  };

  const handleEditPlayerTurn = async (playerMsg: StoryMessage, updatedText: string) => {
    if (isGenerating || isGeneratingOpening || isGeneratingRecap) return;
    const clean = updatedText.trim();
    if (!clean || !playerMsg.snapshotId) return;

    const snap = session.turnSnapshots.find((s) => s.id === playerMsg.snapshotId);
    if (!snap) {
      showToast('ไม่พบจุดบันทึกของจังหวะที่ต้องการแก้ไข', 'error');
      return;
    }

    stopSpeech();
    setEditingFeedMsgId(null);
    const baseSession = restoreSessionFromSnapshot(session, snap);
    await executeTurn(baseSession, clean, playerMsg.mode || 'ic');
  };

  const handleTriggerEpisodeRecap = async () => {
    if (isGenerating || isGeneratingOpening || isGeneratingRecap) return;
    activeAbortRef.current?.abort(new DOMException('Superseded', 'AbortError'));
    const controller = new AbortController();
    activeAbortRef.current = controller;
    setStreamStatusLabel('กำลังสรุปจบตอน...');
    setIsGeneratingRecap(true);
    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const res = await aiRequestManager.execute({
        mode: freeMode,
        signal: controller.signal,
        remoteCall: () => requestAiEpisodeRecap(session, settings, controller.signal),
      });
      if (controller.signal.aborted) return;
      clearAiError();
      setActiveRecap(res.data);
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) return;
      reportAiError(err, 'ไม่สามารถสร้างสรุปตอนได้', () => {
        handleTriggerEpisodeRecap();
      });
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setIsGeneratingRecap(false);
        setStreamStatusLabel('');
      }
    }
  };

  const handleAdvanceEpisode = () => {
    if (!activeRecap) return;
    const completed = activeRecap;
    const nextEpisode = session.episodeNumber + 1;
    const nextArc =
      session.episodeNumber % 3 === 0 ? session.arcNumber + 1 : session.arcNumber;
    const nextTurn = session.turn + 1;

    const transitionMsg: StoryMessage = {
      id: `narrator-ep-${Date.now()}`,
      sender: 'narrator',
      turn: nextTurn,
      text: `*[ARC ${nextArc} · EPISODE ${nextEpisode} เริ่มต้นขึ้น]*\n\n*${completed.nextEpisodeHook || `เหตุการณ์หลังจบ "${completed.title}" กำลังเปิดฉากสู่บทใหม่ ณ ${session.location}`}*`,
      emotion: 'mystery',
      scenarioTag: `เปิด Episode ${nextEpisode}`,
      engineLabel: 'NEW EPISODE',
    };

    setSession((prev) => ({
      ...prev,
      turn: nextTurn,
      arcNumber: nextArc,
      episodeNumber: nextEpisode,
      turnsInEpisode: 1,
      episodeArchive: [completed, ...prev.episodeArchive],
      memories: [...prev.memories, `จบ EP.${completed.episodeNumber}: ${completed.title}`],
      messages: [...prev.messages, transitionMsg],
    }));

    setActiveRecap(null);
    setCredits((prev) => ({
      ...prev,
      mana: prev.mana + 10,
      arcane: prev.arcane + 1,
    }));
    showToast(`เข้าสู่ ARC ${nextArc} · Episode ${nextEpisode} แล้ว (+10 Mana · +1 Arcane)`, 'success');
  };

  const handleRefreshSuggestions = async () => {
    if (isRefreshingSug || isGenerating || isGeneratingOpening) return;
    setIsRefreshingSug(true);
    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const res = await aiRequestManager.execute({
        mode: freeMode,
        remoteCall: () => requestAiSuggestions(session, settings),
      });
      if (Array.isArray(res.data) && res.data.length > 0) {
        setSession((prev) => ({
          ...prev,
          suggestedActions: normalizeSuggestedActions(res.data, prev.rpg.skills),
        }));
      }
      clearAiError();
    } catch (err) {
      reportAiError(err, 'ไม่สามารถสุ่มทางเลือกใหม่ได้', () => {
        handleRefreshSuggestions();
      });
    } finally {
      setIsRefreshingSug(false);
    }
  };

  const handleResetWorld = () => {
    if (isGenerating || isGeneratingOpening || isGeneratingRecap) return;
    const executeReset = () => {
      const prevSnippet = session.messages[0]?.text || '';
      showToast(`กำลังสุ่มฉากเปิดเรื่องใหม่ใน "${session.world.title}"...`, 'info');
      startWorldWithDynamicOpening(session.world, { prevSnippet });
    };
    if (session.messages.some((m) => m.sender === 'player')) {
      setConfirmModal({
        title: 'เริ่มเรื่องใหม่และสุ่มฉากเปิด?',
        description: `การดำเนินการนี้จะรีเซ็ตความคืบหน้าปัจจุบันใน "${session.world.title}" (คุณสามารถบันทึก Slot หรือ Export JSON ไว้ก่อนได้)`,
        confirmLabel: 'เริ่มรอบใหม่',
        tone: 'warning',
        onConfirm: () => {
          setConfirmModal(null);
          executeReset();
        },
      });
      return;
    }
    executeReset();
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      newSaveLabel.trim() ||
      `${session.world.title} · ARC ${session.arcNumber} EP.${session.episodeNumber}`;
    const slot: SaveSlot = {
      id: `save-${Date.now()}`,
      label,
      savedAt: new Date().toLocaleString('th-TH'),
      session,
    };
    setSaves((prev) => [slot, ...prev]);
    setNewSaveLabel('');
    showToast(`บันทึก "${label}" เรียบร้อยแล้ว`, 'success');
  };

  const handleExportSession = () => {
    const sanitized = stripSensitiveFields(session);
    const blob = new Blob([JSON.stringify(sanitized, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `novus-luminum-${session.world.id}-ep${session.episodeNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ดาวน์โหลดไฟล์เซฟ JSON (คัดกรองคีย์ลับแล้ว) เรียบร้อย', 'success');
  };

  const handleImportSession = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as SessionState;
        if (!parsed.world || !Array.isArray(parsed.messages)) {
          throw new Error('ไฟล์เซฟไม่ถูกต้อง');
        }
        setSession(normalizeSession(parsed));
        setActiveTab('play');
        setStoryTab('stage');
        showToast(`นำเข้าเซฟ "${parsed.world.title}" สำเร็จ`, 'success');
      } catch {
        showToast('ไม่สามารถอ่านไฟล์เซฟได้ กรุณาตรวจสอบรูปแบบ JSON', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddLore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoreTitle.trim() || !newLoreDetail.trim()) return;
    setSession((prev) => ({
      ...prev,
      lorebook: [
        ...prev.lorebook,
        {
          id: `lore-${Date.now()}`,
          title: newLoreTitle.trim(),
          detail: newLoreDetail.trim(),
          createdAt: `EP.${prev.episodeNumber} · จังหวะ ${prev.turn}`,
        },
      ],
    }));
    setNewLoreTitle('');
    setNewLoreDetail('');
    showToast('เพิ่มบันทึก Lorebook แล้ว', 'success');
  };

  const syncUnlockedAchievements = (nextSession: SessionState, sourceAchs: AchievementEntry[]) => {
    if (sourceAchs.length === 0) return nextSession;
    setGlobalAchievements((prev) => {
      const existing = new Set(prev.map((a) => `${a.worldId}:${a.title.toLowerCase()}`));
      const additions = sourceAchs.filter(
        (a) => !existing.has(`${a.worldId}:${a.title.toLowerCase()}`),
      );
      return additions.length > 0 ? [...additions, ...prev] : prev;
    });
    setPendingAchievementModal(sourceAchs[0]);
    soundEngine.playLevelUp(settings.sfxEnabled);
    return nextSession;
  };

  const applyMilestoneAchievements = (draft: SessionState): SessionState => {
    const res = evaluateDynamicAchievements(draft, globalAchievements);
    if (res.unlocked.length === 0) return draft;
    const nextStats = { ...draft.rpg.stats };
    for (const k of ['str', 'agi', 'int', 'cha', 'lck'] as const) {
      if (res.statBonuses[k]) nextStats[k] += res.statBonuses[k]!;
    }
    const nextGold = draft.rpg.gold + res.goldBonus;
    let nextXp = draft.rpg.xp + res.xpBonus;
    let nextLv = draft.rpg.level;
    let nextUnspent = draft.rpg.unspentPoints || 0;
    let nextXpToNext = draft.rpg.xpToNext;
    let nextMaxHp = draft.rpg.maxHp;
    let nextMaxMp = draft.rpg.maxMp;
    while (nextXp >= nextXpToNext) {
      nextXp -= nextXpToNext;
      nextLv += 1;
      nextUnspent += 2;
      nextXpToNext = Math.round(nextXpToNext * 1.35);
      nextMaxHp += 15;
      nextMaxMp += 10;
    }
    const nextEcon = draft.economy
      ? { ...draft.economy, wallet: nextGold }
      : draft.economy;
    const updated: SessionState = {
      ...draft,
      rpg: {
        ...draft.rpg,
        level: nextLv,
        unspentPoints: nextUnspent,
        xp: nextXp,
        xpToNext: nextXpToNext,
        maxHp: nextMaxHp,
        hp: nextLv > draft.rpg.level ? nextMaxHp : draft.rpg.hp,
        maxMp: nextMaxMp,
        mp: nextLv > draft.rpg.level ? nextMaxMp : draft.rpg.mp,
        gold: nextGold,
        stats: nextStats,
      },
      economy: nextEcon,
      achievements: [...(draft.achievements || []), ...res.unlocked],
    };
    return syncUnlockedAchievements(updated, res.unlocked);
  };

  const handleAllocateStat = (stat: keyof RpgStats, amount = 1) => {
    const avail = session.rpg.unspentPoints || 0;
    const spend = Math.max(0, Math.min(avail, amount));
    if (spend <= 0) return;
    soundEngine.playItemUse(settings.sfxEnabled);
    setSession((prev) => {
      const currAvail = prev.rpg.unspentPoints || 0;
      const actualSpend = Math.max(0, Math.min(currAvail, spend));
      if (actualSpend <= 0) return prev;
      const nextSession: SessionState = {
        ...prev,
        lastPlayedAt: new Date().toISOString(),
        rpg: {
          ...prev.rpg,
          unspentPoints: Math.max(0, currAvail - actualSpend),
          stats: {
            ...prev.rpg.stats,
            [stat]: (prev.rpg.stats[stat] || 10) + actualSpend,
          },
        },
      };
      return applyMilestoneAchievements(nextSession);
    });
    pushFloatingPopups([{ label: `+${spend} ${stat.toUpperCase()}`, tone: 'positive' }]);
    showToast(`อัปเกรดค่า ${stat.toUpperCase()} +${spend} (Uncap) แล้ว`, 'success');
  };

  const handleTrainSkill = (skillId: string) => {
    const target = session.rpg.skills.find((s) => s.id === skillId);
    if (!target) return;
    const mpCost = 8;
    const goldCost = 15;
    if (session.rpg.mp < mpCost && session.rpg.gold < goldCost) {
      showToast(`ต้องใช้ ${mpCost} MP หรือ ${goldCost} G เพื่อฝึกฝน Mastery สกิล`, 'error');
      return;
    }
    const useMp = session.rpg.mp >= mpCost;
    const trained = grantSkillMastery(target, 45, { incrementUse: true });
    soundEngine.playItemUse(settings.sfxEnabled);
    setSession((prev) => {
      const nextSkills = prev.rpg.skills.map((s) => (s.id === skillId ? trained.skill : s));
      const nextGold = useMp ? prev.rpg.gold : Math.max(0, prev.rpg.gold - goldCost);
      const nextSession: SessionState = {
        ...prev,
        lastPlayedAt: new Date().toISOString(),
        rpg: {
          ...prev.rpg,
          mp: useMp ? Math.max(0, prev.rpg.mp - mpCost) : prev.rpg.mp,
          gold: nextGold,
          skills: nextSkills,
        },
        economy: prev.economy ? { ...prev.economy, wallet: nextGold } : prev.economy,
      };
      return applyMilestoneAchievements(nextSession);
    });
    pushFloatingPopups([
      {
        label: trained.leveledUp
          ? `Mastery Lv.${trained.skill.masteryLevel}!`
          : `+45 Mastery XP`,
        tone: trained.leveledUp ? 'level' : 'accent',
      },
    ]);
    showToast(
      trained.leveledUp
        ? `ฝึกฝน "${target.name}" ขึ้น Mastery Lv.${trained.skill.masteryLevel} แล้ว!`
        : `ฝึกฝน "${target.name}" (+45 Mastery XP)`,
      'success',
    );
  };

  const handleEvolveSkill = (skillId: string) => {
    const target = session.rpg.skills.find((s) => s.id === skillId);
    if (!target) return;
    const res = evolveSkill(target, session.rpg.stats);
    if (!res.evolved) {
      showToast(`ยังไม่ครบเงื่อนไขวิวัฒนาการ: ${res.reason || 'ฝึกฝนเพิ่มเติม'}`, 'error');
      return;
    }
    soundEngine.playLevelUp(settings.sfxEnabled);
    setSession((prev) => {
      const nextSkills = prev.rpg.skills.map((s) => (s.id === skillId ? res.evolved! : s));
      const nextSession: SessionState = {
        ...prev,
        lastPlayedAt: new Date().toISOString(),
        rpg: {
          ...prev.rpg,
          skills: nextSkills,
        },
        memories: [
          ...prev.memories,
          `วิวัฒนาการสกิล "${target.name}" → "${res.evolved!.name}" (ขั้น ${res.nextStage})`,
        ],
      };
      return applyMilestoneAchievements(nextSession);
    });
    pushFloatingPopups([
      { label: `EVOLVED: ${res.nextStage}!`, tone: 'level' },
      { label: res.evolved.name, tone: 'accent' },
    ]);
    showToast(`วิวัฒนาการสกิลเป็น "${res.evolved.name}" (${res.nextStage}) สำเร็จ!`, 'success');
  };

  const handleTradeCommodity = (commodityId: string, action: 'buy' | 'sell', qty: number) => {
    const res = tradeCommodity(session, commodityId, action, qty);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playItemUse(settings.sfxEnabled);
    const stamped: SessionState = {
      ...res.session,
      lastPlayedAt: new Date().toISOString(),
    };
    setSession(applyMilestoneAchievements(stamped));
    pushFloatingPopups([
      {
        label: action === 'buy' ? `-${res.profitOrSpent} G` : `+${res.profitOrSpent} G`,
        tone: action === 'buy' ? 'negative' : 'positive',
      },
    ]);
    showToast(res.message, 'success');
  };

  const handleInvest = (enterpriseName: string, amount: number) => {
    const res = investInEnterprise(session, enterpriseName, amount);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playMilestone(settings.sfxEnabled);
    const stamped: SessionState = {
      ...res.session,
      lastPlayedAt: new Date().toISOString(),
    };
    setSession(applyMilestoneAchievements(stamped));
    showToast(res.message, 'success');
  };

  const handlePoliticalAction = (
    factionId: string,
    actionType: 'patronage' | 'negotiate' | 'intel_leak' | 'repeal_edict',
    edictId?: string,
  ) => {
    const res = performPoliticalAction(session, factionId, actionType, edictId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playMilestone(settings.sfxEnabled);
    const stamped: SessionState = {
      ...res.session,
      lastPlayedAt: new Date().toISOString(),
    };
    setSession(applyMilestoneAchievements(stamped));
    pushFloatingPopups([{ label: '+1 CHA (การทูต)', tone: 'positive' }]);
    showToast(res.message, 'success');
  };

  const handleTriggerPoliticalIncident = (
    kind: 'assassination' | 'treaty' | 'scandal',
    targetFactionId?: string,
  ) => {
    const res = propagatePoliticalIncident(session, {
      kind: kind as PoliticalIncidentKind,
      targetFactionId,
      clock: session.worldClock || createInitialWorldClock(session.world),
    });
    soundEngine.playMilestone(settings.sfxEnabled);
    setSession(
      applyMilestoneAchievements({
        ...res.nextSession,
        lastPlayedAt: new Date().toISOString(),
      }),
    );
    showToast(res.ledgerEntry.title, kind === 'treaty' ? 'success' : 'info');
  };

  const handleResumeHistory = (item: PlayHistoryItem) => {
    stopSpeech();
    setEditingFeedMsgId(null);
    const resumed = normalizeSession({
      ...item.session,
      lastPlayedAt: new Date().toISOString(),
    });
    setSession(resumed);
    setActiveTab('play');
    setStoryTab('stage');
    showToast(`กลับมาเล่น "${item.worldTitle}" (จังหวะ ${item.turn}) ต่อแล้ว`, 'success');
  };

  const handleBranchHistory = (item: PlayHistoryItem) => {
    stopSpeech();
    setEditingFeedMsgId(null);
    const nowIso = new Date().toISOString();
    const branched = normalizeSession({
      ...item.session,
      sessionId: `sess-branch-${Date.now()}`,
      createdAt: nowIso,
      lastPlayedAt: nowIso,
      currentChapterTitle: `${item.currentChapterTitle} (สายแยก)`,
    });
    setSession(branched);
    setActiveTab('play');
    setStoryTab('stage');
    showToast(`แยกไทม์ไลน์ใหม่จาก "${item.worldTitle}" สำเร็จ`, 'success');
  };

  const handleDeleteHistory = (sessionId: string) => {
    setConfirmModal({
      title: 'ลบรายการประวัติการเล่นนี้?',
      description: 'ประวัติไทม์ไลน์นี้จะถูกลบออกจากคลังประวัติการเล่นถาวร',
      confirmLabel: 'ลบประวัติ',
      tone: 'danger',
      onConfirm: () => {
        setConfirmModal(null);
        setPlayHistory((prev) => prev.filter((item) => item.sessionId !== sessionId));
        showToast('ลบรายการประวัติการเล่นแล้ว', 'info');
      },
    });
  };

  const handleDiscardItem = (index: number) => {
    const targetItem = session.items[index];
    if (!targetItem) return;
    setSession((prev) => ({
      ...prev,
      lastPlayedAt: new Date().toISOString(),
      items: prev.items.filter((_, idx) => idx !== index),
    }));
    showToast(`ทิ้ง "${targetItem}" ออกจากกระเป๋าแล้ว`, 'info');
  };

  const handleBuyBag = (bagId: string) => {
    const res = purchaseBagUpgrade(session, bagId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playMilestone(settings.sfxEnabled);
    const stamped: SessionState = {
      ...res.session,
      lastPlayedAt: new Date().toISOString(),
    };
    setSession(applyMilestoneAchievements(stamped));
    pushFloatingPopups([
      { label: `${res.session.rpg.maxInventorySlots} ช่องสัมภาระ!`, tone: 'level' },
    ]);
    showToast(res.message, 'success');
  };

  const handleUseInventoryItem = (item: string) => {
    if (isBusy) return;
    soundEngine.playItemUse(settings.sfxEnabled);
    setStoryTab('stage');
    handleSendAction(`*หยิบ "${item}" ขึ้นมาใช้ในสถานการณ์นี้*`);
  };

  const handleAiPaintPortrait = async (charKey: string) => {
    if (paintingPortraitKey) return;
    const castMember = session.cast.find((c) => c.id === charKey);
    const target =
      charKey === 'protagonist'
        ? {
            name: session.world.protagonist.name,
            gender: session.world.protagonist.gender,
            role: session.world.protagonist.role,
            appearance: session.world.protagonist.appearance,
            mood: session.world.protagonist.persona,
            voiceTone: session.world.protagonist.voiceTone,
          }
        : castMember
          ? {
              name: castMember.name,
              gender: castMember.gender,
              role: castMember.role,
              appearance: castMember.appearance,
              mood: castMember.mood,
              voiceTone: castMember.voiceTone,
            }
          : null;

    if (!target) return;
    setPaintingPortraitKey(charKey);
    const nextVariant = (paintVariantRef.current[charKey] || 0) + 1;
    paintVariantRef.current[charKey] = nextVariant;

    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const curatedPortrait = () =>
        resolveCharacterAnimePortrait({
          name: target.name,
          gender: target.gender,
          role: target.role,
          appearance: target.appearance,
          mood: target.mood,
          genre: session.world.genre,
          variantOffset: nextVariant,
        });
      const res = await aiRequestManager.execute({
        mode: freeMode,
        remoteCall: () =>
          requestAiPortrait(
            { ...target, genre: session.world.genre, matureMode: Boolean(session.matureMode) },
            settings,
          ),
      });

      const resolvedImageUrl = res.data || curatedPortrait();

      setPortraitImages((prev) => ({ ...prev, [charKey]: resolvedImageUrl }));
      clearAiError();
      soundEngine.playItemUse(settings.sfxEnabled);
      showToast(
        res.data
          ? `วาดภาพอนิเมะ "${target.name}" ด้วย AI เรียบร้อยแล้ว`
          : `เปลี่ยนภาพอนิเมะ "${target.name}" จากคลังภาพอนิเมะเรียบร้อยแล้ว`,
        'success',
      );
    } catch (err) {
      reportAiError(err, 'วาดภาพตัวละครด้วย AI ไม่สำเร็จ', () => {
        handleAiPaintPortrait(charKey);
      });
    } finally {
      setPaintingPortraitKey(null);
    }
  };

  const handleAiPaintScene = async () => {
    if (isPaintingScene || isBusy) return;
    setIsPaintingScene(true);
    const latestText =
      session.messages
        .filter((m) => m.sender === 'narrator')
        .slice(-1)[0]?.text || session.location;

    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const res = await aiRequestManager.execute({
        mode: freeMode,
        remoteCall: () =>
          requestAiSceneCg(
            {
              title: session.world.title,
              genre: session.world.genre,
              location: session.location,
              mood: session.mood,
              narration: latestText,
              matureMode: Boolean(session.matureMode),
            },
            settings,
          ),
      });
      const cgUrl = res.data;
      setSession((prev) => ({
        ...prev,
        sceneCgUrl: cgUrl,
        map: {
          ...prev.map,
          nodes: prev.map.nodes.map((n) =>
            n.id === prev.map.currentNodeId ? { ...n, cgUrl } : n,
          ),
        },
      }));
      clearAiError();
      soundEngine.playItemUse(settings.sfxEnabled);
      showToast(`สร้างภาพฉาก CG ณ ${session.location} สำเร็จ`, 'success');
    } catch (err) {
      reportAiError(err, 'วาดภาพฉาก CG ด้วย AI ไม่สำเร็จ', () => {
        handleAiPaintScene();
      });
    } finally {
      setIsPaintingScene(false);
    }
  };

  const handleUpdateAdultProfile = (nextProfile: AdultContentProfile) => {
    const safeProfile =
      settings.contentFilter === 'sfw'
        ? { ...DEFAULT_ADULT_PROFILE, enabled: false }
        : normalizeAdultProfile(nextProfile, nextProfile.enabled);

    setSession((prev) => {
      const wasEnabled = Boolean(prev.matureMode);
      const isNowEnabled = safeProfile.enabled;
      if (wasEnabled !== isNowEnabled) {
        showToast(
          isNowEnabled
            ? 'เปิดโหมดเนื้อเรื่องผู้ใหญ่ 18+ แล้ว · เปลี่ยน UI เป็นธีม Crimson'
            : 'ปิดโหมดเนื้อเรื่องผู้ใหญ่แล้ว · กลับสู่ธีมปกติของสตูดิโอ',
          isNowEnabled ? 'info' : 'success',
        );
      }
      return {
        ...prev,
        matureMode: isNowEnabled,
        adultProfile: safeProfile,
        world: {
          ...prev.world,
          isMature: isNowEnabled,
          adultProfile: safeProfile,
        },
      };
    });
  };

  const handleAddAtlasMapNode = ({
    name,
    type,
    sceneKey,
    description,
    connectFromId,
    realmId,
    iconKey,
  }: {
    name: string;
    type: MapNode['type'];
    sceneKey: SceneVisualKey;
    description?: string;
    connectFromId?: string;
    realmId?: string;
    iconKey?: MapIconKey;
  }) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    if (session.map.nodes.some((n) => n.name.toLowerCase() === cleanName.toLowerCase())) {
      showToast('มีจุดสถานที่นี้อยู่บนแผนที่แล้ว', 'error');
      return;
    }

    const coords = computeAutoNodeCoordinates(session.map.nodes);
    const parentId = connectFromId || session.map.currentNodeId;
    const realm =
      (session.map.realms || []).find((r) => r.id === realmId) || session.map.realms?.[0];
    const newNode: MapNode = {
      id: `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      type,
      x: coords.x,
      y: coords.y,
      connectedTo: parentId ? [parentId] : [],
      sceneKey,
      realmId: realm?.id,
      kingdomName: realm?.name,
      biome: realm?.biome,
      iconKey: iconKey || (type === 'danger' ? 'dungeon' : type === 'sanctuary' ? 'shrine' : 'city'),
      controllingFactionId: realm?.controllingFactionId,
      marketModifier: 1.0,
      subLocations: [
        {
          id: `sub-${Date.now()}`,
          name: `จุดศูนย์กลาง ${cleanName}`,
          iconKey: 'market',
          districtType: type === 'danger' ? 'dungeon' : 'market',
          description: `พื้นที่ย่อยหลักภายใน ${cleanName}`,
          priceMultiplier: 1.0,
          npcNames: [],
          sceneKey,
        },
      ],
      description: description || `พื้นที่ที่ปักหมุดไว้บนแผนที่ (${cleanName})`,
      dangerLevel: type === 'danger' ? 4 : type === 'mystery' ? 3 : type === 'hub' ? 2 : 1,
      discoveredAtTurn: session.turn,
      visitCount: 0,
      isCleared: false,
    };

    soundEngine.playItemUse(settings.sfxEnabled);
    setSession((prev) => ({
      ...prev,
      map: {
        ...prev.map,
        nodes: [...prev.map.nodes, newNode],
      },
    }));
    showToast(`ปักหมุด "${cleanName}" บนแผนที่แล้ว`, 'success');
  };

  const handleTravelToMapNode = (node: MapNode) => {
    if (isBusy) return;
    const access = checkTravelAccess(node, null, session.politics);
    if (!access.allowed) {
      showToast(access.reason || `ไม่สามารถเดินทางเข้าสู่ "${node.name}" ได้ในขณะนี้`, 'error');
      return;
    }
    const defaultSub = node.subLocations?.[0];
    const syncedSceneKey = inferSceneKeyForLocation(
      node.name,
      node.type,
      session.world,
      defaultSub?.sceneKey || node.sceneKey,
    );
    const locText = defaultSub ? `${node.name} — ${defaultSub.name}` : node.name;
    const { nextSession: traveledWithTick } = runWorldTick(
      {
        ...session,
        lastPlayedAt: new Date().toISOString(),
        location: locText,
        sceneKey: syncedSceneKey,
        sceneCgUrl: node.cgUrl,
        map: {
          ...session.map,
          currentNodeId: node.id,
          currentSubLocationId: defaultSub?.id,
          nodes: session.map.nodes.map((n) =>
            n.id === node.id
              ? { ...n, sceneKey: syncedSceneKey, visitCount: (n.visitCount || 0) + 1 }
              : n,
          ),
        },
      },
      60,
      { reason: 'travel' },
    );
    setSession(traveledWithTick);
    setStoryTab('stage');
    soundEngine.playItemUse(settings.sfxEnabled);
    executeTurn(
      traveledWithTick,
      `*เดินทางไปยัง "${locText}"${node.description ? ` (${node.description})` : ''}*`,
      'ic',
    );
  };

  const handleTravelToSubLocation = (node: MapNode, sub: CitySubLocation) => {
    if (isBusy) return;
    const access = checkTravelAccess(node, sub, session.politics);
    if (!access.allowed) {
      showToast(access.reason || `ไม่สามารถเข้าสู่ "${sub.name}" ได้ในขณะนี้`, 'error');
      return;
    }
    const syncedSceneKey = sub.sceneKey || node.sceneKey || session.sceneKey;
    const locText = `${node.name} — ${sub.name}`;
    const { nextSession: traveledSubWithTick } = runWorldTick(
      {
        ...session,
        lastPlayedAt: new Date().toISOString(),
        location: locText,
        sceneKey: syncedSceneKey,
        map: {
          ...session.map,
          currentNodeId: node.id,
          currentSubLocationId: sub.id,
          nodes: session.map.nodes.map((n) =>
            n.id === node.id ? { ...n, visitCount: (n.visitCount || 0) + 1 } : n,
          ),
        },
      },
      15,
      { reason: 'travel' },
    );
    setSession(traveledSubWithTick);
    setStoryTab('stage');
    soundEngine.playItemUse(settings.sfxEnabled);
    executeTurn(
      traveledSubWithTick,
      `*เดินเท้าเข้าสู่ "${sub.name}" ภายใน ${node.name} (${sub.description})*`,
      'ic',
    );
  };

  const handleAddSubLocation = (
    nodeId: string,
    payload: { name: string; districtType: SubLocationDistrictType; description: string },
  ) => {
    const cleanName = payload.name.trim();
    if (!cleanName) return;
    const newSub: CitySubLocation = {
      id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      iconKey:
        payload.districtType === 'palace'
          ? 'palace'
          : payload.districtType === 'guild'
            ? 'guild'
            : payload.districtType === 'tavern'
              ? 'tavern'
              : payload.districtType === 'dock'
                ? 'harbor'
                : 'market',
      districtType: payload.districtType,
      description: payload.description.trim() || `ย่านที่ผู้เล่นสร้างขึ้นในเมือง`,
      priceMultiplier: payload.districtType === 'slum' ? 0.88 : payload.districtType === 'palace' ? 1.22 : 1.0,
      npcNames: [],
    };
    setSession((prev) => ({
      ...prev,
      map: {
        ...prev.map,
        nodes: prev.map.nodes.map((n) =>
          n.id === nodeId ? { ...n, subLocations: [...(n.subLocations || []), newSub] } : n,
        ),
      },
    }));
    soundEngine.playItemUse(settings.sfxEnabled);
    showToast(`เพิ่มสถานที่ย่อย "${cleanName}" ในเมืองแล้ว`, 'success');
  };

  const handleScoutAdjacentNode = async (fromNode: MapNode) => {
    if (isBusy || isScoutingMap) return;
    setIsScoutingMap(true);
    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const res = await aiRequestManager.execute({
        mode: freeMode,
        remoteCall: () => requestAiMapScout(session, fromNode, settings),
      });
      const scouted = res.data;

      if (session.map.nodes.some((n) => n.name.toLowerCase() === scouted.name.toLowerCase())) {
        showToast(`สำรวจพบ "${scouted.name}" ที่มีอยู่แล้วบนแผนที่`, 'info');
        return;
      }

      const coords = computeAutoNodeCoordinates(session.map.nodes);
      const targetRealm =
        (session.map.realms || []).find((r) => r.id === (scouted.realmId || fromNode.realmId)) ||
        session.map.realms?.[0];
      const newNode: MapNode = {
        id: `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: scouted.name,
        type: scouted.type,
        x: coords.x,
        y: coords.y,
        connectedTo: [fromNode.id],
        sceneKey: scouted.sceneKey,
        realmId: targetRealm?.id,
        kingdomName: targetRealm?.name,
        biome: targetRealm?.biome,
        iconKey: scouted.iconKey || 'shrine',
        controllingFactionId: targetRealm?.controllingFactionId,
        marketModifier: 1.0,
        subLocations: [
          {
            id: `sub-scout-${Date.now()}`,
            name: `จุดสำรวจหลัก ${scouted.name}`,
            iconKey: scouted.iconKey || 'shrine',
            districtType: scouted.type === 'danger' ? 'dungeon' : 'sanctuary',
            description: scouted.description,
            priceMultiplier: 1.0,
            npcNames: [],
            sceneKey: scouted.sceneKey,
          },
        ],
        description: scouted.description,
        dangerLevel: scouted.dangerLevel,
        discoveredAtTurn: session.turn,
        visitCount: 0,
        isCleared: false,
      };

      soundEngine.playMilestone(settings.sfxEnabled);
      setSession((prev) => ({
        ...prev,
        map: {
          ...prev.map,
          nodes: [...prev.map.nodes, newNode],
        },
        memories: [
          ...prev.memories,
          `สำรวจพบพื้นที่ใหม่: "${scouted.name}"${scouted.hook ? ` (${scouted.hook})` : ''}`,
        ],
      }));
      showToast(`ค้นพบพื้นที่ใหม่บนแผนที่: "${scouted.name}"`, 'success');
    } catch (err) {
      reportAiError(err, 'ไม่สามารถสำรวจพื้นที่ใหม่ด้วย AI ได้');
    } finally {
      setIsScoutingMap(false);
    }
  };

  const handleUpdateMapNode = (nodeId: string, patch: Partial<MapNode>) => {
    setSession((prev) => ({
      ...prev,
      map: {
        ...prev.map,
        nodes: prev.map.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
      },
    }));
  };

  const handleToggleRouteLink = (nodeAId: string, nodeBId: string) => {
    if (nodeAId === nodeBId) return;
    setSession((prev) => {
      const nodeA = prev.map.nodes.find((n) => n.id === nodeAId);
      const nodeB = prev.map.nodes.find((n) => n.id === nodeBId);
      if (!nodeA || !nodeB) return prev;
      const alreadyLinked =
        nodeA.connectedTo.includes(nodeBId) || nodeB.connectedTo.includes(nodeAId);
      return {
        ...prev,
        map: {
          ...prev.map,
          nodes: prev.map.nodes.map((n) => {
            if (n.id === nodeAId) {
              return {
                ...n,
                connectedTo: alreadyLinked
                  ? n.connectedTo.filter((id) => id !== nodeBId)
                  : [...new Set([...n.connectedTo, nodeBId])],
              };
            }
            if (n.id === nodeBId && alreadyLinked) {
              return {
                ...n,
                connectedTo: n.connectedTo.filter((id) => id !== nodeAId),
              };
            }
            return n;
          }),
        },
      };
    });
    showToast('อัปเดตเส้นทางเชื่อมโยงบนแผนที่แล้ว', 'info');
  };

  const handleDeleteMapNode = (nodeId: string) => {
    if (nodeId === session.map.currentNodeId) return;
    const node = session.map.nodes.find((n) => n.id === nodeId);
    setConfirmModal({
      title: `ลบหมุด "${node?.name || 'สถานที่'}" ออกจากแผนที่?`,
      description: 'เส้นทางเชื่อมต่อและจุดย่อยของหมุดนี้จะถูกลบออกจากแผนที่ปัจจุบัน',
      confirmLabel: 'ลบหมุด',
      tone: 'danger',
      onConfirm: () => {
        setConfirmModal(null);
        setSession((prev) => ({
          ...prev,
          map: {
            ...prev.map,
            nodes: prev.map.nodes
              .filter((n) => n.id !== nodeId)
              .map((n) => ({
                ...n,
                connectedTo: n.connectedTo.filter((id) => id !== nodeId),
              })),
          },
        }));
        showToast('ลบหมุดสถานที่ออกจากแผนที่แล้ว', 'info');
      },
    });
  };

  const handleAddManualMemoryAnchor = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualMemoryInput.trim();
    if (!clean) return;
    const anchor: MemoryAnchor = {
      id: `anchor-manual-${Date.now()}`,
      summary: clean,
      pinned: true,
      arcEpisode: `ARC ${session.arcNumber} · EP.${session.episodeNumber}`,
      turnRange: `บันทึกจังหวะ ${session.turn}`,
    };
    setSession((prev) => ({
      ...prev,
      memoryAnchors: [anchor, ...(prev.memoryAnchors || [])],
    }));
    setManualMemoryInput('');
    soundEngine.playItemUse(settings.sfxEnabled);
    showToast('ตรึงความทรงจำเพิ่มเติมเรียบร้อยแล้ว', 'success');
  };

  const handleToggleFavoriteWorld = (worldId: string) => {
    setFavoriteWorldIds((prev) => {
      const exists = prev.includes(worldId);
      const next = exists ? prev.filter((id) => id !== worldId) : [...prev, worldId];
      showToast(exists ? 'นำออกจากรายการโปรดแล้ว' : 'บันทึกเข้าสู่รายการโปรดแล้ว', 'info');
      return next;
    });
  };

  const handleFuseSkills = (skillIdA: string, skillIdB: string) => {
    if (skillIdA === skillIdB) return;
    const skillA = session.rpg.skills.find((s) => s.id === skillIdA);
    const skillB = session.rpg.skills.find((s) => s.id === skillIdB);
    if (!skillA || !skillB) {
      showToast('ไม่พบสกิลที่เลือกสำหรับการหลอมรวม', 'error');
      return;
    }

    const fused = fuseSkills(skillA, skillB);
    if (session.rpg.skills.some((s) => s.name === fused.name)) {
      showToast('คุณมีสกิลหลอมรวมชุดนี้อยู่แล้ว', 'info');
      return;
    }

    soundEngine.playLevelUp(settings.sfxEnabled);
    setSession((prev) => {
      const nextSkills = [...prev.rpg.skills, fused];
      const nextRpg = { ...prev.rpg, skills: nextSkills };
      const maybeTitle = evaluateSystemTitleUnlock(nextRpg, { ...prev, rpg: nextRpg });
      const crossEval = evaluateCrossPowerTitleAndRole(nextRpg, prev);
      const nextTitles = [...(nextRpg.titles || [])];
      if (maybeTitle && !nextTitles.some((t) => t.name === maybeTitle.name)) {
        nextTitles.push(maybeTitle);
      }
      if (crossEval.title && !nextTitles.some((t) => t.name === crossEval.title?.name)) {
        nextTitles.push(crossEval.title);
      }
      const nextWorld = crossEval.evolvedRole
        ? {
            ...prev.world,
            protagonist: {
              ...prev.world.protagonist,
              role: crossEval.evolvedRole,
            },
          }
        : prev.world;
      return {
        ...prev,
        world: nextWorld,
        rpg: {
          ...nextRpg,
          titles: nextTitles,
        },
        memories: [
          ...prev.memories,
          `หลอมรวมสกิล "${skillA.name}" + "${skillB.name}" → "${fused.name}"${fused.isCrossDiscipline ? ` (${fused.powerOrigin})` : ''}`,
        ],
      };
    });

    pushFloatingPopups([
      { label: `ปลุกพลัง: ${fused.name}`, tone: 'level' },
      {
        label: fused.isCrossDiscipline ? 'Cross-Discipline Fusion!' : 'Awakened Skill!',
        tone: 'accent',
      },
    ]);
    showToast(
      fused.isCrossDiscipline
        ? `หลอมรวมข้ามศาสตร์สำเร็จ! ได้รับ "${fused.name}" (MP -35%)`
        : `หลอมรวมสกิลสำเร็จ! ได้รับ "${fused.name}"`,
      'success',
    );
  };

  const handleSelectTitle = (titleId: string) => {
    soundEngine.playItemUse(settings.sfxEnabled);
    setSession((prev) => ({
      ...prev,
      rpg: {
        ...prev.rpg,
        activeTitleId: titleId,
      },
    }));
    const picked = (session.rpg.titles || []).find((t) => t.id === titleId);
    if (picked) {
      showToast(`สวมใส่ฉายา "${picked.name}" แล้ว`, 'success');
    }
  };

  const handleCrystalizeMemory = async () => {
    if (isSummarizingMemory) return;
    setIsSummarizingMemory(true);
    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const res = await aiRequestManager.execute({
        mode: freeMode,
        remoteCall: () => requestAiMemorySummary(session, settings),
      });
      const anchor: MemoryAnchor = {
        id: `anchor-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        summary: res.data,
        pinned: true,
        arcEpisode: `ARC ${session.arcNumber} · EP.${session.episodeNumber}`,
        turnRange: `ถึงจังหวะ ${session.turn}`,
      };
      setSession((prev) => ({
        ...prev,
        memoryAnchors: [anchor, ...(prev.memoryAnchors || [])],
      }));
      clearAiError();
      soundEngine.playItemUse(settings.sfxEnabled);
      showToast('ตรึงความทรงจำระยะยาว (Crystalized Memory) สำเร็จ', 'success');
    } catch (err) {
      reportAiError(err, 'สรุปความทรงจำด้วย AI ไม่สำเร็จ', () => {
        handleCrystalizeMemory();
      });
    } finally {
      setIsSummarizingMemory(false);
    }
  };

  const handleTogglePinMemoryAnchor = (anchorId: string) => {
    setSession((prev) => ({
      ...prev,
      memoryAnchors: (prev.memoryAnchors || []).map((a) =>
        a.id === anchorId ? { ...a, pinned: !a.pinned } : a,
      ),
    }));
  };

  const handleDeleteMemoryAnchor = (anchorId: string) => {
    setConfirmModal({
      title: 'ลบความทรงจำระยะยาวที่ปักหมุดไว้?',
      description: 'AI จะไม่นำหมุดความจำนี้มาใช้ทบทวนในเทิร์นถัดไปอีก',
      confirmLabel: 'ลบหมุดความจำ',
      tone: 'danger',
      onConfirm: () => {
        setConfirmModal(null);
        setSession((prev) => ({
          ...prev,
          memoryAnchors: (prev.memoryAnchors || []).filter((a) => a.id !== anchorId),
        }));
      },
    });
  };

  const handleAdvanceWorldTime = (
    minutes: number,
    label: string,
    reason: 'manual_advance' | 'rest',
  ) => {
    if (isBusy) return;
    const { nextSession, report } = runWorldTick(session, minutes, {
      reason,
      forceWorldEvent: minutes >= 60,
    });
    const stampedSession =
      reason === 'rest'
        ? {
            ...nextSession,
            rpg: {
              ...nextSession.rpg,
              hp: Math.min(nextSession.rpg.maxHp, nextSession.rpg.hp + Math.round(nextSession.rpg.maxHp * 0.4)),
              mp: Math.min(nextSession.rpg.maxMp, nextSession.rpg.mp + Math.round(nextSession.rpg.maxMp * 0.45)),
            },
          }
        : nextSession;
    setSession(applyMilestoneAchievements(stampedSession));
    soundEngine.playItemUse(settings.sfxEnabled);
    const eventNote =
      report.generatedEvents[0]?.title || report.npcInteractions[0]?.summary || report.economySummary;
    showToast(`${label} · ${report.worldTimeLabel} (${eventNote})`, 'info');
  };

  const handleSendCharacterModeMessage = async (characterId: string, text: string) => {
    const clean = text.trim();
    if (!clean || isSendingCharChat) return;
    const target = session.cast.find((c) => c.id === characterId);
    if (!target) return;

    setIsSendingCharChat(true);
    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const clock = session.worldClock || createInitialWorldClock(session.world);
      const worldTime = formatWorldClockThai(clock);
      const res = await aiRequestManager.execute({
        mode: freeMode,
        remoteCall: async () => {
          const remote = await requestAiCharacterChat({
            worldTitle: session.world.title,
            character: target,
            playerMessage: clean,
            recentChat: session.characterChats?.[characterId] || [],
            worldTime,
            location: session.location,
            settings,
          });
          return {
            replyText: remote.reply,
            emotion: remote.emotion,
            trustDelta: remote.trustDelta ?? 1,
            respectDelta: remote.respectDelta ?? 1,
            friendshipDelta: Math.max(0, Math.round(((remote.trustDelta ?? 1) + (remote.respectDelta ?? 1)) / 2)),
            suspicionDelta: remote.suspicionDelta ?? 0,
            memoryCreated: remote.memorySummary || undefined,
          };
        },
      });

      const updated = applyCharacterModeInteraction(session, characterId, clean, res.data);
      const { nextSession: ticked } = runWorldTick(updated, 10, { reason: 'player_turn' });
      setSession(applyMilestoneAchievements(ticked));
      soundEngine.playAffinityChange(settings.sfxEnabled, res.data.trustDelta + res.data.friendshipDelta);
      if (res.data.memoryCreated) {
        showToast(`บันทึกความทรงจำร่วมกับ ${target.name} แล้ว`, 'success');
      }
    } catch (err) {
      reportAiError(err, 'ไม่สามารถส่งข้อความใน Character Mode ได้');
    } finally {
      setIsSendingCharChat(false);
    }
  };

  const handleDuplicateWorld = (world: WorldConfig) => {
    const copy: WorldConfig = normalizeWorldConfig({
      ...world,
      id: `custom-copy-${Date.now()}`,
      isCustom: true,
      tropeCategory: 'custom',
      badge: 'DUPLICATED CARD',
      title: `${world.title} (สำเนา)`,
    });
    setCustomWorlds((prev) => [copy, ...prev]);
    soundEngine.playItemUse(settings.sfxEnabled);
    showToast(`คัดลอก "${world.title}" เข้าสู่การ์ดของฉันแล้ว`, 'success');
  };

  const handleExportFullBackup = () => {
    const payload = createFullBackupPayload({
      activeSession: session,
      saves,
      playHistory,
      customWorlds,
      favoriteWorldIds,
      settings,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `novus-luminum-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ส่งออก Full Backup (คัดกรองคีย์ลับแล้ว) สำเร็จ', 'success');
  };

  const handleImportFullBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = validateImportedBackup(parsed);
        if (!res.ok || !res.backup) {
          showToast(res.error || 'ไฟล์ Full Backup ไม่ถูกต้อง', 'error');
          return;
        }
        const b = res.backup;
        if (b.saves.length > 0) setSaves(b.saves);
        if (b.playHistory.length > 0) setPlayHistory(b.playHistory);
        if (b.customWorlds.length > 0) setCustomWorlds(b.customWorlds);
        if (b.favoriteWorldIds.length > 0) setFavoriteWorldIds(b.favoriteWorldIds);
        if (b.activeSession) {
          setSession(b.activeSession);
          setActiveTab('play');
          setStoryTab('stage');
        }
        showToast(
          `กู้คืน Full Backup สำเร็จ (${b.saves.length} เซฟ · ${b.customWorlds.length} โลก)`,
          'success',
        );
      } catch {
        showToast('ไม่สามารถอ่านไฟล์ Full Backup JSON ได้', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRecoverCorruptedSaveJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { recovered, droppedCount } = recoverCorruptedSaveJson(String(reader.result));
      if (recovered.length === 0) {
        showToast('ไม่พบข้อมูลเซฟที่กู้คืนได้จากไฟล์นี้', 'error');
        return;
      }
      setSaves((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const uniqueNew = recovered.filter((s) => !existingIds.has(s.id));
        return [...uniqueNew, ...prev];
      });
      showToast(
        `กู้คืนเซฟที่เสียหายได้ ${recovered.length} รายการ${droppedCount > 0 ? ` (ข้ามรายการเสียหาย ${droppedCount})` : ''}`,
        'success',
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleQuickManaAction = (action: 'meditate' | 'restore') => {
    if (action === 'meditate') {
      soundEngine.playItemUse(settings.sfxEnabled);
      setCredits((prev) => ({ ...prev, mana: prev.mana + 15 }));
      showToast('ทำสมาธิรวบรวมมานาสำเร็จ +15 Mana', 'success');
      return;
    }

    const cost = 20;
    if (credits.mana < cost) {
      showToast(`ต้องใช้ ${cost} Mana (คุณมี ${credits.mana} Mana)`, 'error');
      return;
    }
    soundEngine.playHeal(settings.sfxEnabled);
    setCredits((prev) => ({ ...prev, mana: Math.max(0, prev.mana - cost) }));
    setSession((prev) => ({
      ...prev,
      rpg: {
        ...prev.rpg,
        hp: Math.min(prev.rpg.maxHp, prev.rpg.hp + 25),
        mp: Math.min(prev.rpg.maxMp, prev.rpg.mp + 30),
      },
    }));
    pushFloatingPopups([
      { label: '+25 HP · +30 MP', tone: 'positive' },
      { label: '-20 Mana', tone: 'accent' },
    ]);
    showToast('ใช้ 20 Mana ฟื้นฟูพลังฉุกเฉิน +25 HP และ +30 MP แล้ว', 'success');
  };

  const allWorlds = useMemo(() => [...customWorlds, ...PRESET_WORLDS], [customWorlds]);
  const primaryCast =
    session.cast.find((c) => c.id === session.activeSpotlightCastId) ||
    session.cast.find((c) => c.isPrimary) ||
    session.cast[0] ||
    null;
  const latestNarratorMsg = useMemo(() => {
    const list = session.messages.filter((m) => m.sender === 'narrator');
    return list[list.length - 1] || session.messages[0];
  }, [session.messages]);

  const hasPlayedTurns = session.messages.some((m) => m.sender === 'player');
  const tensionLabel =
    session.tension >= 75 ? 'วิกฤต' : session.tension >= 45 ? 'ตึงเครียด' : 'สงบ';
  const isBusy = isGenerating || isGeneratingOpening || isGeneratingRecap;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--nl-bg)] text-slate-100 transition-colors">
      {/* Top Bar: Brand wordmark — Play History + Quick Resume + Discover + Settings — CTA */}
      <header className="sticky top-0 z-30 min-h-14 py-2 sm:py-0 px-4 lg:px-6 bg-[var(--nl-bg)]/95 backdrop-blur-md border-b border-[var(--nl-border)] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-['Outfit'] text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            {APP_NAME}
          </span>
        </div>

        <nav className="order-3 sm:order-none w-full sm:w-auto flex items-center justify-between sm:justify-center gap-1 sm:gap-2 lg:gap-3 border-t border-white/8 sm:border-t-0 pt-2 sm:pt-0 overflow-x-auto">
          {(
            [
              { id: 'discover', label: 'ค้นพบเรื่อง', icon: Compass },
              { id: 'history', label: 'ประวัติการเล่น', icon: History },
              { id: 'play', label: 'เล่นต่อ', icon: Play },
              { id: 'settings', label: 'เซฟ & ตั้งค่า', icon: Settings },
            ] as const
          ).map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-white bg-white/12'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setShowCreatorModal(true)}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs sm:text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>สร้างเรื่องใหม่</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 min-w-0 flex flex-col">
        {activeTab === 'discover' && (
          <DiscoverView
            worlds={allWorlds}
            activeWorldId={session.world.id}
            favoriteWorldIds={favoriteWorldIds}
            worldPlayCounts={worldPlayCounts}
            contentFilter={settings.contentFilter}
            achievementsCount={globalAchievements.length}
            onToggleFavorite={handleToggleFavoriteWorld}
            onToggleContentFilter={() =>
              setSettings((prev) => ({
                ...prev,
                contentFilter: prev.contentFilter === 'sfw' ? 'all' : 'sfw',
              }))
            }
            onOpenAchievementsGallery={() => setShowAchievementsModal(true)}
            onPlayWorld={handleSelectWorld}
            onCustomizeWorld={openWorldCustomizer}
            onDuplicateWorld={handleDuplicateWorld}
            onDeleteWorld={(worldId) => {
              const target = customWorlds.find((w) => w.id === worldId);
              setConfirmModal({
                title: `ลบ Story Card "${target?.title || 'การ์ดนี้'}"?`,
                description: 'การ์ดโลกที่คุณสร้างเองจะถูกลบออกจากคลังถาวร',
                confirmLabel: 'ลบ Story Card',
                tone: 'danger',
                onConfirm: () => {
                  setConfirmModal(null);
                  setCustomWorlds((prev) => prev.filter((w) => w.id !== worldId));
                  showToast('ลบ Story Card แล้ว', 'info');
                },
              });
            }}
            onCreateNew={() => setShowCreatorModal(true)}
            onImportStoryCard={(imported) => {
              setCustomWorlds((prev) => [imported, ...prev]);
              showToast(`นำเข้า Story Card "${imported.title}" เรียบร้อยแล้ว`, 'success');
              startWorldWithDynamicOpening(imported, {
                skipDynamicCall: Boolean(imported.openingNarration),
              });
            }}
            onToast={showToast}
          />
        )}

        {activeTab === 'history' && (
          <PlayHistoryView
            historyItems={playHistory}
            activeSession={session}
            onResumeHistory={handleResumeHistory}
            onResumeActive={() => setActiveTab('play')}
            onBranchHistory={handleBranchHistory}
            onDeleteHistory={handleDeleteHistory}
            onExploreWorlds={() => setActiveTab('discover')}
            onCreateNew={() => setShowCreatorModal(true)}
          />
        )}

        {activeTab === 'play' && (
          <div className="flex-1 flex flex-col max-w-5xl w-full mx-auto px-4 lg:px-8 py-4 gap-4">
            {/* Active Story Header & Story Sub-Tabs + Engine Badge */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-sm sm:text-base font-semibold text-white truncate">
                    {session.world.title}
                  </div>
                  <span className="text-[11px] font-mono text-emerald-300">· Open-End</span>
                  <span
                    data-testid="ai-engine-mode-badge"
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-mono ${
                      aiRuntime.cooldownActive
                        ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                        : aiServerConfigured === false
                          ? 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                          : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                    }`}
                  >
                    {aiRuntime.cooldownActive
                      ? `AI Cooldown (${Math.ceil(aiRuntime.cooldownRemainingMs / 1000)}s)`
                      : aiServerConfigured === false
                        ? 'รอตั้งค่า Free AI Key (Secrets)'
                        : `${getFreeModelSpec(settings.geminiModel).shortLabel}${
                            resolveNormalizedFreeMode(settings) === 'auto' &&
                            aiRuntime.configuredProviders.length > 1
                              ? ` · +${aiRuntime.configuredProviders.length - 1} ค่ายสำรอง`
                              : ''
                          }`}
                  </span>
                  {session.matureMode && (
                    <span className="text-[11px] font-mono font-semibold text-rose-400">
                      · ADULT 18+ CRIMSON
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 truncate mt-0.5">
                  <span className="font-mono tabular-nums text-[var(--nl-secondary)]">
                    บทที่ {session.arcNumber}.{session.episodeNumber} · จังหวะ {session.turn}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>
                    {getCurrentRealmAndSubLocation(session).currentRealm?.name || 'แดนหลัก'} ·{' '}
                    {session.location}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    เล่นล่าสุด {formatThaiDateTime(session.lastPlayedAt)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setShowAdultDrawer(true)}
                  aria-pressed={Boolean(session.matureMode)}
                  title="ตั้งค่าและควบคุมโหมดผู้ใหญ่ 18+ แบบละเอียด (ความรุนแรง การกดขี่/ทาส ล่อแหลม ดาร์กจิตวิทยา)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    session.matureMode
                      ? 'bg-[#e11d48] border-rose-400/70 text-white shadow-lg shadow-rose-950/50'
                      : 'bg-[var(--nl-surface)] hover:bg-white/10 border-white/12 text-slate-300 hover:text-white'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{session.matureMode ? '18+ Crimson: เปิด' : '18+'}</span>
                </button>

                <div className="inline-flex items-center p-1 rounded-xl bg-[var(--nl-surface)] border border-white/10 overflow-x-auto max-w-full">
                  {(
                    [
                      { id: 'stage', label: 'เนื้อเรื่อง', icon: BookOpen },
                      { id: 'character', label: 'ตัวละคร', icon: User },
                      { id: 'character_mode', label: 'คุยส่วนตัว', icon: Heart },
                      { id: 'map', label: 'แผนที่', icon: MapIcon },
                      { id: 'economy_politics', label: 'เศรษฐกิจและการเมือง', icon: Landmark },
                      { id: 'world_events', label: 'เหตุการณ์โลก', icon: History },
                      { id: 'achievements', label: 'ความสำเร็จ', icon: Trophy },
                    ] as const
                  ).map((sub) => {
                    const SubIcon = sub.icon;
                    const active = storyTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setStoryTab(sub.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-[var(--nl-accent)] text-white'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <WorldClockBar
              clock={session.worldClock || createInitialWorldClock(session.world)}
              onAdvanceTime={handleAdvanceWorldTime}
              onOpenEventsTab={() => setStoryTab('world_events')}
              eventCount={(session.worldEventLedger || []).length}
              disabled={isBusy}
            />

            {storyTab === 'stage' && (
              <>
            {/* Play Stage Controls & Episode Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-1 rounded-xl bg-[var(--nl-surface)] border border-white/10 overflow-x-auto">
                  {(
                    [
                      { id: 'stage', label: 'อนิเมะ', icon: Tv },
                      { id: 'novel', label: 'ไลท์โนเวล', icon: BookText },
                      { id: 'manga', label: 'มังงะ', icon: LayoutGrid },
                      { id: 'feed', label: 'บทความ', icon: List },
                    ] as const
                  ).map((modeBtn) => {
                    const ModeIcon = modeBtn.icon;
                    const active = playViewMode === modeBtn.id;
                    return (
                      <button
                        key={modeBtn.id}
                        type="button"
                        onClick={() => setPlayViewMode(modeBtn.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-[var(--nl-accent)] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <ModeIcon className="w-3.5 h-3.5" />
                        <span>{modeBtn.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleResetWorld}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--nl-surface)] hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 disabled:opacity-50 whitespace-nowrap transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingOpening ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">สุ่มฉากเปิดใหม่</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  จังหวะ {session.turnsInEpisode}/5
                </div>

                <button
                  type="button"
                  disabled={!hasPlayedTurns || isBusy}
                  onClick={handleTriggerEpisodeRecap}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--nl-surface)] hover:bg-[#192033] border border-[#38bdf8]/40 text-xs font-medium text-[#38bdf8] disabled:opacity-40 whitespace-nowrap transition-colors"
                >
                  <Film className={`w-3.5 h-3.5 ${isGeneratingRecap ? 'animate-pulse' : ''}`} />
                  <span>{isGeneratingRecap ? 'กำลังสรุปตอน...' : 'จบตอน & สรุป Recap'}</span>
                </button>
              </div>
            </div>

            {playViewMode === 'stage' ? (
              <VisualNovelStage
                session={session}
                portraitImages={portraitImages}
                speakingMsgId={speakingMsgId}
                isBusy={isBusy}
                isStreaming={isGenerating}
                streamingText={streamingText}
                streamStatusLabel={streamStatusLabel}
                elapsedSeconds={elapsedSeconds}
                lastStreamedMsgId={lastStreamedMsgId}
                onCancelAi={handleCancelAi}
                typewriterEnabled={settings.typewriterEnabled}
                sfxEnabled={settings.sfxEnabled}
                ambientEnabled={settings.ambientEnabled}
                animationsEnabled={settings.animationsEnabled}
                portraitAnimationSettings={settings.portraitAnimation}
                floatingPopups={floatingPopups}
                isPaintingPortrait={
                  paintingPortraitKey === (primaryCast ? primaryCast.id : 'protagonist')
                }
                isPaintingScene={isPaintingScene}
                milestoneEvent={milestoneEvent}
                onSpeakThai={handleSpeakThai}
                onRerollMessage={handleRerollMessage}
                onRewindToSnapshot={handleRewindToSnapshot}
                onEditPlayerTurn={handleEditPlayerTurn}
                onOpenMapTab={() => setStoryTab('map')}
                onAiPaintPortrait={handleAiPaintPortrait}
                onAiPaintScene={handleAiPaintScene}
                onClearSceneCg={() =>
                  setSession((prev) => ({
                    ...prev,
                    sceneCgUrl: undefined,
                    map: {
                      ...prev.map,
                      nodes: prev.map.nodes.map((n) =>
                        n.id === prev.map.currentNodeId ? { ...n, cgUrl: undefined } : n,
                      ),
                    },
                  }))
                }
                onToggleAmbient={() =>
                  setSettings((prev) => ({ ...prev, ambientEnabled: !prev.ambientEnabled }))
                }
                onUploadPortrait={(charKey, dataUrl) =>
                  setPortraitImages((prev) => ({ ...prev, [charKey]: dataUrl }))
                }
                onClearPortrait={(charKey) =>
                  setPortraitImages((prev) => {
                    const next = { ...prev };
                    delete next[charKey];
                    return next;
                  })
                }
                onSwitchSpotlight={(charId) =>
                  setSession((prev) => switchSpotlightCharacterInSession(prev, charId))
                }
                renderFormattedText={renderFormattedStoryText}
              />
            ) : playViewMode === 'novel' ? (
              <LightNovelView
                session={session}
                speakingMsgId={speakingMsgId}
                isBusy={isBusy}
                isStreaming={isGenerating}
                streamingText={streamingText}
                streamStatusLabel={streamStatusLabel}
                elapsedSeconds={elapsedSeconds}
                onCancelAi={handleCancelAi}
                onSpeakThai={handleSpeakThai}
                onRerollMessage={handleRerollMessage}
                onRewindToSnapshot={handleRewindToSnapshot}
                renderFormattedText={renderFormattedStoryText}
              />
            ) : playViewMode === 'manga' ? (
              <MangaStage
                session={session}
                portraitImages={portraitImages}
                speakingMsgId={speakingMsgId}
                isBusy={isBusy}
                animationsEnabled={settings.animationsEnabled}
                portraitAnimationSettings={settings.portraitAnimation}
                isStreaming={isGenerating}
                streamingText={streamingText}
                streamStatusLabel={streamStatusLabel}
                elapsedSeconds={elapsedSeconds}
                onCancelAi={handleCancelAi}
                onSpeakThai={handleSpeakThai}
                onRerollMessage={handleRerollMessage}
                onRewindToSnapshot={handleRewindToSnapshot}
                onEditPlayerTurn={handleEditPlayerTurn}
              />
            ) : (
              <>
                {/* Feed Mode Scene Summary Header */}
                <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <AnimePortrait
                    size="lg"
                    characterId={primaryCast ? primaryCast.id : 'protagonist'}
                    name={primaryCast ? primaryCast.name : session.world.protagonist.name}
                    appearance={
                      primaryCast ? primaryCast.appearance : session.world.protagonist.appearance
                    }
                    role={primaryCast ? primaryCast.role : session.world.protagonist.role}
                    gender={primaryCast ? primaryCast.gender : session.world.protagonist.gender}
                    mood={session.mood}
                    personality={
                      primaryCast ? primaryCast.stance : session.world.protagonist.persona
                    }
                    genre={session.world.genre}
                    voiceTone={
                      primaryCast ? primaryCast.voiceTone : session.world.protagonist.voiceTone
                    }
                    portraitUrl={
                      primaryCast ? primaryCast.portraitUrl : session.world.protagonist.portraitUrl
                    }
                    portraitManifest={
                      primaryCast
                        ? primaryCast.portraitManifest
                        : session.world.protagonist.portraitManifest
                    }
                    animationProfileId={
                      primaryCast
                        ? primaryCast.animationProfileId
                        : session.world.protagonist.animationProfileId
                    }
                    portraitAnimation={settings.portraitAnimation}
                    emotionKey={latestNarratorMsg?.emotion || 'neutral'}
                    animatedLoop={settings.animationsEnabled}
                    isSpeaking={Boolean(latestNarratorMsg && speakingMsgId === latestNarratorMsg.id)}
                    tension={session.tension}
                    affinity={primaryCast?.affinity}
                    relationshipTier={primaryCast?.relationshipTier}
                    milestoneEvent={primaryCast ? milestoneEvent : null}
                    customImageUrl={portraitImages[primaryCast ? primaryCast.id : 'protagonist']}
                    onUploadImage={(dataUrl) => {
                      const key = primaryCast ? primaryCast.id : 'protagonist';
                      setPortraitImages((prev) => ({ ...prev, [key]: dataUrl }));
                    }}
                    onClearImage={() => {
                      const key = primaryCast ? primaryCast.id : 'protagonist';
                      setPortraitImages((prev) => {
                        const next = { ...prev };
                        delete next[key];
                        return next;
                      });
                    }}
                  />

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h1 className="text-base sm:text-lg font-semibold text-white">
                          {session.world.title}
                        </h1>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                          <span>{session.location}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {primaryCast ? (
                              <>
                                {primaryCast.name} ({session.mood}) · ความสัมพันธ์{' '}
                                <span className="text-rose-300 font-mono tabular-nums">
                                  {primaryCast.affinity}%
                                </span>{' '}
                                ({primaryCast.relationshipTier})
                              </>
                            ) : (
                              'ฉายเดี่ยว'
                            )}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setStoryTab('map')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nl-bg)] hover:bg-white/10 border border-white/12 px-2.5 py-1.5 text-xs text-slate-200 whitespace-nowrap shrink-0 transition-colors"
                        title="ฉากซิงก์ตามแผนที่โลกอัตโนมัติ (คลิกเพื่อเปิดแผนที่)"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
                        <span>แผนที่: {session.location.split('—')[0].trim()}</span>
                      </button>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-300">
                      <span className="text-slate-500">เป้าหมาย: </span>
                      {session.objective}
                    </p>

                    <div className="flex items-center gap-3 pt-1">
                      <span className="text-xs text-slate-400 whitespace-nowrap">
                        ความตึงเครียด · {tensionLabel}
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden max-w-xs">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${session.tension}%`,
                            backgroundColor:
                              session.tension >= 75
                                ? '#f43f5e'
                                : session.tension >= 45
                                  ? '#f59e0b'
                                  : '#38bdf8',
                          }}
                        />
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-300">
                        {session.tension}%
                      </span>
                    </div>
                  </div>
                </section>

                {/* Story Feed */}
                <section className="flex-1 space-y-4">
                  {session.messages.map((msg, idx) => {
                    const isPlayer = msg.sender === 'player';
                    const emo =
                      EMOTION_PROFILES[msg.emotion || 'neutral'] || EMOTION_PROFILES.neutral;
                    const prevMsg = idx > 0 ? session.messages[idx - 1] : null;
                    const canReroll =
                      !isPlayer &&
                      !msg.isOpeningLoading &&
                      Boolean(msg.snapshotId) &&
                      prevMsg?.sender === 'player';

                    if (isPlayer) {
                      const isEditing = editingFeedMsgId === msg.id;
                      return (
                        <div
                          key={msg.id}
                          className="animate-nl-entry ml-auto max-w-2xl rounded-2xl bg-[#1a1f33] border border-[#7c5cff]/35 px-4 py-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                            <span className="font-medium text-violet-200">
                              {session.world.protagonist.name}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono tabular-nums">
                                {msg.mode === 'ooc' ? 'OOC' : 'IC'} · จังหวะ {msg.turn}
                              </span>
                              {msg.snapshotId && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setEditingFeedMsgId(msg.id);
                                    setEditingFeedDraft(msg.text);
                                  }}
                                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white disabled:opacity-40"
                                  title="แก้ไขคำสั่งนี้และเล่นต่อใหม่"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>แก้ไข</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isEditing ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                handleEditPlayerTurn(msg, editingFeedDraft);
                              }}
                              className="space-y-2"
                            >
                              <input
                                type="text"
                                value={editingFeedDraft}
                                onChange={(e) => setEditingFeedDraft(e.target.value)}
                                className="w-full rounded-lg bg-[var(--nl-bg)] border border-white/15 px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-[#38bdf8]"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingFeedMsgId(null)}
                                  className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-slate-300"
                                >
                                  ยกเลิก
                                </button>
                                <button
                                  type="submit"
                                  disabled={isBusy || !editingFeedDraft.trim()}
                                  className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)] text-xs font-medium text-white disabled:opacity-50"
                                >
                                  บันทึก & เล่นต่อ
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="space-y-2">{renderFormattedStoryText(msg.text)}</div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <article
                        key={msg.id}
                        className="animate-nl-entry rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/8">
                          <div className="flex items-center gap-3 min-w-0">
                            <AnimePortrait
                              size="sm"
                              characterId={primaryCast ? primaryCast.id : 'protagonist'}
                              name={primaryCast ? primaryCast.name : session.world.protagonist.name}
                              appearance={
                                primaryCast
                                  ? primaryCast.appearance
                                  : session.world.protagonist.appearance
                              }
                              role={primaryCast ? primaryCast.role : session.world.protagonist.role}
                              gender={
                                primaryCast ? primaryCast.gender : session.world.protagonist.gender
                              }
                              mood={session.mood}
                              genre={session.world.genre}
                              voiceTone={
                                primaryCast
                                  ? primaryCast.voiceTone
                                  : session.world.protagonist.voiceTone
                              }
                              portraitUrl={
                                primaryCast
                                  ? primaryCast.portraitUrl
                                  : session.world.protagonist.portraitUrl
                              }
                              portraitAnimation={settings.portraitAnimation}
                              animatedLoop={settings.animationsEnabled}
                              emotionKey={emo.key}
                              tension={session.tension}
                              customImageUrl={
                                portraitImages[primaryCast ? primaryCast.id : 'protagonist']
                              }
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-white truncate">
                                {primaryCast ? primaryCast.name : 'ผู้บรรยาย'}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                <span className="font-mono tabular-nums">จังหวะ {msg.turn}</span>
                                <span aria-hidden="true">·</span>
                                <span style={{ color: emo.accentHex }}>{emo.label}</span>
                                {typeof msg.affinityDelta === 'number' && msg.affinityDelta !== 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={`font-mono tabular-nums ${
                                        msg.affinityDelta > 0 ? 'text-rose-300' : 'text-slate-400'
                                      }`}
                                    >
                                      ความสัมพันธ์ {msg.affinityDelta > 0 ? '+' : ''}
                                      {msg.affinityDelta}
                                    </span>
                                  </>
                                )}
                                {msg.scenarioTag && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{msg.scenarioTag}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {!msg.isOpeningLoading && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSpeakThai(msg)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0 transition-colors ${
                                  speakingMsgId === msg.id
                                    ? 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-[#38bdf8]'
                                    : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                                }`}
                                title="เสียงพากย์ภาษาไทย"
                              >
                                {speakingMsgId === msg.id ? (
                                  <VolumeX className="w-3.5 h-3.5" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                                <span>{speakingMsgId === msg.id ? 'หยุด' : 'พากย์ไทย'}</span>
                              </button>

                              {canReroll && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRerollMessage(msg)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 hover:text-white disabled:opacity-40 whitespace-nowrap"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  <span>สุ่มคำตอบใหม่</span>
                                </button>
                              )}

                              {msg.snapshotId && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRewindToSnapshot(msg.snapshotId!)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/40 text-xs text-slate-300 hover:text-rose-200 disabled:opacity-40 whitespace-nowrap"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>ย้อนจุดนี้</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="space-y-3">{renderFormattedStoryText(msg.text)}</div>
                      </article>
                    );
                  })}

                  {isGenerating && (
                    <article className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-secondary)]/35 p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 text-xs">
                        <span className="font-mono tabular-nums text-[var(--nl-secondary)]">
                          {streamStatusLabel || 'กำลังเขียนเนื้อเรื่อง...'} · {elapsedSeconds}s
                        </span>
                        <button
                          type="button"
                          onClick={handleCancelAi}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-xs font-medium text-rose-200 whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>ยกเลิก</span>
                        </button>
                      </div>
                      <div className="space-y-3">
                        {streamingText ? (
                          renderFormattedStoryText(streamingText)
                        ) : (
                          <p className="text-sm text-slate-400 italic">
                            {streamStatusLabel || 'กำลังเชื่อมต่อ AI เพื่อสานต่อเรื่องราว...'}
                          </p>
                        )}
                      </div>
                    </article>
                  )}

                  <div ref={storyEndRef} />
                </section>
              </>
            )}

                {/* Suggested Actions + Dice Check + Composer (Stage Only) */}
                <section className="md:sticky md:bottom-0 z-20 bg-[var(--nl-bg)]/95 backdrop-blur-md pt-3 pb-2 border-t border-[var(--nl-border)] space-y-3">
                  {session.storytellerPendingSetup && (
                    <StorytellerGenesisBar
                      value={storytellerDraft}
                      sfwFiltered={settings.contentFilter === 'sfw'}
                      disabled={isBusy}
                      onChange={setStorytellerDraft}
                    />
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">
                      {session.storytellerPendingSetup
                        ? 'ตัวอย่างแนวคิดเริ่มต้น (คลิกเพื่อเนรมิตโลกทันที หรือกดดินสอเพื่อปรับแก้)'
                        : 'ทางเลือกแนะนำพร้อมอารมณ์ตัวละคร'}
                    </span>
                    <div className="flex items-center gap-3">
                      {/* 1d20 Stat Check Quick Bar */}
                      <div className="flex items-center gap-1.5">
                        <select
                          value={diceStat}
                          onChange={(e) => setDiceStat(e.target.value as keyof RpgStats)}
                          aria-label="เลือกค่าสเตตัสสำหรับทอยเต๋า"
                          className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-[var(--nl-secondary)]"
                        >
                          <option value="str">STR ({session.rpg.stats.str})</option>
                          <option value="agi">AGI ({session.rpg.stats.agi})</option>
                          <option value="int">INT ({session.rpg.stats.int})</option>
                          <option value="cha">CHA ({session.rpg.stats.cha})</option>
                          <option value="lck">LCK ({session.rpg.stats.lck})</option>
                        </select>
                        <button
                          type="button"
                          disabled={isRollingDice || isBusy}
                          onClick={handleRollDiceCheck}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--nl-surface)] hover:bg-white/10 border border-white/15 text-xs text-slate-100 disabled:opacity-50 whitespace-nowrap ${
                            isRollingDice ? 'animate-nl-dice-tumble' : ''
                          }`}
                        >
                          <Dices className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
                          <span>ทอย 1d20</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isRefreshingSug || isBusy}
                        onClick={handleRefreshSuggestions}
                        className="inline-flex items-center gap-1 text-xs text-[var(--nl-secondary)] hover:text-white disabled:opacity-50 whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3 h-3 ${isRefreshingSug ? 'animate-spin' : ''}`} />
                        <span>สุ่มทางเลือกใหม่</span>
                      </button>
                    </div>
                  </div>

                  {lastDiceCheck && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--nl-surface)] border border-[var(--nl-secondary)]/40 text-xs">
                      <div className="flex items-center gap-2">
                        <Dices className="w-4 h-4 text-[var(--nl-secondary)] shrink-0" />
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            lastDiceCheck.isCritSuccess
                              ? 'text-amber-300'
                              : lastDiceCheck.isCritFail
                                ? 'text-rose-400'
                                : 'text-white'
                          }`}
                        >
                          {lastDiceCheck.label}
                        </span>
                        <span className="text-slate-400 hidden sm:inline">
                          · จะแนบผลเต๋าเข้ากับการกระทำถัดไป
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSendAction()}
                          className="px-2.5 py-1 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-white font-medium whitespace-nowrap"
                        >
                          ส่งผลเต๋าเลย
                        </button>
                        <button
                          type="button"
                          onClick={() => setLastDiceCheck(null)}
                          className="p-1 text-slate-400 hover:text-white"
                          aria-label="ล้างผลเต๋า"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {aiErrorBanner && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs">
                      <div className="flex items-start gap-2 text-rose-100">
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        <div className="leading-relaxed">
                          <div className="font-semibold text-rose-200">
                            เชื่อมต่อระบบ AI ฟรีไม่สำเร็จ {aiErrorBanner.status ? `(${aiErrorBanner.status})` : ''}
                          </div>
                          <div className="text-rose-100/90">{aiErrorBanner.message}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                        {aiErrorBanner.canRetry && retryActionRef.current && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              const fn = retryActionRef.current;
                              if (fn) fn();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-white font-medium whitespace-nowrap disabled:opacity-50"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>ลองใหม่</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('settings')}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-100 whitespace-nowrap"
                        >
                          ตั้งค่า
                        </button>
                        <button
                          type="button"
                          onClick={clearAiError}
                          className="p-1 text-rose-200/80 hover:text-white"
                          aria-label="ปิดแจ้งเตือน"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {(session.suggestedActions || []).map((sug, idx) => {
                      const toneProfile = EMOTION_PROFILES[sug.emotionTone] || EMOTION_PROFILES.neutral;
                      return (
                        <div
                          key={sug.id || idx}
                          className="rounded-xl bg-[var(--nl-surface)] hover:bg-[var(--nl-surface-elevated)] border border-white/10 hover:border-[var(--nl-accent)]/60 transition-colors flex flex-col justify-between p-2.5 gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <div
                              className="flex items-center gap-1.5 font-medium truncate"
                              style={{ color: toneProfile.accentHex }}
                            >
                              <span aria-hidden="true">{sug.emoji}</span>
                              <span className="truncate">{sug.emotionTag}</span>
                              {sug.linkedStat && (
                                <span className="font-mono text-slate-400">
                                  · {sug.linkedStat.toUpperCase()}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setInputText(sug.text)}
                              title="คัดลอกลงช่องพิมพ์เพื่อแก้ไขก่อนส่ง"
                              aria-label="แก้ไขในช่องพิมพ์"
                              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 shrink-0 disabled:opacity-40"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSendAction(sug.text)}
                            className="text-left text-xs text-slate-200 hover:text-white line-clamp-2 disabled:opacity-50"
                          >
                            {sug.text}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {isBusy && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-xl bg-[var(--nl-surface)] border border-white/12 text-xs">
                      <span className="font-mono tabular-nums text-[var(--nl-secondary)]">
                        {streamStatusLabel || 'กำลังประมวลผลคำสั่ง AI...'} · {elapsedSeconds}s
                      </span>
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        กดปุ่มยกเลิกด้านล่างได้ทุกเมื่อ
                      </span>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendAction();
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <div className="flex items-center p-1 rounded-xl bg-[var(--nl-surface)] border border-white/10 shrink-0 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setInputMode('ic')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          inputMode === 'ic'
                            ? 'bg-[var(--nl-accent)] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        IC · สวมบทบาท
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode('ooc')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          inputMode === 'ooc'
                            ? 'bg-[var(--nl-secondary)] text-slate-950'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        OOC · กำกับฉาก
                      </button>
                    </div>

                    <div className="flex-1 flex gap-2">
                      <input
                        type="text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        disabled={isBusy}
                        placeholder={
                          session.storytellerPendingSetup
                            ? 'พิมพ์เล่าโลก แนวเรื่อง ตัวตน พลัง และเหตุการณ์เปิดฉากที่อยากเล่นใน Storyteller Fantasy...'
                            : inputMode === 'ic'
                              ? `พิมพ์การกระทำหรือคำพูดของ ${session.world.protagonist.name}...`
                              : 'พิมพ์คำสั่งผู้กำกับเพื่อปรับเหตุการณ์ในเรื่อง...'
                        }
                        className="flex-1 rounded-xl bg-[var(--nl-surface)] border border-white/12 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[var(--nl-accent)] focus:outline-none disabled:opacity-50"
                      />
                      {isBusy ? (
                        <button
                          key="composer-cancel-btn"
                          type="button"
                          onClick={handleCancelAi}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-sm font-medium text-rose-100 whitespace-nowrap shrink-0 transition-colors"
                        >
                          <X className="w-4 h-4" />
                          <span>ยกเลิก</span>
                        </button>
                      ) : (
                        <button
                          key="composer-send-btn"
                          type="submit"
                          disabled={!inputText.trim() && !lastDiceCheck}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-sm font-medium text-white disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
                        >
                          <Send className="w-4 h-4" />
                          <span>{session.storytellerPendingSetup ? 'สร้างโลก & เปิดฉาก' : 'ส่ง'}</span>
                        </button>
                      )}
                    </div>
                  </form>
                </section>
              </>
            )}

            {storyTab === 'character' && (
              <div className="space-y-6 py-1">
            {/* Protagonist RPG Sheet */}
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <AnimePortrait
                    size="lg"
                    characterId="protagonist"
                    name={session.world.protagonist.name}
                    appearance={session.world.protagonist.appearance}
                    role={session.world.protagonist.role}
                    gender={session.world.protagonist.gender}
                    mood={session.world.protagonist.persona}
                    personality={session.world.protagonist.persona}
                    genre={session.world.genre}
                    voiceTone={session.world.protagonist.voiceTone}
                    portraitUrl={session.world.protagonist.portraitUrl}
                    portraitManifest={session.world.protagonist.portraitManifest}
                    animationProfileId={session.world.protagonist.animationProfileId}
                    portraitAnimation={settings.portraitAnimation}
                    emotionKey={session.protagonistEmotion || 'neutral'}
                    animatedLoop={settings.animationsEnabled}
                    isPainting={paintingPortraitKey === 'protagonist'}
                    onAiPaint={() => handleAiPaintPortrait('protagonist')}
                    customImageUrl={portraitImages['protagonist']}
                    onUploadImage={(dataUrl) =>
                      setPortraitImages((prev) => ({ ...prev, protagonist: dataUrl }))
                    }
                    onClearImage={() =>
                      setPortraitImages((prev) => {
                        const next = { ...prev };
                        delete next.protagonist;
                        return next;
                      })
                    }
                  />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-white">
                        {session.world.protagonist.name}
                      </h2>
                      <span className="text-xs text-slate-400">
                        · {session.world.protagonist.gender}
                      </span>
                      <span className="text-xs text-emerald-300">
                        · {session.world.protagonist.raceName || 'Human (มนุษย์)'}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[var(--nl-secondary)]">
                        · LV.{session.rpg.level}
                      </span>
                      <span
                        className="text-xs font-mono font-bold"
                        style={{ color: getOverallStatRank(session.rpg.stats).color }}
                      >
                        · Rank {getOverallStatRank(session.rpg.stats).rank} (Uncap)
                      </span>
                      {heroEvolvedNotice && (
                        <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-300">
                          · <TrendingUp className="w-3.5 h-3.5" /> พัฒนาตัวตนแล้ว
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-violet-300">{session.world.protagonist.role}</p>
                    <p className="text-xs text-slate-400">
                      รูปลักษณ์: {session.world.protagonist.appearance || 'ตามเนื้อเรื่อง'}
                    </p>
                    <p className="text-xs text-slate-400">
                      นิสัยที่ก่อตัว: {session.world.protagonist.personalityProfile?.summary || session.world.protagonist.persona}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1.5">
                      <label htmlFor="protagonist-voice-tone" className="text-xs text-slate-400">
                        โทนเสียงพูด:
                      </label>
                      <select
                        id="protagonist-voice-tone"
                        aria-label={`โทนเสียงของ ${session.world.protagonist.name}`}
                        value={normalizeVoiceToneId(session.world.protagonist.voiceTone)}
                        onChange={(e) =>
                          handleChangeProtagonistVoiceTone(e.target.value as VoiceToneId)
                        }
                        className="rounded-lg bg-[var(--nl-bg)] border border-white/15 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[var(--nl-secondary)]"
                      >
                        {VOICE_TONE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          handlePreviewVoiceTone(
                            normalizeVoiceToneId(session.world.protagonist.voiceTone),
                            session.world.protagonist.name,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 text-xs text-slate-200 whitespace-nowrap transition-colors"
                      >
                        <Volume2 className="w-3 h-3 text-[var(--nl-secondary)]" />
                        <span>ฟังตัวอย่าง</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-start sm:items-end gap-2 self-start sm:self-center">
                  <button
                    type="button"
                    disabled={paintingPortraitKey !== null}
                    onClick={() => handleAiPaintPortrait('protagonist')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Paintbrush
                      className={`w-3.5 h-3.5 ${paintingPortraitKey === 'protagonist' ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {paintingPortraitKey === 'protagonist' ? 'กำลังวาดภาพ...' : 'วาดโปรไฟล์อนิเมะ AI'}
                    </span>
                  </button>
                  <p className="text-[11px] text-slate-400 sm:text-right max-w-[230px]">
                    ฟื้นฟู HP/MP ผ่านการตัดสินใจในแชท (นอนพัก, ทำสมาธิ, ดื่มน้ำยา, เวทย์รักษา)
                  </p>
                </div>
              </div>

              {/* Vitals & Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">HP</span>
                    <span className="font-mono tabular-nums text-emerald-300">
                      {session.rpg.hp} / {session.rpg.maxHp}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{
                        width: `${Math.round((session.rpg.hp / Math.max(1, session.rpg.maxHp)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">MP</span>
                    <span className="font-mono tabular-nums text-sky-300">
                      {session.rpg.mp} / {session.rpg.maxMp}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-sky-500 rounded-full"
                      style={{
                        width: `${Math.round((session.rpg.mp / Math.max(1, session.rpg.maxMp)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">XP</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      {session.rpg.xp} / {session.rpg.xpToNext}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{
                        width: `${Math.round((session.rpg.xp / Math.max(1, session.rpg.xpToNext)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {(session.rpg.unspentPoints || 0) > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/35 text-amber-200">
                  <span>
                    แต้มจาก Level Up! อัปเกรดสเตตัสได้ไม่จำกัด (+1 / +5 / +10) ควบคู่กับ Stat Mastery จากการใช้งานจริง
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    คงเหลือ {session.rpg.unspentPoints} แต้ม
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                {(
                  [
                    ['str', 'STR', session.rpg.stats.str],
                    ['agi', 'AGI', session.rpg.stats.agi],
                    ['int', 'INT', session.rpg.stats.int],
                    ['cha', 'CHA', session.rpg.stats.cha],
                    ['lck', 'LCK', session.rpg.stats.lck],
                  ] as const
                ).map(([statKey, label, val]) => {
                  const unspent = session.rpg.unspentPoints || 0;
                  const mastery = normalizeStatMastery(session.rpg.statMastery)[statKey];
                  return (
                    <div
                      key={label}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/10 py-2.5 px-2.5 text-center space-y-1.5"
                    >
                      <div className="flex items-center justify-center gap-1 text-[11px] font-mono text-slate-400">
                        <span>{label}</span>
                        <span>·</span>
                        <span className="text-[var(--nl-secondary)]">{getStatRank(val)}</span>
                      </div>
                      <div className="text-base font-semibold font-mono tabular-nums text-white">
                        {val}
                      </div>
                      {/* Usage-based Stat Mastery Bar */}
                      <div className="space-y-1 text-left pt-0.5">
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                          <span>ฝึกฝน</span>
                          <span className="text-sky-300">{mastery.progress}%</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-sky-400 rounded-full transition-all duration-300"
                            style={{ width: `${mastery.progress}%` }}
                          />
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-500 text-center">
                          ใช้ {mastery.totalUses} ครั้ง
                        </div>
                        {mastery.lastReason && (
                          <div
                            className="text-[10px] text-slate-400 truncate text-center"
                            title={mastery.lastReason}
                          >
                            {mastery.lastReason}
                          </div>
                        )}
                      </div>
                      {unspent > 0 && (
                        <div className="flex items-center justify-center gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleAllocateStat(statKey, 1)}
                            className="flex-1 py-1 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-[11px] font-mono font-medium text-white transition-colors"
                          >
                            +1
                          </button>
                          {unspent >= 5 && (
                            <button
                              type="button"
                              onClick={() => handleAllocateStat(statKey, 5)}
                              className="px-1.5 py-1 rounded-lg bg-white/10 hover:bg-[var(--nl-accent)] text-[11px] font-mono text-slate-200 transition-colors"
                            >
                              +5
                            </button>
                          )}
                          {unspent >= 10 && (
                            <button
                              type="button"
                              onClick={() => handleAllocateStat(statKey, 10)}
                              className="px-1.5 py-1 rounded-lg bg-white/10 hover:bg-[var(--nl-accent)] text-[11px] font-mono text-slate-200 transition-colors"
                            >
                              +10
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Dynamic Personality & Race Codex */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-white/10">
                {/* Dynamic Personality Profile */}
                <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-white">
                      นิสัยที่ก่อตัวจากการกระทำ (Dynamic Personality)
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-violet-300">
                      {(session.world.protagonist.personalityProfile?.traits || []).length} ลักษณะ
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {session.world.protagonist.personalityProfile?.summary ||
                      session.world.protagonist.persona}
                  </p>
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {(
                      [
                        ['bold', 'กล้าลุย'],
                        ['cautious', 'รอบคอบ'],
                        ['empathetic', 'เห็นใจ'],
                        ['cunning', 'เจ้าแผนการ'],
                        ['curious', 'อยากรู้'],
                      ] as const
                    ).map(([tKey, tLabel]) => {
                      const tVal =
                        session.world.protagonist.personalityProfile?.tendencies?.[tKey] ?? 50;
                      return (
                        <div key={tKey} className="space-y-1 text-center">
                          <div className="text-[10px] text-slate-400 truncate">{tLabel}</div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-violet-400 rounded-full transition-all duration-300"
                              style={{ width: `${tVal}%` }}
                            />
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-300">
                            {tVal}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {(session.world.protagonist.personalityProfile?.traits || []).length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      ยังไม่มีลักษณะนิสัยตายตัว — ระบบจะค่อยๆ สะสมนิสัยจากการตัดสินใจและการพูดคุยในแชท
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {(session.world.protagonist.personalityProfile?.traits || []).map((tr) => (
                        <div
                          key={tr.id}
                          className="rounded-lg bg-[var(--nl-surface)] border border-white/8 px-3 py-2 space-y-0.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-white">{tr.label}</span>
                            <span className="font-mono tabular-nums text-violet-300">
                              {tr.intensity}% · จังหวะ {tr.lastUpdatedTurn}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">{tr.sourceDecision}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Race Codex */}
                <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-white">
                      สารานุกรมเผ่าพันธุ์ที่รู้จัก (Race Codex)
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-emerald-300">
                      {(session.races || []).length} เผ่าพันธุ์
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    เผ่าพันธุ์ใหม่จะเพิ่มขึ้นแบบ Dynamic เมื่อได้ยินเรื่องเล่า อ่านตำรา ศึกษาโบราณวัตถุ หรือพบเจอด้วยตนเอง
                  </p>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {(session.races || []).map((race) => (
                      <div
                        key={race.id}
                        className="rounded-lg bg-[var(--nl-surface)] border border-white/8 p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-white">{race.name}</span>
                          <span className="font-mono tabular-nums text-[11px] text-emerald-300">
                            ระดับความรู้ {race.knowledgeDepth}/3
                          </span>
                        </div>
                        <div className="text-[11px] text-sky-300">
                          แหล่งที่มา: {getRaceDiscoverySourceLabel(race.discoverySource)} ·{' '}
                          {race.discoveryDetail}
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{race.summary}</p>
                        <div className="text-[11px] text-amber-200/90">
                          จุดเด่น: {race.racialBonuses}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          วัฒนธรรม: {race.culturalNotes}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Skills, Items, Quests */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-3 border-t border-white/10">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-300">สกิล (คลิกเพื่อใช้งาน)</h3>
                  <div className="space-y-2">
                    {session.rpg.skills.map((skill) => (
                      <button
                        key={skill.id}
                        type="button"
                        onClick={() => {
                          setStoryTab('stage');
                          handleSendAction(`*ใช้สกิล "${skill.name}"*`);
                        }}
                        className="w-full text-left rounded-xl bg-[var(--nl-bg)] hover:bg-white/5 border border-white/10 p-3 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2 text-xs font-semibold text-white">
                          <span className="leading-snug">{skill.name}</span>
                          <span className="font-mono tabular-nums text-sky-300 shrink-0 whitespace-nowrap">
                            <span className="text-amber-300 mr-1.5">
                              {skill.evolutionStage || skill.tier || 'Basic'} · M.Lv.{skill.masteryLevel || 1} ·
                            </span>
                            {skill.mpCost} MP
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{skill.description}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Slot-Limited Inventory + Bag Upgrade Link */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <Backpack className="w-3.5 h-3.5 text-amber-300" />
                      <span>สัมภาระ</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        ({session.items.length}/{session.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStoryTab('economy_politics')}
                      className="text-[11px] text-[var(--nl-secondary)] hover:underline whitespace-nowrap shrink-0"
                    >
                      ซื้อกระเป๋าเพิ่มช่อง →
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    กระเป๋าปัจจุบัน: {session.rpg.equippedBagName || 'กระเป๋าผ้าเริ่มต้น'}
                  </p>
                  <div className="space-y-1.5">
                    {session.items.length === 0 ? (
                      <p className="text-xs text-slate-500">ไม่มีไอเทมในกระเป๋า</p>
                    ) : (
                      session.items.map((item, idx) => (
                        <div
                          key={`${item}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--nl-bg)] border border-white/10 px-3 py-2 text-xs text-slate-200"
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUseInventoryItem(item)}
                            className="flex-1 text-left truncate hover:text-[var(--nl-secondary)] disabled:opacity-50 transition-colors"
                          >
                            {item}
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUseInventoryItem(item)}
                              className="px-2 py-0.5 rounded bg-white/8 hover:bg-[var(--nl-accent)] text-[11px] text-[var(--nl-secondary)] hover:text-white disabled:opacity-50 whitespace-nowrap transition-colors"
                            >
                              ใช้
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDiscardItem(idx)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 disabled:opacity-50 transition-colors"
                              title={`ทิ้ง ${item}`}
                              aria-label={`ทิ้ง ${item}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Overhauled Dynamic Quests */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-300">
                      เควสและเป้าหมาย ({session.rpg.quests.length})
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['all', 'ทั้งหมด'],
                        ['personal', 'ส่วนตัว'],
                        ['npc_request', 'คำขอตัวละคร'],
                        ['world_event', 'เหตุการณ์โลก'],
                      ] as const
                    ).map(([catKey, catLabel]) => (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => setQuestCategoryFilter(catKey)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                          questCategoryFilter === catKey
                            ? 'bg-[var(--nl-accent)] text-white'
                            : 'bg-[var(--nl-bg)] text-slate-400 hover:text-slate-200 border border-white/10'
                        }`}
                      >
                        {catLabel}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {session.rpg.quests
                      .filter(
                        (q) =>
                          questCategoryFilter === 'all' ||
                          (q.category || 'personal') === questCategoryFilter,
                      )
                      .map((q) => {
                        const normQ = normalizeQuestEntry(q, session.turn);
                        const catName =
                          normQ.category === 'npc_request'
                            ? 'คำขอตัวละคร'
                            : normQ.category === 'world_event'
                              ? 'เหตุการณ์โลก'
                              : 'เป้าหมายส่วนตัว';
                        return (
                          <div
                            key={normQ.id}
                            className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 text-xs space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-[11px] text-slate-400">
                                  {catName}
                                  {normQ.giverNpcName ? ` · จาก ${normQ.giverNpcName}` : ''}
                                </div>
                                <div
                                  className={`font-semibold ${
                                    normQ.status === 'completed'
                                      ? 'line-through text-slate-400'
                                      : normQ.status === 'failed'
                                        ? 'text-rose-400'
                                        : 'text-white'
                                  }`}
                                >
                                  {normQ.title}
                                </div>
                              </div>
                              <span
                                className={`font-mono tabular-nums text-[11px] shrink-0 whitespace-nowrap ${
                                  normQ.status === 'completed'
                                    ? 'text-emerald-400'
                                    : normQ.status === 'failed'
                                      ? 'text-rose-400'
                                      : 'text-amber-300'
                                }`}
                              >
                                {normQ.status === 'completed'
                                  ? 'สำเร็จ 100%'
                                  : normQ.status === 'failed'
                                    ? 'ล้มเหลว'
                                    : `${normQ.progressPercent ?? 0}%`}
                              </span>
                            </div>

                            {normQ.description && (
                              <p className="text-[11px] text-slate-300 leading-relaxed">
                                {normQ.description}
                              </p>
                            )}

                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  normQ.status === 'completed'
                                    ? 'bg-emerald-400'
                                    : normQ.status === 'failed'
                                      ? 'bg-rose-500'
                                      : 'bg-amber-400'
                                }`}
                                style={{ width: `${normQ.progressPercent ?? 0}%` }}
                              />
                            </div>

                            {normQ.milestones && normQ.milestones.length > 0 && (
                              <ul className="space-y-1 pt-0.5">
                                {normQ.milestones.map((ms) => (
                                  <li
                                    key={ms.id}
                                    className={`flex items-start gap-1.5 text-[11px] ${
                                      ms.done ? 'text-emerald-300 line-through' : 'text-slate-300'
                                    }`}
                                  >
                                    {ms.done ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                                    ) : (
                                      <Circle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500" />
                                    )}
                                    <span>{ms.label}</span>
                                  </li>
                                ))}
                              </ul>
                            )}

                            {normQ.rewardSummary && (
                              <div className="text-[11px] text-sky-300">
                                รางวัล: {normQ.rewardSummary}
                              </div>
                            )}
                            {normQ.lastUpdateNote && (
                              <div className="text-[11px] text-slate-400 border-t border-white/8 pt-1">
                                อัปเดตล่าสุด: {normQ.lastUpdateNote}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            </section>

            <SystemFusionPanel
              session={session}
              dungeonMindEnabled={settings.dungeonMindEnabled}
              onToggleDungeonMind={() =>
                setSettings((prev) => ({ ...prev, dungeonMindEnabled: !prev.dungeonMindEnabled }))
              }
              onSelectTitle={handleSelectTitle}
              onFuseSkills={handleFuseSkills}
              onTrainSkill={handleTrainSkill}
              onEvolveSkill={handleEvolveSkill}
              onOpenAchievements={() => setStoryTab('achievements')}
            />

            {/* Harem Roster & Bond Matrix */}
            {(session.harem?.enabled ||
              session.cast.some((c) => c.haremStatus && c.haremStatus !== 'none')) && (
              <section className="rounded-2xl bg-[var(--nl-surface)] border border-pink-400/35 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Heart className="w-4 h-4 text-pink-400" />
                      <span>Harem Roster & Bond Matrix (เครือข่ายสายสัมพันธ์ฮาเร็ม)</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      ความกลมเกลียวของกลุ่ม{' '}
                      <span className="font-mono tabular-nums text-pink-300">
                        {session.harem?.harmony ?? 75}%
                      </span>
                      {' · '}
                      โทน:{' '}
                      {session.harem?.tone === 'adult'
                        ? 'ผู้ใหญ่ 18+'
                        : session.harem?.tone === 'dramatic'
                          ? 'ดราม่า & หึงหวง'
                          : 'โรแมนติกอนิเมะ'}
                      {session.harem?.recentJealousyNote ? ` · ${session.harem.recentJealousyNote}` : ''}
                    </p>
                  </div>

                  {session.cast.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setStoryTab('stage');
                          void handleSendAction(
                            '*จัดฉากสนทนารวมกลุ่มกับสมาชิกฮาเร็มทั้งหมดและสร้างความกลมเกลียวในทีม*',
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-pink-500/20 hover:bg-pink-500/30 border border-pink-400/45 text-xs font-medium text-pink-100 disabled:opacity-45"
                      >
                        ฉากสนทนารวมกลุ่ม
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setStoryTab('stage');
                          void handleSendAction(
                            '*ใช้เวลาพักแรมและสานสัมพันธ์ยามค่ำคืนกับสมาชิกฮาเร็มอย่างใกล้ชิด*',
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)]/25 hover:bg-[var(--nl-accent)]/40 border border-[var(--nl-accent)]/50 text-xs font-medium text-white disabled:opacity-45"
                      >
                        ฉากสานสัมพันธ์ยามค่ำคืน
                      </button>
                    </div>
                  )}
                </div>

                {session.cast.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    เริ่มต้นแบบฉายเดี่ยว · สมาชิกฮาเร็มจะค่อยๆ ปรากฏตัวและเปิดใจเข้าร่วมระหว่างการผจญภัย
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {session.cast.map((member) => {
                      const enrichedMember = enrichCastMember(member, {
                        mapNodes: session.map?.nodes,
                        factions: session.politics?.factions,
                        currentNodeId: session.map?.currentNodeId,
                        timeOfDay: session.worldClock?.timeOfDay,
                      });
                      const archSpec = getHeroineArchetypeSpec(member.haremArchetype);
                      const statusLabel = getHaremStatusLabelThai(member.haremStatus);
                      const rom = enrichedMember.relationshipDimensions?.romanticInterest ?? 0;
                      const jealousy = member.jealousy ?? 0;
                      const isSpotlight = primaryCast?.id === member.id;
                      const canManualInvite =
                        (!member.haremStatus ||
                          member.haremStatus === 'none' ||
                          member.haremStatus === 'candidate') &&
                        member.affinity >= 45;

                      return (
                        <div
                          key={`harem-${member.id}`}
                          className={`rounded-xl bg-[var(--nl-bg)] border p-3.5 space-y-2.5 ${
                            isSpotlight ? 'border-pink-400/60' : 'border-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {member.name}{' '}
                                <span className="font-normal text-pink-300">
                                  · {statusLabel}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {archSpec ? archSpec.shortLabel : member.role} · {member.mood}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setSession((prev) =>
                                    switchSpotlightCharacterInSession(prev, member.id),
                                  );
                                  showToast(`โฟกัส ${member.name} บนเวทีแล้ว`, 'info');
                                }}
                                className={`px-2 py-1 rounded-lg text-[11px] border transition-colors ${
                                  isSpotlight
                                    ? 'bg-pink-500/25 border-pink-400 text-white font-medium'
                                    : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                                }`}
                              >
                                {isSpotlight ? 'กำลังโฟกัส' : 'โฟกัสบนเวที'}
                              </button>
                              {canManualInvite && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSession((prev) => ({
                                      ...prev,
                                      harem: {
                                        enabled: true,
                                        tone: prev.harem?.tone || 'romantic',
                                        harmony: prev.harem?.harmony ?? 75,
                                        recentJealousyNote: prev.harem?.recentJealousyNote,
                                      },
                                      cast: prev.cast.map((c) =>
                                        c.id === member.id
                                          ? {
                                              ...c,
                                              haremStatus: 'member',
                                              haremJoinedTurn: c.haremJoinedTurn || prev.turn,
                                            }
                                          : c,
                                      ),
                                      memories: [
                                        ...prev.memories,
                                        `${member.name} ตอบรับคำชวนเข้าร่วมสายสัมพันธ์ฮาเร็มของคุณ`,
                                      ],
                                    }));
                                    showToast(`เชิญ ${member.name} เข้าสู่ฮาเร็มแล้ว`, 'success');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-[11px] text-rose-100"
                                >
                                  เชิญเข้าฮาเร็ม
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-[10px] font-mono tabular-nums">
                            <div>
                              <div className="flex justify-between text-slate-400">
                                <span>ผูกพัน</span>
                                <span className="text-sky-300">{member.affinity}%</span>
                              </div>
                              <div className="mt-0.5 h-1 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full bg-sky-400"
                                  style={{ width: `${member.affinity}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between text-slate-400">
                                <span>หวั่นไหว</span>
                                <span className="text-pink-300">{rom}%</span>
                              </div>
                              <div className="mt-0.5 h-1 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full bg-pink-400"
                                  style={{ width: `${rom}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between text-slate-400">
                                <span>หึงหวง</span>
                                <span className="text-rose-300">{jealousy}%</span>
                              </div>
                              <div className="mt-0.5 h-1 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full bg-rose-500"
                                  style={{ width: `${jealousy}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Cast Directory & Progressive NPC Knowledge Discovery */}
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-400" />
                  <span>ตัวละครที่พบในเรื่อง & ข้อมูลเชิงลึก ({session.cast.length})</span>
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {!session.harem?.enabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setSession((prev) => ({
                          ...prev,
                          harem: {
                            enabled: true,
                            tone: prev.world.haremConfig?.tone || 'romantic',
                            harmony: 75,
                          },
                          world: {
                            ...prev.world,
                            haremConfig: normalizeHaremConfig(prev.world.haremConfig, true),
                          },
                        }));
                        showToast('เปิดใช้งานระบบฮาเร็มแบบสะสมในรอบเล่นนี้แล้ว', 'success');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 border border-pink-400/40 text-[11px] text-pink-200"
                    >
                      + เปิดระบบฮาเร็มระหว่างเล่น
                    </button>
                  )}
                  <span className="text-xs text-slate-400">
                    ข้อมูลลับและสเตตัสจะค่อยๆ เปิดเผยผ่านการสนทนาและความสัมพันธ์
                  </span>
                </div>
              </div>

              {session.cast.length === 0 ? (
                <p className="text-xs text-slate-400">
                  ขณะนี้คุณกำลังเดินทางแบบฉายเดี่ยว ตัวละครใหม่จะถูกสร้างโปรไฟล์อัตโนมัติเมื่อพบเจอในเนื้อเรื่อง
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {session.cast.map((char) => {
                    const enrichedChar = enrichCastMember(char, {
                      mapNodes: session.map?.nodes,
                      factions: session.politics?.factions,
                      currentNodeId: session.map?.currentNodeId,
                      timeOfDay: session.worldClock?.timeOfDay,
                    });
                    const aff = typeof char.affinity === 'number' ? char.affinity : 35;
                    const tier = char.relationshipTier || getRelationshipTier(aff);
                    const kp = char.knowledgeProfile;
                    const known = new Set(kp?.knownFields || ['name', 'appearance']);
                    const knowledgePct = kp ? kp.knowledgePercent : 22;
                    const barColor =
                      aff >= 80
                        ? '#f43f5e'
                        : aff >= 60
                          ? '#a78bfa'
                          : aff >= 40
                            ? '#38bdf8'
                            : '#94a3b8';

                    return (
                      <div
                        key={char.id}
                        className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3"
                      >
                        <div className="flex items-start gap-3.5">
                          <AnimePortrait
                            size="md"
                            characterId={char.id}
                            name={char.name}
                            appearance={char.appearance}
                            role={known.has('role') ? char.role : 'ตัวละครที่เพิ่งพบ'}
                            gender={char.gender}
                            mood={char.mood}
                            personality={char.stance}
                            genre={session.world.genre}
                            voiceTone={char.voiceTone}
                            portraitUrl={char.portraitUrl}
                            portraitManifest={char.portraitManifest}
                            animationProfileId={char.animationProfileId}
                            portraitAnimation={settings.portraitAnimation}
                            emotionKey={char.currentEmotion || (char.isPrimary ? latestNarratorMsg?.emotion : 'neutral')}
                            animatedLoop={settings.animationsEnabled}
                            tension={session.tension}
                            affinity={aff}
                            relationshipTier={tier}
                            isPainting={paintingPortraitKey === char.id}
                            onAiPaint={() => handleAiPaintPortrait(char.id)}
                            customImageUrl={portraitImages[char.id]}
                            onUploadImage={(dataUrl) =>
                              setPortraitImages((prev) => ({ ...prev, [char.id]: dataUrl }))
                            }
                            onClearImage={() =>
                              setPortraitImages((prev) => {
                                const next = { ...prev };
                                delete next[char.id];
                                return next;
                              })
                            }
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm font-semibold text-white">
                                {char.name}{' '}
                                <span className="text-xs font-normal text-slate-400">
                                  · {char.gender}
                                </span>
                                {known.has('race') && char.raceName && (
                                  <span className="text-xs font-normal text-emerald-300">
                                    {' '}
                                    · {char.raceName}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={paintingPortraitKey !== null}
                                onClick={() => handleAiPaintPortrait(char.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-[var(--nl-accent)] border border-white/10 text-[11px] text-slate-200 hover:text-white disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
                              >
                                <Paintbrush
                                  className={`w-3 h-3 ${paintingPortraitKey === char.id ? 'animate-spin' : ''}`}
                                />
                                <span>{paintingPortraitKey === char.id ? 'กำลังวาด...' : 'วาด AI'}</span>
                              </button>
                            </div>
                            <div className="text-xs text-[var(--nl-secondary)]">
                              {known.has('role') ? (
                                char.role
                              ) : (
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <Lock className="w-3 h-3" /> บทบาทแท้จริงยังไม่เปิดเผย
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="text-amber-300">อารมณ์: {char.mood}</span>
                              {char.stance && (
                                <span className="text-slate-400">· จุดยืน: {char.stance}</span>
                              )}
                            </div>
                            {char.appearance && (
                              <p className="text-xs text-slate-400">{char.appearance}</p>
                            )}

                            {/* Progressive Knowledge Bar */}
                            <div className="pt-1 space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-400">ความเข้าใจในตัวตน (Intel)</span>
                                <span className="font-mono tabular-nums text-sky-300">
                                  รู้จัก {knowledgePct}%
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full bg-sky-400 rounded-full transition-all duration-300"
                                  style={{ width: `${knowledgePct}%` }}
                                />
                              </div>
                            </div>

                            {/* Progressive Revealed Details */}
                            <div className="space-y-1.5 pt-1 text-[11px]">
                              {known.has('traits') && (kp?.revealedTraits?.length || char.personalityTraits?.length) ? (
                                <div className="text-slate-300">
                                  นิสัย:{' '}
                                  <span className="text-violet-300">
                                    {(kp?.revealedTraits?.length ? kp.revealedTraits : char.personalityTraits || []).join(' · ')}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1 text-slate-500">
                                  <Lock className="w-3 h-3" /> นิสัยลึกๆ: ยังไม่ทราบ — สนทนาเพื่อเรียนรู้
                                </div>
                              )}

                              {known.has('skills') && (kp?.revealedSkills?.length || char.skills?.length) ? (
                                <div className="text-slate-300">
                                  สกิล:{' '}
                                  <span className="text-sky-300">
                                    {(kp?.revealedSkills?.length
                                      ? kp.revealedSkills
                                      : (char.skills || []).map((s) => s.name)
                                    ).join(' · ')}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1 text-slate-500">
                                  <Lock className="w-3 h-3" /> สกิลเฉพาะตัว: ยังไม่เปิดเผย
                                </div>
                              )}

                              {known.has('stats') && char.stats ? (
                                <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-300">
                                  <span>STR {char.stats.str}</span>
                                  <span>· AGI {char.stats.agi}</span>
                                  <span>· INT {char.stats.int}</span>
                                  <span>· CHA {char.stats.cha}</span>
                                  <span>· LCK {char.stats.lck}</span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1 text-slate-500">
                                  <Lock className="w-3 h-3" /> ค่าพลัง (Stats): ประเมินไม่ได้จนกว่าจะสนิทหรือประมือ
                                </div>
                              )}

                              {known.has('backstory') && (kp?.revealedBackstory || char.backstory) ? (
                                <p className="text-slate-300">
                                  ภูมิหลัง: {kp?.revealedBackstory || char.backstory}
                                </p>
                              ) : null}

                              {known.has('secret') && (kp?.revealedSecret || char.secret) ? (
                                <p className="text-rose-300/90">
                                  ความลับเบื้องหลัง: {kp?.revealedSecret || char.secret}
                                </p>
                              ) : (
                                <p className="flex items-center gap-1 text-slate-500">
                                  <Lock className="w-3 h-3" /> ความลับเบื้องหลัง: ยังถูกซ่อนไว้
                                </p>
                              )}
                            </div>

                            {/* Voice Tone Control */}
                            <div className="pt-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <label
                                  htmlFor={`cast-tone-${char.id}`}
                                  className="text-[11px] text-slate-400"
                                >
                                  โทนเสียงพูด:
                                </label>
                                <select
                                  id={`cast-tone-${char.id}`}
                                  aria-label={`โทนเสียงของ ${char.name}`}
                                  value={normalizeVoiceToneId(char.voiceTone)}
                                  onChange={(e) =>
                                    handleChangeCastVoiceTone(
                                      char.id,
                                      e.target.value as VoiceToneId,
                                    )
                                  }
                                  className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2 py-1 text-xs text-white focus:outline-none focus:border-[var(--nl-secondary)]"
                                >
                                  {VOICE_TONE_OPTIONS.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePreviewVoiceTone(
                                      normalizeVoiceToneId(char.voiceTone),
                                      char.name,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 whitespace-nowrap transition-colors"
                                >
                                  <Volume2 className="w-3 h-3 text-[var(--nl-secondary)]" />
                                  <span>ทดสอบเสียง</span>
                                </button>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                {getVoiceToneProfile(char.voiceTone).description}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Affinity Bar */}
                        <div className="space-y-1.5 pt-2 border-t border-white/8">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-300">ระดับความสัมพันธ์: {tier}</span>
                            <span className="font-mono tabular-nums text-rose-300">{aff}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${aff}%`, backgroundColor: barColor }}
                            />
                          </div>
                        </div>

                        {/* Living NPC Schedule, Goal & Character Mode Shortcut */}
                        <div className="rounded-lg border border-white/10 bg-[var(--nl-surface)] p-2.5 space-y-1.5 text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-amber-300 font-medium">
                              กิจวัตร: {enrichedChar.currentActivity}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCharModeId(char.id);
                                setStoryTab('character_mode');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--nl-accent)]/20 hover:bg-[var(--nl-accent)] border border-[var(--nl-accent)]/40 px-2.5 py-1 text-[11px] font-medium text-white transition-colors"
                            >
                              <Heart className="w-3 h-3" />
                              <span>คุยส่วนตัว (Character Mode)</span>
                            </button>
                          </div>
                          <div className="text-slate-300">
                            เป้าหมาย: {enrichedChar.goals?.shortTerm} · มุมมอง: {enrichedChar.opinionAboutPlayer}
                          </div>
                          {enrichedChar.relationshipDimensions && (
                            <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-400">
                              <span>ไว้ใจ {enrichedChar.relationshipDimensions.trust}</span>
                              <span>· นับถือ {enrichedChar.relationshipDimensions.respect}</span>
                              <span>· มิตรภาพ {enrichedChar.relationshipDimensions.friendship}</span>
                              <span>· ระแวง {enrichedChar.relationshipDimensions.suspicion}</span>
                              <span>· ความจำ {(enrichedChar.characterMemories || []).length}</span>
                            </div>
                          )}
                        </div>

                        {/* Trust Notes */}
                        {Array.isArray(char.trustNotes) && char.trustNotes.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <div className="text-[11px] text-slate-500">ความทรงจำร่วมกัน</div>
                            <ul className="space-y-1">
                              {char.trustNotes.slice(-3).map((note, nIdx) => (
                                <li key={nIdx} className="text-xs text-slate-300">
                                  · {note}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Detailed Affinity Progression Log */}
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-[#38bdf8]" />
                    <span>ประวัติการเปลี่ยนแปลงความสัมพันธ์</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    บันทึกทุกเหตุการณ์และจังหวะที่ความรู้สึกของตัวละครเปลี่ยนแปลงตลอดเรื่อง
                  </p>
                </div>

                {session.cast.length > 1 && (
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--nl-bg)] border border-white/10 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setAffinityFilterCharId('all')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                        affinityFilterCharId === 'all'
                          ? 'bg-[var(--nl-accent)] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      ทั้งหมด
                    </button>
                    {session.cast.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setAffinityFilterCharId(c.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                          affinityFilterCharId === c.id
                            ? 'bg-[var(--nl-accent)] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {(() => {
                const filteredHistory = (session.affinityHistory || [])
                  .filter(
                    (entry) =>
                      affinityFilterCharId === 'all' || entry.characterId === affinityFilterCharId,
                  )
                  .slice()
                  .reverse();

                if (filteredHistory.length === 0) {
                  return (
                    <p className="text-xs text-slate-400 py-3">
                      ยังไม่มีประวัติการเปลี่ยนแปลงความสัมพันธ์ — พูดคุยหรือตัดสินใจในเนื้อเรื่องเพื่อดูพัฒนาการที่นี่
                    </p>
                  );
                }

                return (
                  <div className="divide-y divide-white/8 border-t border-white/8 max-h-96 overflow-y-auto pr-1">
                    {filteredHistory.map((entry) => {
                      const isPositive = entry.delta > 0;
                      const isNegative = entry.delta < 0;
                      return (
                        <div
                          key={entry.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                              <span className="font-mono tabular-nums text-[#38bdf8]">
                                จังหวะ {entry.turn}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                ARC {entry.arcNumber} EP.{entry.episodeNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-white">{entry.characterName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-300">{entry.tier}</span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                              {entry.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center text-xs font-mono tabular-nums">
                            <span
                              className={
                                isPositive
                                  ? 'text-emerald-300'
                                  : isNegative
                                    ? 'text-rose-400'
                                    : 'text-slate-400'
                              }
                            >
                              {isPositive
                                ? `เพิ่มขึ้น +${entry.delta}%`
                                : isNegative
                                  ? `ลดลง ${entry.delta}%`
                                  : 'เริ่มต้น'}
                            </span>
                            <span className="text-slate-400">
                              {entry.delta === 0
                                ? `${entry.newAffinity}%`
                                : `${entry.previousAffinity}% → ${entry.newAffinity}%`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </section>
              </div>
            )}

            {storyTab === 'map' && (
              <div className="space-y-6 py-1">
            {/* Episode Archive */}
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Film className="w-4 h-4 text-[#7c5cff]" />
                    <span>คลังตอนที่จบแล้ว (Episode Archive)</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ปัจจุบัน: ARC {session.arcNumber} · EP.{session.episodeNumber} (จังหวะ{' '}
                    {session.turnsInEpisode}/5)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!hasPlayedTurns || isBusy}
                  onClick={handleTriggerEpisodeRecap}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[#38bdf8]/40 text-xs font-medium text-[#38bdf8] disabled:opacity-40"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>สรุป Episode ปัจจุบัน</span>
                </button>
              </div>

              {session.episodeArchive.length === 0 ? (
                <p className="text-xs text-slate-400">
                  ยังไม่มีตอนที่จบสมบูรณ์ กด "จบตอน & สรุป Recap" ในหน้าเล่นเรื่องเพื่อบันทึกสรุปตอนและขึ้น Episode ใหม่
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {session.episodeArchive.map((ep) => (
                    <div
                      key={ep.id}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono tabular-nums text-[#38bdf8]">
                          ARC {ep.arcNumber} · EP.{ep.episodeNumber}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          ถึงจังหวะ {ep.completedAtTurn}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-white">{ep.title}</h3>
                      <ul className="space-y-1 text-xs text-slate-300">
                        {ep.recapBullets.map((b, bIdx) => (
                          <li key={bIdx}>· {b}</li>
                        ))}
                      </ul>
                      {ep.affinityHighlight && (
                        <div className="text-xs text-rose-300 pt-1 border-t border-white/8">
                          ความสัมพันธ์: {ep.affinityHighlight}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Interactive World Map Overhaul */}
            <WorldMapAtlas
              session={session}
              isBusy={isBusy}
              isScouting={isScoutingMap}
              onTravelToNode={handleTravelToMapNode}
              onTravelToSubLocation={handleTravelToSubLocation}
              onAddSubLocation={handleAddSubLocation}
              onAddManualNode={handleAddAtlasMapNode}
              onScoutAdjacentNode={handleScoutAdjacentNode}
              onUpdateNode={handleUpdateMapNode}
              onToggleRouteLink={handleToggleRouteLink}
              onDeleteNode={handleDeleteMapNode}
            />

            {/* Crystalized Memory Anchors (OOC Long-term Memory) */}
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Pin className="w-4 h-4 text-[var(--nl-secondary)]" />
                    <span>ความทรงจำระยะยาวที่ตรึงไว้ (AI Long-Term Memory Review)</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    AI จะทบทวนแชทล่าสุด สรุปตอน และหมุดความจำทั้งหมดทุกเทิร์นอัตโนมัติ (รวมถึงสรุปอัตโนมัติทุก 4 เทิร์น)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStoryTab('achievements')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-amber-400/35 text-xs font-medium text-amber-200 whitespace-nowrap"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>คลังความสำเร็จ ({session.achievements?.length || 0})</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSummarizingMemory || isBusy}
                    onClick={handleCrystalizeMemory}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-50 whitespace-nowrap"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isSummarizingMemory ? 'animate-spin' : ''}`} />
                    <span>{isSummarizingMemory ? 'กำลังสรุป...' : 'สรุปความจำอัตโนมัติ'}</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddManualMemoryAnchor} className="flex gap-2">
                <input
                  type="text"
                  value={manualMemoryInput}
                  onChange={(e) => setManualMemoryInput(e.target.value)}
                  placeholder="บันทึกความจำถาวรให้ AI จดจำทุกเทิร์น (เช่น สัญญากับเอลิเซีย, จุดอ่อนของบอส)..."
                  className="flex-1 rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={!manualMemoryInput.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[var(--nl-accent)] text-xs font-medium text-white disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>ตรึงความจำ</span>
                </button>
              </form>

              {(session.memoryAnchors || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  ยังไม่มี Anchor ที่ปักหมุด กด "สรุปความจำอัตโนมัติ" เพื่อบันทึกเหตุการณ์สำคัญให้เนื้อเรื่องจำได้ไม่หลุดบริบท
                </p>
              ) : (
                <div className="space-y-2">
                  {(session.memoryAnchors || []).map((anchor) => (
                    <div
                      key={anchor.id}
                      className={`rounded-xl bg-[var(--nl-bg)] border p-3.5 flex items-start justify-between gap-3 ${
                        anchor.pinned ? 'border-[var(--nl-secondary)]/45' : 'border-white/10 opacity-75'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-[11px] font-mono tabular-nums text-[var(--nl-secondary)]">
                          {anchor.arcEpisode} · {anchor.turnRange}
                          {anchor.pinned ? ' · ปักหมุดใช้งานอยู่' : ' · พักไว้'}
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{anchor.summary}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePinMemoryAnchor(anchor.id)}
                          className={`p-1.5 rounded-lg border text-xs transition-colors ${
                            anchor.pinned
                              ? 'bg-[var(--nl-secondary)]/15 border-[var(--nl-secondary)]/45 text-[var(--nl-secondary)]'
                              : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                          }`}
                          title={anchor.pinned ? 'ถอดหมุด' : 'ปักหมุด'}
                          aria-label={anchor.pinned ? 'ถอดหมุด' : 'ปักหมุด'}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemoryAnchor(anchor.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"
                          title="ลบความจำนี้"
                          aria-label="ลบความจำนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Memory Log */}
              <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-3">
                <h2 className="text-sm font-semibold text-white">บันทึกความทรงจำ</h2>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {session.memories.map((mem, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/8 px-3.5 py-2.5 text-xs text-slate-300"
                    >
                      <span className="font-mono tabular-nums text-slate-500 mr-2">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {mem}
                    </div>
                  ))}
                </div>
              </section>

              {/* Lorebook */}
              <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white">สารานุกรมโลก (Lorebook)</h2>
                <form onSubmit={handleAddLore} className="space-y-2">
                  <input
                    type="text"
                    value={newLoreTitle}
                    onChange={(e) => setNewLoreTitle(e.target.value)}
                    placeholder="หัวข้อ Lore ใหม่ (เช่น ชื่อองค์กร, ศาสตราวุธ)..."
                    className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newLoreDetail}
                      onChange={(e) => setNewLoreDetail(e.target.value)}
                      placeholder="รายละเอียด..."
                      className="flex-1 rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white shrink-0"
                    >
                      เพิ่ม
                    </button>
                  </div>
                </form>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {session.lorebook.map((lore) => (
                    <div
                      key={lore.id}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/8 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">{lore.title}</span>
                        <span className="text-slate-500 font-mono">{lore.createdAt}</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{lore.detail}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
              </div>
            )}

            {storyTab === 'character_mode' && (
              <CharacterModeView
                session={session}
                portraitImages={portraitImages}
                animationsEnabled={settings.animationsEnabled}
                portraitAnimationSettings={settings.portraitAnimation}
                selectedCharacterId={selectedCharModeId}
                onSelectCharacter={setSelectedCharModeId}
                onSendMessage={handleSendCharacterModeMessage}
                isSending={isSendingCharChat}
                onBackToStory={() => setStoryTab('stage')}
              />
            )}

            {storyTab === 'economy_politics' && (
              <EconomyPoliticsPanel
                session={session}
                onTradeCommodity={handleTradeCommodity}
                onInvest={handleInvest}
                onPoliticalAction={handlePoliticalAction}
                onBuyBag={handleBuyBag}
                onTriggerPoliticalIncident={handleTriggerPoliticalIncident}
              />
            )}

            {storyTab === 'world_events' && (
              <WorldEventsLedgerView
                ledger={session.worldEventLedger || []}
                consequenceFlags={session.consequenceFlags || []}
                storyBranches={session.storyBranches || []}
                onTriggerWorldTick={(mins) =>
                  handleAdvanceWorldTime(
                    mins,
                    `+${Math.max(1, Math.round(mins / 60))} ชม.`,
                    'manual_advance',
                  )
                }
              />
            )}

            {storyTab === 'achievements' && (
              <AchievementsPanel
                achievements={session.achievements || []}
                worldTitle={session.world.title}
              />
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-5xl w-full mx-auto px-4 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Save Slots */}
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">คลังเซฟเกม</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportSession}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ส่งออก</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importFileRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>นำเข้า</span>
                  </button>
                  <input
                    ref={importFileRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportSession}
                    className="hidden"
                  />
                </div>
              </div>

              <form onSubmit={handleSaveSlot} className="flex gap-2">
                <input
                  type="text"
                  value={newSaveLabel}
                  onChange={(e) => setNewSaveLabel(e.target.value)}
                  placeholder={`ตั้งชื่อเซฟ (ค่าเริ่มต้น: ${session.world.title})`}
                  className="flex-1 rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>บันทึก</span>
                </button>
              </form>

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {saves.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    ยังไม่มีรายการเซฟที่บันทึกไว้
                  </p>
                ) : (
                  saves.map((slot) => (
                    <div
                      key={slot.id}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {slot.label}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {slot.savedAt} · ARC {slot.session.arcNumber || 1} EP.
                          {slot.session.episodeNumber || slot.session.turn}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSession(normalizeSession(slot.session));
                            setActiveTab('play');
                            setStoryTab('stage');
                            showToast(`โหลดเซฟ "${slot.label}" แล้ว`, 'success');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-[var(--nl-accent)] text-xs text-slate-200 hover:text-white transition-colors"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>โหลด</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmModal({
                              title: `ลบเซฟ "${slot.label}"?`,
                              description: 'ข้อมูลเซฟช่องนี้จะถูกลบออกจากเบราว์เซอร์ถาวร',
                              confirmLabel: 'ลบเซฟ',
                              tone: 'danger',
                              onConfirm: () => {
                                setConfirmModal(null);
                                setSaves((prev) => prev.filter((s) => s.id !== slot.id));
                                showToast(`ลบเซฟ "${slot.label}" แล้ว`, 'info');
                              },
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"
                          aria-label="ลบเซฟ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Full Backup Export/Import & Corrupted Save Rescue */}
              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-white">
                  สำรองข้อมูลทั้งระบบ (Full Backup) & กู้คืนไฟล์เซฟเสียหาย
                </div>
                <p className="text-[11px] text-slate-400">
                  ข้อมูลถูกจัดเก็บใน IndexedDB อัตโนมัติ และไฟล์สำรองทุกฉบับจะคัดกรองคีย์ลับออกก่อนส่งออกเสมอ
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportFullBackup}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--nl-accent)]/20 hover:bg-[var(--nl-accent)]/35 border border-[var(--nl-accent)]/40 text-xs text-white transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ส่งออก Full Backup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importBackupRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>นำเข้า Full Backup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => rescueSaveRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs text-amber-200 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>กู้คืนเซฟเก่า/เสียหาย</span>
                  </button>
                  <input
                    ref={importBackupRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFullBackup}
                    className="hidden"
                  />
                  <input
                    ref={rescueSaveRef}
                    type="file"
                    accept="application/json"
                    onChange={handleRecoverCorruptedSaveJson}
                    className="hidden"
                  />
                </div>
              </div>
            </section>

            {/* Studio Settings */}
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-4">
              <h2 className="text-sm font-semibold text-white">ตั้งค่าสตูดิโอ ธีม & เสียงพากย์</h2>

              {/* Theme Mode Switch (Crimson is reserved exclusively for Story Adult Mode) */}
              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Palette className="w-4 h-4 text-[var(--nl-secondary)]" />
                    <span>โทนสีสตูดิโอ</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Crimson UI เปิดอัตโนมัติในโหมดผู้ใหญ่
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, themeMode: 'luminum' }))}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      settings.themeMode === 'luminum'
                        ? 'bg-[#7c5cff] border-[#7c5cff] text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    Luminum Obsidian
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, themeMode: 'emerald' }))}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      settings.themeMode === 'emerald'
                        ? 'bg-[#10b981] border-[#34d399] text-slate-950 font-semibold'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    Astral Emerald
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, themeMode: 'gold' }))}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      settings.themeMode === 'gold'
                        ? 'bg-[#d97706] border-[#fbbf24] text-slate-950 font-semibold'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    Imperial Gold
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Free Tier AI Engine (Gemini & Free Multi-Provider)
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {aiServerConfigured === false
                        ? 'ยังไม่พบคีย์ Free AI บนเซิร์ฟเวอร์ — กรุณาตั้งค่า GEMINI_API_KEY (หรือคีย์ฟรีค่ายอื่น) ใน Settings > Secrets'
                        : aiRuntime.cooldownActive
                          ? `ผู้ให้บริการ AI อยู่ในช่วง Cooldown (${Math.ceil(aiRuntime.cooldownRemainingMs / 1000)}s) — กดรีเฟรชหรือรอสักครู่แล้วลองใหม่`
                          : `พร้อมใช้งาน ${aiRuntime.configuredProviders.length} ค่ายฟรี (${aiRuntime.configuredProviders.map((p) => FREE_PROVIDER_SPECS[p].shortName).join(', ')}) โดยใช้โมเดลหลักที่เลือกเป็นอันดับแรก`}
                    </div>
                  </div>
                </div>

                {/* Read-only server provider status badges */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/8">
                  {FREE_PROVIDER_ORDER.map((providerId) => {
                    const spec = FREE_PROVIDER_SPECS[providerId];
                    const st = aiRuntime.providerStatuses?.[providerId];
                    const isConfigured =
                      st?.configured ?? aiRuntime.configuredProviders.includes(providerId);
                    const isCooling = Boolean(st?.cooldownActive);
                    const isBlocked = Boolean(st?.keyBlocked);
                    return (
                      <span
                        key={providerId}
                        data-testid={`provider-status-${providerId}`}
                        title={`${spec.name} (${spec.freeTierNote})`}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-mono ${
                          !isConfigured
                            ? 'border-white/10 bg-white/[0.03] text-slate-500'
                            : isBlocked
                              ? 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                              : isCooling
                                ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                                : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            !isConfigured
                              ? 'bg-slate-600'
                              : isBlocked
                                ? 'bg-rose-400'
                                : isCooling
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                          }`}
                        />
                        {spec.shortName}
                        {isCooling
                          ? ` (${Math.ceil((st?.remainingMs || 0) / 1000)}s)`
                          : isConfigured
                            ? ' ✓'
                            : ''}
                      </span>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      resetAiCooldown()
                        .then((health) => {
                          setAiServerConfigured(health.aiConfigured);
                          clearAiError();
                          showToast(
                            health.aiConfigured
                              ? 'รีเฟรชสถานะและล้าง Cooldown AI เรียบร้อย'
                              : 'รีเฟรชสถานะแล้ว (ยังไม่พบ API Key บนเซิร์ฟเวอร์)',
                            'info',
                          );
                        })
                        .catch(() => {
                          aiRequestManager.clearCooldown();
                          showToast('ล้างสถานะ Cooldown ฝั่งเครื่องแล้ว', 'info');
                        });
                    }}
                    className="ml-auto inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 hover:bg-white/10 px-2 py-0.5 text-[10px] text-slate-200 transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    รีเฟรช / ล้าง Cooldown
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-slate-300">
                  โหมดการทำงานของ AI (Free AI Primary & Multi-Provider Failover)
                </label>
                <select
                  aria-label="โหมดการทำงานของ AI"
                  value={settings.freeAiMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as AppSettings['freeAiMode'];
                    setSettings((prev) => ({
                      ...prev,
                      freeAiMode: nextMode,
                      aiEnabled: true,
                    }));
                  }}
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                >
                  <option value="auto">
                    อัตโนมัติ: ใช้โมเดลฟรีที่เลือกเป็นหลัก + สลับค่ายฟรีสำรอง (แนะนำ)
                  </option>
                  <option value="gemini">Google Gemini Free Tier เท่านั้น</option>
                </select>
                <p className="text-[11px] text-slate-500">
                  โหมดอัตโนมัติจะเรียกโมเดลฟรีที่เลือก (ค่าเริ่มต้นคือ Gemini 4 Hydrogen) ก่อน และหากติดโควตา (429) จะสลับไปยังค่ายฟรีอื่นที่ตั้งค่าไว้ (Groq / OpenRouter :free / Mistral / Cerebras) โดยอัตโนมัติ
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-slate-300">
                  โมเดลหลักที่เลือกใช้ (Free-Tier & Zero-Cost Models หลายบริษัท)
                </label>
                <select
                  aria-label="โมเดลหลักที่เลือกใช้"
                  value={settings.geminiModel}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      geminiModel: resolveFreeModel(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                >
                  {FREE_PROVIDER_ORDER.map((providerId) => {
                    const providerSpec = FREE_PROVIDER_SPECS[providerId];
                    const models = FREE_MODEL_CATALOG.filter((m) => m.provider === providerId);
                    return (
                      <optgroup
                        key={providerId}
                        label={`${providerSpec.name} — ${providerSpec.freeTierNote}`}
                      >
                        {models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                <p className="text-[11px] text-slate-500">
                  ทุกตัวเลือกในรายการเป็นโมเดล Free Tier หรือ :free แบบไม่มีค่าใช้จ่าย การตั้งค่ากุญแจทำผ่านตัวแปรสภาพแวดล้อมฝั่งเซิร์ฟเวอร์เท่านั้น (Secrets / .env)
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-slate-300">
                  ระดับความลึกการคิดของ AI (Thinking Depth)
                </label>
                <select
                  aria-label="ระดับความลึกการคิดของ AI"
                  value={settings.aiThinkingDepth}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      aiThinkingDepth: e.target.value as AppSettings['aiThinkingDepth'],
                    }))
                  }
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                >
                  <option value="fast">ตอบไว (Low Thinking · เน้นความเร็ว ลดอาการค้าง)</option>
                  <option value="balanced">สมดุล (Medium Thinking · แนะนำ)</option>
                  <option value="deep">คิดละเอียด (High Thinking · เนื้อเรื่องซับซ้อน ใช้เวลามากขึ้น)</option>
                </select>
                <p className="text-[11px] text-slate-500">
                  ในโหมดอัตโนมัติ หากโมเดลหลักตอบช้าหรือโควตาเต็ม (429) ระบบจะสลับไปยังโมเดลสำรองฟรีค่ายอื่นให้อัตโนมัติ
                </p>
              </div>

              {/* Mana & Arcane Credits */}
              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">พลังงานมานา & Arcane Credits</span>
                  <span className="font-mono tabular-nums text-[var(--nl-secondary)]">
                    {credits.mana} Mana · {credits.arcane} Arcane · {credits.totalTurnsPlayed} จังหวะ
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickManaAction('meditate')}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 transition-colors"
                  >
                    ทำสมาธิ (+15 Mana)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickManaAction('restore')}
                    className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)]/20 hover:bg-[var(--nl-accent)]/35 border border-[var(--nl-accent)]/40 text-xs text-white transition-colors"
                  >
                    ฟื้นพลังฉุกเฉิน (ใช้ 20 Mana → +25 HP / +30 MP)
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-slate-300">
                  สไตล์ผู้กำกับเนื้อเรื่อง (Narrative Director Style)
                </label>
                <select
                  value={settings.narrativeDirectorStyle}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      narrativeDirectorStyle: e.target.value as AppSettings['narrativeDirectorStyle'],
                    }))
                  }
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                >
                  <option value="balanced">สมดุลทุกแนว (Balanced Anime)</option>
                  <option value="shonen">Shonen Battle (แอ็กชันเดือด ตื่นรู้ ฉากต่อสู้เข้มข้น)</option>
                  <option value="rofan">RoFan / Regression (การเมืองวัง จิตวิทยา นางร้ายย้อนเวลา)</option>
                  <option value="seinen">Seinen Noir (หม่นลึก ปรัชญา ความตึงเครียดสูง)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs text-slate-300">ความยาวบทบรรยาย</label>
                  <select
                    value={settings.proseLength}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        proseLength: e.target.value as AppSettings['proseLength'],
                      }))
                    }
                    className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                  >
                    <option value="concise">กระชับ (1-2 ย่อหน้า)</option>
                    <option value="balanced">สมดุล (2-3 ย่อหน้า)</option>
                    <option value="rich">ละเอียด (3-4 ย่อหน้า)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-slate-300">ระดับความเข้มข้น</label>
                  <select
                    value={settings.dramaIntensity}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        dramaIntensity: e.target.value as AppSettings['dramaIntensity'],
                      }))
                    }
                    className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
                  >
                    <option value="grounded">สมจริง สุขุม</option>
                    <option value="dramatic">สมดุลอนิเมะ</option>
                    <option value="intense">ดราม่าเข้มข้น</option>
                  </select>
                </div>
              </div>

              {/* Typewriter, Dungeon Mind & Sound Effects */}
              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2.5">
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>ผู้ตัดสินอัตโนมัติ Dungeon Mind (สุ่มเช็กสเตตัสกลางฉาก)</span>
                  <input
                    type="checkbox"
                    checked={settings.dungeonMindEnabled}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, dungeonMindEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[var(--nl-accent)]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>กรองเนื้อหาเฉพาะโหมดปลอดภัย (SFW Filter)</span>
                  <input
                    type="checkbox"
                    checked={settings.contentFilter === 'sfw'}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        contentFilter: e.target.checked ? 'sfw' : 'all',
                      }))
                    }
                    className="w-4 h-4 accent-[var(--nl-accent)]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>เอฟเฟกต์พิมพ์ดีดทีละตัวอักษร (Typewriter)</span>
                  <input
                    type="checkbox"
                    checked={settings.typewriterEnabled}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, typewriterEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[var(--nl-accent)]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>เสียงเอฟเฟกต์ (ทอยเต๋า, อัปเลเวล, ความสัมพันธ์)</span>
                  <input
                    type="checkbox"
                    checked={settings.sfxEnabled}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, sfxEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[var(--nl-accent)]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>แอนิเมชันและเอฟเฟกต์เคลื่อนไหว (Animations / Living 2D)</span>
                  <input
                    type="checkbox"
                    checked={settings.animationsEnabled}
                    onChange={(e) => {
                      const nextEnabled = e.target.checked;
                      setSettings((prev) => ({
                        ...prev,
                        animationsEnabled: nextEnabled,
                        portraitAnimation: {
                          ...prev.portraitAnimation,
                          enabled: nextEnabled,
                        },
                      }));
                    }}
                    className="w-4 h-4 accent-[var(--nl-accent)]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>เสียงบรรยากาศอนิเมะ (Ambient Audio)</span>
                  <input
                    type="checkbox"
                    checked={settings.ambientEnabled}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, ambientEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[var(--nl-accent)]"
                  />
                </label>
              </div>

              <PortraitAnimationSettingsSection
                settings={settings.portraitAnimation}
                onChange={(nextPortraitAnim) =>
                  setSettings((prev) => ({
                    ...prev,
                    animationsEnabled: nextPortraitAnim.enabled,
                    portraitAnimation: nextPortraitAnim,
                  }))
                }
              />

              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3">
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>เล่นเสียงพากย์ภาษาไทยอัตโนมัติทุกตอน</span>
                  <input
                    type="checkbox"
                    checked={settings.ttsAutoPlay}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, ttsAutoPlay: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[var(--nl-secondary)]"
                  />
                </label>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>ความเร็วเสียงพากย์</span>
                    <span className="font-mono tabular-nums">{settings.ttsRate.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.4"
                    step="0.1"
                    value={settings.ttsRate}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        ttsRate: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full accent-[var(--nl-secondary)]"
                  />
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Modals */}
      <WorldCreatorModal
        open={showCreatorModal}
        settings={settings}
        onClose={() => setShowCreatorModal(false)}
        onCreated={(newWorld, skipDynamicCall) => {
          setCustomWorlds((prev) => [newWorld, ...prev]);
          startWorldWithDynamicOpening(newWorld, { skipDynamicCall });
        }}
        onToast={showToast}
      />

      <WorldCustomizerModal
        draft={customizeDraft}
        sfwFiltered={settings.contentFilter === 'sfw'}
        onChange={setCustomizeDraft}
        saveAsCopy={saveCustomizedAsCopy}
        onToggleSaveAsCopy={setSaveCustomizedAsCopy}
        onClose={() => setCustomizeDraft(null)}
        onSubmit={handleLaunchCustomizedWorld}
      />

      <AdultModeDrawer
        open={showAdultDrawer}
        matureMode={Boolean(session.matureMode)}
        profile={session.adultProfile || DEFAULT_ADULT_PROFILE}
        sfwFiltered={settings.contentFilter === 'sfw'}
        onClose={() => setShowAdultDrawer(false)}
        onUpdate={handleUpdateAdultProfile}
      />

      <EpisodeRecapModal
        recap={activeRecap}
        onClose={() => setActiveRecap(null)}
        onAdvanceEpisode={handleAdvanceEpisode}
      />

      <AchievementUnlockModal
        achievement={pendingAchievementModal}
        onContinue={() => setPendingAchievementModal(null)}
        onViewAll={() => {
          setPendingAchievementModal(null);
          setShowAchievementsModal(true);
        }}
      />

      <GlobalAchievementsModal
        open={showAchievementsModal}
        achievements={globalAchievements}
        onClose={() => setShowAchievementsModal(false)}
      />

      <ConfirmActionModal
        open={Boolean(confirmModal)}
        title={confirmModal?.title || ''}
        description={confirmModal?.description || ''}
        confirmLabel={confirmModal?.confirmLabel}
        tone={confirmModal?.tone}
        onConfirm={() => confirmModal?.onConfirm()}
        onCancel={() => setConfirmModal(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-xs font-medium shadow-xl border ${
            toast.type === 'error'
              ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
              : toast.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
                : 'bg-[#161c2c]/95 border-white/15 text-slate-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
