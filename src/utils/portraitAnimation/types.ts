import type { EmotionKey } from '../../types';

export type PortraitAnimationQuality = 'off' | 'low' | 'normal' | 'high';

export type PortraitProfileId =
  | 'calm_reserved'
  | 'energetic'
  | 'shy'
  | 'elegant'
  | 'sleepy'
  | 'custom';

export type PortraitExpression =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'embarrassed'
  | 'shy'
  | 'curious'
  | 'confused'
  | 'tired'
  | 'sleepy'
  | 'excited';

export type PortraitAnimationState =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'thinking'
  | 'reacting'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'sleeping';

export type PortraitLayerKey =
  | 'back_hair'
  | 'body'
  | 'neck'
  | 'head'
  | 'eyes_open'
  | 'iris_left'
  | 'iris_right'
  | 'eyes_closed'
  | 'eyebrows'
  | 'mouth'
  | 'front_hair'
  | 'left_hair'
  | 'right_hair'
  | 'ponytail'
  | 'twintail_left'
  | 'twintail_right'
  | 'hair_tips'
  | 'accessories';

export type MouthShapeKey = 'closed' | 'small' | 'medium' | 'wide' | 'smile';

export type LivingPortraitRenderLevel = 'static' | 'basic' | 'layered';

export interface PortraitAnimationSettings {
  enabled: boolean;
  quality: PortraitAnimationQuality;
  eyeBlinking: boolean;
  hairPhysics: boolean;
  breathing: boolean;
  headMovement: boolean;
  speakingAnimation: boolean;
  expressionAnimations: boolean;
  reducedMotion: boolean;
}

export interface PortraitLayerSpec {
  key: PortraitLayerKey;
  src: string;
  zIndex?: number;
  /** Pivot X in [0..1] relative to the portrait frame (or layer box) */
  pivotX: number;
  /** Pivot Y in [0..1] relative to the portrait frame (or layer box) */
  pivotY: number;
  /** Anchor offset X in normalized frame units [-1..1] */
  anchorX?: number;
  /** Anchor offset Y in normalized frame units [-1..1] */
  anchorY?: number;
  opacity?: number;
}

export interface EyeAnchorBounds {
  /** Normalized center X (0..1) */
  x: number;
  /** Normalized center Y (0..1) */
  y: number;
  /** Normalized eye opening width (0..1) */
  width: number;
  /** Normalized eye opening height (0..1) */
  height: number;
  /** Max horizontal iris travel in px at reference 240px width */
  maxGazeX: number;
  /** Max vertical iris travel in px at reference 240px width */
  maxGazeY: number;
}

export interface EyeRigConfig {
  leftEye: EyeAnchorBounds;
  rightEye: EyeAnchorBounds;
  eyelidStyle?: 'lash' | 'soft' | 'none';
  eyelidColor?: string;
}

export interface HairMovementParams {
  bangsSwayAmp: number;
  sideHairSwayAmp: number;
  longHairSwayAmp: number;
  tipsFollowThrough: number;
  stiffness: number;
  damping: number;
  speedMultiplier: number;
}

export interface HeadMovementParams {
  maxTiltDeg: number;
  maxOffsetX: number;
  maxOffsetY: number;
  bodySwayX: number;
  speedMultiplier: number;
}

export interface BreathingParams {
  torsoLiftPx: number;
  shoulderLiftPx: number;
  scaleAmp: number;
  cycleSeconds: number;
}

export interface PortraitProfileConfig {
  id: PortraitProfileId;
  label: string;
  blinkIntervalMinSec: number;
  blinkIntervalMaxSec: number;
  blinkDurationMs: number;
  doubleBlinkChance: number;
  gazeShiftFrequency: number;
  shyGazeBias: number;
  hair: HairMovementParams;
  head: HeadMovementParams;
  breathing: BreathingParams;
}

export interface PortraitManifest {
  characterId: string;
  version?: number;
  baseSize?: { width: number; height: number };
  profileId?: PortraitProfileId;
  customProfile?: Partial<PortraitProfileConfig>;
  layerOrder?: PortraitLayerKey[];
  layers: Partial<Record<PortraitLayerKey, PortraitLayerSpec>>;
  eyePositions?: EyeRigConfig;
  mouthShapes?: Partial<Record<MouthShapeKey, string>>;
  hairParams?: Partial<HairMovementParams>;
  headParams?: Partial<HeadMovementParams>;
  breathingParams?: Partial<BreathingParams>;
  expressionMappings?: Partial<Record<EmotionKey, PortraitExpression>>;
}

export interface EyeBlinkPose {
  leftClosed: number; // 0 (open) .. 1 (closed)
  rightClosed: number;
  phase: 'idle' | 'closing' | 'hold' | 'opening' | 'sleeping';
}

export interface EyeGazePose {
  /** Normalized offset [-1..1] relative to maxGaze bounds */
  normX: number;
  /** Normalized offset [-1..1] relative to maxGaze bounds */
  normY: number;
  /** Pixel offset clamped inside eye bounds */
  pxX: number;
  /** Pixel offset clamped inside eye bounds */
  pxY: number;
}

export interface HairLayerTransform {
  translateX: number;
  translateY: number;
  rotateDeg: number;
}

export interface HairPhysicsPose {
  frontHair: HairLayerTransform;
  leftHair: HairLayerTransform;
  rightHair: HairLayerTransform;
  backHair: HairLayerTransform;
  ponytail: HairLayerTransform;
  twintailLeft: HairLayerTransform;
  twintailRight: HairLayerTransform;
  hairTips: HairLayerTransform;
  accessories: HairLayerTransform;
}

export interface IdleMotionPose {
  breathPhase: number;
  torsoY: number;
  shoulderY: number;
  chestScaleX: number;
  chestScaleY: number;
  bodySwayX: number;
  bodyRotateDeg: number;
  headX: number;
  headY: number;
  headRotateDeg: number;
  postureShiftX: number;
}

export interface ExpressionPose {
  expression: PortraitExpression;
  eyeScaleY: number;
  eyeBrightness: number;
  eyebrowY: number;
  eyebrowRotateDeg: number;
  mouthSmile: number;
  blushOpacity: number;
  headPitchOffsetDeg: number;
  sleepClosure: number;
}

export interface SpeakingPose {
  isSpeaking: boolean;
  openAmount: number; // 0..1
  mouthWidthScale: number;
  shape: MouthShapeKey;
}

export interface PortraitFramePose {
  renderLevel: LivingPortraitRenderLevel;
  state: PortraitAnimationState;
  idle: IdleMotionPose;
  blink: EyeBlinkPose;
  gaze: EyeGazePose;
  hair: HairPhysicsPose;
  expression: ExpressionPose;
  speaking: SpeakingPose;
}
