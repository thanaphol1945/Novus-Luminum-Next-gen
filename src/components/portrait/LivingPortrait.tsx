import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { EmotionKey, VoiceToneId } from '../../types';
import { PortraitAnimator } from '../../utils/portraitAnimation/controllers';
import {
  DEFAULT_PORTRAIT_ANIMATION_SETTINGS,
  resolvePortraitRenderLevel,
  validatePortraitManifest,
} from '../../utils/portraitAnimation/manifestRegistry';
import {
  mapEmotionToPortraitExpression,
  mapExpressionToAnimationState,
} from '../../utils/portraitAnimation/profiles';
import type {
  MouthShapeKey,
  PortraitAnimationSettings,
  PortraitManifest,
  PortraitProfileId,
} from '../../utils/portraitAnimation/types';
import {
  PortraitLayerRenderer,
  createEmptyLayerDomRefs,
  type PortraitLayerDomRefs,
} from './PortraitLayerRenderer';

export interface LivingPortraitProps {
  characterId: string;
  imageSrc: string;
  alt: string;
  portraitManifest?: PortraitManifest | null;
  profileId?: PortraitProfileId;
  emotionKey?: EmotionKey;
  mood?: string;
  role?: string;
  personality?: string;
  voiceTone?: VoiceToneId;
  isSpeaking?: boolean;
  isThinking?: boolean;
  isListening?: boolean;
  isReacting?: boolean;
  isSleeping?: boolean;
  pointerRef?: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  settings?: PortraitAnimationSettings;
  className?: string;
  imgClassName?: string;
  onImageError?: () => void;
}

const MOUTH_SHAPE_ORDER: MouthShapeKey[] = ['closed', 'small', 'medium', 'wide', 'smile'];

function applyLayerTransform(
  el: HTMLElement | null,
  tx: number,
  ty: number,
  rotDeg: number,
  scaleX = 1,
  scaleY = 1,
): void {
  if (!el) return;
  el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rotDeg.toFixed(2)}deg) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
}

