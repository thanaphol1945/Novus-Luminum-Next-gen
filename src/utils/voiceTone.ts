import type { CastMember, EmotionKey, GenderOption, VoiceToneId } from '../types';

export interface VoiceToneProfile {
  id: VoiceToneId;
  label: string;
  shortLabel: string;
  description: string;
  sampleLine: string;
  aiDirective: string;
  tts: {
    pitch: number;
    rateMultiplier: number;
    pauseMs: number;
    preferredPitchHint: 'high' | 'mid' | 'low';
  };
}

export const VOICE_TONE_PROFILES: Record<VoiceToneId, VoiceToneProfile> = {
  tsundere: {
    id: 'tsundere',
    label: 'ซึนเดเระ (Tsundere)',
    shortLabel: 'Tsundere',
    description: 'ปากแข็ง พูดประชดประชันปนห่วงใย มีจังหวะชะงักเมื่อเขินอาย',
    sampleLine: 'ชะ-เชอะ! อย่าเข้าใจผิดนะ ฉันไม่ได้เป็นห่วงนายสักหน่อย!',
    aiDirective:
      'พูดแบบซึนเดเระ (Tsundere): ปากแข็ง ขี้ประชดเล็กน้อยแต่แอบห่วงใย ใช้น้ำเสียงแข็งขึ้นหรือชะงักติดอ่างสั้นๆ เช่น "นะ-นี่!", "ไม่ใช่อย่างนั้นสักหน่อย!" เมื่อถูกจี้จุดหรือเขินอาย',
    tts: {
      pitch: 1.16,
      rateMultiplier: 1.07,
      pauseMs: 130,
      preferredPitchHint: 'high',
    },
  },
  kuudere: {
    id: 'kuudere',
    label: 'คูลเดเระ (Kuudere)',
    shortLabel: 'Kuudere',
    description: 'นิ่งสงบ เยือกเย็น พูดสั้นกระชับไร้คำฟุ่มเฟือย แต่มั่นคง',
    sampleLine: '...เข้าใจแล้ว ถ้านั่นคือการตัดสินใจของนาย ฉันก็จะตามไปเงียบๆ',
    aiDirective:
      'พูดแบบคูลเดเระ (Kuudere): น้ำเสียงราบเรียบ เยือกเย็น ประโยคสั้นกระชับ ตรงประเด็น ใช้จังหวะเว้นวรรค "..." อย่างสุขุม แสดงความห่วงใยผ่านการกระทำมากกว่าคำหวาน',
    tts: {
      pitch: 0.94,
      rateMultiplier: 0.9,
      pauseMs: 260,
      preferredPitchHint: 'mid',
    },
  },
  genki: {
    id: 'genki',
    label: 'เกงกิ / สดใส (Genki)',
    shortLabel: 'Genki',
    description: 'พลังล้น กระตือรือร้น ร่าเริง จังหวะพูดเร็วและเป็นกันเอง',
    sampleLine: 'เฮ้! ไปลุยกันเลยเถอะ อยู่ตรงนี้เฉยๆ เดี๋ยวก็ไม่ทันการณ์หรอก!',
    aiDirective:
      'พูดแบบเกงกิ (Genki): ร่าเริง พลังงานสูง กระตือรือร้น มีคำอุทานสดใสและจังหวะพูดที่ฉับไว กระตุ้นบรรยากาศให้มีชีวิตชีวาอยู่เสมอ',
    tts: {
      pitch: 1.24,
      rateMultiplier: 1.16,
      pauseMs: 90,
      preferredPitchHint: 'high',
    },
  },
  ojousama: {
    id: 'ojousama',
    label: 'คุณหนูผู้สูงศักดิ์ (Ojousama)',
    shortLabel: 'Ojousama',
    description: 'สง่างาม มีชั้นเชิง วางตัวสูงศักดิ์และใช้ถ้อยคำประณีตเฉียบคม',
    sampleLine: 'น่าสนใจดีนี่คะ... หากท่านมั่นใจในข้อเสนอนี้ ดิฉันจะลองรับฟังดูสักครั้งก็ได้',
    aiDirective:
      'พูดแบบคุณหนูราชสำนัก (Ojousama): ใช้ถ้อยคำสุภาพสูงศักดิ์ มีจังหวะจะโคนสง่างามแฝงความทระนงและชั้นเชิง (เช่น คะ/ดิฉัน/ท่าน) เหมือนกำลังต่อรองในงานเลี้ยงชนชั้นสูง',
    tts: {
      pitch: 1.12,
      rateMultiplier: 0.95,
      pauseMs: 220,
      preferredPitchHint: 'high',
    },
  },
  ara_ara: {
    id: 'ara_ara',
    label: 'พี่สาวอบอุ่น / เย้ายวน (Ara-Ara)',
    shortLabel: 'Ara-Ara',
    description: 'นุ่มนวล ใจเย็น อ่อนโยนปนหยอกเย้า ฟังดูผ่อนคลายแต่น่าค้นหา',
    sampleLine: 'แหมๆ... ดูเหมือนเธอจะเจอเรื่องลำบากเข้าอีกแล้วสินะคะ ให้ฉันช่วยไหมล่ะ?',
    aiDirective:
      'พูดแบบพี่สาวใจดี/เย้ายวน (Ara-Ara): น้ำเสียงนุ่มนวล ทอดจังหวะอ่อนโยน แฝงรอยยิ้มหยอกเย้าอย่างผู้ใหญ่ที่อ่านสถานการณ์ขาด ทำให้คู่สนทนาเสียอาการได้ง่าย',
    tts: {
      pitch: 0.99,
      rateMultiplier: 0.88,
      pauseMs: 280,
      preferredPitchHint: 'mid',
    },
  },
  stoic: {
    id: 'stoic',
    label: 'สุขุมหนักแน่น (Stoic)',
    shortLabel: 'Stoic',
    description: 'เคร่งขรึม จริงจัง น้ำเสียงทุ้มต่ำและเต็มไปด้วยความรับผิดชอบ',
    sampleLine: 'อย่าประมาทเด็ดขาด รักษาระยะห่างไว้แล้วค่อยลงมือเมื่อสัญญาณมาถึง',
    aiDirective:
      'พูดแบบสุขุมหนักแน่น (Stoic): น้ำเสียงจริงจัง ทุ้มมั่นคง ไม่ตื่นตระหนก พูดเฉพาะสิ่งที่สำคัญหรือคำเตือนเชิงยุทธวิธีอย่างตรงไปตรงมา',
    tts: {
      pitch: 0.82,
      rateMultiplier: 0.92,
      pauseMs: 230,
      preferredPitchHint: 'low',
    },
  },
  playful: {
    id: 'playful',
    label: 'ขี้เล่นเจ้าเล่ห์ (Playful)',
    shortLabel: 'Playful',
    description: 'กวนประสาทนิดๆ ชอบแหย่ หยั่งเชิงด้วยมุกและน้ำเสียงรื่นเริง',
    sampleLine: 'ฮ่าๆ หน้าตาจริงจังแบบนั้นน่ะ ระวังโดนหลอกไม่รู้ตัวเอานะคุณฮีโร่',
    aiDirective:
      'พูดแบบขี้เล่นเจ้าเล่ห์ (Playful): ชอบยิ้มมุมปาก หยอกล้อหรือกวนประสาทคู่สนทนา ใช้น้ำเสียงกึ่งจริงกึ่งเล่นเพื่อทดสอบปฏิกิริยาอีกฝ่าย',
    tts: {
      pitch: 1.1,
      rateMultiplier: 1.08,
      pauseMs: 130,
      preferredPitchHint: 'mid',
    },
  },
  melancholic: {
    id: 'melancholic',
    label: 'เศร้าลึกซึ้ง (Melancholic)',
    shortLabel: 'Melancholic',
    description: 'แผ่วเบา อ่อนล้า แฝงความทรงจำและอารมณ์ที่เปราะบาง',
    sampleLine: '...หากวันนั้นฉันตัดสินใจเร็วกว่านี้ บางทีทุกอย่างอาจไม่จบลงแบบนี้ก็ได้',
    aiDirective:
      'พูดแบบเศร้าลึกซึ้ง (Melancholic): น้ำเสียงแผ่วเบา ทอดถอนใจ ใช้ถ้อยคำที่สะท้อนบาดแผลในใจหรือความลังเลอย่างอ่อนโยน',
    tts: {
      pitch: 0.9,
      rateMultiplier: 0.84,
      pauseMs: 320,
      preferredPitchHint: 'low',
    },
  },
  dramatic: {
    id: 'dramatic',
    label: 'ดุดันทรงพลัง (Dramatic)',
    shortLabel: 'Dramatic',
    description: 'เข้มข้น เปี่ยมอำนาจและแรงกดดัน ราวกับฉากไคลแมกซ์อนิเมะ',
    sampleLine: 'จงจำชื่อนี้ไว้ให้ดี เพราะนับจากวินาทีนี้ไป โชคชะตาของที่นี่จะเปลี่ยนไปตลอดกาล!',
    aiDirective:
      'พูดแบบดุดันทรงพลัง (Dramatic): น้ำเสียงเข้มข้น เปี่ยมบารมีและแรงกดดันทางจิตวิทยา ใช้ถ้อยคำเฉียบขาดทรงพลังราวกับตัวละครสำคัญในฉากไคลแมกซ์',
    tts: {
      pitch: 0.86,
      rateMultiplier: 1.03,
      pauseMs: 190,
      preferredPitchHint: 'low',
    },
  },
  neutral: {
    id: 'neutral',
    label: 'ธรรมชาติสมดุล (Neutral)',
    shortLabel: 'Neutral',
    description: 'น้ำเสียงเป็นธรรมชาติ ชัดถ้อยชัดคำ ปรับเปลี่ยนตามสถานการณ์',
    sampleLine: 'เอาล่ะ ดูเหมือนสถานการณ์ตรงหน้ากำลังเปลี่ยนไปแล้ว ลองตรวจสอบดูกันเถอะ',
    aiDirective:
      'พูดด้วยน้ำเสียงธรรมชาติสมดุล (Neutral): ชัดเจน จริงใจ และปรับอารมณ์ลื่นไหลไปตามสถานการณ์จริงในฉาก',
    tts: {
      pitch: 1.0,
      rateMultiplier: 1.0,
      pauseMs: 160,
      preferredPitchHint: 'mid',
    },
  },
};

