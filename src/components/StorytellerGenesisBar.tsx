import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Crown, Flame, Globe2, Heart, Plus, Sparkles, User, Users, X } from 'lucide-react';
import {
  ADULT_AXIS_OPTIONS,
  WORLD_SCALE_OPTIONS,
} from '../utils/adultContent';
import {
  STORYTELLER_STARTER_TEMPLATES,
  buildCrossPowerSummary,
  synthesizeGenreCohesion,
} from '../utils/genrePowerEncyclopedia';
import { SOVEREIGN_STARTING_PRESETS } from '../utils/sovereign/sovereignEngine';
import { getStorytellerActiveCategories } from '../utils/storytellerVisibility';
import { getPortraitsForGender, isPortraitCompatibleWithGender } from '../utils/voiceTone';
import type {
  GenderOption,
  HaremTone,
  SovereignStartingPreset,
  StorytellerGenesisInput,
} from '../types';
import { CustomPowerSpecsEditor, syncPowerSpecsWithSelection } from './CustomPowerSpecsEditor';

type GenesisSectionKey = 'genres_powers' | 'world_scale' | 'character' | 'harem' | 'adult';

interface StorytellerGenesisBarProps {
  value: StorytellerGenesisInput;
  sfwFiltered: boolean;
  disabled?: boolean;
  onChange: React.Dispatch<React.SetStateAction<StorytellerGenesisInput>>;
  onApplyTemplatePrompt?: (prompt: string) => void;
}

