import React, { useMemo, useState } from 'react';
import {
  GitBranch,
  Heart,
  History,
  Lock,
  Network,
  Paintbrush,
  Sparkles,
  Swords,
  Users,
  Volume2,
} from 'lucide-react';
import type {
  AppSettings,
  FamilyNode,
  FamilyRelationType,
  GenderOption,
  SessionState,
  VoiceToneId,
} from '../../types';
import type { RelationshipBondActionType } from '../../utils/relationships/familyTreeEngine';
import { getHeroineArchetypeSpec, getHaremStatusLabelThai, normalizeHaremConfig } from '../../utils/haremEngine';
import { enrichCastMember } from '../../utils/npcSimulation/npcEngine';
import { getRelationshipTier } from '../../utils/storyEngine';
import { resolveSessionCoherence } from '../../utils/coherence/worldCoherenceEngine';
import { VOICE_TONE_OPTIONS, getVoiceToneProfile, normalizeVoiceToneId } from '../../utils/voiceTone';
import { AnimePortrait } from '../AnimePortrait';
import { FamilyTreeCanvas } from './FamilyTreeCanvas';

interface RelationshipsTabViewProps {
  session: SessionState;
  settings: AppSettings;
  portraitImages: Record<string, string>;
  paintingPortraitKey: string | null;
  isBusy: boolean;
  latestNarratorEmotion?: SessionState['protagonistEmotion'];
  primaryCastId?: string | null;
  onSetPortraitImage: (charId: string, dataUrl?: string) => void;
  onAiPaintPortrait: (charId: string) => void;
  onChangeCastVoiceTone: (charId: string, nextTone: VoiceToneId) => void;
  onPreviewVoiceTone: (tone: VoiceToneId, label: string) => void;
  onOpenPrivateChat: (charId: string) => void;
  onSendAction: (actionText: string) => void;
  onFocusHaremCharacter: (charId: string) => void;
  onJoinHarem: (charId: string) => void;
  onEnableHaremInSession: () => void;
  onBondAction: (castId: string, action: RelationshipBondActionType) => void;
  onAddFamilyMember: (input: {
    name: string;
    gender: GenderOption;
    roleTitle: string;
    relationType: FamilyRelationType;
    anchorNodeId: string;
    linkedCastId?: string;
    notes?: string;
  }) => void;
  onLinkFamilyMembers: (
    fromId: string,
    toId: string,
    relationType: FamilyRelationType,
    label?: string,
  ) => void;
  onUpdateFamilyNode: (nodeId: string, patch: Partial<Omit<FamilyNode, 'id'>>) => void;
  onRemoveFamilyNode: (nodeId: string) => void;
  onRemoveFamilyEdge: (edgeId: string) => void;
  onRenameClan: (clanName: string) => void;
  onResolveNpcDrama?: (eventId: string, choiceId: string) => void;
  onQuickProposeMarriage?: (castId: string) => void;
}

const DIMENSION_SPECS = [
  { key: 'trust', label: 'ไว้ใจ', color: '#38bdf8' },
  { key: 'respect', label: 'นับถือ', color: '#818cf8' },
  { key: 'friendship', label: 'มิตรภาพ', color: '#34d399' },
  { key: 'romanticInterest', label: 'โรแมนติก', color: '#fb7185' },
  { key: 'loyalty', label: 'ภักดี', color: '#a78bfa' },
  { key: 'suspicion', label: 'ระแวง', color: '#fbbf24' },
  { key: 'rivalry', label: 'คู่แข่ง', color: '#f97316' },
  { key: 'fear', label: 'ยำเกรง', color: '#94a3b8' },
] as const;