export const VOICE_TONE_OPTIONS: VoiceToneProfile[] = Object.values(VOICE_TONE_PROFILES);

export function normalizeVoiceToneId(raw?: unknown): VoiceToneId {
  const key = String(raw || '').trim().toLowerCase().replace(/[-\s]+/g, '_');
  if (key in VOICE_TONE_PROFILES) {
    return key as VoiceToneId;
  }
  if (/tsun|ซึน/.test(key)) return 'tsundere';
  if (/kuu|คูล|เย็น/.test(key)) return 'kuudere';
  if (/genki|เกงกิ|สดใส|ร่าเริง/.test(key)) return 'genki';
  if (/ojou|คุณหนู|noble|สูงศักดิ์/.test(key)) return 'ojousama';
  if (/ara|พี่สาว|เย้ายวน/.test(key)) return 'ara_ara';
  if (/stoic|สุขุม|ขรึม/.test(key)) return 'stoic';
  if (/playful|กวน|ขี้เล่น|เจ้าเล่ห์/.test(key)) return 'playful';
  if (/melan|เศร้า|หม่น/.test(key)) return 'melancholic';
  if (/drama|ดุดัน|ทรงพลัง|ดยุก/.test(key)) return 'dramatic';
  return 'neutral';
}

export function getVoiceToneProfile(tone?: unknown): VoiceToneProfile {
  return VOICE_TONE_PROFILES[normalizeVoiceToneId(tone)];
}

export function inferDefaultVoiceTone({
  role = '',
  personality = '',
  mood = '',
  gender = 'ไม่ระบุ',
}: {
  role?: string;
  personality?: string;
  mood?: string;
  gender?: GenderOption | string;
}): VoiceToneId {
  const combined = `${role} ${personality} ${mood}`.toLowerCase();
  if (/(ปากแข็ง|ซึน|tsun|ขี้บ่น|ดุแต่ห่วง)/.test(combined)) return 'tsundere';
  if (/(คุณหนู|บุตรีดยุก|ราชสำนัก|ดัชเชส|หยิ่งทระนง|เชือดเฉือน|ojou)/.test(combined)) return 'ojousama';
  if (/(สงบเยือกเย็น|พูดน้อย|เย็นชา|มิโกะ|kuudere|อ่านใจยาก)/.test(combined)) return 'kuudere';
  if (/(กวนประสาท|พูดเร็ว|ขี้เล่น|เจ้าเล่ห์|หยั่งเชิง|playful)/.test(combined)) return 'playful';
  if (/(ร่าเริง|สดใส|พลังล้น|genki)/.test(combined)) return 'genki';
  if (/(เย้ายวน|อบอุ่น|อ่อนโยน|พี่สาว|ara)/.test(combined)) return 'ara_ara';
  if (/(เศร้า|บาดแผล|โดดเดี่ยว|หดหู่)/.test(combined)) return 'melancholic';
  if (/(แกรนด์ดยุก|นายพล|จักรพรรดิ|กุมอำนาจ|บารมี|ดุดัน)/.test(combined)) return 'dramatic';
  if (/(ทหาร|อัศวิน|นักสืบ|นิ่งขรึม|สุขุม|เด็ดขาด|ระวังตัว|stoic)/.test(combined)) return 'stoic';
  return gender === 'ชาย' ? 'stoic' : 'neutral';
}

