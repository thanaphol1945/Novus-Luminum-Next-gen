import React from 'react';
import { Flame, ShieldAlert, X } from 'lucide-react';
import { ADULT_AXIS_OPTIONS, normalizeAdultProfile } from '../utils/adultContent';
import type { AdultContentProfile } from '../types';

interface AdultModeDrawerProps {
  open: boolean;
  matureMode: boolean;
  profile: AdultContentProfile;
  sfwFiltered: boolean;
  onClose: () => void;
  onUpdate: (nextProfile: AdultContentProfile) => void;
}

export const AdultModeDrawer: React.FC<AdultModeDrawerProps> = ({
  open,
  matureMode,
  profile,
  sfwFiltered,
  onClose,
  onUpdate,
}) => {
  if (!open) return null;

  const safeProfile = normalizeAdultProfile(profile, matureMode);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[var(--nl-surface)] border border-rose-500/40 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-400" />
              <span>ควบคุมโหมดผู้ใหญ่ Adult Mode (18+)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ปรับผสมโทน Dark Fantasy ความรุนแรง การกดขี่/ทาส และความสัมพันธ์เชิงลึกได้ตลอดเวลา
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            aria-label="ปิดหน้าต่าง 18+"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sfwFiltered ? (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/35 p-3.5 text-xs text-emerald-100 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>
              ขณะนี้เปิดใช้งานตัวกรอง SFW อยู่ (PG-13) กรุณาปิด SFW Filter ในหน้าตั้งค่าหรือหน้าแรกหากต้องการเปิดใช้งาน Adult Mode 18+
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--nl-bg)] border border-rose-500/35 cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-white">เปิดใช้งาน Adult Mode 18+ (Crimson)</div>
                <div className="text-[11px] text-slate-400">
                  ปลดล็อกการบรรยายแบบ Seinen ผู้ใหญ่และธีมสี Crimson
                </div>
              </div>
              <input
                type="checkbox"
                checked={safeProfile.enabled}
                onChange={(e) =>
                  onUpdate({
                    ...safeProfile,
                    enabled: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#e11d48]"
              />
            </label>

            {safeProfile.enabled && (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-medium text-rose-200">เลือกแกนเนื้อหาที่ต้องการผสม</div>
                  <div className="space-y-2">
                    {ADULT_AXIS_OPTIONS.map((axis) => {
                      const active = safeProfile[axis.key];
                      return (
                        <label
                          key={axis.key}
                          className={`flex items-start justify-between gap-3 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            active
                              ? 'bg-rose-500/12 border-rose-400/50 text-white'
                              : 'bg-[var(--nl-bg)] border-white/10 text-slate-400'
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
                              onUpdate({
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
                        onClick={() => onUpdate({ ...safeProfile, intensity: lvl.id })}
                        className={`py-2 rounded-xl text-xs font-medium border transition-colors ${
                          safeProfile.intensity === lvl.id
                            ? 'bg-[#e11d48] border-rose-400 text-white'
                            : 'bg-[var(--nl-bg)] border-white/12 text-slate-300'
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
              หมายเหตุ: ตัวละครทุกตัวในบริบทผู้ใหญ่และสัมพันธ์ลึกซึ้งต้องเป็นผู้ใหญ่ที่ยินยอมพร้อมใจ ใช้ภาษาบรรยายเชิงอารมณ์และวรรณศิลป์ผู้ใหญ่อย่างเหมาะสม
            </p>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-semibold text-white"
          >
            บันทึกและปิด
          </button>
        </div>
      </div>
    </div>
  );
};
