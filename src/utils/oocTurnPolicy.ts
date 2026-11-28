import type { InputMode, RpgStats, TurnResult } from '../types';

export interface OocDirectorChip {
  id: string;
  label: string;
  prompt: string;
}

export const OOC_DIRECTOR_CHIPS: OocDirectorChip[] = [
  {
    id: 'timeskip_morning',
    label: '⏭️ ข้ามเวลาเช้าวันถัดไป',
    prompt: '[OOC กำกับฉาก] ข้ามเวลาไปช่วงเช้าวันถัดไปอย่างราบรื่น ตัวละครทุกคนพักผ่อนและเริ่มกิจวัตรใหม่ ณ สถานที่ปัจจุบัน',
  },
  {
    id: 'scene_cut',
    label: '🎬 ตัดฉากเปลี่ยนบรรยากาศ',
    prompt: '[OOC กำกับฉาก] ตัดสลับฉากไปช่วงเวลาสำคัญถัดไป พร้อมบรรยายบรรยากาศรอบข้างและปฏิกิริยาของตัวละครในฉากใหม่',
  },
  {
    id: 'plot_twist',
    label: '⚡ เพิ่มจุดหักมุม/ผู้มาเยือน',
    prompt: '[OOC กำกับฉาก] เพิ่มเหตุการณ์พลิกผันหรือการปรากฏตัวของตัวละครใหม่ที่น่าจับตามองเข้ามาเชื่อมโยงกับสถานการณ์ตอนนี้',
  },
  {
    id: 'spotlight_focus',
    label: '💬 โฟกัสอารมณ์คู่สนทนา',
    prompt: '[OOC กำกับฉาก] เจาะลึกสีหน้า แววตา และความรู้สึกภายในของคู่สนทนาหลักต่อเหตุการณ์ล่าสุดอย่างละเอียด',
  },
  {
    id: 'soft_reset',
    label: '🧭 สรุปและตั้งหลักฉาก',
    prompt: '[OOC กำกับฉาก] คลี่คลายความตึงเครียดเฉพาะหน้าแล้วตั้งหลักสถานการณ์ใหม่ให้พร้อมเลือกเส้นทางต่ออย่างเป็นธรรมชาติ',
  },
];

export interface TurnModeAccounting {
  isOoc: boolean;
  advanceEpisodeTurn: boolean;
  allowPassiveSkillMastery: boolean;
  allowTraitShifts: boolean;
  effectiveXpDelta: number;
  effectiveStatMasteryGains: Array<{ stat: keyof RpgStats; amount: number; reason?: string }>;
  effectiveSkillMasteryGains: NonNullable<TurnResult['skillMasteryGains']>;
  worldMinutesToAdvance: number;
}

function toSafeFinite(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function inferOocTimeskipMinutes(userText: string): number {
  const clean = (userText || '').trim();
  if (!clean) return 5;
  if (/ข้าม\s*1\s*สัปดาห์|หนึ่งสัปดาห์|7\s*วัน/.test(clean)) return 60 * 24 * 7;
  if (/ข้าม\s*(\d+)\s*วัน/.test(clean)) {
    const m = clean.match(/ข้าม\s*(\d+)\s*วัน/);
    const days = Math.max(1, Math.min(30, Number(m?.[1] || 1)));
    return 60 * 24 * days;
  }
  if (/วันรุ่งขึ้น|เช้าวันถัดไป|เช้าวันใหม่|วันถัดมา/.test(clean)) return 480;
  if (/ตอนค่ำ|กลางคืน|ตกดึก|ยามค่ำ/.test(clean)) return 240;
  if (/ตอนบ่าย|ช่วงบ่าย|หลายชั่วโมง/.test(clean)) return 180;
  return 5;
}

export function resolveTurnModeAccounting(
  mode: InputMode,
  result: TurnResult,
  userText: string,
): TurnModeAccounting {
  const isOoc = mode === 'ooc';
  const explicitMinutes =
    typeof result.worldTimeAdvanceMinutes === 'number' &&
    Number.isFinite(result.worldTimeAdvanceMinutes) &&
    result.worldTimeAdvanceMinutes > 0
      ? Math.round(result.worldTimeAdvanceMinutes)
      : 0;

  if (isOoc) {
    return {
      isOoc: true,
      advanceEpisodeTurn: false,
      allowPassiveSkillMastery: false,
      allowTraitShifts: false,
      effectiveXpDelta: 0,
      effectiveStatMasteryGains: [],
      effectiveSkillMasteryGains: [],
      worldMinutesToAdvance: explicitMinutes > 0 ? explicitMinutes : inferOocTimeskipMinutes(userText),
    };
  }

  const statMasteryInputs: Array<{ stat: keyof RpgStats; amount: number; reason?: string }> =
    Array.isArray(result.statMasteryGains) && result.statMasteryGains.length > 0
      ? result.statMasteryGains
      : result.dungeonMindCheck?.stat
        ? [
            {
              stat: result.dungeonMindCheck.stat,
              amount: result.dungeonMindCheck.passed ? 24 : 16,
              reason: result.dungeonMindCheck.reason,
            },
          ]
        : [];

  return {
    isOoc: false,
    advanceEpisodeTurn: true,
    allowPassiveSkillMastery: true,
    allowTraitShifts: true,
    effectiveXpDelta: Math.max(0, Math.round(toSafeFinite(result.rpgDelta?.xpDelta, 0))),
    effectiveStatMasteryGains: statMasteryInputs,
    effectiveSkillMasteryGains: Array.isArray(result.skillMasteryGains)
      ? result.skillMasteryGains
      : [],
    worldMinutesToAdvance: explicitMinutes > 0 ? explicitMinutes : 25,
  };
}
