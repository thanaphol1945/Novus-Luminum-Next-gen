import type {
  AppSettings,
  PlayHistoryItem,
  SaveSlot,
  SessionState,
  StoryCardFile,
  WorldConfig,
} from '../../types';
import {
  normalizePlayHistoryList,
  normalizeSaveSlots,
  normalizeSession,
  normalizeWorldConfig,
  safeWriteLocalStorage,
} from '../../utils/saveCompatibility';

export const IDB_NAME = 'novus_luminum_db';
export const IDB_VERSION = 1;
export const IDB_STORE = 'kv';

export interface FullBackupPayload {
  type: 'novus-luminum-full-backup';
  version: 2;
  exportedAt: string;
  activeSession: SessionState | null;
  saves: SaveSlot[];
  playHistory: PlayHistoryItem[];
  customWorlds: WorldConfig[];
  favoriteWorldIds: string[];
  settings?: Partial<AppSettings>;
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && typeof indexedDB.open === 'function';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IDB_OPEN_FAILED'));
  });
}

export async function idbGetItem<T>(key: string): Promise<T | null> {
  if (!hasIndexedDb()) {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
  try {
    const db = await openDatabase();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        if (req.result !== undefined && req.result !== null) {
          resolve(req.result as T);
        } else if (typeof localStorage !== 'undefined') {
          try {
            const raw = localStorage.getItem(key);
            resolve(raw ? (JSON.parse(raw) as T) : null);
          } catch {
            resolve(null);
          }
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function idbSetItem<T>(key: string, value: T): Promise<boolean> {
  // Mirror lightweight/backup copy to localStorage safely without throwing on quota
  safeWriteLocalStorage(key, value);
  if (!hasIndexedDb()) {
    return true;
  }
  try {
    const db = await openDatabase();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function idbRemoveItem(key: string): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
  if (!hasIndexedDb()) return;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {}
}

export function stripSensitiveFields<T>(input: T): T {
  const json = JSON.stringify(input, (key, value) => {
    if (/apiKey|secretKey|GEMINI_API_KEY|authorization|bearer/i.test(key)) {
      return undefined;
    }
    if (typeof value === 'string' && /AIza[0-9A-Za-z_-]{10,}/.test(value)) {
      return '[REDACTED]';
    }
    return value;
  });
  return JSON.parse(json) as T;
}

export function createFullBackupPayload(params: {
  activeSession: SessionState | null;
  saves: SaveSlot[];
  playHistory: PlayHistoryItem[];
  customWorlds: WorldConfig[];
  favoriteWorldIds: string[];
  settings?: Partial<AppSettings>;
}): FullBackupPayload {
  return stripSensitiveFields({
    type: 'novus-luminum-full-backup',
    version: 2,
    exportedAt: new Date().toISOString(),
    activeSession: params.activeSession,
    saves: params.saves,
    playHistory: params.playHistory,
    customWorlds: params.customWorlds,
    favoriteWorldIds: params.favoriteWorldIds,
    settings: params.settings,
  });
}

export function validateImportedBackup(raw: unknown): {
  ok: boolean;
  error?: string;
  backup?: FullBackupPayload;
} {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'ไฟล์สำรองข้อมูลไม่ใช่ JSON Object ที่ถูกต้อง' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'novus-luminum-full-backup') {
    return { ok: false, error: 'ไม่ใช่ไฟล์ Full Backup ของ Novus Luminum' };
  }

  const saves = normalizeSaveSlots(obj.saves);
  const playHistory = normalizePlayHistoryList(obj.playHistory);
  const customWorlds = Array.isArray(obj.customWorlds)
    ? obj.customWorlds
        .filter((w): w is Partial<WorldConfig> => Boolean(w && typeof w === 'object'))
        .map((w) => normalizeWorldConfig(w))
    : [];
  const favoriteWorldIds = Array.isArray(obj.favoriteWorldIds)
    ? obj.favoriteWorldIds.filter((id): id is string => typeof id === 'string')
    : [];
  const activeSession =
    obj.activeSession && typeof obj.activeSession === 'object'
      ? normalizeSession(obj.activeSession as Partial<SessionState>)
      : null;

  return {
    ok: true,
    backup: {
      type: 'novus-luminum-full-backup',
      version: 2,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      activeSession,
      saves,
      playHistory,
      customWorlds,
      favoriteWorldIds,
      settings:
        obj.settings && typeof obj.settings === 'object'
          ? (obj.settings as Partial<AppSettings>)
          : undefined,
    },
  };
}

export function validateStoryCardJson(raw: unknown): {
  ok: boolean;
  error?: string;
  world?: WorldConfig;
} {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'รูปแบบ Story Card JSON ไม่ถูกต้อง' };
  }
  const obj = raw as Partial<StoryCardFile> & Partial<WorldConfig>;
  const candidate =
    obj.type === 'novus-luminum-story-card' && obj.world ? obj.world : obj;
  if (!candidate || typeof candidate !== 'object' || !candidate.title || !candidate.protagonist?.name) {
    return {
      ok: false,
      error: 'ไฟล์ Story Card ขาดข้อมูลสำคัญ (ต้องมีชื่อเรื่อง title และชื่อตัวเอก protagonist.name)',
    };
  }
  return {
    ok: true,
    world: normalizeWorldConfig({
      ...candidate,
      id: `imported-${Date.now()}`,
      isCustom: true,
      tropeCategory: 'custom',
    }),
  };
}

export function recoverCorruptedSaveJson(rawJson: string): {
  recovered: SaveSlot[];
  droppedCount: number;
} {
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) {
      if (parsed && typeof parsed === 'object' && 'session' in parsed) {
        const list = normalizeSaveSlots([parsed]);
        return { recovered: list, droppedCount: list.length === 0 ? 1 : 0 };
      }
      return { recovered: [], droppedCount: 1 };
    }
    const normalized = normalizeSaveSlots(parsed);
    return {
      recovered: normalized,
      droppedCount: Math.max(0, parsed.length - normalized.length),
    };
  } catch {
    return { recovered: [], droppedCount: 1 };
  }
}
