import type { AdultContentProfile, WorldScale } from '../types.ts';
import { GENRE_FLAT_LABELS, POWER_FLAT_OPTIONS } from './genrePowerEncyclopedia.ts';

export const DEFAULT_ADULT_PROFILE: AdultContentProfile = {
  enabled: false,
  violence: true,
  oppression: true,
  sensual: true,
  psychological: true,
  intensity: 'intense',
};

export const WORLD_SCALE_OPTIONS: Array<{
  id: WorldScale;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'local',
    label: 'เมือง / สถาบัน / เขตอิสระ',
    shortLabel: 'Local / City',
    description: 'โฟกัสย่านเมือง กิลด์ โรงเรียน ตลาดมืด หรือป้อมปราการชายแดน',
  },
  {
    id: 'kingdom',
    label: 'ทวีป / จักรวรรดิ / หลายอาณาจักร',
    shortLabel: 'Kingdom / Continent',
    description: 'ราชสำนัก สงครามระหว่างแคว้น ดินแดนต้องสาป และอารยธรรมหลากหลาย',
  },
  {
    id: 'planetary',
    label: 'ทั้งดวงดาว / โลกที่แตกสลาย',
    shortLabel: 'Planetary',
    description: 'ครอบคลุมทวีป มหาสมุทร ดาวเทียมวงโคจร และภัยพิบัติระดับโลก',
  },
  {
    id: 'cosmic',
    label: 'อวกาศ / กาแล็กซี / เทพดารา',
    shortLabel: 'Cosmic / Galactic',
    description: 'การเดินทางข้ามดวงดาว สหพันธ์จักรวาล และอำนาจนอกชั้นบรรยากาศ',
  },
  {
    id: 'multiverse',
    label: 'นอกโลก / นอกจักรวาล / พหุมิติ',
    shortLabel: 'Outer-World / Multiverse',
    description: 'ไร้ขอบเขตสูงสุด เชื่อมต่อรอยแยกมิติ เทพภายนอก และสิ่งเหนือความเป็นจริง',
  },
];

export const POWER_FUSION_CHIPS: Array<{ id: string; label: string }> = POWER_FLAT_OPTIONS;

export const STORYTELLER_GENRE_CHIPS: string[] = GENRE_FLAT_LABELS;

export const ADULT_AXIS_OPTIONS: Array<{
  key: 'violence' | 'oppression' | 'sensual' | 'psychological';
  label: string;
  description: string;
}> = [
  {
    key: 'violence',
    label: 'ความรุนแรง & เอาตัวรอด',
    description: 'การต่อสู้ดุเดือด เลือดเนื้อ บาดแผลจริง และเดิมพันชีวิตแบบ Seinen',
  },
  {
    key: 'oppression',
    label: 'สังคมมืด การกดขี่ & ทาส',
    description: 'ตลาดมืด ชนชั้นกดขี่ การค้าทาส สงคราม และความโหดร้ายเชิงโครงสร้างใน Dark Fantasy',
  },
  {
    key: 'sensual',
    label: 'ล่อแหลม & โรแมนติกผู้ใหญ่',
    description: 'แรงดึงดูดทางเพศ บทสนทนายั่วยวน ความใกล้ชิดทางกาย และอารมณ์เร่าร้อนของผู้ใหญ่',
  },
  {
    key: 'psychological',
    label: 'ดาร์กจิตวิทยา & หักหลัง',
    description: 'การชิงไหวชิงพริบ ความหวาดระแวง การต่อรองไร้ปรานี และศีลธรรมสีเทา',
  },
];

export function normalizeAdultProfile(
  raw: Partial<AdultContentProfile> | null | undefined,
  fallbackEnabled = false,
): AdultContentProfile {
  const enabled = typeof raw?.enabled === 'boolean' ? raw.enabled : fallbackEnabled;
  const intensity =
    raw?.intensity === 'balanced' || raw?.intensity === 'extreme' ? raw.intensity : 'intense';
  return {
    enabled,
    violence: raw?.violence ?? true,
    oppression: raw?.oppression ?? true,
    sensual: raw?.sensual ?? true,
    psychological: raw?.psychological ?? true,
    intensity,
  };
}

