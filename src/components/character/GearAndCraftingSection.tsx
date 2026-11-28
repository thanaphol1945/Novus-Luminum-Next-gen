import React, { useMemo } from 'react';
import { Hammer, Shield, Sparkles, Swords, Users } from 'lucide-react';
import type { EquipmentSlot, PartyRole, SessionState } from '../../types';
import {
  canCraftRecipe,
  computeStrongholdBonuses,
  findMatchingCommodity,
  getCraftingRecipes,
} from '../../utils/crafting/craftingAndBaseEngine';
import { resolveSessionCoherence } from '../../utils/coherence/worldCoherenceEngine';
import { buildDefaultPartyLineup, computeEffectiveStats } from '../../utils/tactical/combatEngine';

interface GearAndCraftingSectionProps {
  session: SessionState;
  onEquipGear: (gearId: string) => void;
  onUnequipGear: (slot: EquipmentSlot) => void;
  onCraftRecipe: (recipeId: string) => void;
  onChangePartyRole: (memberId: string, role: PartyRole) => void;
  onOpenEconomyTab: () => void;
}

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'อาวุธ (Weapon)',
  armor: 'ชุดเกราะ (Armor)',
  accessory: 'เครื่องประดับ (Accessory)',
  relic: 'เรลิก (Relic)',
};

const ROLE_OPTIONS: Array<{ id: PartyRole; label: string }> = [
  { id: 'striker', label: 'Striker' },
  { id: 'vanguard', label: 'Vanguard' },
  { id: 'tactician', label: 'Tactician' },
  { id: 'support', label: 'Support' },
];

