import { clamp01 } from '../live2dMeshEngine';
import {
  mapEmotionToPortraitExpression,
  mapExpressionToAnimationState,
  resolveCharacterProfile,
} from './profiles';
import type {
  EyeBlinkPose,
  EyeGazePose,
  ExpressionPose,
  HairLayerTransform,
  HairPhysicsPose,
  IdleMotionPose,
  LivingPortraitRenderLevel,
  MouthShapeKey,
  PortraitAnimationSettings,
  PortraitAnimationState,
  PortraitExpression,
  PortraitFramePose,
  PortraitManifest,
  PortraitProfileConfig,
  PortraitProfileId,
  SpeakingPose,
} from './types';
import type { EmotionKey, VoiceToneId } from '../../types';

export function hashCharacterSeed(characterId: string): number {
  const input = characterId || 'novus-character';
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function lerp(a: number, b: number, alpha: number): number {
  return a + (b - a) * clamp01(alpha);
}

/**
 * Natural eye blinking controller:
 * - Randomized 2.5–6.0s intervals (profile-scaled)
 * - 120–180ms open/close duration with smooth curve
 * - Occasional double blink
 * - Independent left/right eyelid closure support
 * - Staggered per character seed so characters never blink in lockstep
 */
export class EyeBlinkController {
  private phase: EyeBlinkPose['phase'] = 'idle';
  private timer = 0;
  private nextDelaySec: number;
  private closeDurSec = 0.072;
  private holdDurSec = 0.025;
  private openDurSec = 0.088;
  private pendingDouble = false;
  private leftAsymmetry = 0;
  private rightAsymmetry = 0;
  private leftClosed = 0;
  private rightClosed = 0;

  constructor(
    characterId: string,
    private rng: () => number = Math.random,
  ) {
    const seed = hashCharacterSeed(characterId);
    // Stagger initial delay between 0.9s and 3.8s across different characters
    this.nextDelaySec = 0.9 + seed * 2.9;
  }

  private rollNextCycle(profile: PortraitProfileConfig, expression: PortraitExpression): void {
    const span = Math.max(0.4, profile.blinkIntervalMaxSec - profile.blinkIntervalMinSec);
    let interval = profile.blinkIntervalMinSec + this.rng() * span;
    if (expression === 'surprised' || expression === 'angry') interval *= 1.25;
    if (expression === 'shy' || expression === 'embarrassed') interval *= 0.84;
    if (expression === 'tired' || expression === 'sleepy') interval *= 0.78;
    this.nextDelaySec = Math.max(1.5, Math.min(6.4, interval));

    // Total blink duration between ~120ms and ~180ms
    const totalSec =
      Math.max(0.12, Math.min(0.185, (profile.blinkDurationMs / 1000) * (0.9 + this.rng() * 0.22)));
    this.closeDurSec = totalSec * 0.4;
    this.holdDurSec = totalSec * 0.16;
    this.openDurSec = totalSec * 0.44;
    this.leftAsymmetry = (this.rng() - 0.5) * 0.06;
    this.rightAsymmetry = (this.rng() - 0.5) * 0.06;
  }

  step(
    dt: number,
    profile: PortraitProfileConfig,
    expression: PortraitExpression,
    enabled: boolean,
    isSleeping = false,
  ): EyeBlinkPose {
    const safeDt = Math.min(0.08, Math.max(0, dt));
    if (!enabled) {
      this.phase = 'idle';
      this.leftClosed = 0;
      this.rightClosed = 0;
      return { leftClosed: 0, rightClosed: 0, phase: 'idle' };
    }

    if (isSleeping || expression === 'sleepy') {
      const target = isSleeping ? 0.96 : 0.62;
      const alpha = 1 - Math.exp(-safeDt * 4.2);
      this.leftClosed = lerp(this.leftClosed, target, alpha);
      this.rightClosed = lerp(this.rightClosed, target, alpha);
      this.phase = 'sleeping';
      return {
        leftClosed: clamp01(this.leftClosed),
        rightClosed: clamp01(this.rightClosed),
        phase: 'sleeping',
      };
    }

    const baseRestClosure = expression === 'tired' ? 0.18 : 0;
    this.timer += safeDt;

    if (this.phase === 'sleeping') {
      this.phase = 'idle';
      this.timer = 0;
      this.rollNextCycle(profile, expression);
    }

    if (this.phase === 'idle') {
      this.leftClosed = lerp(this.leftClosed, baseRestClosure, 1 - Math.exp(-safeDt * 12));
      this.rightClosed = lerp(this.rightClosed, baseRestClosure, 1 - Math.exp(-safeDt * 12));
      if (this.timer >= this.nextDelaySec) {
        this.phase = 'closing';
        this.timer = 0;
        if (!this.pendingDouble) {
          this.pendingDouble = this.rng() < profile.doubleBlinkChance;
        }
      }
    } else if (this.phase === 'closing') {
      const t = clamp01(this.timer / this.closeDurSec);
      const eased = t * t * (3 - 2 * t);
      this.leftClosed = clamp01(baseRestClosure + (1 - baseRestClosure) * eased + this.leftAsymmetry * 0.4);
      this.rightClosed = clamp01(baseRestClosure + (1 - baseRestClosure) * eased + this.rightAsymmetry * 0.4);
      if (this.timer >= this.closeDurSec) {
        this.phase = 'hold';
        this.timer = 0;
        this.leftClosed = 1;
        this.rightClosed = 1;
      }
    } else if (this.phase === 'hold') {
      this.leftClosed = 1;
      this.rightClosed = 1;
      if (this.timer >= this.holdDurSec) {
        this.phase = 'opening';
        this.timer = 0;
      }
    } else if (this.phase === 'opening') {
      const t = clamp01(this.timer / this.openDurSec);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const amount = 1 - eased;
      this.leftClosed = clamp01(baseRestClosure + (1 - baseRestClosure) * amount);
      this.rightClosed = clamp01(baseRestClosure + (1 - baseRestClosure) * amount);
      if (this.timer >= this.openDurSec) {
        this.phase = 'idle';
        this.timer = 0;
        this.leftClosed = baseRestClosure;
        this.rightClosed = baseRestClosure;
        if (this.pendingDouble) {
          this.pendingDouble = false;
          this.nextDelaySec = 0.14;
        } else {
          this.rollNextCycle(profile, expression);
        }
      }
    }

    return {
      leftClosed: clamp01(this.leftClosed),
      rightClosed: clamp01(this.rightClosed),
      phase: this.phase,
    };
  }
}

/**
 * Eye gaze controller strictly clamped inside the configured eye boundaries.
 */
export class EyeGazeController {
  private targetX = 0;
  private targetY = 0;
  private currentX = 0;
  private currentY = 0;
  private timer = 0;
  private nextShiftDelay = 2.4;

  constructor(
    characterId: string,
    private rng: () => number = Math.random,
  ) {
    this.nextShiftDelay = 1.6 + hashCharacterSeed(characterId) * 2.2;
  }

  step(
    dt: number,
    profile: PortraitProfileConfig,
    expression: PortraitExpression,
    pointer: { x: number; y: number; active: boolean } | undefined,
    maxGazeX = 3.2,
    maxGazeY = 2.1,
    enabled = true,
  ): EyeGazePose {
    const safeDt = Math.min(0.08, Math.max(0, dt));
    if (!enabled) {
      return { normX: 0, normY: 0, pxX: 0, pxY: 0 };
    }

    this.timer += safeDt;
    if (this.timer >= this.nextShiftDelay) {
      this.timer = 0;
      const baseFreq = Math.max(0.25, profile.gazeShiftFrequency);
      this.nextShiftDelay = (2.1 + this.rng() * 3.1) / baseFreq;

      if (expression === 'shy' || expression === 'embarrassed') {
        const side = this.rng() < 0.5 ? -1 : 1;
        this.targetX = side * (0.35 + this.rng() * 0.45);
        this.targetY = 0.28 + this.rng() * 0.35; // gentle downward glance
      } else if (expression === 'curious' || expression === 'confused') {
        this.targetX = (this.rng() - 0.5) * 1.1;
        this.targetY = -0.25 + this.rng() * 0.35;
      } else if (expression === 'angry') {
        this.targetX = (this.rng() - 0.5) * 0.25;
        this.targetY = -0.05;
      } else if (expression === 'sleepy' || expression === 'tired') {
        this.targetX = (this.rng() - 0.5) * 0.3;
        this.targetY = 0.35;
      } else if (this.rng() < 0.58) {
        // Return naturally to forward gaze
        this.targetX = 0;
        this.targetY = 0;
      } else {
        this.targetX = (this.rng() - 0.5) * (0.7 + profile.shyGazeBias * 0.3);
        this.targetY = (this.rng() - 0.4) * 0.5;
      }
    }

    let desiredX = this.targetX;
    let desiredY = this.targetY;
    if (pointer?.active && expression !== 'sleepy') {
      desiredX = lerp(this.targetX, Math.max(-1, Math.min(1, pointer.x)) * 0.85, 0.72);
      desiredY = lerp(this.targetY, Math.max(-1, Math.min(1, pointer.y)) * 0.75, 0.72);
    }

    const alpha = 1 - Math.exp(-safeDt * 6.5);
    this.currentX = Math.max(-1, Math.min(1, lerp(this.currentX, desiredX, alpha)));
    this.currentY = Math.max(-1, Math.min(1, lerp(this.currentY, desiredY, alpha)));

    const safeMaxX = Math.max(0, maxGazeX);
    const safeMaxY = Math.max(0, maxGazeY);
    const pxX = Math.max(-safeMaxX, Math.min(safeMaxX, this.currentX * safeMaxX));
    const pxY = Math.max(-safeMaxY, Math.min(safeMaxY, this.currentY * safeMaxY));

    return {
      normX: this.currentX,
      normY: this.currentY,
      pxX,
      pxY,
    };
  }
}

interface SpringScalar {
  pos: number;
  vel: number;
}

function stepSpring(
  spring: SpringScalar,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): SpringScalar {
  const safeDt = Math.min(0.04, Math.max(0.001, dt));
  const accel = (target - spring.pos) * stiffness - spring.vel * damping;
  const nextVel = spring.vel + accel * safeDt;
  const nextPos = spring.pos + nextVel * safeDt;
  return { pos: nextPos, vel: nextVel };
}

/**
 * Hair secondary follow-through & breeze physics controller.
 * Drives independent motion for front bangs, left/right side locks, back hair,
 * ponytail, twin-tails, hair tips (delayed secondary), and hair accessories.
 */
export class HairPhysicsController {
  private elapsed = 0;
  private phaseOffset: number;
  private frontSpring: SpringScalar = { pos: 0, vel: 0 };
  private leftSpring: SpringScalar = { pos: 0, vel: 0 };
  private rightSpring: SpringScalar = { pos: 0, vel: 0 };
  private backSpring: SpringScalar = { pos: 0, vel: 0 };
  private tipsSpring: SpringScalar = { pos: 0, vel: 0 };
  private accessorySpring: SpringScalar = { pos: 0, vel: 0 };
  private prevHeadRot = 0;

  constructor(characterId: string) {
    this.phaseOffset = hashCharacterSeed(characterId) * Math.PI * 2;
  }

  step(
    dt: number,
    profile: PortraitProfileConfig,
    idle: IdleMotionPose,
    enabled: boolean,
    qualityScale = 1,
  ): HairPhysicsPose {
    const zero: HairLayerTransform = { translateX: 0, translateY: 0, rotateDeg: 0 };
    if (!enabled || qualityScale <= 0) {
      return {
        frontHair: zero,
        leftHair: zero,
        rightHair: zero,
        backHair: zero,
        ponytail: zero,
        twintailLeft: zero,
        twintailRight: zero,
        hairTips: zero,
        accessories: zero,
      };
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const speed = profile.hair.speedMultiplier;
    this.elapsed += safeDt * speed;
    const t = this.elapsed + this.phaseOffset;

    const headAngularVel = (idle.headRotateDeg - this.prevHeadRot) / safeDt;
    this.prevHeadRot = idle.headRotateDeg;

    const breeze1 = Math.sin(t * 1.15) * 0.72 + Math.sin(t * 2.05 + 0.9) * 0.28;
    const breeze2 = Math.sin(t * 0.95 - 0.7) * 0.75 + Math.cos(t * 1.85) * 0.25;
    const impulse = Math.max(-2.2, Math.min(2.2, -headAngularVel * 0.14 - idle.headRotateDeg * 0.35));

    const k = profile.hair.stiffness;
    const c = profile.hair.damping;

    this.frontSpring = stepSpring(
      this.frontSpring,
      (breeze1 * 0.45 + impulse * 0.32) * profile.hair.bangsSwayAmp * qualityScale,
      k * 1.15,
      c * 1.05,
      safeDt,
    );
    this.leftSpring = stepSpring(
      this.leftSpring,
      (breeze1 * 0.78 + impulse * 0.65) * profile.hair.sideHairSwayAmp * qualityScale,
      k,
      c,
      safeDt,
    );
    this.rightSpring = stepSpring(
      this.rightSpring,
      (breeze2 * 0.78 + impulse * 0.65) * profile.hair.sideHairSwayAmp * qualityScale,
      k * 0.94,
      c,
      safeDt,
    );
    this.backSpring = stepSpring(
      this.backSpring,
      (breeze2 * 0.85 + impulse * 0.8) * profile.hair.longHairSwayAmp * qualityScale,
      k * 0.75,
      c * 0.92,
      safeDt,
    );
    // Tips follow the long hair with delayed spring stiffness
    this.tipsSpring = stepSpring(
      this.tipsSpring,
      this.backSpring.pos * (1 + profile.hair.tipsFollowThrough * 0.48),
      k * 0.55,
      c * 0.82,
      safeDt,
    );
    this.accessorySpring = stepSpring(
      this.accessorySpring,
      this.frontSpring.pos * 0.9 + impulse * 0.35,
      k * 1.25,
      c * 1.1,
      safeDt,
    );

    const verticalFloat = Math.sin(t * 1.4) * 0.35 * qualityScale;

    return {
      frontHair: {
        translateX: this.frontSpring.pos * 0.38,
        translateY: verticalFloat * 0.35,
        rotateDeg: this.frontSpring.pos * 0.52,
      },
      leftHair: {
        translateX: this.leftSpring.pos * 0.65,
        translateY: verticalFloat * 0.5,
        rotateDeg: this.leftSpring.pos * 0.85,
      },
      rightHair: {
        translateX: this.rightSpring.pos * 0.65,
        translateY: -verticalFloat * 0.45,
        rotateDeg: this.rightSpring.pos * 0.85,
      },
      backHair: {
        translateX: this.backSpring.pos * 0.85,
        translateY: verticalFloat * 0.55,
        rotateDeg: this.backSpring.pos * 0.68,
      },
      ponytail: {
        translateX: this.tipsSpring.pos * 0.95,
        translateY: Math.abs(verticalFloat) * 0.55,
        rotateDeg: this.tipsSpring.pos * 1.05,
      },
      twintailLeft: {
        translateX: this.leftSpring.pos * 0.8 + this.tipsSpring.pos * 0.35,
        translateY: verticalFloat * 0.7,
        rotateDeg: this.leftSpring.pos * 1.05,
      },
      twintailRight: {
        translateX: this.rightSpring.pos * 0.8 + this.tipsSpring.pos * 0.35,
        translateY: -verticalFloat * 0.7,
        rotateDeg: this.rightSpring.pos * 1.05,
      },
      hairTips: {
        translateX: this.tipsSpring.pos * 1.05,
        translateY: verticalFloat * 0.8,
        rotateDeg: this.tipsSpring.pos * 0.92,
      },
      accessories: {
        translateX: this.accessorySpring.pos * 0.45,
        translateY: verticalFloat * 0.3,
        rotateDeg: this.accessorySpring.pos * 0.75,
      },
    };
  }
}

/**
 * Breathing, subtle head movement, body sway, and slow posture adjustments.
 */
export class IdleMotionController {
  private elapsed = 0;
  private phaseSeed: number;

  constructor(characterId: string) {
    this.phaseSeed = hashCharacterSeed(characterId) * Math.PI * 2;
  }

  step(
    dt: number,
    profile: PortraitProfileConfig,
    expressionPose: ExpressionPose,
    breathingEnabled: boolean,
    headMovementEnabled: boolean,
    pointer?: { x: number; y: number; active: boolean },
    qualityScale = 1,
  ): IdleMotionPose {
    const safeDt = Math.min(0.06, Math.max(0, dt));
    this.elapsed += safeDt;
    const t = this.elapsed + this.phaseSeed;

    const breathOmega = (Math.PI * 2) / Math.max(2.2, profile.breathing.cycleSeconds);
    const breathWave = Math.sin(t * breathOmega);
    const breathHarmonic = Math.sin(t * breathOmega * 0.5 + 0.8) * 0.2;
    const breathVal = breathingEnabled ? (breathWave + breathHarmonic) * qualityScale : 0;

    const torsoY = breathVal * -profile.breathing.torsoLiftPx || 0;
    const shoulderY = breathVal * -profile.breathing.shoulderLiftPx || 0;
    const chestScaleY = 1 + breathVal * profile.breathing.scaleAmp;
    const chestScaleX = 1 + breathVal * (profile.breathing.scaleAmp * 0.55);

    const headSpeed = profile.head.speedMultiplier;
    const swayWave = Math.sin(t * 0.55 * headSpeed) * 0.7 + Math.sin(t * 0.27 * headSpeed + 1.1) * 0.3;
    const tiltWave = Math.sin(t * 0.62 * headSpeed + 0.5) * 0.75 + Math.cos(t * 0.33 * headSpeed) * 0.25;
    const bobWave = Math.sin(t * breathOmega - 0.35);

    const pointerBiasX = pointer?.active ? pointer.x * 0.85 : 0;
    const pointerBiasY = pointer?.active ? pointer.y * 0.65 : 0;

    const bodySwayX = headMovementEnabled ? swayWave * profile.head.bodySwayX * qualityScale : 0;
    const bodyRotateDeg = headMovementEnabled ? swayWave * 0.35 * qualityScale : 0;
    const headX = headMovementEnabled
      ? (swayWave * profile.head.maxOffsetX + pointerBiasX) * qualityScale
      : 0;
    const headY =
      (breathingEnabled ? bobWave * -profile.breathing.torsoLiftPx * 0.55 : 0) +
      (headMovementEnabled ? (Math.sin(t * 0.44 * headSpeed) * profile.head.maxOffsetY * 0.45 + pointerBiasY) * qualityScale : 0);
    const headRotateDeg = headMovementEnabled
      ? (tiltWave * profile.head.maxTiltDeg +
          expressionPose.headPitchOffsetDeg +
          (pointer?.active ? pointer.x * 1.15 : 0)) *
        qualityScale
      : expressionPose.headPitchOffsetDeg * qualityScale;
    const postureShiftX = headMovementEnabled
      ? Math.sin(t * 0.19 * headSpeed + 2.1) * 0.65 * qualityScale
      : 0;

    return {
      breathPhase: t * breathOmega,
      torsoY,
      shoulderY,
      chestScaleX,
      chestScaleY,
      bodySwayX,
      bodyRotateDeg,
      headX,
      headY,
      headRotateDeg,
      postureShiftX,
    };
  }
}

const EXPRESSION_TARGETS: Record<
  PortraitExpression,
  Omit<ExpressionPose, 'expression'>
> = {
  neutral: {
    eyeScaleY: 1.0,
    eyeBrightness: 1.0,
    eyebrowY: 0,
    eyebrowRotateDeg: 0,
    mouthSmile: 0.08,
    blushOpacity: 0,
    headPitchOffsetDeg: 0,
    sleepClosure: 0,
  },
  happy: {
    eyeScaleY: 0.96,
    eyeBrightness: 1.08,
    eyebrowY: -1.1,
    eyebrowRotateDeg: -2.2,
    mouthSmile: 0.78,
    blushOpacity: 0.18,
    headPitchOffsetDeg: 0.85,
    sleepClosure: 0,
  },
  sad: {
    eyeScaleY: 0.86,
    eyeBrightness: 0.9,
    eyebrowY: 1.1,
    eyebrowRotateDeg: 6.5,
    mouthSmile: -0.45,
    blushOpacity: 0,
    headPitchOffsetDeg: -1.4,
    sleepClosure: 0.12,
  },
  angry: {
    eyeScaleY: 0.92,
    eyeBrightness: 1.03,
    eyebrowY: 1.4,
    eyebrowRotateDeg: -8.5,
    mouthSmile: -0.55,
    blushOpacity: 0,
    headPitchOffsetDeg: -1.1,
    sleepClosure: 0,
  },
  surprised: {
    eyeScaleY: 1.14,
    eyeBrightness: 1.12,
    eyebrowY: -2.2,
    eyebrowRotateDeg: -3.5,
    mouthSmile: 0.05,
    blushOpacity: 0,
    headPitchOffsetDeg: 0.6,
    sleepClosure: 0,
  },
  embarrassed: {
    eyeScaleY: 0.94,
    eyeBrightness: 1.04,
    eyebrowY: 0.6,
    eyebrowRotateDeg: 4.2,
    mouthSmile: 0.25,
    blushOpacity: 0.82,
    headPitchOffsetDeg: -1.15,
    sleepClosure: 0.05,
  },
  shy: {
    eyeScaleY: 0.91,
    eyeBrightness: 1.02,
    eyebrowY: 0.8,
    eyebrowRotateDeg: 4.8,
    mouthSmile: 0.22,
    blushOpacity: 0.66,
    headPitchOffsetDeg: -1.55,
    sleepClosure: 0.08,
  },
  curious: {
    eyeScaleY: 1.05,
    eyeBrightness: 1.06,
    eyebrowY: -1.3,
    eyebrowRotateDeg: -3.0,
    mouthSmile: 0.18,
    blushOpacity: 0,
    headPitchOffsetDeg: 1.35,
    sleepClosure: 0,
  },
  confused: {
    eyeScaleY: 0.97,
    eyeBrightness: 1.0,
    eyebrowY: 0.5,
    eyebrowRotateDeg: 3.5,
    mouthSmile: -0.15,
    blushOpacity: 0,
    headPitchOffsetDeg: 1.6,
    sleepClosure: 0,
  },
  tired: {
    eyeScaleY: 0.8,
    eyeBrightness: 0.92,
    eyebrowY: 1.2,
    eyebrowRotateDeg: 4.0,
    mouthSmile: -0.2,
    blushOpacity: 0,
    headPitchOffsetDeg: -1.25,
    sleepClosure: 0.2,
  },
  sleepy: {
    eyeScaleY: 0.68,
    eyeBrightness: 0.88,
    eyebrowY: 1.4,
    eyebrowRotateDeg: 3.0,
    mouthSmile: 0.05,
    blushOpacity: 0.08,
    headPitchOffsetDeg: -1.65,
    sleepClosure: 0.62,
  },
  excited: {
    eyeScaleY: 1.1,
    eyeBrightness: 1.14,
    eyebrowY: -1.7,
    eyebrowRotateDeg: -3.2,
    mouthSmile: 0.85,
    blushOpacity: 0.24,
    headPitchOffsetDeg: 1.0,
    sleepClosure: 0,
  },
};

/**
 * Smooth expression interpolator supporting 12+ expressions without abrupt resets.
 */
export class ExpressionController {
  private current: ExpressionPose = {
    expression: 'neutral',
    ...EXPRESSION_TARGETS.neutral,
  };

  step(
    dt: number,
    targetExpression: PortraitExpression,
    enabled: boolean,
  ): ExpressionPose {
    const resolved = enabled ? targetExpression : 'neutral';
    const target = EXPRESSION_TARGETS[resolved] || EXPRESSION_TARGETS.neutral;
    const safeDt = Math.min(0.08, Math.max(0.001, dt));
    const alpha = 1 - Math.exp(-safeDt * 7.2);

    this.current = {
      expression: resolved,
      eyeScaleY: lerp(this.current.eyeScaleY, target.eyeScaleY, alpha),
      eyeBrightness: lerp(this.current.eyeBrightness, target.eyeBrightness, alpha),
      eyebrowY: lerp(this.current.eyebrowY, target.eyebrowY, alpha),
      eyebrowRotateDeg: lerp(this.current.eyebrowRotateDeg, target.eyebrowRotateDeg, alpha),
      mouthSmile: lerp(this.current.mouthSmile, target.mouthSmile, alpha),
      blushOpacity: lerp(this.current.blushOpacity, target.blushOpacity, alpha),
      headPitchOffsetDeg: lerp(this.current.headPitchOffsetDeg, target.headPitchOffsetDeg, alpha),
      sleepClosure: lerp(this.current.sleepClosure, target.sleepClosure, alpha),
    };
    return this.current;
  }
}

/**
 * Subtle speaking mouth animation controller (voice-sync or dialogue-driven cadence).
 * Smoothly returns to idle mouth state after speaking ends.
 */
export class SpeakingController {
  private elapsed = 0;
  private openAmount = 0;
  private phaseSeed: number;

  constructor(characterId: string) {
    this.phaseSeed = hashCharacterSeed(characterId) * Math.PI * 2;
  }

  step(
    dt: number,
    isSpeaking: boolean,
    expression: PortraitExpression,
    enabled: boolean,
  ): SpeakingPose {
    const safeDt = Math.min(0.08, Math.max(0.001, dt));
    this.elapsed += safeDt;

    if (!enabled || !isSpeaking) {
      this.openAmount = lerp(this.openAmount, 0, 1 - Math.exp(-safeDt * 14));
      if (this.openAmount < 0.03) this.openAmount = 0;
      const idleShape: MouthShapeKey =
        expression === 'happy' || expression === 'excited' ? 'smile' : 'closed';
      return {
        isSpeaking: false,
        openAmount: this.openAmount,
        mouthWidthScale: expression === 'happy' ? 1.06 : 1,
        shape: this.openAmount > 0.08 ? 'small' : idleShape,
      };
    }

    const t = this.elapsed + this.phaseSeed;
    const syllableWave =
      0.5 +
      0.32 * Math.sin(t * 11.5) +
      0.18 * Math.sin(t * 17.3 + 0.7) +
      0.12 * Math.cos(t * 5.2);
    const pauseMask = Math.sin(t * 2.1) > -0.68 ? 1 : 0.15;
    const targetOpen = clamp01(syllableWave * 0.78 * pauseMask);
    this.openAmount = lerp(this.openAmount, targetOpen, 1 - Math.exp(-safeDt * 18));

    const shape: MouthShapeKey =
      this.openAmount < 0.12
        ? 'closed'
        : this.openAmount < 0.36
          ? 'small'
          : this.openAmount < 0.62
            ? 'medium'
            : 'wide';

    return {
      isSpeaking: true,
      openAmount: this.openAmount,
      mouthWidthScale: 0.96 + this.openAmount * 0.08,
      shape,
    };
  }
}

export interface PortraitAnimatorInput {
  emotionKey: EmotionKey;
  mood?: string;
  isSpeaking?: boolean;
  isThinking?: boolean;
  isListening?: boolean;
  isReacting?: boolean;
  isSleeping?: boolean;
  pointer?: { x: number; y: number; active: boolean };
  settings: PortraitAnimationSettings;
  prefersReducedMotion?: boolean;
  renderLevel: LivingPortraitRenderLevel;
}

/**
 * Centralized unified portrait animation coordinator.
 * Avoids conflicting loops and cleanly manages all sub-controllers.
 */
export class PortraitAnimator {
  readonly profile: PortraitProfileConfig;
  private blinkCtrl: EyeBlinkController;
  private gazeCtrl: EyeGazeController;
  private hairCtrl: HairPhysicsController;
  private idleCtrl: IdleMotionController;
  private exprCtrl: ExpressionController;
  private speakCtrl: SpeakingController;

  constructor(
    characterId: string,
    options: {
      profileId?: PortraitProfileId;
      manifest?: PortraitManifest | null;
      role?: string;
      personality?: string;
      mood?: string;
      voiceTone?: VoiceToneId;
      rng?: () => number;
    } = {},
  ) {
    this.profile = resolveCharacterProfile(options);
    this.blinkCtrl = new EyeBlinkController(characterId, options.rng);
    this.gazeCtrl = new EyeGazeController(characterId, options.rng);
    this.hairCtrl = new HairPhysicsController(characterId);
    this.idleCtrl = new IdleMotionController(characterId);
    this.exprCtrl = new ExpressionController();
    this.speakCtrl = new SpeakingController(characterId);
  }

  step(
    dt: number,
    input: PortraitAnimatorInput,
    manifest?: PortraitManifest | null,
  ): PortraitFramePose {
    const qualityScale =
      !input.settings.enabled ||
      input.settings.quality === 'off' ||
      input.settings.reducedMotion ||
      input.prefersReducedMotion ||
      input.renderLevel === 'static'
        ? 0
        : input.settings.quality === 'low'
          ? 0.55
          : input.settings.quality === 'high'
            ? 1.15
            : 1.0;

    const targetExpression = mapEmotionToPortraitExpression(
      input.emotionKey,
      input.mood,
      input.isSleeping,
      manifest?.expressionMappings,
    );

    const isLayered = input.renderLevel === 'layered';
    const state: PortraitAnimationState =
      qualityScale <= 0
        ? 'idle'
        : mapExpressionToAnimationState(targetExpression, {
            isSpeaking: input.isSpeaking && input.settings.speakingAnimation,
            isThinking: input.isThinking,
            isListening: input.isListening,
            isReacting: input.isReacting,
            isSleeping: input.isSleeping,
          });

    const expression = this.exprCtrl.step(
      dt,
      targetExpression,
      qualityScale > 0 && input.settings.expressionAnimations,
    );

    // Level 1 basic flattened portraits only permit gentle overall breathing / idle float
    const idle = this.idleCtrl.step(
      dt,
      this.profile,
      expression,
      qualityScale > 0 && input.settings.breathing,
      qualityScale > 0 && (isLayered ? input.settings.headMovement : input.settings.headMovement),
      isLayered ? input.pointer : undefined,
      isLayered ? qualityScale : qualityScale * 0.55,
    );

    const hasEyeData = Boolean(
      manifest?.layers?.eyes_closed ||
        manifest?.eyePositions?.leftEye ||
        manifest?.eyePositions?.rightEye,
    );
    const blink = this.blinkCtrl.step(
      dt,
      this.profile,
      targetExpression,
      qualityScale > 0 && isLayered && hasEyeData && input.settings.eyeBlinking,
      Boolean(input.isSleeping),
    );

    const hasIrisLayers = Boolean(manifest?.layers?.iris_left || manifest?.layers?.iris_right);
    const maxGazeX = manifest?.eyePositions?.leftEye.maxGazeX ?? 3.0;
    const maxGazeY = manifest?.eyePositions?.leftEye.maxGazeY ?? 2.0;
    const gaze = this.gazeCtrl.step(
      dt,
      this.profile,
      targetExpression,
      input.pointer,
      maxGazeX,
      maxGazeY,
      qualityScale > 0 && isLayered && hasIrisLayers,
    );

    const hasHairLayers = Boolean(
      manifest?.layers?.front_hair ||
        manifest?.layers?.left_hair ||
        manifest?.layers?.right_hair ||
        manifest?.layers?.back_hair ||
        manifest?.layers?.ponytail ||
        manifest?.layers?.twintail_left ||
        manifest?.layers?.twintail_right ||
        manifest?.layers?.hair_tips,
    );
    const hair = this.hairCtrl.step(
      dt,
      this.profile,
      idle,
      qualityScale > 0 && isLayered && hasHairLayers && input.settings.hairPhysics,
      qualityScale,
    );

    const hasMouthLayer = Boolean(manifest?.layers?.mouth || manifest?.mouthShapes);
    const speaking = this.speakCtrl.step(
      dt,
      Boolean(input.isSpeaking),
      targetExpression,
      qualityScale > 0 && isLayered && hasMouthLayer && input.settings.speakingAnimation,
    );

    return {
      renderLevel: qualityScale <= 0 ? 'static' : input.renderLevel,
      state,
      idle,
      blink,
      gaze,
      hair,
      expression,
      speaking,
    };
  }
}
