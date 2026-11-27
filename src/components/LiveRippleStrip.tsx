import React from 'react';
import { ArrowRight, Zap } from 'lucide-react';
import type { EventBusLogEntry, StoryTab } from '../types';

interface LiveRippleStripProps {
  logs: EventBusLogEntry[];
  onJumpToTab: (tab: StoryTab) => void;
}

const SYSTEM_TO_TAB: Record<string, StoryTab> = {
  relationships: 'relationships',
  family: 'relationships',
  economy: 'economy_politics',
  politics: 'economy_politics',
  map: 'map',
  combat: 'character',
  crafting: 'character',
  base: 'economy_politics',
  investigation: 'world_events',
  drama: 'relationships',
  achievements: 'achievements',
  world_events: 'world_events',
};

const SYSTEM_LABEL_THAI: Record<string, string> = {
  relationships: 'ความสัมพันธ์',
  family: 'ครอบครัว',
  economy: 'เศรษฐกิจ',
  politics: 'การเมือง',
  map: 'แผนที่',
  combat: 'ยุทธวิธี',
  crafting: 'คราฟต์',
  base: 'ฐานที่มั่น',
  investigation: 'สืบสวน',
  drama: 'เหตุการณ์ตัวละคร',
  achievements: 'ความสำเร็จ',
  world_events: 'เหตุการณ์โลก',
};

export const LiveRippleStrip: React.FC<LiveRippleStripProps> = ({ logs, onJumpToTab }) => {
  if (!logs || logs.length === 0) return null;
  const latest = logs[0];
  const primaryCascade = latest.cascades?.[0] || latest.sourceSystem;
  const targetTab = SYSTEM_TO_TAB[primaryCascade] || SYSTEM_TO_TAB[latest.sourceSystem] || 'world_events';
  const sourceLabel = SYSTEM_LABEL_THAI[latest.sourceSystem] || latest.sourceSystem;
  const cascadeLabel = (latest.cascades || [])
    .slice(0, 3)
    .map((c) => SYSTEM_LABEL_THAI[c] || c)
    .join(', ');

  return (
    <div
      data-testid="live-ripple-strip"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#101420]/90 px-3 py-2 text-xs"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Zap className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
        <span className="font-medium text-cyan-200 whitespace-nowrap shrink-0">
          {sourceLabel}
        </span>
        <span aria-hidden="true" className="text-slate-500">·</span>
        <span className="truncate text-slate-200">{latest.summary}</span>
        {cascadeLabel && (
          <>
            <span aria-hidden="true" className="hidden sm:inline text-slate-500">·</span>
            <span className="hidden sm:inline font-mono text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              กระทบ {cascadeLabel}
            </span>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => onJumpToTab(targetTab)}
        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
      >
        <span>ดูผลกระทบ</span>
        <ArrowRight className="h-3 w-3" />
      </button>
    </div>
  );
};
