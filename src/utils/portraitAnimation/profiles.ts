import type { EmotionKey, VoiceToneId } from '../../types';
import type {
  PortraitAnimationState,
  PortraitExpression,
  PortraitManifest,
  PortraitProfileConfig,
  PortraitProfileId,
} from './types';

export const PORTRAIT_ANIMATION_PROFILES: Record<
  Exclude<PortraitProfileId, 'custom'>,
  PortraitProfileConfig
> = {
  calm_reserved: {
    id: 'calm_reserved',
    label: 'Calm & Reserved',
    blinkIntervalMinSec: 3.6,
    blinkIntervalMaxSec: 5.8,
    blinkDurationMs: 145,
    doubleBlinkChance: 0.1,
    gazeShiftFrequency: 0.45,
    shyGazeBias: 0.12,
    hair: {
      bangsSwayAmp: 0.55,
      sideHairSwayAmp: 1.05,
      longHairSwayAmp: 1.45,
      tipsFollowThrough: 0.45,
      stiffness: 18,
      damping: 6.8,
      speedMultiplier: 0.85,
    },
    head: {
      maxTiltDeg: 0.95,
      maxOffsetX: 1.0,
      maxOffsetY: 1.1,
      bodySwayX: 0.8,
      speedMultiplier: 0.82,
    },
    breathing: {
      torsoLiftPx: 1.1,
      shoulderLiftPx: 0.85,
      scaleAmp: 0.0045,
      cycleSeconds: 4.4,
    },
  },
  energetic: {
    id: 'energetic',
    label: 'Energetic',
    blinkIntervalMinSec: 2.5,
    blinkIntervalMaxSec: 4.3,
    blinkDurationMs: 128,
    doubleBlinkChance: 0.24,
    gazeShiftFrequency: 1.0,
    shyGazeBias: 0.05,
    hair: {
      bangsSwayAmp: 0.95,
      sideHairSwayAmp: 1.75,
      longHairSwayAmp: 2.4,
      tipsFollowThrough: 0.72,
      stiffness: 25,
      damping: 5.8,
      speedMultiplier: 1.22,
    },
    head: {
      maxTiltDeg: 1.85,
      maxOffsetX: 1.7,
      maxOffsetY: 1.85,
      bodySwayX: 1.4,
      speedMultiplier: 1.24,
    },
    breathing: {
      torsoLiftPx: 1.55,
      shoulderLiftPx: 1.15,
      scaleAmp: 0.0065,
      cycleSeconds: 3.3,
    },
  },
  shy: {
    id: 'shy',
    label: 'Shy',
    blinkIntervalMinSec: 2.7,
    blinkIntervalMaxSec: 4.9,
    blinkDurationMs: 150,
    doubleBlinkChance: 0.22,
    gazeShiftFrequency: 0.85,
    shyGazeBias: 0.65,
    hair: {
      bangsSwayAmp: 0.7,
      sideHairSwayAmp: 1.25,
      longHairSwayAmp: 1.75,
      tipsFollowThrough: 0.55,
      stiffness: 20,
      damping: 6.4,
      speedMultiplier: 0.95,
    },
    head: {
      maxTiltDeg: 1.35,
      maxOffsetX: 1.15,
      maxOffsetY: 1.2,
      bodySwayX: 0.95,
      speedMultiplier: 0.92,
    },
    breathing: {
      torsoLiftPx: 1.2,
      shoulderLiftPx: 0.95,
      scaleAmp: 0.005,
      cycleSeconds: 3.8,
    },
  },
  elegant: {
    id: 'elegant',
    label: 'Elegant',
    blinkIntervalMinSec: 3.4,
    blinkIntervalMaxSec: 5.5,
    blinkDurationMs: 165,
    doubleBlinkChance: 0.08,
    gazeShiftFrequency: 0.52,
    shyGazeBias: 0.08,
    hair: {
      bangsSwayAmp: 0.65,
      sideHairSwayAmp: 1.35,
      longHairSwayAmp: 2.05,
      tipsFollowThrough: 0.68,
      stiffness: 16,
      damping: 6.6,
      speedMultiplier: 0.88,
    },
    head: {
      maxTiltDeg: 1.15,
      maxOffsetX: 1.05,
      maxOffsetY: 1.0,
      bodySwayX: 0.85,
      speedMultiplier: 0.78,
    },
    breathing: {
      torsoLiftPx: 1.15,
      shoulderLiftPx: 0.9,
      scaleAmp: 0.0048,
      cycleSeconds: 4.2,
    },
  },
  sleepy: {
    id: 'sleepy',
    label: 'Sleepy',
    blinkIntervalMinSec: 3.1,
    blinkIntervalMaxSec: 5.9,
    blinkDurationMs: 178,
    doubleBlinkChance: 0.14,
    gazeShiftFrequency: 0.3,
    shyGazeBias: 0.2,
    hair: {
      bangsSwayAmp: 0.45,
      sideHairSwayAmp: 0.9,
      longHairSwayAmp: 1.25,
      tipsFollowThrough: 0.42,
      stiffness: 14,
      damping: 7.2,
      speedMultiplier: 0.72,
    },
    head: {
      maxTiltDeg: 1.1,
      maxOffsetX: 0.85,
      maxOffsetY: 0.9,
      bodySwayX: 0.7,
      speedMultiplier: 0.68,
    },
    breathing: {
      torsoLiftPx: 1.35,
      shoulderLiftPx: 0.95,
      scaleAmp: 0.0055,
      cycleSeconds: 4.9,
    },
  },
};

