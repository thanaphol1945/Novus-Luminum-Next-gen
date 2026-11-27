import { inferPortraitProfileId } from './profiles';
import type {
  LivingPortraitRenderLevel,
  PortraitAnimationSettings,
  PortraitLayerKey,
  PortraitManifest,
} from './types';

export const DEFAULT_PORTRAIT_LAYER_ORDER: PortraitLayerKey[] = [
  'back_hair',
  'ponytail',
  'twintail_left',
  'twintail_right',
  'hair_tips',
  'body',
  'neck',
  'head',
  'eyes_open',
  'iris_left',
  'iris_right',
  'eyes_closed',
  'eyebrows',
  'mouth',
  'left_hair',
  'right_hair',
  'front_hair',
  'accessories',
];

export interface ManifestValidationResult {
  valid: boolean;
  manifest: PortraitManifest | null;
  warnings: string[];
  layerCount: number;
}

export function validatePortraitManifest(
  raw: PortraitManifest | null | undefined,
): ManifestValidationResult {
  if (!raw || typeof raw !== 'object' || !raw.characterId || !raw.layers || typeof raw.layers !== 'object') {
    return {
      valid: false,
      manifest: null,
      warnings: ['Manifest missing characterId or layers map'],
      layerCount: 0,
    };
  }

  const warnings: string[] = [];
  const cleanLayers: PortraitManifest['layers'] = {};
  let count = 0;

  for (const [key, spec] of Object.entries(raw.layers)) {
    if (!spec || typeof spec !== 'object' || typeof spec.src !== 'string' || !spec.src.trim()) {
      warnings.push(`Layer "${key}" omitted because src is empty`);
      continue;
    }
    const pivotX = Number.isFinite(spec.pivotX) ? Math.max(0, Math.min(1, spec.pivotX)) : 0.5;
    const pivotY = Number.isFinite(spec.pivotY) ? Math.max(0, Math.min(1, spec.pivotY)) : 0.5;
    cleanLayers[key as PortraitLayerKey] = {
      ...spec,
      key: key as PortraitLayerKey,
      pivotX,
      pivotY,
      anchorX: Number.isFinite(spec.anchorX) ? spec.anchorX : 0,
      anchorY: Number.isFinite(spec.anchorY) ? spec.anchorY : 0,
    };
    count += 1;
  }

  if (count === 0) {
    return {
      valid: false,
      manifest: null,
      warnings: [...warnings, 'No valid portrait layers found'],
      layerCount: 0,
    };
  }

  const order =
    Array.isArray(raw.layerOrder) && raw.layerOrder.length > 0
      ? raw.layerOrder
      : DEFAULT_PORTRAIT_LAYER_ORDER;

  return {
    valid: true,
    manifest: {
      ...raw,
      layerOrder: order,
      layers: cleanLayers,
    },
    warnings,
    layerCount: count,
  };
}

/**
 * Automatically selects the highest supported rendering level:
 * - Level 0 ('static'): disabled / quality='off' / reducedMotion
 * - Level 2 ('layered'): validated multi-layer manifest (supports blink, gaze, hair, mouth)
 * - Level 1 ('basic'): existing flattened JPG/PNG/WebP images (gentle float & breathing ONLY; no fake blink/hair)
 */
export function resolvePortraitRenderLevel(params: {
  manifest?: PortraitManifest | null;
  settings: PortraitAnimationSettings;
  prefersReducedMotion?: boolean;
}): LivingPortraitRenderLevel {
  if (
    !params.settings.enabled ||
    params.settings.quality === 'off' ||
    params.settings.reducedMotion ||
    params.prefersReducedMotion
  ) {
    return 'static';
  }

  const validated = validatePortraitManifest(params.manifest);
  if (validated.valid && validated.layerCount >= 2) {
    return 'layered';
  }

  return 'basic';
}

export const DEFAULT_PORTRAIT_ANIMATION_SETTINGS: PortraitAnimationSettings = {
  enabled: true,
  quality: 'normal',
  eyeBlinking: true,
  hairPhysics: true,
  breathing: true,
  headMovement: true,
  speakingAnimation: true,
  expressionAnimations: true,
  reducedMotion: false,
};

