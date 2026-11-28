import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Calendar,
  Compass,
  Eye,
  Gift,
  Heart,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimePortrait } from './AnimePortrait';
import type { CastMember, CharacterChatMessage, SessionState } from '../types';
import type { PortraitAnimationSettings } from '../utils/portraitAnimation/types';
import { EMOTION_PROFILES } from '../data/presets';
import { getHaremStatusLabelThai, getHeroineArchetypeSpec } from '../utils/haremEngine';
import { enrichCastMember } from '../utils/npcSimulation/npcEngine';
import {
  buildCharacterQuickStarters,
  type PrivateChatSpecialAction,
} from '../utils/characterModeEngine';

interface CharacterModeViewProps {
  session: SessionState;
  portraitImages?: Record<string, string>;
  animationsEnabled?: boolean;
  portraitAnimationSettings?: PortraitAnimationSettings;
  selectedCharacterId: string | null;
  onSelectCharacter: (charId: string) => void;
  onSendMessage: (characterId: string, text: string) => Promise<void>;
  onSpecialAction?: (
    characterId: string,
    action: PrivateChatSpecialAction,
    itemName?: string,
  ) => void;
  onRetryLast?: (characterId: string) => Promise<void> | void;
  onRewindLast?: (characterId: string) => void;
  onClearThread?: (characterId: string) => void;
  onSpeakMessage?: (character: CastMember, msg: CharacterChatMessage) => void;
  speakingMsgId?: string | null;
  onAiPaintPortrait?: (charId: string) => void;
  onUploadPortrait?: (charId: string, dataUrl: string) => void;
  onClearPortrait?: (charId: string) => void;
  paintingPortraitKey?: string | null;
  chatError?: string | null;
  onDismissError?: () => void;
  isSending: boolean;
  onBackToStory: () => void;
}

