import React, { useRef, useState } from 'react';
import {
  Cpu,
  Download,
  Flame,
  FolderOpen,
  Palette,
  RefreshCw,
  Save,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AiRuntimeSnapshot } from '../../services/ai/requestManager';
import type {
  AdultContentProfile,
  AppSettings,
  SaveSlot,
  SessionState,
  StudioCredits,
} from '../../types';
import {
  FREE_MODEL_CATALOG,
  FREE_PROVIDER_ORDER,
  FREE_PROVIDER_SPECS,
  resolveFreeModel,
} from '../../utils/aiProviders';
import { DEFAULT_ADULT_PROFILE } from '../../utils/adultContent';
import { PortraitAnimationSettingsSection } from '../portrait/PortraitAnimationSettingsSection';
import { AdultModeSettingsPanel } from './AdultModeSettingsPanel';

export type SettingsCategoryTab = 'general' | 'ai' | 'adult' | 'backup';

interface SettingsWorkspaceViewProps {
  settings: AppSettings;
  onUpdateSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  session: SessionState;
  saves: SaveSlot[];
  credits: StudioCredits;
  aiServerConfigured: boolean | null;
  aiRuntime: AiRuntimeSnapshot;
  onRefreshAiStatus: () => void;
  onQuickManaAction: (action: 'meditate' | 'restore') => void;
  onUpdateAdultProfile: (nextProfile: AdultContentProfile) => void;
  onSaveSlot: (label: string) => void;
  onLoadSlot: (slot: SaveSlot) => void;
  onDeleteSlot: (slot: SaveSlot) => void;
  onExportSession: () => void;
  onImportSessionFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportFullBackup: () => void;
  onImportFullBackupFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRecoverCorruptedSaveFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const SettingsWorkspaceView: React.FC<SettingsWorkspaceViewProps> = ({
  settings,
  onUpdateSettings,
  session,
  saves,
  credits,
  aiServerConfigured,
  aiRuntime,
  onRefreshAiStatus,
  onQuickManaAction,
  onUpdateAdultProfile,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onExportSession,
  onImportSessionFile,
  onExportFullBackup,
  onImportFullBackupFile,
  onRecoverCorruptedSaveFile,
}) => {
  const [category, setCategory] = useState<SettingsCategoryTab>('general');
  const [newSaveLabel, setNewSaveLabel] = useState('');

  const importFileRef = useRef<HTMLInputElement>(null);
  const importBackupRef = useRef<HTMLInputElement>(null);
  const rescueSaveRef = useRef<HTMLInputElement>(null);

  return (
    <div className="max-w-5xl w-full mx-auto px-4 lg:px-8 py-6 space-y-5">
      {/* Header & Categorized Sub-Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h1 className="text-base sm:text-lg font-semibold text-white">ตั้งค่า</h1>
          <p className="text-xs text-slate-400">
            จัดการโทนสีสตูดิโอ ระบบ AI เนื้อหา Adult Mode 18+ และการสำรองไฟล์เซฟอย่างเป็นหมวดหมู่
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-[var(--nl-surface)] border border-white/10 overflow-x-auto max-w-full">
          {(
            [
              { id: 'general', label: 'ทั่วไป', icon: Settings },
              { id: 'ai', label: 'AI', icon: Cpu },
              { id: 'adult', label: 'Adult Mode', icon: Flame },
              { id: 'backup', label: 'เซฟและสำรอง', icon: Save },
            ] as const
          ).map((sub) => {
            const Icon = sub.icon;
            const active = category === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setCategory(sub.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? sub.id === 'adult' && session.matureMode
                      ? 'bg-[#e11d48] text-white'
                      : 'bg-[var(--nl-accent)] text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{sub.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category 1: ทั่วไป */}
      {category === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">ธีมสตูดิโอ & สไตล์การกำกับ</h2>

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
                  onClick={() => onUpdateSettings((prev) => ({ ...prev, themeMode: 'luminum' }))}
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
                  onClick={() => onUpdateSettings((prev) => ({ ...prev, themeMode: 'emerald' }))}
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
                  onClick={() => onUpdateSettings((prev) => ({ ...prev, themeMode: 'gold' }))}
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

            <div className="space-y-1.5">
              <label className="block text-xs text-slate-300">
                สไตล์ผู้กำกับเนื้อเรื่อง (Narrative Director Style)
              </label>
              <select
                value={settings.narrativeDirectorStyle}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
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
                    onUpdateSettings((prev) => ({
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
                    onUpdateSettings((prev) => ({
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
                  onClick={() => onQuickManaAction('meditate')}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 transition-colors"
                >
                  ทำสมาธิ (+15 Mana)
                </button>
                <button
                  type="button"
                  onClick={() => onQuickManaAction('restore')}
                  className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)]/20 hover:bg-[var(--nl-accent)]/35 border border-[var(--nl-accent)]/40 text-xs text-white transition-colors"
                >
                  ฟื้นพลังฉุกเฉิน (ใช้ 20 Mana → +25 HP / +30 MP)
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">เอฟเฟกต์ แอนิเมชัน & เสียงพากย์</h2>

            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2.5">
              <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                <span>ผู้ตัดสินอัตโนมัติ Dungeon Mind (สุ่มเช็กสเตตัสกลางฉาก)</span>
                <input
                  type="checkbox"
                  checked={settings.dungeonMindEnabled}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      dungeonMindEnabled: e.target.checked,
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
                    onUpdateSettings((prev) => ({
                      ...prev,
                      typewriterEnabled: e.target.checked,
                    }))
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
                    onUpdateSettings((prev) => ({ ...prev, sfxEnabled: e.target.checked }))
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
                    onUpdateSettings((prev) => ({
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
                    onUpdateSettings((prev) => ({ ...prev, ambientEnabled: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[var(--nl-accent)]"
                />
              </label>
            </div>

            <PortraitAnimationSettingsSection
              settings={settings.portraitAnimation}
              onChange={(nextPortraitAnim) =>
                onUpdateSettings((prev) => ({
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
                    onUpdateSettings((prev) => ({ ...prev, ttsAutoPlay: e.target.checked }))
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
                    onUpdateSettings((prev) => ({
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

      {/* Category 2: AI */}
      {category === 'ai' && (
        <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">ระบบ AI & โมเดลประมวลผล</h2>

          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">
                  Free Tier AI Engine (Gemini & Free Multi-Provider)
                </div>
                <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {aiServerConfigured === false
                    ? 'ยังไม่พบคีย์ Free AI บนเซิร์ฟเวอร์ — กรุณาตั้งค่า GEMINI_API_KEY (หรือคีย์ฟรีค่ายอื่น) ใน Settings > Secrets'
                    : aiRuntime.autoRetrying
                      ? `${aiRuntime.autoRetryReason || 'กำลังรอจังหวะลองส่งซ้ำอัตโนมัติ'}${aiRuntime.autoRetryMaxAttempts > 0 ? ` (${aiRuntime.autoRetryAttempt}/${aiRuntime.autoRetryMaxAttempts})` : ''} · ${Math.ceil(aiRuntime.autoRetryRemainingMs / 1000)}s`
                      : aiRuntime.cooldownActive
                        ? `${aiRuntime.cooldownReason || 'ผู้ให้บริการ AI อยู่ในช่วง Cooldown'} (ปลดล็อกอัตโนมัติ ${Math.ceil(aiRuntime.cooldownRemainingMs / 1000)}s) — กดรีเฟรชเพื่อลองเชื่อมต่อทันที`
                        : aiRuntime.backgroundDeferredActive
                          ? `เนื้อเรื่องหลักพร้อมใช้งาน (${aiRuntime.configuredProviders.length} ค่าย) — พักงานภาพ/งานรองชั่วคราว (${Math.ceil(aiRuntime.backgroundDeferredRemainingMs / 1000)}s)`
                          : `พร้อมใช้งาน ${aiRuntime.configuredProviders.length} ค่ายฟรี (${aiRuntime.configuredProviders.map((p) => FREE_PROVIDER_SPECS[p].shortName).join(', ')}) โดยใช้โมเดลหลักที่เลือกเป็นอันดับแรก`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/8">
              {FREE_PROVIDER_ORDER.map((providerId) => {
                const spec = FREE_PROVIDER_SPECS[providerId];
                const st = aiRuntime.providerStatuses?.[providerId];
                const isConfigured =
                  st?.configured ?? aiRuntime.configuredProviders.includes(providerId);
                const isCooling = Boolean(st?.cooldownActive);
                const isBlocked = Boolean(st?.keyBlocked);
                const blockedBadgeLabel =
                  st?.blockedReason === 'FREE_TIER_UNAVAILABLE'
                    ? ' (ไม่มี Free Tier)'
                    : ' (คีย์ไม่พร้อม)';
                return (
                  <span
                    key={providerId}
                    data-testid={`provider-status-${providerId}`}
                    title={`${spec.name} (${spec.freeTierNote})`}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-mono tabular-nums ${
                      !isConfigured
                        ? 'border-white/10 bg-white/[0.03] text-slate-500'
                        : isBlocked
                          ? 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                          : isCooling
                            ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                            : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                    }`}
                  >
                    {spec.shortName}
                    {isBlocked
                      ? blockedBadgeLabel
                      : isCooling
                        ? ` (${Math.ceil((st?.remainingMs || 0) / 1000)}s)`
                        : isConfigured
                          ? ' ✓'
                          : ''}
                  </span>
                );
              })}
              <button
                type="button"
                onClick={onRefreshAiStatus}
                className="ml-auto inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 hover:bg-white/10 px-2 py-0.5 text-[10px] text-slate-200 whitespace-nowrap shrink-0 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                กู้คืน / ล้าง Cooldown
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-300">
                โหมดการทำงานของ AI (Free AI Primary & Multi-Provider Failover)
              </label>
              <select
                aria-label="โหมดการทำงานของ AI"
                value={settings.freeAiMode}
                onChange={(e) => {
                  const nextMode = e.target.value as AppSettings['freeAiMode'];
                  onUpdateSettings((prev) => ({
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
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-slate-300">
                ระดับความลึกการคิดของ AI (Thinking Depth)
              </label>
              <select
                aria-label="ระดับความลึกการคิดของ AI"
                value={settings.aiThinkingDepth}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    aiThinkingDepth: e.target.value as AppSettings['aiThinkingDepth'],
                  }))
                }
                className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
              >
                <option value="fast">ตอบไว (Low Thinking · เน้นความเร็ว ลดอาการค้าง)</option>
                <option value="balanced">สมดุล (Medium Thinking · แนะนำ)</option>
                <option value="deep">คิดละเอียด (High Thinking · เนื้อเรื่องซับซ้อน)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-slate-300">
              โมเดลหลักที่เลือกใช้ (Free-Tier & Zero-Cost Models หลายบริษัท)
            </label>
            <select
              aria-label="โมเดลหลักที่เลือกใช้"
              value={settings.geminiModel}
              onChange={(e) =>
                onUpdateSettings((prev) => ({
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
          </div>
        </section>
      )}

      {/* Category 3: Adult Mode */}
      {category === 'adult' && (
        <section className="rounded-2xl bg-[var(--nl-surface)] border border-rose-500/30 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">การตั้งค่า Adult Mode (18+)</h2>
              <p className="text-xs text-slate-400">
                ย้ายปุ่มควบคุม 18+ มาไว้ที่นี่อย่างเป็นระเบียบ หรือเปิดใช้งานได้อัตโนมัติจากหน้า Storyteller Fantasy
              </p>
            </div>
            <span className="text-xs font-mono text-rose-300">
              เรื่องปัจจุบัน: {session.world.title}
            </span>
          </div>

          <AdultModeSettingsPanel
            matureMode={Boolean(session.matureMode)}
            profile={session.adultProfile || DEFAULT_ADULT_PROFILE}
            sfwFiltered={settings.contentFilter === 'sfw'}
            onToggleSfwFilter={(sfw) => {
              onUpdateSettings((prev) => ({
                ...prev,
                contentFilter: sfw ? 'sfw' : 'all',
              }));
              if (sfw && (session.matureMode || session.adultProfile?.enabled)) {
                onUpdateAdultProfile({
                  ...(session.adultProfile || DEFAULT_ADULT_PROFILE),
                  enabled: false,
                });
              }
            }}
            onUpdateAdultProfile={onUpdateAdultProfile}
          />
        </section>
      )}

      {/* Category 4: เซฟและสำรอง */}
      {category === 'backup' && (
        <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">คลังเซฟเกม & การสำรองข้อมูล</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportSession}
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
                onChange={onImportSessionFile}
                className="hidden"
              />
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveSlot(newSaveLabel);
              setNewSaveLabel('');
            }}
            className="flex gap-2"
          >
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
                    <div className="text-xs font-semibold text-white truncate">{slot.label}</div>
                    <div className="text-[11px] text-slate-400">
                      {slot.savedAt} · ARC {slot.session.arcNumber || 1} EP.
                      {slot.session.episodeNumber || slot.session.turn}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadSlot(slot)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-[var(--nl-accent)] text-xs text-slate-200 hover:text-white transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>โหลด</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSlot(slot)}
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
                onClick={onExportFullBackup}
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
                onChange={onImportFullBackupFile}
                className="hidden"
              />
              <input
                ref={rescueSaveRef}
                type="file"
                accept="application/json"
                onChange={onRecoverCorruptedSaveFile}
                className="hidden"
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
