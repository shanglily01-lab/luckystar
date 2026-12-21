import { Lunar, Solar } from 'lunar-javascript';
import { isValidDate } from './time';

export type CalendarKind = 'solar' | 'lunar';

export type SolarDate = { year: number; month: number; day: number };
export type LunarDateInput = { year: number; month: number; day: number; leap: boolean };

export function solarToLunar(year: number, month: number, day: number): LunarDateInput | null {
  if (!isValidDate(year, month, day)) return null;
  const lunar = Solar.fromYmd(year, month, day).getLunar();
  const lunarMonth = lunar.getMonth();
  return {
    year: lunar.getYear(),
    month: Math.abs(lunarMonth),
    day: lunar.getDay(),
    leap: lunarMonth < 0,
  };
}

export function lunarToSolar(year: number, month: number, day: number, leap = false): SolarDate | null {
  if (year < 1920 || year > 2050 || month < 1 || month > 12 || day < 1 || day > 30) return null;
  try {
    const solar = Lunar.fromYmd(year, leap ? -month : month, day).getSolar();
    const next = { year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() };
    return isValidDate(next.year, next.month, next.day) ? next : null;
  } catch {
    return null;
  }
}

export function lunarText(year: number, month: number, day: number) {
  const lunar = solarToLunar(year, month, day);
  if (!lunar) return '';
  const raw = Solar.fromYmd(year, month, day).getLunar();
  return `农历${raw.getYearInChinese()}年${raw.getMonthInChinese()}月${raw.getDayInChinese()}`;
}

export function solarText(year: number, month: number, day: number) {
  return `阳历${year}年${month}月${day}日`;
}

export function ageOn(year: number, month: number, day: number, now = new Date()) {
  let age = now.getFullYear() - year;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  if (currentMonth < month || (currentMonth === month && currentDay < day)) age -= 1;
  return Math.max(0, age);
}
