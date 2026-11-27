import React, { useState } from 'react';
import {
  CalendarClock,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSnow,
  FastForward,
  Flag,
  GitBranch,
  Moon,
  ScrollText,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import type {
  ConsequenceFlag,
  EventBusLogEntry,
  InvestigationCase,
  InvestigationClue,
  StoryBranchRecord,
  WorldClockState,
  WorldEventCategory,
  WorldEventLedgerEntry,
} from '../types';
import { InvestigationBoardPanel } from './InvestigationBoardPanel';
import {
  formatWorldClockThai,
  getMinutesForRestUntilMorning,
  getMinutesToNextPhase,
  getSeasonLabelThai,
  getWeatherLabelThai,
} from '../utils/worldClock/worldClock';
import {
  ALL_WORLD_EVENT_CATEGORIES,
  WORLD_EVENT_CATEGORY_LABELS,
} from '../utils/worldEvents/worldEventsEngine';

interface WorldClockBarProps {
  clock: WorldClockState;
  onAdvanceTime: (minutes: number, label: string, reason: 'manual_advance' | 'rest') => void;
  onOpenEventsTab: () => void;
  eventCount: number;
  disabled?: boolean;
}

export const WorldClockBar: React.FC<WorldClockBarProps> = ({
  clock,
  onAdvanceTime,
  onOpenEventsTab,
  eventCount,
  disabled = false,
}) => {
  const PhaseIcon =
    clock.timeOfDay === 'dawn'
      ? Sunrise
      : clock.timeOfDay === 'morning' || clock.timeOfDay === 'afternoon'
        ? Sun
        : clock.timeOfDay === 'evening'
          ? Sunset
          : Moon;

  const WeatherIcon =
    clock.weather === 'rain'
      ? CloudRain
      : clock.weather === 'storm'
        ? CloudLightning
        : clock.weather === 'snow'
          ? CloudSnow
          : clock.weather === 'fog'
            ? Wind
            : clock.weather === 'cloudy'
              ? Cloud
              : Sparkles;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#101420]/90 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 font-medium text-amber-200">
          <PhaseIcon className="h-3.5 w-3.5 text-amber-300" />
          <span data-testid="world-clock-display">{formatWorldClockThai(clock)}</span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg border border-sky-400/20 bg-sky-500/10 px-2 py-1 text-[11px] text-sky-200">
          <WeatherIcon className="h-3 w-3 text-sky-300" />
          ฤดู{getSeasonLabelThai(clock.season)} · {getWeatherLabelThai(clock.weather)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAdvanceTime(15, '+15 นาที', 'manual_advance')}
          className="min-h-[34px] rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40"
        >
          +15 น.
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAdvanceTime(60, '+1 ชม.', 'manual_advance')}
          className="min-h-[34px] rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40"
        >
          +1 ชม.
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAdvanceTime(180, '+3 ชม.', 'manual_advance')}
          className="min-h-[34px] rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40"
        >
          +3 ชม.
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onAdvanceTime(getMinutesToNextPhase(clock), 'รอช่วงเวลาถัดไป', 'manual_advance')
          }
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-40"
        >
          <FastForward className="h-3 w-3" />
          ช่วงถัดไป
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onAdvanceTime(getMinutesForRestUntilMorning(clock), 'พักผ่อนถึงรุ่งเช้า', 'rest')
          }
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
        >
          <CalendarClock className="h-3 w-3" />
          พักผ่อน/นอน
        </button>
        <button
          type="button"
          onClick={onOpenEventsTab}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10"
        >
          <ScrollText className="h-3 w-3 text-[#7c5cff]" />
          เหตุการณ์ ({eventCount})
        </button>
      </div>
    </div>
  );
};

interface WorldEventsLedgerViewProps {
  ledger: WorldEventLedgerEntry[];
  consequenceFlags: ConsequenceFlag[];
  storyBranches: StoryBranchRecord[];
  eventBusLogs?: EventBusLogEntry[];
  investigationCases?: InvestigationCase[];
  investigationClues?: InvestigationClue[];
  onDeduceCase?: (caseId: string) => void;
  onTriggerWorldTick: (minutes: number) => void;
}