export function computeTtsProsody(
  voiceTone: VoiceToneId | string | undefined,
  emotion: EmotionKey = 'neutral',
  baseRate = 1.0,
): { pitch: number; rate: number; pauseMs: number } {
  const profile = getVoiceToneProfile(voiceTone);
  let pitch = profile.tts.pitch;
  let rate = (baseRate || 1.0) * profile.tts.rateMultiplier;
  let pauseMs = profile.tts.pauseMs;

  switch (emotion) {
    case 'blush':
      pitch += 0.06;
      rate *= 0.96;
      pauseMs += 40;
      break;
    case 'warm':
      pitch += 0.03;
      rate *= 0.96;
      break;
    case 'angry':
      pitch -= 0.04;
      rate *= 1.08;
      pauseMs = Math.max(70, pauseMs - 40);
      break;
    case 'action':
      pitch += 0.04;
      rate *= 1.12;
      pauseMs = Math.max(60, pauseMs - 60);
      break;
    case 'shock':
      pitch += 0.12;
      rate *= 1.1;
      pauseMs = Math.max(70, pauseMs - 30);
      break;
    case 'sad':
      pitch -= 0.08;
      rate *= 0.88;
      pauseMs += 90;
      break;
    case 'smirk':
      pitch -= 0.02;
      rate *= 0.98;
      break;
    case 'mystery':
      pitch -= 0.05;
      rate *= 0.92;
      pauseMs += 60;
      break;
    default:
      break;
  }

  return {
    pitch: Number(Math.max(0.55, Math.min(1.75, pitch)).toFixed(2)),
    rate: Number(Math.max(0.6, Math.min(1.75, rate)).toFixed(2)),
    pauseMs,
  };
}

export interface SpeechSegment {
  type: 'narration' | 'dialogue';
  text: string;
  speakerName?: string;
  voiceTone: VoiceToneId;
}

