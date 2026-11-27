import React, { useMemo, useState } from 'react';
import { BookOpen, Dices, Search, Sparkles, Swords, X } from 'lucide-react';
import {
  GENRE_CATEGORIES,
  GENRE_ENCYCLOPEDIA,
  POWER_CATEGORIES,
  POWER_ENCYCLOPEDIA,
  buildCrossPowerSummary,
  pickRandomGenreMashup,
  pickRandomPowerMashup,
} from '../utils/genrePowerEncyclopedia';
import type { GenreCategoryId, PowerCategoryId } from '../types';

interface GenrePowerEncyclopediaPickerProps {
  selectedGenres: string[];
  selectedPowers: string[];
  onToggleGenre: (genreId: string) => void;
  onTogglePower: (powerId: string) => void;
  onSetGenres?: (genres: string[]) => void;
  onSetPowers?: (powers: string[]) => void;
  disabled?: boolean;
  defaultCollapsedBrowsers?: boolean;
}

export const GenrePowerEncyclopediaPicker: React.FC<GenrePowerEncyclopediaPickerProps> = ({
  selectedGenres,
  selectedPowers,
  onToggleGenre,
  onTogglePower,
  onSetGenres,
  onSetPowers,
  disabled = false,
  defaultCollapsedBrowsers = false,
}) => {
  const [genreCategory, setGenreCategory] = useState<'all' | GenreCategoryId>('all');
  const [powerCategory, setPowerCategory] = useState<'all' | PowerCategoryId>('all');
  const [genreQuery, setGenreQuery] = useState('');
  const [powerQuery, setPowerQuery] = useState('');
  const [showGenreBrowser, setShowGenreBrowser] = useState(!defaultCollapsedBrowsers);
  const [showPowerBrowser, setShowPowerBrowser] = useState(!defaultCollapsedBrowsers);

  const filteredGenres = useMemo(() => {
    const q = genreQuery.trim().toLowerCase();
    return GENRE_ENCYCLOPEDIA.filter((g) => {
      if (genreCategory !== 'all' && g.category !== genreCategory) return false;
      if (!q) return true;
      return (
        g.label.toLowerCase().includes(q) ||
        g.thaiLabel.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [genreCategory, genreQuery]);

  const filteredPowers = useMemo(() => {
    const q = powerQuery.trim().toLowerCase();
    return POWER_ENCYCLOPEDIA.filter((p) => {
      if (powerCategory !== 'all' && p.category !== powerCategory) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.label.toLowerCase().includes(q) ||
        p.shortLabel.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [powerCategory, powerQuery]);

  const powerSummary = useMemo(
    () => buildCrossPowerSummary(selectedPowers),
    [selectedPowers],
  );

  const handleRandomGenres = () => {
    const picked = pickRandomGenreMashup(3);
    if (onSetGenres) {
      onSetGenres(picked);
    } else {
      picked.forEach((id) => {
        if (!selectedGenres.includes(id)) onToggleGenre(id);
      });
    }
  };

  const handleRandomPowers = () => {
    const picked = pickRandomPowerMashup(2);
    if (onSetPowers) {
      onSetPowers(picked);
    } else {
      picked.forEach((id) => {
        if (!selectedPowers.includes(id)) onTogglePower(id);
      });
    }
  };

  const statBonusEntries = (
    Object.entries(powerSummary.statBonuses) as Array<[string, number | undefined]>
  ).filter(([, v]) => typeof v === 'number' && v > 0);

  return (
    <div className="space-y-3">
      {/* Section A: Genre Encyclopedia */}
      <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-200">
            <BookOpen className="w-3.5 h-3.5 text-violet-300 shrink-0" />
            <span>
              1. คลังแนวเรื่อง ({GENRE_ENCYCLOPEDIA.length} แนว · เลือกแล้ว{' '}
              <span className="font-mono tabular-nums text-white">{selectedGenres.length}</span>)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={handleRandomGenres}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-[11px] text-violet-100 disabled:opacity-45 transition-colors"
            >
              <Dices className="w-3 h-3" />
              <span>สุ่มผสม 3 แนว</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGenreBrowser((v) => !v)}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300"
            >
              {showGenreBrowser ? 'ซ่อนคลัง' : 'เปิดเลือกแนว'}
            </button>
          </div>
        </div>

        {selectedGenres.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedGenres.map((tag) => (
              <button
                key={tag}
                type="button"
                disabled={disabled}
                onClick={() => onToggleGenre(tag)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/25 border border-violet-400/60 text-[11px] text-white hover:bg-rose-500/25 hover:border-rose-400/60 transition-colors"
                title="คลิกเพื่อเอาออก"
              >
                <span>{tag}</span>
                <X className="w-3 h-3 opacity-80" />
              </button>
            ))}
            {onSetGenres && selectedGenres.length > 1 && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSetGenres([])}
                className="text-[11px] text-slate-400 hover:text-rose-300 px-1.5"
              >
                ล้างทั้งหมด
              </button>
            )}
          </div>
        )}

        {showGenreBrowser && (
          <div className="space-y-2 pt-1.5 border-t border-white/8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  disabled={disabled}
                  value={genreQuery}
                  onChange={(e) => setGenreQuery(e.target.value)}
                  placeholder="ค้นหาแนวเรื่อง เช่น ย้อนเวลา, มูริม, ฮาเร็ม, นอกจักรวาล, ทาส..."
                  className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/12 pl-8 pr-3 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                พบ {filteredGenres.length}/{GENRE_ENCYCLOPEDIA.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setGenreCategory('all')}
                className={`px-2 py-1 rounded-md text-[10px] border transition-colors ${
                  genreCategory === 'all'
                    ? 'bg-violet-500/25 border-violet-400 text-white'
                    : 'bg-[var(--nl-surface)] border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                ทั้งหมด ({GENRE_ENCYCLOPEDIA.length})
              </button>
              {GENRE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setGenreCategory(cat.id)}
                  className={`px-2 py-1 rounded-md text-[10px] border transition-colors ${
                    genreCategory === cat.id
                      ? 'bg-violet-500/25 border-violet-400 text-white'
                      : 'bg-[var(--nl-surface)] border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="max-h-40 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {filteredGenres.map((entry) => {
                const active = selectedGenres.includes(entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onToggleGenre(entry.id)}
                    title={entry.summary}
                    className={`text-left rounded-lg border px-2.5 py-1.5 transition-colors ${
                      active
                        ? 'bg-violet-500/22 border-violet-400 text-white'
                        : 'bg-[var(--nl-surface)] border-white/8 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-medium truncate">
                      <span className="truncate">
                        {active ? '✓ ' : ''}
                        {entry.label}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{entry.thaiLabel}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Section B: Power System Encyclopedia */}
      <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
            <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>
              2. คลังระบบพลังข้ามศาสตร์ ({POWER_ENCYCLOPEDIA.length} ศาสตร์ · เลือกแล้ว{' '}
              <span className="font-mono tabular-nums text-white">{selectedPowers.length}</span>)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={handleRandomPowers}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-[11px] text-amber-100 disabled:opacity-45 transition-colors"
            >
              <Dices className="w-3 h-3" />
              <span>สุ่มผสม 2 ศาสตร์</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPowerBrowser((v) => !v)}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300"
            >
              {showPowerBrowser ? 'ซ่อนคลัง' : 'เปิดเลือกระบบพลัง'}
            </button>
          </div>
        </div>

        {selectedPowers.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedPowers.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  disabled={disabled}
                  onClick={() => onTogglePower(tag)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/60 text-[11px] text-amber-50 hover:bg-rose-500/25 hover:border-rose-400/60 transition-colors"
                  title="คลิกเพื่อเอาออก"
                >
                  <span>{tag}</span>
                  <X className="w-3 h-3 opacity-80" />
                </button>
              ))}
              {onSetPowers && selectedPowers.length > 1 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSetPowers([])}
                  className="text-[11px] text-slate-400 hover:text-rose-300 px-1.5"
                >
                  ล้างทั้งหมด
                </button>
              )}
            </div>

            {/* Live Cross-Power Synergy & RPG Reflection Preview */}
            <div className="rounded-lg bg-[var(--nl-surface)] border border-amber-400/30 px-3 py-2 space-y-1 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {powerSummary.isHybrid
                      ? `ผสานข้ามศาสตร์: ${powerSummary.synergyLabel}`
                      : `สายพลังหลัก: ${powerSummary.synergyLabel}`}
                  </span>
                </span>
                {statBonusEntries.length > 0 && (
                  <span className="font-mono tabular-nums text-[10px] text-emerald-300">
                    โบนัสเริ่มต้น: {statBonusEntries.map(([k, v]) => `${k.toUpperCase()} +${v}`).join(' · ')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                {powerSummary.synergyConcept} · บทบาทที่ปลดล็อกได้: {powerSummary.suggestedRoleTitle}
              </p>
            </div>
          </div>
        )}

        {showPowerBrowser && (
          <div className="space-y-2 pt-1.5 border-t border-white/8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  disabled={disabled}
                  value={powerQuery}
                  onChange={(e) => setPowerQuery(e.target.value)}
                  placeholder="ค้นหาระบบพลัง เช่น ลมปราณ, เนตร, อาณาเขต, นาโน, ระบบกาชา, โลหิต..."
                  className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/12 pl-8 pr-3 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                พบ {filteredPowers.length}/{POWER_ENCYCLOPEDIA.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setPowerCategory('all')}
                className={`px-2 py-1 rounded-md text-[10px] border transition-colors ${
                  powerCategory === 'all'
                    ? 'bg-amber-500/25 border-amber-400 text-amber-50'
                    : 'bg-[var(--nl-surface)] border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                ทั้งหมด ({POWER_ENCYCLOPEDIA.length})
              </button>
              {POWER_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPowerCategory(cat.id)}
                  className={`px-2 py-1 rounded-md text-[10px] border transition-colors ${
                    powerCategory === cat.id
                      ? 'bg-amber-500/25 border-amber-400 text-amber-50'
                      : 'bg-[var(--nl-surface)] border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="max-h-44 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {filteredPowers.map((entry) => {
                const active = selectedPowers.includes(entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onTogglePower(entry.id)}
                    title={entry.description}
                    className={`text-left rounded-lg border px-2.5 py-1.5 transition-colors ${
                      active
                        ? 'bg-amber-500/22 border-amber-400 text-amber-50'
                        : 'bg-[var(--nl-surface)] border-white/8 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-medium">
                      <span className="truncate">
                        {active ? '✓ ' : ''}
                        {entry.shortLabel}
                      </span>
                      <span className="font-mono text-[10px] text-amber-300/90 shrink-0">
                        {entry.primaryStat.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      สกิลเริ่ม: {entry.starterSkillName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