export function normalizePortraitAnimationSettings(
  raw: Partial<PortraitAnimationSettings> | null | undefined,
  legacyAnimationsEnabled?: boolean,
): PortraitAnimationSettings {
  const src = raw && typeof raw === 'object' ? raw : {};
  const quality =
    src.quality === 'off' || src.quality === 'low' || src.quality === 'normal' || src.quality === 'high'
      ? src.quality
      : DEFAULT_PORTRAIT_ANIMATION_SETTINGS.quality;

  const enabled =
    typeof src.enabled === 'boolean'
      ? src.enabled
      : typeof legacyAnimationsEnabled === 'boolean'
        ? legacyAnimationsEnabled
        : DEFAULT_PORTRAIT_ANIMATION_SETTINGS.enabled;

  return {
    enabled,
    quality,
    eyeBlinking: typeof src.eyeBlinking === 'boolean' ? src.eyeBlinking : true,
    hairPhysics: typeof src.hairPhysics === 'boolean' ? src.hairPhysics : true,
    breathing: typeof src.breathing === 'boolean' ? src.breathing : true,
    headMovement: typeof src.headMovement === 'boolean' ? src.headMovement : true,
    speakingAnimation: typeof src.speakingAnimation === 'boolean' ? src.speakingAnimation : true,
    expressionAnimations:
      typeof src.expressionAnimations === 'boolean' ? src.expressionAnimations : true,
    reducedMotion: typeof src.reducedMotion === 'boolean' ? src.reducedMotion : false,
  };
}

function encodeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

/**
 * Generates an optional offline layered anime character rig manifest
 * using genuine separated transparent SVG layers (`back_hair`, `body`, `neck`, `head`,
 * `eyes_open`, `iris_left`, `iris_right`, `eyes_closed`, `eyebrows`, `mouth`,
 * `front_hair`, `left_hair`, `right_hair`, `hair_tips`, `accessories`) for showcasing
 * and testing full Level 2 animation without requiring external paid assets.
 */
