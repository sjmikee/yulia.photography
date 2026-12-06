import type { Period } from './model.ts';
export const presets = {
  today: 'היום',
  yesterday: 'אתמול',
  '7': '7 ימים',
  '28': '28 ימים',
  '30': '30 ימים',
  '90': '90 ימים',
  month: 'החודש',
  lastMonth: 'חודש קודם',
  custom: 'טווח מותאם',
};
export const dayMs = 86400000;
export function dayIn(zone: string, now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    now
  );
}
export function validDay(s: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    s >= '2000-01-01' &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function shift(s: string, n: number) {
  return new Date(Date.parse(s) + n * dayMs).toISOString().slice(0, 10);
}
export function periodFor(params: URLSearchParams, zone: string, now = new Date()): Period {
  const preset = params.get('preset') || '28',
    today = dayIn(zone, now),
    first = today.slice(0, 7) + '-01';
  if (!Object.hasOwn(presets, preset)) throw new Error('טווח תאריכים לא תקין');
  if (preset === 'custom') {
    const start = params.get('start') || '',
      end = params.get('end') || '';
    if (
      !validDay(start) ||
      !validDay(end) ||
      end < start ||
      end > dayIn('Asia/Jerusalem', now) ||
      Date.parse(end) - Date.parse(start) > 365 * dayMs
    )
      throw new Error('יש לבחור עד 366 ימים עד היום.');
    return { start, end };
  }
  if (preset === 'lastMonth') {
    const end = shift(first, -1);
    return { start: end.slice(0, 7) + '-01', end };
  }
  if (preset === 'month') return { start: first, end: today };
  if (preset === 'today' || preset === 'yesterday') {
    const day = shift(today, preset === 'today' ? 0 : -1);
    return { start: day, end: day };
  }
  // Rolling windows include only completed local calendar days.
  return { start: shift(today, -Number(preset)), end: shift(today, -1) };
}
export function previous(period: Period, mode: string, preset = ''): Period {
  if (mode === 'year') {
    const yearAgo = (day: string) => {
      const [y, m, d] = day.split('-').map(Number);
      return new Date(Date.UTC(y - 1, m - 1, Math.min(d, new Date(Date.UTC(y - 1, m, 0)).getUTCDate())))
        .toISOString()
        .slice(0, 10);
    };
    return { start: yearAgo(period.start), end: yearAgo(period.end) };
  }
  if (mode !== 'previous') throw new Error('השוואה לא תקינה');
  if (preset === 'lastMonth' || preset === 'month') {
    const end = shift(period.start, -1),
      start = end.slice(0, 7) + '-01';
    return {
      start,
      end:
        preset === 'lastMonth'
          ? end
          : start.slice(0, 8) + String(Math.min(Number(period.end.slice(8)), Number(end.slice(8)))).padStart(2, '0'),
    };
  }
  const length = (Date.parse(period.end) - Date.parse(period.start)) / dayMs + 1;
  return { start: shift(period.start, -length), end: shift(period.start, -1) };
}
export function lastWeek(today: string): Period {
  const start = shift(today, -new Date(today).getUTCDay() - 7);
  return { start, end: shift(start, 6) };
}