export function resolveEffectiveAdultProfile(params: {
  sessionMature?: boolean;
  sessionProfile?: Partial<AdultContentProfile> | null;
  worldMature?: boolean;
  worldProfile?: Partial<AdultContentProfile> | null;
  contentFilter?: string;
}): AdultContentProfile {
  if (params.contentFilter === 'sfw') {
    return { ...DEFAULT_ADULT_PROFILE, enabled: false };
  }
  const enabled = Boolean(
    params.sessionMature ?? params.sessionProfile?.enabled ?? params.worldMature ?? params.worldProfile?.enabled,
  );
  const merged = params.sessionProfile || params.worldProfile;
  return normalizeAdultProfile(merged, enabled);
}

export function getWorldScaleLabelThai(scale?: WorldScale): string {
  const found = WORLD_SCALE_OPTIONS.find((s) => s.id === scale);
  return found ? found.label : 'ทวีป / จักรวรรดิ / หลายอาณาจักร';
}

export function buildAdultDirectorBlock(profile: AdultContentProfile, isSfwFiltered = false): string {
  if (isSfwFiltered) {
    return '\n- SFW Filter: รักษาเนื้อหาระดับ PG-13 หลีกเลี่ยงความรุนแรงโหดร้ายหรือเนื้อหาทางเพศ';
  }
  if (!profile.enabled) {
    return '';
  }

  const activeAxes: string[] = [];
  if (profile.violence) {
    activeAxes.push(
      'ความรุนแรงดิบเถื่อนและเดิมพันชีวิต (Dark Violence/Survival: บรรยายบาดแผล ความกดดัน และผลลัพธ์จริงจังของการต่อสู้โดยไม่ลดทอนความโหด)',
    );
  }
  if (profile.oppression) {
    activeAxes.push(
      'โครงสร้างสังคมมืดและการกดขี่ (Grim Society/Slavery/Black Market: สามารถมีระบบทาส ตลาดมืด ชนชั้นกดขี่ ขุนนางโฉด หรือความอยุติธรรมเป็นฉากหลังและอุปสรรคจริงของเรื่อง)',
    );
  }
  if (profile.sensual) {
    activeAxes.push(
      'ความล่อแหลมและเสน่หาผู้ใหญ่ (Sensual/Mature Romance: ถ่ายทอดแรงดึงดูดทางเพศ สายตา เสียงลมหายใจ การสัมผัส บทสนทนาเชิงชู้สาวหรือวาบหวามอย่างมีชั้นเชิงและอารมณ์เข้มข้น)',
    );
  }
  if (profile.psychological) {
    activeAxes.push(
      'ดาร์กจิตวิทยาและศีลธรรมสีเทา (Psychological Grit: การหักหลัง ความกลัว การบีบบังคับเชิงอำนาจ และทางเลือกที่หนักหน่วงทางศีลธรรม)',
    );
  }

  const intensityLabel =
    profile.intensity === 'extreme'
      ? 'ระดับเข้มข้นสูงสุด (Unfiltered Seinen Dark Fantasy — ตรงไปตรงมา เข้มข้น ไม่ประนีประนอมอารมณ์)'
      : profile.intensity === 'balanced'
        ? 'ระดับสมดุลผู้ใหญ่ (Mature Drama — ชัดเจนแต่คุมจังหวะละเมียดละไม)'
        : 'ระดับเข้มข้น (Intense Seinen 18+ — อารมณ์ดิบ ลึกซึ้ง และสมจริง)';

  const axesText =
    activeAxes.length > 0
      ? activeAxes.map((a) => `  * ${a}`).join('\n')
      : '  * โทนผู้ใหญ่ Seinen เข้มข้นรอบด้าน';

  return `\n- โหมดเนื้อหาผู้ใหญ่ Adult Mode 18+ [${intensityLabel}]:
${axesText}
  * กรอบความเหมาะสมของระบบ: ตัวละครในบริบททางเพศ/ความสัมพันธ์ลึกซึ้งต้องเป็นผู้ใหญ่ที่บรรลุนิติภาวะและยินยอมพร้อมใจ (Consensual) ใช้ภาษาบรรยายอารมณ์-สัมผัสที่ลุ่มลึกและเร้าอารมณ์ (Stylized/Suggestive Prose และตัดจังหวะอย่างมีศิลปะเมื่อเข้าจุดสูงสุด) ห้ามผู้เยาว์และความรุนแรงทางเพศแบบไม่ยินยอมเด็ดขาด`;
}
