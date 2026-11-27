import type {
  WorldClockState,
  WorldConfig,
  WorldSeason,
  WorldTimeOfDay,
  WorldWeather,
} from '../../types';

export const THAI_WEEKDAYS = [
  'จันทร์',
  'อังคาร',
  'พุธ',
  'พฤหัสบดี',
  'ศุกร์',
  'เสาร์',
  'อาทิตย์',
];

export function resolveTimeOfDay(hour: number): WorldTimeOfDay {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 7) return 'dawn';
  if (h >= 7 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 20) return 'evening';
  return 'night';
}

export function resolveSeason(month: number): WorldSeason {
  const m = ((month - 1) % 12) + 1;
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}

export function getTimeOfDayLabelThai(tod: WorldTimeOfDay): string {
  switch (tod) {
    case 'dawn':
      return 'รุ่งสาง';
    case 'morning':
      return 'ยามเช้า';
    case 'afternoon':
      return 'ยามบ่าย';
    case 'evening':
      return 'พลบค่ำ';
    case 'night':
      return 'ยามราตรี';
  }
}

export function getSeasonLabelThai(season: WorldSeason): string {
  switch (season) {
    case 'spring':
      return 'ใบไม้ผลิ';
    case 'summer':
      return 'ฤดูร้อน';
    case 'autumn':
      return 'ใบไม้ร่วง';
    case 'winter':
      return 'ฤดูหนาว';
  }
}

export function getWeatherLabelThai(weather: WorldWeather): string {
  switch (weather) {
    case 'clear':
      return 'ท้องฟ้าโปร่ง';
    case 'cloudy':
      return 'มีเมฆครึ้ม';
    case 'rain':
      return 'ฝนโปรย';
    case 'storm':
      return 'พายุฝนฟ้าคะนอง';
    case 'fog':
      return 'หมอกลงจัด';
    case 'snow':
      return 'หิมะตก';
  }
}

export function createInitialWorldClock(
  world?: Pick<WorldConfig, 'location' | 'openingNarration' | 'genre'>,
): WorldClockState {
  const hint = `${world?.location || ''} ${world?.openingNarration || ''}`.toLowerCase();
  let startHour = 9;
  if (/(พลบค่ำ|เย็น|อาทิตย์ตก|dusk|sunset|evening)/.test(hint)) {
    startHour = 18;
  } else if (/(กลางคืน|ราตรี|ดึก|จันทร์|night|midnight)/.test(hint)) {
    startHour = 21;
  } else if (/(รุ่งสาง|เช้ามืด|dawn)/.test(hint)) {
    startHour = 6;
  } else if (/(บ่าย|afternoon)/.test(hint)) {
    startHour = 14;
  }

  let initialWeather: WorldWeather = 'clear';
  if (/(หมอก|fog|mist)/.test(hint)) initialWeather = 'fog';
  else if (/(ฝน|rain)/.test(hint)) initialWeather = 'rain';
  else if (/(พายุ|storm)/.test(hint)) initialWeather = 'storm';
  else if (/(หิมะ|snow)/.test(hint)) initialWeather = 'snow';

  const month = 4;
  return {
    year: 1,
    month,
    day: 1,
    weekdayIndex: 0,
    hour: startHour,
    minute: 0,
    timeOfDay: resolveTimeOfDay(startHour),
    season: resolveSeason(month),
    weather: initialWeather,
    regionalOffsets: {},
    totalMinutesElapsed: startHour * 60,
  };
}

export function computeNextWeather(
  prevWeather: WorldWeather,
  season: WorldSeason,
  seedNumber: number,
): WorldWeather {
  const pool: WorldWeather[] =
    season === 'winter'
      ? ['clear', 'cloudy', 'fog', 'snow', 'snow']
      : season === 'autumn'
        ? ['clear', 'cloudy', 'fog', 'rain', 'clear']
        : season === 'summer'
          ? ['clear', 'clear', 'cloudy', 'rain', 'storm']
          : ['clear', 'clear', 'cloudy', 'rain', 'fog'];

  const roll = Math.abs(seedNumber) % 10;
  if (roll < 5) return prevWeather;
  return pool[Math.abs(seedNumber) % pool.length] || 'clear';
}

