import type { PendingTurnAction } from '../../types';

const OUTBOX_STORAGE_KEY = 'novus_luminum_pending_outbox_v1';
const MAX_OUTBOX_ITEMS = 12;

export function enqueuePendingTurnAction(
  items: PendingTurnAction[],
  entry: Omit<PendingTurnAction, 'id' | 'createdAt' | 'retryCount' | 'status'> & {
    id?: string;
    createdAt?: string;
    retryCount?: number;
    status?: PendingTurnAction['status'];
  },
): PendingTurnAction[] {
  const cleanText = String(entry.userInput || '').trim();
  if (!cleanText || !entry.sessionId) return items;

  const existingIndex = items.findIndex(
    (item) =>
      item.sessionId === entry.sessionId &&
      item.userInput === cleanText &&
      item.mode === entry.mode &&
      (item.rerollPrevious || '') === (entry.rerollPrevious || ''),
  );

  const nextRecord: PendingTurnAction = {
    id:
      existingIndex >= 0
        ? items[existingIndex].id
        : entry.id || `outbox-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sessionId: entry.sessionId,
    userInput: cleanText,
    mode: entry.mode === 'ooc' ? 'ooc' : 'ic',
    ...(entry.rerollPrevious ? { rerollPrevious: entry.rerollPrevious } : {}),
    createdAt:
      existingIndex >= 0
        ? items[existingIndex].createdAt
        : entry.createdAt || new Date().toISOString(),
    lastErrorCode: entry.lastErrorCode,
    lastErrorMessage: entry.lastErrorMessage,
    retryCount:
      existingIndex >= 0
        ? items[existingIndex].retryCount + 1
        : entry.retryCount ?? 0,
    status: entry.status || 'awaiting_user',
  };

  const withoutDup =
    existingIndex >= 0 ? items.filter((_, idx) => idx !== existingIndex) : items;
  return [nextRecord, ...withoutDup].slice(0, MAX_OUTBOX_ITEMS);
}

export function updatePendingTurnActionStatus(
  items: PendingTurnAction[],
  id: string,
  patch: Partial<Pick<PendingTurnAction, 'status' | 'lastErrorCode' | 'lastErrorMessage' | 'retryCount'>>,
): PendingTurnAction[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function removePendingTurnAction(
  items: PendingTurnAction[],
  id: string,
): PendingTurnAction[] {
  return items.filter((item) => item.id !== id);
}

export function clearPendingActionsForSession(
  items: PendingTurnAction[],
  sessionId: string,
): PendingTurnAction[] {
  return items.filter((item) => item.sessionId !== sessionId);
}

export function getPendingActionsForSession(
  items: PendingTurnAction[],
  sessionId: string,
): PendingTurnAction[] {
  return items.filter((item) => item.sessionId === sessionId);
}

export function sanitizeOutboxItems(raw: unknown): PendingTurnAction[] {
  if (!Array.isArray(raw)) return [];
  const valid: PendingTurnAction[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const sessionId = typeof obj.sessionId === 'string' ? obj.sessionId.trim() : '';
    const userInput = typeof obj.userInput === 'string' ? obj.userInput.trim() : '';
    if (!id || !sessionId || !userInput) continue;
    valid.push({
      id,
      sessionId,
      userInput,
      mode: obj.mode === 'ooc' ? 'ooc' : 'ic',
      ...(typeof obj.rerollPrevious === 'string' && obj.rerollPrevious
        ? { rerollPrevious: obj.rerollPrevious }
        : {}),
      createdAt:
        typeof obj.createdAt === 'string' && obj.createdAt
          ? obj.createdAt
          : new Date().toISOString(),
      ...(typeof obj.lastErrorCode === 'string' ? { lastErrorCode: obj.lastErrorCode } : {}),
      ...(typeof obj.lastErrorMessage === 'string'
        ? { lastErrorMessage: obj.lastErrorMessage }
        : {}),
      retryCount:
        typeof obj.retryCount === 'number' && Number.isFinite(obj.retryCount)
          ? Math.max(0, Math.round(obj.retryCount))
          : 0,
      status:
        obj.status === 'queued' || obj.status === 'retrying'
          ? obj.status
          : 'awaiting_user',
    });
    if (valid.length >= MAX_OUTBOX_ITEMS) break;
  }
  return valid;
}

export function loadPendingOutbox(): PendingTurnAction[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeOutboxItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function savePendingOutbox(items: PendingTurnAction[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const cleaned = sanitizeOutboxItems(items);
    if (cleaned.length === 0) {
      window.localStorage.removeItem(OUTBOX_STORAGE_KEY);
    } else {
      window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(cleaned));
    }
  } catch {
    // Ignore quota storage errors
  }
}
