import React from 'react';
import { AlertTriangle, Compass, X } from 'lucide-react';
import type { TravelEncounterEvent } from '../types';

interface TravelEncounterModalProps {
  encounter: TravelEncounterEvent | null;
  playerGold: number;
  onResolveChoice: (choiceId: string) => void;
  onCancel: () => void;
}

export const TravelEncounterModal: React.FC<TravelEncounterModalProps> = ({
  encounter,
  playerGold,
  onResolveChoice,
  onCancel,
}) => {
  if (!encounter) return null;

  return (
    <div
      data-testid="travel-encounter-modal"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[var(--nl-surface)] border border-amber-400/40 p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>เหตุการณ์ระหว่างเดินทาง · Hazard {encounter.dangerLevel}/10</span>
            </div>
            <h3 className="text-base font-bold text-white">{encounter.title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="ยกเลิกการเดินทาง"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{encounter.description}</p>

        <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-white/10">
          <span className="flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
            <span>จุดหมาย: {encounter.targetNodeName}</span>
          </span>
          <span className="font-mono tabular-nums text-amber-300">เงินที่มี: {playerGold} G</span>
        </div>

        <div className="space-y-2">
          {encounter.choices.map((ch) => {
            const cantAfford = typeof ch.goldCost === 'number' && playerGold < ch.goldCost;
            return (
              <button
                key={ch.id}
                type="button"
                disabled={cantAfford}
                onClick={() => onResolveChoice(ch.id)}
                className="w-full text-left rounded-xl border border-white/12 bg-[var(--nl-bg)] hover:border-[var(--nl-accent)]/60 hover:bg-white/5 p-3 space-y-0.5 transition-colors disabled:opacity-45"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                  <span>{ch.label}</span>
                  {ch.statCheck && (
                    <span className="font-mono text-[11px] text-[var(--nl-secondary)] shrink-0">
                      {ch.statCheck.toUpperCase()} Check
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">{ch.riskNote}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