export const StorytellerGenesisBar: React.FC<StorytellerGenesisBarProps> = ({
  value,
  sfwFiltered,
  disabled = false,
  onChange,
  onApplyTemplatePrompt,
}) => {
  const [expanded, setExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [openedSections, setOpenedSections] = useState<Record<GenesisSectionKey, boolean>>(() => {
    const active = getStorytellerActiveCategories(value);
    return {
      genres_powers: active.genres || active.powers,
      world_scale: value.outerWorldConcept.trim().length > 0 || Boolean(value.sovereignPreset && value.sovereignPreset !== 'wanderer'),
      character: active.character,
      harem: active.harem,
      adult: active.adult,
    };
  });

  const activeFlags = getStorytellerActiveCategories(value);
  const powerSpecs = value.powerSpecs || [];
  const totalPowersCount = Math.max(value.powerSystems.length, powerSpecs.length);
  const isGenresPowersOpen =
    openedSections.genres_powers || activeFlags.genres || activeFlags.powers;
  const isWorldScaleOpen =
    openedSections.world_scale ||
    value.outerWorldConcept.trim().length > 0 ||
    Boolean(value.sovereignPreset && value.sovereignPreset !== 'wanderer');
  const isCharacterOpen = openedSections.character || activeFlags.character;
  const isHaremOpen = openedSections.harem || activeFlags.harem;
  const isAdultOpen = !sfwFiltered && (openedSections.adult || activeFlags.adult);

  const toggleSection = (key: GenesisSectionKey) => {
    setOpenedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleArrayItem = (arr: string[], item: string): string[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const haremEnabled = Boolean(value.haremEnabled);
  const haremTone: HaremTone = value.haremTone || 'romantic';
  const activeSovereignPreset: SovereignStartingPreset = value.sovereignPreset || 'wanderer';

  const scaleLabel =
    WORLD_SCALE_OPTIONS.find((opt) => opt.id === value.worldScale)?.shortLabel || 'ระดับแคว้น/อาณาจักร';
  const sovereignLabel =
    SOVEREIGN_STARTING_PRESETS.find((opt) => opt.id === activeSovereignPreset)?.shortLabel || 'ผู้พเนจรอิสระ';

  const effectiveGenderForPortrait = value.protagonistGender || 'ชาย';
  const portraitOptions = getPortraitsForGender(effectiveGenderForPortrait).slice(0, 6);

  const handleSelectTemplate = (tplId: (typeof STORYTELLER_STARTER_TEMPLATES)[number]['id']) => {
    const tpl = STORYTELLER_STARTER_TEMPLATES.find((item) => item.id === tplId);
    if (!tpl) return;
    const clonedSpecs = tpl.powerSpecs.map((spec) => ({ ...spec }));
    const derivedPowers = Array.from(
      new Set(clonedSpecs.map((s) => s.encyclopediaId || s.name).filter(Boolean)),
    );
    onChange((prev) => {
      const nextGender = prev.protagonistGender || (tpl.haremEnabled ? 'ชาย' : undefined);
      const compatiblePortrait =
        prev.protagonistPortraitUrl &&
        isPortraitCompatibleWithGender(prev.protagonistPortraitUrl, nextGender || 'ชาย')
          ? prev.protagonistPortraitUrl
          : getPortraitsForGender(nextGender || 'ชาย')[0]?.url;
      return {
        ...prev,
        templateId: tpl.id,
        promptText: tpl.promptText,
        genres: [...tpl.genres],
        worldScale: tpl.worldScale,
        sovereignPreset: tpl.sovereignPreset,
        haremEnabled: tpl.haremEnabled,
        powerSpecs: clonedSpecs,
        powerSystems: derivedPowers,
        companionMode: tpl.companionMode,
        companionNote: tpl.companionNote,
        protagonistGender: nextGender,
        protagonistPortraitUrl: compatiblePortrait,
      };
    });
    if (tpl.promptText) {
      onApplyTemplatePrompt?.(tpl.promptText);
    }
    setOpenedSections((prev) => ({
      ...prev,
      genres_powers: true,
      world_scale: true,
    }));
  };

  return (
    <div className="rounded-2xl bg-[var(--nl-surface)] border border-violet-400/35 p-3.5 sm:p-4 space-y-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-violet-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-white">
              Storyteller Fantasy · Hybrid Genesis &amp; Multi-Power Sandbox
            </div>
            <div className="text-[11px] text-slate-400">
              เลือกเทมเพลตตั้งต้นที่ปรับได้อิสระ กำหนดหลายพลังพร้อมคำอธิบายแยก และเปิดธุรกิจ/วิวาห์การเมือง/สร้างอาณาจักรได้ทุกเมื่อ
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 whitespace-nowrap shrink-0"
        >
          <span>{expanded ? 'ย่อตัวเลือก' : 'กางตัวเลือก Storyteller'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-3 pt-2 border-t border-white/10">
          {/* Editable Starter Templates (Hybrid Genesis) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-violet-200">
                เทมเพลตตั้งต้นที่ปรับแต่งได้อิสระ (Isekai · Dark Fantasy · Fantasy · Harem · Medieval)
              </span>
              {value.templateId && (
                <span className="text-[11px] font-mono text-emerald-300">
                  เลือกใช้: {STORYTELLER_STARTER_TEMPLATES.find((t) => t.id === value.templateId)?.title}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {STORYTELLER_STARTER_TEMPLATES.map((tpl) => {
                const active = value.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={disabled}
                    data-testid={`storyteller-template-${tpl.id}`}
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`rounded-xl border p-2.5 text-left transition-colors flex flex-col justify-between gap-1.5 ${
                      active
                        ? 'bg-violet-500/20 border-violet-400 text-white'
                        : 'bg-[var(--nl-bg)] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-snug line-clamp-2">{tpl.title}</div>
                    <div className="text-[10px] text-slate-400 line-clamp-2">{tpl.subtitle}</div>
                  </button>
                );
              })}
            </div>

            {(value.templateId || value.promptText.trim().length > 0) && (
              <div className="space-y-1">
                <label className="block text-[11px] text-slate-300">
                  แนวทางเปิดฉาก / คำอธิบายโลกจากเทมเพลต (แก้ไขเพิ่มเติมได้อิสระก่อนส่ง)
                </label>
                <textarea
                  rows={2}
                  disabled={disabled}
                  value={value.promptText}
                  onChange={(e) => {
                    const nextText = e.target.value;
                    onChange((prev) => ({ ...prev, promptText: nextText }));
                    onApplyTemplatePrompt?.(nextText);
                  }}
                  placeholder="พิมพ์หรือแก้ไขฉากตั้งต้น จุดยืน บทบาทธุรกิจ หรือปมการเมืองที่ต้องการ..."
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Progressive Category Reveal Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => toggleSection('genres_powers')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                isGenresPowersOpen
                  ? 'bg-violet-500/20 border-violet-400/60 text-violet-100'
                  : 'bg-[var(--nl-bg)] border-white/12 text-slate-300 hover:text-white hover:border-white/25'
              }`}
            >
              {isGenresPowersOpen ? <Sparkles className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span className="font-mono tabular-nums">
                แนวเรื่อง &amp; พลัง
                {value.genres.length + totalPowersCount > 0
                  ? ` (${value.genres.length}/${totalPowersCount})`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => toggleSection('world_scale')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                isWorldScaleOpen
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-100'
                  : 'bg-[var(--nl-bg)] border-white/12 text-slate-300 hover:text-white hover:border-white/25'
              }`}
            >
              {isWorldScaleOpen ? <Globe2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>สเกล &amp; อาณาจักร · {scaleLabel} · {sovereignLabel}</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => toggleSection('character')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                isCharacterOpen
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                  : 'bg-[var(--nl-bg)] border-white/12 text-slate-300 hover:text-white hover:border-white/25'
              }`}
            >
              {isCharacterOpen ? <User className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>
                ตัวเอก &amp; Portrait
                {value.protagonistName?.trim() ? ` · ${value.protagonistName.trim()}` : ''}
              </span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => toggleSection('harem')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                isHaremOpen
                  ? 'bg-pink-500/20 border-pink-400/60 text-pink-100'
                  : 'bg-[var(--nl-bg)] border-white/12 text-slate-300 hover:text-white hover:border-white/25'
              }`}
            >
              {isHaremOpen ? <Heart className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>ฮาเร็ม{haremEnabled ? ' · เปิด' : ''}</span>
            </button>

            {!sfwFiltered && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => toggleSection('adult')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                  isAdultOpen
                    ? 'bg-rose-500/25 border-rose-400/70 text-rose-100'
                    : 'bg-[var(--nl-bg)] border-white/12 text-slate-300 hover:text-white hover:border-white/25'
                }`}
              >
                {isAdultOpen ? <Flame className="w-3.5 h-3.5 text-rose-400" /> : <Plus className="w-3.5 h-3.5 text-rose-300" />}
                <span>Adult Mode 18+{value.adultProfile.enabled ? ' · Crimson' : ''}</span>
              </button>
            )}
          </div>

          {/* 1-2. Multi-Genre Cohesion & Custom Multi-Power Specs */}
          {isGenresPowersOpen && (
            <div className="space-y-2 rounded-xl bg-[var(--nl-bg)]/50 border border-violet-400/20 p-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-semibold text-violet-200">
                  1-2. ผสมแนวเรื่อง &amp; กำหนดหลายพลังพร้อมคำอธิบายแยกแต่ละพลัง
                </span>
                {value.genres.length === 0 && totalPowersCount === 0 && (
                  <button
                    type="button"
                    onClick={() => toggleSection('genres_powers')}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                    <span>ซ่อนหมวด</span>
                  </button>
                )}
              </div>
              <CustomPowerSpecsEditor
                selectedGenres={value.genres}
                selectedPowers={value.powerSystems}
                powerSpecs={powerSpecs}
                worldScale={value.worldScale}
                disabled={disabled}
                defaultCollapsedEncyclopedia
                onToggleGenre={(genreId) =>
                  onChange((prev) => ({
                    ...prev,
                    genres: toggleArrayItem(prev.genres, genreId),
                  }))
                }
                onTogglePower={(powerId) =>
                  onChange((prev) => {
                    const nextPowers = toggleArrayItem(prev.powerSystems, powerId);
                    return {
                      ...prev,
                      powerSystems: nextPowers,
                      powerSpecs: syncPowerSpecsWithSelection(prev.powerSpecs || [], nextPowers),
                    };
                  })
                }
                onSetGenres={(genres) =>
                  onChange((prev) => ({
                    ...prev,
                    genres,
                  }))
                }
                onSetPowers={(nextPowers) =>
                  onChange((prev) => ({
                    ...prev,
                    powerSystems: nextPowers,
                    powerSpecs: syncPowerSpecsWithSelection(prev.powerSpecs || [], nextPowers),
                  }))
                }
                onChangePowerSpecs={(nextSpecs) =>
                  onChange((prev) => ({
                    ...prev,
                    powerSpecs: nextSpecs,
                    powerSystems: Array.from(
                      new Set(
                        nextSpecs
                          .map((s) => s.encyclopediaId || s.name)
                          .filter(Boolean),
                      ),
                    ),
                  }))
                }
              />
              {value.genres.length > 0 && powerSpecs.length > 0 && (
                <div className="px-1 text-[11px] text-slate-400">
                  สรุปพลังประสาน: {buildCrossPowerSummary(value.powerSystems).synergyLabel} ·{' '}
                  {synthesizeGenreCohesion(value.genres, powerSpecs, value.worldScale).recommendedToneBalance}
                </div>
              )}
            </div>
          )}

          {/* 3. World Scale, Outer World & Sovereign Starting Posture */}
          {isWorldScaleOpen && (
            <div className="rounded-xl bg-[var(--nl-bg)]/70 border border-sky-400/25 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>3. สเกลจักรวาล มิติภายนอก &amp; สถานะตั้งต้นอาณาจักร/ธุรกิจ</span>
                </span>
                {!value.outerWorldConcept.trim() && activeSovereignPreset === 'wanderer' && (
                  <button
                    type="button"
                    onClick={() => toggleSection('world_scale')}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                    <span>ซ่อนหมวด</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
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
                        className={`px-2.5 py-1 rounded-lg text-[11px] border whitespace-nowrap transition-colors ${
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

                <input
                  type="text"
                  disabled={disabled}
                  value={value.outerWorldConcept}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, outerWorldConcept: e.target.value }))
                  }
                  placeholder="สิ่งที่อยู่นอกโลก / นอกจักรวาล เช่น เทพภายนอก, ประตูต่างมิติ..."
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/8">
                <div className="text-[11px] font-medium text-amber-200 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span>สถานะอำนาจ &amp; ฐานเศรษฐกิจตั้งต้น (Sovereign Starting Posture)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                  {SOVEREIGN_STARTING_PRESETS.map((preset) => {
                    const active = activeSovereignPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          onChange((prev) => ({ ...prev, sovereignPreset: preset.id }))
                        }
                        title={preset.description}
                        className={`p-2 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-[var(--nl-surface)] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11px] font-semibold">{preset.shortLabel}</div>
                        <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                          {preset.sovereignRank}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 4. Protagonist Identity, Gender-Locked Portrait & Companion */}
          {isCharacterOpen && (
            <div className="rounded-xl bg-[var(--nl-bg)]/70 border border-emerald-400/25 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-emerald-200 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  <span>4. ตัวเอก เพศตรง Portrait &amp; รูปแบบคู่หูเริ่มต้น</span>
                </span>
                {!activeFlags.character && (
                  <button
                    type="button"
                    onClick={() => toggleSection('character')}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                    <span>ซ่อนหมวด</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                  onChange={(e) => {
                    const nextGender = (e.target.value || undefined) as GenderOption | undefined;
                    onChange((prev) => {
                      const checkGender = nextGender || 'ชาย';
                      const keepUrl =
                        prev.protagonistPortraitUrl &&
                        isPortraitCompatibleWithGender(prev.protagonistPortraitUrl, checkGender)
                          ? prev.protagonistPortraitUrl
                          : getPortraitsForGender(checkGender)[0]?.url;
                      return {
                        ...prev,
                        protagonistGender: nextGender,
                        protagonistPortraitUrl: keepUrl,
                      };
                    });
                  }}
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
                      className={`flex-1 py-1 rounded-lg text-[11px] whitespace-nowrap transition-colors ${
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

              {/* Gender-Locked Portrait Strip */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] text-slate-300">
                  เลือก Portrait ตัวเอก (ล็อกตรงกับเพศ: {effectiveGenderForPortrait})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {portraitOptions.map((item) => {
                    const selected = value.protagonistPortraitUrl === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabled}
                        title={item.label}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            protagonistPortraitUrl: item.url,
                            protagonistGender: prev.protagonistGender || item.gender,
                          }))
                        }
                        className={`relative w-11 h-11 rounded-xl overflow-hidden border transition-all shrink-0 ${
                          selected
                            ? 'border-emerald-400 ring-2 ring-emerald-400/40'
                            : 'border-white/15 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={item.url}
                          alt={item.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 4. Organic Multi-Heroine Harem Controls */}
          {isHaremOpen && (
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
                  <span>เปิดระบบฮาเร็ม (ค่อยๆ สะสมคู่บทบาทหญิงระหว่างเรื่อง)</span>
                </label>

                <div className="flex items-center gap-2">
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
                      <option value="romantic">โทน: โรแมนติกอนิเมะ</option>
                      <option value="dramatic">โทน: ดราม่าชิงความโปรดปราน</option>
                      {!sfwFiltered && (
                        <option value="adult">โทน: ผู้ใหญ่ 18+ ลึกซึ้งเร่าร้อน</option>
                      )}
                    </select>
                  )}
                  {!haremEnabled && (
                    <button
                      type="button"
                      onClick={() => toggleSection('harem')}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                      <span>ซ่อนหมวด</span>
                    </button>
                  )}
                </div>
              </div>

              {haremEnabled && (
                <p className="text-[11px] text-slate-400">
                  เริ่มเรื่องอย่างเป็นธรรมชาติแล้วค่อยๆ ดึงดูดนางเอกต่างบุคลิกเข้าสู่เครือข่ายฮาเร็มในแท็บความสัมพันธ์
                </p>
              )}
            </div>
          )}

          {/* 5. Adult Mode 18+ Multi-Axis Controls (auto-activates Crimson Adult Mode when checked) */}
          {isAdultOpen && (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-rose-500/35 p-3 space-y-2">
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
                  <span>เปิด Adult Mode 18+ (เปิดใช้งานทันทีทั้งธีม Crimson และระบบเนื้อเรื่อง)</span>
                </label>

                <div className="flex items-center gap-2">
                  {value.adultProfile.enabled ? (
                    <>
                      <span className="text-[11px] font-mono text-rose-300">
                        Activate อัตโนมัติแล้ว
                      </span>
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
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleSection('adult')}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                      <span>ซ่อนหมวด</span>
                    </button>
                  )}
                </div>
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
