import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Backpack,
  Briefcase,
  Building2,
  CheckCircle2,
  Coins,
  Crown,
  HeartHandshake,
  Landmark,
  Lock,
  Scale,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { BAG_TIER_CATALOG, DEFAULT_INVENTORY_SLOTS } from '../utils/dynamicRpgEngine';
import {
  computeEffectiveCommodityPrice,
  getCurrentRealmAndSubLocation,
  getEffectiveTaxRate,
} from '../utils/simulationEngine';
import {
  buildInitialStronghold,
  computeStrongholdBonuses,
  getCoherentFacilityName,
} from '../utils/crafting/craftingAndBaseEngine';
import {
  resolveSessionCoherence,
  getNextRoleMilestone,
  type AuthorityTier,
} from '../utils/coherence/worldCoherenceEngine';
import {
  BUSINESS_SECTOR_CATALOG,
  KINGDOM_DECREE_CATALOG,
  KINGDOM_DISTRICT_INFO,
  ensureSovereignState,
  getVentureNetIncome,
} from '../utils/sovereign/sovereignEngine';
import type {
  BaseFacilityId,
  BusinessSectorId,
  GenderOption,
  KingdomDistrictType,
  SessionState,
} from '../types';

interface EconomyPoliticsPanelProps {
  session: SessionState;
  onTradeCommodity: (commodityId: string, action: 'buy' | 'sell', qty: number) => void;
  onInvest: (enterpriseName: string, amount: number) => void;
  onBuyBag: (bagId: string) => void;
  onPoliticalAction: (
    factionId: string,
    actionType: 'patronage' | 'negotiate' | 'intel_leak' | 'repeal_edict',
    edictId?: string,
  ) => void;
  onTriggerPoliticalIncident?: (
    kind: 'assassination' | 'treaty' | 'scandal',
    targetFactionId?: string,
  ) => void;
  onUpgradeFacility?: (facilityId: BaseFacilityId) => void;
  onEstablishVenture?: (input: {
    name: string;
    sector: BusinessSectorId;
    locationName?: string;
    useKingdomTreasury?: boolean;
  }) => void;
  onUpgradeVenture?: (ventureId: string) => void;
  onProposeMarriage?: (input: {
    partnerName: string;
    partnerCastId?: string;
    partnerGender?: GenderOption;
    houseOrFactionName: string;
    factionId?: string;
    allianceTerms: string;
    dowryOrTribute?: number;
  }) => void;
  onFinalizeMarriage?: (marriageId: string) => void;
  onEnactDecree?: (
    decreeIdOrCustom: string | { title: string; summary: string; cost?: number },
  ) => void;
  onDevelopKingdom?: (districtType: KingdomDistrictType) => void;
  onPromoteRole?: (nextTier: AuthorityTier, nextRoleTitle: string) => void;
  onSendActionToStage?: (actionText: string) => void;
}

const METER_COLORS: Record<string, string> = {
  accent: 'var(--nl-accent)',
  rose: '#f43f5e',
  amber: '#f59e0b',
  emerald: '#10b981',
  sky: '#38bdf8',
};

