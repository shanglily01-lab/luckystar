import { Solar } from 'lunar-javascript';

export function lunarMark(date = new Date()) {
  const day = Solar.fromYmd(date.getFullYear(), date.getMonth() + 1, date.getDate()).getLunar().getDay();
  if (day === 1) return '初一';
  if (day === 15) return '十五';
  return '';
}