export function parseSpeechSegments(
  rawText: string,
  cast: CastMember[] = [],
  protagonistTone: VoiceToneId = 'neutral',
  protagonistName = '',
): SpeechSegment[] {
  const text = String(rawText || '').trim();
  if (!text) return [];

  const primaryCast = cast.find((c) => c.isPrimary) || cast[0] || null;
  const primaryTone = primaryCast?.voiceTone
    ? normalizeVoiceToneId(primaryCast.voiceTone)
    : inferDefaultVoiceTone({
        role: primaryCast?.role,
        mood: primaryCast?.mood,
        gender: primaryCast?.gender,
      });

  const segments: SpeechSegment[] = [];
  const quoteRegex = /["“]([^"”]+)["”]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const cleanNarration = (s: string) =>
    s
      .replace(/\*/g, '')
      .replace(/\[Dungeon Mind[^\]]*\]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

  while ((match = quoteRegex.exec(text)) !== null) {
    const beforeRaw = text.slice(lastIndex, match.index);
    const beforeClean = cleanNarration(beforeRaw);
    if (beforeClean) {
      segments.push({
        type: 'narration',
        text: beforeClean,
        voiceTone: 'neutral',
      });
    }

    const spokenText = match[1].trim();
    if (spokenText) {
      // Look at preceding context (~90 chars) to detect which character is speaking
      const contextWindow = text.slice(Math.max(0, match.index - 90), match.index).toLowerCase();
      let matchedSpeaker: CastMember | undefined;
      let bestMatchPos = -1;

      for (const member of cast) {
        const fullName = member.name.toLowerCase();
        const firstName = fullName.split(/[\s"]/)[0];
        const idxFull = fullName ? contextWindow.lastIndexOf(fullName) : -1;
        const idxFirst = firstName && firstName.length >= 2 ? contextWindow.lastIndexOf(firstName) : -1;
        const pos = Math.max(idxFull, idxFirst);
        if (pos > bestMatchPos) {
          bestMatchPos = pos;
          matchedSpeaker = member;
        }
      }

      const proFirst = protagonistName.toLowerCase().split(/\s+/)[0];
      const proPos =
        proFirst && proFirst.length >= 2 ? contextWindow.lastIndexOf(proFirst) : -1;

      if (proPos > bestMatchPos && proPos >= 0) {
        segments.push({
          type: 'dialogue',
          text: spokenText,
          speakerName: protagonistName,
          voiceTone: normalizeVoiceToneId(protagonistTone),
        });
      } else if (matchedSpeaker) {
        segments.push({
          type: 'dialogue',
          text: spokenText,
          speakerName: matchedSpeaker.name,
          voiceTone: matchedSpeaker.voiceTone
            ? normalizeVoiceToneId(matchedSpeaker.voiceTone)
            : inferDefaultVoiceTone({
                role: matchedSpeaker.role,
                mood: matchedSpeaker.mood,
                gender: matchedSpeaker.gender,
              }),
        });
      } else if (primaryCast) {
        segments.push({
          type: 'dialogue',
          text: spokenText,
          speakerName: primaryCast.name,
          voiceTone: primaryTone,
        });
      } else {
        segments.push({
          type: 'dialogue',
          text: spokenText,
          speakerName: protagonistName || undefined,
          voiceTone: normalizeVoiceToneId(protagonistTone),
        });
      }
    }

    lastIndex = quoteRegex.lastIndex;
  }

  const tailClean = cleanNarration(text.slice(lastIndex));
  if (tailClean) {
    segments.push({
      type: 'narration',
      text: tailClean,
      voiceTone: 'neutral',
    });
  }

  return segments;
}

// --- Authentic Anime Portrait Asset Registry ---

export const PRESET_ANIME_PORTRAITS = {
  ren: '/src/assets/images/anime_portrait_ren_1795766000654.jpg',
  kyra: '/src/assets/images/anime_portrait_kyra_1795765979620.jpg',
  hayate: '/src/assets/images/anime_portrait_hayate_1795766002048.jpg',
  selena: '/src/assets/images/anime_portrait_selena_1795765980457.jpg',
  lucas: '/src/assets/images/anime_portrait_lucas_1795766046102.jpg',
  elisia: '/src/assets/images/anime_portrait_elisia_1795765980878.jpg',
  jin: '/src/assets/images/anime_portrait_jin_1795766002370.jpg',
  mika: '/src/assets/images/anime_portrait_mika_1795765981077.jpg',
  sora: '/src/assets/images/anime_portrait_sora_1795766975991.jpg',
  kaede: '/src/assets/images/anime_portrait_kaede_1795765982708.jpg',
  aria: '/src/assets/images/anime_portrait_aria_1795765982940.jpg',
  severus: '/src/assets/images/anime_portrait_severus_1795766001210.jpg',
  zero: '/src/assets/images/anime_portrait_zero_1795766046319.jpg',
} as const;

export const ARCHETYPE_ANIME_PORTRAITS = {
  knight_m: '/src/assets/images/anime_archetype_knight_m_1795766973718.jpg',
  mage_f: '/src/assets/images/anime_archetype_mage_f_1795766972688.jpg',
  rogue_m: '/src/assets/images/anime_archetype_rogue_m_1795766973677.jpg',
  noble_f: '/src/assets/images/anime_archetype_noble_f_1795766974140.jpg',
  mystic_n: '/src/assets/images/anime_archetype_mystic_n_1795766974340.jpg',
} as const;

export interface PortraitAssetMeta {
  id: string;
  url: string;
  gender: GenderOption;
  label: string;
  eraTags: string[];
  archetypeTags: string[];
}

export const PORTRAIT_ASSET_CATALOG: PortraitAssetMeta[] = [
  // Male (9)
  {
    id: 'knight_m',
    url: ARCHETYPE_ANIME_PORTRAITS.knight_m,
    gender: 'ชาย',
    label: 'อัศวิน / จอมดาบชาย',
    eraTags: ['fantasy', 'medieval', 'isekai', 'action'],
    archetypeTags: ['knight', 'paladin', 'warrior', 'guardian'],
  },
  {
    id: 'rogue_m',
    url: ARCHETYPE_ANIME_PORTRAITS.rogue_m,
    gender: 'ชาย',
    label: 'นักสืบ / นักฆ่า / โร้กชาย',
    eraTags: ['cyberpunk', 'noir', 'dark', 'mystery'],
    archetypeTags: ['rogue', 'detective', 'hacker', 'assassin'],
  },
  {
    id: 'ren',
    url: PRESET_ANIME_PORTRAITS.ren,
    gender: 'ชาย',
    label: 'นักเดินทางต่างโลกชาย (เร็น)',
    eraTags: ['isekai', 'fantasy', 'adventure'],
    archetypeTags: ['adventurer', 'hero', 'traveler'],
  },
  {
    id: 'lucas',
    url: PRESET_ANIME_PORTRAITS.lucas,
    gender: 'ชาย',
    label: 'ดยุก / ขุนนางราชสำนักชาย (ลูคัส)',
    eraTags: ['medieval', 'rofan', 'court', 'politics'],
    archetypeTags: ['noble', 'duke', 'prince', 'commander'],
  },
  {
    id: 'hayate',
    url: PRESET_ANIME_PORTRAITS.hayate,
    gender: 'ชาย',
    label: 'ฮันเตอร์ / นักรบเงาชาย (ฮายาเตะ)',
    eraTags: ['action', 'hunter', 'dark'],
    archetypeTags: ['hunter', 'swordsman', 'shadow'],
  },
  {
    id: 'jin',
    url: PRESET_ANIME_PORTRAITS.jin,
    gender: 'ชาย',
    label: 'สายลับ / มือปราบไซเบอร์ชาย (จิน)',
    eraTags: ['scifi', 'cyberpunk', 'noir'],
    archetypeTags: ['agent', 'detective', 'cyber'],
  },
  {
    id: 'severus',
    url: PRESET_ANIME_PORTRAITS.severus,
    gender: 'ชาย',
    label: 'จอมเวท / มาร์ควิสผู้เคร่งขรึม (เซเวอรัส)',
    eraTags: ['dark', 'medieval', 'fantasy', 'politics'],
    archetypeTags: ['lord', 'strategist', 'mage'],
  },
  {
    id: 'sora',
    url: PRESET_ANIME_PORTRAITS.sora,
    gender: 'ชาย',
    label: 'หนุ่มลึกลับ / นักสำรวจ (โซระ)',
    eraTags: ['mystery', 'modern', 'isekai'],
    archetypeTags: ['scholar', 'traveler', 'mystic'],
  },
  {
    id: 'zero',
    url: PRESET_ANIME_PORTRAITS.zero,
    gender: 'ชาย',
    label: 'ผู้ใช้พลังเงา / เนโครแมนเซอร์ (เซโร่)',
    eraTags: ['dark', 'occult', 'isekai'],
    archetypeTags: ['necromancer', 'shadow', 'monarch'],
  },

  // Female (8)
  {
    id: 'noble_f',
    url: ARCHETYPE_ANIME_PORTRAITS.noble_f,
    gender: 'หญิง',
    label: 'ดัชเชส / บุตรีขุนนางหญิง',
    eraTags: ['medieval', 'rofan', 'court', 'politics'],
    archetypeTags: ['noble', 'duchess', 'princess', 'villainess'],
  },
  {
    id: 'mage_f',
    url: ARCHETYPE_ANIME_PORTRAITS.mage_f,
    gender: 'หญิง',
    label: 'จอมเวท / ผู้พเนจรหญิง',
    eraTags: ['fantasy', 'isekai', 'medieval'],
    archetypeTags: ['mage', 'caster', 'adventurer'],
  },
  {
    id: 'kyra',
    url: PRESET_ANIME_PORTRAITS.kyra,
    gender: 'หญิง',
    label: 'อัศวิน / ทหารรับจ้างหญิง (ไคร่า)',
    eraTags: ['isekai', 'action', 'dark', 'medieval'],
    archetypeTags: ['knight', 'mercenary', 'warrior'],
  },
  {
    id: 'selena',
    url: PRESET_ANIME_PORTRAITS.selena,
    gender: 'หญิง',
    label: 'ฮันเตอร์ / นักรบหญิงผู้เยือกเย็น (เซเลน่า)',
    eraTags: ['action', 'dark', 'fantasy'],
    archetypeTags: ['hunter', 'commander', 'duelist'],
  },
  {
    id: 'elisia',
    url: PRESET_ANIME_PORTRAITS.elisia,
    gender: 'หญิง',
    label: 'เลดี้ราชสำนัก / นักการทูตหญิง (เอลิเซีย)',
    eraTags: ['medieval', 'rofan', 'court', 'marriage'],
    archetypeTags: ['noble', 'queen', 'diplomat'],
  },
  {
    id: 'mika',
    url: PRESET_ANIME_PORTRAITS.mika,
    gender: 'หญิง',
    label: 'แฮกเกอร์ / นักปราชญ์สาว (มิกะ)',
    eraTags: ['cyberpunk', 'scifi', 'modern'],
    archetypeTags: ['hacker', 'scholar', 'operator'],
  },
  {
    id: 'kaede',
    url: PRESET_ANIME_PORTRAITS.kaede,
    gender: 'หญิง',
    label: 'มิโกะ / ผู้รักษาวงเวทหญิง (คาเอเดะ)',
    eraTags: ['fantasy', 'mystery', 'shrine', 'isekai'],
    archetypeTags: ['shrine', 'healer', 'priestess'],
  },
  {
    id: 'aria',
    url: PRESET_ANIME_PORTRAITS.aria,
    gender: 'หญิง',
    label: 'มหาจอมเวท / เลดี้ผมเงิน (อาเรีย)',
    eraTags: ['fantasy', 'isekai', 'medieval', 'harem'],
    archetypeTags: ['archmage', 'noble', 'heroine'],
  },

  // Neutral (1)
  {
    id: 'mystic_n',
    url: ARCHETYPE_ANIME_PORTRAITS.mystic_n,
    gender: 'ไม่ระบุ',
    label: 'ผู้สวมผ้าคลุมลึกลับ (ไม่ระบุเพศ)',
    eraTags: ['isekai', 'dark', 'fantasy', 'mystery'],
    archetypeTags: ['mystic', 'wanderer', 'traveler'],
  },
];

const PORTRAIT_URL_GENDER_MAP: Record<string, GenderOption> = Object.fromEntries(
  PORTRAIT_ASSET_CATALOG.map((item) => [item.url, item.gender]),
);

const CHARACTER_PORTRAIT_KEYWORDS: Array<{
  pattern: RegExp;
  url: string;
  gender: GenderOption;
}> = [
  { pattern: /(ไคร่า|kyra)/i, url: PRESET_ANIME_PORTRAITS.kyra, gender: 'หญิง' },
  { pattern: /(เซเลน่า|selena)/i, url: PRESET_ANIME_PORTRAITS.selena, gender: 'หญิง' },
  { pattern: /(เอลิเซีย|elisia|โรเซนเบิร์ก)/i, url: PRESET_ANIME_PORTRAITS.elisia, gender: 'หญิง' },
  { pattern: /(มิกะ|mika|ซิโร่)/i, url: PRESET_ANIME_PORTRAITS.mika, gender: 'หญิง' },
  { pattern: /(คาเอเดะ|kaede|มินาโมโตะ)/i, url: PRESET_ANIME_PORTRAITS.kaede, gender: 'หญิง' },
  { pattern: /(อาเรีย|aria|โรเซนไฮม์)/i, url: PRESET_ANIME_PORTRAITS.aria, gender: 'หญิง' },
  { pattern: /(เซเวอรัส|severus|น็อคซ์)/i, url: PRESET_ANIME_PORTRAITS.severus, gender: 'ชาย' },
  { pattern: /(คิริโตะ ฮายาเตะ|ฮายาเตะ|hayate)/i, url: PRESET_ANIME_PORTRAITS.hayate, gender: 'ชาย' },
  { pattern: /(ลูคัส|lucas|ฟอน คราวน์)/i, url: PRESET_ANIME_PORTRAITS.lucas, gender: 'ชาย' },
  { pattern: /(จิน ซาโต้|jin)/i, url: PRESET_ANIME_PORTRAITS.jin, gender: 'ชาย' },
  { pattern: /(คาอิโตะ เซโร่|เซโร่|zero)/i, url: PRESET_ANIME_PORTRAITS.zero, gender: 'ชาย' },
  { pattern: /(โซระ|sora)/i, url: PRESET_ANIME_PORTRAITS.sora, gender: 'ชาย' },
  { pattern: /(เร็น|ren)/i, url: PRESET_ANIME_PORTRAITS.ren, gender: 'ชาย' },
];

export function normalizeGenderOption(raw?: string | null): GenderOption {
  const cleaned = (raw || '').trim().toLowerCase();
  if (!cleaned) return 'ไม่ระบุ';
  if (
    cleaned === 'หญิง' ||
    cleaned === 'female' ||
    cleaned === 'f' ||
    cleaned === 'woman' ||
    cleaned === 'girl' ||
    cleaned.includes('หญิง') ||
    cleaned.includes('สาว')
  ) {
    return 'หญิง';
  }
  if (
    cleaned === 'ชาย' ||
    cleaned === 'male' ||
    cleaned === 'm' ||
    cleaned === 'man' ||
    cleaned === 'boy' ||
    cleaned.includes('ชาย') ||
    cleaned.includes('หนุ่ม')
  ) {
    return 'ชาย';
  }
  return 'ไม่ระบุ';
}

export function getPortraitCatalogGender(url?: string): GenderOption | null {
  if (!url) return null;
  return PORTRAIT_URL_GENDER_MAP[url] ?? null;
}

function encodeGenderTag(gender: GenderOption): 'male' | 'female' | 'neutral' {
  if (gender === 'ชาย') return 'male';
  if (gender === 'หญิง') return 'female';
  return 'neutral';
}

function hashSeedString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function isProceduralAnimePortrait(url?: string): boolean {
  if (!url || !url.startsWith('data:image/svg+xml')) return false;
  return (
    url.includes('data-nl-procedural%3D%221%22') ||
    url.includes('data-nl-procedural="1"')
  );
}

export function generateUniqueProceduralAnimePortrait({
  name = '',
  gender = 'ไม่ระบุ',
  role = '',
  seed = '',
  variantIndex = 0,
}: {
  name?: string;
  gender?: string;
  role?: string;
  seed?: string;
  variantIndex?: number;
}): string {
  const lockedGender = normalizeGenderOption(gender);
  const genderTag = encodeGenderTag(lockedGender);
  const hash = hashSeedString(`${name}|${lockedGender}|${role}|${seed}|${variantIndex}`);

  const bgPalettes = [
    ['#10182f', '#312e81', '#6366f1'],
    ['#18122b', '#4c1d95', '#a855f7'],
    ['#0f1c24', '#134e4a', '#2dd4bf'],
    ['#22101a', '#881337', '#f43f5e'],
    ['#111827', '#1e3a8a', '#38bdf8'],
    ['#1c1917', '#78350f', '#f59e0b'],
  ];
  const hairPalettes = [
    ['#1e293b', '#0f172a'],
    ['#e2e8f0', '#94a3b8'],
    ['#7f1d1d', '#dc2626'],
    ['#312e81', '#6366f1'],
    ['#92400e', '#d97706'],
    ['#064e3b', '#10b981'],
    ['#581c87', '#c084fc'],
    ['#f3e8ff', '#a855f7'],
  ];
  const eyePalettes = ['#38bdf8', '#f43f5e', '#fbbf24', '#34d399', '#a78bfa', '#fb7185'];
  const skinTones = ['#fde6d8', '#f9d5c0', '#f3c6ae', '#ffe4d6'];

  const [bgA, bgB, accent] = bgPalettes[hash % bgPalettes.length];
  const [hairMain, hairShadow] = hairPalettes[(hash >>> 3) % hairPalettes.length];
  const eyeColor = eyePalettes[(hash >>> 6) % eyePalettes.length];
  const skin = skinTones[(hash >>> 9) % skinTones.length];
  const hairStyle = (hash >>> 11) % 3;
  const accessoryStyle = (hash >>> 13) % 3;

  const backHair =
    lockedGender === 'หญิง'
      ? hairStyle === 0
        ? `<path d="M58 95 Q50 185 68 258 L172 258 Q190 185 182 95 Q172 48 120 46 Q68 48 58 95 Z" fill="${hairShadow}"/>`
        : hairStyle === 1
          ? `<path d="M62 92 Q42 155 56 228 L184 228 Q198 155 178 92 Q165 45 120 45 Q75 45 62 92 Z" fill="${hairShadow}"/>`
          : `<path d="M60 95 Q48 190 74 265 L166 265 Q192 190 180 95 Q164 46 120 46 Q76 46 60 95 Z" fill="${hairShadow}"/>`
      : lockedGender === 'ชาย'
        ? `<path d="M74 96 Q70 60 120 56 Q170 60 166 96 L158 140 L82 140 Z" fill="${hairShadow}"/>`
        : `<path d="M64 96 Q54 175 76 235 L164 235 Q186 175 176 96 Q162 48 120 48 Q78 48 64 96 Z" fill="${hairShadow}"/>`;

  const jawPath =
    lockedGender === 'ชาย'
      ? 'M86 105 Q84 152 103 176 Q120 188 137 176 Q156 152 154 105 Q150 74 120 74 Q90 74 86 105 Z'
      : 'M88 106 Q86 148 105 172 Q120 183 135 172 Q154 148 152 106 Q148 74 120 74 Q92 74 88 106 Z';

  const bangsPath =
    hairStyle === 0
      ? `M78 108 Q84 62 120 58 Q156 62 162 108 Q144 84 130 108 Q120 82 108 110 Q94 86 78 108 Z`
      : hairStyle === 1
        ? `M76 112 Q84 58 120 56 Q158 60 164 110 Q146 92 124 104 Q102 88 76 112 Z`
        : `M76 106 Q92 56 122 56 Q154 58 164 106 Q138 78 120 100 Q100 78 76 106 Z`;

  const accessorySvg =
    accessoryStyle === 0
      ? `<circle cx="120" cy="222" r="7" fill="${accent}" opacity="0.9"/><circle cx="120" cy="222" r="3" fill="#ffffff"/>`
      : accessoryStyle === 1
        ? `<path d="M98 205 L120 226 L142 205" stroke="${accent}" stroke-width="3" fill="none"/>`
        : `<polygon points="120,210 128,222 120,234 112,222" fill="${accent}" opacity="0.88"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320" width="240" height="320" data-nl-procedural="1" data-nl-gender="${genderTag}" data-nl-variant="${variantIndex}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgA}"/>
      <stop offset="60%" stop-color="${bgB}"/>
      <stop offset="100%" stop-color="#090b10"/>
    </linearGradient>
    <radialGradient id="aura" cx="50%" cy="38%" r="55%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="240" height="320" fill="url(#bg)"/>
  <circle cx="120" cy="128" r="105" fill="url(#aura)"/>
  <circle cx="120" cy="120" r="88" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="1.5" stroke-dasharray="6 5"/>
  ${backHair}
  <path d="M44 320 Q52 214 96 196 L144 196 Q188 214 196 320 Z" fill="#111827" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.5"/>
  <path d="M88 198 L120 248 L152 198 L142 320 L98 320 Z" fill="#1f2937"/>
  ${accessorySvg}
  <rect x="108" y="168" width="24" height="34" rx="10" fill="${skin}"/>
  <path d="${jawPath}" fill="${skin}"/>
  <ellipse cx="103" cy="128" rx="8.5" ry="7" fill="#ffffff"/>
  <ellipse cx="137" cy="128" rx="8.5" ry="7" fill="#ffffff"/>
  <circle cx="103" cy="128" r="5.2" fill="${eyeColor}"/>
  <circle cx="137" cy="128" r="5.2" fill="${eyeColor}"/>
  <circle cx="101.5" cy="126.2" r="2" fill="#ffffff"/>
  <circle cx="135.5" cy="126.2" r="2" fill="#ffffff"/>
  <path d="M92 117 Q103 113 112 118" stroke="${hairShadow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M128 118 Q137 113 148 117" stroke="${hairShadow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M119 138 L121 144" stroke="#d4957e" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M112 155 Q120 160 128 155" stroke="#c97a7e" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="${bangsPath}" fill="${hairMain}"/>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function isPortraitCompatibleWithGender(url: string | undefined, gender?: string): boolean {
  if (!url) return false;
  const normalizedGender = normalizeGenderOption(gender);
  if (url.startsWith('data:image/svg+xml')) {
    if (!isProceduralAnimePortrait(url)) return false;
    const expectedTag = encodeGenderTag(normalizedGender);
    return (
      url.includes(`data-nl-gender%3D%22${expectedTag}%22`) ||
      url.includes(`data-nl-gender="${expectedTag}"`)
    );
  }
  const catalogGender = getPortraitCatalogGender(url);
  if (!catalogGender) {
    // Custom uploaded non-SVG portrait (e.g. user file or HTTPS/AI data:image/png art) stays valid
    return true;
  }
  if (normalizedGender === 'ไม่ระบุ') {
    return catalogGender === 'ไม่ระบุ';
  }
  return catalogGender === normalizedGender;
}

export function getPortraitsForGender(gender?: string): PortraitAssetMeta[] {
  const normalizedGender = normalizeGenderOption(gender);
  if (normalizedGender === 'ชาย') {
    return PORTRAIT_ASSET_CATALOG.filter((item) => item.gender === 'ชาย');
  }
  if (normalizedGender === 'หญิง') {
    return PORTRAIT_ASSET_CATALOG.filter((item) => item.gender === 'หญิง');
  }
  // When neutral / unspecified, keep neutral catalog option strict to avoid leaking binary-gender portraits
  return PORTRAIT_ASSET_CATALOG.filter((item) => item.gender === 'ไม่ระบุ');
}

export function collectUsedPortraitUrls(
  sessionLike: {
    world?: {
      protagonist?: { portraitUrl?: string };
      companion?: { portraitUrl?: string } | null;
    };
    cast?: Array<{ id?: string; portraitUrl?: string }>;
    familyTree?: { nodes?: Array<{ id?: string; linkedCastId?: string; isProtagonist?: boolean; portraitUrl?: string }> };
  },
  options?: {
    ignoreProtagonist?: boolean;
    ignoreCastId?: string;
    extraExcluded?: Iterable<string>;
  },
): Set<string> {
  const used = new Set<string>();
  if (!options?.ignoreProtagonist && sessionLike.world?.protagonist?.portraitUrl) {
    used.add(sessionLike.world.protagonist.portraitUrl);
  }
  if (sessionLike.world?.companion?.portraitUrl) {
    // If ignoring a primary cast id, only add companion portrait if it belongs to another entity
    used.add(sessionLike.world.companion.portraitUrl);
  }
  if (Array.isArray(sessionLike.cast)) {
    for (const c of sessionLike.cast) {
      if (options?.ignoreCastId && c.id === options.ignoreCastId) continue;
      if (c.portraitUrl) used.add(c.portraitUrl);
    }
  }
  if (Array.isArray(sessionLike.familyTree?.nodes)) {
    for (const node of sessionLike.familyTree.nodes) {
      if (options?.ignoreProtagonist && node.isProtagonist) continue;
      if (options?.ignoreCastId && node.linkedCastId === options.ignoreCastId) continue;
      if (node.portraitUrl) used.add(node.portraitUrl);
    }
  }
  if (options?.extraExcluded) {
    for (const url of options.extraExcluded) {
      if (url) used.add(url);
    }
  }
  return used;
}

function pickBasePortraitWithoutExclusions({
  name = '',
  gender = '',
  role = '',
  appearance = '',
  mood = '',
  genre = '',
  explicitUrl,
  variantOffset = 0,
}: {
  name?: string;
  gender?: string;
  role?: string;
  appearance?: string;
  mood?: string;
  genre?: string;
  explicitUrl?: string;
  variantOffset?: number;
}): string {
  const explicitNorm = gender ? normalizeGenderOption(gender) : null;
  const hasStrictGender = explicitNorm === 'ชาย' || explicitNorm === 'หญิง';

  if (
    explicitUrl &&
    (!explicitUrl.startsWith('data:image/svg+xml') || isProceduralAnimePortrait(explicitUrl)) &&
    (!explicitNorm || isPortraitCompatibleWithGender(explicitUrl, explicitNorm))
  ) {
    return explicitUrl;
  }

  for (const entry of CHARACTER_PORTRAIT_KEYWORDS) {
    if (entry.pattern.test(name)) {
      if (!hasStrictGender || entry.gender === explicitNorm) {
        return entry.url;
      }
    }
  }

  const combined = `${name} ${role} ${appearance} ${mood} ${genre}`.toLowerCase();

  let isFemale = false;
  let isMale = false;
  if (explicitNorm === 'หญิง') {
    isFemale = true;
  } else if (explicitNorm === 'ชาย') {
    isMale = true;
  } else if (!explicitNorm) {
    isFemale = /(หญิง|สาว|female|บุตรี|ดัชเชส|มิโกะ|ราชินี|เจ้าหญิง|นางเอก)/.test(combined);
    isMale = /(ชาย|หนุ่ม|male|ลอร์ด|ดยุก|อัศวิน|นักสืบ)/.test(combined);
    if (isFemale && isMale) {
      isFemale = false;
      isMale = false;
    }
  }

  const femalePool = [
    ARCHETYPE_ANIME_PORTRAITS.mage_f,
    ARCHETYPE_ANIME_PORTRAITS.noble_f,
    PRESET_ANIME_PORTRAITS.kyra,
    PRESET_ANIME_PORTRAITS.selena,
    PRESET_ANIME_PORTRAITS.kaede,
    PRESET_ANIME_PORTRAITS.elisia,
    PRESET_ANIME_PORTRAITS.mika,
    PRESET_ANIME_PORTRAITS.aria,
  ];

  const malePool = [
    ARCHETYPE_ANIME_PORTRAITS.knight_m,
    ARCHETYPE_ANIME_PORTRAITS.rogue_m,
    PRESET_ANIME_PORTRAITS.ren,
    PRESET_ANIME_PORTRAITS.lucas,
    PRESET_ANIME_PORTRAITS.jin,
    PRESET_ANIME_PORTRAITS.hayate,
    PRESET_ANIME_PORTRAITS.severus,
    PRESET_ANIME_PORTRAITS.sora,
    PRESET_ANIME_PORTRAITS.zero,
  ];

  const neutralPool = [ARCHETYPE_ANIME_PORTRAITS.mystic_n];

  if (variantOffset > 0) {
    const pool = isFemale ? femalePool : isMale ? malePool : neutralPool;
    return pool[variantOffset % pool.length];
  }

  if (isFemale) {
    if (/(ขุนนาง|ราชสำนัก|ดัชเชส|บุตรี|ราตรี|วัง|กุหลาบ|ทอง|บลอนด์|rofan|แต่งงาน)/.test(combined)) {
      return ARCHETYPE_ANIME_PORTRAITS.noble_f;
    }
    if (/(ไซเบอร์|แฮก|นีออน|2099|หูฟัง|ฟ้า)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.mika;
    }
    if (/(ศาลเจ้า|มิโกะ|วิญญาณ|โบราณ|นักบวช|รักษา)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.kaede;
    }
    if (/(ทหาร|เกราะ|ดาบ|ฮันเตอร์|แผลเป็น|องครักษ์)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.kyra;
    }
    if (/(ราชินี|เจ้าหญิง|เลดี้|ทูต)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.elisia;
    }
    return ARCHETYPE_ANIME_PORTRAITS.mage_f;
  }

  if (isMale) {
    if (/(ไซเบอร์|นักสืบ|นีออน|ปืน|แฮก|โค้ต|2099|noir|sci-fi)/.test(combined)) {
      return ARCHETYPE_ANIME_PORTRAITS.rogue_m;
    }
    if (/(ขุนนาง|ดยุก|มาร์ควิส|ราชสำนัก|นายพล|วัง|ราชา|เจ้าชาย|จักรพรรดิ|บัลลังก์)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.lucas;
    }
    if (/(เงา|เนโคร|ฮู้ด|ต้องห้าม|ดาร์ก|จอมมาร)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.zero;
    }
    if (/(นักศึกษา|กล้อง|ศาลเจ้า|ลึกลับ|นักปราชญ์)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.sora;
    }
    if (/(ต่างโลก|ผู้กล้า|นักผจญภัย|isekai|พเนจร)/.test(combined)) {
      return PRESET_ANIME_PORTRAITS.ren;
    }
    return ARCHETYPE_ANIME_PORTRAITS.knight_m;
  }

  return ARCHETYPE_ANIME_PORTRAITS.mystic_n;
}

export function resolveUniqueCharacterPortrait({
  name = '',
  gender = '',
  role = '',
  appearance = '',
  mood = '',
  genre = '',
  explicitUrl,
  variantOffset = 0,
  excludeUrls,
  seed = '',
}: {
  name?: string;
  gender?: string;
  role?: string;
  appearance?: string;
  mood?: string;
  genre?: string;
  explicitUrl?: string;
  variantOffset?: number;
  excludeUrls?: Iterable<string>;
  seed?: string;
}): { url: string; exhaustedCatalog: boolean } {
  const excluded = new Set<string>(excludeUrls ? Array.from(excludeUrls).filter(Boolean) : []);
  const explicitNorm = gender ? normalizeGenderOption(gender) : null;

  // 1. Keep explicitUrl if gender-compatible and not duplicated
  if (
    explicitUrl &&
    (!explicitUrl.startsWith('data:image/svg+xml') || isProceduralAnimePortrait(explicitUrl)) &&
    (!explicitNorm || isPortraitCompatibleWithGender(explicitUrl, explicitNorm)) &&
    !excluded.has(explicitUrl)
  ) {
    return { url: explicitUrl, exhaustedCatalog: false };
  }

  // 2. Try ideal curated candidate without explicitUrl
  const ideal = pickBasePortraitWithoutExclusions({
    name,
    gender,
    role,
    appearance,
    mood,
    genre,
    variantOffset,
  });
  if (!excluded.has(ideal)) {
    return { url: ideal, exhaustedCatalog: false };
  }

  // 3. Pick an unused portrait from the strictly gender-matched catalog pool
  const resolvedGender = explicitNorm || getPortraitCatalogGender(ideal) || 'ไม่ระบุ';
  const genderPool = getPortraitsForGender(resolvedGender);
  const available = genderPool.filter((item) => !excluded.has(item.url));
  if (available.length > 0) {
    const startIdx = (hashSeedString(`${name}|${role}|${seed}`) + variantOffset) % available.length;
    return { url: available[startIdx].url, exhaustedCatalog: false };
  }

  // 4. Gender pool exhausted inside this story -> create unique procedural anime SVG and flag for AI paint overflow
  let proceduralIdx = Math.max(0, variantOffset);
  let fallbackUrl = generateUniqueProceduralAnimePortrait({
    name,
    gender: resolvedGender,
    role,
    seed,
    variantIndex: proceduralIdx,
  });
  while (excluded.has(fallbackUrl) && proceduralIdx < 48) {
    proceduralIdx += 1;
    fallbackUrl = generateUniqueProceduralAnimePortrait({
      name,
      gender: resolvedGender,
      role,
      seed,
      variantIndex: proceduralIdx,
    });
  }
  return { url: fallbackUrl, exhaustedCatalog: true };
}

export function resolveCharacterAnimePortrait({
  name = '',
  gender = '',
  role = '',
  appearance = '',
  mood = '',
  genre = '',
  explicitUrl,
  variantOffset = 0,
  excludeUrls,
}: {
  name?: string;
  gender?: string;
  role?: string;
  appearance?: string;
  mood?: string;
  genre?: string;
  explicitUrl?: string;
  variantOffset?: number;
  excludeUrls?: Iterable<string>;
}): string {
  if (excludeUrls) {
    return resolveUniqueCharacterPortrait({
      name,
      gender,
      role,
      appearance,
      mood,
      genre,
      explicitUrl,
      variantOffset,
      excludeUrls,
    }).url;
  }
  return pickBasePortraitWithoutExclusions({
    name,
    gender,
    role,
    appearance,
    mood,
    genre,
    explicitUrl,
    variantOffset,
  });
}

export function synchronizeCharacterIdentity<
  T extends {
    name: string;
    gender?: string;
    role?: string;
    appearance?: string;
    mood?: string;
    portraitUrl?: string;
  },
>(
  character: T,
  opts?: { genre?: string; forcePortraitRefresh?: boolean; excludeUrls?: Iterable<string> },
): T & { gender: GenderOption; portraitUrl: string } {
  const lockedGender = normalizeGenderOption(character.gender);
  const currentUrl = opts?.forcePortraitRefresh ? undefined : character.portraitUrl;
  const resolvedPortrait = resolveCharacterAnimePortrait({
    name: character.name,
    gender: lockedGender,
    role: character.role,
    appearance: character.appearance,
    mood: character.mood,
    genre: opts?.genre,
    explicitUrl: currentUrl,
    excludeUrls: opts?.excludeUrls,
  });

  return {
    ...character,
    gender: lockedGender,
    portraitUrl: resolvedPortrait,
  };
}

