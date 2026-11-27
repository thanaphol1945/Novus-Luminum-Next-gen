import type { AppSettings, FreeAiMode } from '../../types';
import {
  resolveFreeAiMode,
  type AiProviderId,
} from '../../utils/aiProviders';
import { TtlResponseCache } from './responseCache';

export type AiEngineSource = 'gemini' | 'offline';

export interface ProviderHealthStatus {
  configured: boolean;
  cooldownActive: boolean;
  remainingMs: number;
  reason: string;
  keyBlocked: boolean;
}

export interface ServerHealthInfo {
  ok?: boolean;
  aiConfigured: boolean;
  configuredProviders?: AiProviderId[];
  providerStatuses?: Record<AiProviderId, ProviderHealthStatus>;
  geminiCooldownActive?: boolean;
  geminiCooldownRemainingMs?: number;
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
  lastModeUsed: AiEngineSource;
  lastFallbackReason: string;
}

export interface ExecuteWithFallbackOptions<T> {
  mode: FreeAiMode;
  aiEnabled: boolean;
  cacheKey?: string;
  cacheTtlMs?: number;
  signal?: AbortSignal;
  remoteCall: () => Promise<T>;
  offlineFallback: () => T | Promise<T>;
}

export interface ExecuteWithFallbackResult<T> {
  data: T;
  source: AiEngineSource;
  fallbackReason?: string;
  fromCache?: boolean;
}

export function resolveNormalizedFreeMode(
  settings?: Pick<AppSettings, 'aiEnabled' | 'freeAiMode'> | null,
): FreeAiMode {
  if (!settings || !settings.aiEnabled) return 'offline';
  return resolveFreeAiMode(settings.freeAiMode);
}

export class AiRequestManager {
  private readonly maxConcurrent: number;
  private activeCount = 0;
  private waitQueue: Array<() => void> = [];
  private cooldownUntil = 0;
  private cooldownReason = '';
  private serverAiConfigured: boolean | null = null;
  private configuredProviders: AiProviderId[] = [];
  private providerStatuses: Partial<Record<AiProviderId, ProviderHealthStatus>> = {};
  private lastModeUsed: AiEngineSource = 'offline';
  private lastFallbackReason = '';
  private readonly cache: TtlResponseCache<unknown>;
  private readonly listeners = new Set<(snap: AiRuntimeSnapshot) => void>();

  constructor(maxConcurrent = 2, cacheTtlMs = 45_000) {
    this.maxConcurrent = Math.max(1, maxConcurrent);
    this.cache = new TtlResponseCache(48, cacheTtlMs);
  }

  subscribe(listener: (snap: AiRuntimeSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  setServerHealth(info: ServerHealthInfo) {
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
        const minRemaining = Math.min(
          ...this.configuredProviders
            .map((p) => info.providerStatuses?.[p]?.remainingMs || 60_000)
            .filter((ms) => ms > 0),
        );
        this.enterCooldown(
          'เซิร์ฟเวอร์แจ้งว่าผู้ให้บริการ AI ฟรีที่ตั้งค่าไว้ติด Cooldown ชั่วคราว',
          Number.isFinite(minRemaining) && minRemaining > 0 ? minRemaining : 60_000,
        );
      } else if (this.cooldownUntil > 0) {
        // Another configured provider is ready -> clear stale client cooldown
        this.cooldownUntil = 0;
        this.cooldownReason = '';
      }
    } else if (info.geminiCooldownActive && (info.geminiCooldownRemainingMs || 0) > 0) {
      this.enterCooldown(
        'เซิร์ฟเวอร์แจ้งโควตา Gemini เต็มชั่วคราว',
        info.geminiCooldownRemainingMs || 90_000,
      );
    }
    this.emit();
  }

  isCooldownActive(now = Date.now()): boolean {
    if (!this.cooldownUntil || now >= this.cooldownUntil) {
      if (this.cooldownUntil && now >= this.cooldownUntil) {
        this.cooldownUntil = 0;
        this.cooldownReason = '';
      }
      return false;
    }
    return true;
  }

  enterCooldown(reason: string, durationMs = 90_000, now = Date.now()) {
    this.cooldownUntil = Math.max(this.cooldownUntil, now + Math.max(1000, durationMs));
    this.cooldownReason = reason;
    this.lastFallbackReason = reason;
    this.emit();
  }

  clearCooldown() {
    this.cooldownUntil = 0;
    this.cooldownReason = '';
    this.lastFallbackReason = '';
    this.emit();
  }

  clearCache() {
    this.cache.clear();
  }