export const RelationshipsTabView: React.FC<RelationshipsTabViewProps> = ({
  session,
  settings,
  portraitImages,
  paintingPortraitKey,
  isBusy,
  latestNarratorEmotion,
  primaryCastId,
  onSetPortraitImage,
  onAiPaintPortrait,
  onChangeCastVoiceTone,
  onPreviewVoiceTone,
  onOpenPrivateChat,
  onSendAction,
  onFocusHaremCharacter,
  onJoinHarem,
  onEnableHaremInSession,
  onBondAction,
  onAddFamilyMember,
  onLinkFamilyMembers,
  onUpdateFamilyNode,
  onRemoveFamilyNode,
  onRemoveFamilyEdge,
  onRenameClan,
  onResolveNpcDrama,
  onQuickProposeMarriage,
}) => {
  const [subView, setSubView] = useState<'family' | 'network' | 'timeline'>('family');
  const [affinityFilterCharId, setAffinityFilterCharId] = useState<string>('all');

  const enrichedCastList = useMemo(
    () =>
      session.cast.map((char) =>
        enrichCastMember(char, {
          mapNodes: session.map?.nodes,
          factions: session.politics?.factions,
          currentNodeId: session.map?.currentNodeId,
          timeOfDay: session.worldClock?.timeOfDay,
        }),
      ),
    [session.cast, session.map?.nodes, session.map?.currentNodeId, session.politics?.factions, session.worldClock?.timeOfDay],
  );

  const familyTree = session.familyTree || {
    clanName: `ตระกูล ${session.world.protagonist.name}`,
    lineageRank: 'สายเลือดตั้งต้น',
    nodes: [
      {
        id: 'fam-protagonist',
        name: session.world.protagonist.name,
        gender: session.world.protagonist.gender,
        roleTitle: session.world.protagonist.role,
        generationTier: 0,
        status: 'alive' as const,
        isProtagonist: true,
        bondStrength: 100,
      },
    ],
    edges: [],
  };

  const recentBusEvents = useMemo(
    () =>
      (session.eventBusLogs || [])
        .filter(
          (log) =>
            log.sourceSystem === 'relationships' ||
            log.sourceSystem === 'family' ||
            log.sourceSystem === 'politics',
        )
        .slice(0, 6),
    [session.eventBusLogs],
  );

  const filteredTimeline = useMemo(
    () =>
      (session.affinityHistory || [])
        .filter(
          (entry) =>
            affinityFilterCharId === 'all' || entry.characterId === affinityFilterCharId,
        )
        .slice()
        .reverse(),
    [session.affinityHistory, affinityFilterCharId],
  );

  const pendingDramas = (session.npcDramaQueue || []).filter((d) => !d.resolved);

  return (
    <div className="space-y-6 py-1">
      {/* Live NPC Drama Queue & Autonomy Status */}
      {(pendingDramas.length > 0 || enrichedCastList.length > 0) && (
        <section
          data-testid="npc-drama-autonomy-panel"
          className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-300" />
              <span>เหตุการณ์ความสัมพันธ์ & ชีวิตประจำวันของตัวละคร (NPC Autonomy & Drama)</span>
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {pendingDramas.length > 0
                ? `${pendingDramas.length} เหตุการณ์รอตัดสินใจ`
                : `ตัวละครกำลังเคลื่อนไหวอิสระ ${enrichedCastList.length} คน`}
            </span>
          </div>

          {pendingDramas.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingDramas.map((drama) => (
                <div
                  key={drama.id}
                  className="rounded-xl bg-[var(--nl-bg)] border border-rose-400/35 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-white">{drama.title}</div>
                    <span className="text-[11px] font-mono text-rose-300 whitespace-nowrap shrink-0">
                      {drama.kind === 'jealousy'
                        ? 'แรงหึงหวง'
                        : drama.kind === 'romance_milestone'
                          ? 'จังหวะหัวใจ'
                          : 'การชิงดี'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{drama.summary}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {drama.choices.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={!onResolveNpcDrama}
                        onClick={() => onResolveNpcDrama?.(drama.id, ch.id)}
                        className="rounded-lg border border-white/15 bg-white/5 hover:bg-[var(--nl-accent)] hover:border-transparent px-2.5 py-1.5 text-[11px] font-medium text-slate-100 transition-colors"
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {enrichedCastList.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {enrichedCastList.slice(0, 6).map((c) => {
                const locName =
                  session.map?.nodes?.find((n) => n.id === c.currentLocationNodeId)?.name?.split('—')[0]?.trim() ||
                  session.location.split('—')[0].trim();
                return (
                  <div
                    key={c.id}
                    className="rounded-lg bg-[var(--nl-bg)] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate">{c.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {locName} · {c.currentActivity || 'สังเกตการณ์'}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-emerald-300 whitespace-nowrap shrink-0">
                      {c.affinity}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Sub-navigation bar inside Relationships tab */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'family', label: 'ผังครอบครัว (Family Tree)', icon: GitBranch },
              { id: 'network', label: `ตัวละคร & สายสัมพันธ์ (${session.cast.length})`, icon: Network },
              { id: 'timeline', label: 'ไทม์ไลน์ความสัมพันธ์', icon: History },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubView(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--nl-accent)] text-white'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-400 font-mono tabular-nums">
          สมาชิกตระกูล {familyTree.nodes.length} · NPC {session.cast.length} · ความจำเหตุการณ์{' '}
          {(session.affinityHistory || []).length}
        </div>
      </div>

      {/* Sub-view 1: Interactive Family Tree */}
      {subView === 'family' && (
        <div className="space-y-5">
          <FamilyTreeCanvas
            tree={familyTree}
            cast={session.cast}
            portraitImages={portraitImages}
            onAddMember={onAddFamilyMember}
            onLinkMembers={onLinkFamilyMembers}
            onUpdateNode={onUpdateFamilyNode}
            onRemoveNode={onRemoveFamilyNode}
            onRemoveEdge={onRemoveFamilyEdge}
            onRenameClan={onRenameClan}
          />

          {/* Quick Relationship Bond Bar + Cross-System Event Bus Ripple Log */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-300" />
                  <span>สรุปเครือข่ายตัวละครใกล้ชิด</span>
                </h3>
                {session.cast.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSubView('network')}
                    className="text-[11px] text-[var(--nl-secondary)] hover:underline whitespace-nowrap"
                  >
                    เปิดมุมมองละเอียดทั้งหมด →
                  </button>
                )}
              </div>
              {enrichedCastList.length === 0 ? (
                <p className="text-xs text-slate-400">
                  ยังไม่มีตัวละครในเครือข่าย — เมื่อคุณพบเจอหรือสนทนากับตัวละครในเรื่อง ระบบจะเชื่อมโยงเข้าสู่หน้านี้โดยอัตโนมัติ
                </p>
              ) : (
                <div className="space-y-2">
                  {enrichedCastList.slice(0, 4).map((member) => (
                    <div
                      key={member.id}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {member.name} · <span className="text-rose-300 font-mono">{member.affinity}%</span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {member.relationshipTier} · {member.opinionAboutPlayer}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onBondAction(member.id, 'heart_to_heart')}
                          className="px-2 py-1 rounded-lg bg-white/5 hover:bg-[var(--nl-accent)] text-[11px] text-slate-200 hover:text-white transition-colors"
                        >
                          เปิดใจคุย
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onBondAction(member.id, 'swear_oath')}
                          className="px-2 py-1 rounded-lg bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/35 text-[11px] text-violet-100 transition-colors"
                        >
                          สาบานผูกพัน
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-4 space-y-3">
              <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>ผลกระทบข้ามระบบล่าสุด (Cross-System Event Bus)</span>
              </h3>
              {recentBusEvents.length === 0 ? (
                <p className="text-xs text-slate-400">
                  ทุกการสานสัมพันธ์ การแต่งงาน/สาบาน การค้าขาย และการเมือง จะส่งแรงกระเพื่อมเชื่อมโยงข้ามระบบอัตโนมัติที่นี่
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {recentBusEvents.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/8 p-2.5 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                        <span>เทิร์น {log.turn} · {log.sourceSystem}</span>
                        <span>{log.timestamp}</span>
                      </div>
                      <div className="text-slate-200 font-medium">{log.summary}</div>
                      <div className="text-[11px] text-sky-300">
                        {log.cascades.join(' · ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Sub-view 2: Deep NPC Network, Multi-Dimensional Gauges, Harem & Cast Directory */}
      {subView === 'network' && (
        <div className="space-y-6">
          {/* Harem Roster & Bond Matrix */}
          {(session.harem?.enabled ||
            session.cast.some((c) => c.haremStatus && c.haremStatus !== 'none')) && (
            <section className="rounded-2xl bg-[var(--nl-surface)] border border-pink-400/35 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Heart className="w-4 h-4 text-pink-400" />
                    <span>Harem Roster & Bond Matrix (เครือข่ายสายสัมพันธ์ฮาเร็ม)</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ความกลมเกลียวของกลุ่ม{' '}
                    <span className="font-mono tabular-nums text-pink-300">
                      {session.harem?.harmony ?? 75}%
                    </span>
                    {' · '}
                    โทน:{' '}
                    {session.harem?.tone === 'adult'
                      ? 'ผู้ใหญ่ 18+'
                      : session.harem?.tone === 'dramatic'
                        ? 'ดราม่า & หึงหวง'
                        : 'โรแมนติกอนิเมะ'}
                    {session.harem?.recentJealousyNote ? ` · ${session.harem.recentJealousyNote}` : ''}
                  </p>
                </div>

                {session.cast.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onSendAction(
                          '*จัดฉากสนทนารวมกลุ่มกับสมาชิกฮาเร็มทั้งหมดและสร้างความกลมเกลียวในทีม*',
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-pink-500/20 hover:bg-pink-500/30 border border-pink-400/45 text-xs font-medium text-pink-100 disabled:opacity-45"
                    >
                      ฉากสนทนารวมกลุ่ม
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onSendAction(
                          '*ใช้เวลาพักแรมและสานสัมพันธ์ยามค่ำคืนกับสมาชิกฮาเร็มอย่างใกล้ชิด*',
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)]/25 hover:bg-[var(--nl-accent)]/40 border border-[var(--nl-accent)]/50 text-xs font-medium text-white disabled:opacity-45"
                    >
                      ฉากสานสัมพันธ์ยามค่ำคืน
                    </button>
                  </div>
                )}
              </div>

              {enrichedCastList.length === 0 ? (
                <p className="text-xs text-slate-400">
                  เริ่มต้นแบบฉายเดี่ยว · สมาชิกฮาเร็มจะค่อยๆ ปรากฏตัวและเปิดใจเข้าร่วมระหว่างการผจญภัย
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {enrichedCastList.map((enrichedMember) => {
                    const archSpec = getHeroineArchetypeSpec(enrichedMember.haremArchetype);
                    const statusLabel = getHaremStatusLabelThai(enrichedMember.haremStatus);
                    const rom = enrichedMember.relationshipDimensions?.romanticInterest ?? 0;
                    const jealousy = enrichedMember.jealousy ?? 0;
                    const isSpotlight = primaryCastId === enrichedMember.id;
                    const canManualInvite =
                      (!enrichedMember.haremStatus ||
                        enrichedMember.haremStatus === 'none' ||
                        enrichedMember.haremStatus === 'candidate') &&
                      enrichedMember.affinity >= 45;

                    return (
                      <div
                        key={`harem-${enrichedMember.id}`}
                        className={`rounded-xl bg-[var(--nl-bg)] border p-3.5 space-y-2.5 ${
                          isSpotlight ? 'border-pink-400/60' : 'border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {enrichedMember.name}{' '}
                              <span className="font-normal text-pink-300">· {statusLabel}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {archSpec ? archSpec.shortLabel : enrichedMember.role} ·{' '}
                              {enrichedMember.mood}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onFocusHaremCharacter(enrichedMember.id)}
                              className={`px-2 py-1 rounded-lg text-[11px] border transition-colors ${
                                isSpotlight
                                  ? 'bg-pink-500/25 border-pink-400 text-white font-medium'
                                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                              }`}
                            >
                              {isSpotlight ? 'กำลังโฟกัส' : 'โฟกัสบนเวที'}
                            </button>
                            {canManualInvite && (
                              <button
                                type="button"
                                onClick={() => onJoinHarem(enrichedMember.id)}
                                className="px-2 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500/35 border border-pink-400/40 text-[11px] text-pink-100"
                              >
                                ชวนเข้าฮาเร็ม
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-[10px] font-mono tabular-nums">
                          <div className="space-y-1">
                            <div className="flex justify-between text-slate-400">
                              <span>Affinity</span>
                              <span className="text-white">{enrichedMember.affinity}%</span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-rose-400 rounded-full"
                                style={{ width: `${enrichedMember.affinity}%` }}
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-slate-400">
                              <span>Romance</span>
                              <span className="text-pink-300">{rom}%</span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-pink-500 rounded-full"
                                style={{ width: `${rom}%` }}
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-slate-400">
                              <span>Jealousy</span>
                              <span className={jealousy >= 60 ? 'text-amber-300' : 'text-slate-300'}>
                                {jealousy}%
                              </span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-amber-400 rounded-full"
                                style={{ width: `${jealousy}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Cast Directory + 8-Dimensional Relationship Gauge + Bond Actions */}
          <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  ความสัมพันธ์เชิงลึก & เครือข่ายตัวละคร (Cast Relationship Matrix)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  ความสนิทสนม ความไว้ใจ ความภักดี ข้อมูลลับ และความสัมพันธ์ระหว่าง NPC ที่ส่งผลต่อเควสและการเมืองอัตโนมัติ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!session.harem?.enabled && (
                  <button
                    type="button"
                    onClick={onEnableHaremInSession}
                    className="px-2.5 py-1 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 border border-pink-400/40 text-[11px] text-pink-200"
                  >
                    + เปิดระบบฮาเร็มระหว่างเล่น
                  </button>
                )}
              </div>
            </div>

            {enrichedCastList.length === 0 ? (
              <p className="text-xs text-slate-400">
                ขณะนี้คุณกำลังเดินทางแบบฉายเดี่ยว ตัวละครใหม่จะถูกสร้างโปรไฟล์และมิติความสัมพันธ์อัตโนมัติเมื่อพบเจอในเนื้อเรื่อง
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {enrichedCastList.map((enrichedChar) => {
                  const aff = typeof enrichedChar.affinity === 'number' ? enrichedChar.affinity : 35;
                  const tier = enrichedChar.relationshipTier || getRelationshipTier(aff);
                  const kp = enrichedChar.knowledgeProfile;
                  const known = new Set(kp?.knownFields || ['name', 'appearance']);
                  const knowledgePct = kp ? kp.knowledgePercent : 22;
                  const barColor =
                    aff >= 80
                      ? '#f43f5e'
                      : aff >= 60
                        ? '#a78bfa'
                        : aff >= 40
                          ? '#38bdf8'
                          : '#94a3b8';
                  const npcEdges = Object.values(enrichedChar.npcRelationships || {});
                  const dims = enrichedChar.relationshipDimensions;
                  const marriageMatch = (session.marriages || []).find(
                    (m) =>
                      m.partnerCastId === enrichedChar.id ||
                      m.partnerName.trim().toLowerCase() === enrichedChar.name.trim().toLowerCase(),
                  );

                  return (
                    <div
                      key={enrichedChar.id}
                      className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3"
                    >
                      <div className="flex items-start gap-3.5">
                        <AnimePortrait
                          size="md"
                          characterId={enrichedChar.id}
                          name={enrichedChar.name}
                          appearance={enrichedChar.appearance}
                          role={known.has('role') ? enrichedChar.role : 'ตัวละครที่เพิ่งพบ'}
                          gender={enrichedChar.gender}
                          mood={enrichedChar.mood}
                          personality={enrichedChar.stance}
                          genre={session.world.genre}
                          voiceTone={enrichedChar.voiceTone}
                          portraitUrl={enrichedChar.portraitUrl}
                          portraitManifest={enrichedChar.portraitManifest}
                          animationProfileId={enrichedChar.animationProfileId}
                          portraitAnimation={settings.portraitAnimation}
                          emotionKey={
                            enrichedChar.currentEmotion ||
                            (enrichedChar.isPrimary ? latestNarratorEmotion : 'neutral')
                          }
                          animatedLoop={settings.animationsEnabled}
                          tension={session.tension}
                          affinity={aff}
                          relationshipTier={tier}
                          isPainting={paintingPortraitKey === enrichedChar.id}
                          onAiPaint={() => onAiPaintPortrait(enrichedChar.id)}
                          customImageUrl={portraitImages[enrichedChar.id]}
                          onUploadImage={(dataUrl) => onSetPortraitImage(enrichedChar.id, dataUrl)}
                          onClearImage={() => onSetPortraitImage(enrichedChar.id, undefined)}
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-sm font-semibold text-white">
                              {enrichedChar.name}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                · {enrichedChar.gender}
                              </span>
                              {known.has('race') && enrichedChar.raceName && (
                                <span className="text-xs font-normal text-emerald-300">
                                  {' '}
                                  · {enrichedChar.raceName}
                                </span>
                              )}
                              {marriageMatch && (
                                <span className="text-xs font-normal text-rose-300">
                                  {' '}
                                  ·{' '}
                                  {marriageMatch.status === 'married'
                                    ? 'คู่สมรสทางการเมือง'
                                    : 'คู่หมั้นทางการเมือง'}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={paintingPortraitKey !== null}
                              onClick={() => onAiPaintPortrait(enrichedChar.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-[var(--nl-accent)] border border-white/10 text-[11px] text-slate-200 hover:text-white disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
                            >
                              <Paintbrush
                                className={`w-3 h-3 ${paintingPortraitKey === enrichedChar.id ? 'animate-spin' : ''}`}
                              />
                              <span>
                                {paintingPortraitKey === enrichedChar.id ? 'กำลังวาด...' : 'วาด AI'}
                              </span>
                            </button>
                          </div>
                          <div className="text-xs text-[var(--nl-secondary)]">
                            {known.has('role') ? (
                              enrichedChar.role
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                <Lock className="w-3 h-3" /> บทบาทแท้จริงยังไม่เปิดเผย
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-amber-300">อารมณ์: {enrichedChar.mood}</span>
                            {enrichedChar.stance && (
                              <span className="text-slate-400">· จุดยืน: {enrichedChar.stance}</span>
                            )}
                            {enrichedChar.familyRelationToPlayer &&
                              enrichedChar.familyRelationToPlayer !== 'none' && (
                                <span className="text-rose-300">
                                  · เครือญาติ ({enrichedChar.familyRelationToPlayer})
                                </span>
                              )}
                          </div>

                          {/* Progressive Knowledge Bar */}
                          <div className="pt-1 space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400">ความเข้าใจในตัวตน (Intel)</span>
                              <span className="font-mono tabular-nums text-sky-300">
                                รู้จัก {knowledgePct}%
                              </span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-sky-400 rounded-full transition-all duration-300"
                                style={{ width: `${knowledgePct}%` }}
                              />
                            </div>
                          </div>

                          {/* Progressive Revealed Details */}
                          <div className="space-y-1 pt-1 text-[11px]">
                            {known.has('traits') &&
                            (kp?.revealedTraits?.length || enrichedChar.personalityTraits?.length) ? (
                              <div className="text-slate-300">
                                นิสัย:{' '}
                                <span className="text-violet-300">
                                  {(kp?.revealedTraits?.length
                                    ? kp.revealedTraits
                                    : enrichedChar.personalityTraits || []
                                  )
                                    .map((tr) =>
                                      typeof tr === 'string'
                                        ? tr
                                        : String((tr as Record<string, unknown>)?.name || (tr as Record<string, unknown>)?.label || ''),
                                    )
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-slate-500">
                                <Lock className="w-3 h-3" /> นิสัยลึกๆ: ยังไม่ทราบ
                              </div>
                            )}

                            {known.has('secret') && (kp?.revealedSecret || enrichedChar.secret) ? (
                              <p className="text-rose-300/90">
                                ความลับ: {kp?.revealedSecret || enrichedChar.secret}
                              </p>
                            ) : (
                              <p className="flex items-center gap-1 text-slate-500">
                                <Lock className="w-3 h-3" /> ความลับเบื้องหลัง: ยังถูกซ่อนไว้
                              </p>
                            )}
                          </div>

                          {/* Voice Tone Control */}
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`โทนเสียงของ ${enrichedChar.name}`}
                              value={normalizeVoiceToneId(enrichedChar.voiceTone)}
                              onChange={(e) =>
                                onChangeCastVoiceTone(enrichedChar.id, e.target.value as VoiceToneId)
                              }
                              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2 py-1 text-xs text-white"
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
                                  normalizeVoiceToneId(enrichedChar.voiceTone),
                                  enrichedChar.name,
                                )
                              }
                              title={getVoiceToneProfile(enrichedChar.voiceTone).description}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 whitespace-nowrap"
                            >
                              <Volume2 className="w-3 h-3 text-[var(--nl-secondary)]" />
                              <span>ฟังเสียง</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Affinity & 8-Dimensional Matrix */}
                      <div className="space-y-2 pt-2 border-t border-white/8">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300">ความสัมพันธ์รวม: {tier}</span>
                          <span className="font-mono tabular-nums text-rose-300">{aff}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${aff}%`, backgroundColor: barColor }}
                          />
                        </div>

                        {dims && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                            {DIMENSION_SPECS.map((dim) => {
                              const val = dims[dim.key] ?? 0;
                              return (
                                <div key={dim.key} className="space-y-0.5 text-[10px] font-mono tabular-nums">
                                  <div className="flex justify-between text-slate-400">
                                    <span>{dim.label}</span>
                                    <span className="text-slate-200">{val}</span>
                                  </div>
                                  <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                                    <div
                                      className="h-full rounded-full"
                                      style={{ width: `${val}%`, backgroundColor: dim.color }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Interactive Bond Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={isBusy || session.rpg.gold < 50}
                          onClick={() => onBondAction(enrichedChar.id, 'gift')}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-[11px] text-amber-200 disabled:opacity-40"
                        >
                          มอบของขวัญ (-50G)
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onBondAction(enrichedChar.id, 'heart_to_heart')}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] text-sky-200 disabled:opacity-40"
                        >
                          เปิดใจสนทนา
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onBondAction(enrichedChar.id, 'spar')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] text-emerald-200 disabled:opacity-40"
                        >
                          <Swords className="w-3 h-3" />
                          <span>ฝึกประลอง</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onBondAction(enrichedChar.id, 'swear_oath')}
                          className="px-2.5 py-1 rounded-lg bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/35 text-[11px] text-violet-100 disabled:opacity-40"
                        >
                          สาบานผูกพัน
                        </button>
                        {resolveSessionCoherence(session).canPoliticalMarriage &&
                          !marriageMatch &&
                          onQuickProposeMarriage && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onQuickProposeMarriage(enrichedChar.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-[11px] text-rose-200 disabled:opacity-40 whitespace-nowrap"
                          >
                            {resolveSessionCoherence(session).labels.relationshipsMarriageCta}
                          </button>
                        )}
                      </div>

                      {/* Living NPC Schedule & Private Chat Shortcut */}
                      <div className="rounded-lg border border-white/10 bg-[var(--nl-surface)] p-2.5 space-y-1.5 text-[11px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-amber-300 font-medium">
                            กิจวัตร: {enrichedChar.currentActivity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenPrivateChat(enrichedChar.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--nl-accent)]/20 hover:bg-[var(--nl-accent)] border border-[var(--nl-accent)]/40 px-2.5 py-1 text-[11px] font-medium text-white transition-colors"
                          >
                            <Heart className="w-3 h-3" />
                            <span>คุยส่วนตัว</span>
                          </button>
                        </div>
                        <div className="text-slate-300">
                          เป้าหมาย: {enrichedChar.goals?.shortTerm} · มุมมอง: {enrichedChar.opinionAboutPlayer}
                        </div>

                        {npcEdges.length > 0 && (
                          <div className="pt-1 border-t border-white/8 text-[11px] text-slate-400 space-y-0.5">
                            <div className="text-slate-500">ความสัมพันธ์กับ NPC อื่น:</div>
                            {npcEdges.slice(0, 3).map((rel) => (
                              <div key={rel.targetCharId}>
                                · กับ {rel.targetName}: {rel.attitude} ({rel.affinity}%) — {rel.summary}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {Array.isArray(enrichedChar.trustNotes) && enrichedChar.trustNotes.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <div className="text-[11px] text-slate-500">ความทรงจำร่วมกัน</div>
                          <ul className="space-y-1">
                            {enrichedChar.trustNotes.slice(-3).map((note, nIdx) => {
                              const noteLabel =
                                typeof note === 'string'
                                  ? note
                                  : String(
                                      (note as Record<string, unknown>)?.summary ||
                                        (note as Record<string, unknown>)?.name ||
                                        '',
                                    );
                              return (
                                <li key={nIdx} className="text-xs text-slate-300">
                                  · {noteLabel}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Sub-view 3: Affinity Progression Log */}
      {subView === 'timeline' && (
        <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#38bdf8]" />
                <span>ประวัติการเปลี่ยนแปลงความสัมพันธ์</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                บันทึกทุกเหตุการณ์และจังหวะที่ความรู้สึกของตัวละครเปลี่ยนแปลงตลอดเรื่อง
              </p>
            </div>

            {session.cast.length > 1 && (
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--nl-bg)] border border-white/10 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setAffinityFilterCharId('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    affinityFilterCharId === 'all'
                      ? 'bg-[var(--nl-accent)] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ทั้งหมด
                </button>
                {session.cast.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setAffinityFilterCharId(c.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      affinityFilterCharId === c.id
                        ? 'bg-[var(--nl-accent)] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredTimeline.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              ยังไม่มีประวัติการเปลี่ยนแปลงความสัมพันธ์ — พูดคุยหรือสานสัมพันธ์ในเนื้อเรื่องเพื่อดูพัฒนาการที่นี่
            </p>
          ) : (
            <div className="divide-y divide-white/8 border-t border-white/8 max-h-[520px] overflow-y-auto pr-1">
              {filteredTimeline.map((entry) => {
                const isPositive = entry.delta > 0;
                const isNegative = entry.delta < 0;
                return (
                  <div
                    key={entry.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-mono tabular-nums text-[#38bdf8]">
                          จังหวะ {entry.turn}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          ARC {entry.arcNumber} EP.{entry.episodeNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-white">{entry.characterName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-300">{entry.tier}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                        {entry.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-start sm:self-center text-xs font-mono tabular-nums">
                      <span
                        className={
                          isPositive
                            ? 'text-emerald-300'
                            : isNegative
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }
                      >
                        {isPositive
                          ? `เพิ่มขึ้น +${entry.delta}%`
                          : isNegative
                            ? `ลดลง ${entry.delta}%`
                            : 'เริ่มต้น'}
                      </span>
                      <span className="text-slate-400">
                        {entry.delta === 0
                          ? `${entry.newAffinity}%`
                          : `${entry.previousAffinity}% → ${entry.newAffinity}%`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