export const WorldEventsLedgerView: React.FC<WorldEventsLedgerViewProps> = ({
  ledger,
  consequenceFlags,
  storyBranches,
  eventBusLogs = [],
  investigationCases = [],
  investigationClues = [],
  onDeduceCase,
  onTriggerWorldTick,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | WorldEventCategory>('all');

  const filtered =
    selectedCategory === 'all'
      ? ledger
      : ledger.filter((e) => e.category === selectedCategory);

  return (
    <div className="space-y-4">
      {(investigationCases.length > 0 || investigationClues.length > 0) && onDeduceCase && (
        <InvestigationBoardPanel
          cases={investigationCases}
          clues={investigationClues}
          onDeduceCase={onDeduceCase}
        />
      )}

      <div className="rounded-2xl border border-white/10 bg-[#111521] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <ScrollText className="h-4 w-4 text-[#7c5cff]" />
              บันทึกเหตุการณ์โลก (World Event Ledger)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              เหตุการณ์ที่เกิดขึ้นจริง ข่าวลือ และผลพวงต่อเนื่องจาก WorldTick และการตัดสินใจของคุณ
            </p>
          </div>
          <button
            type="button"
            onClick={() => onTriggerWorldTick(120)}
            className="min-h-[38px] rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
          >
            + ขับเคลื่อนโลก 2 ชม.
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
              selectedCategory === 'all'
                ? 'bg-[#7c5cff] text-white'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            ทั้งหมด ({ledger.length})
          </button>
          {ALL_WORLD_EVENT_CATEGORIES.map((cat) => {
            const count = ledger.filter((e) => e.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  selectedCategory === cat
                    ? 'bg-[#7c5cff] text-white'
                    : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {WORLD_EVENT_CATEGORY_LABELS[cat]} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-6 text-center text-xs text-slate-400">
              ยังไม่มีเหตุการณ์ในหมวดหมู่นี้
            </div>
          ) : (
            filtered.map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl border border-white/10 bg-black/25 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        evt.severity === 'critical'
                          ? 'bg-rose-500/20 text-rose-300'
                          : evt.severity === 'major'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {WORLD_EVENT_CATEGORY_LABELS[evt.category]}
                    </span>
                    <span className="text-xs font-semibold text-white">{evt.title}</span>
                    {evt.isRumor && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                        ข่าวลือ
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Turn {evt.turn} · {evt.worldTime}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{evt.summary}</p>
                {evt.consequences.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {evt.consequences.map((c, idx) => (
                      <span
                        key={idx}
                        className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        → {c}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#111521] p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-white">
            <Flag className="h-3.5 w-3.5 text-amber-400" />
            ตัวแปรผลพวง (Consequence Flags · {consequenceFlags.length})
          </h4>
          <div className="mt-2.5 space-y-1.5">
            {consequenceFlags.length === 0 ? (
              <p className="text-xs text-slate-500">ยังไม่มีตัวแปรผลพวงถาวรในรอบนี้</p>
            ) : (
              consequenceFlags.map((flag) => (
                <div
                  key={flag.key}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-black/25 px-2.5 py-1.5 text-xs"
                >
                  <span className="text-slate-200">{flag.label}</span>
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-mono text-amber-200">
                    {String(flag.value)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111521] p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-white">
            <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
            จุดแยกเรื่องราว (Story Branches · {storyBranches.length})
          </h4>
          <div className="mt-2.5 space-y-1.5">
            {storyBranches.length === 0 ? (
              <p className="text-xs text-slate-500">การตัดสินใจสำคัญจะถูกบันทึกเป็นเส้นทางที่นี่</p>
            ) : (
              storyBranches.slice(-6).reverse().map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg border border-white/10 bg-black/25 px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Turn {b.turn}</span>
                    <span>{b.category}</span>
                  </div>
                  <p className="mt-0.5 font-medium text-white">{b.choiceSummary}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {eventBusLogs.length > 0 && (
        <div className="rounded-2xl border border-cyan-500/25 bg-[#111521] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              บันทึก Event Bus เชื่อมโยงทุกระบบ ({eventBusLogs.length})
            </h4>
            <span className="text-[11px] text-slate-400">
              ความสัมพันธ์ · ครอบครัว · เศรษฐกิจ · การเมือง · แผนที่ · เควส
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {eventBusLogs.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-cyan-300">
                    {entry.sourceSystem}
                    {entry.cascades.length > 0 ? ` → ${entry.cascades.join(', ')}` : ''}
                  </span>
                  <span className="font-mono text-slate-500">Turn {entry.turn}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{entry.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