export function advanceWorldClock(
  clock: WorldClockState,
  minutesDelta: number,
): { nextClock: WorldClockState; phaseChanged: boolean; dayChanged: boolean } {
  const safeDelta = Math.max(1, Math.round(minutesDelta));
  const totalMinutesFromStart =
    clock.hour * 60 + clock.minute + safeDelta;
  const dayOverflow = Math.floor(totalMinutesFromStart / (24 * 60));
  const minuteOfDay = totalMinutesFromStart % (24 * 60);
  const nextHour = Math.floor(minuteOfDay / 60);
  const nextMinute = minuteOfDay % 60;

  let nextDay = clock.day + dayOverflow;
  let nextMonth = clock.month;
  let nextYear = clock.year;
  while (nextDay > 30) {
    nextDay -= 30;
    nextMonth += 1;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
  }

  const nextWeekdayIndex = (clock.weekdayIndex + dayOverflow) % 7;
  const nextTimeOfDay = resolveTimeOfDay(nextHour);
  const nextSeason = resolveSeason(nextMonth);
  const phaseChanged = nextTimeOfDay !== clock.timeOfDay || dayOverflow > 0;
  const nextTotalElapsed = clock.totalMinutesElapsed + safeDelta;

  const nextWeather = phaseChanged
    ? computeNextWeather(clock.weather, nextSeason, nextTotalElapsed + nextDay * 7 + nextHour * 3)
    : clock.weather;

  return {
    nextClock: {
      year: nextYear,
      month: nextMonth,
      day: nextDay,
      weekdayIndex: nextWeekdayIndex,
      hour: nextHour,
      minute: nextMinute,
      timeOfDay: nextTimeOfDay,
      season: nextSeason,
      weather: nextWeather,
      regionalOffsets: clock.regionalOffsets || {},
      totalMinutesElapsed: nextTotalElapsed,
    },
    phaseChanged,
    dayChanged: dayOverflow > 0,
  };
}

export function getMinutesToNextPhase(clock: WorldClockState): number {
  const boundaries = [5 * 60, 7 * 60, 12 * 60, 17 * 60, 20 * 60, 29 * 60];
  const currentMod = clock.hour * 60 + clock.minute;
  for (const b of boundaries) {
    if (b > currentMod) {
      return Math.max(15, b - currentMod);
    }
  }
  return 60;
}

export function getMinutesForRestUntilMorning(clock: WorldClockState): number {
  const currentMod = clock.hour * 60 + clock.minute;
  const targetMorning = 7 * 60;
  if (currentMod < targetMorning) {
    return Math.max(60, targetMorning - currentMod);
  }
  return Math.max(180, 24 * 60 - currentMod + targetMorning);
}

export function formatWorldClockThai(clock: WorldClockState): string {
  const hh = String(clock.hour).padStart(2, '0');
  const mm = String(clock.minute).padStart(2, '0');
  const weekday = THAI_WEEKDAYS[clock.weekdayIndex % 7] || 'จันทร์';
  return `ปี ${clock.year} เดือน ${clock.month} วันที่ ${clock.day} (${weekday}) · ${hh}:${mm} (${getTimeOfDayLabelThai(clock.timeOfDay)})`;
}

export function getClockThemeLighting(clock?: WorldClockState): {
  overlayClass: string;
  tintColor: string;
  isDarkPhase: boolean;
} {
  if (!clock) {
    return { overlayClass: 'from-transparent via-transparent to-[#090b10]/85', tintColor: 'rgba(124,92,255,0.08)', isDarkPhase: false };
  }
  switch (clock.timeOfDay) {
    case 'dawn':
      return {
        overlayClass: 'from-rose-500/15 via-amber-400/10 to-[#090b10]/85',
        tintColor: 'rgba(251, 146, 60, 0.14)',
        isDarkPhase: false,
      };
    case 'morning':
      return {
        overlayClass: 'from-sky-400/10 via-transparent to-[#090b10]/80',
        tintColor: 'rgba(56, 189, 248, 0.08)',
        isDarkPhase: false,
      };
    case 'afternoon':
      return {
        overlayClass: 'from-amber-300/10 via-transparent to-[#090b10]/80',
        tintColor: 'rgba(251, 191, 36, 0.09)',
        isDarkPhase: false,
      };
    case 'evening':
      return {
        overlayClass: 'from-orange-500/20 via-purple-900/20 to-[#090b10]/90',
        tintColor: 'rgba(249, 115, 22, 0.18)',
        isDarkPhase: true,
      };
    case 'night':
      return {
        overlayClass: 'from-indigo-950/55 via-slate-950/35 to-[#06080d]/95',
        tintColor: 'rgba(49, 46, 129, 0.34)',
        isDarkPhase: true,
      };
  }
}
