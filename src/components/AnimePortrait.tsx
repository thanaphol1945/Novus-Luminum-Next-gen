import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Expand, Heart, Layers, Paintbrush, Pause, Play, Upload, Volume2, X } from 'lucide-react';
import { EMOTION_PROFILES } from '../data/presets';
import type { EmotionKey, VoiceToneId } from '../types';
import {
  DEFAULT_PORTRAIT_ANIMATION_SETTINGS,
  createShowcaseLayeredManifest,
  normalizePortraitAnimationSettings,
} from '../utils/portraitAnimation/manifestRegistry';
import type {
  PortraitAnimationSettings,
  PortraitManifest,
  PortraitProfileId,
} from '../utils/portraitAnimation/types';
import { getVoiceToneProfile, resolveCharacterAnimePortrait } from '../utils/voiceTone';
import { LivingPortrait } from './portrait/LivingPortrait';

const AFFINITY_MILESTONES = [50, 75, 90] as const;

interface AnimePortraitProps {
  characterId?: string;
  name: string;
  appearance?: string;
  role?: string;
  gender?: string;
  mood?: string;
  personality?: string;
  genre?: string;
  voiceTone?: VoiceToneId;
  portraitUrl?: string;
  portraitManifest?: PortraitManifest | null;
  animationProfileId?: PortraitProfileId;
  portraitAnimation?: PortraitAnimationSettings;
  emotionKey?: EmotionKey;
  tension?: number;
  customImageUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  affinity?: number;
  relationshipTier?: string;
  milestoneEvent?: { milestone: number | null; tier: string; key: number } | null;
  shakeTrigger?: string | number;
  isPainting?: boolean;
  isSpeaking?: boolean;
  isThinking?: boolean;
  isSleeping?: boolean;
  allowLightbox?: boolean;
  animatedLoop?: boolean;
  onAiPaint?: () => void;
  onUploadImage?: (dataUrl: string) => void;
  onClearImage?: () => void;
}

interface EmotionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