export const CharacterModeView: React.FC<CharacterModeViewProps> = ({
  session,
  portraitImages = {},
  animationsEnabled = true,
  portraitAnimationSettings,
  selectedCharacterId,
  onSelectCharacter,
  onSendMessage,
  onSpecialAction,
  onRetryLast,
  onRewindLast,
  onClearThread,
  onSpeakMessage,
  speakingMsgId = null,
  onAiPaintPortrait,
  onUploadPortrait,
  onClearPortrait,
  paintingPortraitKey = null,
  chatError = null,
  onDismissError,
  isSending,
  onBackToStory,
}) => {
  const [draft, setDraft] = useState('');
  const [selectedGift, setSelectedGift] = useState<string>(session.items?.[0] || '');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const castList = session.cast || [];
  const activeChar: CastMember | undefined =
    castList.find((c) => c.id === selectedCharacterId) || castList[0];

  const activeThreadLen = activeChar ? (session.characterChats?.[activeChar.id] || []).length : 0;

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [activeChar?.id, activeThreadLen, isSending]);

  if (!activeChar) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#111521] p-6 text-center">
        <MessageCircle className="mx-auto h-8 w-8 text-slate-500" />
        <h3 className="mt-2 text-sm font-bold text-white">ยังไม่มีตัวละครในเซสชันนี้</h3>
        <p className="mt-1 text-xs text-slate-400">
          เล่นใน Story Mode เพื่อพบเจอ NPC ใหม่ หรือเริ่มเรื่องที่มีคู่บทบาทก่อนเข้าสู่ Character Mode
        </p>
        <button
          type="button"
          onClick={onBackToStory}
          className="mt-4 min-h-[40px] rounded-xl bg-[#7c5cff] px-4 py-2 text-xs font-semibold text-white"
        >
          กลับไป Story Mode
        </button>
      </div>
    );
  }

  const enriched = enrichCastMember(activeChar, {
    mapNodes: session.map?.nodes,
    factions: session.politics?.factions,
    currentNodeId: session.map?.currentNodeId,
    timeOfDay: session.worldClock?.timeOfDay,
  });
  const thread: CharacterChatMessage[] = session.characterChats?.[enriched.id] || [];
  const dims = enriched.relationshipDimensions!;
  const emoProfile = EMOTION_PROFILES[enriched.currentEmotion || 'neutral'] || EMOTION_PROFILES.neutral;
  const quickPrompts = buildCharacterQuickStarters(enriched, session);
  const hasPlayerTurnInThread = thread.some((m) => m.sender === 'player');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || isSending) return;
    setDraft('');
    await onSendMessage(enriched.id, clean);
  };

  const dimensionItems: Array<{ key: keyof typeof dims; label: string; color: string }> = [
    { key: 'trust', label: 'ความไว้ใจ', color: 'bg-sky-400' },
    { key: 'friendship', label: 'มิตรภาพ', color: 'bg-emerald-400' },
    { key: 'respect', label: 'ความนับถือ', color: 'bg-indigo-400' },
    { key: 'loyalty', label: 'ความภักดี', color: 'bg-violet-400' },
    { key: 'romanticInterest', label: 'ความหวั่นไหว', color: 'bg-pink-400' },
    { key: 'suspicion', label: 'ความระแวง', color: 'bg-amber-400' },
    { key: 'rivalry', label: 'การชิงดีชิงเด่น', color: 'bg-orange-400' },
    { key: 'fear', label: 'ความเกรงกลัว', color: 'bg-rose-400' },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
      {/* Left: Character selector & Living NPC sheet */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#111521] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
            <UserCheck className="h-4 w-4 text-[#7c5cff]" />
            Character Mode (คุยตัวต่อตัว)
          </h3>
          <button
            type="button"
            onClick={onBackToStory}
            className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            กลับ Story
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {castList.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCharacter(c.id)}
              className={`min-h-[36px] rounded-xl px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                c.id === enriched.id
                  ? 'bg-[#7c5cff] text-white shadow'
                  : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-2.5">
          <div className="shrink-0">
            <AnimePortrait
              size="md"
              characterId={enriched.id}
              name={enriched.name}
              role={enriched.role}
              gender={enriched.gender}
              appearance={enriched.appearance}
              mood={enriched.mood}
              personality={enriched.stance}
              emotionKey={enriched.currentEmotion || 'neutral'}
              genre={session.world.genre}
              voiceTone={enriched.voiceTone}
              portraitUrl={enriched.portraitUrl}
              portraitManifest={enriched.portraitManifest}
              animationProfileId={enriched.animationProfileId}
              portraitAnimation={portraitAnimationSettings}
              customImageUrl={portraitImages[enriched.id]}
              animatedLoop={animationsEnabled}
              isSpeaking={Boolean(speakingMsgId && thread.some((m) => m.id === speakingMsgId))}
              isThinking={isSending}
              isPainting={paintingPortraitKey === enriched.id}
              onAiPaint={onAiPaintPortrait ? () => onAiPaintPortrait(enriched.id) : undefined}
              onUploadImage={onUploadPortrait ? (url) => onUploadPortrait(enriched.id, url) : undefined}
              onClearImage={onClearPortrait ? () => onClearPortrait(enriched.id) : undefined}
              tension={session.tension}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-bold text-white">{enriched.name}</p>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] shrink-0 ${emoProfile.badgeClass}`}>
                {emoProfile.label}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">{enriched.role}</p>
            <p className="mt-1 text-[11px] font-mono tabular-nums text-emerald-300">
              {enriched.relationshipTier} ({enriched.affinity}%)
            </p>
            {(enriched.haremStatus && enriched.haremStatus !== 'none') || enriched.haremArchetype ? (
              <p className="mt-0.5 text-[11px] text-pink-300">
                {getHaremStatusLabelThai(enriched.haremStatus)}
                {enriched.haremArchetype
                  ? ` · ${getHeroineArchetypeSpec(enriched.haremArchetype)?.shortLabel || enriched.haremArchetype}`
                  : ''}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-black/20 p-2.5 text-[11px]">
          <div className="flex items-start gap-1.5 text-slate-300">
            <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              <strong className="text-white">กำลังทำ:</strong> {enriched.currentActivity}
            </span>
          </div>
          <div className="flex items-start gap-1.5 text-slate-300">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
            <span>
              <strong className="text-white">เป้าหมาย:</strong> {enriched.goals?.shortTerm}
            </span>
          </div>
          <div className="flex items-start gap-1.5 text-slate-300">
            <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-300" />
            <span>
              <strong className="text-white">มุมมองต่อคุณ:</strong> {enriched.opinionAboutPlayer}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 rounded-xl border border-white/10 bg-black/20 p-2.5">
          <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-200">
            <Shield className="h-3.5 w-3.5 text-[#7c5cff]" />
            มิติความสัมพันธ์เชิงลึก
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {dimensionItems.map((item) => (
              <div key={item.key}>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>{item.label}</span>
                  <span className="font-mono tabular-nums text-slate-200">{dims[item.key]}</span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{ width: `${Math.min(100, Math.max(0, dims[item.key]))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {((enriched.jealousy ?? 0) > 0 || (enriched.haremStatus && enriched.haremStatus !== 'none')) && (
            <div className="pt-1">
              <div className="flex justify-between text-[10px] text-pink-300">
                <span>ความหึงหวง (Jealousy)</span>
                <span className="font-mono tabular-nums text-pink-200">{enriched.jealousy ?? 0}</span>
              </div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, enriched.jealousy ?? 0))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-black/20 p-2.5">
          <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-200">
            <Brain className="h-3.5 w-3.5 text-teal-300" />
            ความทรงจำของ {enriched.name} ({(enriched.characterMemories || []).length})
          </p>
          <ul className="mt-1.5 max-h-32 space-y-1 overflow-y-auto text-[11px] text-slate-300">
            {(enriched.characterMemories || []).slice(-5).reverse().map((m) => (
              <li key={m.id} className="rounded bg-white/5 px-2 py-1">
                <span className="mr-1 text-[10px] text-amber-300">
                  [{m.factStatus === 'rumor' ? 'ข่าวลือ' : 'ความจริง'}]
                </span>
                {m.summary}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right: Direct Conversation Stream */}
      <div className="flex min-h-[460px] max-h-[76vh] flex-col rounded-2xl border border-white/10 bg-[#111521]">
        <div className="border-b border-white/10 px-4 py-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-white">
                บทสนทนาส่วนตัวกับ {enriched.name}
              </p>
              <p className="text-[11px] text-slate-400">
                ความทรงจำ เบาะแส และค่าความสัมพันธ์ที่เปลี่ยนในห้องนี้จะเชื่อมกลับเข้าสู่ Story Mode ทันที
              </p>
            </div>

            {thread.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {onRetryLast && hasPlayerTurnInThread && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => void onRetryLast(enriched.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-2 py-1 text-[11px] text-slate-200 whitespace-nowrap disabled:opacity-40"
                    title="ให้ตัวละครตอบประโยคล่าสุดใหม่อีกครั้ง"
                  >
                    <RefreshCw className={`h-3 w-3 ${isSending ? 'animate-spin' : ''}`} />
                    <span>ตอบใหม่</span>
                  </button>
                )}
                {onRewindLast && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => onRewindLast(enriched.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-2 py-1 text-[11px] text-slate-200 whitespace-nowrap disabled:opacity-40"
                    title="ย้อนบทสนทนาล่าสุด 1 รอบ"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>ย้อนรอบ</span>
                  </button>
                )}
                {onClearThread && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => onClearThread(enriched.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/25 bg-rose-500/10 hover:bg-rose-500/20 px-2 py-1 text-[11px] text-rose-200 whitespace-nowrap disabled:opacity-40"
                    title="ล้างประวัติห้องแชทนี้"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>ล้างแชท</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {onSpecialAction && (
            <div className="flex flex-wrap items-center gap-2">
              {session.items.length > 0 && (
                <select
                  aria-label="เลือกไอเทมมอบเป็นของขวัญ"
                  value={session.items.includes(selectedGift) ? selectedGift : session.items[0]}
                  onChange={(e) => setSelectedGift(e.target.value)}
                  className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-[11px] text-slate-200 max-w-[170px]"
                >
                  {session.items.map((item, idx) => (
                    <option key={`${item}-${idx}`} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={isSending || session.items.length === 0}
                onClick={() =>
                  onSpecialAction(
                    enriched.id,
                    'gift_item',
                    session.items.includes(selectedGift) ? selectedGift : session.items[0],
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-pink-400/35 bg-pink-500/15 hover:bg-pink-500/25 px-2.5 py-1.5 text-[11px] font-medium text-pink-200 whitespace-nowrap shrink-0 disabled:opacity-40 transition-colors"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{session.items.length > 0 ? 'มอบของขวัญ' : 'ไม่มีของขวัญ'}</span>
              </button>

              <button
                type="button"
                disabled={isSending}
                onClick={() => onSpecialAction(enriched.id, 'probe_secret')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 whitespace-nowrap shrink-0 disabled:opacity-40 transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>สืบหาความลับ</span>
              </button>

              <button
                type="button"
                disabled={isSending}
                onClick={() => onSpecialAction(enriched.id, 'coordinate_favor')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 whitespace-nowrap shrink-0 disabled:opacity-40 transition-colors"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>ขอแรงเครือข่าย & เปิดแผนที่</span>
              </button>
            </div>
          )}
        </div>

        <div ref={scrollContainerRef} className="flex-1 space-y-3 overflow-y-auto p-4">
          {thread.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-5 text-center text-xs text-slate-400">
              เริ่มพูดคุยกับ {enriched.name} ได้เลย ระบบ AI พร้อมโต้ตอบและบันทึกความสัมพันธ์แบบเรียลไทม์
            </div>
          ) : (
            thread.map((msg) => {
              const isSpeakingThis = speakingMsgId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'player' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === 'player'
                        ? 'bg-[#7c5cff] text-white'
                        : 'border border-white/10 bg-white/5 text-slate-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-500">
                    <span>
                      {msg.sender === 'player' ? session.world.protagonist.name : enriched.name} ·{' '}
                      {msg.worldTime}
                      {msg.memoryCreated ? ' · บันทึกความจำใหม่แล้ว' : ''}
                    </span>
                    {msg.sender === 'npc' && onSpeakMessage && (
                      <button
                        type="button"
                        onClick={() => onSpeakMessage(enriched, msg)}
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors ${
                          isSpeakingThis
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'text-slate-400 hover:bg-white/10 hover:text-white'
                        }`}
                        title={isSpeakingThis ? 'หยุดเสียงพากย์' : 'ฟังเสียงพากย์ไทย'}
                      >
                        {isSpeakingThis ? (
                          <VolumeX className="h-3 w-3" />
                        ) : (
                          <Volume2 className="h-3 w-3" />
                        )}
                        <span>{isSpeakingThis ? 'หยุด' : 'ฟัง'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-white/10 p-3 space-y-2">
          {chatError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-[11px] text-rose-100">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span className="truncate">{chatError}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onRetryLast && hasPlayerTurnInThread && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => void onRetryLast(enriched.id)}
                    className="rounded-lg bg-[#7c5cff] px-2.5 py-1 font-medium text-white hover:bg-[#6d4aff] disabled:opacity-45"
                  >
                    ลองใหม่
                  </button>
                )}
                {onDismissError && (
                  <button
                    type="button"
                    onClick={onDismissError}
                    className="p-1 text-rose-200 hover:text-white"
                    aria-label="ปิดแจ้งเตือนแชท"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={isSending}
                onClick={() => onSendMessage(enriched.id, qp)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10 disabled:opacity-40 text-left"
              >
                {qp}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`พิมพ์ข้อความถึง ${enriched.name}...`}
              className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-white placeholder-slate-500 focus:border-[#7c5cff] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#7c5cff] px-4 text-xs font-semibold text-white hover:bg-[#6d4aff] disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              {isSending ? 'กำลังตอบ...' : 'ส่ง'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
