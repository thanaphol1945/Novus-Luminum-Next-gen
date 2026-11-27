import type {
  SessionState,
  WorldClockState,
  WorldEventCategory,
  WorldEventLedgerEntry,
} from '../../types';
import {
  formatWorldClockThai,
  getSeasonLabelThai,
  getWeatherLabelThai,
} from '../worldClock/worldClock';

export const ALL_WORLD_EVENT_CATEGORIES: WorldEventCategory[] = [
  'political',
  'economic',
  'military',
  'disaster',
  'social',
  'criminal',
  'religious',
  'technological',
  'magical',
  'personal_npc',
  'environmental',
  'diplomatic',
];

export const WORLD_EVENT_CATEGORY_LABELS: Record<WorldEventCategory, string> = {
  political: 'การเมือง',
  economic: 'เศรษฐกิจ',
  military: 'การทหาร',
  disaster: 'ภัยพิบัติ',
  social: 'สังคม & ข่าวลือ',
  criminal: 'อาชญากรรม',
  religious: 'ศาสนา & ลัทธิ',
  technological: 'เทคโนโลยี',
  magical: 'เวทมนตร์ & มิติ',
  personal_npc: 'ชีวิตตัวละคร',
  environmental: 'สิ่งแวดล้อม',
  diplomatic: 'การทูต',
};

