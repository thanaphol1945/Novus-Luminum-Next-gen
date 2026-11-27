import React from 'react';
import { CheckCircle2, FileSearch, Search } from 'lucide-react';
import type { InvestigationCase, InvestigationClue } from '../types';

interface InvestigationBoardPanelProps {
  cases: InvestigationCase[];
  clues: InvestigationClue[];
  onDeduceCase: (caseId: string) => void;
}

const RELIABILITY_LABEL: Record<InvestigationClue['reliability'], string> = {
  rumor: 'ข่าวลือ (Rumor)',
  corroborated: 'พยานสอดคล้อง',
  verified: 'ยืนยันความจริงแล้ว',
};

const SOURCE_LABEL: Record<InvestigationClue['sourceSystem'], string> = {
  story: 'เนื้อเรื่องหลัก',
  private_chat: 'แชทส่วนตัว',
  map_scout: 'สำรวจแผนที่',
  intel_bureau: 'สำนักข่าวกรอง',
  combat: 'ยุทธวิธี & ศึกปะทะ',
  politics: 'การเมือง & ฝ่ายอำนาจ',
};

export const InvestigationBoardPanel: React.FC<InvestigationBoardPanelProps> = ({
  cases,
  clues,
  onDeduceCase,
}) => {
  const openCount = cases.filter((c) => c.status === 'open').length;
  const solvedCount = cases.filter((c) => c.status === 'solved').length;

  return (
    <section
      data-testid="investigation-board"
      className="rounded-2xl border border-white/10 bg-[#111521] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <FileSearch className="h-4 w-4 text-amber-300" />
            <span>กระดานสืบสวน ข่าวลือ และความลับโลก (Investigation Board)</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            รวบรวมเบาะแสจากเนื้อเรื่อง แชทส่วนตัว แผนที่ และสำนักข่าวกรองเพื่อเปิดโปงความจริงเบื้องหลัง
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
          <span>คดีเปิดอยู่ {openCount}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-emerald-300">คลี่คลายแล้ว {solvedCount}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300">เบาะแสทั้งหมด {clues.length}</span>
        </div>
      </div>

      {/* Cases Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {cases.map((kase) => {
          const linkedClues = clues.filter((c) => c.caseId === kase.id);
          const readyToDeduce = kase.status === 'open' && linkedClues.length >= kase.requiredClues;
          const pct = Math.min(100, Math.round((linkedClues.length / Math.max(1, kase.requiredClues)) * 100));

          return (
            <div
              key={kase.id}
              className="rounded-xl border border-white/10 bg-black/30 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-semibold text-white">{kase.title}</div>
                  <span
                    className={`font-mono tabular-nums text-[11px] whitespace-nowrap shrink-0 ${
                      kase.status === 'solved' ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {kase.status === 'solved'
                      ? 'คลี่คลายแล้ว'
                      : `${linkedClues.length}/${kase.requiredClues} เบาะแส`}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{kase.mysterySummary}</p>

                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      kase.status === 'solved' ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {kase.suspects.length > 0 && (
                  <div className="text-[11px] text-slate-400">
                    ผู้เกี่ยวข้อง: <span className="text-slate-200">{kase.suspects.join(' · ')}</span>
                  </div>
                )}

                {kase.deducedTruth && (
                  <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-200">
                    <CheckCircle2 className="inline w-3.5 h-3.5 mr-1 text-emerald-300" />
                    {kase.deducedTruth}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
                <span className="text-[11px] font-mono tabular-nums text-sky-300">
                  รางวัล +{kase.rewardGold}G · +{kase.rewardXp}XP
                </span>
                {kase.status === 'open' && (
                  <button
                    type="button"
                    disabled={!readyToDeduce}
                    onClick={() => onDeduceCase(kase.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      readyToDeduce
                        ? 'bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-white'
                        : 'border border-white/10 bg-white/5 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>
                      {readyToDeduce
                        ? 'วิเคราะห์และเปิดโปงความจริง'
                        : `ขาดอีก ${Math.max(0, kase.requiredClues - linkedClues.length)} เบาะแส`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Clue Feed */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <div className="text-xs font-semibold text-white">หลักฐานและเบาะแสที่รวบรวมได้</div>
        {clues.length === 0 ? (
          <p className="text-xs text-slate-500">ยังไม่มีเบาะแส — ลองสำรวจแผนที่หรือกดสืบความลับในแชทส่วนตัว</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
            {clues.map((clue) => (
              <div
                key={clue.id}
                className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-white truncate">{clue.title}</span>
                  <span
                    className={`font-mono whitespace-nowrap shrink-0 ${
                      clue.reliability === 'verified'
                        ? 'text-emerald-300'
                        : clue.reliability === 'corroborated'
                          ? 'text-sky-300'
                          : 'text-amber-300'
                    }`}
                  >
                    {RELIABILITY_LABEL[clue.reliability]}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{clue.detail}</p>
                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                  ที่มา: {SOURCE_LABEL[clue.sourceSystem]} · {clue.sourceLabel} · Turn {clue.discoveredAtTurn}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