export function createShowcaseLayeredManifest(params: {
  characterId: string;
  accentHex?: string;
  hairHex?: string;
  eyeHex?: string;
  role?: string;
  personality?: string;
}): PortraitManifest {
  const accent = params.accentHex || '#7c5cff';
  const hairMain = params.hairHex || '#cbd5e1';
  const hairShade = '#64748b';
  const eyeColor = params.eyeHex || '#38bdf8';
  const profileId = inferPortraitProfileId({
    role: params.role,
    personality: params.personality,
  });

  const layerSvg = (inner: string) =>
    encodeSvgDataUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300" width="240" height="300">${inner}</svg>`,
    );

  const layers: PortraitManifest['layers'] = {
    back_hair: {
      key: 'back_hair',
      pivotX: 0.5,
      pivotY: 0.25,
      src: layerSvg(`
        <path d="M52,95 C42,155 42,225 56,272 C75,260 95,256 120,256 C145,256 165,260 184,272 C198,225 198,155 188,95 C178,52 152,32 120,32 C88,32 62,52 52,95 Z" fill="${hairShade}" />
      `),
    },
    hair_tips: {
      key: 'hair_tips',
      pivotX: 0.5,
      pivotY: 0.58,
      src: layerSvg(`
        <path d="M52,215 Q42,262 62,286 Q72,260 76,225 Z" fill="${hairMain}" opacity="0.92"/>
        <path d="M188,215 Q198,262 178,286 Q168,260 164,225 Z" fill="${hairMain}" opacity="0.92"/>
      `),
    },
    body: {
      key: 'body',
      pivotX: 0.5,
      pivotY: 0.9,
      src: layerSvg(`
        <path d="M44,300 C48,242 74,216 120,216 C166,216 192,242 196,300 Z" fill="#1e293b"/>
        <path d="M84,218 L120,264 L156,218 L142,214 L120,238 L98,214 Z" fill="${accent}"/>
        <path d="M96,218 L120,248 L144,218" fill="none" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
      `),
    },
    neck: {
      key: 'neck',
      pivotX: 0.5,
      pivotY: 0.72,
      src: layerSvg(`
        <rect x="104" y="176" width="32" height="50" rx="12" fill="#fde6d8"/>
        <path d="M104,185 Q120,202 136,185 L136,198 Q120,210 104,198 Z" fill="#eab89d" opacity="0.55"/>
      `),
    },
    head: {
      key: 'head',
      pivotX: 0.5,
      pivotY: 0.62,
      src: layerSvg(`
        <ellipse cx="73" cy="126" rx="5.5" ry="10" fill="#fde2d4"/>
        <ellipse cx="167" cy="126" rx="5.5" ry="10" fill="#fde2d4"/>
        <path d="M74,98 C74,64 95,48 120,48 C145,48 166,64 166,98 C166,140 144,183 120,187 C96,183 74,140 74,98 Z" fill="#fff2ea"/>
        <path d="M76,102 Q120,116 164,102 L164,86 Q120,76 76,86 Z" fill="#f3cbb8" opacity="0.32"/>
        <path d="M118.5,137 L120.5,142.5 L117.5,144" fill="none" stroke="#d99f86" stroke-width="1.5" stroke-linecap="round"/>
      `),
    },
    eyes_open: {
      key: 'eyes_open',
      pivotX: 0.5,
      pivotY: 0.41,
      src: layerSvg(`
        <ellipse cx="97.5" cy="122" rx="12.5" ry="7.6" fill="#ffffff"/>
        <ellipse cx="142.5" cy="122" rx="12.5" ry="7.6" fill="#ffffff"/>
        <path d="M83,118.5 Q97.5,110.5 111.5,119.5" fill="none" stroke="#1e293b" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M128.5,119.5 Q142.5,110.5 157,118.5" fill="none" stroke="#1e293b" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M89,128.5 Q97.5,130.5 106,128.5" fill="none" stroke="#64748b" stroke-width="1.2" opacity="0.45" stroke-linecap="round"/>
        <path d="M134,128.5 Q142.5,130.5 151,128.5" fill="none" stroke="#64748b" stroke-width="1.2" opacity="0.45" stroke-linecap="round"/>
      `),
    },
    iris_left: {
      key: 'iris_left',
      pivotX: 0.406,
      pivotY: 0.406,
      src: layerSvg(`
        <ellipse cx="97.5" cy="122.2" rx="6.6" ry="7.1" fill="${eyeColor}"/>
        <path d="M91,120 Q97.5,114.5 104,120 L104,122.5 Q97.5,120 91,122.5 Z" fill="#0f172a" opacity="0.48"/>
        <ellipse cx="97.5" cy="122.5" rx="3.1" ry="3.4" fill="#0f172a"/>
        <ellipse cx="97.5" cy="126.2" rx="4.2" ry="1.8" fill="#ffffff" opacity="0.42"/>
        <circle cx="94.6" cy="119.4" r="2.0" fill="#ffffff"/>
        <circle cx="100.6" cy="124.8" r="1.0" fill="#ffffff" opacity="0.9"/>
      `),
    },
    iris_right: {
      key: 'iris_right',
      pivotX: 0.594,
      pivotY: 0.406,
      src: layerSvg(`
        <ellipse cx="142.5" cy="122.2" rx="6.6" ry="7.1" fill="${eyeColor}"/>
        <path d="M136,120 Q142.5,114.5 149,120 L149,122.5 Q142.5,120 136,122.5 Z" fill="#0f172a" opacity="0.48"/>
        <ellipse cx="142.5" cy="122.5" rx="3.1" ry="3.4" fill="#0f172a"/>
        <ellipse cx="142.5" cy="126.2" rx="4.2" ry="1.8" fill="#ffffff" opacity="0.42"/>
        <circle cx="139.6" cy="119.4" r="2.0" fill="#ffffff"/>
        <circle cx="145.6" cy="124.8" r="1.0" fill="#ffffff" opacity="0.9"/>
      `),
    },
    eyes_closed: {
      key: 'eyes_closed',
      pivotX: 0.5,
      pivotY: 0.41,
      src: layerSvg(`
        <path d="M84,122 Q97.5,127.5 111,121.5" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M129,121.5 Q142.5,127.5 156,122" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
      `),
    },
    eyebrows: {
      key: 'eyebrows',
      pivotX: 0.5,
      pivotY: 0.35,
      src: layerSvg(`
        <path d="M84,106 Q97,102.5 110,106.5" fill="none" stroke="#334155" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M130,106.5 Q143,102.5 156,106" fill="none" stroke="#334155" stroke-width="2.1" stroke-linecap="round"/>
      `),
    },
    mouth: {
      key: 'mouth',
      pivotX: 0.5,
      pivotY: 0.535,
      src: layerSvg(`
        <path d="M112,160.5 Q120,164 128,160.5" fill="none" stroke="#b4535a" stroke-width="2.1" stroke-linecap="round"/>
      `),
    },
    left_hair: {
      key: 'left_hair',
      pivotX: 0.32,
      pivotY: 0.25,
      src: layerSvg(`
        <path d="M74,72 C55,112 51,164 62,216 C70,190 76,158 79,115 Z" fill="${hairMain}"/>
        <path d="M68,94 C60,132 58,168 64,200" fill="none" stroke="${hairShade}" stroke-width="2" opacity="0.35" stroke-linecap="round"/>
      `),
    },
    right_hair: {
      key: 'right_hair',
      pivotX: 0.68,
      pivotY: 0.25,
      src: layerSvg(`
        <path d="M166,72 C185,112 189,164 178,216 C170,190 164,158 161,115 Z" fill="${hairMain}"/>
        <path d="M172,94 C180,132 182,168 176,200" fill="none" stroke="${hairShade}" stroke-width="2" opacity="0.35" stroke-linecap="round"/>
      `),
    },
    front_hair: {
      key: 'front_hair',
      pivotX: 0.5,
      pivotY: 0.18,
      src: layerSvg(`
        <path d="M64,88 C71,44 95,30 120,30 C145,30 169,44 176,88 C163,73 151,76 142,106 C137,80 129,76 121,108 C113,76 105,80 98,106 C89,76 77,73 64,88 Z" fill="${hairMain}"/>
        <path d="M84,65 Q120,53 156,65" fill="none" stroke="#ffffff" stroke-width="2.4" opacity="0.52" stroke-linecap="round"/>
      `),
    },
    accessories: {
      key: 'accessories',
      pivotX: 0.68,
      pivotY: 0.22,
      src: layerSvg(`
        <polygon points="164,60 172,70 164,80 156,70" fill="${accent}" stroke="#ffffff" stroke-width="1.5"/>
      `),
    },
  };

  const mouthShapes: PortraitManifest['mouthShapes'] = {
    closed: layers.mouth!.src,
    small: layerSvg(
      `<ellipse cx="120" cy="161" rx="4.5" ry="3.2" fill="#9f3e48" stroke="#7f1d1d" stroke-width="1.2"/>`,
    ),
    medium: layerSvg(
      `<ellipse cx="120" cy="162" rx="6.5" ry="5.5" fill="#881337" stroke="#7f1d1d" stroke-width="1.2"/><path d="M116,158 Q120,159.5 124,158" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`,
    ),
    wide: layerSvg(
      `<ellipse cx="120" cy="162" rx="8.2" ry="7.2" fill="#881337" stroke="#7f1d1d" stroke-width="1.2"/><ellipse cx="120" cy="166" rx="4.5" ry="2.2" fill="#fb7185"/>`,
    ),
    smile: layerSvg(
      `<path d="M110,159 Q120,167 130,159" fill="none" stroke="#b4535a" stroke-width="2.4" stroke-linecap="round"/>`,
    ),
  };

  return {
    characterId: params.characterId,
    version: 1,
    baseSize: { width: 240, height: 300 },
    profileId,
    layerOrder: DEFAULT_PORTRAIT_LAYER_ORDER,
    layers,
    mouthShapes,
    eyePositions: {
      leftEye: { x: 0.408, y: 0.406, width: 0.1, height: 0.064, maxGazeX: 3.1, maxGazeY: 2.0 },
      rightEye: { x: 0.592, y: 0.406, width: 0.1, height: 0.064, maxGazeX: 3.1, maxGazeY: 2.0 },
      eyelidStyle: 'lash',
    },
  };
}
