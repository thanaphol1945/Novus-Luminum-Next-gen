import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  BookText,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Dices,
  Film,
  Heart,
  History,
  Landmark,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Pencil,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  Tv,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AchievementsPanel, AchievementUnlockModal, GlobalAchievementsModal } from './components/AchievementsPanel';
import { AnimePortrait } from './components/AnimePortrait';
import { CharacterTabView } from './components/character/CharacterTabView';
import { CharacterModeView } from './components/CharacterModeView';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { DiscoverView } from './components/DiscoverView';
import { EconomyPoliticsPanel } from './components/EconomyPoliticsPanel';
import { EpisodeRecapModal } from './components/EpisodeRecapModal';
import { LightNovelView } from './components/LightNovelView';
import { LiveRippleStrip } from './components/LiveRippleStrip';
import { MangaStage } from './components/MangaStage';
import { PlayHistoryView } from './components/PlayHistoryView';
import { RelationshipsTabView } from './components/relationships/RelationshipsTabView';
import { SettingsWorkspaceView } from './components/settings/SettingsWorkspaceView';
import { StageAiStatusAndOutbox } from './components/ai/StageAiStatusAndOutbox';
import { StorytellerGenesisBar } from './components/StorytellerGenesisBar';
import { TacticalCombatTray } from './components/tactical/TacticalCombatTray';
import { TravelEncounterModal } from './components/TravelEncounterModal';
import { VisualNovelStage } from './components/VisualNovelStage';
import { WorldClockBar, WorldEventsLedgerView } from './components/WorldClockAndLedgerBar';
import { WorldMapAtlas } from './components/WorldMapAtlas';
import { WorldCreatorModal, WorldCustomizerModal } from './components/WorldModals';
import {
  APP_NAME,
  EMOTION_PROFILES,
  PRESET_WORLDS,
} from './data/presets';
import { useStudioPersistence } from './hooks/useStudioPersistence';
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
  requestAiPortraitWithMeta,
  requestAiSceneCg,
  requestAiStorytellerGenesis,
  requestAiSuggestions,
  requestAiTurn,
  requestAiTurnStream,
  resetAiCooldown,
} from './services/api';
import {
  enqueuePendingTurnAction,
  getPendingActionsForSession,
  loadPendingOutbox,
  removePendingTurnAction,
  savePendingOutbox,
  updatePendingTurnActionStatus,
} from './services/ai/outboxStore';
import {
  resolveNormalizedFreeMode,
  type AiRuntimeSnapshot,
} from './services/ai/requestManager';
import { isTurnRetrySkippedError } from './services/ai/turnBackoff';
import {
  FREE_PROVIDER_SPECS,
  getFreeModelSpec,
} from './utils/aiProviders';
import {
  createFullBackupPayload,
  recoverCorruptedSaveJson,
  stripSensitiveFields,
  validateImportedBackup,
} from './services/storage/storageManager';
import type {
  AchievementEntry,
  AdultContentProfile,
  AffinityLogEntry,
  AppSettings,
  BaseFacilityId,
  BusinessSectorId,
  CastMember,
  CharacterChatMessage,
  CitySubLocation,
  DiceCheckResult,
  EmotionKey,
  EpisodeSummary,
  EquipmentSlot,
  FamilyNode,
  FamilyRelationType,
  FloatingStatPopup,
  GearItem,
  GenderOption,
  InputMode,
  KingdomDistrictType,
  MapIconKey,
  MapNode,
  MemoryAnchor,
  PartyRole,
  PendingTurnAction,
  PlayHistoryItem,
  RpgState,
  RpgStats,
  SaveSlot,
  SceneVisualKey,
  SessionState,
  StoryDomainEvent,
  StoryMessage,
  StoryTab,
  StorytellerGenesisInput,
  SubLocationDistrictType,
  TurnResult,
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
  buildDefaultPersonalityProfile,
  generateNpcFullProfile,
  mergeDiscoveredRaces,
  normalizeStatMastery,
  purchaseBagUpgrade,
} from './utils/dynamicRpgEngine';
import { soundEngine } from './utils/audioEngine';
import { dispatchStoryBusEvents } from './utils/eventBus/storyEventBus';
import {
  evaluateSystemTitleUnlock,
  fuseSkills,
} from './utils/gameSystems';
import {
  evaluateCrossPowerTitleAndRole,
  inferPowerCategoryFromText,
  synthesizeGenreCohesion,
} from './utils/genrePowerEncyclopedia';
import {
  applyHaremTurnUpdates,
  normalizeHaremConfig,
  pickUnusedHeroineArchetype,
  switchSpotlightCharacterInSession,
} from './utils/haremEngine';
import {
  addFamilyMember,
  applyAiFamilyUpdates,
  applyRelationshipBondAction,
  buildInitialFamilyTree,
  linkFamilyMembers,
  removeFamilyNodeOrEdge,
  updateFamilyNode,
  type RelationshipBondActionType,
} from './utils/relationships/familyTreeEngine';
import {
  applyTurnEconomyAndPolitics,
  checkTravelAccess,
  evaluateDynamicAchievements,
  evolveSkill,
  formatThaiDateTime,
  getCurrentRealmAndSubLocation,
  grantSkillMastery,
  investInEnterprise,
  normalizeSkill,
  normalizeSuggestedActions,
  performPoliticalAction,
  recalculateEconomyNetWorth,
  spawnOrUpdateDynamicTrackers,
  tradeCommodity,
} from './utils/simulationEngine';
import {
  normalizeSession,
  normalizeWorldConfig,
  pruneSnapshotsForStorage,
  restoreSessionFromSnapshot,
  sanitizePortraitMap,
  toFiniteNumber,
} from './utils/saveCompatibility';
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
import { OOC_DIRECTOR_CHIPS, resolveTurnModeAccounting } from './utils/oocTurnPolicy';
import { getVisibleStoryTabs } from './utils/storytellerVisibility';
import {
  applyCharacterModeInteraction,
  clearCharacterChatThread,
  performPrivateChatAction,
  rewindCharacterChatLastTurn,
  type PrivateChatSpecialAction,
} from './utils/characterModeEngine';
import { recordWitnessedEvent } from './utils/characterMemory/memoryEngine';
import {
  propagatePoliticalIncident,
  recordStoryBranch,
  setConsequenceFlag,
  type PoliticalIncidentKind,
} from './utils/consequenceEngine/consequenceEngine';
import {
  createInitialWorldClock,
  formatWorldClockThai,
  getWeatherLabelThai,
} from './utils/worldClock/worldClock';
import { recordWorldEvent } from './utils/worldEvents/worldEventsEngine';
import { runWorldTick } from './utils/worldTick/worldTick';
import { toggleEquipAchievementPerk } from './utils/achievements/perkEngine';
import {
  claimStrongholdOutpost,
  craftRecipe,
  equipGearItem,
  unequipGearSlot,
  upgradeBaseFacility,
} from './utils/crafting/craftingAndBaseEngine';
import { deduceCaseTruth, discoverInvestigationClue } from './utils/investigation/investigationEngine';
import {
  maybeCreateTravelEncounter,
  resolveTravelEncounter,
} from './utils/map/travelEncounterEngine';
import { evaluateAndQueueNpcDrama, resolveNpcDramaChoice } from './utils/npcSimulation/npcDramaEngine';
import {
  computeEffectiveStats,
  executeTacticalClash,
  fleeTacticalCombat,
  setPartyMemberRole,
  startTacticalEncounter,
  toggleTacticalSkillSelection,
} from './utils/tactical/combatEngine';
import {
  collectUsedPortraitUrls,
  computeTtsProsody,
  getVoiceToneProfile,
  isPortraitCompatibleWithGender,
  parseSpeechSegments,
  resolveCharacterAnimePortrait,
  resolveUniqueCharacterPortrait,
  synchronizeCharacterIdentity,
} from './utils/voiceTone';
import type { AuthorityTier } from './utils/coherence/worldCoherenceEngine';
import {
  applySovereignTurnUpdates,
  developKingdomDomain,
  enactSovereignDecree,
  establishBusinessVenture,
  finalizePoliticalMarriage,
  proposePoliticalMarriage,
  upgradeBusinessVenture,
} from './utils/sovereign/sovereignEngine';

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
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('play');
  const [storyTab, setStoryTab] = useState<StoryTab>('stage');
  const [storytellerDraft, setStorytellerDraft] = useState<StorytellerGenesisInput>(() => ({
    promptText: '',
    genres: [],
    worldScale: 'kingdom',
    outerWorldConcept: '',
    powerSystems: [],
    powerSpecs: [],
    sovereignPreset: 'noble_house',
    companionMode: 'auto',
    protagonistName: '',
    protagonistGender: undefined,
    protagonistPortraitUrl: undefined,
    adultProfile: { ...DEFAULT_ADULT_PROFILE },
    haremEnabled: false,
    haremTone: 'romantic',
  }));

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(
    null,
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  const {
    settings,
    setSettings,
    customWorlds,
    setCustomWorlds,
    saves,
    setSaves,
    portraitImages,
    setPortraitImages,
    getPortraitsForSessionId,
    playViewMode,
    setPlayViewMode,
    favoriteWorldIds,
    setFavoriteWorldIds,
    worldPlayCounts,
    setWorldPlayCounts,
    globalAchievements,
    setGlobalAchievements,
    playHistory,
    setPlayHistory,
    credits,
    setCredits,
    session,
    setSession,
  } = useStudioPersistence({
    activeTab,
    storytellerAdultEnabled: storytellerDraft.adultProfile.enabled,
    onQuotaToast: (msg) => showToast(msg, 'info'),
  });

  const [aiServerConfigured, setAiServerConfigured] = useState<boolean | null>(null);
  const [aiRuntime, setAiRuntime] = useState<AiRuntimeSnapshot>(() => aiRequestManager.getSnapshot());
  const [pendingOutbox, setPendingOutbox] = useState<PendingTurnAction[]>(() => loadPendingOutbox());
  const [isRecoveringAi, setIsRecoveringAi] = useState(false);
  const [selectedCharModeId, setSelectedCharModeId] = useState<string | null>(null);
  const [isSendingCharChat, setIsSendingCharChat] = useState(false);
  const [charChatError, setCharChatError] = useState<string | null>(null);
  const [showSimHud, setShowSimHud] = useState(false);

  const updatePortraitForSession = (
    charKey: string,
    dataUrl: string | null,
    targetSessionId?: string,
  ) => {
    const resolvedSessionId = targetSessionId || session.sessionId;
    setPortraitImages((prev) => {
      const next = { ...prev };
      if (dataUrl) {
        next[charKey] = dataUrl;
      } else {
        delete next[charKey];
      }
      return next;
    }, resolvedSessionId);

    setSession((prev) => {
      if (prev.sessionId !== resolvedSessionId) return prev;
      if (charKey === 'protagonist') {
        const nextPortraitUrl =
          dataUrl ||
          resolveCharacterAnimePortrait({
            name: prev.world.protagonist.name,
            gender: prev.world.protagonist.gender,
            role: prev.world.protagonist.role,
            appearance: prev.world.protagonist.appearance,
            mood: prev.world.protagonist.persona,
            genre: prev.world.genre,
          });
        return {
          ...prev,
          world: {
            ...prev.world,
            protagonist: {
              ...prev.world.protagonist,
              portraitUrl: nextPortraitUrl,
            },
          },
        };
      }
      return {
        ...prev,
        cast: prev.cast.map((c) => {
          if (c.id !== charKey) return c;
          const nextPortraitUrl =
            dataUrl ||
            resolveCharacterAnimePortrait({
              name: c.name,
              gender: c.gender,
              role: c.role,
              appearance: c.appearance,
              mood: c.mood,
              genre: prev.world.genre,
            });
          return {
            ...c,
            portraitUrl: nextPortraitUrl,
            pendingAiPortrait: false,
          };
        }),
      };
    });
  };

  useEffect(() => {
    savePendingOutbox(pendingOutbox);
  }, [pendingOutbox]);

  const sessionOutbox = useMemo(
    () => getPendingActionsForSession(pendingOutbox, session.sessionId),
    [pendingOutbox, session.sessionId],
  );
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    confirmLabel?: string;
    tone?: 'danger' | 'warning';
    onConfirm: () => void;
  } | null>(null);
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
  const [customizeDraft, setCustomizeDraft] = useState<
    (WorldConfig & { itemsText: string; hasCompanion: boolean }) | null
  >(null);
  const [saveCustomizedAsCopy, setSaveCustomizedAsCopy] = useState(false);

  const [newLoreTitle, setNewLoreTitle] = useState('');
  const [newLoreDetail, setNewLoreDetail] = useState('');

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
  const speechTokenRef = useRef(0);
  const paintVariantRef = useRef<Record<string, number>>({});
  const storyEndRef = useRef<HTMLDivElement>(null);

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
    if (
      err instanceof ApiError &&
      (err.code === 'FREE_TIER_UNAVAILABLE' ||
        err.code === 'MISSING_API_KEY' ||
        err.code === 'PERMISSION_DENIED' ||
        err.code === 'MISSING_OR_INVALID_KEY_SCOPE' ||
        err.code === 'INVALID_KEY' ||
        err.code === 'RATE_LIMITED')
    ) {
      fetchHealth()
        .then((res) => setAiServerConfigured(res.aiConfigured))
        .catch(() => {});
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

  const handleRecoverAiNow = async (autoResendTopOutbox = true) => {
    if (isRecoveringAi) return;
    setIsRecoveringAi(true);
    try {
      const health = await resetAiCooldown();
      setAiServerConfigured(health.aiConfigured);
      clearAiError();
      if (!health.aiConfigured) {
        showToast('รีเฟรชสถานะแล้ว (ยังไม่พบ API Key บนเซิร์ฟเวอร์)', 'info');
        return;
      }
      if (autoResendTopOutbox && sessionOutbox.length > 0 && !isGenerating && !isGeneratingOpening && !isGeneratingRecap) {
        showToast('กู้คืนสถานะ AI แล้ว กำลังส่งคำสั่งค้างส่งต่อทันที...', 'info');
        void handleResendOutboxAction(sessionOutbox[0]);
      } else {
        showToast('รีเฟรชสถานะและกู้คืนคิว AI เรียบร้อยแล้ว', 'success');
      }
    } catch {
      aiRequestManager.clearCooldown();
      clearAiError();
      showToast('ล้างสถานะ Cooldown ฝั่งเครื่องแล้ว', 'info');
    } finally {
      setIsRecoveringAi(false);
    }
  };

  const handleSkipAutoRetryToOutbox = () => {
    aiRequestManager.requestSkipAutoRetry();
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
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      setActiveTab('play');
      setStoryTab('stage');
    }
    const unsubscribe = aiRequestManager.subscribe((snap) => setAiRuntime(snap));
    fetchHealth()
      .then((res) => setAiServerConfigured(res.aiConfigured))
      .catch(() => setAiServerConfigured(false));

    return () => {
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
    soundEngine.setAmbient(Boolean(settings.ambientEnabled) && activeTab === 'play', session.tension);
    return () => {
      if (!settings.ambientEnabled) {
        soundEngine.stopAmbient();
      }
    };
  }, [settings.ambientEnabled, activeTab, session.tension]);

  const visibleStoryTabs = useMemo(() => getVisibleStoryTabs(session), [session]);

  useEffect(() => {
    if (!visibleStoryTabs.includes(storyTab)) {
      setStoryTab('stage');
    }
  }, [visibleStoryTabs, storyTab]);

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

  const handleSpeakCharacterChatMsg = (character: CastMember, msg: CharacterChatMessage) => {
    handleSpeakThai({
      id: msg.id,
      sender: 'narrator',
      turn: session.turn,
      text: msg.text,
      emotion: msg.emotion || character.currentEmotion || 'neutral',
    });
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
    setCharChatError(null);
    setActiveTab('play');
    setStoryTab('stage');

    if (effectiveWorld.isStorytellerBlank) {
      setStorytellerDraft({
        promptText: '',
        genres: [],
        worldScale: effectiveWorld.worldScale || 'kingdom',
        outerWorldConcept: '',
        powerSystems: [],
        powerSpecs: effectiveWorld.powerSpecs ? [...effectiveWorld.powerSpecs] : [],
        sovereignPreset: effectiveWorld.sovereignPreset || 'noble_house',
        companionMode: 'auto',
        protagonistName: '',
        protagonistGender: undefined,
        protagonistPortraitUrl: undefined,
        adultProfile: { ...DEFAULT_ADULT_PROFILE },
        haremEnabled: false,
        haremTone: 'romantic',
      });
      setSession({
        ...baseSession,
        matureMode: false,
        adultProfile: { ...DEFAULT_ADULT_PROFILE, enabled: false },
        storytellerPendingSetup: true,
      });
      clearAiError();
      showToast('เข้าสู่ Storyteller Fantasy แล้ว — เลือกเทมเพลตหรือปรับแนวเรื่อง พลัง และบทบาทอิสระได้เลย', 'info');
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
        priority: 'story',
        autoRetryShortCooldown: true,
        maxAutoRetries: 2,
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
    const syncedProtagonist = synchronizeCharacterIdentity(
      {
        ...world.protagonist,
        gender: world.protagonist.gender || 'ชาย',
      },
      { genre: world.genre },
    );
    const syncedCompanion = world.companion
      ? synchronizeCharacterIdentity(
          {
            ...world.companion,
            gender: world.companion.gender || 'หญิง',
          },
          { genre: world.genre },
        )
      : synchronizeCharacterIdentity(
          {
            name: '',
            gender: 'หญิง',
            role: 'พันธมิตร',
            appearance: '',
            personality: 'เป็นธรรมชาติ',
            initialMood: 'สังเกตการณ์',
          },
          { genre: world.genre },
        );

    setCustomizeDraft({
      ...world,
      hasCompanion: world.hasCompanion !== false && Boolean(world.companion?.name),
      worldBoundaries: world.worldBoundaries || world.worldRules || '',
      toneTags: Array.isArray(world.toneTags) ? [...world.toneTags] : [],
      powerSpecs: Array.isArray(world.powerSpecs) ? world.powerSpecs.map((s) => ({ ...s })) : [],
      sovereignPreset: world.sovereignPreset || 'wanderer',
      haremConfig: normalizeHaremConfig(world.haremConfig, false),
      protagonist: syncedProtagonist,
      companion: syncedCompanion,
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

    const effectiveGenre = customizeDraft.genre || (customizeDraft.toneTags || []).join(' • ') || 'Fantasy';
    const syncedPro = synchronizeCharacterIdentity(customizeDraft.protagonist, {
      genre: effectiveGenre,
    });
    const compObj =
      customizeDraft.hasCompanion && customizeDraft.companion
        ? synchronizeCharacterIdentity(
            {
              ...customizeDraft.companion,
              name: (customizeDraft.companion.name || '').trim() || 'คู่บทบาทนิรนาม',
              gender: customizeDraft.companion.gender || 'ไม่ระบุ',
            },
            { genre: effectiveGenre },
          )
        : null;

    const nextSpecs = Array.isArray(customizeDraft.powerSpecs) ? customizeDraft.powerSpecs : [];
    const nextPowerTags =
      nextSpecs.length > 0
        ? Array.from(new Set(nextSpecs.map((s) => s.encyclopediaId || s.name).filter(Boolean)))
        : customizeDraft.powerTags;
    const nextPowerSystem =
      nextSpecs.length > 0
        ? nextSpecs.map((s) => (s.description ? `${s.name} (${s.description})` : s.name)).join(' + ')
        : customizeDraft.powerSystem;
    const nextCohesion = synthesizeGenreCohesion(
      customizeDraft.toneTags?.length ? customizeDraft.toneTags : effectiveGenre.split(/[•·,/]+/).map((s) => s.trim()).filter(Boolean),
      nextSpecs.length > 0 ? nextSpecs : nextPowerTags || [],
      customizeDraft.worldScale || 'kingdom',
    );

    const finalWorld: WorldConfig = normalizeWorldConfig({
      ...customizeDraft,
      id: saveCustomizedAsCopy ? `custom-${Date.now()}` : customizeDraft.id,
      isCustom: saveCustomizedAsCopy ? true : Boolean(customizeDraft.isCustom),
      badge: saveCustomizedAsCopy ? 'CUSTOM EDITION' : customizeDraft.badge || 'ANIME WORLD',
      tropeCategory: saveCustomizedAsCopy ? 'custom' : customizeDraft.tropeCategory,
      title: (customizeDraft.title || 'โลกอนิเมะใหม่').trim(),
      genre: effectiveGenre,
      worldBoundaries: (customizeDraft.worldBoundaries || customizeDraft.worldRules || '').trim(),
      initialItems: parsedItems,
      powerTags: nextPowerTags,
      powerSpecs: nextSpecs,
      powerSystem: nextPowerSystem,
      sovereignPreset: customizeDraft.sovereignPreset || 'wanderer',
      genreCohesion: nextCohesion,
      protagonist: syncedPro,
      companion: compObj,
    });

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
    const turnPolicy = resolveTurnModeAccounting(
      userMessage.mode || 'ic',
      result,
      userMessage.text,
    );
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
    nextRpg.xp = Math.max(0, nextRpg.xp + turnPolicy.effectiveXpDelta);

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

    if (!turnPolicy.isOoc && delta.statGains) {
      for (const key of ['str', 'agi', 'int', 'cha', 'lck'] as const) {
        const gain = Math.round(toFiniteNumber(delta.statGains[key], 0));
        if (gain !== 0) {
          nextRpg.stats[key] = Math.max(1, nextRpg.stats[key] + gain);
        }
      }
    }

    // Usage-based Stat Mastery progression (disabled on OOC Director beats)
    const masteryInputs = turnPolicy.effectiveStatMasteryGains;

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

    // Apply Skill Mastery gains from TurnResult + active skill callouts in user input (IC only)
    const creditedSkillIds = new Set<string>();
    if (turnPolicy.allowPassiveSkillMastery) {
      for (const sm of turnPolicy.effectiveSkillMasteryGains) {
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
    }

    // Overhauled Dynamic Quests
    const questEval = applyDynamicQuestUpdates(nextRpg.quests, delta.questUpdates, nextTurn);
    nextRpg.quests = questEval.quests;

    // Slot-limited Inventory enforcement (coerce any object items like {name, description, rarity} to string)
    const coerceTextEntry = (val: unknown): string => {
      if (typeof val === 'string') return val.trim();
      if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
      if (val && typeof val === 'object') {
        const obj = val as Record<string, unknown>;
        const candidate =
          obj.name ?? obj.title ?? obj.label ?? obj.summary ?? obj.text ?? obj.description;
        if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
      }
      return '';
    };
    const maxSlots = nextRpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS;
    let nextItems = base.items.map(coerceTextEntry).filter(Boolean);
    if (Array.isArray(result.removedItems) && result.removedItems.length > 0) {
      const removedSet = new Set(result.removedItems.map(coerceTextEntry).filter(Boolean));
      nextItems = nextItems.filter((item) => !removedSet.has(item));
    }
    if (Array.isArray(result.newItems) && result.newItems.length > 0) {
      for (const rawItem of result.newItems) {
        const item = coerceTextEntry(rawItem);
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

    const usedPortraitsInBatch = collectUsedPortraitUrls({ ...base, cast: nextCast });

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
            excludeUrls: usedPortraitsInBatch,
            genre: base.world.genre,
            stats: nc.stats,
            skills: nc.skills,
            personalityTraits: nc.personalityTraits,
            backstory: nc.backstory,
            initialEmotion: nc.initialEmotion || 'neutral',
            initialKnownFields: nc.initialKnownFields,
            isNewlyEncountered: true,
          });
          if (generatedNpc.portraitUrl) {
            usedPortraitsInBatch.add(generatedNpc.portraitUrl);
          }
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
    let haremSyncedCast = haremUpdate.cast;
    const nextHaremState = haremUpdate.harem;
    if (haremUpdate.affinityEntries.length > 0) {
      newAffinityEntries.push(...haremUpdate.affinityEntries);
    }

    if (Array.isArray(result.npcRelationUpdates) && result.npcRelationUpdates.length > 0) {
      const clampVal = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
      haremSyncedCast = haremSyncedCast.map((actor) => {
        const actorLower = actor.name.toLowerCase();
        const updatesForActor = result.npcRelationUpdates!.filter((u) => {
          const name = u.actorName?.trim().toLowerCase();
          return name && (name === actorLower || actorLower.includes(name));
        });
        if (updatesForActor.length === 0) return actor;
        const nextRelations = { ...(actor.npcRelationships || {}) };
        for (const u of updatesForActor) {
          const targetNameClean = u.targetName?.trim();
          if (!targetNameClean) continue;
          const targetMember = haremSyncedCast.find(
            (t) =>
              t.id !== actor.id &&
              (t.name.toLowerCase() === targetNameClean.toLowerCase() ||
                t.name.toLowerCase().includes(targetNameClean.toLowerCase())),
          );
          const targetKey = targetMember?.id || `npc-${targetNameClean.toLowerCase()}`;
          const prevRel = nextRelations[targetKey];
          const delta = u.affinityDelta || 0;
          const nextAffinity = clampVal((prevRel?.affinity ?? 50) + delta);
          const nextAttitude = u.attitude || prevRel?.attitude || 'neutral';
          nextRelations[targetKey] = {
            targetCharId: targetKey,
            targetName: targetMember?.name || targetNameClean,
            attitude: nextAttitude,
            affinity: nextAffinity,
            trust: clampVal((prevRel?.trust ?? 50) + (delta > 0 ? Math.round(delta * 0.7) : Math.round(delta * 0.5))),
            rivalry: clampVal(
              (prevRel?.rivalry ?? (nextAttitude === 'rival' ? 55 : 15)) +
                (nextAttitude === 'rival' || nextAttitude === 'hostile' ? 10 : 0),
            ),
            friendship: clampVal(
              (prevRel?.friendship ?? 50) +
                (nextAttitude === 'friend' || nextAttitude === 'ally' ? Math.max(5, delta) : Math.round(delta * 0.5)),
            ),
            lastInteractionTime: `เทิร์น ${nextTurn}`,
            summary: u.summary || prevRel?.summary || `ความสัมพันธ์กับ ${targetNameClean} เปลี่ยนแปลง`,
          };
        }
        return {
          ...actor,
          npcRelationships: nextRelations,
        };
      });
    }

    const newMemoryText = coerceTextEntry(result.newMemory);
    const basePlusTurnMemories = newMemoryText
      ? [...base.memories.map(coerceTextEntry).filter(Boolean), newMemoryText]
      : base.memories.map(coerceTextEntry).filter(Boolean);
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

    const personalityRes = turnPolicy.allowTraitShifts
      ? applyDynamicPersonalityShifts(
          base.world.protagonist.personalityProfile,
          result.protagonistTraitShifts,
          nextTurn,
          userMessage.text,
        )
      : {
          profile:
            base.world.protagonist.personalityProfile ||
            buildDefaultPersonalityProfile(base.world.protagonist.persona),
        };

    const nextProtagonistRaw = {
      ...base.world.protagonist,
      gender: result.protagonistUpdate?.gender || base.world.protagonist.gender,
      appearance: result.protagonistUpdate?.appearance?.trim() || base.world.protagonist.appearance,
      role: result.protagonistUpdate?.role?.trim() || base.world.protagonist.role,
      persona:
        result.protagonistUpdate?.persona?.trim() ||
        (personalityRes.profile.traits.length > 0
          ? personalityRes.profile.summary
          : base.world.protagonist.persona),
      personalityProfile: personalityRes.profile,
      currentEmotion: nextProtagonistEmotion,
    };
    const nextProtagonist = synchronizeCharacterIdentity(nextProtagonistRaw, {
      genre: base.world.genre,
      excludeUrls: collectUsedPortraitUrls({ ...base, cast: haremSyncedCast }, { ignoreProtagonist: true }),
      forcePortraitRefresh:
        Boolean(result.protagonistUpdate?.gender) &&
        result.protagonistUpdate?.gender !== base.world.protagonist.gender,
    });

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
      turnsInEpisode: turnPolicy.advanceEpisodeTurn
        ? base.turnsInEpisode + 1
        : base.turnsInEpisode,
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
    const minutesToAdvance = turnPolicy.worldMinutesToAdvance;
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

    const baseFamilyTree =
      tickedSession.familyTree ||
      buildInitialFamilyTree(tickedSession.world, witnessRes.nextCast, nextTurn);
    let nextFamilyTree = applyAiFamilyUpdates(
      baseFamilyTree,
      result.familyUpdates,
      witnessRes.nextCast,
      nextTurn,
    );
    const proNode = nextFamilyTree.nodes.find((n) => n.isProtagonist || n.id === 'fam-protagonist');
    if (proNode) {
      nextFamilyTree = updateFamilyNode(nextFamilyTree, proNode.id, {
        name: tickedSession.world.protagonist.name,
        gender: tickedSession.world.protagonist.gender,
        roleTitle: tickedSession.world.protagonist.role,
        portraitUrl: tickedSession.world.protagonist.portraitUrl,
      });
    }

    const sovereignSyncedSession = applySovereignTurnUpdates(
      {
        ...tickedSession,
        cast: witnessRes.nextCast,
        familyTree: nextFamilyTree,
        consequenceFlags: nextFlags,
        storyBranches: nextBranches,
        worldEventLedger: nextLedger,
      },
      result,
    );

    const preBusSession: SessionState = sovereignSyncedSession;

    const turnDomainEvents: StoryDomainEvent[] = [];
    if (affinityDelta !== 0) {
      const primaryTarget = witnessRes.nextCast.find((c) => c.isPrimary) || witnessRes.nextCast[0];
      turnDomainEvents.push({
        id: `evt-turn-rel-${nextTurn}-${Date.now()}`,
        type: 'relationship_changed',
        sourceSystem: 'relationships',
        turn: nextTurn,
        summary: primaryTarget
          ? `ความสัมพันธ์ ${primaryTarget.name} เปลี่ยน ${affinityDelta > 0 ? `+${affinityDelta}` : affinityDelta}%`
          : `ความสัมพันธ์เปลี่ยน ${affinityDelta}%`,
        payload: {
          castId: primaryTarget?.id,
          characterName: primaryTarget?.name,
          delta: affinityDelta,
          newAffinity: primaryTarget?.affinity,
          factionId: primaryTarget?.affiliationFactionId,
        },
      });
    }
    if (Array.isArray(result.familyUpdates) && result.familyUpdates.length > 0) {
      turnDomainEvents.push({
        id: `evt-turn-fam-${nextTurn}-${Date.now()}`,
        type: 'family_bond_added',
        sourceSystem: 'family',
        turn: nextTurn,
        summary: `ผังครอบครัวอัปเดตสายสัมพันธ์ใหม่ (${result.familyUpdates.map((u) => u.name).join(', ')})`,
        payload: {
          characterName: result.familyUpdates[0]?.name,
          relationType: result.familyUpdates[0]?.relationType || 'blood_oath',
        },
      });
    }
    if (
      result.politicsDeltas &&
      (result.politicsDeltas.standingDeltas ||
        result.politicsDeltas.powerDeltas ||
        result.politicsDeltas.newEdict ||
        result.politicsDeltas.eventNote)
    ) {
      const standingEntries = Object.entries(result.politicsDeltas.standingDeltas || {});
      const firstFactionEntry = standingEntries[0];
      turnDomainEvents.push({
        id: `evt-turn-pol-${nextTurn}-${Date.now()}`,
        type: 'politics_acted',
        sourceSystem: 'politics',
        turn: nextTurn,
        summary:
          result.politicsDeltas.eventNote ||
          `การเมืองแปรเปลี่ยน: ${
            standingEntries.length > 0
              ? standingEntries.map(([fid]) => fid).join(', ')
              : result.politicsDeltas.newEdict?.title || 'กระแสอำนาจขยับ'
          }`,
        payload: {
          factionId: firstFactionEntry?.[0] || result.politicsDeltas.newEdict?.issuerFactionId,
          delta: firstFactionEntry?.[1] || 0,
        },
      });
    }
    if (
      result.economyDeltas &&
      (result.economyDeltas.walletDelta ||
        result.economyDeltas.taxDelta ||
        result.economyDeltas.priceShocks)
    ) {
      turnDomainEvents.push({
        id: `evt-turn-eco-${nextTurn}-${Date.now()}`,
        type: 'economy_traded',
        sourceSystem: 'economy',
        turn: nextTurn,
        summary: result.economyDeltas.ledgerNote || `กระแสเศรษฐกิจขยับใน ${activeLocShort}`,
        payload: {
          amount: Math.abs(result.economyDeltas.walletDelta || 0),
        },
      });
    }
    if (result.mapNode?.name) {
      turnDomainEvents.push({
        id: `evt-turn-map-${nextTurn}-${Date.now()}`,
        type: 'map_traveled',
        sourceSystem: 'map',
        turn: nextTurn,
        summary: `เปิดพื้นที่/เคลื่อนพลสู่ ${result.mapNode.name}`,
        payload: {
          nodeId: nextMap.currentNodeId,
          locationName: result.mapNode.name,
        },
      });
    }
    if (Array.isArray(result.businessUpdates) && result.businessUpdates.length > 0) {
      turnDomainEvents.push({
        id: `evt-turn-biz-${nextTurn}-${Date.now()}`,
        type: 'business_established',
        sourceSystem: 'sovereign',
        turn: nextTurn,
        summary: `กิจการ "${result.businessUpdates[0].name}" อัปเดตสถานะในเนื้อเรื่อง`,
        payload: { ventureName: result.businessUpdates[0].name },
      });
    }
    if (Array.isArray(result.marriageUpdates) && result.marriageUpdates.length > 0) {
      turnDomainEvents.push({
        id: `evt-turn-mar-${nextTurn}-${Date.now()}`,
        type: 'political_marriage_proposed',
        sourceSystem: 'sovereign',
        turn: nextTurn,
        summary: `พันธะวิวาห์การเมือง: ${result.marriageUpdates[0].partnerName} (${result.marriageUpdates[0].status})`,
        payload: { partnerName: result.marriageUpdates[0].partnerName },
      });
    }

    let enrichedPreBus: SessionState = preBusSession;

    // Handle AI-discovered clues into Investigation Board
    if (Array.isArray(result.newClues) && result.newClues.length > 0) {
      for (const c of result.newClues) {
        if (!c?.title) continue;
        const clueRes = discoverInvestigationClue(enrichedPreBus, {
          title: c.title,
          detail: c.detail || c.title,
          sourceSystem: 'story',
          sourceLabel: `เนื้อเรื่อง · ${activeLocShort}`,
          reliability: c.reliability || 'corroborated',
          relatedNpcName: c.relatedNpcName,
        });
        if (clueRes.added) {
          enrichedPreBus = clueRes.session;
          turnDomainEvents.push({
            id: `evt-turn-clue-${nextTurn}-${Date.now()}-${Math.floor(Math.random() * 100)}`,
            type: 'clue_discovered',
            sourceSystem: 'investigation',
            turn: nextTurn,
            summary: `พบเบาะแสใหม่: ${c.title}`,
            payload: { clueTitle: c.title },
          });
        }
      }
    }

    // Handle crafted/dropped gear rewards from TurnResult
    if (Array.isArray(result.craftedLoot) && result.craftedLoot.length > 0) {
      const lootGear: GearItem[] = result.craftedLoot
        .filter((l) => l && l.name)
        .map((l, idx) => ({
          id: `gear-turn-${nextTurn}-${Date.now()}-${idx}`,
          name: l.name,
          slot: l.slot || 'accessory',
          rarity: l.rarity || 'Rare',
          statBonuses: l.statBonuses || { lck: 1 },
          traitLabel: 'ค้นพบจากเหตุการณ์',
          description: l.description || `อุปกรณ์ที่ได้รับระหว่างเหตุการณ์ ณ ${activeLocShort}`,
          craftedAtTurn: nextTurn,
          valueGold: 35,
        }));
      if (lootGear.length > 0) {
        enrichedPreBus = {
          ...enrichedPreBus,
          gearInventory: [...lootGear, ...(enrichedPreBus.gearInventory || [])],
        };
      }
    }

    // Handle Tactical Enemy Hint from TurnResult (strictly encounter-gated)
    if (result.tacticalEnemyHint?.name) {
      enrichedPreBus = startTacticalEncounter(enrichedPreBus, 'ai_scene', result.tacticalEnemyHint);
    }

    // Evaluate NPC Drama triggers (from AI or relationship thresholds)
    enrichedPreBus = evaluateAndQueueNpcDrama(enrichedPreBus, result.npcDramaTriggered || null);

    return turnDomainEvents.length > 0
      ? dispatchStoryBusEvents(enrichedPreBus, turnDomainEvents).session
      : enrichedPreBus;
  };

  const executeTurn = async (
    baseSession: SessionState,
    text: string,
    mode: InputMode,
    rerollPrevious = '',
    outboxItemId?: string,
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
        priority: 'story',
        autoRetryShortCooldown: false,
        signal: controller.signal,
        remoteCall: async () => {
          try {
            return await requestAiTurnStream(
              baseSession,
              cleanText,
              mode,
              settings,
              rerollPrevious,
              {
                signal: controller.signal,
                onStatus: ({ stage, label, reset }) => {
                  if (reset) setStreamingText('');
                  const targetName = label || activeProviderLabel;
                  if (stage === 'retrying') {
                    setStreamStatusLabel(label || 'กำลังรอจังหวะลองส่งซ้ำอัตโนมัติ...');
                  } else if (stage === 'fallback') {
                    setStreamStatusLabel(`สลับไปใช้โมเดลสำรองฟรี (${targetName})...`);
                  } else if (stage === 'streaming') {
                    setStreamStatusLabel(`กำลังเขียนเนื้อเรื่อง (${targetName})...`);
                  } else {
                    setStreamStatusLabel(
                      label || `กำลังเชื่อมต่อ ${targetName} Free Tier...`,
                    );
                  }
                },
                onChunk: (accumulated) => {
                  setStreamingText(accumulated);
                },
              },
            );
          } catch (streamErr) {
            if (isAbortError(streamErr) || controller.signal.aborted) {
              throw streamErr;
            }
            const errCode = (streamErr as ApiError)?.code || '';
            const errMsg = streamErr instanceof Error ? streamErr.message : String(streamErr || '');
            const isRecoverableStreamStall =
              errCode === 'AI_TIMEOUT' ||
              errCode === 'CLIENT_TIMEOUT' ||
              errCode === 'AI_INVALID_OUTPUT' ||
              /TIMEOUT|EMPTY_OR_INVALID_STREAM_OUTPUT|network|fetch/i.test(errMsg);
            if (!isRecoverableStreamStall) {
              throw streamErr;
            }
            setStreamingText('');
            setStreamStatusLabel('สตรีมใช้เวลานานเกินกำหนด กำลังเว้นจังหวะแล้วสลับไปโหมดตอบรับด่วน...');
            await aiRequestManager.waitRetryBackoff(1_500, controller.signal);
            return await requestAiTurn(
              baseSession,
              cleanText,
              mode,
              { ...settings, aiThinkingDepth: 'fast' },
              rerollPrevious,
              controller.signal,
            );
          }
        },
      });
      const result = turnExec.data;

      if (controller.signal.aborted) return false;

      const updated = applyTurnResult(baseSession, playerMsg, result, nextTurn);
      const committedNarrator = updated.messages[updated.messages.length - 1];
      if (committedNarrator) {
        setLastStreamedMsgId(committedNarrator.id);
      }
      setSession(updated);

      // Background AI portrait overflow for new NPCs when curated gender catalog is exhausted
      const overflowNpcs = updated.cast
        .filter(
          (c) =>
            c.pendingAiPortrait &&
            !baseSession.cast.some((prevC) => prevC.id === c.id),
        )
        .slice(0, 2);
      if (overflowNpcs.length > 0) {
        const targetSessId = updated.sessionId;
        const genreSnapshot = updated.world.genre;
        const matureSnapshot = Boolean(updated.matureMode);
        for (const npc of overflowNpcs) {
          void aiRequestManager
            .execute({
              mode: freeMode,
              priority: 'background',
              coalesceKey: `portrait:${targetSessId}:${npc.id}`,
              suppressGlobalCooldown: true,
              remoteCall: () =>
                requestAiPortrait(
                  {
                    name: npc.name,
                    gender: npc.gender,
                    role: npc.role,
                    appearance: npc.appearance || npc.role,
                    mood: npc.mood || 'สงบนิ่ง',
                    genre: genreSnapshot,
                    voiceTone: npc.voiceTone,
                    matureMode: matureSnapshot,
                  },
                  settings,
                ),
            })
            .then((res) => {
              if (!res.data) return;
              const aiUrl = res.data;
              updatePortraitForSession(npc.id, aiUrl, targetSessId);
            })
            .catch(() => {});
        }
      }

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
              priority: 'background',
              coalesceKey: `memory:${targetSessionId}:${turnRangeLabel}`,
              suppressGlobalCooldown: true,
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
      const overflowedItems = (result.newItems || [])
        .map((item) =>
          typeof item === 'string'
            ? item.trim()
            : item && typeof item === 'object'
              ? String((item as Record<string, unknown>).name || '').trim()
              : '',
        )
        .filter((item) => item && !updated.items.includes(item));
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
      setPendingOutbox((prev) =>
        outboxItemId
          ? removePendingTurnAction(prev, outboxItemId)
          : prev.filter(
              (item) =>
                !(
                  item.sessionId === baseSession.sessionId &&
                  item.userInput === cleanText &&
                  item.mode === mode
                ),
            ),
      );
      if (settings.ttsAutoPlay) {
        const latestNarrator = updated.messages[updated.messages.length - 1];
        if (latestNarrator) handleSpeakThai(latestNarrator, true);
      }
      return true;
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        if (outboxItemId) {
          setPendingOutbox((prev) =>
            updatePendingTurnActionStatus(prev, outboxItemId, { status: 'awaiting_user' }),
          );
        }
        return false;
      }
      if (isTurnRetrySkippedError(err)) {
        setPendingOutbox((prev) =>
          enqueuePendingTurnAction(prev, {
            id: outboxItemId,
            sessionId: baseSession.sessionId,
            userInput: cleanText,
            mode,
            rerollPrevious: rerollPrevious || undefined,
            lastErrorCode: 'RETRY_WAIT_SKIPPED',
            lastErrorMessage: 'ข้ามการรออัตโนมัติ — พร้อมส่งซ้ำทันที',
            status: 'awaiting_user',
          }),
        );
        clearAiError();
        showToast('ข้ามการรออัตโนมัติและบันทึกคำสั่งเข้ากล่องค้างส่งแล้ว', 'info');
        return false;
      }
      const errCode = err instanceof ApiError ? err.code : undefined;
      const errMsg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างสร้างเรื่องราว';
      setPendingOutbox((prev) =>
        enqueuePendingTurnAction(prev, {
          id: outboxItemId,
          sessionId: baseSession.sessionId,
          userInput: cleanText,
          mode,
          rerollPrevious: rerollPrevious || undefined,
          lastErrorCode: errCode,
          lastErrorMessage: errMsg,
          status: 'awaiting_user',
        }),
      );
      reportAiError(err, 'เกิดข้อผิดพลาดระหว่างสร้างเรื่องราว', async () => {
        const ok = await executeTurn(baseSession, cleanText, mode, rerollPrevious, outboxItemId);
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
      const eff = computeEffectiveStats(session);
      const statVal = eff.stats[diceStat] || session.rpg.stats[diceStat] || 10;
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
        priority: 'story',
        autoRetryShortCooldown: true,
        maxAutoRetries: 2,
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
      const synthesizedWorldRaw: WorldConfig = {
        ...rawWorld,
        isStorytellerBlank: false,
        unboundCreativity: true,
        toneTags:
          genesisInput.genres.length > 0
            ? [...genesisInput.genres]
            : rawWorld.toneTags,
        powerTags:
          genesisInput.powerSystems.length > 0
            ? [...genesisInput.powerSystems]
            : rawWorld.powerTags,
        powerSpecs:
          genesisInput.powerSpecs && genesisInput.powerSpecs.length > 0
            ? genesisInput.powerSpecs.map((s) => ({ ...s }))
            : rawWorld.powerSpecs,
        sovereignPreset: genesisInput.sovereignPreset || rawWorld.sovereignPreset,
        genreCohesion:
          rawWorld.genreCohesion ||
          synthesizeGenreCohesion(
            genesisInput.genres.length > 0
              ? genesisInput.genres
              : ['Isekai', 'Dark Fantasy', 'Fantasy', 'Medieval'],
            genesisInput.powerSpecs?.length
              ? genesisInput.powerSpecs
              : genesisInput.powerSystems,
            genesisInput.worldScale,
          ),
        protagonist: synchronizeCharacterIdentity(
          {
            ...rawWorld.protagonist,
            name: genesisInput.protagonistName?.trim() || rawWorld.protagonist.name,
            gender: genesisInput.protagonistGender || rawWorld.protagonist.gender || 'ชาย',
            portraitUrl:
              genesisInput.protagonistPortraitUrl &&
              isPortraitCompatibleWithGender(
                genesisInput.protagonistPortraitUrl,
                genesisInput.protagonistGender || rawWorld.protagonist.gender || 'ชาย',
              )
                ? genesisInput.protagonistPortraitUrl
                : rawWorld.protagonist.portraitUrl,
          },
          { genre: rawWorld.genre },
        ),
        companion: rawWorld.companion
          ? synchronizeCharacterIdentity(rawWorld.companion, { genre: rawWorld.genre })
          : null,
        isMature: effectiveAdult.enabled || Boolean(rawWorld.isMature),
        adultProfile: effectiveAdult.enabled
          ? effectiveAdult
          : normalizeAdultProfile(rawWorld.adultProfile, Boolean(rawWorld.isMature)),
        haremConfig: effectiveHaremConfig,
      };
      const synthesizedWorld = normalizeWorldConfig(synthesizedWorldRaw);

      setCharChatError(null);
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

    await executeTurn(session, text, inputMode);
  };

  const handleResendOutboxAction = async (item: PendingTurnAction) => {
    if (isGenerating || isGeneratingOpening || isGeneratingRecap) return;
    if (aiRuntime.cooldownActive) {
      try {
        await resetAiCooldown();
      } catch {
        aiRequestManager.clearCooldown();
      }
    }
    setPendingOutbox((prev) =>
      updatePendingTurnActionStatus(prev, item.id, { status: 'retrying' }),
    );
    await executeTurn(
      session,
      item.userInput,
      item.mode,
      item.rerollPrevious || '',
      item.id,
    );
  };

  const handleEditOutboxAction = (item: PendingTurnAction) => {
    setInputMode(item.mode);
    setInputText(item.userInput);
    setPendingOutbox((prev) => removePendingTurnAction(prev, item.id));
    clearAiError();
    showToast('นำคำสั่งกลับเข้าช่องพิมพ์เพื่อแก้ไขแล้ว', 'info');
  };

  const handleDiscardOutboxAction = (item: PendingTurnAction) => {
    setPendingOutbox((prev) => removePendingTurnAction(prev, item.id));
    clearAiError();
    showToast('ยกเลิกคำสั่งค้างส่งแล้ว', 'info');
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
        priority: 'interactive',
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
        priority: 'interactive',
        coalesceKey: `suggestions:${session.sessionId}:${session.turn}`,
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

  const handleSaveSlot = (customLabel: string) => {
    const label =
      customLabel.trim() ||
      `${session.world.title} · ARC ${session.arcNumber} EP.${session.episodeNumber}`;
    const slot: SaveSlot = {
      id: `save-${Date.now()}`,
      label,
      savedAt: new Date().toLocaleString('th-TH'),
      session,
    };
    setSaves((prev) => [slot, ...prev]);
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
        setCharChatError(null);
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
    const busSynced = dispatchStoryBusEvents(stamped, [
      {
        id: `evt-trade-${Date.now()}`,
        type: 'economy_traded',
        sourceSystem: 'economy',
        turn: stamped.turn,
        summary: res.message,
        payload: { amount: res.profitOrSpent, action },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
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
    const busSynced = dispatchStoryBusEvents(stamped, [
      {
        id: `evt-invest-${Date.now()}`,
        type: 'economy_invested',
        sourceSystem: 'economy',
        turn: stamped.turn,
        summary: res.message,
        payload: { enterpriseName, amount },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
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
    const busSynced = dispatchStoryBusEvents(stamped, [
      {
        id: `evt-pol-${Date.now()}`,
        type: 'politics_acted',
        sourceSystem: 'politics',
        turn: stamped.turn,
        summary: res.message,
        payload: { factionId, actionType, delta: actionType === 'intel_leak' ? -4 : 5 },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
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
    const busSynced = dispatchStoryBusEvents(
      {
        ...res.nextSession,
        lastPlayedAt: new Date().toISOString(),
      },
      [
        {
          id: `evt-inc-${Date.now()}`,
          type: 'politics_incident',
          sourceSystem: 'politics',
          turn: res.nextSession.turn,
          summary: res.ledgerEntry.title,
          payload: { kind, factionId: targetFactionId },
        },
      ],
    ).session;
    setSession(applyMilestoneAchievements(busSynced));
    showToast(res.ledgerEntry.title, kind === 'treaty' ? 'success' : 'info');
  };

  const handleEstablishVenture = (input: {
    name: string;
    sector: BusinessSectorId;
    locationName?: string;
    useKingdomTreasury?: boolean;
  }) => {
    try {
      const res = establishBusinessVenture(session, input);
      soundEngine.playMilestone(settings.sfxEnabled);
      const stamped = { ...res.nextSession, lastPlayedAt: new Date().toISOString() };
      const busSynced = dispatchStoryBusEvents(stamped, res.events).session;
      setSession(applyMilestoneAchievements(busSynced));
      pushFloatingPopups([{ label: `กิจการใหม่!`, tone: 'positive' }]);
      showToast(res.summary, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถก่อตั้งกิจการได้', 'error');
    }
  };

  const handleUpgradeVenture = (ventureId: string) => {
    try {
      const res = upgradeBusinessVenture(session, ventureId);
      soundEngine.playItemUse(settings.sfxEnabled);
      const stamped = { ...res.nextSession, lastPlayedAt: new Date().toISOString() };
      const busSynced = dispatchStoryBusEvents(stamped, res.events).session;
      setSession(applyMilestoneAchievements(busSynced));
      showToast(res.summary, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถขยายกิจการได้', 'error');
    }
  };

  const handleProposeMarriage = (input: {
    partnerName: string;
    partnerCastId?: string;
    partnerGender?: GenderOption;
    houseOrFactionName: string;
    factionId?: string;
    allianceTerms: string;
    dowryOrTribute?: number;
  }) => {
    try {
      const res = proposePoliticalMarriage(session, input);
      soundEngine.playMilestone(settings.sfxEnabled);
      const stamped = { ...res.nextSession, lastPlayedAt: new Date().toISOString() };
      const busSynced = dispatchStoryBusEvents(stamped, res.events).session;
      setSession(applyMilestoneAchievements(busSynced));
      showToast(res.summary, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถยื่นข้อเสนอวิวาห์ได้', 'error');
    }
  };

  const handleFinalizeMarriage = (marriageId: string) => {
    try {
      const res = finalizePoliticalMarriage(session, marriageId);
      soundEngine.playLevelUp(settings.sfxEnabled);
      const stamped = { ...res.nextSession, lastPlayedAt: new Date().toISOString() };
      const busSynced = dispatchStoryBusEvents(stamped, res.events).session;
      setSession(applyMilestoneAchievements(busSynced));
      pushFloatingPopups([{ label: `พันธมิตรวิวาห์!`, tone: 'level' }]);
      showToast(res.summary, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถประกอบพิธีวิวาห์ได้', 'error');
    }
  };

  const handleQuickProposeMarriage = (castId: string) => {
    const target = session.cast.find((c) => c.id === castId);
    if (!target) return;
    handleProposeMarriage({
      partnerName: target.name,
      partnerCastId: target.id,
      partnerGender: target.gender,
      houseOrFactionName:
        target.clanAffiliation ||
        session.politics?.factions.find((f) => f.id === target.affiliationFactionId)?.name ||
        `ตระกูลของ ${target.name}`,
      factionId: target.affiliationFactionId,
      allianceTerms: `สัญญาวิวาห์พันธมิตรกับ ${target.name} เพื่อเสริมอำนาจในแคว้น`,
      dowryOrTribute: 300,
    });
  };

  const handleEnactDecree = (
    decreeIdOrCustom: string | { title: string; summary: string; cost?: number },
  ) => {
    try {
      const res = enactSovereignDecree(session, decreeIdOrCustom);
      soundEngine.playMilestone(settings.sfxEnabled);
      const stamped = { ...res.nextSession, lastPlayedAt: new Date().toISOString() };
      const busSynced = dispatchStoryBusEvents(stamped, res.events).session;
      setSession(applyMilestoneAchievements(busSynced));
      showToast(res.summary, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถประกาศกฤษฎีกาได้', 'error');
    }
  };

  const handleDevelopKingdom = (districtType: KingdomDistrictType) => {
    try {
      const res = developKingdomDomain(session, districtType);
      soundEngine.playMilestone(settings.sfxEnabled);
      const stamped = { ...res.nextSession, lastPlayedAt: new Date().toISOString() };
      const busSynced = dispatchStoryBusEvents(stamped, res.events).session;
      setSession(applyMilestoneAchievements(busSynced));
      pushFloatingPopups([{ label: `พัฒนาเขตแคว้น!`, tone: 'positive' }]);
      showToast(res.summary, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถพัฒนาเขตได้', 'error');
    }
  };

  const handlePromoteRole = (nextTier: AuthorityTier, nextRoleTitle: string) => {
    const cleanTitle = nextRoleTitle.trim();
    if (!cleanTitle) return;
    soundEngine.playLevelUp(settings.sfxEnabled);
    setSession((prev) => {
      const baseTree = prev.familyTree || buildInitialFamilyTree(prev.world, prev.cast, prev.turn);
      const proNode = baseTree.nodes.find((n) => n.isProtagonist || n.id === 'fam-protagonist');
      const nextTree = proNode
        ? updateFamilyNode(baseTree, proNode.id, { roleTitle: cleanTitle })
        : baseTree;
      const nextKingdom = prev.kingdom
        ? {
            ...prev.kingdom,
            sovereignRank:
              nextTier === 'sovereign_ruler' ? cleanTitle : prev.kingdom.sovereignRank,
          }
        : prev.kingdom;
      return {
        ...prev,
        lastPlayedAt: new Date().toISOString(),
        world: {
          ...prev.world,
          protagonist: {
            ...prev.world.protagonist,
            role: cleanTitle,
          },
        },
        kingdom: nextKingdom,
        familyTree: nextTree,
        memories: [
          ...(prev.memories || []),
          `${prev.world.protagonist.name} เลื่อนระดับบทบาทสู่ "${cleanTitle}"`,
        ],
      };
    });
    pushFloatingPopups([{ label: `เลื่อนขั้น: ${cleanTitle}`, tone: 'level' }]);
    showToast(`เลื่อนระดับบทบาทเป็น "${cleanTitle}" เรียบร้อยแล้ว`, 'success');
  };

  const handleUpdateProtagonistIdentity = (patch: {
    name?: string;
    gender?: GenderOption;
    role?: string;
    appearance?: string;
    portraitUrl?: string;
  }) => {
    const currentPro = session.world.protagonist;
    const mergedRaw = {
      ...currentPro,
      name: patch.name ?? currentPro.name,
      gender: patch.gender ?? currentPro.gender,
      role: patch.role ?? currentPro.role,
      appearance: patch.appearance ?? currentPro.appearance,
      portraitUrl: patch.portraitUrl ?? currentPro.portraitUrl,
    };
    const syncedPro = synchronizeCharacterIdentity(mergedRaw, {
      genre: session.world.genre,
      excludeUrls: collectUsedPortraitUrls(session, { ignoreProtagonist: true }),
      forcePortraitRefresh:
        !patch.portraitUrl && Boolean(patch.gender && patch.gender !== currentPro.gender),
    });

    if (patch.portraitUrl || (patch.gender && patch.gender !== currentPro.gender)) {
      setPortraitImages((prev) => {
        if (!prev.protagonist) return prev;
        if (patch.portraitUrl || !isPortraitCompatibleWithGender(prev.protagonist, syncedPro.gender)) {
          const next = { ...prev };
          delete next.protagonist;
          return next;
        }
        return prev;
      });
    }

    setSession((prev) => {
      const baseTree = prev.familyTree || buildInitialFamilyTree(prev.world, prev.cast, prev.turn);
      const proNode = baseTree.nodes.find((n) => n.isProtagonist || n.id === 'fam-protagonist');
      const nextTree = proNode
        ? updateFamilyNode(baseTree, proNode.id, {
            name: syncedPro.name,
            gender: syncedPro.gender,
            roleTitle: syncedPro.role,
            portraitUrl: syncedPro.portraitUrl,
          })
        : baseTree;
      return {
        ...prev,
        lastPlayedAt: new Date().toISOString(),
        world: {
          ...prev.world,
          protagonist: syncedPro,
        },
        familyTree: nextTree,
      };
    });
    soundEngine.playItemUse(settings.sfxEnabled);
    showToast(`ซิงค์ตัวตนและ Portrait ของ ${syncedPro.name} (${syncedPro.gender}) แล้ว`, 'success');
  };

  // --- Overhaul Cross-System Handlers ---
  const handleCraftRecipe = (recipeId: string) => {
    const res = craftRecipe(session, recipeId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playItemUse(settings.sfxEnabled);
    const stamped = { ...res.session, lastPlayedAt: new Date().toISOString() };
    const busSynced = dispatchStoryBusEvents(stamped, [
      {
        id: `evt-craft-${Date.now()}`,
        type: 'item_crafted',
        sourceSystem: 'crafting',
        turn: stamped.turn,
        summary: res.message,
        payload: { itemName: res.craftedGear?.name || res.craftedItemName },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
    pushFloatingPopups([{ label: `คราฟต์สำเร็จ!`, tone: 'level' }]);
    showToast(res.message, 'success');
  };

  const handleEquipGear = (gearId: string) => {
    const res = equipGearItem(session, gearId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playItemUse(settings.sfxEnabled);
    const busSynced = dispatchStoryBusEvents(res.session, [
      {
        id: `evt-equip-${Date.now()}`,
        type: 'gear_equipped',
        sourceSystem: 'crafting',
        turn: res.session.turn,
        summary: res.message,
        payload: { gearName: res.equipped?.name, slot: res.equipped?.slot },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
    showToast(res.message, 'success');
  };

  const handleUnequipGear = (slot: EquipmentSlot) => {
    const res = unequipGearSlot(session, slot);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playItemUse(settings.sfxEnabled);
    setSession({ ...res.session, lastPlayedAt: new Date().toISOString() });
    showToast(res.message, 'info');
  };

  const handleChangePartyRole = (memberId: string, role: PartyRole) => {
    const next = setPartyMemberRole(session, memberId, role);
    setSession({ ...next, lastPlayedAt: new Date().toISOString() });
    showToast(`ปรับตำแหน่งปาร์ตี้เป็น ${role.toUpperCase()} แล้ว`, 'info');
  };

  const handleToggleTacticalSkill = (skillId: string) => {
    setSession((prev) => toggleTacticalSkillSelection(prev, skillId));
  };

  const handleFleeTacticalCombat = () => {
    const res = fleeTacticalCombat(session);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playItemUse(settings.sfxEnabled);
    setSession({ ...res.session, lastPlayedAt: new Date().toISOString() });
    showToast(res.message, 'info');
  };

  const handleExecuteTacticalClash = (
    action: 'combo_strike' | 'break_guard' | 'defend_counter',
  ) => {
    const res = executeTacticalClash(session, action);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    if (res.victory) soundEngine.playLevelUp(settings.sfxEnabled);
    else soundEngine.playItemUse(settings.sfxEnabled);

    const stamped = { ...res.session, lastPlayedAt: new Date().toISOString() };
    const finalSession = res.victory
      ? dispatchStoryBusEvents(stamped, [
          {
            id: `evt-combat-${Date.now()}`,
            type: 'combat_resolved',
            sourceSystem: 'combat',
            turn: stamped.turn,
            summary: res.message,
            payload: {
              victory: true,
              damageDealt: res.damageDealt,
              comboName: res.comboTriggered?.name,
              enemyName: session.tacticalState?.enemy?.name,
            },
          },
        ]).session
      : stamped;

    setSession(applyMilestoneAchievements(finalSession));
    pushFloatingPopups([
      {
        label: res.victory ? 'VICTORY!' : `${res.damageDealt} DMG`,
        tone: res.victory ? 'level' : 'accent',
      },
    ]);
    showToast(res.message, res.victory ? 'success' : 'info');
  };

  const handleUpgradeFacility = (facilityId: BaseFacilityId) => {
    const res = upgradeBaseFacility(session, facilityId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playMilestone(settings.sfxEnabled);
    const stamped = { ...res.session, lastPlayedAt: new Date().toISOString() };
    const busSynced = dispatchStoryBusEvents(stamped, [
      {
        id: `evt-base-${Date.now()}`,
        type: 'base_upgraded',
        sourceSystem: 'base',
        turn: stamped.turn,
        summary: res.message,
        payload: { facilityId, facilityName: res.facilityName, level: res.newLevel },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
    pushFloatingPopups([{ label: `ฐาน Lv.${res.newLevel}!`, tone: 'level' }]);
    showToast(res.message, 'success');
  };

  const handleClaimOutpost = (nodeId: string) => {
    const res = claimStrongholdOutpost(session, nodeId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playMilestone(settings.sfxEnabled);
    const busSynced = dispatchStoryBusEvents(res.session, [
      {
        id: `evt-outpost-${Date.now()}`,
        type: 'base_upgraded',
        sourceSystem: 'base',
        turn: res.session.turn,
        summary: res.message,
        payload: { nodeId },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
    showToast(res.message, 'success');
  };

  const handleDeduceCase = (caseId: string) => {
    const res = deduceCaseTruth(session, caseId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playLevelUp(settings.sfxEnabled);
    const stamped = { ...res.session, lastPlayedAt: new Date().toISOString() };
    const busSynced = dispatchStoryBusEvents(stamped, [
      {
        id: `evt-case-${Date.now()}`,
        type: 'case_solved',
        sourceSystem: 'investigation',
        turn: stamped.turn,
        summary: res.message,
        payload: { caseTitle: res.solvedCase?.title },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
    pushFloatingPopups([{ label: 'CASE SOLVED!', tone: 'level' }]);
    showToast(res.message, 'success');
  };

  const handleResolveNpcDrama = (eventId: string, choiceId: string) => {
    const res = resolveNpcDramaChoice(session, eventId, choiceId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playMilestone(settings.sfxEnabled);
    const busSynced = dispatchStoryBusEvents(res.session, [
      {
        id: `evt-drama-${Date.now()}`,
        type: 'npc_drama_resolved',
        sourceSystem: 'npc_drama',
        turn: res.session.turn,
        summary: res.message,
        payload: { eventId, choiceId },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
    showToast(res.message, 'success');
  };

  const handlePrivateChatSpecialAction = (
    characterId: string,
    action: PrivateChatSpecialAction,
    itemName?: string,
  ) => {
    const res = performPrivateChatAction(session, characterId, action, itemName);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playItemUse(settings.sfxEnabled);
    const events: StoryDomainEvent[] = [];
    if (res.discoveredClueTitle) {
      events.push({
        id: `evt-chat-clue-${Date.now()}`,
        type: 'clue_discovered',
        sourceSystem: 'investigation',
        turn: res.session.turn,
        summary: `เบาะแสจากแชทส่วนตัว: ${res.discoveredClueTitle}`,
        payload: { clueTitle: res.discoveredClueTitle },
      });
    } else {
      events.push({
        id: `evt-chat-act-${Date.now()}`,
        type: 'relationship_changed',
        sourceSystem: 'relationships',
        turn: res.session.turn,
        summary: res.message,
        payload: { castId: characterId, delta: 4 },
      });
    }
    const busSynced = dispatchStoryBusEvents(res.session, events).session;
    setSession(applyMilestoneAchievements(busSynced));
    showToast(res.message, 'success');
  };

  const handleToggleAchievementPerk = (perkId: string) => {
    const res = toggleEquipAchievementPerk(session, perkId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playItemUse(settings.sfxEnabled);
    setSession({ ...res.session, lastPlayedAt: new Date().toISOString() });
    showToast(res.message, 'success');
  };

  const handleResolveTravelEncounter = (choiceId: string) => {
    const encounter = session.activeTravelEncounter;
    if (!encounter) return;
    const res = resolveTravelEncounter(session, encounter, choiceId);
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    soundEngine.playMilestone(settings.sfxEnabled);
    const events: StoryDomainEvent[] = [
      {
        id: `evt-trav-enc-${Date.now()}`,
        type: 'travel_encounter_resolved',
        sourceSystem: 'map',
        turn: res.session.turn,
        summary: res.message,
        payload: { nodeId: encounter.targetNodeId, nodeName: encounter.targetNodeName },
      },
      {
        id: `evt-fog-${Date.now() + 1}`,
        type: 'fog_cleared',
        sourceSystem: 'map',
        turn: res.session.turn,
        summary: `เปิดหมอกแผนที่: ${encounter.targetNodeName}`,
        payload: { nodeId: encounter.targetNodeId, nodeName: encounter.targetNodeName },
      },
    ];
    if (res.discoveredClueTitle) {
      events.push({
        id: `evt-trav-clue-${Date.now() + 2}`,
        type: 'clue_discovered',
        sourceSystem: 'investigation',
        turn: res.session.turn,
        summary: `พบเบาะแสระหว่างทาง: ${res.discoveredClueTitle}`,
        payload: { clueTitle: res.discoveredClueTitle },
      });
    }
    const targetNode = res.session.map.nodes.find((n) => n.id === encounter.targetNodeId);
    const syncedSceneKey = targetNode
      ? inferSceneKeyForLocation(targetNode.name, targetNode.type, res.session.world, targetNode.sceneKey)
      : res.session.sceneKey;
    const baseAfterTravel: SessionState = {
      ...res.session,
      location: encounter.targetNodeName,
      sceneKey: syncedSceneKey,
    };
    const tacticalSynced = res.launchTactical
      ? startTacticalEncounter(baseAfterTravel, 'travel_ambush')
      : baseAfterTravel;
    const busSession = dispatchStoryBusEvents(tacticalSynced, events).session;
    setSession(applyMilestoneAchievements(busSession));
    setStoryTab('stage');
    showToast(res.message, res.launchTactical ? 'info' : 'success');
  };

  const handleResumeHistory = (item: PlayHistoryItem) => {
    stopSpeech();
    setEditingFeedMsgId(null);
    setCharChatError(null);
    const savedPortraits = sanitizePortraitMap(item.session.portraitImages);
    const bucketPortraits = getPortraitsForSessionId(item.session.sessionId);
    const mergedPortraits =
      Object.keys(savedPortraits).length > 0 ? savedPortraits : bucketPortraits;
    const resumed = normalizeSession({
      ...item.session,
      portraitImages: mergedPortraits,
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
    setCharChatError(null);
    const nowIso = new Date().toISOString();
    const sourcePortraits =
      Object.keys(sanitizePortraitMap(item.session.portraitImages)).length > 0
        ? sanitizePortraitMap(item.session.portraitImages)
        : getPortraitsForSessionId(item.session.sessionId);
    const branchedSessionId = `sess-branch-${Date.now()}`;
    const branched = normalizeSession({
      ...item.session,
      sessionId: branchedSessionId,
      portraitImages: sourcePortraits,
      createdAt: nowIso,
      lastPlayedAt: nowIso,
      currentChapterTitle: `${item.currentChapterTitle} (สายแยก)`,
    });
    if (Object.keys(sourcePortraits).length > 0) {
      setPortraitImages(sourcePortraits, branchedSessionId);
    }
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
      const excludeUrls = collectUsedPortraitUrls(
        session,
        charKey === 'protagonist' ? { ignoreProtagonist: true } : { ignoreCastId: charKey },
      );
      const curatedPortrait = () =>
        resolveCharacterAnimePortrait({
          name: target.name,
          gender: target.gender,
          role: target.role,
          appearance: target.appearance,
          mood: target.mood,
          genre: session.world.genre,
          variantOffset: nextVariant,
          excludeUrls,
        });
      const targetSessId = session.sessionId;
      const res = await aiRequestManager.execute({
        mode: freeMode,
        priority: 'interactive',
        coalesceKey: `portrait:manual:${targetSessId}:${charKey}`,
        remoteCall: () =>
          requestAiPortraitWithMeta(
            { ...target, genre: session.world.genre, matureMode: Boolean(session.matureMode) },
            settings,
          ),
      });

      const aiImageUrl = res.data?.imageUrl || null;
      const resolvedImageUrl = aiImageUrl || curatedPortrait();

      updatePortraitForSession(charKey, resolvedImageUrl, targetSessId);
      clearAiError();
      soundEngine.playItemUse(settings.sfxEnabled);
      if (aiImageUrl) {
        showToast(`วาดภาพอนิเมะ "${target.name}" ด้วย AI เรียบร้อยแล้ว`, 'success');
      } else if (res.data?.errorDetail) {
        showToast(`${res.data.errorDetail} (สลับภาพจากคลังให้แล้ว)`, 'info');
      } else {
        showToast(`เปลี่ยนภาพอนิเมะ "${target.name}" จากคลังภาพอนิเมะเรียบร้อยแล้ว`, 'success');
      }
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
        priority: 'interactive',
        coalesceKey: `scene-cg:${session.sessionId}:${session.turn}`,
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

    const encounter = maybeCreateTravelEncounter(session, node, node.subLocations?.[0]?.id);
    if (encounter) {
      soundEngine.playItemUse(settings.sfxEnabled);
      setSession((prev) => ({
        ...prev,
        activeTravelEncounter: encounter,
      }));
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
              ? {
                  ...n,
                  sceneKey: syncedSceneKey,
                  visitCount: (n.visitCount || 0) + 1,
                  explorationState: n.isCleared ? 'mastered' : 'charted',
                }
              : n,
          ),
        },
      },
      60,
      { reason: 'travel' },
    );
    const traveledSynced = dispatchStoryBusEvents(traveledWithTick, [
      {
        id: `evt-travel-${Date.now()}`,
        type: 'map_traveled',
        sourceSystem: 'map',
        turn: traveledWithTick.turn,
        summary: `เดินทางไปยัง ${locText}`,
        payload: { nodeId: node.id, locationName: locText },
      },
      {
        id: `evt-fog-${Date.now() + 1}`,
        type: 'fog_cleared',
        sourceSystem: 'map',
        turn: traveledWithTick.turn,
        summary: `สำรวจพื้นที่: ${node.name}`,
        payload: { nodeId: node.id, nodeName: node.name },
      },
    ]).session;
    setSession(traveledSynced);
    setStoryTab('stage');
    soundEngine.playItemUse(settings.sfxEnabled);
    executeTurn(
      traveledSynced,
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
    const traveledSubSynced = dispatchStoryBusEvents(traveledSubWithTick, [
      {
        id: `evt-subtravel-${Date.now()}`,
        type: 'map_traveled',
        sourceSystem: 'map',
        turn: traveledSubWithTick.turn,
        summary: `เดินเท้าเข้าสู่ ${locText}`,
        payload: { nodeId: node.id, locationName: locText },
      },
    ]).session;
    setSession(traveledSubSynced);
    setStoryTab('stage');
    soundEngine.playItemUse(settings.sfxEnabled);
    executeTurn(
      traveledSubSynced,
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
        priority: 'interactive',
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
        priority: 'interactive',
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

  const handleSendCharacterModeMessage = async (
    characterId: string,
    text: string,
    baseOverride?: SessionState,
  ) => {
    const clean = text.trim();
    const activeSession = baseOverride || session;
    if (!clean || isSendingCharChat) return;
    const target = activeSession.cast.find((c) => c.id === characterId);
    if (!target) return;

    setCharChatError(null);
    setIsSendingCharChat(true);
    try {
      const freeMode = resolveNormalizedFreeMode(settings);
      const clock = activeSession.worldClock || createInitialWorldClock(activeSession.world);
      const worldTime = formatWorldClockThai(clock);
      const res = await aiRequestManager.execute({
        mode: freeMode,
        priority: 'interactive',
        remoteCall: async () => {
          const remote = await requestAiCharacterChat({
            worldTitle: activeSession.world.title,
            character: target,
            playerMessage: clean,
            recentChat: activeSession.characterChats?.[characterId] || [],
            worldTime,
            location: activeSession.location,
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

      const updated = applyCharacterModeInteraction(activeSession, characterId, clean, res.data);
      const { nextSession: ticked } = runWorldTick(updated, 10, { reason: 'player_turn' });
      const finalSess = applyMilestoneAchievements(ticked);
      setSession(finalSess);
      soundEngine.playAffinityChange(settings.sfxEnabled, res.data.trustDelta + res.data.friendshipDelta);
      if (res.data.memoryCreated) {
        showToast(`บันทึกความทรงจำร่วมกับ ${target.name} แล้ว`, 'success');
      }
      if (settings.ttsAutoPlay) {
        const lastNpcMsg = (finalSess.characterChats?.[characterId] || []).slice(-1)[0];
        if (lastNpcMsg && lastNpcMsg.sender === 'npc') {
          handleSpeakCharacterChatMsg(target, lastNpcMsg);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถส่งข้อความใน Character Mode ได้';
      setCharChatError(msg);
      reportAiError(err, 'ไม่สามารถส่งข้อความใน Character Mode ได้', () => {
        void handleSendCharacterModeMessage(characterId, clean, activeSession);
      });
    } finally {
      setIsSendingCharChat(false);
    }
  };

  const handleRetryCharacterChatLast = async (characterId: string) => {
    if (isSendingCharChat) return;
    const rewound = rewindCharacterChatLastTurn(session, characterId);
    if (!rewound.ok || !rewound.lastPlayerText) {
      showToast('ยังไม่มีข้อความล่าสุดให้ลองตอบใหม่', 'info');
      return;
    }
    setSession(rewound.session);
    await handleSendCharacterModeMessage(characterId, rewound.lastPlayerText, rewound.session);
  };

  const handleRewindCharacterChat = (characterId: string) => {
    if (isSendingCharChat) return;
    stopSpeech();
    const rewound = rewindCharacterChatLastTurn(session, characterId);
    if (!rewound.ok) return;
    setCharChatError(null);
    setSession(rewound.session);
    showToast('ย้อนบทสนทนาส่วนตัวล่าสุด 1 รอบแล้ว', 'info');
  };

  const handleClearCharacterChat = (characterId: string) => {
    if (isSendingCharChat) return;
    stopSpeech();
    setCharChatError(null);
    setSession(clearCharacterChatThread(session, characterId));
    showToast('ล้างประวัติแชทตัวต่อตัวของตัวละครนี้แล้ว', 'info');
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
          setCharChatError(null);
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

  const handleBondAction = (castId: string, action: RelationshipBondActionType) => {
    const res = applyRelationshipBondAction(session, castId, action);
    if (res.events.length === 0) {
      showToast(res.outcomeMessage, 'error');
      return;
    }
    const busSynced = dispatchStoryBusEvents(res.session, res.events).session;
    setSession(applyMilestoneAchievements(busSynced));
    soundEngine.playAffinityChange(settings.sfxEnabled, 5);
    pushFloatingPopups([{ label: res.outcomeMessage, tone: 'positive' }]);
    showToast(res.outcomeMessage, 'success');
  };

  const handleAddFamilyMember = (input: {
    name: string;
    gender: GenderOption;
    roleTitle: string;
    relationType: FamilyRelationType;
    anchorNodeId: string;
    linkedCastId?: string;
    notes?: string;
  }) => {
    const baseTree =
      session.familyTree || buildInitialFamilyTree(session.world, session.cast, session.turn);
    const linkedMember = input.linkedCastId
      ? session.cast.find((c) => c.id === input.linkedCastId)
      : undefined;
    const uniqueFamPortrait = linkedMember?.portraitUrl
      ? linkedMember.portraitUrl
      : resolveUniqueCharacterPortrait({
          name: input.name,
          gender: input.gender,
          role: input.roleTitle,
          genre: session.world.genre,
          excludeUrls: collectUsedPortraitUrls(session),
          seed: String(session.turn),
        }).url;
    const updatedTree = addFamilyMember(
      baseTree,
      {
        ...input,
        portraitUrl: uniqueFamPortrait,
        traits: (linkedMember?.personalityTraits || []).slice(0, 3),
        bondStrength: linkedMember?.affinity ?? 65,
      },
      session.turn,
    );
    const nextCast = linkedMember
      ? session.cast.map((c) =>
          c.id === linkedMember.id ? { ...c, familyRelationToPlayer: input.relationType } : c,
        )
      : session.cast;
    const nextSession: SessionState = {
      ...session,
      cast: nextCast,
      familyTree: updatedTree,
      lastPlayedAt: new Date().toISOString(),
    };
    const busSynced = dispatchStoryBusEvents(nextSession, [
      {
        id: `evt-fam-add-${Date.now()}`,
        type: 'family_bond_added',
        sourceSystem: 'family',
        turn: session.turn,
        summary: `เพิ่มสมาชิกผังครอบครัว: ${input.name} (${input.relationType})`,
        payload: {
          castId: linkedMember?.id,
          characterName: input.name,
          relationType: input.relationType,
          factionId: linkedMember?.affiliationFactionId,
        },
      },
    ]).session;
    setSession(applyMilestoneAchievements(busSynced));
    soundEngine.playMilestone(settings.sfxEnabled);
    showToast(`เพิ่ม "${input.name}" เข้าสู่ผังครอบครัวแล้ว`, 'success');
  };

  const handleLinkFamilyMembers = (
    fromId: string,
    toId: string,
    relationType: FamilyRelationType,
    label?: string,
  ) => {
    const baseTree =
      session.familyTree || buildInitialFamilyTree(session.world, session.cast, session.turn);
    const nextTree = linkFamilyMembers(baseTree, fromId, toId, relationType, label, session.turn);
    const busSynced = dispatchStoryBusEvents(
      { ...session, familyTree: nextTree },
      [
        {
          id: `evt-fam-link-${Date.now()}`,
          type: 'family_bond_added',
          sourceSystem: 'family',
          turn: session.turn,
          summary: `เชื่อมโยงสายสัมพันธ์ในผังครอบครัว (${label || relationType})`,
          payload: { relationType },
        },
      ],
    ).session;
    setSession(applyMilestoneAchievements(busSynced));
    soundEngine.playItemUse(settings.sfxEnabled);
    showToast('เชื่อมโยงสายสัมพันธ์ในผังครอบครัวแล้ว', 'success');
  };

  const handleUpdateFamilyNode = (
    nodeId: string,
    patch: Partial<Omit<FamilyNode, 'id'>>,
  ) => {
    setSession((prev) => {
      const baseTree =
        prev.familyTree || buildInitialFamilyTree(prev.world, prev.cast, prev.turn);
      return {
        ...prev,
        familyTree: updateFamilyNode(baseTree, nodeId, patch),
      };
    });
    showToast('อัปเดตข้อมูลสมาชิกครอบครัวแล้ว', 'success');
  };

  const handleRemoveFamilyNode = (nodeId: string) => {
    setSession((prev) => {
      const baseTree =
        prev.familyTree || buildInitialFamilyTree(prev.world, prev.cast, prev.turn);
      return {
        ...prev,
        familyTree: removeFamilyNodeOrEdge(baseTree, { nodeId }),
      };
    });
    showToast('ลบสมาชิกออกจากผังครอบครัวแล้ว', 'info');
  };

  const handleRemoveFamilyEdge = (edgeId: string) => {
    setSession((prev) => {
      const baseTree =
        prev.familyTree || buildInitialFamilyTree(prev.world, prev.cast, prev.turn);
      return {
        ...prev,
        familyTree: removeFamilyNodeOrEdge(baseTree, { edgeId }),
      };
    });
    showToast('ตัดเส้นสายสัมพันธ์ในผังครอบครัวแล้ว', 'info');
  };

  const handleRenameClan = (clanName: string) => {
    const clean = clanName.trim();
    if (!clean) return;
    setSession((prev) => {
      const baseTree =
        prev.familyTree || buildInitialFamilyTree(prev.world, prev.cast, prev.turn);
      return {
        ...prev,
        familyTree: {
          ...baseTree,
          clanName: clean,
        },
      };
    });
    showToast(`เปลี่ยนชื่อตระกูลเป็น "${clean}" แล้ว`, 'success');
  };

  const handleStorytellerDraftChange = (
    updater: React.SetStateAction<StorytellerGenesisInput>,
  ) => {
    setStorytellerDraft((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (session.storytellerPendingSetup) {
        const nextAdultEnabled =
          settings.contentFilter === 'sfw' ? false : Boolean(next.adultProfile?.enabled);
        const prevAdultEnabled = Boolean(prev.adultProfile?.enabled);
        const safeProfile =
          settings.contentFilter === 'sfw'
            ? { ...DEFAULT_ADULT_PROFILE, enabled: false }
            : normalizeAdultProfile(next.adultProfile, nextAdultEnabled);
        if (
          prevAdultEnabled !== nextAdultEnabled ||
          JSON.stringify(prev.adultProfile) !== JSON.stringify(next.adultProfile)
        ) {
          setSession((curr) =>
            curr.storytellerPendingSetup
              ? {
                  ...curr,
                  matureMode: nextAdultEnabled,
                  adultProfile: safeProfile,
                  world: {
                    ...curr.world,
                    isMature: nextAdultEnabled,
                    adultProfile: safeProfile,
                  },
                }
              : curr,
          );
          if (prevAdultEnabled !== nextAdultEnabled && settings.contentFilter !== 'sfw') {
            showToast(
              nextAdultEnabled
                ? 'เปิด Adult Mode 18+ อัตโนมัติแล้ว · เปลี่ยนเป็นธีม Crimson'
                : 'ปิด Adult Mode 18+ ใน Storyteller แล้ว',
              nextAdultEnabled ? 'info' : 'success',
            );
          }
        }
      }
      return next;
    });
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
              { id: 'settings', label: 'ตั้งค่า', icon: Settings },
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
          <div className="flex-1 flex flex-col max-w-5xl w-full mx-auto px-4 lg:px-8 py-3 gap-3">
            {/* Unified Story Header (OOC-focused clean chrome + collapsible Simulation HUD) */}
            <div className="flex flex-col gap-2.5 pb-2.5 border-b border-white/10">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <div className="text-base sm:text-lg font-semibold text-white truncate max-w-full">
                      {session.world.title}
                    </div>
                    <span className="text-[11px] font-mono text-emerald-300 whitespace-nowrap">
                      Open-End
                    </span>
                    <span
                      data-testid="ai-engine-mode-badge"
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-mono tabular-nums whitespace-nowrap ${
                        aiRuntime.autoRetrying
                          ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                          : aiRuntime.cooldownActive
                            ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                            : aiServerConfigured === false
                              ? 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                              : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                      }`}
                    >
                      {aiRuntime.autoRetrying
                        ? `กำลังรอส่งซ้ำ${aiRuntime.autoRetryMaxAttempts > 0 ? ` ${aiRuntime.autoRetryAttempt}/${aiRuntime.autoRetryMaxAttempts}` : ''} (${Math.ceil(aiRuntime.autoRetryRemainingMs / 1000)}s)`
                        : aiRuntime.cooldownActive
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
                      <span className="text-[11px] font-mono font-semibold text-rose-400 whitespace-nowrap">
                        ADULT 18+ CRIMSON
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono tabular-nums text-[var(--nl-secondary)]">
                      บทที่ {session.arcNumber}.{session.episodeNumber} · จังหวะ {session.turn}
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="text-slate-300">
                      {getCurrentRealmAndSubLocation(session).currentRealm?.name || 'แดนหลัก'} ·{' '}
                      {session.location}
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      เล่นล่าสุด {formatThaiDateTime(session.lastPlayedAt)}
                    </span>
                  </div>
                </div>

                {/* Compact Inline Clock & Simulation HUD Toggle */}
                {(() => {
                  const activeClock = session.worldClock || createInitialWorldClock(session.world);
                  const rippleCount = (session.eventBusLogs || []).length;
                  return (
                    <button
                      type="button"
                      data-testid="toggle-sim-hud-btn"
                      aria-expanded={showSimHud}
                      onClick={() => setShowSimHud((v) => !v)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition-colors shrink-0 whitespace-nowrap ${
                        showSimHud
                          ? 'border-[var(--nl-secondary)]/50 bg-[var(--nl-secondary)]/15 text-white'
                          : 'border-white/10 bg-[var(--nl-surface)] text-slate-200 hover:bg-white/10'
                      }`}
                      title="เปิด/ปิดแผงเวลาโลก ฟ้าอากาศ และชีพจรเหตุการณ์"
                    >
                      <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="font-mono tabular-nums hidden sm:inline">
                        {formatWorldClockThai(activeClock)} · {getWeatherLabelThai(activeClock.weather)}
                      </span>
                      <span className="sm:hidden">เวลาโลก</span>
                      {rippleCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-[11px] text-sky-300">
                          <Activity className="w-3 h-3" />
                          {rippleCount}
                        </span>
                      )}
                      {showSimHud ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  );
                })()}
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start max-w-full">
                <div className="inline-flex items-center p-1 rounded-xl bg-[var(--nl-surface)] border border-white/10 overflow-x-auto max-w-full">
                  {(
                    [
                      { id: 'stage', label: 'เนื้อเรื่อง', icon: BookOpen },
                      { id: 'character', label: 'ตัวละคร', icon: User },
                      { id: 'relationships', label: 'ความสัมพันธ์', icon: Users },
                      { id: 'character_mode', label: 'คุยส่วนตัว', icon: Heart },
                      { id: 'map', label: 'แผนที่', icon: MapIcon },
                      { id: 'economy_politics', label: 'เศรษฐกิจและการเมือง', icon: Landmark },
                      { id: 'world_events', label: 'เหตุการณ์โลก', icon: History },
                      { id: 'achievements', label: 'ความสำเร็จ', icon: Trophy },
                    ] as const
                  )
                    .filter((sub) => visibleStoryTabs.includes(sub.id))
                    .map((sub) => {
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

            {showSimHud && (
              <div data-testid="simulation-hud-drawer" className="space-y-2 animate-nl-entry">
                <WorldClockBar
                  clock={session.worldClock || createInitialWorldClock(session.world)}
                  onAdvanceTime={handleAdvanceWorldTime}
                  onOpenEventsTab={() => setStoryTab('world_events')}
                  eventCount={(session.worldEventLedger || []).length}
                  disabled={isBusy}
                />

                <LiveRippleStrip
                  logs={session.eventBusLogs || []}
                  onJumpToTab={(targetTab) => setStoryTab(targetTab)}
                />
              </div>
            )}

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
                  updatePortraitForSession(charKey, dataUrl)
                }
                onClearPortrait={(charKey) =>
                  updatePortraitForSession(charKey, null)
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
                onEditPlayerTurn={handleEditPlayerTurn}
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
                      updatePortraitForSession(key, dataUrl);
                    }}
                    onClearImage={() => {
                      const key = primaryCast ? primaryCast.id : 'protagonist';
                      updatePortraitForSession(key, null);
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

                {!session.storytellerPendingSetup &&
                  session.tacticalState?.active &&
                  session.tacticalState?.enemy && (
                    <TacticalCombatTray
                      session={session}
                      isBusy={isBusy}
                      onToggleSkill={handleToggleTacticalSkill}
                      onExecuteClash={handleExecuteTacticalClash}
                      onFlee={handleFleeTacticalCombat}
                      onChangePartyRole={handleChangePartyRole}
                      onInjectNarrative={(summary) => handleSendAction(`*ผลปะทะยุทธวิธี: ${summary}*`)}
                    />
                  )}

                {/* Suggested Actions + Dice Check + Composer (Stage Only) */}
                <section className="md:sticky md:bottom-0 z-20 bg-[var(--nl-bg)]/95 backdrop-blur-md pt-3 pb-2 border-t border-[var(--nl-border)] space-y-3">
                  {session.storytellerPendingSetup && (
                    <StorytellerGenesisBar
                      value={storytellerDraft}
                      sfwFiltered={settings.contentFilter === 'sfw'}
                      disabled={isBusy}
                      onChange={handleStorytellerDraftChange}
                      onApplyTemplatePrompt={(text) => setInputText(text)}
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
                          {(() => {
                            const eff = computeEffectiveStats(session).stats;
                            return (
                              <>
                                <option value="str">STR ({eff.str})</option>
                                <option value="agi">AGI ({eff.agi})</option>
                                <option value="int">INT ({eff.int})</option>
                                <option value="cha">CHA ({eff.cha})</option>
                                <option value="lck">LCK ({eff.lck})</option>
                              </>
                            );
                          })()}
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

                  <StageAiStatusAndOutbox
                    aiRuntime={aiRuntime}
                    aiServerConfigured={aiServerConfigured}
                    pendingActions={sessionOutbox}
                    isBusy={isBusy}
                    isRecovering={isRecoveringAi}
                    onRecoverNow={() => void handleRecoverAiNow(true)}
                    onSkipAutoRetry={handleSkipAutoRetryToOutbox}
                    onOpenSettings={() => setActiveTab('settings')}
                    onResendPending={(item) => void handleResendOutboxAction(item)}
                    onEditPending={handleEditOutboxAction}
                    onDiscardPending={handleDiscardOutboxAction}
                  />

                  {aiErrorBanner &&
                    (sessionOutbox.length === 0 ||
                      aiErrorBanner.code === 'FREE_TIER_UNAVAILABLE' ||
                      aiErrorBanner.code === 'MISSING_API_KEY' ||
                      aiErrorBanner.code === 'PERMISSION_DENIED' ||
                      aiErrorBanner.code === 'INVALID_KEY' ||
                      aiErrorBanner.code === 'MISSING_OR_INVALID_KEY_SCOPE') && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs">
                      <div className="flex items-start gap-2 text-rose-100">
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        <div className="leading-relaxed">
                          <div className="font-semibold text-rose-200">
                            {aiErrorBanner.code === 'FREE_TIER_UNAVAILABLE'
                              ? 'โปรเจกต์ของ GEMINI_API_KEY ยังไม่รองรับ Free Tier (403)'
                              : `เชื่อมต่อระบบ AI ฟรีไม่สำเร็จ ${aiErrorBanner.status ? `(${aiErrorBanner.status})` : ''}`}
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

                  {isBusy && !aiRuntime.autoRetrying && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-xl bg-[var(--nl-surface)] border border-white/12 text-xs">
                      <span className="font-mono tabular-nums text-[var(--nl-secondary)]">
                        {streamStatusLabel || 'กำลังประมวลผลคำสั่ง AI...'} · {elapsedSeconds}s
                      </span>
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        กดปุ่มยกเลิกด้านล่างได้ทุกเมื่อ
                      </span>
                    </div>
                  )}

                  {inputMode === 'ooc' && !session.storytellerPendingSetup && (
                    <div
                      data-testid="ooc-director-chips"
                      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-400/20 bg-sky-500/8 px-2.5 py-2"
                    >
                      <span className="text-[11px] font-medium text-sky-200 mr-1 whitespace-nowrap">
                        คำสั่งกำกับด่วน (OOC):
                      </span>
                      {OOC_DIRECTOR_CHIPS.map((chip) => (
                        <button
                          key={chip.id}
                          type="button"
                          disabled={isBusy}
                          onClick={() => setInputText(chip.prompt)}
                          className="rounded-lg border border-sky-400/25 bg-black/30 hover:bg-sky-500/20 px-2.5 py-1 text-[11px] text-sky-100 whitespace-nowrap disabled:opacity-40 transition-colors"
                        >
                          {chip.label}
                        </button>
                      ))}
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
              <CharacterTabView
                session={session}
                settings={settings}
                portraitImages={portraitImages}
                paintingPortraitKey={paintingPortraitKey}
                heroEvolvedNotice={heroEvolvedNotice}
                isBusy={isBusy}
                onAiPaintProtagonist={() => handleAiPaintPortrait('protagonist')}
                onSetProtagonistImage={(dataUrl) =>
                  updatePortraitForSession('protagonist', dataUrl || null)
                }
                onChangeProtagonistVoiceTone={handleChangeProtagonistVoiceTone}
                onPreviewVoiceTone={handlePreviewVoiceTone}
                onAllocateStat={handleAllocateStat}
                onSendSkillAction={(skillName) => {
                  setStoryTab('stage');
                  void handleSendAction(`*ใช้สกิล "${skillName}"*`);
                }}
                onUseInventoryItem={handleUseInventoryItem}
                onDiscardItem={handleDiscardItem}
                onOpenEconomyTab={() => setStoryTab('economy_politics')}
                onOpenAchievementsTab={() => setStoryTab('achievements')}
                onToggleDungeonMind={() =>
                  setSettings((prev) => ({
                    ...prev,
                    dungeonMindEnabled: !prev.dungeonMindEnabled,
                  }))
                }
                onSelectTitle={handleSelectTitle}
                onFuseSkills={handleFuseSkills}
                onTrainSkill={handleTrainSkill}
                onEvolveSkill={handleEvolveSkill}
                onEquipGear={handleEquipGear}
                onUnequipGear={handleUnequipGear}
                onCraftRecipe={handleCraftRecipe}
                onChangePartyRole={handleChangePartyRole}
                onUpdateProtagonistIdentity={handleUpdateProtagonistIdentity}
              />
            )}

            {storyTab === 'relationships' && (
              <RelationshipsTabView
                session={session}
                settings={settings}
                portraitImages={portraitImages}
                paintingPortraitKey={paintingPortraitKey}
                isBusy={isBusy}
                latestNarratorEmotion={latestNarratorMsg?.emotion || session.protagonistEmotion}
                primaryCastId={primaryCast?.id || null}
                onSetPortraitImage={(charId, dataUrl) =>
                  updatePortraitForSession(charId, dataUrl || null)
                }
                onAiPaintPortrait={handleAiPaintPortrait}
                onChangeCastVoiceTone={handleChangeCastVoiceTone}
                onPreviewVoiceTone={handlePreviewVoiceTone}
                onOpenPrivateChat={(charId) => {
                  setSelectedCharModeId(charId);
                  setStoryTab('character_mode');
                }}
                onSendAction={(actionText) => {
                  setStoryTab('stage');
                  void handleSendAction(actionText);
                }}
                onFocusHaremCharacter={(charId) => {
                  const target = session.cast.find((c) => c.id === charId);
                  setSession((prev) => switchSpotlightCharacterInSession(prev, charId));
                  if (target) showToast(`โฟกัส ${target.name} บนเวทีแล้ว`, 'info');
                }}
                onJoinHarem={(charId) => {
                  const target = session.cast.find((c) => c.id === charId);
                  setSession((prev) => ({
                    ...prev,
                    harem: {
                      enabled: true,
                      tone: prev.harem?.tone || 'romantic',
                      harmony: prev.harem?.harmony ?? 75,
                      recentJealousyNote: prev.harem?.recentJealousyNote,
                    },
                    cast: prev.cast.map((c) =>
                      c.id === charId
                        ? {
                            ...c,
                            haremStatus: 'member',
                            haremJoinedTurn: c.haremJoinedTurn || prev.turn,
                          }
                        : c,
                    ),
                    memories: target
                      ? [...prev.memories, `${target.name} ตอบรับคำชวนเข้าร่วมสายสัมพันธ์ฮาเร็มของคุณ`]
                      : prev.memories,
                  }));
                  if (target) showToast(`เชิญ ${target.name} เข้าสู่ฮาเร็มแล้ว`, 'success');
                }}
                onEnableHaremInSession={() => {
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
                onBondAction={handleBondAction}
                onAddFamilyMember={handleAddFamilyMember}
                onLinkFamilyMembers={handleLinkFamilyMembers}
                onUpdateFamilyNode={handleUpdateFamilyNode}
                onRemoveFamilyNode={handleRemoveFamilyNode}
                onRemoveFamilyEdge={handleRemoveFamilyEdge}
                onRenameClan={handleRenameClan}
                onResolveNpcDrama={handleResolveNpcDrama}
                onQuickProposeMarriage={handleQuickProposeMarriage}
              />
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
              onClaimOutpost={handleClaimOutpost}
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
                  {session.memories.map((mem, idx) => {
                    const memLabel =
                      typeof mem === 'string'
                        ? mem
                        : mem && typeof mem === 'object'
                          ? String(
                              (mem as Record<string, unknown>).summary ||
                                (mem as Record<string, unknown>).name ||
                                (mem as Record<string, unknown>).description ||
                                '',
                            )
                          : String(mem || '');
                    return (
                      <div
                        key={idx}
                        className="rounded-xl bg-[var(--nl-bg)] border border-white/8 px-3.5 py-2.5 text-xs text-slate-300"
                      >
                        <span className="font-mono tabular-nums text-slate-500 mr-2">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        {memLabel}
                      </div>
                    );
                  })}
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
                onSelectCharacter={(cid) => {
                  setCharChatError(null);
                  setSelectedCharModeId(cid);
                }}
                onSendMessage={handleSendCharacterModeMessage}
                onSpecialAction={handlePrivateChatSpecialAction}
                onRetryLast={handleRetryCharacterChatLast}
                onRewindLast={handleRewindCharacterChat}
                onClearThread={handleClearCharacterChat}
                onSpeakMessage={handleSpeakCharacterChatMsg}
                speakingMsgId={speakingMsgId}
                onAiPaintPortrait={handleAiPaintPortrait}
                onUploadPortrait={(charId, url) => updatePortraitForSession(charId, url)}
                onClearPortrait={(charId) => updatePortraitForSession(charId, null)}
                paintingPortraitKey={paintingPortraitKey}
                chatError={charChatError}
                onDismissError={() => setCharChatError(null)}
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
                onUpgradeFacility={handleUpgradeFacility}
                onEstablishVenture={handleEstablishVenture}
                onUpgradeVenture={handleUpgradeVenture}
                onProposeMarriage={handleProposeMarriage}
                onFinalizeMarriage={handleFinalizeMarriage}
                onEnactDecree={handleEnactDecree}
                onDevelopKingdom={handleDevelopKingdom}
                onPromoteRole={handlePromoteRole}
                onSendActionToStage={(actionText) => {
                  setStoryTab('stage');
                  void handleSendAction(actionText);
                }}
              />
            )}

            {storyTab === 'world_events' && (
              <WorldEventsLedgerView
                ledger={session.worldEventLedger || []}
                consequenceFlags={session.consequenceFlags || []}
                storyBranches={session.storyBranches || []}
                eventBusLogs={session.eventBusLogs || []}
                investigationCases={session.investigationCases || []}
                investigationClues={session.investigationClues || []}
                onDeduceCase={handleDeduceCase}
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
                session={session}
                onTogglePerk={handleToggleAchievementPerk}
              />
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <SettingsWorkspaceView
            settings={settings}
            onUpdateSettings={setSettings}
            session={session}
            saves={saves}
            credits={credits}
            aiServerConfigured={aiServerConfigured}
            aiRuntime={aiRuntime}
            onRefreshAiStatus={() => {
              void handleRecoverAiNow(false);
            }}
            onQuickManaAction={handleQuickManaAction}
            onUpdateAdultProfile={handleUpdateAdultProfile}
            onSaveSlot={handleSaveSlot}
            onLoadSlot={(slot) => {
              setCharChatError(null);
              setSession(normalizeSession(slot.session));
              setActiveTab('play');
              setStoryTab('stage');
              showToast(`โหลดเซฟ "${slot.label}" แล้ว`, 'success');
            }}
            onDeleteSlot={(slot) =>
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
            onExportSession={handleExportSession}
            onImportSessionFile={handleImportSession}
            onExportFullBackup={handleExportFullBackup}
            onImportFullBackupFile={handleImportFullBackup}
            onRecoverCorruptedSaveFile={handleRecoverCorruptedSaveJson}
          />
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

      <TravelEncounterModal
        encounter={session.activeTravelEncounter || null}
        playerGold={session.rpg.gold}
        onResolveChoice={handleResolveTravelEncounter}
        onCancel={() =>
          setSession((prev) => ({
            ...prev,
            activeTravelEncounter: null,
          }))
        }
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