export const EconomyPoliticsPanel: React.FC<EconomyPoliticsPanelProps> = ({
  session,
  onTradeCommodity,
  onInvest,
  onBuyBag,
  onPoliticalAction,
  onTriggerPoliticalIncident,
  onUpgradeFacility,
  onEstablishVenture,
  onUpgradeVenture,
  onProposeMarriage,
  onFinalizeMarriage,
  onEnactDecree,
  onDevelopKingdom,
  onPromoteRole,
  onSendActionToStage,
}) => {
  const [enterpriseName, setEnterpriseName] = useState('');
  const [investAmount, setInvestAmount] = useState(40);
  const [activeSection, setActiveSection] = useState<'all' | 'sovereign' | 'economy' | 'politics'>('all');

  const [ventureName, setVentureName] = useState('');
  const [ventureSector, setVentureSector] = useState<BusinessSectorId>('guild_tavern');
  const [useKingdomTreasury, setUseKingdomTreasury] = useState(false);

  const [marriageCastId, setMarriageCastId] = useState('');
  const [marriagePartnerName, setMarriagePartnerName] = useState('');
  const [marriagePartnerGender, setMarriagePartnerGender] = useState<GenderOption>('หญิง');
  const [marriageHouse, setMarriageHouse] = useState('');
  const [marriageFactionId, setMarriageFactionId] = useState('');
  const [marriageTerms, setMarriageTerms] = useState('');
  const [marriageDowry, setMarriageDowry] = useState(280);

  const [customDecreeTitle, setCustomDecreeTitle] = useState('');
  const [customDecreeSummary, setCustomDecreeSummary] = useState('');

  const coherence = resolveSessionCoherence(session);
  const milestone = getNextRoleMilestone(session, coherence);

  const sovereignState = ensureSovereignState(session);
  const totalVentureIncome = sovereignState.ventures.reduce(
    (sum, v) => sum + getVentureNetIncome(v),
    0,
  );

  const stronghold =
    session.stronghold || buildInitialStronghold(session.map?.nodes, session.world);
  const strongholdBonuses = computeStrongholdBonuses(stronghold);
  const economy = session.economy;
  const politics = session.politics;
  const { currentNode, currentRealm, currentSubLocation } = getCurrentRealmAndSubLocation(session);
  const effectiveTax = getEffectiveTaxRate(economy, politics, currentRealm);
  const locationMultiplier =
    Math.round(
      (currentNode?.marketModifier || 1) * (currentSubLocation?.priceMultiplier || 1) * 100,
    ) / 100;

  const handleInvestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enterpriseName.trim()) return;
    onInvest(enterpriseName.trim(), investAmount);
    setEnterpriseName('');
  };

  return (
    <div className="space-y-6">
      {/* Unified Cross-Coupled Overview Strip */}
      <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[var(--nl-secondary)]" />
              <span>{coherence.labels.overviewTitle}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {coherence.labels.overviewSubtitle} · พื้นที่ {currentRealm?.name || 'แดนหลัก'} ·{' '}
              {currentSubLocation?.name || currentNode?.name || session.location}
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--nl-bg)] border border-white/10 shrink-0">
            {(
              [
                { id: 'all', label: 'ภาพรวมทั้งหมด' },
                { id: 'sovereign', label: coherence.labels.sovereignSectionLabel },
                { id: 'economy', label: 'ตลาดและการค้า' },
                { id: 'politics', label: 'การเมืองและกฎหมาย' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeSection === tab.id
                    ? 'bg-[var(--nl-accent)] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">เงินสดติดตัว (Wallet)</div>
            <div className="text-base font-bold font-mono tabular-nums text-amber-300 mt-1">
              {session.rpg.gold} {economy?.currencyName || 'G'}
            </div>
          </div>
          {coherence.canViewRoyalTreasury ? (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3">
              <div className="text-[11px] text-slate-400">{coherence.labels.treasuryLabel}</div>
              <div className="text-base font-bold font-mono tabular-nums text-emerald-300 mt-1">
                {sovereignState.kingdom.treasury} {economy?.currencyName || 'G'}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3">
              <div className="text-[11px] text-slate-400">ความก้าวหน้าสู่ขั้นถัดไป</div>
              <div className="text-base font-bold font-mono tabular-nums text-emerald-300 mt-1">
                {milestone ? `${milestone.overallPercent}%` : 'ปลดล็อกครบแล้ว'}
              </div>
            </div>
          )}
          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">{coherence.labels.taxLabel}</div>
            <div className="text-base font-bold font-mono tabular-nums text-rose-300 mt-1">
              {effectiveTax}%
            </div>
          </div>
          {coherence.canEstablishBusiness ? (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3">
              <div className="text-[11px] text-slate-400">รายได้ธุรกิจสุทธิ / ตัวคูณทำเล</div>
              <div className="text-base font-bold font-mono tabular-nums text-[var(--nl-secondary)] mt-1">
                {totalVentureIncome >= 0 ? `+${totalVentureIncome}` : totalVentureIncome}/เทิร์น · ×{locationMultiplier}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3">
              <div className="text-[11px] text-slate-400">ตัวคูณราคาพื้นที่ปัจจุบัน</div>
              <div className="text-base font-bold font-mono tabular-nums text-[var(--nl-secondary)] mt-1">
                ×{locationMultiplier}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ROLE PROGRESSION MILESTONE CARD (Displayed for non-sovereign roles) */}
      {(activeSection === 'all' || activeSection === 'sovereign') && milestone && (
        <section
          data-testid="role-progression-milestone-card"
          className="rounded-2xl bg-[var(--nl-surface)] border border-white/15 p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>บทบาทปัจจุบัน: {milestone.currentRoleTitle}</span>
              </div>
              <h3 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--nl-secondary)] shrink-0" />
                <span>เป้าหมายเลื่อนขั้นถัดไป: {milestone.nextRoleTitle}</span>
              </h3>
            </div>
            <div className="text-right shrink-0">
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--nl-secondary)]">
                {milestone.overallPercent}%
              </div>
              <div className="text-[11px] text-slate-400">
                {coherence.canEnactRoyalDecrees ? 'อำนาจเต็ม' : 'ยังไม่ถึงระดับผู้ปกครองสูงสุด'}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{milestone.summary}</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {milestone.requirements.map((req) => {
              const pct = Math.min(100, Math.round((req.current / Math.max(1, req.target)) * 100));
              return (
                <div
                  key={req.id}
                  className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200 font-medium truncate flex items-center gap-1.5">
                      {req.met && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      <span className="truncate">{req.label}</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${
                        req.met ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {req.current}/{req.target} {req.unit}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        req.met ? 'bg-emerald-400' : 'bg-[var(--nl-accent)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              คำสั่งปกครองระดับอาณาจักรและสิทธิ์ที่ยังไม่ตรงบทบาทจะถูกซ่อนจนกว่าตัวเอกจะก้าวถึงขั้นที่เหมาะสม
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onSendActionToStage && (
                <button
                  type="button"
                  onClick={() => onSendActionToStage(milestone.storyQuestAction)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  กำหนดภารกิจเลื่อนขั้นในเนื้อเรื่อง
                </button>
              )}
              {milestone.readyForPromotion && onPromoteRole && (
                <button
                  type="button"
                  onClick={() => onPromoteRole(milestone.nextTier, milestone.nextRoleTitle)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  เลื่อนระดับบทบาททันที
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SOVEREIGN GOVERNANCE, BUSINESS VENTURES & POLITICAL MARRIAGES */}
      {(activeSection === 'all' || activeSection === 'sovereign') &&
        (coherence.canManageNobleHouse ||
          coherence.canEstablishBusiness ||
          coherence.canPoliticalMarriage) && (
          <section
            data-testid="sovereign-command-panel"
            className="rounded-2xl bg-[var(--nl-surface)] border border-amber-400/25 p-5 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>
                    {sovereignState.kingdom.realmName} ·{' '}
                    {coherence.canEnactRoyalDecrees
                      ? sovereignState.kingdom.sovereignRank
                      : session.world.protagonist.role}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {coherence.canEnactRoyalDecrees
                    ? 'บริหารอาณาจักร ออกกฤษฎีกา ขยายธุรกิจ และเจรจาพันธมิตรสมรส — ทุกการเปลี่ยนแปลงเชื่อมกับเนื้อเรื่อง AI ทันที'
                    : coherence.canManageNobleHouse
                      ? 'บริหารอิทธิพลตระกูล ธุรกิจ และพันธมิตรสมรสตามบทบาทปัจจุบัน (อำนาจออกพระราชโองการปลดล็อกเมื่อเป็นประมุขสูงสุด)'
                      : 'บริหารเครือข่ายธุรกิจและกิจการส่วนตัว — รายได้และชื่อเสียงจะช่วยผลักดันสู่บทบาทที่สูงขึ้น'}
                </p>
              </div>
              {coherence.canEnactRoyalDecrees ? (
                <div className="text-xs font-mono tabular-nums text-amber-300 shrink-0">
                  {coherence.labels.treasuryLabel}: {sovereignState.kingdom.treasury}{' '}
                  {economy?.currencyName || 'G'} · ภาษี {sovereignState.kingdom.taxRatePercent}%
                </div>
              ) : coherence.canViewRoyalTreasury ? (
                <div className="text-xs font-mono tabular-nums text-amber-300 shrink-0">
                  {coherence.labels.treasuryLabel}: {sovereignState.kingdom.treasury}{' '}
                  {economy?.currencyName || 'G'}
                </div>
              ) : (
                <div className="text-xs font-mono tabular-nums text-emerald-300 shrink-0">
                  {sovereignState.ventures.length} กิจการ · +{totalVentureIncome}/เทิร์น
                </div>
              )}
            </div>

            {/* 4 Domain Vitals (Noble House & Sovereign only) */}
            {coherence.canManageNobleHouse && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {(
                  [
                    ['ความเจริญรุ่งเรือง', sovereignState.kingdom.prosperity, 'bg-emerald-400', 'text-emerald-300'],
                    [
                      coherence.canEnactRoyalDecrees ? 'กำลังทหารและป้อม' : 'กองกำลังคุ้มกันและเครือข่าย',
                      sovereignState.kingdom.military,
                      'bg-rose-400',
                      'text-rose-300',
                    ],
                    ['ความสงบเรียบร้อย', sovereignState.kingdom.publicOrder, 'bg-sky-400', 'text-sky-300'],
                    [
                      coherence.canEnactRoyalDecrees ? 'ความชอบธรรมราชบัลลังก์' : 'บารมีและอิทธิพลตระกูล',
                      sovereignState.kingdom.royalLegitimacy,
                      'bg-amber-400',
                      'text-amber-300',
                    ],
                  ] as const
                ).map(([label, val, barCls, txtCls]) => (
                  <div key={label} className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 truncate">{label}</span>
                      <span className={`font-mono tabular-nums font-semibold ${txtCls}`}>{val}/100</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full rounded-full ${barCls} transition-all duration-300`} style={{ width: `${val}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* District Development + Decrees (Sovereign Ruler ONLY) */}
            {(coherence.canDevelopKingdomDistricts || coherence.canEnactRoyalDecrees) && (
              <div className="space-y-4">
                {coherence.canDevelopKingdomDistricts && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Landmark className="w-3.5 h-3.5 text-amber-300" />
                        <span>พัฒนาเขตและโครงสร้างอาณาจักร (Kingdom Districts)</span>
                      </h4>
                      <span className="text-[11px] text-slate-400">ใช้งบจากคลังเพื่อเพิ่มระดับเขตถาวร</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      {(Object.keys(KINGDOM_DISTRICT_INFO) as KingdomDistrictType[]).map((dType) => {
                        const info = KINGDOM_DISTRICT_INFO[dType];
                        const dist = sovereignState.kingdom.districts.find((d) => d.type === dType);
                        const level = dist?.level ?? 0;
                        const cost = Math.round(info.baseCost * (1 + level * 0.4));
                        const canAfford = sovereignState.kingdom.treasury >= cost;
                        return (
                          <div
                            key={dType}
                            className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-xs font-semibold text-white leading-snug">{info.name}</span>
                                <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
                                  Lv.{level}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 leading-relaxed">{info.effectSummary}</p>
                            </div>
                            <button
                              type="button"
                              disabled={!onDevelopKingdom || !canAfford}
                              onClick={() => onDevelopKingdom?.(dType)}
                              className="w-full py-1.5 px-2.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white whitespace-nowrap disabled:opacity-45 transition-colors"
                            >
                              พัฒนาเขต ({cost} คลัง)
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {coherence.canEnactRoyalDecrees && (
                  <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 text-amber-300" />
                        <span>ประกาศพระบรมราชโองการ / นโยบายปกครอง (Royal Decrees)</span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        ประกาศแล้ว {sovereignState.kingdom.activeDecrees.length} ฉบับ
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {KINGDOM_DECREE_CATALOG.map((dec) => {
                        const canAfford = sovereignState.kingdom.treasury >= dec.cost;
                        return (
                          <div
                            key={dec.id}
                            className="rounded-lg bg-[var(--nl-surface)] border border-white/10 p-3 flex items-start justify-between gap-3"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="text-xs font-semibold text-white">{dec.title}</div>
                              <p className="text-[11px] text-slate-400 leading-relaxed">{dec.summary}</p>
                            </div>
                            <button
                              type="button"
                              disabled={!onEnactDecree || !canAfford}
                              onClick={() => onEnactDecree?.(dec.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-[11px] font-medium text-amber-100 whitespace-nowrap shrink-0 disabled:opacity-45"
                            >
                              ประกาศ ({dec.cost})
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {onEnactDecree && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!customDecreeTitle.trim()) return;
                          onEnactDecree({
                            title: customDecreeTitle.trim(),
                            summary: customDecreeSummary.trim() || 'นโยบายกำหนดเองของผู้ปกครองแคว้น',
                            cost: 100,
                          });
                          setCustomDecreeTitle('');
                          setCustomDecreeSummary('');
                        }}
                        className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10"
                      >
                        <input
                          type="text"
                          value={customDecreeTitle}
                          onChange={(e) => setCustomDecreeTitle(e.target.value)}
                          placeholder="หัวข้อกฤษฎีกากำหนดเอง (เช่น เปิดเขตกิลด์อิสระ)..."
                          className="flex-1 rounded-lg bg-[var(--nl-surface)] border border-white/12 px-3 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={customDecreeSummary}
                          onChange={(e) => setCustomDecreeSummary(e.target.value)}
                          placeholder="ผลกระทบ/เงื่อนไข (ถ้ามี)..."
                          className="flex-1 rounded-lg bg-[var(--nl-surface)] border border-white/12 px-3 py-1.5 text-xs text-white"
                        />
                        <button
                          type="submit"
                          disabled={!customDecreeTitle.trim() || sovereignState.kingdom.treasury < 100}
                          className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white whitespace-nowrap shrink-0 disabled:opacity-45"
                        >
                          ออกประกาศ (100)
                        </button>
                      </form>
                    )}

                    {sovereignState.kingdom.activeDecrees.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {sovereignState.kingdom.activeDecrees.slice(0, 3).map((d) => (
                          <div key={d.id} className="text-[11px] text-slate-300 flex items-center justify-between gap-2">
                            <span className="truncate">· {d.title} — {d.summary}</span>
                            <span className="font-mono text-slate-500 shrink-0">Turn {d.enactedTurn}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Business Ventures & Political Marriages Grid */}
            {(coherence.canEstablishBusiness || coherence.canPoliticalMarriage) && (
              <div
                className={`grid grid-cols-1 ${
                  coherence.canEstablishBusiness && coherence.canPoliticalMarriage
                    ? 'xl:grid-cols-2'
                    : ''
                } gap-5 pt-2 border-t border-white/10`}
              >
                {/* Business Ventures */}
                {coherence.canEstablishBusiness && (
                  <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{coherence.labels.ventureSectionTitle}</span>
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-emerald-300">
                        {sovereignState.ventures.length} กิจการ · +{totalVentureIncome}/เทิร์น
                      </span>
                    </div>

                    {onEstablishVenture && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!ventureName.trim()) return;
                          onEstablishVenture({
                            name: ventureName.trim(),
                            sector: ventureSector,
                            locationName: currentSubLocation?.name || currentNode?.name || session.location,
                            useKingdomTreasury: coherence.canViewRoyalTreasury ? useKingdomTreasury : false,
                          });
                          setVentureName('');
                        }}
                        className="space-y-2.5 rounded-lg bg-[var(--nl-surface)] border border-white/10 p-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={ventureName}
                            onChange={(e) => setVentureName(e.target.value)}
                            placeholder={coherence.labels.venturePlaceholder}
                            className="sm:col-span-6 min-w-0 w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                          />
                          <select
                            value={ventureSector}
                            onChange={(e) => setVentureSector(e.target.value as BusinessSectorId)}
                            aria-label="เลือกประเภทธุรกิจ"
                            className="sm:col-span-6 min-w-0 w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                          >
                            {(Object.keys(BUSINESS_SECTOR_CATALOG) as BusinessSectorId[]).map((secId) => {
                              const meta = BUSINESS_SECTOR_CATALOG[secId];
                              return (
                                <option key={secId} value={secId}>
                                  {meta.label} ({meta.setupCost} {economy?.currencyName || 'G'})
                                </option>
                              );
                            })}
                          </select>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {coherence.canViewRoyalTreasury ? (
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={useKingdomTreasury}
                                onChange={(e) => setUseKingdomTreasury(e.target.checked)}
                                className="rounded border-white/25 bg-[var(--nl-bg)]"
                              />
                              <span>
                                ใช้{coherence.labels.treasuryLabel.split('(')[0].trim()} (
                                {sovereignState.kingdom.treasury})
                              </span>
                            </label>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              ลงทุนด้วยเงินสดติดตัว ({session.rpg.gold} {economy?.currencyName || 'G'})
                            </span>
                          )}
                          <button
                            type="submit"
                            disabled={
                              !ventureName.trim() ||
                              (coherence.canViewRoyalTreasury && useKingdomTreasury
                                ? sovereignState.kingdom.treasury <
                                  BUSINESS_SECTOR_CATALOG[ventureSector].setupCost
                                : session.rpg.gold < BUSINESS_SECTOR_CATALOG[ventureSector].setupCost)
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white whitespace-nowrap shrink-0 disabled:opacity-45"
                          >
                            ก่อตั้งกิจการ ({BUSINESS_SECTOR_CATALOG[ventureSector].setupCost}{' '}
                            {economy?.currencyName || 'G'})
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {sovereignState.ventures.length === 0 ? (
                        <p className="text-xs text-slate-400">{coherence.labels.ventureEmptyHint}</p>
                      ) : (
                        sovereignState.ventures.map((v) => {
                          const meta = BUSINESS_SECTOR_CATALOG[v.sector];
                          const net = getVentureNetIncome(v);
                          const upgCost = Math.round(meta.setupCost * (0.75 + v.level * 0.45));
                          return (
                            <div
                              key={v.id}
                              className="rounded-lg bg-[var(--nl-surface)] border border-white/10 p-3 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">
                                    {v.name} · <span className="font-mono text-amber-300">Lv.{v.level}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {meta.label} · {v.locationName} · สถานะ {v.status}
                                  </div>
                                </div>
                                <span className="text-xs font-mono tabular-nums text-emerald-300 shrink-0">
                                  +{net}/เทิร์น
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {onUpgradeVenture && (
                                  <button
                                    type="button"
                                    disabled={session.rpg.gold < upgCost}
                                    onClick={() => onUpgradeVenture(v.id)}
                                    className="px-2.5 py-1 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-[11px] font-medium text-white whitespace-nowrap disabled:opacity-45"
                                  >
                                    ขยายกิจการ ({upgCost} {economy?.currencyName || 'G'})
                                  </button>
                                )}
                                {onSendActionToStage && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSendActionToStage(
                                        `${coherence.labels.ventureAiPromptPrefix} "${v.name}" ณ ${v.locationName}*`,
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 text-[11px] text-slate-200 whitespace-nowrap"
                                  >
                                    เล่นฉากธุรกิจใน AI
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Political Marriages / Alliances */}
                {coherence.canPoliticalMarriage && (
                  <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <HeartHandshake className="w-3.5 h-3.5 text-rose-300" />
                        <span>{coherence.labels.marriageSectionTitle}</span>
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-rose-300">
                        {sovereignState.marriages.length} สัญญา
                      </span>
                    </div>

                    {onProposeMarriage && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!marriagePartnerName.trim() || !marriageHouse.trim()) return;
                          onProposeMarriage({
                            partnerName: marriagePartnerName.trim(),
                            partnerCastId: marriageCastId || undefined,
                            partnerGender: marriagePartnerGender,
                            houseOrFactionName: marriageHouse.trim(),
                            factionId: marriageFactionId || undefined,
                            allianceTerms:
                              marriageTerms.trim() ||
                              'พันธมิตรทางการเมืองและการค้าร่วมระหว่างสองฝ่าย',
                            dowryOrTribute: marriageDowry,
                          });
                          setMarriageCastId('');
                          setMarriagePartnerName('');
                          setMarriageHouse('');
                          setMarriageTerms('');
                        }}
                        className="space-y-2 rounded-lg bg-[var(--nl-surface)] border border-white/10 p-3"
                      >
                        {session.cast.length > 0 && (
                          <select
                            value={marriageCastId}
                            onChange={(e) => {
                              const cid = e.target.value;
                              setMarriageCastId(cid);
                              const found = session.cast.find((c) => c.id === cid);
                              if (found) {
                                setMarriagePartnerName(found.name);
                                setMarriagePartnerGender(found.gender || 'หญิง');
                                if (found.clanAffiliation) setMarriageHouse(found.clanAffiliation);
                                if (found.affiliationFactionId) setMarriageFactionId(found.affiliationFactionId);
                              }
                            }}
                            aria-label="เลือกตัวละครที่มีอยู่เพื่อเจรจาพันธมิตร"
                            className="w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="">— เลือกตัวละครจากเรื่อง (หรือกรอกข้อมูลใหม่ด้านล่าง) —</option>
                            {session.cast.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.gender} · {c.role})
                              </option>
                            ))}
                          </select>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={marriagePartnerName}
                            onChange={(e) => {
                              const nextName = e.target.value;
                              setMarriagePartnerName(nextName);
                              const matched = session.cast.find(
                                (c) => c.name.trim().toLowerCase() === nextName.trim().toLowerCase(),
                              );
                              if (matched) {
                                setMarriageCastId(matched.id);
                                setMarriagePartnerGender(matched.gender || 'หญิง');
                                if (matched.clanAffiliation && !marriageHouse.trim()) {
                                  setMarriageHouse(matched.clanAffiliation);
                                }
                                if (matched.affiliationFactionId && !marriageFactionId) {
                                  setMarriageFactionId(matched.affiliationFactionId);
                                }
                              }
                            }}
                            placeholder="ชื่อคู่สัญญา / คู่สมรส..."
                            className="sm:col-span-5 min-w-0 w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                          />
                          <select
                            value={marriagePartnerGender}
                            onChange={(e) => setMarriagePartnerGender(e.target.value as GenderOption)}
                            aria-label="เพศของคู่สัญญา"
                            className="sm:col-span-2 min-w-0 w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2 py-1.5 text-xs text-white"
                          >
                            <option value="หญิง">หญิง</option>
                            <option value="ชาย">ชาย</option>
                            <option value="ไม่ระบุ">ไม่ระบุ</option>
                          </select>
                          <input
                            type="text"
                            value={marriageHouse}
                            onChange={(e) => setMarriageHouse(e.target.value)}
                            placeholder={coherence.labels.marriageHousePlaceholder}
                            className="sm:col-span-5 min-w-0 w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          {politics && politics.factions.length > 0 && (
                            <select
                              value={marriageFactionId}
                              onChange={(e) => {
                                const fid = e.target.value;
                                setMarriageFactionId(fid);
                                const fac = politics.factions.find((f) => f.id === fid);
                                if (fac && !marriageHouse.trim()) setMarriageHouse(fac.name);
                              }}
                              aria-label="เชื่อมโยงกลุ่มการเมือง"
                              className="sm:col-span-5 min-w-0 w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                            >
                              <option value="">เชื่อมกลุ่มอำนาจ (ไม่บังคับ)</option>
                              {politics.factions.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            value={marriageTerms}
                            onChange={(e) => setMarriageTerms(e.target.value)}
                            placeholder="เงื่อนไขพันธมิตร (เช่น หนุนกำลัง / แบ่งผลประโยชน์)..."
                            className={`${
                              politics && politics.factions.length > 0 ? 'sm:col-span-7' : 'sm:col-span-12'
                            } min-w-0 w-full rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2.5 py-1.5 text-xs text-white`}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                            <span>งบ/บรรณาการร่วม:</span>
                            <input
                              type="number"
                              min={0}
                              step={50}
                              value={marriageDowry}
                              onChange={(e) => setMarriageDowry(Math.max(0, Number(e.target.value) || 0))}
                              className="w-20 rounded-lg bg-[var(--nl-bg)] border border-white/12 px-2 py-1 text-xs font-mono text-white"
                            />
                          </label>
                          <button
                            type="submit"
                            disabled={!marriagePartnerName.trim() || !marriageHouse.trim()}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white whitespace-nowrap shrink-0 disabled:opacity-45"
                          >
                            {coherence.labels.marriageButtonLabel}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {sovereignState.marriages.length === 0 ? (
                        <p className="text-xs text-slate-400">{coherence.labels.marriageEmptyHint}</p>
                      ) : (
                        sovereignState.marriages.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-lg bg-[var(--nl-surface)] border border-white/10 p-3 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white">
                                  {m.partnerName} ·{' '}
                                  <span className="text-slate-400 font-normal">{m.partnerGender}</span>
                                </div>
                                <div className="text-[11px] text-rose-300">
                                  {m.houseOrFactionName} · สถานะ:{' '}
                                  {m.status === 'married'
                                    ? 'ผูกพันธะสมบูรณ์ (เชื่อมสายสัมพันธ์แล้ว)'
                                    : m.status === 'betrothed'
                                      ? 'หมั้นหมาย / ลงนามแล้ว'
                                      : 'กำลังเจรจา'}
                                </div>
                              </div>
                              <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
                                +{m.dowryOrTribute} คลัง
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">{m.allianceTerms}</p>
                            <div className="flex flex-wrap items-center gap-2">
                              {m.status !== 'married' && onFinalizeMarriage && (
                                <button
                                  type="button"
                                  onClick={() => onFinalizeMarriage(m.id)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[11px] font-medium text-rose-100 whitespace-nowrap"
                                >
                                  รับรองพันธสัญญาสมบูรณ์
                                </button>
                              )}
                              {onSendActionToStage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSendActionToStage(
                                      `*เปิดฉากเจรจาหรือผูกพันธะกับ "${m.partnerName}" แห่ง ${m.houseOrFactionName} (${m.allianceTerms})*`,
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 text-[11px] text-slate-200 whitespace-nowrap"
                                >
                                  {coherence.labels.marriageAiButtonLabel}
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

      {/* STRONGHOLD & BASE BUILDING (Coherence-gated and contextualized) */}
      {onUpgradeFacility && coherence.canManageStronghold && (
        <section
          data-testid="stronghold-panel"
          className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-300" />
                <span>
                  {stronghold.name} · {coherence.labels.strongholdTitle}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {coherence.labels.strongholdSubtitle} · {stronghold.outpostNodeName} · ปันผล +
                {strongholdBonuses.passiveGoldPerTick}
                {economy?.currencyName || 'G'}/Tick · ส่วนลด {strongholdBonuses.craftingDiscountPercent}% · ฟื้น HP +
                {strongholdBonuses.passiveHealHp}
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-amber-300">
              ระดับรวม Lv.{stronghold.totalLevel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {stronghold.facilities.map((fac) => {
              const maxed = fac.level >= fac.maxLevel;
              const canAfford = session.rpg.gold >= fac.upgradeGoldCost;
              const coherentName = getCoherentFacilityName(session, fac.id, fac.name);
              return (
                <div
                  key={fac.id}
                  className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-white leading-snug">
                        {coherentName}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--nl-secondary)] shrink-0">
                        Lv.{fac.level}/{fac.maxLevel}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${Math.round((fac.level / Math.max(1, fac.maxLevel)) * 100)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{fac.bonusSummary}</p>
                  </div>

                  <button
                    type="button"
                    disabled={maxed || !canAfford}
                    onClick={() => onUpgradeFacility(fac.id)}
                    className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      maxed
                        ? 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 cursor-default'
                        : canAfford
                          ? 'bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-white'
                          : 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {maxed
                      ? 'ระดับสูงสุดแล้ว'
                      : `อัปเกรด (${fac.upgradeGoldCost} ${economy?.currencyName || 'G'})`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ECONOMY SECTION */}
      {economy && (activeSection === 'all' || activeSection === 'economy') && (
        <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>ตลาดสินค้าภูมิภาค & การลงทุน (Regional Market)</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              สินค้าในตลาด: {economy.tradeCommodities.length} รายการ
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {economy.tradeCommodities.map((comm) => {
              const livePrice = computeEffectiveCommodityPrice(
                comm,
                economy,
                politics,
                currentNode,
                currentSubLocation,
                currentRealm,
              );
              const priceDiffPct = Math.round(((livePrice - comm.basePrice) / Math.max(1, comm.basePrice)) * 100);
              return (
                <div
                  key={comm.id}
                  className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">{comm.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                        หมวด {comm.category} · คงคลังตลาด {comm.supply} · คุณถือครอง {comm.playerQty}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold font-mono tabular-nums text-amber-300">
                        {livePrice} {economy.currencyName}
                      </div>
                      <div
                        className={`text-[11px] font-mono tabular-nums inline-flex items-center gap-0.5 ${
                          priceDiffPct >= 0 ? 'text-rose-300' : 'text-emerald-300'
                        }`}
                      >
                        {priceDiffPct >= 0 ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" />
                        )}
                        {priceDiffPct >= 0 ? `+${priceDiffPct}%` : `${priceDiffPct}%`} จากฐาน
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/8">
                    <button
                      type="button"
                      disabled={session.rpg.gold < livePrice || comm.supply < 1}
                      onClick={() => onTradeCommodity(comm.id, 'buy', 1)}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-40"
                    >
                      ซื้อ 1
                    </button>
                    <button
                      type="button"
                      disabled={session.rpg.gold < livePrice * 5 || comm.supply < 5}
                      onClick={() => onTradeCommodity(comm.id, 'buy', 5)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 disabled:opacity-40"
                    >
                      ซื้อ 5
                    </button>
                    <button
                      type="button"
                      disabled={comm.playerQty < 1}
                      onClick={() => onTradeCommodity(comm.id, 'sell', 1)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs text-emerald-200 disabled:opacity-40"
                    >
                      ขาย 1
                    </button>
                    {comm.playerQty > 1 && (
                      <button
                        type="button"
                        onClick={() => onTradeCommodity(comm.id, 'sell', comm.playerQty)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs text-emerald-200"
                      >
                        ขายทั้งหมด ({comm.playerQty})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Investments + Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-white/10">
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
                <span>ลงทุนกิจการรับปันผลทุกเทิร์น</span>
              </div>
              <form onSubmit={handleInvestSubmit} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={enterpriseName}
                  onChange={(e) => setEnterpriseName(e.target.value)}
                  placeholder={coherence.labels.venturePlaceholder}
                  className="flex-1 min-w-[160px] rounded-lg bg-[var(--nl-surface)] border border-white/12 px-3 py-1.5 text-xs text-white"
                />
                <input
                  type="number"
                  min={15}
                  step={5}
                  value={investAmount}
                  onChange={(e) => setInvestAmount(Math.max(15, Number(e.target.value) || 15))}
                  className="w-20 rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs font-mono text-white"
                />
                <button
                  type="submit"
                  disabled={!enterpriseName.trim() || session.rpg.gold < investAmount}
                  className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-45"
                >
                  ลงทุน
                </button>
              </form>

              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {economy.investments.length === 0 ? (
                  <p className="text-[11px] text-slate-500">ยังไม่มีพอร์ตการลงทุน</p>
                ) : (
                  economy.investments.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[var(--nl-surface)] border border-white/8"
                    >
                      <span className="text-slate-200 truncate">{inv.name}</span>
                      <span className="font-mono tabular-nums text-emerald-300 shrink-0">
                        +{inv.incomePerTurn}/เทิร์น (ทุน {inv.investedAmount})
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-2.5">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5 text-amber-300" />
                <span>บัญชีรายรับ-รายจ่ายล่าสุด (Financial Ledger)</span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {economy.ledgerLogs.length === 0 ? (
                  <p className="text-[11px] text-slate-500">ยังไม่มีรายการเดินบัญชี</p>
                ) : (
                  economy.ledgerLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 text-[11px] py-1.5 px-2.5 rounded-lg bg-[var(--nl-surface)] border border-white/8"
                    >
                      <span className="text-slate-300 truncate">
                        #{log.turn} · {log.label}
                      </span>
                      <span
                        className={`font-mono tabular-nums shrink-0 ${
                          log.amountDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {log.amountDelta >= 0 ? `+${log.amountDelta}` : log.amountDelta}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Bag & Capacity Shop */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Backpack className="w-4 h-4 text-[var(--nl-secondary)]" />
                <span>ร้านค้ากระเป๋าและช่องเก็บสัมภาระ (Bag Upgrades)</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-300">
                ใช้งานอยู่: {session.rpg.equippedBagName || BAG_TIER_CATALOG[0].name} ·{' '}
                {session.items.length}/{session.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS} ช่อง
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {BAG_TIER_CATALOG.filter((b) => b.price > 0).map((bag) => {
                const currentSlots = session.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS;
                const isOwnedOrLower = bag.slots <= currentSlots;
                const canAfford = session.rpg.gold >= bag.price;
                return (
                  <div
                    key={bag.id}
                    className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{bag.name}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[var(--nl-secondary)] shrink-0">
                          {bag.slots} ช่อง
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {bag.rarity} · +{bag.slots - DEFAULT_INVENTORY_SLOTS} ช่องจากฐาน
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                        {bag.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isOwnedOrLower || !canAfford}
                      onClick={() => onBuyBag(bag.id)}
                      className={`w-full py-1.5 px-3 rounded-lg text-xs font-medium transition-colors ${
                        isOwnedOrLower
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 cursor-default'
                          : canAfford
                            ? 'bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-white'
                            : 'bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {isOwnedOrLower
                        ? 'ปลดล็อกแล้ว'
                        : `ซื้อ (${bag.price} ${economy.currencyName})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* POLITICS SECTION */}
      {politics && (activeSection === 'all' || activeSection === 'politics') && (
        <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-rose-300" />
              <span>ดุลอำนาจการเมือง กฎหมาย และกลุ่มอิทธิพล (Political Dynamics)</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {politics.factions.length} กลุ่มอำนาจ · {politics.activeEdicts.filter((e) => e.active).length} กฎหมายบังคับใช้
            </span>
          </div>

          {/* Factions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {politics.factions.map((fac) => (
              <div
                key={fac.id}
                className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">{fac.name}</div>
                      <div className="text-[11px] text-slate-400">{fac.ideology}</div>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[var(--nl-secondary)] shrink-0">
                      {fac.diplomaticStatus}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] font-mono tabular-nums">
                    <div className="flex items-center justify-between text-slate-300">
                      <span>สัดส่วนอำนาจ</span>
                      <span>{fac.powerShare}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(100, fac.powerShare)}%`, backgroundColor: fac.colorHex }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-slate-300 pt-1">
                      <span>ความสัมพันธ์กับคุณ (Standing)</span>
                      <span className={fac.playerStanding >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                        {fac.playerStanding >= 0 ? `+${fac.playerStanding}` : fac.playerStanding}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/8">
                  <button
                    type="button"
                    disabled={session.rpg.gold < 20}
                    onClick={() => onPoliticalAction(fac.id, 'patronage')}
                    className="px-2 py-1 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-[11px] text-white disabled:opacity-40"
                  >
                    หนุนทุน (20)
                  </button>
                  <button
                    type="button"
                    onClick={() => onPoliticalAction(fac.id, 'negotiate')}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200"
                  >
                    เจรจาการทูต
                  </button>
                  <button
                    type="button"
                    onClick={() => onPoliticalAction(fac.id, 'intel_leak')}
                    className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-[11px] text-rose-200"
                  >
                    ปล่อยข่าวกรอง
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Active Edicts */}
          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-amber-300" />
              <span>กฎหมายและประกาศที่มีผลต่อภาษีและพื้นที่ (Active Edicts)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {politics.activeEdicts.map((edict) => (
                <div
                  key={edict.id}
                  className={`rounded-xl bg-[var(--nl-bg)] border p-3.5 flex items-start justify-between gap-3 ${
                    edict.active ? 'border-amber-400/35' : 'border-white/8 opacity-55'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>{edict.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-300">{edict.effectSummary}</p>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      ภาษี {edict.taxDelta >= 0 ? `+${edict.taxDelta}%` : `${edict.taxDelta}%`} · ราคาสินค้า{' '}
                      {edict.priceImpactPercent >= 0
                        ? `+${edict.priceImpactPercent}%`
                        : `${edict.priceImpactPercent}%`}
                      {!edict.active && ' · ยกเลิกแล้ว'}
                    </div>
                  </div>
                  {edict.active && (
                    <button
                      type="button"
                      onClick={() =>
                        onPoliticalAction(edict.issuerFactionId, 'repeal_edict', edict.id)
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 text-[11px] text-amber-200 whitespace-nowrap shrink-0"
                    >
                      ยื่นยกเลิก (25 หรือ CHA 15+)
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic World Trackers */}
          {(session.worldMeters || []).length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
                <span>Dynamic World Trackers (เกิดใหม่ได้ตามการกระทำของผู้เล่น)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(session.worldMeters || []).map((meter) => {
                  const pct = Math.max(
                    0,
                    Math.min(
                      100,
                      Math.round(((meter.value - meter.min) / Math.max(1, meter.max - meter.min)) * 100),
                    ),
                  );
                  return (
                    <div
                      key={meter.id}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-white font-medium flex items-center gap-1.5 truncate">
                          {meter.isDynamic && <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />}
                          <span className="truncate">{meter.label}</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-200 shrink-0">
                          {meter.value}/{meter.max}
                          {typeof meter.lastDelta === 'number' && meter.lastDelta !== 0 && (
                            <span
                              className={`ml-1.5 ${
                                meter.lastDelta > 0 ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              ({meter.lastDelta > 0 ? `+${meter.lastDelta}` : meter.lastDelta})
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: METER_COLORS[meter.tone] || 'var(--nl-accent)',
                          }}
                        />
                      </div>
                      {meter.originReason && (
                        <div className="text-[11px] text-slate-400 truncate">
                          ที่มา: {meter.originReason}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {onTriggerPoliticalIncident && politics.factions.length > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">
                  จำลองวิกฤตการณ์และเหตุการณ์พลิกผันทางการเมือง (Consequence Cascade)
                </div>
                <span className="text-[11px] text-slate-400">
                  ส่งผลต่อเนื่องต่อผู้นำฝ่าย เสถียรภาพ ภาษี ราคาสินค้า เควส และข่าวลือ NPC
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onTriggerPoliticalIncident('assassination', politics.factions[0]?.id)
                  }
                  className="min-h-[38px] rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                >
                  เหตุลอบสังหารผู้นำ {politics.factions[0]?.name}
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerPoliticalIncident('scandal', politics.factions[0]?.id)}
                  className="min-h-[38px] rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
                >
                  {coherence.settingArchetype === 'cyberpunk_scifi'
                    ? 'ข่าวฉาวแฉคอร์รัปชันองค์กร'
                    : coherence.settingArchetype === 'modern_academy'
                      ? 'ข่าวฉาวคณะกรรมการและสภา'
                      : coherence.settingArchetype === 'folklore_mystery'
                        ? 'ข่าวลืออาเพศและการละเมิดข้อห้าม'
                        : 'ข่าวฉาวราชสำนัก / สภา'}
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerPoliticalIncident('treaty', politics.factions[0]?.id)}
                  className="min-h-[38px] rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                >
                  สนธิสัญญาสันติภาพการค้า
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