export function recordWorldEvent(
  ledger: WorldEventLedgerEntry[] | undefined,
  entry: Omit<WorldEventLedgerEntry, 'id'> & { id?: string },
): WorldEventLedgerEntry[] {
  const existing = Array.isArray(ledger) ? ledger : [];
  const duplicate = existing.some(
    (e) =>
      e.title.toLowerCase() === entry.title.toLowerCase() &&
      Math.abs(e.turn - entry.turn) <= 1,
  );
  if (duplicate) return existing;

  const fullEntry: WorldEventLedgerEntry = {
    ...entry,
    id: entry.id || `wevt-${entry.turn}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  };
  return [fullEntry, ...existing].slice(0, 60);
}

export function generateDynamicWorldEvent(
  session: SessionState,
  clock: WorldClockState,
  triggerReason: 'time_tick' | 'turn_ripple' | 'instability' = 'time_tick',
): WorldEventLedgerEntry {
  const genre = (session.world.genre || '').toLowerCase();
  const factions = session.politics?.factions || [];
  const primaryFaction = factions[0];
  const secondFaction = factions[1] || factions[0];
  const worldTime = formatWorldClockThai(clock);
  const locationName = session.location.split('—')[0].trim() || 'เขตนครหลวง';
  const seed = clock.totalMinutesElapsed + session.turn * 17;

  const templates: Array<() => Omit<WorldEventLedgerEntry, 'id'>> = [
    () => ({
      title: `คาราวานการค้าเข้าเทียบท่า ณ ${locationName}`,
      summary: `ขบวนสินค้าใหม่เดินทางมาถึงในจังหวะ${clock.weather === 'storm' ? 'พายุพัดผ่าน' : 'อากาศเปิด'} ทำให้ราคาสินค้าบางรายการผันผวน`,
      category: 'economic',
      severity: 'minor',
      turn: session.turn,
      worldTime,
      location: locationName,
      involvedFactions: primaryFaction ? [primaryFaction.name] : [],
      involvedCharacters: [],
      consequences: ['อุปทานสินค้าในตลาดขยับตัว', 'โอกาสค้าขายเก็งกำไรเปิดกว้าง'],
      isRumor: false,
    }),
    () => ({
      title: `ข้อพิพาทเขตอิทธิพลระหว่าง ${primaryFaction?.name || 'สภาเมือง'} และ ${secondFaction?.name || 'สมาคมการค้า'}`,
      summary: `มีรายงานการเจรจาตึงเครียดเรื่องภาษีผ่านแดนและสิทธิ์ตรวจตราเส้นทางสำคัญ`,
      category: 'diplomatic',
      severity: triggerReason === 'instability' ? 'major' : 'moderate',
      turn: session.turn,
      worldTime,
      location: locationName,
      involvedFactions: [primaryFaction?.name, secondFaction?.name].filter(Boolean) as string[],
      involvedCharacters: [],
      consequences: ['ท่าทีการทูตระหว่างขั้วอำนาจตึงเครียดขึ้น', 'ทหารยามเพิ่มการตรวจตรา'],
      isRumor: true,
    }),
    () => ({
      title: /(cyber|sci-fi|2099)/.test(genre)
        ? `สัญญาณเจาะระบบเครือข่ายใต้ดินใน ${locationName}`
        : `ความผันผวนของกระแสมานาเหนือ ${locationName}`,
      summary: /(cyber|sci-fi|2099)/.test(genre)
        ? `กลุ่มแฮกเกอร์นิรนามปล่อยข้อมูลลับของบริษัทยักษ์ใหญ่สู่ตลาดมืด`
        : `รอยแยกพลังขนาดย่อมส่องแสงจางๆ นอกกำแพงเมือง ดึงดูดนักวิชาการและนักล่าสมบัติ`,
      category: /(cyber|sci-fi|2099)/.test(genre) ? 'technological' : 'magical',
      severity: 'moderate',
      turn: session.turn,
      worldTime,
      location: locationName,
      involvedFactions: [],
      involvedCharacters: [],
      consequences: ['ราคาสินค้าอาร์เคนและข่าวกรองพุ่งสูง', 'ข่าวลือแพร่กระจายไปทั่วเมือง'],
      isRumor: true,
    }),
    () => ({
      title: `พายุและสภาพอากาศแปรปรวน (${getWeatherLabelThai(clock.weather)}) กระทบเส้นทางสัญจร`,
      summary: `สภาพอากาศช่วงฤดู${getSeasonLabelThai(clock.season).replace(/^ฤดู/, '')}ทำให้การขนส่งล่าช้าและชาวเมืองต่างจับกลุ่มพูดคุยในโรงเตี๊ยม`,
      category: clock.weather === 'storm' ? 'disaster' : 'environmental',
      severity: clock.weather === 'storm' ? 'major' : 'minor',
      turn: session.turn,
      worldTime,
      location: locationName,
      involvedFactions: [],
      involvedCharacters: [],
      consequences: ['เสบียงเดินทางเข้าเมืองช้าลง', 'ราคาสินค้าจำเป็นปรับสูงขึ้นเล็กน้อย'],
      isRumor: false,
    }),
    () => ({
      title: `เหตุลักลอบเคลื่อนไหวใต้เงามืดใน ${locationName}`,
      summary: `หน่วยข่าวกรองพบเบาะแสการปล้นโกดังเสบียงและข่าวลือเรื่องผู้บงการลึกลับ`,
      category: 'criminal',
      severity: 'moderate',
      turn: session.turn,
      worldTime,
      location: locationName,
      involvedFactions: secondFaction ? [secondFaction.name] : [],
      involvedCharacters: [],
      consequences: ['ความระแวดระวังของชาวเมืองเพิ่มขึ้น', 'เกิดช่องทางรับงานสืบสวนในตลาดมืด'],
      isRumor: true,
    }),
    () => ({
      title: `พิธีสวดภาวนาและกระแสศรัทธาประจำฤดู${getSeasonLabelThai(clock.season).replace(/^ฤดู/, '')}`,
      summary: `ชาวเมืองและนักบวชมารวมตัวกันที่จัตุรัสเพื่อขอพรให้บ้านเมืองสงบสุขท่ามกลางความเปลี่ยนแปลง`,
      category: 'religious',
      severity: 'minor',
      turn: session.turn,
      worldTime,
      location: locationName,
      involvedFactions: [],
      involvedCharacters: [],
      consequences: ['ขวัญกำลังใจประชาชนฟื้นตัวเล็กน้อย'],
      isRumor: false,
    }),
  ];

  const picked = templates[Math.abs(seed) % templates.length]();
  return {
    ...picked,
    id: `wevt-${session.turn}-${clock.totalMinutesElapsed}`,
  };
}
