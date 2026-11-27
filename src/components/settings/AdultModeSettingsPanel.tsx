import React from 'react';
import { Flame, ShieldAlert } from 'lucide-react';
import { ADULT_AXIS_OPTIONS, normalizeAdultProfile } from '../../utils/adultContent';
import type { AdultContentProfile } from '../../types';

interface AdultModeSettingsPanelProps {
  matureMode: boolean;
  profile: AdultContentProfile;
  sfwFiltered: boolean;
  onToggleSfwFilter: (sfw: boolean) => void;
  onUpdateAdultProfile: (nextProfile: AdultContentProfile) => void;
}

export const AdultModeSettingsPanel: React.FC<AdultModeSettingsPanelProps> = ({
  matureMode,
  profile,
  sfwFiltered,
  onToggleSfwFilter,
  onUpdateAdultProfile,
}) => {
  const safeProfile = normalizeAdultProfile(profile, matureMode);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-2">
        <label className="flex items-center justify-between gap-3 text-xs text-slate-200 cursor-pointer">
          <div>
            <div className="font-semibold text-white">
              กรองเนื้อหาเฉพาะโหมดปลอดภัย (SFW Filter)
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              เมื่อเปิดใช้งาน ระบบจะจำกัดเรทเนื้อหาไม่เกิน PG-13 และปิด Adult Mode 18+ ทุกเรื่องอัตโนมัติ
            </div>
          </div>
          <input
            type="checkbox"
            checked={sfwFiltered}
            onChange={(e) => onToggleSfwFilter(e.target.checked)}
            className="w-4 h-4 accent-[var(--nl-accent)] shrink-0"
          />
        </label>
      </div>

      {sfwFiltered ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/35 p-4 text-xs text-emerald-100 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
          <span>
            ขณะนี้เปิดใช้งานตัวกรอง SFW อยู่ (PG-13) กรุณาปิด SFW Filter ด้านบนหากต้องการเปิดใช้งาน Adult Mode 18+ และธีม Crimson
          </span>
        </div>
      ) : (
        <div className="rounded-xl bg-[var(--nl-bg)] border border-rose-500/35 p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-400" />
                <span>Adult Mode 18+ (Crimson UI)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                ปรับผสมโทน Dark Fantasy ความรุนแรง การกดขี่/ทาส และความสัมพันธ์ผู้ใหญ่เชิงลึกสำหรับเรื่องปัจจุบัน หรือเปิดใช้ทันทีจากหน้า Storyteller Fantasy
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
              <span className="text-xs font-medium text-rose-200">
                {safeProfile.enabled ? 'เปิดอยู่' : 'ปิดอยู่'}
              </span>
              <input
                type="checkbox"
                checked={safeProfile.enabled}
                onChange={(e) =>
                  onUpdateAdultProfile({
                    ...safeProfile,
                    enabled: e.target.checked,
                  })
                }
                aria-label="เปิดใช้งาน Adult Mode 18+"
                className="w-5 h-5 accent-[#e11d48]"
              />
            </label>
          </div>

          {safeProfile.enabled && (
            <>
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-xs font-medium text-rose-200">เลือกแกนเนื้อหาที่ต้องการผสม</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ADULT_AXIS_OPTIONS.map((axis) => {
                    const active = safeProfile[axis.key];
                    return (
                      <label
                        key={axis.key}
                        className={`flex items-start justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          active
                            ? 'bg-rose-500/12 border-rose-400/50 text-white'
                            : 'bg-[var(--nl-surface)] border-white/10 text-slate-400'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-medium">{axis.label}</div>
                          <div className="text-[11px] opacity-80 mt-0.5">{axis.description}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={(e) =>
                            onUpdateAdultProfile({
                              ...safeProfile,
                              [axis.key]: e.target.checked,
                            })
                          }
                          className="w-4 h-4 accent-[#e11d48] mt-0.5 shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-rose-200">
                  ระดับความเข้มข้นของการบรรยาย
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'balanced', label: 'สมดุลผู้ใหญ่' },
                      { id: 'intense', label: 'เข้มข้น 18+' },
                      { id: 'extreme', label: 'ดิบสูงสุด' },
                    ] as const
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => onUpdateAdultProfile({ ...safeProfile, intensity: lvl.id })}
                      className={`py-2 rounded-xl text-xs font-medium border transition-colors ${
                        safeProfile.intensity === lvl.id
                          ? 'bg-[#e11d48] border-rose-400 text-white'
                          : 'bg-[var(--nl-surface)] border-white/12 text-slate-300'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            หมายเหตุ: ตัวละครทุกตัวในบริบทผู้ใหญ่ต้องเป็นผู้ใหญ่ที่ยินยอมพร้อมใจ ใช้ภาษาบรรยายเชิงอารมณ์และวรรณศิลป์ผู้ใหญ่อย่างเหมาะสม
          </p>
        </div>
      )}
    </div>
  );
};