export function inferPortraitProfileId(params: {
  role?: string;
  personality?: string;
  mood?: string;
  voiceTone?: VoiceToneId;
}): Exclude<PortraitProfileId, 'custom'> {
  const combined = `${params.role || ''} ${params.personality || ''} ${params.mood || ''}`.toLowerCase();
  if (/(ง่วง|หลับ|เหนื่อย|sleepy|drowsy|tired)/.test(combined)) {
    return 'sleepy';
  }
  if (/(ขี้อาย|เขิน|ประหม่า|shy|timid|tsundere)/.test(combined) || params.voiceTone === 'tsundere') {
    return 'shy';
  }
  if (
    /(ร่าเริง|สดใส|ตื่นเต้น|energetic|genki|playful|ฮันเตอร์|นักผจญภัย)/.test(combined) ||
    params.voiceTone === 'genki' ||
    params.voiceTone === 'playful'
  ) {
    return 'energetic';
  }
  if (
    /(ขุนนาง|ราชินี|เจ้าหญิง|สง่างาม|elegant|ojousama|ara_ara)/.test(combined) ||
    params.voiceTone === 'ojousama' ||
    params.voiceTone === 'ara_ara'
  ) {
    return 'elegant';
  }
  if (
    params.voiceTone === 'kuudere' ||
    params.voiceTone === 'stoic' ||
    params.voiceTone === 'melancholic'
  ) {
    return 'calm_reserved';
  }
  return 'calm_reserved';
}

export function resolveCharacterProfile(params: {
  profileId?: PortraitProfileId;
  manifest?: PortraitManifest | null;
  role?: string;
  personality?: string;
  mood?: string;
  voiceTone?: VoiceToneId;
}): PortraitProfileConfig {
  const effectiveId =
    params.profileId && params.profileId !== 'custom'
      ? params.profileId
      : params.manifest?.profileId && params.manifest.profileId !== 'custom'
        ? params.manifest.profileId
        : inferPortraitProfileId(params);

  const base = PORTRAIT_ANIMATION_PROFILES[effectiveId] || PORTRAIT_ANIMATION_PROFILES.calm_reserved;
  const custom = params.manifest?.customProfile;
  return {
    ...base,
    ...custom,
    id: params.profileId === 'custom' || params.manifest?.profileId === 'custom' ? 'custom' : effectiveId,
    hair: {
      ...base.hair,
      ...(custom?.hair || {}),
      ...(params.manifest?.hairParams || {}),
    },
    head: {
      ...base.head,
      ...(custom?.head || {}),
      ...(params.manifest?.headParams || {}),
    },
    breathing: {
      ...base.breathing,
      ...(custom?.breathing || {}),
      ...(params.manifest?.breathingParams || {}),
    },
  };
}

export function mapEmotionToPortraitExpression(
  emotionKey: EmotionKey = 'neutral',
  mood = '',
  isSleeping = false,
  customMappings?: Partial<Record<EmotionKey, PortraitExpression>>,
): PortraitExpression {
  if (isSleeping) return 'sleepy';
  const moodLower = mood.toLowerCase();
  if (/(หลับ|ง่วง|sleepy|slumber)/.test(moodLower)) return 'sleepy';
  if (/(เหนื่อย|ล้า|tired|exhausted)/.test(moodLower)) return 'tired';
  if (/(สับสน|งง|confused)/.test(moodLower)) return 'confused';
  if (/(สงสัย|อยากรู้|curious|ประเมิน|สังเกต)/.test(moodLower) && emotionKey === 'mystery') {
    return 'curious';
  }
  if (/(ตื่นเต้น|ฮึกเหิม|excited)/.test(moodLower)) return 'excited';

  if (customMappings && customMappings[emotionKey]) {
    return customMappings[emotionKey]!;
  }

  switch (emotionKey) {
    case 'blush':
      return /(เขินอาย|ขี้อาย|หลบตา|shy)/.test(moodLower) ? 'shy' : 'embarrassed';
    case 'warm':
      return 'happy';
    case 'sad':
      return 'sad';
    case 'angry':
      return 'angry';
    case 'shock':
      return 'surprised';
    case 'action':
      return 'excited';
    case 'mystery':
      return 'curious';
    case 'smirk':
      return 'happy';
    case 'neutral':
    default:
      return 'neutral';
  }
}

export function mapExpressionToAnimationState(
  expression: PortraitExpression,
  options: {
    isSpeaking?: boolean;
    isThinking?: boolean;
    isListening?: boolean;
    isReacting?: boolean;
    isSleeping?: boolean;
  } = {},
): PortraitAnimationState {
  if (options.isSleeping || expression === 'sleepy') return 'sleeping';
  if (options.isSpeaking) return 'speaking';
  if (options.isReacting) return 'reacting';
  if (options.isThinking) return 'thinking';
  if (options.isListening) return 'listening';
  if (expression === 'happy' || expression === 'excited') return 'happy';
  if (expression === 'sad' || expression === 'tired') return 'sad';
  if (expression === 'angry') return 'angry';
  if (expression === 'surprised') return 'surprised';
  return 'idle';
}
