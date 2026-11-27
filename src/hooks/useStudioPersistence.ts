import { useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, PRESET_WORLDS } from '../data/presets';
import { idbGetItem, idbSetItem } from '../services/storage/storageManager';
import type {
  AchievementEntry,
  AppSettings,
  PlayHistoryItem,
  PlayViewMode,
  SaveSlot,
  SessionState,
  StudioCredits,
  UnlockedEnding,
  WorkspaceTab,
  WorldConfig,
} from '../types';
import { resolveFreeAiMode, resolveFreeModel } from '../utils/aiProviders';
import { normalizePortraitAnimationSettings } from '../utils/portraitAnimation/manifestRegistry';
import {
  normalizePlayHistoryList,
  normalizeSaveSlots,
  normalizeSession,
  normalizeWorldConfig,
  persistHistorySafely,
  pruneSnapshotsForStorage,
  safeWriteLocalStorage,
} from '../utils/saveCompatibility';
import { buildPlayHistoryItem, migrateEndingsToAchievements } from '../utils/simulationEngine';
import { createInitialSession } from '../utils/storyEngine';

export const STUDIO_STORAGE_KEYS = {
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

interface UseStudioPersistenceOptions {
  activeTab: WorkspaceTab;
  storytellerAdultEnabled?: boolean;
  onQuotaToast?: (message: string) => void;
}

export function useStudioPersistence({
  activeTab,
  storytellerAdultEnabled = false,
  onQuotaToast,
}: UseStudioPersistenceOptions) {
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = readStorage<Partial<AppSettings>>(STUDIO_STORAGE_KEYS.SETTINGS, {});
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
    const raw = readStorage<WorldConfig[]>(STUDIO_STORAGE_KEYS.CUSTOM_WORLDS, []);
    return Array.isArray(raw) ? raw.map((w) => normalizeWorldConfig(w)) : [];
  });

  const [saves, setSaves] = useState<SaveSlot[]>(() =>
    normalizeSaveSlots(readStorage<SaveSlot[]>(STUDIO_STORAGE_KEYS.SAVES, [])),
  );

  const [portraitImages, setPortraitImages] = useState<Record<string, string>>(() => {
    const saved = readStorage<Record<string, string>>(STUDIO_STORAGE_KEYS.PORTRAITS, {});
    const cleaned: Record<string, string> = {};
    for (const [key, val] of Object.entries(saved)) {
      if (typeof val === 'string' && val && !val.startsWith('data:image/svg+xml')) {
        cleaned[key] = val;
      }
    }
    return cleaned;
  });

  const [playViewMode, setPlayViewMode] = useState<PlayViewMode>(() => {
    const saved = readStorage<string>(STUDIO_STORAGE_KEYS.VIEW_MODE, 'stage');
    return saved === 'novel' || saved === 'manga' || saved === 'feed' ? saved : 'stage';
  });

  const [favoriteWorldIds, setFavoriteWorldIds] = useState<string[]>(() =>
    readStorage<string[]>(STUDIO_STORAGE_KEYS.FAVORITES, []),
  );

  const [worldPlayCounts, setWorldPlayCounts] = useState<Record<string, number>>(() =>
    readStorage<Record<string, number>>(STUDIO_STORAGE_KEYS.PLAY_COUNTS, {}),
  );

  const [globalAchievements, setGlobalAchievements] = useState<AchievementEntry[]>(() => {
    const saved = readStorage<AchievementEntry[]>(STUDIO_STORAGE_KEYS.ACHIEVEMENTS, []);
    if (saved.length > 0) return saved;
    const legacy = readStorage<UnlockedEnding[]>(STUDIO_STORAGE_KEYS.LEGACY_ENDINGS, []);
    return legacy.length > 0 ? migrateEndingsToAchievements(legacy) : [];
  });

  const [playHistory, setPlayHistory] = useState<PlayHistoryItem[]>(() =>
    normalizePlayHistoryList(readStorage<PlayHistoryItem[]>(STUDIO_STORAGE_KEYS.HISTORY, [])),
  );

  const [credits, setCredits] = useState<StudioCredits>(() =>
    readStorage<StudioCredits>(STUDIO_STORAGE_KEYS.CREDITS, {
      mana: 60,
      arcane: 2,
      totalTurnsPlayed: 0,
    }),
  );

  const [session, setSession] = useState<SessionState>(() =>
    normalizeSession(
      readStorage<SessionState>(STUDIO_STORAGE_KEYS.SESSION, createInitialSession(PRESET_WORLDS[0])),
    ),
  );

  const idbHydratedRef = useRef(false);
  const quotaToastRef = useRef(onQuotaToast);
  quotaToastRef.current = onQuotaToast;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [idbSession, idbSaves, idbHistory, idbWorlds] = await Promise.all([
          idbGetItem<SessionState>(STUDIO_STORAGE_KEYS.SESSION),
          idbGetItem<SaveSlot[]>(STUDIO_STORAGE_KEYS.SAVES),
          idbGetItem<PlayHistoryItem[]>(STUDIO_STORAGE_KEYS.HISTORY),
          idbGetItem<WorldConfig[]>(STUDIO_STORAGE_KEYS.CUSTOM_WORLDS),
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
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STUDIO_STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {}
    document.documentElement.dataset.animations = settings.animationsEnabled ? 'on' : 'off';
  }, [settings]);

  useEffect(() => {
    const adultActive =
      settings.contentFilter !== 'sfw' &&
      (Boolean(session.matureMode) ||
        (Boolean(session.storytellerPendingSetup) && storytellerAdultEnabled));
    const effectiveTheme =
      activeTab === 'play' && adultActive
        ? 'crimson'
        : settings.themeMode === 'emerald' || settings.themeMode === 'gold'
          ? settings.themeMode
          : 'luminum';
    document.documentElement.dataset.theme = effectiveTheme;
  }, [
    settings.themeMode,
    settings.contentFilter,
    activeTab,
    session.matureMode,
    session.storytellerPendingSetup,
    storytellerAdultEnabled,
  ]);

  useEffect(() => {
    safeWriteLocalStorage(STUDIO_STORAGE_KEYS.VIEW_MODE, playViewMode);
  }, [playViewMode]);

  useEffect(() => {
    safeWriteLocalStorage(STUDIO_STORAGE_KEYS.CUSTOM_WORLDS, customWorlds);
    if (idbHydratedRef.current) void idbSetItem(STUDIO_STORAGE_KEYS.CUSTOM_WORLDS, customWorlds);
  }, [customWorlds]);

  useEffect(() => {
    const res = safeWriteLocalStorage(STUDIO_STORAGE_KEYS.SAVES, saves);
    if (idbHydratedRef.current) void idbSetItem(STUDIO_STORAGE_KEYS.SAVES, saves);
    if (!res.ok && res.quotaExceeded) {
      quotaToastRef.current?.(
        'เซฟถูกเก็บลง IndexedDB แล้ว แนะนำส่งออก Full Backup JSON สำรองไว้ด้วย',
      );
    }
  }, [saves]);

  useEffect(() => {
    safeWriteLocalStorage(STUDIO_STORAGE_KEYS.PORTRAITS, portraitImages);
  }, [portraitImages]);

  useEffect(() => {
    const primary = safeWriteLocalStorage(STUDIO_STORAGE_KEYS.SESSION, session);
    if (idbHydratedRef.current) void idbSetItem(STUDIO_STORAGE_KEYS.SESSION, session);
    if (!primary.ok && primary.quotaExceeded) {
      const compactSession: SessionState = {
        ...session,
        turnSnapshots: pruneSnapshotsForStorage(session.turnSnapshots, 8, 1),
      };
      safeWriteLocalStorage(STUDIO_STORAGE_KEYS.SESSION, compactSession);
    }
  }, [session]);

  useEffect(() => {
    safeWriteLocalStorage(STUDIO_STORAGE_KEYS.FAVORITES, favoriteWorldIds);
  }, [favoriteWorldIds]);

  useEffect(() => {
    safeWriteLocalStorage(STUDIO_STORAGE_KEYS.PLAY_COUNTS, worldPlayCounts);
  }, [worldPlayCounts]);

  useEffect(() => {
    safeWriteLocalStorage(STUDIO_STORAGE_KEYS.ACHIEVEMENTS, globalAchievements);
  }, [globalAchievements]);

  useEffect(() => {
    persistHistorySafely(STUDIO_STORAGE_KEYS.HISTORY, playHistory);
    if (idbHydratedRef.current) void idbSetItem(STUDIO_STORAGE_KEYS.HISTORY, playHistory);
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
    safeWriteLocalStorage(STUDIO_STORAGE_KEYS.CREDITS, credits);
  }, [credits]);

  return {
    settings,
    setSettings,
    customWorlds,
    setCustomWorlds,
    saves,
    setSaves,
    portraitImages,
    setPortraitImages,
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
  };
}