const EmotionLoopCanvas: React.FC<{
  emotionKey: EmotionKey;
  accentHex: string;
  enabled: boolean;
}> = ({ emotionKey, accentHex, enabled }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = (canvas.width = 160);
    const height = (canvas.height = 200);
    const particleCount =
      emotionKey === 'angry' || emotionKey === 'action'
        ? 14
        : emotionKey === 'sad'
          ? 16
          : emotionKey === 'blush' || emotionKey === 'warm'
            ? 12
            : 9;

    const particles: EmotionParticle[] = Array.from({ length: particleCount }, (_, idx) => ({
      x: (idx * 37) % width,
      y: (idx * 53) % height,
      vx:
        emotionKey === 'angry' || emotionKey === 'action'
          ? (Math.random() - 0.5) * 0.9
          : emotionKey === 'sad'
            ? -0.15
            : (Math.random() - 0.5) * 0.35,
      vy:
        emotionKey === 'sad'
          ? 1.15 + Math.random() * 0.9
          : emotionKey === 'angry' || emotionKey === 'action'
            ? -(0.7 + Math.random() * 0.95)
            : -(0.22 + Math.random() * 0.35),
      size: emotionKey === 'sad' ? 1.2 : 1.4 + Math.random() * 2.1,
      alpha: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    let startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric aura breathing pulse
      const breathPulse = 0.5 + 0.5 * Math.sin(elapsed * (emotionKey === 'angry' || emotionKey === 'action' ? 3.2 : 1.8));
      const grad = ctx.createRadialGradient(
        width * 0.5,
        emotionKey === 'blush' ? height * 0.42 : height * 0.25,
        8,
        width * 0.5,
        height * 0.5,
        width * 0.85,
      );
      grad.addColorStop(0, `${accentHex}${Math.round((0.08 + breathPulse * 0.1) * 255).toString(16).padStart(2, '0')}`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Emotion-specific animated loop particles
      for (const p of particles) {
        p.x += p.vx + Math.sin(elapsed * 1.4 + p.phase) * 0.18;
        p.y += p.vy;

        if (p.y < -8) {
          p.y = height + 6;
          p.x = Math.random() * width;
        } else if (p.y > height + 8) {
          p.y = -6;
          p.x = Math.random() * width;
        }
        if (p.x < -6) p.x = width + 4;
        if (p.x > width + 6) p.x = -4;

        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 2.6 + p.phase);
        ctx.save();
        ctx.globalAlpha = p.alpha * twinkle;

        if (emotionKey === 'sad') {
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 1.5, p.y + 7);
          ctx.stroke();
        } else if (emotionKey === 'angry' || emotionKey === 'action') {
          ctx.fillStyle = p.phase > Math.PI ? '#fbbf24' : '#f43f5e';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (emotionKey === 'blush') {
          ctx.fillStyle = '#fda4af';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.15, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = accentHex;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Blush soft cheek glow loop
      if (emotionKey === 'blush') {
        const blushAlpha = 0.14 + 0.08 * Math.sin(elapsed * 2.4);
        const leftCheek = ctx.createRadialGradient(width * 0.34, height * 0.45, 2, width * 0.34, height * 0.45, 22);
        leftCheek.addColorStop(0, `rgba(244, 114, 182, ${blushAlpha})`);
        leftCheek.addColorStop(1, 'rgba(244, 114, 182, 0)');
        ctx.fillStyle = leftCheek;
        ctx.fillRect(0, 0, width, height);

        const rightCheek = ctx.createRadialGradient(width * 0.66, height * 0.45, 2, width * 0.66, height * 0.45, 22);
        rightCheek.addColorStop(0, `rgba(244, 114, 182, ${blushAlpha})`);
        rightCheek.addColorStop(1, 'rgba(244, 114, 182, 0)');
        ctx.fillStyle = rightCheek;
        ctx.fillRect(0, 0, width, height);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [emotionKey, accentHex, enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full mix-blend-screen opacity-85"
    />
  );
};

export const AnimePortrait: React.FC<AnimePortraitProps> = ({
  characterId,
  name,
  appearance = '',
  role = '',
  gender = '',
  mood = '',
  personality = '',
  genre = '',
  voiceTone,
  portraitUrl,
  portraitManifest = null,
  animationProfileId,
  portraitAnimation,
  emotionKey = 'neutral',
  tension = 25,
  customImageUrl,
  size = 'md',
  affinity,
  relationshipTier,
  milestoneEvent = null,
  shakeTrigger,
  isPainting = false,
  isSpeaking = false,
  isThinking = false,
  isSleeping = false,
  allowLightbox = true,
  animatedLoop = true,
  onAiPaint,
  onUploadImage,
  onClearImage,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevRef = useRef<{ name: string; affinity: number; tier: string } | null>(null);
  const lastExternalKeyRef = useRef<number | null>(null);
  const [milestoneAlert, setMilestoneAlert] = useState<{
    milestone: number | null;
    tier: string;
    key: number;
  } | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxMotionEnabled, setLightboxMotionEnabled] = useState(true);
  const [lightboxLayeredDemo, setLightboxLayeredDemo] = useState(false);
  const [lightboxSpeakingTest, setLightboxSpeakingTest] = useState(false);
  const [fallbackTier, setFallbackTier] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const lightboxPointerRef = useRef({ x: 0, y: 0, active: false });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    setFallbackTier(0);
  }, [name, customImageUrl, portraitUrl, gender, role, appearance]);

  useEffect(() => {
    if (!lightboxOpen) return;
    setLightboxMotionEnabled(true);
    setLightboxLayeredDemo(Boolean(portraitManifest));
    setLightboxSpeakingTest(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, portraitManifest]);

  useEffect(() => {
    if (milestoneEvent && milestoneEvent.key !== lastExternalKeyRef.current) {
      lastExternalKeyRef.current = milestoneEvent.key;
      setMilestoneAlert(milestoneEvent);
    }
  }, [milestoneEvent]);

  useEffect(() => {
    if (typeof affinity !== 'number') {
      prevRef.current = null;
      return;
    }

    const currentTier = relationshipTier || '';
    const prev = prevRef.current;

    if (!prev || prev.name !== name) {
      prevRef.current = { name, affinity, tier: currentTier };
      return;
    }

    if (affinity > prev.affinity) {
      const crossedMilestone =
        [...AFFINITY_MILESTONES].reverse().find((m) => prev.affinity < m && affinity >= m) ?? null;
      const tierChanged = Boolean(currentTier && prev.tier && currentTier !== prev.tier);

      if (crossedMilestone !== null || tierChanged) {
        setMilestoneAlert((existing) =>
          existing && existing.milestone === crossedMilestone && existing.tier === currentTier
            ? existing
            : {
                milestone: crossedMilestone,
                tier: currentTier,
                key: Date.now(),
              },
        );
      }
    }

    prevRef.current = { name, affinity, tier: currentTier };
  }, [name, affinity, relationshipTier]);

  useEffect(() => {
    if (!milestoneAlert) return;
    const timer = window.setTimeout(() => setMilestoneAlert(null), 3100);
    return () => window.clearTimeout(timer);
  }, [milestoneAlert]);

  const uid = useMemo(
    () =>
      `nl-${(name || 'c').replace(/[^a-zA-Z0-9]/g, '')}-${Math.abs(
        (name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0),
      )}`,
    [name],
  );

  const curatedAnimeSrc = useMemo(
    () =>
      resolveCharacterAnimePortrait({
        name,
        gender,
        role,
        appearance,
        mood,
        genre,
        explicitUrl: portraitUrl,
      }),
    [name, gender, role, appearance, mood, genre, portraitUrl],
  );

  const cleanCustomUrl =
    customImageUrl && !customImageUrl.startsWith('data:image/svg+xml') ? customImageUrl : undefined;
  const archetypeFallback = useMemo(
    () =>
      resolveCharacterAnimePortrait({
        name: `archetype-${name}`,
        gender,
        role,
        appearance,
        genre,
      }),
    [name, gender, role, appearance, genre],
  );

  const effectiveSrc =
    fallbackTier === 0
      ? cleanCustomUrl || curatedAnimeSrc
      : fallbackTier === 1
        ? curatedAnimeSrc
        : archetypeFallback;

  const emotion = EMOTION_PROFILES[emotionKey] || EMOTION_PROFILES.neutral;
  const voiceProfile = voiceTone ? getVoiceToneProfile(voiceTone) : null;

  const sizeClass =
    size === 'sm'
      ? 'w-11 h-11 rounded-xl'
      : size === 'lg'
        ? 'w-28 h-36 sm:w-32 sm:h-40 rounded-2xl'
        : 'w-16 h-20 rounded-xl';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadImage) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const isBlush = emotionKey === 'blush';
  const isAngryOrAction = emotionKey === 'angry' || emotionKey === 'action';
  const isSmirk = emotionKey === 'smirk';
  const isShock = emotionKey === 'shock';
  const isSad = emotionKey === 'sad';

  const resolvedCharacterId = characterId || uid;
  const baseAnimSettings = useMemo(
    () =>
      normalizePortraitAnimationSettings(
        portraitAnimation || DEFAULT_PORTRAIT_ANIMATION_SETTINGS,
        animatedLoop,
      ),
    [portraitAnimation, animatedLoop],
  );

  const inlineAnimSettings: PortraitAnimationSettings = useMemo(
    () => ({
      ...baseAnimSettings,
      enabled: baseAnimSettings.enabled && animatedLoop && size !== 'sm',
    }),
    [baseAnimSettings, animatedLoop, size],
  );

  const lightboxAnimSettings: PortraitAnimationSettings = useMemo(
    () => ({
      ...baseAnimSettings,
      enabled: baseAnimSettings.enabled && animatedLoop && lightboxMotionEnabled,
    }),
    [baseAnimSettings, animatedLoop, lightboxMotionEnabled],
  );

  const showcaseManifest = useMemo(
    () =>
      createShowcaseLayeredManifest({
        characterId: resolvedCharacterId,
        accentHex: emotion.accentHex,
        role,
        personality: personality || mood,
      }),
    [resolvedCharacterId, emotion.accentHex, role, personality, mood],
  );

  const motionActive =
    inlineAnimSettings.enabled &&
    inlineAnimSettings.quality !== 'off' &&
    !inlineAnimSettings.reducedMotion &&
    !prefersReducedMotion;

  const lightboxMotionActive =
    lightboxAnimSettings.enabled &&
    lightboxAnimSettings.quality !== 'off' &&
    !lightboxAnimSettings.reducedMotion &&
    !prefersReducedMotion;

  const updatePointerCoords = (
    targetRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>,
    e: React.PointerEvent<HTMLElement>,
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    targetRef.current.x = Math.max(-1, Math.min(1, nx));
    targetRef.current.y = Math.max(-1, Math.min(1, ny));
    targetRef.current.active = true;
  };

  const resetPointerCoords = (
    targetRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>,
  ) => {
    targetRef.current.active = false;
  };

  const emotionMotionClass =
    shakeTrigger !== undefined && size === 'lg'
      ? isAngryOrAction || isShock
        ? 'animate-nl-emotion-shake'
        : isBlush || isSmirk
          ? 'animate-nl-emotion-pop'
          : ''
      : '';

  const canOpenLightbox = allowLightbox && size !== 'sm';

  const rimBackground = isBlush
    ? 'radial-gradient(circle at 50% 85%, rgba(244,63,94,0.34), transparent 62%)'
    : isAngryOrAction
      ? 'linear-gradient(155deg, rgba(239,68,68,0.28) 0%, transparent 45%, rgba(245,158,11,0.25) 100%)'
      : isShock
        ? 'radial-gradient(circle at 50% 35%, rgba(56,189,248,0.32), transparent 65%)'
        : isSad
          ? 'linear-gradient(180deg, rgba(30,58,138,0.25) 0%, rgba(15,23,42,0.42) 100%)'
          : `radial-gradient(circle at 80% 15%, ${emotion.accentHex}26, transparent 58%)`;

  const portraitFrameContent = (
    <>
      <LivingPortrait
        characterId={resolvedCharacterId}
        imageSrc={effectiveSrc}
        alt={`Anime portrait of ${name}`}
        portraitManifest={portraitManifest}
        profileId={animationProfileId}
        emotionKey={emotionKey}
        mood={mood}
        role={role}
        personality={personality}
        voiceTone={voiceTone}
        isSpeaking={isSpeaking}
        isThinking={isThinking}
        isSleeping={isSleeping}
        pointerRef={pointerRef}
        settings={inlineAnimSettings}
        onImageError={() => setFallbackTier((prev) => Math.min(2, prev + 1))}
      />
      <EmotionLoopCanvas
        emotionKey={emotionKey}
        accentHex={emotion.accentHex}
        enabled={motionActive}
      />
      {/* Dynamic anime mood rim lighting & bottom vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: rimBackground }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
      />
      {size === 'lg' && (
        <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex items-center justify-between text-[10px] font-medium text-slate-200/95">
          <span className="truncate drop-shadow-sm" style={{ color: emotion.accentHex }}>
            {emotion.label}
          </span>
        </div>
      )}
      {canOpenLightbox && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 left-1.5 w-5 h-5 rounded-md bg-black/55 border border-white/15 text-slate-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Expand className="w-3 h-3" />
        </span>
      )}
      {isPainting && (
        <div className="absolute inset-0 z-10 bg-black/65 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1">
          <Paintbrush className="w-4 h-4 text-[var(--nl-secondary)] animate-spin" />
          {size === 'lg' && <span className="text-[10px] font-mono text-white">กำลังวาด...</span>}
        </div>
      )}
    </>
  );

  const frameBoxClass = `${sizeClass} relative overflow-hidden border ${
    milestoneAlert
      ? 'border-rose-400/75'
      : tension >= 60 || isAngryOrAction
        ? 'border-white/25'
        : 'border-white/15'
  } bg-[#0e1320] shadow-xl transition-colors block p-0`;

  const frameBoxStyle = {
    boxShadow: milestoneAlert
      ? '0 0 22px rgba(244, 63, 94, 0.45)'
      : tension >= 60 || emotionKey !== 'neutral'
        ? `0 0 20px ${emotion.accentHex}38`
        : '0 8px 22px rgba(0,0,0,0.52)',
  };

  return (
    <>
      <div
        key={shakeTrigger !== undefined ? `${uid}-${shakeTrigger}` : uid}
        className={`relative group shrink-0 ${emotionMotionClass}`}
      >
        {/* Affinity Milestone Toast (md / lg) */}
        {milestoneAlert && size !== 'sm' && (
          <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-30">
            <div
              key={milestoneAlert.key}
              role="status"
              aria-live="polite"
              className="animate-nl-milestone-toast inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#191124]/95 border border-rose-400/55 text-xs font-medium text-rose-100 shadow-xl whitespace-nowrap"
            >
              <Heart className="w-3 h-3 fill-rose-400 text-rose-300 shrink-0" />
              <span className="font-mono tabular-nums text-rose-200">
                {milestoneAlert.milestone !== null
                  ? `${milestoneAlert.milestone}%`
                  : `${affinity}%`}
              </span>
              {milestoneAlert.tier && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{milestoneAlert.tier}</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Expanding Heart-Pulse Ring */}
        {milestoneAlert && (
          <span
            key={`ring-${milestoneAlert.key}`}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 ${
              size === 'lg' ? 'rounded-2xl' : 'rounded-xl'
            } border-2 border-rose-400/80 animate-nl-heart-ring z-10`}
          />
        )}

        {canOpenLightbox ? (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            onPointerMove={(e) => updatePointerCoords(pointerRef, e)}
            onPointerLeave={() => resetPointerCoords(pointerRef)}
            aria-label={`ขยายดูภาพตัวละคร ${name}`}
            title={`คลิกเพื่อดูภาพอนิเมะขนาดเต็มของ ${name}`}
            className={`${frameBoxClass} cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[var(--nl-secondary)]`}
            style={frameBoxStyle}
          >
            {portraitFrameContent}
          </button>
        ) : (
          <div
            className={frameBoxClass}
            style={frameBoxStyle}
            onPointerMove={motionActive ? (e) => updatePointerCoords(pointerRef, e) : undefined}
            onPointerLeave={motionActive ? () => resetPointerCoords(pointerRef) : undefined}
          >
            {portraitFrameContent}
          </div>
        )}

        {/* Heart-Pulse Corner Indicator */}
        {milestoneAlert && (
          <span
            key={`heart-${milestoneAlert.key}`}
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -right-1.5 z-20 w-6 h-6 rounded-full bg-rose-500/95 border border-rose-200/70 shadow-lg flex items-center justify-center animate-nl-heart-beat"
          >
            <Heart className="w-3.5 h-3.5 fill-white text-white" />
          </span>
        )}

        {(onUploadImage || onAiPaint) && (
          <>
            {onUploadImage && (
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            )}
            <div className="absolute -bottom-1.5 -right-1.5 z-20 flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              {onAiPaint && (
                <button
                  type="button"
                  disabled={isPainting}
                  onClick={onAiPaint}
                  title="วาดภาพอนิเมะตัวละครด้วย AI"
                  aria-label={`วาดภาพอนิเมะตัวละคร ${name}`}
                  className="w-7 h-7 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] border border-white/25 text-white flex items-center justify-center shadow-md cursor-pointer disabled:opacity-60"
                >
                  <Paintbrush className={`w-3.5 h-3.5 ${isPainting ? 'animate-spin' : ''}`} />
                </button>
              )}
              {onUploadImage && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="อัปโหลดรูปโปรไฟล์ตัวละคร"
                  aria-label={`อัปโหลดรูปโปรไฟล์ ${name}`}
                  className="w-7 h-7 rounded-lg bg-[#161b28] hover:bg-[var(--nl-accent)] border border-white/20 text-slate-200 hover:text-white flex items-center justify-center shadow-md cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
              )}
              {cleanCustomUrl && onClearImage && (
                <button
                  type="button"
                  onClick={onClearImage}
                  title="กลับไปใช้ภาพอนิเมะหลัก"
                  aria-label={`รีเซ็ตภาพตัวละคร ${name}`}
                  className="w-7 h-7 rounded-lg bg-[#161b28] hover:bg-rose-600 border border-white/20 text-slate-200 hover:text-white flex items-center justify-center shadow-md cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* High-Resolution Portrait Lightbox Modal (portaled above stage stacking contexts) */}
      {lightboxOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`ภาพตัวละคร ${name}`}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[120] bg-black/82 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[var(--nl-surface)] border border-white/15 overflow-hidden shadow-2xl"
            >
              <div
                className="relative aspect-square bg-[#090d16] overflow-hidden"
                onPointerMove={(e) => updatePointerCoords(lightboxPointerRef, e)}
                onPointerLeave={() => resetPointerCoords(lightboxPointerRef)}
              >
                <LivingPortrait
                  characterId={`${resolvedCharacterId}-lightbox`}
                  imageSrc={effectiveSrc}
                  alt={`Full anime portrait of ${name}`}
                  portraitManifest={
                    portraitManifest || (lightboxLayeredDemo ? showcaseManifest : null)
                  }
                  profileId={animationProfileId}
                  emotionKey={emotionKey}
                  mood={mood}
                  role={role}
                  personality={personality}
                  voiceTone={voiceTone}
                  isSpeaking={isSpeaking || lightboxSpeakingTest}
                  isThinking={isThinking}
                  isSleeping={isSleeping}
                  pointerRef={lightboxPointerRef}
                  settings={lightboxAnimSettings}
                />
                <EmotionLoopCanvas
                  emotionKey={emotionKey}
                  accentHex={emotion.accentHex}
                  enabled={lightboxMotionActive}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ background: rimBackground }}
                />
                <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
                  {animatedLoop && !prefersReducedMotion && (
                    <button
                      type="button"
                      onClick={() => setLightboxMotionEnabled((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 border border-white/20 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      {lightboxMotionEnabled ? (
                        <>
                          <Pause className="w-3.5 h-3.5 shrink-0" />
                          <span>หยุดภาพนิ่ง</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 shrink-0" />
                          <span>เล่นแอนิเมชัน</span>
                        </>
                      )}
                    </button>
                  )}
                  {!portraitManifest && (
                    <button
                      type="button"
                      onClick={() => setLightboxLayeredDemo((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        lightboxLayeredDemo
                          ? 'bg-[var(--nl-accent)]/85 border-[var(--nl-secondary)]/60 text-white'
                          : 'bg-black/70 hover:bg-black/90 border-white/20 text-slate-200'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>{lightboxLayeredDemo ? 'Layered 2D Demo' : 'ลอง Layered 2D'}</span>
                    </button>
                  )}
                  {(portraitManifest || lightboxLayeredDemo) && (
                    <button
                      type="button"
                      onClick={() => setLightboxSpeakingTest((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        lightboxSpeakingTest
                          ? 'bg-emerald-500/80 border-emerald-200/70 text-slate-950'
                          : 'bg-black/70 hover:bg-black/90 border-white/20 text-slate-200'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{lightboxSpeakingTest ? 'หยุดพูด' : 'ทดสอบขยับปาก'}</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="ปิดหน้าต่างดูภาพตัวละคร"
                  className="absolute top-3 right-3 z-10 w-8 h-8 rounded-xl bg-black/70 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{name}</h3>
                    <div className="text-xs text-slate-300 mt-0.5">
                      {role || 'ตัวละครในเรื่อง'}
                      {gender ? ` · ${gender}` : ''}
                      {` · อารมณ์: ${emotion.label}`}
                    </div>
                  </div>
                  {voiceProfile && (
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-[var(--nl-secondary)] shrink-0">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{voiceProfile.shortLabel}</span>
                    </span>
                  )}
                </div>

                {appearance && (
                  <p className="text-xs text-slate-400 leading-relaxed">{appearance}</p>
                )}

                {(onAiPaint || onUploadImage || (cleanCustomUrl && onClearImage)) && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    {onAiPaint && (
                      <button
                        type="button"
                        disabled={isPainting}
                        onClick={onAiPaint}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-50"
                      >
                        <Paintbrush className={`w-3.5 h-3.5 ${isPainting ? 'animate-spin' : ''}`} />
                        <span>{isPainting ? 'กำลังวาด...' : 'วาดภาพใหม่'}</span>
                      </button>
                    )}
                    {onUploadImage && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-slate-200"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>อัปโหลดรูป</span>
                      </button>
                    )}
                    {cleanCustomUrl && onClearImage && (
                      <button
                        type="button"
                        onClick={onClearImage}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs text-rose-200"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>ใช้ภาพหลัก</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
