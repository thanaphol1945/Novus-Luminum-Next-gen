import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  LogOut,
  Shield,
  Sparkles,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import type { PartyRole, SessionState } from '../../types';
import {
  buildDefaultPartyLineup,
  buildInitialTacticalState,
  computeEffectiveStats,
  detectComboChain,
} from '../../utils/tactical/combatEngine';

interface TacticalCombatTrayProps {
  session: SessionState;
  isBusy: boolean;
  onToggleSkill: (skillId: string) => void;
  onExecuteClash: (action: 'combo_strike' | 'break_guard' | 'defend_counter') => void;
  onFlee: () => void;
  onChangePartyRole: (memberId: string, role: PartyRole) => void;
  onInjectNarrative?: (summary: string) => void;
}

const ROLE_ORDER: PartyRole[] = ['striker', 'vanguard', 'tactician', 'support'];
const ROLE_LABELS: Record<PartyRole, string> = {
  striker: 'Striker',
  vanguard: 'Vanguard',
  tactician: 'Tactician',
  support: 'Support',
};

export const TacticalCombatTray: React.FC<TacticalCombatTrayProps> = ({
  session,
  isBusy,
  onToggleSkill,
  onExecuteClash,
  onFlee,
  onChangePartyRole,
  onInjectNarrative,
}) => {
  const tactical = session.tacticalState || buildInitialTacticalState(session);
  const [expanded, setExpanded] = useState<boolean>(true);

  const party = useMemo(
    () =>
      session.partyLineup && session.partyLineup.length > 0
        ? session.partyLineup
        : buildDefaultPartyLineup(session.world.protagonist.name, session.cast),
    [session.partyLineup, session.world.protagonist.name, session.cast],
  );

  const effective = useMemo(() => computeEffectiveStats(session), [session]);
  const skills = session.rpg.skills || [];
  const selectedIds = tactical.selectedSkillIds || [];
  const selectedSkills = skills.filter((s) => selectedIds.includes(s.id));
  const combo = detectComboChain(selectedSkills, party);
  const enemy = tactical.enemy;

  if (!tactical.active || !enemy) {
    return null;
  }

  const enemyHpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100)));
  const enemyGuardPct = Math.max(0, Math.min(100, Math.round((enemy.guard / Math.max(1, enemy.maxGuard)) * 100)));

  return (
    <section
      data-testid="tactical-combat-tray"
      className="rounded-2xl border border-rose-400/25 bg-[var(--nl-surface)] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-left text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0"
        >
          <Swords className="w-4 h-4 text-rose-400 shrink-0" />
          <span>ระบบปะทะยุทธวิธี & คอมโบสกิล (Tactical Party Combat)</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
          <span>{`${enemy.name} (${enemy.hp}/${enemy.maxHp} HP)`}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-emerald-300">ชนะ {tactical.victoriesCount || 0}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-[var(--nl-secondary)]">ทีม {party.length} คน</span>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 pt-2 border-t border-white/10">
          {/* Enemy & Party Formation Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Enemy Card */}
            <div className="lg:col-span-7 rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-white">{enemy.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                    ระดับ {enemy.archetype.toUpperCase()} · จุดอ่อน {enemy.weaknessStat.toUpperCase()} · ท่าต่อไป: {enemy.intentLabel}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onFlee}
                  data-testid="tactical-flee-btn"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0 disabled:opacity-40"
                >
                  <LogOut className="w-3 h-3" />
                  <span>ถอนตัวจากวงล้อม</span>
                </button>
              </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-rose-300">HP ศัตรู</span>
                      <span className="text-white">{enemy.hp} / {enemy.maxHp}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-rose-500 transition-all duration-300"
                        style={{ width: `${enemyHpPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-amber-300">
                        Guard {enemy.broken ? '(เสียหลัก +45% DMG)' : ''}
                      </span>
                      <span className="text-white">{enemy.guard} / {enemy.maxGuard}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${enemyGuardPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 pt-1 border-t border-white/8">
                  <span>
                    พลังตัวละคร (Effective): STR {effective.stats.str} · AGI {effective.stats.agi} · INT {effective.stats.int} · CHA {effective.stats.cha}
                  </span>
                  <span className={tactical.rewardEligible === false ? 'text-amber-300' : 'text-emerald-300'}>
                    {tactical.rewardEligible === false
                      ? 'โควต้ารางวัลต่อเทิร์นเต็ม (เอาตัวรอด)'
                      : `รางวัล +${enemy.rewardGold}G / +${enemy.rewardXp}XP`}
                  </span>
                </div>
              </div>

            {/* Party Formation Strip */}
            <div className="lg:col-span-5 rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
                  <span>จัดตำแหน่งปาร์ตี้ (คลิกเพื่อสลับบทบาท)</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-emerald-300">
                  โบนัสทีม +{effective.partyPowerBonus}
                </span>
              </div>

              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {party.map((member) => {
                  const nextRole =
                    ROLE_ORDER[(ROLE_ORDER.indexOf(member.role) + 1) % ROLE_ORDER.length];
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[var(--nl-surface)] px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{member.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{member.bonusTag}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChangePartyRole(member.id, nextRole)}
                        className="rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-mono font-medium text-[var(--nl-secondary)] hover:bg-white/10 whitespace-nowrap shrink-0"
                      >
                        {ROLE_LABELS[member.role]}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Skill Chain Selector */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 font-medium">
                เลือกสกิลสำหรับประสานคอมโบ (เลือก 2–3 สกิลเพื่อปลดปล่อย Combo Chain)
              </span>
              {combo ? (
                <span className="font-mono tabular-nums text-amber-300 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{combo.name} · ×{combo.multiplier}</span>
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">
                  เลือกอย่างน้อย 2 สกิลเพื่อเปิดโบนัสคอมโบ
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {skills.map((sk) => {
                const isSelected = selectedIds.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => onToggleSkill(sk.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'border-[var(--nl-secondary)] bg-[var(--nl-accent)]/25 text-white'
                        : 'border-white/12 bg-[var(--nl-bg)] text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>{sk.name}</span>
                    <span className="ml-1.5 font-mono text-[11px] text-sky-300">
                      {sk.mpCost}MP
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tactical Actions + Last Clash Outcome */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onExecuteClash('combo_strike')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-45 transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{combo ? `โจมตีคอมโบ ×${combo.multiplier}` : 'โจมตีผสานสกิล'}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onExecuteClash('break_guard')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-2 text-xs font-medium text-amber-200 whitespace-nowrap shrink-0 disabled:opacity-45 transition-colors"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>ทลาย Guard (6 MP)</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onExecuteClash('defend_counter')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-2 text-xs font-medium text-emerald-200 whitespace-nowrap shrink-0 disabled:opacity-45 transition-colors"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>ตั้งรับ & ฟื้น +12 MP</span>
              </button>
            </div>

            {tactical.lastClashSummary && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-300">{tactical.lastClashSummary}</span>
                {onInjectNarrative && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onInjectNarrative(tactical.lastClashSummary!)}
                    className="rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[var(--nl-secondary)] hover:bg-white/10 whitespace-nowrap shrink-0 disabled:opacity-45"
                  >
                    ส่งผลศึกเข้าเนื้อเรื่อง
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
