import React from 'react';
import { AlertTriangle, Clock, Pencil, RefreshCw, Send, Trash2 } from 'lucide-react';
import type { AiRuntimeSnapshot } from '../../services/ai/requestManager';
import type { PendingTurnAction } from '../../types';

interface StageAiStatusAndOutboxProps {
  aiRuntime: AiRuntimeSnapshot;
  aiServerConfigured: boolean | null;
  pendingActions: PendingTurnAction[];
  isBusy: boolean;
  isRecovering?: boolean;
  onRecoverNow: () => void;
  onSkipAutoRetry?: () => void;
  onOpenSettings: () => void;
  onResendPending: (item: PendingTurnAction) => void;
  onEditPending: (item: PendingTurnAction) => void;
  onDiscardPending: (item: PendingTurnAction) => void;
}

export const StageAiStatusAndOutbox: React.FC<StageAiStatusAndOutboxProps> = ({
  aiRuntime,
  aiServerConfigured,
  pendingActions,
  isBusy,
  isRecovering = false,
  onRecoverNow,
  onSkipAutoRetry,
  onOpenSettings,
  onResendPending,
  onEditPending,
  onDiscardPending,
}) => {
  const showStatusBar =
    aiServerConfigured === false ||
    aiRuntime.cooldownActive ||
    aiRuntime.autoRetrying ||
    aiRuntime.backgroundDeferredActive ||
    aiRuntime.queuedRequests > 0;

  if (!showStatusBar && pendingActions.length === 0) {
    return null;
  }

  const cooldownSec = Math.max(0, Math.ceil(aiRuntime.cooldownRemainingMs / 1000));
  const autoRetrySec = Math.max(0, Math.ceil(aiRuntime.autoRetryRemainingMs / 1000));
  const bgDeferSec = Math.max(0, Math.ceil(aiRuntime.backgroundDeferredRemainingMs / 1000));

  const statusToneClass =
    aiServerConfigured === false
      ? 'border-rose-400/35 bg-rose-500/10 text-rose-100'
      : aiRuntime.cooldownActive || aiRuntime.autoRetrying
        ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
        : 'border-white/12 bg-[var(--nl-surface)] text-slate-200';

  return (
    <div className="space-y-2">
      {showStatusBar && (
        <div
          data-testid="stage-ai-status-bar"
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2 text-xs ${statusToneClass}`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            {aiServerConfigured === false ? (
              <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            ) : aiRuntime.autoRetrying ? (
              <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}

            <span className="font-medium">
              {aiServerConfigured === false
                ? 'ยังไม่พบคีย์ AI บนเซิร์ฟเวอร์'
                : aiRuntime.autoRetrying
                  ? aiRuntime.autoRetryReason || 'กำลังรอจังหวะส่งคำสั่งซ้ำอัตโนมัติ'
                  : aiRuntime.cooldownActive
                    ? aiRuntime.cooldownReason || 'โควตา AI พักจังหวะชั่วคราว'
                    : aiRuntime.backgroundDeferredActive
                      ? 'พักงานภาพและงานรองชั่วคราว (เนื้อเรื่องหลักเล่นได้ปกติ)'
                      : 'กำลังจัดคิวคำขอ AI'}
            </span>

            {aiRuntime.autoRetrying && aiRuntime.autoRetryMaxAttempts > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="stage-ai-retry-attempt"
                  className="font-mono tabular-nums text-amber-100"
                >
                  ลองซ้ำครั้งที่ {aiRuntime.autoRetryAttempt}/{aiRuntime.autoRetryMaxAttempts}
                </span>
              </>
            )}

            {aiRuntime.autoRetrying && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="stage-ai-retry-seconds"
                  className="font-mono tabular-nums text-amber-200"
                >
                  {autoRetrySec > 0 ? `ลองใหม่ใน ${autoRetrySec}s` : 'กำลังเชื่อมต่อใหม่...'}
                </span>
              </>
            )}

            {!aiRuntime.autoRetrying && aiRuntime.cooldownActive && cooldownSec > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="stage-ai-cooldown-seconds"
                  className="font-mono tabular-nums text-amber-200"
                >
                  ปลดล็อกอัตโนมัติ {cooldownSec}s
                </span>
              </>
            )}

            {!aiRuntime.cooldownActive &&
              aiRuntime.backgroundDeferredActive &&
              bgDeferSec > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    งานรองรอ {bgDeferSec}s
                  </span>
                </>
              )}

            {aiRuntime.queuedRequests > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-300">
                  คิวรอ {aiRuntime.queuedRequests} รายการ
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
            {aiServerConfigured === false ? (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
              >
                ตั้งค่า Secrets
              </button>
            ) : (
              <>
                {aiRuntime.autoRetrying && onSkipAutoRetry && (
                  <button
                    type="button"
                    data-testid="stage-ai-skip-retry-btn"
                    onClick={onSkipAutoRetry}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs text-slate-200 whitespace-nowrap shrink-0 transition-colors"
                  >
                    ข้ามไปกล่องค้างส่ง
                  </button>
                )}
                <button
                  type="button"
                  data-testid="stage-ai-recover-btn"
                  disabled={isRecovering}
                  onClick={onRecoverNow}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRecovering ? 'animate-spin' : ''}`} />
                  <span>
                    {aiRuntime.autoRetrying
                      ? 'ลองส่งทันที'
                      : pendingActions.length > 0
                        ? 'กู้คืนและส่งต่อ'
                        : 'กู้คืนทันที'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {pendingActions.length > 0 && (
        <div
          data-testid="pending-outbox-card"
          className="rounded-xl border border-amber-400/35 bg-[var(--nl-surface)] px-3.5 py-3 space-y-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
            <div className="flex items-center gap-2 font-medium text-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>บันทึกคำสั่งค้างส่งไว้แล้ว</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {pendingActions.length} รายการ
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              ข้อมูลถูกเก็บไว้อัตโนมัติ สามารถส่งซ้ำหรือแก้ไขได้ทันที
            </span>
          </div>

          <div className="divide-y divide-white/8">
            {pendingActions.map((item) => (
              <div
                key={item.id}
                data-testid="pending-outbox-item"
                className="pt-2.5 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                    <span className="font-mono text-[var(--nl-secondary)]">
                      {item.mode === 'ooc' ? 'OOC · กำกับฉาก' : 'IC · สวมบทบาท'}
                    </span>
                    {item.retryCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          พยายามแล้ว {item.retryCount} ครั้ง
                        </span>
                      </>
                    )}
                    {item.lastErrorMessage && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-200/90 break-words">
                          {item.lastErrorMessage}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-white break-words line-clamp-2">
                    {item.userInput}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="outbox-resend-btn"
                    disabled={isBusy}
                    onClick={() => onResendPending(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ส่งซ้ำทันที</span>
                  </button>
                  <button
                    type="button"
                    data-testid="outbox-edit-btn"
                    disabled={isBusy}
                    onClick={() => onEditPending(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 px-2.5 py-1.5 text-xs text-slate-200 whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>แก้ไขก่อนส่ง</span>
                  </button>
                  <button
                    type="button"
                    data-testid="outbox-discard-btn"
                    disabled={isBusy}
                    onClick={() => onDiscardPending(item)}
                    aria-label="ยกเลิกคำสั่งค้างส่ง"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 hover:border-rose-400/40 hover:bg-rose-500/10 px-2.5 py-1.5 text-xs text-slate-300 hover:text-rose-200 whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ยกเลิก</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
