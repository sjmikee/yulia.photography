export const presets = ['today', 'yesterday', '7d', '28d', '30d', '90d', 'month', 'previous-month', 'custom'] as const;
export type Preset = (typeof presets)[number];
export type Range = { start: string; end: string };
const step = 86400000;
export function isoDay(date: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return ['year', 'month', 'day'].map((key) => parts.find((part) => part.type === key)!.value).join('-');
}
const time = (value: string) => Date.parse(value + 'T00:00:00Z');
export function day(value: string) {
  return (
    /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(time(value)) &&
    new Date(time(value)).toISOString().slice(0, 10) === value
  );
}
export function shift(value: string, days: number) {
  return new Date(time(value) + days * step).toISOString().slice(0, 10);
}
export const rangeDays = (range: Range) => (time(range.end) - time(range.start)) / step + 1;
export function resolveRange(
  params: URLSearchParams,
  zone: string,
  now = new Date()
): { preset: Preset; range: Range; comparison: string } {
  const today = isoDay(now, zone);
  const raw = params.get('preset') || '28d';
  if (!presets.includes(raw as Preset)) throw new RangeError('Invalid preset');
  const preset = raw as Preset;
  const yesterday = shift(today, -1);
  const month = today.slice(0, 7) + '-01';
  const lastMonthEnd = shift(month, -1);
  let range: Range;
  switch (preset) {
    case 'today':
      range = { start: today, end: today };
      break;
    case 'yesterday':
      range = { start: yesterday, end: yesterday };
      break;
    case 'month':
      range = { start: month, end: today };
      break;
    case 'previous-month':
      range = { start: lastMonthEnd.slice(0, 7) + '-01', end: lastMonthEnd };
      break;
    case 'custom': {
      const start = params.get('start') || '';
      const end = params.get('end') || '';
      if (!day(start) || !day(end) || start > end || end > today || rangeDays({ start, end }) > 366)
        throw new RangeError('Invalid dates');
      range = { start, end };
      break;
    }
    default:
      range = { start: shift(yesterday, -parseInt(preset) + 1), end: yesterday };
  }
  const comparison = params.get('compare') || 'previous';
  if (!['previous', 'year', 'none'].includes(comparison)) throw new RangeError('Invalid comparison');
  return { preset, range, comparison };
}
export function compareRange(range: Range, comparison: string): Range | undefined {
  if (comparison === 'none') return;
  if (comparison === 'year') {
    const prior = (date: string) => {
      const result = String(Number(date.slice(0, 4)) - 1) + date.slice(4);
      return day(result) ? result : result.slice(0, 8) + '28';
    };
    return { start: prior(range.start), end: prior(range.end) };
  }
  return { start: shift(range.start, -rangeDays(range)), end: shift(range.start, -1) };
}
