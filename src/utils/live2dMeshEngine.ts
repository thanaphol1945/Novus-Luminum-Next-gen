import type { EmotionKey } from '../types';

export interface SubdividedMeshGrid {
  cols: number;
  rows: number;
  vertexCount: number;
  indexCount: number;
  vertices: Float32Array;
  indices: Uint16Array;
}

export interface CoverCropUvRect {
  scaleU: number;
  scaleV: number;
  offsetU: number;
  offsetV: number;
}

export interface AnatomicalWeights {
  faceGuard: number;
  crownHairWeight: number;
  sideHairWeight: number;
  hairWeight: number;
  torsoWeight: number;
  headWeight: number;
  eyeBand: number;
}

export interface EmotionMotionProfile {
  windAmp: number;
  windSpeed: number;
  bounceAmp: number;
  bounceSpeed: number;
  swayAmp: number;
  tiltBias: number;
  blinkRateScale: number;
  burstScale: number;
}

export interface BlinkState {
  phase: 'idle' | 'closing' | 'hold' | 'opening';
  timer: number;
  nextBlinkDelay: number;
  pendingDoubleBlink: boolean;
  amount: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a static indexed triangle grid in normalized [0, 1] UV space.
 * Default 28 x 36 produces 1,073 vertices and 2,016 triangles — smooth enough
 * for organic anime hair locks while keeping vertex shading practically free.
 */
export function buildSubdividedMeshGrid(cols = 28, rows = 36): SubdividedMeshGrid {
  const safeCols = Math.max(4, Math.floor(cols));
  const safeRows = Math.max(4, Math.floor(rows));
  const vertCols = safeCols + 1;
  const vertRows = safeRows + 1;
  const vertexCount = vertCols * vertRows;
  const indexCount = safeCols * safeRows * 6;

  const vertices = new Float32Array(vertexCount * 2);
  let vPtr = 0;
  for (let r = 0; r <= safeRows; r++) {
    const v = r / safeRows;
    for (let c = 0; c <= safeCols; c++) {
      const u = c / safeCols;
      vertices[vPtr++] = u;
      vertices[vPtr++] = v;
    }
  }

  const indices = new Uint16Array(indexCount);
  let iPtr = 0;
  for (let r = 0; r < safeRows; r++) {
    for (let c = 0; c < safeCols; c++) {
      const topLeft = r * vertCols + c;
      const topRight = topLeft + 1;
      const bottomLeft = (r + 1) * vertCols + c;
      const bottomRight = bottomLeft + 1;

      indices[iPtr++] = topLeft;
      indices[iPtr++] = bottomLeft;
      indices[iPtr++] = topRight;

      indices[iPtr++] = topRight;
      indices[iPtr++] = bottomLeft;
      indices[iPtr++] = bottomRight;
    }
  }

  return {
    cols: safeCols,
    rows: safeRows,
    vertexCount,
    indexCount,
    vertices,
    indices,
  };
}

/**
 * Replicates CSS `object-cover object-top` UV mapping with an optional overscan
 * factor (e.g. 1.055) so internal mesh displacement never exposes texture edges.
 */
export function computeCoverCropUvRect(
  imgWidth: number,
  imgHeight: number,
  viewWidth: number,
  viewHeight: number,
  overscan = 1.055,
): CoverCropUvRect {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const safeViewW = Math.max(1, viewWidth);
  const safeViewH = Math.max(1, viewHeight);
  const safeOverscan = Math.max(1.0, overscan);

  const imgRatio = safeImgW / safeImgH;
  const viewRatio = safeViewW / safeViewH;

  let scaleU = 1 / safeOverscan;
  let scaleV = 1 / safeOverscan;

  if (imgRatio > viewRatio) {
    scaleU = (viewRatio / imgRatio) / safeOverscan;
    scaleV = 1 / safeOverscan;
  } else if (imgRatio < viewRatio) {
    scaleU = 1 / safeOverscan;
    scaleV = (imgRatio / viewRatio) / safeOverscan;
  }

  const offsetU = (1 - scaleU) * 0.5;
  const offsetV = 0;

  return {
    scaleU,
    scaleV,
    offsetU,
    offsetV,
  };
}

/**
 * Computes anatomical zone masks for anime bust/upper-body portraits:
 * - faceGuard protects eyes, nose, and mouth core from geometric wobble
 * - crownHairWeight & sideHairWeight drive wind-blown hair strands
 * - torsoWeight & headWeight drive breathing chest lift and bouncy head nod/tilt
 * - eyeBand isolates the anime eye row for vertical eyelid blink warp
 */
export function computeAnatomicalWeights(nx: number, ny: number): AnatomicalWeights {
  const dx = (nx - 0.5) / 0.16;
  const dy = (ny - 0.43) / 0.18;
  const faceDist = Math.sqrt(dx * dx + dy * dy);
  const faceGuard = 1 - smoothstep(0.52, 1.12, faceDist);

  const crownHairWeight =
    (1 - smoothstep(0.06, 0.27, ny)) *
    smoothstep(0.0, 0.04, ny) *
    (1 - faceGuard * 0.85);

  const sideSpread = smoothstep(0.14, 0.34, Math.abs(nx - 0.5));
  const sideVerticalSpan = smoothstep(0.05, 0.18, ny) * (1 - smoothstep(0.84, 0.99, ny));
  const sideHairWeight = sideSpread * sideVerticalSpan;

  const hairWeight = clamp01(Math.max(crownHairWeight, sideHairWeight) * (1 - faceGuard * 0.92));
  const torsoWeight = smoothstep(0.48, 0.92, ny);
  const headWeight = 1 - smoothstep(0.46, 0.79, ny);

  const eyeVert = Math.exp(-((ny - 0.355) ** 2) / (2 * 0.032 ** 2));
  const eyeHoriz = 1 - smoothstep(0.13, 0.23, Math.abs(nx - 0.5));
  const eyeBand = clamp01(eyeVert * eyeHoriz);

  return {
    faceGuard,
    crownHairWeight,
    sideHairWeight,
    hairWeight,
    torsoWeight,
    headWeight,
    eyeBand,
  };
}

const EMOTION_MOTION_PROFILES: Record<EmotionKey, EmotionMotionProfile> = {
  neutral: {
    windAmp: 0.0155,
    windSpeed: 2.35,
    bounceAmp: 0.0115,
    bounceSpeed: 1.95,
    swayAmp: 0.0085,
    tiltBias: 0.0,
    blinkRateScale: 1.0,
    burstScale: 1.0,
  },
  warm: {
    windAmp: 0.0175,
    windSpeed: 2.55,
    bounceAmp: 0.014,
    bounceSpeed: 2.25,
    swayAmp: 0.011,
    tiltBias: 0.014,
    blinkRateScale: 1.05,
    burstScale: 1.15,
  },
  blush: {
    windAmp: 0.0165,
    windSpeed: 2.45,
    bounceAmp: 0.0135,
    bounceSpeed: 2.35,
    swayAmp: 0.0125,
    tiltBias: -0.022,
    blinkRateScale: 1.32,
    burstScale: 1.28,
  },
  smirk: {
    windAmp: 0.0195,
    windSpeed: 2.75,
    bounceAmp: 0.013,
    bounceSpeed: 2.2,
    swayAmp: 0.0105,
    tiltBias: 0.026,
    blinkRateScale: 0.92,
    burstScale: 1.22,
  },
  action: {
    windAmp: 0.026,
    windSpeed: 3.9,
    bounceAmp: 0.019,
    bounceSpeed: 3.25,
    swayAmp: 0.0145,
    tiltBias: 0.018,
    blinkRateScale: 0.85,
    burstScale: 1.55,
  },
  angry: {
    windAmp: 0.0245,
    windSpeed: 3.65,
    bounceAmp: 0.0175,
    bounceSpeed: 3.05,
    swayAmp: 0.013,
    tiltBias: -0.02,
    blinkRateScale: 0.82,
    burstScale: 1.5,
  },
  shock: {
    windAmp: 0.0215,
    windSpeed: 3.3,
    bounceAmp: 0.018,
    bounceSpeed: 3.4,
    swayAmp: 0.012,
    tiltBias: 0.008,
    blinkRateScale: 0.72,
    burstScale: 1.65,
  },
  mystery: {
    windAmp: 0.018,
    windSpeed: 2.1,
    bounceAmp: 0.0105,
    bounceSpeed: 1.7,
    swayAmp: 0.0095,
    tiltBias: 0.016,
    blinkRateScale: 0.88,
    burstScale: 1.1,
  },
  sad: {
    windAmp: 0.011,
    windSpeed: 1.65,
    bounceAmp: 0.0085,
    bounceSpeed: 1.35,
    swayAmp: 0.0065,
    tiltBias: -0.024,
    blinkRateScale: 1.18,
    burstScale: 0.85,
  },
};

export function getEmotionMotionProfile(
  emotionKey: EmotionKey = 'neutral',
  tension = 25,
): EmotionMotionProfile {
  const base = EMOTION_MOTION_PROFILES[emotionKey] || EMOTION_MOTION_PROFILES.neutral;
  const tensionBoost = 1 + clamp01((tension - 20) / 80) * 0.28;
  return {
    ...base,
    windAmp: base.windAmp * tensionBoost,
    windSpeed: base.windSpeed * (1 + clamp01((tension - 30) / 70) * 0.16),
    bounceAmp: base.bounceAmp * tensionBoost,
  };
}

export function createBlinkState(initialDelay = 1.6): BlinkState {
  return {
    phase: 'idle',
    timer: 0,
    nextBlinkDelay: Math.max(0.4, initialDelay),
    pendingDoubleBlink: false,
    amount: 0,
  };
}

function nextRandomDelay(blinkRateScale: number, rng: () => number): number {
  const baseSec = 2.8 + rng() * 2.0; // 2.8s to 4.8s natural human/anime blink interval
  return Math.max(1.4, baseSec / Math.max(0.45, blinkRateScale));
}

export function stepBlinkState(
  state: BlinkState,
  dt: number,
  blinkRateScale = 1.0,
  rng: () => number = Math.random,
): BlinkState {
  const safeDt = Math.min(0.1, Math.max(0, dt));
  const closeDur = 0.125;
  const holdDur = 0.032;
  const openDur = 0.16;

  let { phase, timer, nextBlinkDelay, pendingDoubleBlink, amount } = state;
  timer += safeDt;

  if (phase === 'idle') {
    amount = 0;
    if (timer >= nextBlinkDelay) {
      phase = 'closing';
      timer = 0;
      if (!pendingDoubleBlink) {
        pendingDoubleBlink = rng() < 0.18;
      }
    }
  } else if (phase === 'closing') {
    const t = clamp01(timer / closeDur);
    amount = t * t * (3 - 2 * t);
    if (timer >= closeDur) {
      phase = 'hold';
      timer = 0;
      amount = 1;
    }
  } else if (phase === 'hold') {
    amount = 1;
    if (timer >= holdDur) {
      phase = 'opening';
      timer = 0;
    }
  } else if (phase === 'opening') {
    const t = clamp01(timer / openDur);
    const eased = 1 - Math.pow(1 - t, 2.2);
    amount = 1 - eased;
    if (timer >= openDur) {
      amount = 0;
      phase = 'idle';
      timer = 0;
      if (pendingDoubleBlink) {
        pendingDoubleBlink = false;
        nextBlinkDelay = 0.13;
      } else {
        nextBlinkDelay = nextRandomDelay(blinkRateScale, rng);
      }
    }
  }

  return {
    phase,
    timer,
    nextBlinkDelay,
    pendingDoubleBlink,
    amount: clamp01(amount),
  };
}

export interface Canvas2DFallbackPose {
  bounceYNorm: number;
  headSwayXNorm: number;
  headTiltRad: number;
  breathScaleY: number;
  windWavePhase: number;
  windAmpNorm: number;
  blinkAmount: number;
}

export function evaluateCanvas2DFallbackPose(
  elapsedSec: number,
  profile: EmotionMotionProfile,
  blinkAmount: number,
  pointerX = 0,
  pointerY = 0,
  burst = 0,
): Canvas2DFallbackPose {
  const b = Math.max(0, burst);
  const bounceWave = Math.sin(elapsedSec * profile.bounceSpeed);
  const harmonicBounce = Math.sin(elapsedSec * profile.bounceSpeed * 2.0 + 0.6) * 0.28;
  const bounceYNorm =
    (bounceWave + harmonicBounce) * profile.bounceAmp * (1 + b * 0.9) + pointerY * 0.008;

  const headSwayXNorm =
    Math.sin(elapsedSec * profile.bounceSpeed * 0.68 + 0.4) * profile.swayAmp +
    pointerX * 0.012;

  const headTiltRad =
    profile.tiltBias +
    Math.sin(elapsedSec * profile.bounceSpeed * 0.72) * (0.018 + b * 0.015) +
    pointerX * 0.028;

  const breathScaleY =
    1 + (0.5 + 0.5 * Math.sin(elapsedSec * profile.bounceSpeed)) * 0.018 * (1 + b * 0.4);

  return {
    bounceYNorm,
    headSwayXNorm,
    headTiltRad,
    breathScaleY,
    windWavePhase: elapsedSec * profile.windSpeed,
    windAmpNorm: profile.windAmp * (1 + b * 1.15),
    blinkAmount: clamp01(blinkAmount),
  };
}