export const LivingPortrait: React.FC<LivingPortraitProps> = ({
  characterId,
  imageSrc,
  alt,
  portraitManifest = null,
  profileId,
  emotionKey = 'neutral',
  mood = '',
  role = '',
  personality = '',
  voiceTone,
  isSpeaking = false,
  isThinking = false,
  isListening = false,
  isReacting = false,
  isSleeping = false,
  pointerRef,
  settings = DEFAULT_PORTRAIT_ANIMATION_SETTINGS,
  className = '',
  imgClassName = 'w-full h-full object-cover object-top',
  onImageError,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const basicImgRef = useRef<HTMLImageElement>(null);
  const domRefs = useRef<PortraitLayerDomRefs>(createEmptyLayerDomRefs());
  const isVisibleRef = useRef(true);
  const lastMouthShapeRef = useRef<MouthShapeKey>('closed');
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [rigFailedFallback, setRigFailedFallback] = useState(false);

  useEffect(() => {
    setRigFailedFallback(false);
  }, [portraitManifest, characterId]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const validatedManifest = useMemo(
    () => (rigFailedFallback ? null : validatePortraitManifest(portraitManifest).manifest),
    [portraitManifest, rigFailedFallback],
  );

  const renderLevel = useMemo(
    () =>
      resolvePortraitRenderLevel({
        manifest: validatedManifest,
        settings,
        prefersReducedMotion,
      }),
    [validatedManifest, settings, prefersReducedMotion],
  );

  const currentExpression = useMemo(
    () =>
      mapEmotionToPortraitExpression(
        emotionKey,
        mood,
        isSleeping,
        validatedManifest?.expressionMappings,
      ),
    [emotionKey, mood, isSleeping, validatedManifest?.expressionMappings],
  );

  const currentState = useMemo(
    () =>
      renderLevel === 'static'
        ? 'idle'
        : mapExpressionToAnimationState(currentExpression, {
            isSpeaking: isSpeaking && settings.speakingAnimation,
            isThinking,
            isListening,
            isReacting,
            isSleeping,
          }),
    [
      renderLevel,
      currentExpression,
      isSpeaking,
      settings.speakingAnimation,
      isThinking,
      isListening,
      isReacting,
      isSleeping,
    ],
  );

  const animatorRef = useRef<PortraitAnimator | null>(null);
  const animatorKey = `${characterId}::${profileId || ''}::${validatedManifest?.characterId || 'flat'}`;

  useMemo(() => {
    animatorRef.current = new PortraitAnimator(characterId, {
      profileId,
      manifest: validatedManifest,
      role,
      personality,
      mood,
      voiceTone,
    });
    return animatorKey;
  }, [animatorKey]);

  // Keep latest dynamic props in a ref so the RAF loop never restarts on emotion/speaking changes
  const latestInputRef = useRef({
    emotionKey,
    mood,
    isSpeaking,
    isThinking,
    isListening,
    isReacting,
    isSleeping,
    settings,
    prefersReducedMotion,
    renderLevel,
    validatedManifest,
  });
  latestInputRef.current = {
    emotionKey,
    mood,
    isSpeaking,
    isThinking,
    isListening,
    isReacting,
    isSleeping,
    settings,
    prefersReducedMotion,
    renderLevel,
    validatedManifest,
  };

  // Visibility pause (IntersectionObserver)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      isVisibleRef.current = true;
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          isVisibleRef.current = entry.isIntersecting;
        }
      },
      { threshold: 0.02 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Main unified animation loop (zero React re-renders per frame; completely bypassed in 'static' mode)
  useEffect(() => {
    if (renderLevel === 'static') {
      if (basicImgRef.current) {
        basicImgRef.current.style.transform = '';
      }
      return;
    }

    let rafId = 0;
    let lastNow = performance.now();
    let lastDrawNow = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        lastNow = now;
        return;
      }
      if (!isVisibleRef.current) {
        lastNow = now;
        return;
      }

      const snap = latestInputRef.current;
      // Low quality throttles cleanly to ~28fps to save CPU/battery on weaker devices
      if (snap.settings.quality === 'low' && now - lastDrawNow < 35) {
        return;
      }
      lastDrawNow = now;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const animator = animatorRef.current;
      if (!animator) return;

      const pose = animator.step(
        dt,
        {
          emotionKey: snap.emotionKey,
          mood: snap.mood,
          isSpeaking: snap.isSpeaking,
          isThinking: snap.isThinking,
          isListening: snap.isListening,
          isReacting: snap.isReacting,
          isSleeping: snap.isSleeping,
          pointer: pointerRef?.current,
          settings: snap.settings,
          prefersReducedMotion: snap.prefersReducedMotion,
          renderLevel: snap.renderLevel,
        },
        snap.validatedManifest,
      );

      if (snap.renderLevel === 'basic') {
        const img = basicImgRef.current;
        if (img) {
          // Level 1: subtle gentle idle float & breathing ONLY (preserves original image integrity; NO fake blinking/hair warps)
          const tx = pose.idle.bodySwayX * 0.55;
          const ty = pose.idle.torsoY * 0.72;
          const rot = pose.idle.headRotateDeg * 0.28;
          const sx = pose.idle.chestScaleX;
          const sy = pose.idle.chestScaleY;
          img.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(1.008 * sx).toFixed(4)}, ${(1.008 * sy).toFixed(4)})`;
        }
        return;
      }

      // Level 2: Layered 2D character rig
      const refs = domRefs.current;
      const bodyTx = pose.idle.bodySwayX + pose.idle.postureShiftX;
      applyLayerTransform(
        refs.bodyGroup,
        bodyTx,
        pose.idle.torsoY,
        pose.idle.bodyRotateDeg,
        pose.idle.chestScaleX,
        pose.idle.chestScaleY,
      );

      applyLayerTransform(
        refs.headGroup,
        pose.idle.headX,
        pose.idle.headY,
        pose.idle.headRotateDeg,
      );

      // Independent hair physics layers
      applyLayerTransform(
        refs.backHair,
        pose.hair.backHair.translateX,
        pose.hair.backHair.translateY,
        pose.hair.backHair.rotateDeg,
      );
      applyLayerTransform(
        refs.ponytail,
        pose.hair.ponytail.translateX,
        pose.hair.ponytail.translateY,
        pose.hair.ponytail.rotateDeg,
      );
      applyLayerTransform(
        refs.twintailLeft,
        pose.hair.twintailLeft.translateX,
        pose.hair.twintailLeft.translateY,
        pose.hair.twintailLeft.rotateDeg,
      );
      applyLayerTransform(
        refs.twintailRight,
        pose.hair.twintailRight.translateX,
        pose.hair.twintailRight.translateY,
        pose.hair.twintailRight.rotateDeg,
      );
      applyLayerTransform(
        refs.hairTips,
        pose.hair.hairTips.translateX,
        pose.hair.hairTips.translateY,
        pose.hair.hairTips.rotateDeg,
      );
      applyLayerTransform(
        refs.leftHair,
        pose.hair.leftHair.translateX,
        pose.hair.leftHair.translateY,
        pose.hair.leftHair.rotateDeg,
      );
      applyLayerTransform(
        refs.rightHair,
        pose.hair.rightHair.translateX,
        pose.hair.rightHair.translateY,
        pose.hair.rightHair.rotateDeg,
      );
      applyLayerTransform(
        refs.frontHair,
        pose.hair.frontHair.translateX,
        pose.hair.frontHair.translateY,
        pose.hair.frontHair.rotateDeg,
      );
      applyLayerTransform(
        refs.accessories,
        pose.hair.accessories.translateX,
        pose.hair.accessories.translateY,
        pose.hair.accessories.rotateDeg,
      );

      // Eyes open / blink closure / clamped iris gaze
      const avgClosed = Math.max(pose.blink.leftClosed, pose.blink.rightClosed);
      const effectiveClosure = Math.max(avgClosed, pose.expression.sleepClosure * 0.85);
      const openScaleY = Math.max(0.08, pose.expression.eyeScaleY * (1 - effectiveClosure * 0.92));

      if (refs.eyesOpen) {
        refs.eyesOpen.style.opacity = `${Math.max(0, 1 - effectiveClosure * 1.15).toFixed(3)}`;
        refs.eyesOpen.style.transform = `scaleY(${openScaleY.toFixed(3)})`;
      }
      if (refs.eyesClosed) {
        refs.eyesClosed.style.opacity = `${effectiveClosure > 0.42 ? Math.min(1, (effectiveClosure - 0.35) * 1.6).toFixed(3) : '0'}`;
      }

      // Independent L/R eyelid overlays (only exist if eyes_closed sprite omitted + eyePositions declared)
      if (refs.eyelidLeftOverlay) {
        const lc = Math.max(pose.blink.leftClosed, pose.expression.sleepClosure * 0.85);
        refs.eyelidLeftOverlay.style.opacity = lc > 0.04 ? '1' : '0';
        refs.eyelidLeftOverlay.style.transform = `scaleY(${lc.toFixed(3)})`;
      }
      if (refs.eyelidRightOverlay) {
        const rc = Math.max(pose.blink.rightClosed, pose.expression.sleepClosure * 0.85);
        refs.eyelidRightOverlay.style.opacity = rc > 0.04 ? '1' : '0';
        refs.eyelidRightOverlay.style.transform = `scaleY(${rc.toFixed(3)})`;
      }

      const irisVisibility = Math.max(0, 1 - effectiveClosure * 1.25);
      if (refs.irisLeft) {
        refs.irisLeft.style.opacity = `${irisVisibility.toFixed(3)}`;
        refs.irisLeft.style.transform = `translate3d(${pose.gaze.pxX.toFixed(2)}px, ${pose.gaze.pxY.toFixed(2)}px, 0)`;
      }
      if (refs.irisRight) {
        refs.irisRight.style.opacity = `${irisVisibility.toFixed(3)}`;
        refs.irisRight.style.transform = `translate3d(${pose.gaze.pxX.toFixed(2)}px, ${pose.gaze.pxY.toFixed(2)}px, 0)`;
      }

      // Eyebrows & Blush
      if (refs.eyebrows) {
        refs.eyebrows.style.transform = `translate3d(0, ${pose.expression.eyebrowY.toFixed(2)}px, 0) rotate(${pose.expression.eyebrowRotateDeg.toFixed(2)}deg)`;
      }
      if (refs.blushOverlay) {
        refs.blushOverlay.style.opacity = `${pose.expression.blushOpacity.toFixed(3)}`;
      }

      // Mouth shape + subtle jaw scaling
      if (refs.mouthGroup) {
        const mouthScaleY = 1 + pose.speaking.openAmount * 0.14;
        const mouthScaleX = pose.speaking.mouthWidthScale;
        refs.mouthGroup.style.transform = `scale(${mouthScaleX.toFixed(3)}, ${mouthScaleY.toFixed(3)})`;

        let targetShape: MouthShapeKey = pose.speaking.shape;
        // Fallback smoothly to closest available mouth shape in manifest
        if (!refs.mouthShapeEls[targetShape]) {
          targetShape = refs.mouthShapeEls.closed ? 'closed' : targetShape;
        }
        if (targetShape !== lastMouthShapeRef.current) {
          lastMouthShapeRef.current = targetShape;
          for (const key of MOUTH_SHAPE_ORDER) {
            const imgEl = refs.mouthShapeEls[key];
            if (imgEl) {
              imgEl.style.opacity = key === targetShape ? '1' : '0';
            }
          }
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [renderLevel, pointerRef]);

  const useLayeredTree = Boolean(validatedManifest && !rigFailedFallback);

  return (
    <div
      ref={containerRef}
      data-living-portrait="true"
      data-character-id={characterId}
      data-render-level={renderLevel}
      data-expression={currentExpression}
      data-animation-state={currentState}
      className={`relative w-full h-full overflow-hidden ${className}`}
    >
      {useLayeredTree && validatedManifest ? (
        <PortraitLayerRenderer
          manifest={validatedManifest}
          alt={alt}
          domRefs={domRefs}
          onCoreFallbackNeeded={() => setRigFailedFallback(true)}
        />
      ) : (
        <img
          ref={basicImgRef}
          src={imageSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={onImageError}
          className={`${imgClassName} will-change-transform select-none`}
          style={{ transformOrigin: '50% 65%' }}
        />
      )}
    </div>
  );
};
