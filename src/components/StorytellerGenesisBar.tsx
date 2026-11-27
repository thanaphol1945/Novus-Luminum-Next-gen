import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Globe2, Heart, Sparkles, Users } from 'lucide-react';
import {
  ADULT_AXIS_OPTIONS,
  WORLD_SCALE_OPTIONS,
} from '../utils/adultContent';
import type { GenderOption, HaremTone, StorytellerGenesisInput } from '../types';
import { GenrePowerEncyclopediaPicker } from './GenrePowerEncyclopediaPicker';

interface StorytellerGenesisBarProps {
  value: StorytellerGenesisInput;
  sfwFiltered: boolean;
  disabled?: boolean;
  onChange: React.Dispatch<React.SetStateAction<StorytellerGenesisInput>>;
}

export const StorytellerGenesisBar: React.FC<StorytellerGenesisBarProps> = ({
  value,
  sfwFiltered,
  disabled = false,
  onChange,
}) => {
  const [expanded, setExpanded] = useState(true);

  const toggleArrayItem = (arr: string[], item: string): string[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const haremEnabled = Boolean(value.haremEnabled);
  const haremTone: HaremTone = value.haremTone || 'romantic';

  return (
    <div className="rounded-2xl bg-[var(--nl-surface)] border border-violet-400/35 p-3.5 sm:p-4 space-y-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-300 shrink-0" />
          <div>
            <div className="text-xs sm:text-sm font-semibold text-white">
              Storyteller Fantasy · Hybrid Genesis
            </div>
            <div className="text-[11px] text-slate-400">
              เลือกแนวเรื่อง 60 แนว ระบบพลัง 54 ศาสตร์ สเกลจักรวาล โหมดฮาเร็ม และโทน 18+ แล้วพิมพ์เล่าในแชทด้านล่าง
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300"
        >
          <span>{expanded ? 'ย่อตัวเลือก' : 'กางคลังแท็ก & ตัวเลือก'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-3 pt-2 border-t border-white/10">
          {/* Massive Categorized Genre & Power Encyclopedia */}
          <GenrePowerEncyclopediaPicker
            selectedGenres={value.genres}
            selectedPowers={value.powerSystems}
            disabled={disabled}
            onToggleGenre={(genreId) =>
              onChange((prev) => ({
                ...prev,
                genres: toggleArrayItem(prev.genres, genreId),
              }))
            }
            onTogglePower={(powerId) =>
              onChange((prev) => ({
                ...prev,
                powerSystems: toggleArrayItem(prev.powerSystems, powerId),
              }))
            }
            onSetGenres={(genres) =>
              onChange((prev) => ({
                ...prev,
                genres,
              }))
            }
            onSetPowers={(powerSystems) =>
              onChange((prev) => ({
                ...prev,
                powerSystems,
              }))
            }
          />

          {/* World Scale & Outer World */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-sky-200 flex items-center gap-1">
                <Globe2 className="w-3.5 h-3.5" />
                <span>3. สเกลจักรวาล</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WORLD_SCALE_OPTIONS.map((opt) => {
                  const active = value.worldScale === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onChange((prev) => ({ ...prev, worldScale: opt.id }))}
                      title={opt.description}
                      className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-100 font-medium'
                          : 'bg-[var(--nl-bg)] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-sky-200">
                สิ่งที่อยู่นอกโลก / นอกจักรวาล (ระบุเพิ่มได้)
              </label>
              <input
                type="text"
                disabled={disabled}
                value={value.outerWorldConcept}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, outerWorldConcept: e.target.value }))
                }
                placeholder="เช่น เทพภายนอกกำลังเฝ้าดู, อาณานิคมอวกาศ, ประตูต่างมิติอนิเมะ..."
                className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Protagonist & Companion Quick Hints */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <input
              type="text"
              disabled={disabled}
              value={value.protagonistName || ''}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, protagonistName: e.target.value }))
              }
              placeholder="ชื่อตัวเอก (เว้นว่างให้ AI คิด/ดึงจากแชท)"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-1.5 text-xs text-white placeholder-slate-500"
            />
            <select
              disabled={disabled}
              value={value.protagonistGender || ''}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  protagonistGender: (e.target.value || undefined) as GenderOption | undefined,
                }))
              }
              aria-label="เพศตัวเอก Storyteller"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-1.5 text-xs text-white"
            >
              <option value="">เพศตัวเอก: ตามแชท / อัตโนมัติ</option>
              <option value="ชาย">ชาย</option>
              <option value="หญิง">หญิง</option>
              <option value="ไม่ระบุ">ไม่ระบุ</option>
            </select>
            <div className="flex items-center gap-1 rounded-xl bg-[var(--nl-bg)] border border-white/12 p-1">
              <Users className="w-3.5 h-3.5 text-slate-400 ml-1.5 shrink-0" />
              {(
                [
                  { id: 'auto', label: 'ตามเนื้อเรื่อง' },
                  { id: 'solo', label: 'ฉายเดี่ยว' },
                  { id: 'companion', label: 'มีคู่หู' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange((prev) => ({ ...prev, companionMode: opt.id }))}
                  className={`flex-1 py-1 rounded-lg text-[11px] transition-colors ${
                    value.companionMode === opt.id
                      ? 'bg-[var(--nl-accent)] text-white font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Organic Multi-Heroine Harem Controls */}
          <div className="rounded-xl bg-[var(--nl-bg)] border border-pink-400/25 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-pink-200 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={haremEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onChange((prev) => ({
                      ...prev,
                      haremEnabled: checked,
                      protagonistGender: checked && !prev.protagonistGender ? 'ชาย' : prev.protagonistGender,
                      haremTone: prev.haremTone || 'romantic',
                    }));
                  }}
                  className="w-4 h-4 accent-pink-500"
                />
                <Heart className="w-3.5 h-3.5 text-pink-400" />
                <span>เปิดระบบฮาเร็ม (เริ่มฉายเดี่ยว/คู่เดียว แล้วค่อยสะสมคู่บทบาทหญิงระหว่างเรื่อง)</span>
              </label>

              {haremEnabled && (
                <select
                  disabled={disabled}
                  value={haremTone}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      haremTone: e.target.value as HaremTone,
                    }))
                  }
                  aria-label="โทนความสัมพันธ์ฮาเร็ม"
                  className="rounded-lg bg-[var(--nl-surface)] border border-pink-400/35 px-2.5 py-1 text-[11px] text-pink-100"
                >
                  <option value="romantic">โทน: โรแมนติกอนิเมะ (ละมุน/อบอุ่น)</option>
                  <option value="dramatic">โทน: ดราม่าชิงความโปรดปราน & หึงหวง</option>
                  {!sfwFiltered && (
                    <option value="adult">โทน: ผู้ใหญ่ 18+ ลึกซึ้งเร่าร้อน</option>
                  )}
                </select>
              )}
            </div>

            {haremEnabled && (
              <p className="text-[11px] text-slate-400">
                ค่าเริ่มต้นเน้นตัวเอกชายกับเหล่านางเอกต่างบุคลิก (ซึนเดเระ คูลเดเระ พี่สาว คุณหนู ฯลฯ) โดยสามารถปรับเพศตัวเอกได้เองและค่อยๆ ชวนตัวละครเข้าฮาเร็มในระหว่างการผจญภัย
              </p>
            )}
          </div>

          {/* Adult Mode 18+ Multi-Axis Controls */}
          {!sfwFiltered && (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-rose-500/30 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-rose-200 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={value.adultProfile.enabled}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        adultProfile: {
                          ...prev.adultProfile,
                          enabled: e.target.checked,
                        },
                      }))
                    }
                    className="w-4 h-4 accent-[#e11d48]"
                  />
                  <Flame className="w-3.5 h-3.5 text-rose-400" />
                  <span>เปิด Adult Mode 18+ (Dark Fantasy / ล่อแหลม / ความรุนแรง / สังคมกดขี่)</span>
                </label>
                {value.adultProfile.enabled && (
                  <select
                    disabled={disabled}
                    value={value.adultProfile.intensity}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        adultProfile: {
                          ...prev.adultProfile,
                          intensity: e.target.value as 'balanced' | 'intense' | 'extreme',
                        },
                      }))
                    }
                    aria-label="ระดับความเข้มข้น 18+"
                    className="rounded-lg bg-[var(--nl-surface)] border border-rose-400/35 px-2.5 py-1 text-[11px] text-rose-100"
                  >
                    <option value="balanced">ระดับ: สมดุลผู้ใหญ่</option>
                    <option value="intense">ระดับ: เข้มข้น (Intense 18+)</option>
                    <option value="extreme">ระดับ: ดิบสูงสุด (Extreme Seinen)</option>
                  </select>
                )}
              </div>

              {value.adultProfile.enabled && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ADULT_AXIS_OPTIONS.map((axis) => {
                    const active = value.adultProfile[axis.key];
                    return (
                      <button
                        key={axis.key}
                        type="button"
                        disabled={disabled}
                        title={axis.description}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            adultProfile: {
                              ...prev.adultProfile,
                              [axis.key]: !prev.adultProfile[axis.key],
                            },
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                          active
                            ? 'bg-rose-500/20 border-rose-400 text-rose-100 font-medium'
                            : 'bg-[var(--nl-surface)] border-white/10 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {axis.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
