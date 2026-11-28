import type {
  AiCircuitState,
  AiRequestPriority,
  AppSettings,
  FreeAiMode,
} from '../../types';
import {
  resolveFreeAiMode,
  type AiProviderId,
} from '../../utils/aiProviders';
import { TtlResponseCache } from './responseCache';
import { TurnRetrySkippedError } from './turnBackoff';

export type AiEngineSource = 'gemini';

export interface ProviderHealthStatus {
  configured: boolean;
  cooldownActive: boolean;
  remainingMs: number;
  reason: string;
  keyBlocked: boolean;
  blockedReason?: string;
}

export interface ServerHealthInfo {
  ok?: boolean;
  serverNow?: number;
  aiConfigured: boolean;
  configuredProviders?: AiProviderId[];
  providerStatuses?: Record<AiProviderId, ProviderHealthStatus>;
  geminiCooldownActive?: boolean;
  geminiCooldownRemainingMs?: number;
  cooldownUntil?: number;
  cooldownRemainingMs?: number;
  circuitState?: AiCircuitState;
}

export interface AiRuntimeSnapshot {
  cooldownActive: boolean;
  cooldownUntil: number;
  cooldownRemainingMs: number;
  cooldownReason: string;
  serverAiConfigured: boolean | null;
  configuredProviders: AiProviderId[];
  providerStatuses: Partial<Record<AiProviderId, ProviderHealthStatus>>;
  activeRequests: number;
  queuedRequests: number;
  storyQueuedCount: number;
  backgroundQueuedCount: number;
  backgroundDeferredActive: boolean;
  backgroundDeferredRemainingMs: number;
  circuitState: AiCircuitState;
  autoRetrying: boolean;
  autoRetryRemainingMs: number;
  autoRetryAttempt: number;
  autoRetryMaxAttempts: number;
  autoRetryDelayMs: number;
  autoRetryReason: string;
  autoRetryErrorCode: string;
  lastModeUsed: AiEngineSource;
  lastFallbackReason: string;
}

export interface ExecuteAiOptions<T> {
  mode?: FreeAiMode;
  aiEnabled?: boolean;
  priority?: AiRequestPriority;
  coalesceKey?: string;
  suppressGlobalCooldown?: boolean;
  autoRetryShortCooldown?: boolean;
  maxAutoRetries?: number;
  cacheKey?: string;
  cacheTtlMs?: number;
  signal?: AbortSignal;
  remoteCall: () => Promise<T>;
}

export interface ExecuteAiResult<T> {
  data: T;
  source: AiEngineSource;
  fromCache?: boolean;
  retried?: boolean;
}

export interface AiRequestManagerConfig {
  minRequestGapMs?: number;
  minBackgroundGapMs?: number;
  postStoryBackgroundGraceMs?: number;
  shortRetryCapMs?: number;
  backgroundDeferMs?: number;
}

interface QueuedWaiter {
  id: number;
  priority: AiRequestPriority;
  enqueuedAt: number;
  grant: () => void;
  cancel: (err: unknown) => void;
}

const PRIORITY_WEIGHT: Record<AiRequestPriority, number> = {
  story: 0,
  interactive: 1,
  background: 2,
};

export function resolveNormalizedFreeMode(
  settings?: Pick<AppSettings, 'aiEnabled' | 'freeAiMode'> | null,
): FreeAiMode {
  return resolveFreeAiMode(settings?.freeAiMode);
}

export class AiRequestManager {
  private readonly maxConcurrent: number;
  private readonly minRequestGapMs: number;
  private readonly minBackgroundGapMs: number;
  private readonly postStoryBackgroundGraceMs: number;
  private readonly shortRetryCapMs: number;
  private readonly defaultBackgroundDeferMs: number;

  private activeCount = 0;
  private activeStoryCount = 0;
  private activeBackgroundCount = 0;
  private nextWaiterId = 1;
  private waitQueue: QueuedWaiter[] = [];

  private cooldownUntil = 0;
  private cooldownReason = '';
  private backgroundDeferredUntil = 0;
  private lastRequestCompletedAt = 0;
  private lastStoryCompletedAt = 0;
  private lastBackgroundCompletedAt = 0;
  private circuitState: AiCircuitState = 'closed';

