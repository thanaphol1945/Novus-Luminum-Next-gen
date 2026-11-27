import React, { useState } from 'react';
import {
  Backpack,
  CheckCircle2,
  Circle,
  Paintbrush,
  Trash2,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import type {
  AppSettings,
  EquipmentSlot,
  PartyRole,
  QuestCategory,
  RpgStats,
  SessionState,
  VoiceToneId,
} from '../../types';
import {
  DEFAULT_INVENTORY_SLOTS,
  getRaceDiscoverySourceLabel,
  normalizeQuestEntry,
  normalizeStatMastery,
} from '../../utils/dynamicRpgEngine';
import { getOverallStatRank, getStatRank } from '../../utils/simulationEngine';
import { computeEffectiveStats } from '../../utils/tactical/combatEngine';
import { VOICE_TONE_OPTIONS, normalizeVoiceToneId } from '../../utils/voiceTone';
import { AnimePortrait } from '../AnimePortrait';
import { SystemFusionPanel } from '../SystemFusionPanel';
import { GearAndCraftingSection } from './GearAndCraftingSection';

interface CharacterTabViewProps {
  session: SessionState;
  settings: AppSettings;
  portraitImages: Record<string, string>;
  paintingPortraitKey: string | null;
  heroEvolvedNotice: { role?: string; persona?: string } | null;
  isBusy: boolean;
  onAiPaintProtagonist: () => void;
  onSetProtagonistImage: (dataUrl?: string) => void;
  onChangeProtagonistVoiceTone: (tone: VoiceToneId) => void;
  onPreviewVoiceTone: (tone: VoiceToneId, label: string) => void;
  onAllocateStat: (stat: keyof RpgStats, amount: number) => void;
  onSendSkillAction: (skillName: string) => void;
  onUseInventoryItem: (item: string) => void;
  onDiscardItem: (idx: number) => void;
  onOpenEconomyTab: () => void;
  onOpenAchievementsTab: () => void;
  onToggleDungeonMind: () => void;
  onSelectTitle: (titleId: string) => void;
  onFuseSkills: (skillIdA: string, skillIdB: string) => void;
  onTrainSkill: (skillId: string) => void;
  onEvolveSkill: (skillId: string) => void;
  onEquipGear?: (gearId: string) => void;
  onUnequipGear?: (slot: EquipmentSlot) => void;
  onCraftRecipe?: (recipeId: string) => void;
  onChangePartyRole?: (memberId: string, role: PartyRole) => void;
}

export const CharacterTabView: React.FC<CharacterTabViewProps> = ({
  session,
  settings,
  portraitImages,
  paintingPortraitKey,
  heroEvolvedNotice,
  isBusy,
  onAiPaintProtagonist,
  onSetProtagonistImage,
  onChangeProtagonistVoiceTone,
  onPreviewVoiceTone,
  onAllocateStat,
  onSendSkillAction,
  onUseInventoryItem,
  onDiscardItem,
  onOpenEconomyTab,
  onOpenAchievementsTab,
  onToggleDungeonMind,
  onSelectTitle,
  onFuseSkills,
  onTrainSkill,
  onEvolveSkill,
  onEquipGear,
  onUnequipGear,
  onCraftRecipe,
  onChangePartyRole,
}) => {
  const [questCategoryFilter, setQuestCategoryFilter] = useState<'all' | QuestCategory>('all');
  const effectiveStats = computeEffectiveStats(session);

  const isBlankOrigin = Boolean(session.world?.isStorytellerBlank);
  const showRaceCodex = !isBlankOrigin || (session.races || []).length > 0;
  const showSkills = !isBlankOrigin || session.rpg.skills.length > 0;
  const showInventory = !isBlankOrigin || session.items.length > 0;
  const showQuests = !isBlankOrigin || session.rpg.quests.length > 0;

  return (
    <div className="space-y-6 py-1">
      {/* Protagonist RPG Sheet */}
      <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <AnimePortrait
              size="lg"
              characterId="protagonist"
              name={session.world.protagonist.name}
              appearance={session.world.protagonist.appearance}
              role={session.world.protagonist.role}
              gender={session.world.protagonist.gender}
              mood={session.world.protagonist.persona}
              personality={session.world.protagonist.persona}
              genre={session.world.genre}
              voiceTone={session.world.protagonist.voiceTone}
              portraitUrl={session.world.protagonist.portraitUrl}
              portraitManifest={session.world.protagonist.portraitManifest}
              animationProfileId={session.world.protagonist.animationProfileId}
              portraitAnimation={settings.portraitAnimation}
              emotionKey={session.protagonistEmotion || 'neutral'}
              animatedLoop={settings.animationsEnabled}
              isPainting={paintingPortraitKey === 'protagonist'}
              onAiPaint={onAiPaintProtagonist}
              customImageUrl={portraitImages['protagonist']}
              onUploadImage={(dataUrl) => onSetProtagonistImage(dataUrl)}
              onClearImage={() => onSetProtagonistImage(undefined)}
            />
            <div className="flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-white">
                  {session.world.protagonist.name}
                </h2>
                <span className="text-xs text-slate-400">
                  · {session.world.protagonist.gender}
                </span>
                <span className="text-xs text-emerald-300">
                  · {session.world.protagonist.raceName || 'Human (มนุษย์)'}
                </span>
                <span className="text-xs font-mono tabular-nums text-[var(--nl-secondary)]">
                  · LV.{session.rpg.level}
                </span>
                <span
                  className="text-xs font-mono font-bold"
                  style={{ color: getOverallStatRank(session.rpg.stats).color }}
                >
                  · Rank {getOverallStatRank(session.rpg.stats).rank} (Uncap)
                </span>
                {heroEvolvedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-300">
                    · <TrendingUp className="w-3.5 h-3.5" /> พัฒนาตัวตนแล้ว
                  </span>
                )}
              </div>
              <p className="text-sm text-violet-300">{session.world.protagonist.role}</p>
              <p className="text-xs text-slate-400">
                รูปลักษณ์: {session.world.protagonist.appearance || 'ตามเนื้อเรื่อง'}
              </p>
              <p className="text-xs text-slate-400">
                นิสัยที่ก่อตัว:{' '}
                {session.world.protagonist.personalityProfile?.summary ||
                  session.world.protagonist.persona}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <label htmlFor="protagonist-voice-tone" className="text-xs text-slate-400">
                  โทนเสียงพูด:
                </label>
                <select
                  id="protagonist-voice-tone"
                  aria-label={`โทนเสียงของ ${session.world.protagonist.name}`}
                  value={normalizeVoiceToneId(session.world.protagonist.voiceTone)}
                  onChange={(e) =>
                    onChangeProtagonistVoiceTone(e.target.value as VoiceToneId)
                  }
                  className="rounded-lg bg-[var(--nl-bg)] border border-white/15 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[var(--nl-secondary)]"
                >
                  {VOICE_TONE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onPreviewVoiceTone(
                      normalizeVoiceToneId(session.world.protagonist.voiceTone),
                      session.world.protagonist.name,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 text-xs text-slate-200 whitespace-nowrap transition-colors"
                >
                  <Volume2 className="w-3 h-3 text-[var(--nl-secondary)]" />
                  <span>ฟังตัวอย่าง</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2 self-start sm:self-center">
            <button
              type="button"
              disabled={paintingPortraitKey !== null}
              onClick={onAiPaintProtagonist}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
            >
              <Paintbrush
                className={`w-3.5 h-3.5 ${paintingPortraitKey === 'protagonist' ? 'animate-spin' : ''}`}
              />
              <span>
                {paintingPortraitKey === 'protagonist' ? 'กำลังวาดภาพ...' : 'วาดโปรไฟล์อนิเมะ AI'}
              </span>
            </button>
            <p className="text-[11px] text-slate-400 sm:text-right max-w-[230px]">
              ฟื้นฟู HP/MP ผ่านการตัดสินใจในแชท (นอนพัก, ทำสมาธิ, ดื่มน้ำยา, เวทย์รักษา)
            </p>
          </div>
        </div>

        {/* Vitals & Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">HP</span>
              <span className="font-mono tabular-nums text-emerald-300">
                {session.rpg.hp} / {session.rpg.maxHp}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full"
                style={{
                  width: `${Math.round((session.rpg.hp / Math.max(1, session.rpg.maxHp)) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">MP</span>
              <span className="font-mono tabular-nums text-sky-300">
                {session.rpg.mp} / {session.rpg.maxMp}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full"
                style={{
                  width: `${Math.round((session.rpg.mp / Math.max(1, session.rpg.maxMp)) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">XP</span>
              <span className="font-mono tabular-nums text-amber-300">
                {session.rpg.xp} / {session.rpg.xpToNext}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full"
                style={{
                  width: `${Math.round((session.rpg.xp / Math.max(1, session.rpg.xpToNext)) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>

        {(session.rpg.unspentPoints || 0) > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/35 text-amber-200">
            <span>
              แต้มจาก Level Up! อัปเกรดสเตตัสได้ไม่จำกัด (+1 / +5 / +10) ควบคู่กับ Stat Mastery จากการใช้งานจริง
            </span>
            <span className="font-mono tabular-nums font-semibold">
              คงเหลือ {session.rpg.unspentPoints} แต้ม
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
          {(
            [
              ['str', 'STR', session.rpg.stats.str],
              ['agi', 'AGI', session.rpg.stats.agi],
              ['int', 'INT', session.rpg.stats.int],
              ['cha', 'CHA', session.rpg.stats.cha],
              ['lck', 'LCK', session.rpg.stats.lck],
            ] as const
          ).map(([statKey, label, val]) => {
            const unspent = session.rpg.unspentPoints || 0;
            const mastery = normalizeStatMastery(session.rpg.statMastery)[statKey];
            return (
              <div
                key={label}
                className="rounded-xl bg-[var(--nl-bg)] border border-white/10 py-2.5 px-2.5 text-center space-y-1.5"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-mono text-slate-400">
                  <span>{label}</span>
                  <span>·</span>
                  <span className="text-[var(--nl-secondary)]">
                    {getStatRank(effectiveStats.stats[statKey])}
                  </span>
                </div>
                <div className="text-base font-semibold font-mono tabular-nums text-white">
                  {effectiveStats.stats[statKey]}
                  {effectiveStats.stats[statKey] > val && (
                    <span className="ml-1 text-[11px] text-emerald-300">
                      (+{effectiveStats.stats[statKey] - val})
                    </span>
                  )}
                </div>
                <div className="space-y-1 text-left pt-0.5">
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                    <span>ฝึกฝน</span>
                    <span className="text-sky-300">{mastery.progress}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 rounded-full transition-all duration-300"
                      style={{ width: `${mastery.progress}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-slate-500 text-center">
                    ใช้ {mastery.totalUses} ครั้ง
                  </div>
                  {mastery.lastReason && (
                    <div
                      className="text-[10px] text-slate-400 truncate text-center"
                      title={mastery.lastReason}
                    >
                      {mastery.lastReason}
                    </div>
                  )}
                </div>
                {unspent > 0 && (
                  <div className="flex items-center justify-center gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onAllocateStat(statKey, 1)}
                      className="flex-1 py-1 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-[11px] font-mono font-medium text-white transition-colors"
                    >
                      +1
                    </button>
                    {unspent >= 5 && (
                      <button
                        type="button"
                        onClick={() => onAllocateStat(statKey, 5)}
                        className="px-1.5 py-1 rounded-lg bg-white/10 hover:bg-[var(--nl-accent)] text-[11px] font-mono text-slate-200 transition-colors"
                      >
                        +5
                      </button>
                    )}
                    {unspent >= 10 && (
                      <button
                        type="button"
                        onClick={() => onAllocateStat(statKey, 10)}
                        className="px-1.5 py-1 rounded-lg bg-white/10 hover:bg-[var(--nl-accent)] text-[11px] font-mono text-slate-200 transition-colors"
                      >
                        +10
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Dynamic Personality & Race Codex */}
        <div
          className={`grid grid-cols-1 ${showRaceCodex ? 'lg:grid-cols-2' : ''} gap-4 pt-3 border-t border-white/10`}
        >
          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-white">
                นิสัยที่ก่อตัวจากการกระทำ (Dynamic Personality)
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-violet-300">
                {(session.world.protagonist.personalityProfile?.traits || []).length} ลักษณะ
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {session.world.protagonist.personalityProfile?.summary ||
                session.world.protagonist.persona}
            </p>
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {(
                [
                  ['bold', 'กล้าลุย'],
                  ['cautious', 'รอบคอบ'],
                  ['empathetic', 'เห็นใจ'],
                  ['cunning', 'เจ้าแผนการ'],
                  ['curious', 'อยากรู้'],
                ] as const
              ).map(([tKey, tLabel]) => {
                const tVal =
                  session.world.protagonist.personalityProfile?.tendencies?.[tKey] ?? 50;
                return (
                  <div key={tKey} className="space-y-1 text-center">
                    <div className="text-[10px] text-slate-400 truncate">{tLabel}</div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-violet-400 rounded-full transition-all duration-300"
                        style={{ width: `${tVal}%` }}
                      />
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-300">
                      {tVal}
                    </div>
                  </div>
                );
              })}
            </div>
            {(session.world.protagonist.personalityProfile?.traits || []).length === 0 ? (
              <p className="text-[11px] text-slate-500">
                ยังไม่มีลักษณะนิสัยตายตัว — ระบบจะค่อยๆ สะสมนิสัยจากการตัดสินใจและการพูดคุยในแชท
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {(session.world.protagonist.personalityProfile?.traits || []).map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/8 px-3 py-2 space-y-0.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{tr.label}</span>
                      <span className="font-mono tabular-nums text-violet-300">
                        {tr.intensity}% · จังหวะ {tr.lastUpdatedTurn}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{tr.sourceDecision}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showRaceCodex && (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">
                  สารานุกรมเผ่าพันธุ์ที่รู้จัก (Race Codex)
                </h3>
                <span className="text-[11px] font-mono tabular-nums text-emerald-300">
                  {(session.races || []).length} เผ่าพันธุ์
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                เผ่าพันธุ์ใหม่จะเพิ่มขึ้นแบบ Dynamic เมื่อได้ยินเรื่องเล่า อ่านตำรา ศึกษาโบราณวัตถุ หรือพบเจอด้วยตนเอง
              </p>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(session.races || []).map((race) => (
                  <div
                    key={race.id}
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/8 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white">{race.name}</span>
                      <span className="font-mono tabular-nums text-[11px] text-emerald-300">
                        ระดับความรู้ {race.knowledgeDepth}/3
                      </span>
                    </div>
                    <div className="text-[11px] text-sky-300">
                      แหล่งที่มา: {getRaceDiscoverySourceLabel(race.discoverySource)} ·{' '}
                      {race.discoveryDetail}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{race.summary}</p>
                    <div className="text-[11px] text-amber-200/90">
                      จุดเด่น: {race.racialBonuses}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      วัฒนธรรม: {race.culturalNotes}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Skills, Items, Quests */}
        {(showSkills || showInventory || showQuests) && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-3 border-t border-white/10">
            {showSkills && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-300">สกิล (คลิกเพื่อใช้งาน)</h3>
                <div className="space-y-2">
                  {session.rpg.skills.map((skill) => (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => onSendSkillAction(skill.name)}
                      className="w-full text-left rounded-xl bg-[var(--nl-bg)] hover:bg-white/5 border border-white/10 p-3 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2 text-xs font-semibold text-white">
                        <span className="leading-snug">{skill.name}</span>
                        <span className="font-mono tabular-nums text-sky-300 shrink-0 whitespace-nowrap">
                          <span className="text-amber-300 mr-1.5">
                            {skill.evolutionStage || skill.tier || 'Basic'} · M.Lv.
                            {skill.masteryLevel || 1} ·
                          </span>
                          {skill.mpCost} MP
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{skill.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showInventory && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Backpack className="w-3.5 h-3.5 text-amber-300" />
                    <span>สัมภาระ</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      ({session.items.length}/
                      {session.rpg.maxInventorySlots || DEFAULT_INVENTORY_SLOTS})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenEconomyTab}
                    className="text-[11px] text-[var(--nl-secondary)] hover:underline whitespace-nowrap shrink-0"
                  >
                    ซื้อกระเป๋าเพิ่มช่อง →
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  กระเป๋าปัจจุบัน: {session.rpg.equippedBagName || 'กระเป๋าผ้าเริ่มต้น'}
                </p>
                <div className="space-y-1.5">
                  {session.items.length === 0 ? (
                    <p className="text-xs text-slate-500">ไม่มีไอเทมในกระเป๋า</p>
                  ) : (
                    session.items.map((item, idx) => {
                      const itemObj =
                        item && typeof item === 'object'
                          ? (item as unknown as Record<string, unknown>)
                          : null;
                      const itemLabel =
                        typeof item === 'string'
                          ? item
                          : String(
                              itemObj?.name ||
                                itemObj?.title ||
                                itemObj?.label ||
                                'ไอเทมลึกลับ',
                            );
                      const itemTooltip =
                        typeof itemObj?.description === 'string' && itemObj.description.trim()
                          ? `${itemLabel}${typeof itemObj.rarity === 'string' ? ` (${itemObj.rarity})` : ''} — ${itemObj.description}`
                          : itemLabel;
                      return (
                        <div
                          key={`${itemLabel}-${idx}`}
                          title={itemTooltip}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--nl-bg)] border border-white/10 px-3 py-2 text-xs text-slate-200"
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onUseInventoryItem(itemLabel)}
                            className="flex-1 text-left truncate hover:text-[var(--nl-secondary)] disabled:opacity-50 transition-colors"
                          >
                            {itemLabel}
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onUseInventoryItem(itemLabel)}
                              className="px-2 py-0.5 rounded bg-white/8 hover:bg-[var(--nl-accent)] text-[11px] text-[var(--nl-secondary)] hover:text-white disabled:opacity-50 whitespace-nowrap transition-colors"
                            >
                              ใช้
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onDiscardItem(idx)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 disabled:opacity-50 transition-colors"
                              title={`ทิ้ง ${itemLabel}`}
                              aria-label={`ทิ้ง ${itemLabel}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {showQuests && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    เควสและเป้าหมาย ({session.rpg.quests.length})
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      ['all', 'ทั้งหมด'],
                      ['personal', 'ส่วนตัว'],
                      ['npc_request', 'คำขอตัวละคร'],
                      ['world_event', 'เหตุการณ์โลก'],
                    ] as const
                  ).map(([catKey, catLabel]) => (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => setQuestCategoryFilter(catKey)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                        questCategoryFilter === catKey
                          ? 'bg-[var(--nl-accent)] text-white'
                          : 'bg-[var(--nl-bg)] text-slate-400 hover:text-slate-200 border border-white/10'
                      }`}
                    >
                      {catLabel}
                    </button>
                  ))}
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {session.rpg.quests
                    .filter(
                      (q) =>
                        questCategoryFilter === 'all' ||
                        (q.category || 'personal') === questCategoryFilter,
                    )
                    .map((q) => {
                      const normQ = normalizeQuestEntry(q, session.turn);
                      const catName =
                        normQ.category === 'npc_request'
                          ? 'คำขอตัวละคร'
                          : normQ.category === 'world_event'
                            ? 'เหตุการณ์โลก'
                            : 'เป้าหมายส่วนตัว';
                      return (
                        <div
                          key={normQ.id}
                          className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 text-xs space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5 min-w-0">
                              <div className="text-[11px] text-slate-400">
                                {catName}
                                {normQ.giverNpcName ? ` · จาก ${normQ.giverNpcName}` : ''}
                              </div>
                              <div
                                className={`font-semibold ${
                                  normQ.status === 'completed'
                                    ? 'line-through text-slate-400'
                                    : normQ.status === 'failed'
                                      ? 'text-rose-400'
                                      : 'text-white'
                                }`}
                              >
                                {normQ.title}
                              </div>
                            </div>
                            <span
                              className={`font-mono tabular-nums text-[11px] shrink-0 whitespace-nowrap ${
                                normQ.status === 'completed'
                                  ? 'text-emerald-400'
                                  : normQ.status === 'failed'
                                    ? 'text-rose-400'
                                    : 'text-amber-300'
                              }`}
                            >
                              {normQ.status === 'completed'
                                ? 'สำเร็จ 100%'
                                : normQ.status === 'failed'
                                  ? 'ล้มเหลว'
                                  : `${normQ.progressPercent ?? 0}%`}
                            </span>
                          </div>

                          {normQ.description && (
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {normQ.description}
                            </p>
                          )}

                          <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                normQ.status === 'completed'
                                  ? 'bg-emerald-400'
                                  : normQ.status === 'failed'
                                    ? 'bg-rose-500'
                                    : 'bg-amber-400'
                              }`}
                              style={{ width: `${normQ.progressPercent ?? 0}%` }}
                            />
                          </div>

                          {normQ.milestones && normQ.milestones.length > 0 && (
                            <ul className="space-y-1 pt-0.5">
                              {normQ.milestones.map((ms) => (
                                <li
                                  key={ms.id}
                                  className={`flex items-start gap-1.5 text-[11px] ${
                                    ms.done ? 'text-emerald-300 line-through' : 'text-slate-300'
                                  }`}
                                >
                                  {ms.done ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                                  ) : (
                                    <Circle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500" />
                                  )}
                                  <span>{ms.label}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {normQ.rewardSummary && (
                            <div className="text-[11px] text-sky-300">
                              รางวัล: {normQ.rewardSummary}
                            </div>
                          )}
                          {normQ.lastUpdateNote && (
                            <div className="text-[11px] text-slate-400 border-t border-white/8 pt-1">
                              อัปเดตล่าสุด: {normQ.lastUpdateNote}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {onEquipGear && onUnequipGear && onCraftRecipe && onChangePartyRole && (
        <GearAndCraftingSection
          session={session}
          onEquipGear={onEquipGear}
          onUnequipGear={onUnequipGear}
          onCraftRecipe={onCraftRecipe}
          onChangePartyRole={onChangePartyRole}
          onOpenEconomyTab={onOpenEconomyTab}
        />
      )}

      <SystemFusionPanel
        session={session}
        dungeonMindEnabled={settings.dungeonMindEnabled}
        onToggleDungeonMind={onToggleDungeonMind}
        onSelectTitle={onSelectTitle}
        onFuseSkills={onFuseSkills}
        onTrainSkill={onTrainSkill}
        onEvolveSkill={onEvolveSkill}
        onOpenAchievements={onOpenAchievementsTab}
      />
    </div>
  );
};