export const GearAndCraftingSection: React.FC<GearAndCraftingSectionProps> = ({
  session,
  onEquipGear,
  onUnequipGear,
  onCraftRecipe,
  onChangePartyRole,
  onOpenEconomyTab,
}) => {
  const effective = useMemo(() => computeEffectiveStats(session), [session]);
  const recipes = useMemo(
    () => getCraftingRecipes(session.world, session.stronghold),
    [session.world, session.stronghold],
  );
  const strongholdBonuses = useMemo(
    () => computeStrongholdBonuses(session.stronghold),
    [session.stronghold],
  );
  const partyLineup = useMemo(
    () =>
      session.partyLineup && session.partyLineup.length > 0
        ? session.partyLineup
        : buildDefaultPartyLineup(session.world.protagonist.name, session.cast),
    [session.partyLineup, session.world.protagonist.name, session.cast],
  );

  const coherence = useMemo(() => resolveSessionCoherence(session), [session]);
  const commodities = session.economy?.tradeCommodities || [];
  const gearInventory = session.gearInventory || [];

  return (
    <section
      data-testid="gear-crafting-section"
      className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-5"
    >
      {/* Header & Effective Stats Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
            <Hammer className="w-4 h-4 text-amber-300" />
            <span>{coherence.labels.forgeSectionTitle}</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {coherence.labels.forgeHeaderSubtitle}
            {coherence.canManageStronghold
              ? ` ${strongholdBonuses.craftingDiscountPercent}%`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <span className="text-slate-200">
            พลังสุทธิ: STR {effective.stats.str} · AGI {effective.stats.agi} · INT {effective.stats.int} · CHA {effective.stats.cha} · LCK {effective.stats.lck}
          </span>
          <button
            type="button"
            onClick={onOpenEconomyTab}
            className="text-xs font-sans text-[var(--nl-secondary)] hover:underline whitespace-nowrap shrink-0"
          >
            {coherence.canManageStronghold
              ? 'อัปเกรดฐาน & ซื้อวัตถุดิบ →'
              : 'ตลาดอุปกรณ์ & ซื้อวัตถุดิบ →'}
          </button>
        </div>
      </div>

      {/* Equipment Slots + Gear Inventory + Party Lineup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 4 Equipment Slots */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-sky-300" />
            <span>ช่องอุปกรณ์ที่สวมใส่อยู่ (4 ช่อง)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(['weapon', 'armor', 'accessory', 'relic'] as EquipmentSlot[]).map((slot) => {
              const item = session.equippedGear?.[slot];
              const bonusParts = item
                ? [
                    item.statBonuses.str ? `STR+${item.statBonuses.str}` : '',
                    item.statBonuses.agi ? `AGI+${item.statBonuses.agi}` : '',
                    item.statBonuses.int ? `INT+${item.statBonuses.int}` : '',
                    item.statBonuses.cha ? `CHA+${item.statBonuses.cha}` : '',
                    item.statBonuses.lck ? `LCK+${item.statBonuses.lck}` : '',
                    item.hpBonus ? `HP+${item.hpBonus}` : '',
                    item.mpBonus ? `MP+${item.mpBonus}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : '';

              return (
                <div
                  key={slot}
                  className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] text-slate-400">{SLOT_LABELS[slot]}</div>
                    {item ? (
                      <>
                        <div className="text-xs font-semibold text-white">{item.name}</div>
                        <div className="text-[11px] font-mono tabular-nums text-emerald-300">
                          {item.rarity} · {bonusParts || item.traitLabel || 'พร้อมใช้งาน'}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500">ว่างอยู่</div>
                    )}
                  </div>
                  {item && (
                    <button
                      type="button"
                      onClick={() => onUnequipGear(slot)}
                      className="self-start rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                    >
                      ถอดเก็บเข้าคลัง
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Gear Stash */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-200 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-amber-300" />
              <span>คลังอุปกรณ์ที่สร้าง/ค้นพบ</span>
            </span>
            <span className="font-mono tabular-nums text-slate-400">{gearInventory.length} ชิ้น</span>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {gearInventory.length === 0 ? (
              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 text-xs text-slate-400">
                {coherence.labels.forgeEmptyStashHint}
              </div>
            ) : (
              gearInventory.map((gear) => (
                <div
                  key={gear.id}
                  className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-white truncate">{gear.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {gear.slot.toUpperCase()} · {gear.rarity}
                      {gear.traitLabel ? ` · ${gear.traitLabel}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEquipGear(gear.id)}
                    className="rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] px-2.5 py-1 text-[11px] font-medium text-white whitespace-nowrap shrink-0"
                  >
                    สวมใส่
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Party Roles */}
        <div className="lg:col-span-3 space-y-2.5">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
            <span>บทบาททีมต่อสู้ (Party)</span>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {partyLineup.map((m) => (
              <div
                key={m.id}
                className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">{m.name}</span>
                  <select
                    aria-label={`บทบาทของ ${m.name}`}
                    value={m.role}
                    onChange={(e) => onChangePartyRole(m.id, e.target.value as PartyRole)}
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/15 px-2 py-1 text-[11px] text-slate-200 focus:outline-none"
                  >
                    {ROLE_OPTIONS.map((ro) => (
                      <option key={ro.id} value={ro.id}>
                        {ro.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-[10px] text-slate-400">{m.bonusTag}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Arcane Forge Recipes */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{coherence.labels.forgeRecipesTitle}</span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            เงินคงเหลือ {session.rpg.gold} {session.economy?.currencyName || 'G'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {recipes.map((recipe) => {
            const check = canCraftRecipe(session, recipe);
            const reqSummary = recipe.requiredCommodities
              .map((req) => {
                const matched = findMatchingCommodity(commodities, req);
                const held = matched?.playerQty || 0;
                return `${matched?.name || req.label} ${held}/${req.qty}`;
              })
              .join(' · ');

            return (
              <div
                key={recipe.id}
                className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{recipe.name}</span>
                    <span className="text-[11px] font-mono tabular-nums text-amber-300 whitespace-nowrap shrink-0">
                      {check.finalGoldCost} {session.economy?.currencyName || 'G'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {recipe.rarity} · Forge Lv.{recipe.requiredForgeLevel}+
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{recipe.description}</p>
                  <div className="text-[11px] font-mono tabular-nums text-sky-300 pt-1">
                    วัตถุดิบ: {reqSummary}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!check.ok}
                  onClick={() => onCraftRecipe(recipe.id)}
                  title={check.ok ? 'คราฟต์ทันที' : check.reason}
                  className={`w-full rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    check.ok
                      ? 'bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-white'
                      : 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {check.ok ? coherence.labels.forgeCraftButtonLabel : check.reason || 'เงื่อนไขยังไม่ครบ'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