  private autoRetrying = false;
  private autoRetryUntil = 0;
  private autoRetryAttempt = 0;
  private autoRetryMaxAttempts = 0;
  private autoRetryDelayMs = 0;
  private autoRetryReason = '';
  private autoRetryErrorCode = '';
  private sleepWakers = new Set<(err?: unknown) => void>();

  private serverAiConfigured: boolean | null = null;
  private configuredProviders: AiProviderId[] = [];
  private providerStatuses: Partial<Record<AiProviderId, ProviderHealthStatus>> = {};
  private lastModeUsed: AiEngineSource = 'gemini';
  private lastFallbackReason = '';

  private readonly cache: TtlResponseCache<unknown>;
  private readonly inFlightCoalesced = new Map<string, Promise<ExecuteAiResult<unknown>>>();
  private readonly listeners = new Set<(snap: AiRuntimeSnapshot) => void>();

  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private queueWakeTimer: ReturnType<typeof setTimeout> | null = null;
  private backgroundWakeTimer: ReturnType<typeof setTimeout> | null = null;
  private cooldownExpiredProbe: (() => Promise<unknown>) | null = null;
  private inFlightProbe: Promise<void> | null = null;
  private inFlightRecovery: Promise<void> | null = null;

  constructor(
    maxConcurrent = 1,
    cacheTtlMs = 45_000,
    config: AiRequestManagerConfig = {},
  ) {
    this.maxConcurrent = Math.max(1, maxConcurrent);
    this.cache = new TtlResponseCache(48, cacheTtlMs);
    const isBrowser = typeof window !== 'undefined';
    this.minRequestGapMs =
      typeof config.minRequestGapMs === 'number'
        ? Math.max(0, config.minRequestGapMs)
        : isBrowser
          ? 2_500
          : 0;
    this.minBackgroundGapMs =
      typeof config.minBackgroundGapMs === 'number'
        ? Math.max(0, config.minBackgroundGapMs)
        : isBrowser
          ? 4_500
          : 0;
    this.postStoryBackgroundGraceMs =
      typeof config.postStoryBackgroundGraceMs === 'number'
        ? Math.max(0, config.postStoryBackgroundGraceMs)
        : isBrowser
          ? 5_000
          : 0;
    this.shortRetryCapMs =
      typeof config.shortRetryCapMs === 'number'
        ? Math.max(1000, config.shortRetryCapMs)
        : 30_000;
    this.defaultBackgroundDeferMs =
      typeof config.backgroundDeferMs === 'number'
        ? Math.max(1000, config.backgroundDeferMs)
        : 45_000;
  }

  setCooldownExpiredProbe(probeFn: (() => Promise<unknown>) | null) {
    this.cooldownExpiredProbe = probeFn;
  }

  subscribe(listener: (snap: AiRuntimeSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.queueWakeTimer) {
      clearTimeout(this.queueWakeTimer);
      this.queueWakeTimer = null;
    }
    if (this.backgroundWakeTimer) {
      clearTimeout(this.backgroundWakeTimer);
      this.backgroundWakeTimer = null;
    }
    this.wakeSleepers();
  }

