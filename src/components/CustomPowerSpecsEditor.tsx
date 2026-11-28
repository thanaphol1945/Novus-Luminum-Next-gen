import React, { useMemo, useState } from 'react';
import { BookOpen, Layers, Plus, Sparkles, Swords, Trash2 } from 'lucide-react';
import type { CustomPowerSpec, PowerCategoryId, WorldScale } from '../types';
import {
  CORE_STORYTELLER_GENRES,
  POWER_CATEGORIES,
  POWER_ENCYCLOPEDIA,
  synthesizeGenreCohesion,
} from '../utils/genrePowerEncyclopedia';
import { GenrePowerEncyclopediaPicker } from './GenrePowerEncyclopediaPicker';

interface CustomPowerSpecsEditorProps {
  selectedGenres: string[];
  selectedPowers: string[];
  powerSpecs: CustomPowerSpec[];
  worldScale?: WorldScale;
  disabled?: boolean;
  defaultCollapsedEncyclopedia?: boolean;
  onToggleGenre: (genreId: string) => void;
  onTogglePower: (powerId: string) => void;
  onSetGenres: (genres: string[]) => void;
  onSetPowers: (powers: string[]) => void;
  onChangePowerSpecs: (specs: CustomPowerSpec[]) => void;
}

export function syncPowerSpecsWithSelection(
  currentSpecs: CustomPowerSpec[],
  nextPowerIds: string[],
): CustomPowerSpec[] {
  const customOnly = currentSpecs.filter((s) => !s.encyclopediaId);
  const syncedFromTags: CustomPowerSpec[] = nextPowerIds.map((powerId, idx) => {
    const existing = currentSpecs.find((s) => s.encyclopediaId === powerId);
    if (existing) return existing;
    const entry = POWER_ENCYCLOPEDIA.find((p) => p.id === powerId);
    return {
      id: `spec-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      encyclopediaId: powerId,
      name: entry?.starterSkillName || entry?.shortLabel || powerId,
      category: entry?.category || 'arcana',
      description: entry?.description || entry?.starterSkillDesc || '',
      originOrActivation: entry ? `ปลุกพลังจากศาสตร์ ${entry.shortLabel}` : '',
      limitationOrCost: '',
    };
  });
  return [...syncedFromTags, ...customOnly];
}

export const CustomPowerSpecsEditor: React.FC<CustomPowerSpecsEditorProps> = ({
  selectedGenres,
  selectedPowers,
  powerSpecs,
  worldScale = 'kingdom',
  disabled = false,
  defaultCollapsedEncyclopedia = false,
  onToggleGenre,
  onTogglePower,
  onSetGenres,
  onSetPowers,
  onChangePowerSpecs,
}) => {
  const [showEncyclopedia, setShowEncyclopedia] = useState(!defaultCollapsedEncyclopedia);

  const cohesion = useMemo(
    () =>
      synthesizeGenreCohesion(
        selectedGenres,
        powerSpecs.length > 0 ? powerSpecs : selectedPowers,
        worldScale,
      ),
    [selectedGenres, powerSpecs, selectedPowers, worldScale],
  );

  const handleAddCustomPower = () => {
    const nextIndex = powerSpecs.length + 1;
    const nextSpec: CustomPowerSpec = {
      id: `custom-power-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: `พลังเฉพาะตัว #${nextIndex}`,
      category: 'arcana',
      description: '',
      originOrActivation: '',
      limitationOrCost: '',
    };
    onChangePowerSpecs([...powerSpecs, nextSpec]);
  };

  const handleUpdateSpec = (id: string, patch: Partial<CustomPowerSpec>) => {
    onChangePowerSpecs(
      powerSpecs.map((spec) => (spec.id === id ? { ...spec, ...patch } : spec)),
    );
  };

  const handleRemoveSpec = (spec: CustomPowerSpec) => {
    onChangePowerSpecs(powerSpecs.filter((item) => item.id !== spec.id));
    if (spec.encyclopediaId && selectedPowers.includes(spec.encyclopediaId)) {
      onTogglePower(spec.encyclopediaId);
    }
  };

  return (
    <div className="space-y-3" data-testid="custom-power-specs-editor">
      {/* Core 5 Flagship Genres + Encyclopedia Toggle */}
      <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-violet-200 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-violet-300 shrink-0" />
            <span>
              แกนแนวเรื่องหลัก (5 แนวไฮไลท์) · เลือกแล้ว{' '}
              <span className="font-mono tabular-nums text-white">{selectedGenres.length}</span> แนว
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowEncyclopedia((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 whitespace-nowrap shrink-0 transition-colors"
          >
            <BookOpen className="w-3 h-3 text-violet-300" />
            <span>{showEncyclopedia ? 'ย่อสารานุกรมแนว & พลัง' : 'เปิดสารานุกรมแนว & พลังทั้งหมด'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CORE_STORYTELLER_GENRES.map((genreId) => {
            const active = selectedGenres.includes(genreId);
            return (
              <button
                key={genreId}
                type="button"
                disabled={disabled}
                onClick={() => onToggleGenre(genreId)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-violet-500/25 border-violet-400 text-white'
                    : 'bg-[var(--nl-surface)] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {active ? '✓ ' : ''}
                {genreId}
              </button>
            );
          })}
        </div>

        {/* Multi-Genre Cohesion Live Synthesis */}
        {selectedGenres.length > 0 && (
          <div className="pt-2 border-t border-white/8 space-y-1 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-sky-200">
              <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>ความลงตัวของโลก (Multi-Genre Cohesion)</span>
            </div>
            <p className="text-slate-200 leading-relaxed">{cohesion.harmonizedSummary}</p>
            <p className="text-slate-400 leading-relaxed">
              โครงสร้างอำนาจ: {cohesion.socialHierarchyRule} · พลัง: {cohesion.powerInteractionRule}
            </p>
          </div>
        )}
      </div>

      {/* Full Genre & Power Encyclopedia */}
      {showEncyclopedia && (
        <GenrePowerEncyclopediaPicker
          selectedGenres={selectedGenres}
          selectedPowers={selectedPowers}
          disabled={disabled}
          defaultCollapsedBrowsers={defaultCollapsedEncyclopedia}
          onToggleGenre={onToggleGenre}
          onTogglePower={onTogglePower}
          onSetGenres={onSetGenres}
          onSetPowers={onSetPowers}
        />
      )}

      {/* Multi-Power Custom Builder (1+ powers with separate explanation per power) */}
      <div className="rounded-xl bg-[var(--nl-bg)] border border-amber-400/25 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                พลังประจำตัวผู้เล่น &amp; คำอธิบายแยกแต่ละพลัง (เลือกได้ 1 อย่างขึ้นไป ·{' '}
                <span className="font-mono tabular-nums text-white">{powerSpecs.length}</span> พลัง)
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              กดเลือกศาสตร์จากคลังด้านบนหรือกดเพิ่มพลังเอง แล้วอธิบายความสามารถ ที่มา และข้อจำกัดของแต่ละพลังได้อิสระ
            </p>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={handleAddCustomPower}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-[11px] font-medium text-amber-100 whitespace-nowrap shrink-0 transition-colors disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ เพิ่มพลังกำหนดเอง</span>
          </button>
        </div>

        {powerSpecs.length === 0 ? (
          <div className="rounded-lg bg-[var(--nl-surface)] border border-white/8 px-3 py-3 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              ยังไม่ได้ระบุรายละเอียดพลังเฉพาะตัว — สามารถกด &quot;+ เพิ่มพลังกำหนดเอง&quot; หรือคลิกเลือกพลังจากสารานุกรมด้านบนได้มากกว่า 1 อย่าง
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {powerSpecs.map((spec, idx) => (
              <div
                key={spec.id}
                data-testid={`power-spec-card-${idx}`}
                className="rounded-lg bg-[var(--nl-surface)] border border-white/10 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                    <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
                      #{idx + 1}
                    </span>
                    <input
                      type="text"
                      disabled={disabled}
                      value={spec.name}
                      onChange={(e) => handleUpdateSpec(spec.id, { name: e.target.value })}
                      placeholder="ชื่อพลัง เช่น เนตรยุทธศาสตร์, บัญชาเงา..."
                      aria-label={`ชื่อพลังที่ ${idx + 1}`}
                      className="flex-1 min-w-[160px] rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs font-medium text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <select
                      disabled={disabled}
                      value={spec.category || 'arcana'}
                      onChange={(e) =>
                        handleUpdateSpec(spec.id, { category: e.target.value as PowerCategoryId })
                      }
                      aria-label={`หมวดศาสตร์พลังที่ ${idx + 1}`}
                      className="rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2 py-1.5 text-[11px] text-slate-200"
                    >
                      {POWER_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveSpec(spec)}
                    aria-label={`ลบพลัง ${spec.name || idx + 1}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    คำอธิบายพลังและวิธีทำงาน *
                  </label>
                  <textarea
                    rows={2}
                    disabled={disabled}
                    value={spec.description}
                    onChange={(e) => handleUpdateSpec(spec.id, { description: e.target.value })}
                    placeholder="อธิบายว่าพลังนี้ทำอะไรได้บ้าง ใช้ยังไงในเนื้อเรื่อง/การเมือง/การต่อสู้..."
                    aria-label={`คำอธิบายพลังที่ ${idx + 1}`}
                    className="w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      ที่มา / เงื่อนไขการปลุกพลัง
                    </label>
                    <input
                      type="text"
                      disabled={disabled}
                      value={spec.originOrActivation || ''}
                      onChange={(e) =>
                        handleUpdateSpec(spec.id, { originOrActivation: e.target.value })
                      }
                      placeholder="เช่น พันธสัญญาเลือด, ระบบต่างโลก..."
                      className="w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      ขีดจำกัด / ราคาที่ต้องจ่าย
                    </label>
                    <input
                      type="text"
                      disabled={disabled}
                      value={spec.limitationOrCost || ''}
                      onChange={(e) =>
                        handleUpdateSpec(spec.id, { limitationOrCost: e.target.value })
                      }
                      placeholder="เช่น กินมานาสูง, ใช้ได้เฉพาะกลางคืน..."
                      className="w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