  getSnapshot(now = Date.now()): AiRuntimeSnapshot {
    const active = this.isCooldownActive(now);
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
      lastModeUsed: this.lastModeUsed,
      lastFallbackReason: this.lastFallbackReason,
    };
  }

  private async acquireSlot(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    if (this.activeCount < this.maxConcurrent) {
      this.activeCount += 1;
      this.emit();
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        this.waitQueue = this.waitQueue.filter((fn) => fn !== grant);
        reject(new DOMException('Aborted by user', 'AbortError'));
      };
      const grant = () => {
        signal?.removeEventListener('abort', onAbort);
        this.activeCount += 1;
        this.emit();
        resolve();
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      this.waitQueue.push(grant);
      this.emit();
    });
  }

  private releaseSlot() {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const next = this.waitQueue.shift();
    if (next) {
      next();
    } else {
      this.emit();
    }
  }

  private classifyFallbackTrigger(err: unknown): {
    shouldCooldown: boolean;
    cooldownMs: number;
    reason: string;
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
      return {
        shouldCooldown: true,
        cooldownMs: e?.retryAfterMs || 60_000,
        reason: 'โควตา Free Tier ทุกโมเดลที่ตั้งค่าไว้เต็มชั่วคราว — ใช้ Offline Engine อัตโนมัติ',
      };
    }
    if (
      code === 'MISSING_API_KEY' ||
      code === 'FREE_TIER_UNAVAILABLE' ||
      code === 'MISSING_OR_INVALID_KEY_SCOPE' ||
      code === 'INVALID_KEY' ||
      code === 'PERMISSION_DENIED'
    ) {
      return {
        shouldCooldown: true,
        cooldownMs: 120_000,
        reason: 'ไม่มี Free AI API Key ที่พร้อมใช้งาน — ใช้ Offline Engine อัตโนมัติ',
      };
    }
    if (status === 503 || status === 504 || code === 'AI_SERVICE_BUSY' || code === 'AI_TIMEOUT') {
      return {
        shouldCooldown: true,
        cooldownMs: 35_000,
        reason: 'โมเดล Free Tier ตอบสนองช้าหรือหนาแน่น — ใช้ Offline Engine อัตโนมัติ',
      };
    }
    return {
      shouldCooldown: false,
      cooldownMs: 0,
      reason: 'ไม่สามารถเชื่อมต่อระบบออนไลน์ — ใช้ Offline Engine อัตโนมัติ',
    };
  }

  async execute<T>(options: ExecuteWithFallbackOptions<T>): Promise<ExecuteWithFallbackResult<T>> {
    const {
      mode,
      aiEnabled,
      cacheKey,
      cacheTtlMs,
      signal,
      remoteCall,
      offlineFallback,
    } = options;

    if (cacheKey) {
      const cached = this.cache.get(cacheKey) as T | undefined;
      if (cached !== undefined) {
        return { data: cached, source: 'gemini', fromCache: true };
      }
    }

    const useOfflineDirectly =
      !aiEnabled ||
      mode === 'offline' ||
      this.serverAiConfigured === false ||
      this.isCooldownActive();

    if (useOfflineDirectly) {
      const reason =
        !aiEnabled || mode === 'offline'
          ? ''
          : this.serverAiConfigured === false
            ? 'ยังไม่ได้ตั้งค่าคีย์ Free AI บนเซิร์ฟเวอร์'
            : this.cooldownReason || 'อยู่ในช่วง Cooldown หลังโควตาเต็ม';
      this.lastModeUsed = 'offline';
      this.lastFallbackReason = reason;
      this.emit();
      const data = await offlineFallback();
      return { data, source: 'offline', fallbackReason: reason || undefined };
    }

    await this.acquireSlot(signal);
    try {
      const data = await remoteCall();
      if (cacheKey) {
        this.cache.set(cacheKey, data, cacheTtlMs);
      }
      this.lastModeUsed = 'gemini';
      this.lastFallbackReason = '';
      this.emit();
      return { data, source: 'gemini' };
    } catch (err) {
      if (
        err instanceof DOMException &&
        err.name === 'AbortError'
      ) {
        throw err;
      }
      if (err instanceof Error && (err.name === 'AbortError' || /USER_ABORTED/i.test(err.message))) {
        throw err;
      }

      const info = this.classifyFallbackTrigger(err);
      if (info.shouldCooldown) {
        this.enterCooldown(info.reason, info.cooldownMs);
      } else {
        this.lastFallbackReason = info.reason;
      }
      this.lastModeUsed = 'offline';
      this.emit();

      const fallbackData = await offlineFallback();
      return {
        data: fallbackData,
        source: 'offline',
        fallbackReason: info.reason,
      };
    } finally {
      this.releaseSlot();
    }
  }
}

export const aiRequestManager = new AiRequestManager(2, 45_000);