  private emit() {
    this.syncTimers();
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private hasActiveTimersNeeded(now = Date.now()): boolean {
    if (this.listeners.size === 0 && !this.cooldownExpiredProbe && this.waitQueue.length === 0) {
      return false;
    }
    return (
      (this.cooldownUntil > 0 && now < this.cooldownUntil) ||
      (this.backgroundDeferredUntil > 0 && now < this.backgroundDeferredUntil) ||
      (this.autoRetrying && this.autoRetryUntil > 0 && now < this.autoRetryUntil)
    );
  }

  private syncTimers() {
    const now = Date.now();
    const needed = this.hasActiveTimersNeeded(now);
    if (!needed) {
      if (this.tickTimer) {
        clearInterval(this.tickTimer);
        this.tickTimer = null;
      }
      return;
    }
    if (!this.tickTimer) {
      this.tickTimer = setInterval(() => {
        this.onTick();
      }, 1000);
      if (typeof (this.tickTimer as { unref?: () => void }).unref === 'function') {
        (this.tickTimer as { unref: () => void }).unref();
      }
    }
  }

  private onTick() {
    const now = Date.now();
    let expiredGlobal = false;
    let expiredBackground = false;

    if (this.cooldownUntil > 0 && now >= this.cooldownUntil) {
      this.cooldownUntil = 0;
      this.cooldownReason = '';
      this.circuitState = 'half_open';
      expiredGlobal = true;
    }

    if (this.backgroundDeferredUntil > 0 && now >= this.backgroundDeferredUntil) {
      this.backgroundDeferredUntil = 0;
      expiredBackground = true;
    }

    if (expiredGlobal) {
      this.triggerHalfOpenProbe();
    }

    if (expiredGlobal || expiredBackground) {
      this.drainQueue();
    }

    this.emit();
  }

  private triggerHalfOpenProbe() {
    if (!this.cooldownExpiredProbe || this.inFlightProbe) return;
    const probe = this.cooldownExpiredProbe;
    this.inFlightProbe = Promise.resolve()
      .then(async () => {
        await probe();
      })
      .catch(() => undefined)
      .finally(() => {
        this.inFlightProbe = null;
      });
  }

  private scheduleQueueWake(delayMs: number) {
    if (this.queueWakeTimer) {
      clearTimeout(this.queueWakeTimer);
      this.queueWakeTimer = null;
    }
    if (delayMs <= 0) return;
    this.queueWakeTimer = setTimeout(() => {
      this.queueWakeTimer = null;
      this.drainQueue();
    }, Math.min(delayMs, 60_000));
  }

  private scheduleBackgroundWake(delayMs: number) {
    if (this.backgroundWakeTimer) {
      clearTimeout(this.backgroundWakeTimer);
      this.backgroundWakeTimer = null;
    }
    if (delayMs <= 0) return;
    this.backgroundWakeTimer = setTimeout(() => {
      this.backgroundWakeTimer = null;
      this.drainQueue();
    }, Math.min(delayMs, 60_000));
  }

  setServerHealth(info: ServerHealthInfo) {
    const now = Date.now();
    this.serverAiConfigured = info.aiConfigured;
    this.configuredProviders = Array.isArray(info.configuredProviders)
      ? info.configuredProviders
      : info.aiConfigured
        ? ['gemini']
        : [];
    this.providerStatuses = info.providerStatuses || {};

    if (info.providerStatuses && this.configuredProviders.length > 0) {
      const activeAvailable = this.configuredProviders.some((p) => {
        const st = info.providerStatuses?.[p];
        return st && st.configured && !st.cooldownActive && !st.keyBlocked;
      });
      if (!activeAvailable) {
        const syncedRemaining =
          typeof info.cooldownRemainingMs === 'number' && info.cooldownRemainingMs > 0
            ? info.cooldownRemainingMs
            : Math.min(
                ...this.configuredProviders
                  .map((p) => info.providerStatuses?.[p]?.remainingMs || 60_000)
                  .filter((ms) => ms > 0),
              );
        const allKeyBlocked = this.configuredProviders.every(
          (p) => info.providerStatuses?.[p]?.keyBlocked,
        );
        const hasFreeTierBlocked = this.configuredProviders.some(
          (p) => info.providerStatuses?.[p]?.blockedReason === 'FREE_TIER_UNAVAILABLE',
        );
        const reason = allKeyBlocked
          ? hasFreeTierBlocked
            ? 'โปรเจกต์ของ GEMINI_API_KEY ยังไม่ได้เปิดใช้งาน Free Tier หรือ Billing'
            : 'API Key ของ Free AI ไม่มีสิทธิ์หรือยังไม่พร้อมใช้งาน'
          : 'เซิร์ฟเวอร์แจ้งว่าผู้ให้บริการ AI ฟรีที่ตั้งค่าไว้ติด Cooldown ชั่วคราว';
        const effectiveDuration =
          Number.isFinite(syncedRemaining) && syncedRemaining > 0 ? syncedRemaining : 60_000;
        this.cooldownUntil = Math.max(this.cooldownUntil, now + effectiveDuration);
        this.cooldownReason = reason;
        this.lastFallbackReason = reason;
        this.circuitState = 'open';
      } else if (this.cooldownUntil > 0 || this.circuitState !== 'closed') {
        this.cooldownUntil = 0;
        this.cooldownReason = '';
        this.lastFallbackReason = '';
        this.circuitState = 'closed';
        this.drainQueue();
      }
    } else if (info.geminiCooldownActive && (info.geminiCooldownRemainingMs || 0) > 0) {
      this.enterCooldown(
        'เซิร์ฟเวอร์แจ้งโควตา Gemini เต็มชั่วคราว',
        info.geminiCooldownRemainingMs || 90_000,
        now,
      );
    } else if (info.cooldownRemainingMs === 0 && this.cooldownUntil > 0) {
      this.cooldownUntil = 0;
      this.cooldownReason = '';
      this.circuitState = 'closed';
      this.drainQueue();
    }
    this.emit();
  }

  isCooldownActive(now = Date.now()): boolean {
    if (!this.cooldownUntil || now >= this.cooldownUntil) {
      if (this.cooldownUntil && now >= this.cooldownUntil) {
        this.cooldownUntil = 0;
        this.cooldownReason = '';
        if (this.circuitState === 'open') {
          this.circuitState = 'half_open';
        }
      }
      return false;
    }
    return true;
  }

  isBackgroundDeferred(now = Date.now()): boolean {
    if (!this.backgroundDeferredUntil || now >= this.backgroundDeferredUntil) {
      if (this.backgroundDeferredUntil && now >= this.backgroundDeferredUntil) {
        this.backgroundDeferredUntil = 0;
      }
      return false;
    }
    return true;
  }

  enterCooldown(reason: string, durationMs = 60_000, now = Date.now()) {
    this.cooldownUntil = Math.max(this.cooldownUntil, now + Math.max(1000, durationMs));
    this.cooldownReason = reason;
    this.lastFallbackReason = reason;
    this.circuitState = 'open';
    this.emit();
  }

  deferBackground(durationMs = this.defaultBackgroundDeferMs, now = Date.now()) {
    this.backgroundDeferredUntil = Math.max(
      this.backgroundDeferredUntil,
      now + Math.max(1000, durationMs),
    );
    if (this.waitQueue.some((w) => w.priority === 'background')) {
      this.scheduleBackgroundWake(this.backgroundDeferredUntil - now + 100);
    }
    this.emit();
  }

  setAutoRetryState(state: {
    attempt: number;
    maxAttempts: number;
    delayMs: number;
    reason: string;
    errorCode?: string;
  }) {
    const now = Date.now();
    const safeDelay = Math.max(500, Math.round(state.delayMs));
    this.autoRetrying = true;
    this.autoRetryUntil = now + safeDelay;
    this.autoRetryAttempt = Math.max(1, state.attempt);
    this.autoRetryMaxAttempts = Math.max(1, state.maxAttempts);
    this.autoRetryDelayMs = safeDelay;
    this.autoRetryReason = state.reason;
    this.autoRetryErrorCode = state.errorCode || '';
    const deferDuration = Math.max(safeDelay + 5_000, this.defaultBackgroundDeferMs);
    this.backgroundDeferredUntil = Math.max(this.backgroundDeferredUntil, now + deferDuration);
    if (this.waitQueue.some((w) => w.priority === 'background')) {
      this.scheduleBackgroundWake(this.backgroundDeferredUntil - now + 100);
    }
    this.emit();
  }

  clearAutoRetryState() {
    if (
      !this.autoRetrying &&
      this.autoRetryUntil === 0 &&
      this.autoRetryAttempt === 0
    ) {
      return;
    }
    this.autoRetrying = false;
    this.autoRetryUntil = 0;
    this.autoRetryAttempt = 0;
    this.autoRetryMaxAttempts = 0;
    this.autoRetryDelayMs = 0;
    this.autoRetryReason = '';
    this.autoRetryErrorCode = '';
    this.emit();
  }

  requestSkipAutoRetry() {
    this.autoRetrying = false;
    this.autoRetryUntil = 0;
    this.autoRetryAttempt = 0;
    this.autoRetryMaxAttempts = 0;
    this.autoRetryDelayMs = 0;
    this.autoRetryReason = '';
    this.autoRetryErrorCode = '';
    this.wakeSleepers(new TurnRetrySkippedError());
    this.emit();
  }

  waitRetryBackoff(ms: number, signal?: AbortSignal): Promise<void> {
    return this.sleepCancellable(ms, signal);
  }

  clearCooldown() {
    this.cooldownUntil = 0;
    this.cooldownReason = '';
    this.backgroundDeferredUntil = 0;
    this.lastRequestCompletedAt = 0;
    this.lastStoryCompletedAt = 0;
    this.lastFallbackReason = '';
    this.circuitState = 'closed';
    this.autoRetrying = false;
    this.autoRetryUntil = 0;
    this.autoRetryAttempt = 0;
    this.autoRetryMaxAttempts = 0;
    this.autoRetryDelayMs = 0;
    this.autoRetryReason = '';
    this.autoRetryErrorCode = '';
    this.wakeSleepers();
    this.drainQueue();
    this.emit();
  }

  async recoverNow(probeFn?: () => Promise<unknown>): Promise<void> {
    if (this.inFlightRecovery) {
      return this.inFlightRecovery;
    }
    this.inFlightRecovery = (async () => {
      this.clearCooldown();
      if (probeFn) {
        await probeFn();
      } else if (this.cooldownExpiredProbe) {
        await this.cooldownExpiredProbe();
      }
      this.drainQueue();
      this.emit();
    })().finally(() => {
      this.inFlightRecovery = null;
    });
    return this.inFlightRecovery;
  }

  clearCache() {
    this.cache.clear();
  }

  getSnapshot(now = Date.now()): AiRuntimeSnapshot {
    const active = this.isCooldownActive(now);
    const bgDeferred = this.isBackgroundDeferred(now);
    const storyQueuedCount = this.waitQueue.filter((w) => w.priority === 'story').length;
    const backgroundQueuedCount = this.waitQueue.filter((w) => w.priority === 'background').length;
    return {
      cooldownActive: active,
      cooldownUntil: active ? this.cooldownUntil : 0,
      cooldownRemainingMs: active ? Math.max(0, this.cooldownUntil - now) : 0,
      cooldownReason: active ? this.cooldownReason : '',
      serverAiConfigured: this.serverAiConfigured,
      configuredProviders: [...this.configuredProviders],
      providerStatuses: { ...this.providerStatuses },
      activeRequests: this.activeCount,
      queuedRequests: this.waitQueue.length,
      storyQueuedCount,
      backgroundQueuedCount,
      backgroundDeferredActive: bgDeferred,
      backgroundDeferredRemainingMs: bgDeferred
        ? Math.max(0, this.backgroundDeferredUntil - now)
        : 0,
      circuitState: this.circuitState,
      autoRetrying: this.autoRetrying,
      autoRetryRemainingMs:
        this.autoRetrying && this.autoRetryUntil > now
          ? Math.max(0, this.autoRetryUntil - now)
          : 0,
      autoRetryAttempt: this.autoRetrying ? this.autoRetryAttempt : 0,
      autoRetryMaxAttempts: this.autoRetrying ? this.autoRetryMaxAttempts : 0,
      autoRetryDelayMs: this.autoRetrying ? this.autoRetryDelayMs : 0,
      autoRetryReason: this.autoRetrying ? this.autoRetryReason : '',
      autoRetryErrorCode: this.autoRetrying ? this.autoRetryErrorCode : '',
      lastModeUsed: this.lastModeUsed,
      lastFallbackReason: this.lastFallbackReason,
    };
  }

  private hasHigherPriorityWaiting(priority: AiRequestPriority): boolean {
    if (priority === 'story') return false;
    return this.waitQueue.some((w) => PRIORITY_WEIGHT[w.priority] < PRIORITY_WEIGHT[priority]);
  }

  private canStartPriority(priority: AiRequestPriority, now = Date.now()): {
    allowed: boolean;
    retryDelayMs?: number;
  } {
    if (this.activeCount >= this.maxConcurrent) {
      return { allowed: false };
    }
    if (this.hasHigherPriorityWaiting(priority)) {
      return { allowed: false };
    }
    if (this.minRequestGapMs > 0 && this.lastRequestCompletedAt > 0) {
      const elapsedSinceLast = now - this.lastRequestCompletedAt;
      if (elapsedSinceLast < this.minRequestGapMs) {
        return { allowed: false, retryDelayMs: this.minRequestGapMs - elapsedSinceLast + 25 };
      }
    }
    if (priority === 'background') {
      // Background tasks always yield to story turns, active retries/cooldowns, post-story grace, and background deferrals
      if (this.activeStoryCount > 0 || this.activeBackgroundCount >= 1) {
        return { allowed: false };
      }
      if (this.autoRetrying) {
        const retryWait =
          this.autoRetryUntil > now ? Math.max(500, this.autoRetryUntil - now + 150) : 2_000;
        return { allowed: false, retryDelayMs: retryWait };
      }
      if (this.isCooldownActive(now)) {
        return { allowed: false, retryDelayMs: Math.max(500, this.cooldownUntil - now + 150) };
      }
      if (this.isBackgroundDeferred(now)) {
        return {
          allowed: false,
          retryDelayMs: Math.max(500, this.backgroundDeferredUntil - now + 150),
        };
      }
      if (this.postStoryBackgroundGraceMs > 0 && this.lastStoryCompletedAt > 0) {
        const elapsedSinceStory = now - this.lastStoryCompletedAt;
        if (elapsedSinceStory < this.postStoryBackgroundGraceMs) {
          return {
            allowed: false,
            retryDelayMs: this.postStoryBackgroundGraceMs - elapsedSinceStory + 50,
          };
        }
      }
      if (this.minBackgroundGapMs > 0 && this.lastBackgroundCompletedAt > 0) {
        const elapsed = now - this.lastBackgroundCompletedAt;
        if (elapsed < this.minBackgroundGapMs) {
          return { allowed: false, retryDelayMs: this.minBackgroundGapMs - elapsed + 50 };
        }
      }
    }
    return { allowed: true };
  }

  private insertWaiter(waiter: QueuedWaiter) {
    this.waitQueue.push(waiter);
    this.waitQueue.sort((a, b) => {
      const diff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      if (diff !== 0) return diff;
      return a.id - b.id;
    });
  }

  private drainQueue() {
    if (this.waitQueue.length === 0) return;
    const now = Date.now();
    // Pick the first eligible waiter in priority order
    for (let i = 0; i < this.waitQueue.length; i += 1) {
      const waiter = this.waitQueue[i];
      const check = this.canStartPriority(waiter.priority, now);
      if (check.allowed) {
        this.waitQueue.splice(i, 1);
        this.activeCount += 1;
        if (waiter.priority === 'story') this.activeStoryCount += 1;
        if (waiter.priority === 'background') this.activeBackgroundCount += 1;
        waiter.grant();
        this.emit();
        // Continue trying if slots remain
        if (this.activeCount < this.maxConcurrent && this.waitQueue.length > 0) {
          this.drainQueue();
        }
        return;
      }
      if (check.retryDelayMs) {
        if (waiter.priority === 'background') {
          this.scheduleBackgroundWake(check.retryDelayMs);
        } else {
          this.scheduleQueueWake(check.retryDelayMs);
        }
      }
    }
  }

  private async acquireSlot(
    priority: AiRequestPriority,
    signal?: AbortSignal,
  ): Promise<void> {
    if (signal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    const now = Date.now();
    const immediate = this.canStartPriority(priority, now);
    if (immediate.allowed) {
      this.activeCount += 1;
      if (priority === 'story') this.activeStoryCount += 1;
      if (priority === 'background') this.activeBackgroundCount += 1;
      this.emit();
      return;
    }

    if (immediate.retryDelayMs) {
      if (priority === 'background') {
        this.scheduleBackgroundWake(immediate.retryDelayMs);
      } else {
        this.scheduleQueueWake(immediate.retryDelayMs);
      }
    }

    await new Promise<void>((resolve, reject) => {
      const id = this.nextWaiterId++;
      const onAbort = () => {
        this.waitQueue = this.waitQueue.filter((w) => w.id !== id);
        this.emit();
        reject(new DOMException('Aborted by user', 'AbortError'));
      };
      const waiter: QueuedWaiter = {
        id,
        priority,
        enqueuedAt: now,
        grant: () => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        },
        cancel: (err) => {
          signal?.removeEventListener('abort', onAbort);
          reject(err);
        },
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      this.insertWaiter(waiter);
      this.emit();
    });
  }

  private releaseSlot(priority: AiRequestPriority) {
    const now = Date.now();
    this.activeCount = Math.max(0, this.activeCount - 1);
    this.lastRequestCompletedAt = now;
    if (priority === 'story') {
      this.activeStoryCount = Math.max(0, this.activeStoryCount - 1);
      this.lastStoryCompletedAt = now;
    }
    if (priority === 'background') {
      this.activeBackgroundCount = Math.max(0, this.activeBackgroundCount - 1);
      this.lastBackgroundCompletedAt = now;
    }
    this.drainQueue();
    this.emit();
  }

  private wakeSleepers(err?: unknown) {
    for (const wake of Array.from(this.sleepWakers)) {
      wake(err);
    }
    this.sleepWakers.clear();
  }

  private sleepCancellable(ms: number, signal?: AbortSignal): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    if (signal?.aborted) {
      return Promise.reject(new DOMException('Aborted by user', 'AbortError'));
    }
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        cleanup();
        reject(new DOMException('Aborted by user', 'AbortError'));
      };
      const wake = (err?: unknown) => {
        cleanup();
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      };
      const timer = setTimeout(() => {
        cleanup();
        resolve();
      }, ms);
      const cleanup = () => {
        clearTimeout(timer);
        this.sleepWakers.delete(wake);
        signal?.removeEventListener('abort', onAbort);
      };
      this.sleepWakers.add(wake);
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  private classifyErrorStatus(err: unknown): {
    shouldCooldown: boolean;
    cooldownMs: number;
    reason: string;
    shortBurstRetryable: boolean;
  } {
    const e = err as { status?: number; code?: string; message?: string; retryAfterMs?: number };
    const status = e?.status;
    const code = e?.code || '';
    const msg = e?.message || String(err || '');

    if (
      status === 429 ||
      code === 'RATE_LIMITED' ||
      /429|RESOURCE_EXHAUSTED|RATE_LIMITED|ALL_PROVIDERS_COOLDOWN/i.test(msg)
    ) {
      const retryMs =
        typeof e?.retryAfterMs === 'number' && e.retryAfterMs > 0 ? e.retryAfterMs : 60_000;
      return {
        shouldCooldown: true,
        cooldownMs: retryMs,
        reason: 'โควตา Free Tier เต็มชั่วคราว',
        shortBurstRetryable: retryMs <= this.shortRetryCapMs,
      };
    }
    if (code === 'FREE_TIER_UNAVAILABLE') {
      return {
        shouldCooldown: true,
        cooldownMs: 15 * 60_000,
        reason: 'โปรเจกต์ของ GEMINI_API_KEY ยังไม่ได้เปิดใช้งาน Free Tier หรือ Billing',
        shortBurstRetryable: false,
      };
    }
    if (
      code === 'MISSING_API_KEY' ||
      code === 'MISSING_OR_INVALID_KEY_SCOPE' ||
      code === 'INVALID_KEY' ||
      code === 'PERMISSION_DENIED'
    ) {
      return {
        shouldCooldown: true,
        cooldownMs: 120_000,
        reason: 'API Key ของ Free AI ยังไม่พร้อมใช้งาน',
        shortBurstRetryable: false,
      };
    }
    if (status === 503 || status === 504 || code === 'AI_SERVICE_BUSY' || code === 'AI_TIMEOUT') {
      const retryMs = code === 'AI_SERVICE_BUSY' ? 6_000 : 12_000;
      return {
        shouldCooldown: true,
        cooldownMs: retryMs,
        reason: 'โมเดล Free Tier ตอบสนองช้าหรือหนาแน่นชั่วคราว',
        shortBurstRetryable: true,
      };
    }
    return {
      shouldCooldown: false,
      cooldownMs: 0,
      reason: 'ไม่สามารถเชื่อมต่อระบบ AI ได้',
      shortBurstRetryable: false,
    };
  }

  private async executeOnce<T>(options: ExecuteAiOptions<T>): Promise<ExecuteAiResult<T>> {
    const {
      cacheKey,
      cacheTtlMs,
      signal,
      remoteCall,
      priority = 'interactive',
      suppressGlobalCooldown = priority === 'background',
      autoRetryShortCooldown = false,
      maxAutoRetries = 1,
    } = options;

    if (cacheKey) {
      const cached = this.cache.get(cacheKey) as T | undefined;
      if (cached !== undefined) {
        return { data: cached, source: 'gemini', fromCache: true };
      }
    }

    let attempt = 0;
    let didRetry = false;

    while (true) {
      let pendingSleepMs: number | null = null;
      await this.acquireSlot(priority, signal);
      try {
        const data = await remoteCall();
        if (cacheKey) {
          this.cache.set(cacheKey, data, cacheTtlMs);
        }
        if (priority !== 'background') {
          this.lastModeUsed = 'gemini';
          this.cooldownUntil = 0;
          this.cooldownReason = '';
          this.lastFallbackReason = '';
          this.circuitState = 'closed';
        }
        this.emit();
        return { data, source: 'gemini', ...(didRetry ? { retried: true } : {}) };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        if (err instanceof Error && (err.name === 'AbortError' || /USER_ABORTED/i.test(err.message))) {
          throw err;
        }

        const info = this.classifyErrorStatus(err);

        // Background tasks defer only the background lane and NEVER lock the story lane
        if (suppressGlobalCooldown) {
          if (info.shouldCooldown) {
            this.deferBackground(Math.min(info.cooldownMs, this.defaultBackgroundDeferMs));
          }
          throw err;
        }

        if (
          autoRetryShortCooldown &&
          attempt < maxAutoRetries &&
          info.shortBurstRetryable &&
          !signal?.aborted
        ) {
          attempt += 1;
          didRetry = true;
          const jitter = Math.floor(Math.random() * 500);
          pendingSleepMs = Math.min(this.shortRetryCapMs, Math.max(2000, info.cooldownMs)) + jitter;
          this.enterCooldown(info.reason, pendingSleepMs);
          this.deferBackground(Math.max(pendingSleepMs + 5_000, this.defaultBackgroundDeferMs));
          this.autoRetrying = true;
          this.autoRetryUntil = Date.now() + pendingSleepMs;
          this.autoRetryAttempt = attempt;
          this.autoRetryMaxAttempts = maxAutoRetries;
          this.autoRetryDelayMs = pendingSleepMs;
          this.autoRetryReason = info.reason;
          this.autoRetryErrorCode =
            typeof (err as { code?: unknown })?.code === 'string'
              ? String((err as { code?: string }).code)
              : '';
          this.emit();
        } else {
          if (info.shouldCooldown) {
            this.enterCooldown(info.reason, info.cooldownMs);
            this.deferBackground(Math.max(info.cooldownMs, this.defaultBackgroundDeferMs));
          } else {
            this.lastFallbackReason = info.reason;
            this.emit();
          }
          throw err;
        }
      } finally {
        this.releaseSlot(priority);
      }

      if (pendingSleepMs !== null) {
        try {
          await this.sleepCancellable(pendingSleepMs, signal);
        } finally {
          this.autoRetrying = false;
          this.autoRetryUntil = 0;
          this.autoRetryAttempt = 0;
          this.autoRetryMaxAttempts = 0;
          this.autoRetryDelayMs = 0;
          this.autoRetryReason = '';
          this.autoRetryErrorCode = '';
          this.emit();
        }
      }
    }
  }

  async execute<T>(options: ExecuteAiOptions<T>): Promise<ExecuteAiResult<T>> {
    const { coalesceKey } = options;
    if (!coalesceKey) {
      return this.executeOnce(options);
    }

    const existing = this.inFlightCoalesced.get(coalesceKey) as
      | Promise<ExecuteAiResult<T>>
      | undefined;
    if (existing) {
      return existing;
    }

    const promise = this.executeOnce(options).finally(() => {
      if (this.inFlightCoalesced.get(coalesceKey) === promise) {
        this.inFlightCoalesced.delete(coalesceKey);
      }
    });
    this.inFlightCoalesced.set(coalesceKey, promise as Promise<ExecuteAiResult<unknown>>);
    return promise;
  }
}

export const aiRequestManager = new AiRequestManager(1, 45_000);
