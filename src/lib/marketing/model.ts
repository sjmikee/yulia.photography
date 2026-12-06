export type Period = { start: string; end: string };
export type Unit = 'count' | 'ratio' | 'seconds' | 'money' | 'position';
export type Value = number | string | null;
export type Metric = { key: string; label: string; value: Value; unit: Unit; note: string; previous?: Value };
export type Column = { label: string; unit?: Unit };
export type Table = { key: string; title: string; columns: Column[]; rows: Value[][]; note?: string };
export type Panel = {
  name: string;
  zone: string;
  period: Period;
  comparison?: Period;
  fetched: string;
  metrics: Metric[];
  tables: Table[];
  notes: string[];
  insights: string[];
  stale?: boolean;
  failed?: boolean;
  partial?: boolean;
};
export function blank(name: string, zone: string, period: Period): Panel {
  return { name, zone, period, fetched: period.end + 'T12:00:00Z', metrics: [], tables: [], notes: [], insights: [] };
}
export function format(value: Value | undefined, unit?: Unit) {
  if (value == null) return '—';
  if (!unit) return String(value);
  if (unit === 'money') {
    // Database returns exact NUMERIC text. Group the integral part without a floating-point conversion.
    const [whole, fraction = ''] = String(value).split('.');
    return new Intl.NumberFormat('he-IL').format(BigInt(whole)) + '.' + fraction.padEnd(2, '0').slice(0, 2) + ' ₪';
  }
  const n = Number(value);
  if (unit === 'seconds') return Math.floor(n / 60) + ' דק׳ ' + Math.floor(n % 60) + ' שנ׳';
  return Intl.NumberFormat('he-IL', {
    style: unit === 'ratio' ? 'percent' : 'decimal',
    maximumFractionDigits: unit === 'count' ? 0 : 1,
  }).format(n);
}
export function metric(key: string, label: string, value: Value, note: string, unit: Unit = 'count'): Metric {
  return { key, label, value, note, unit };
}
export function compare(current: Panel, prior: Panel) {
  current.comparison = prior.period;
  for (const m of current.metrics) {
    const old = prior.metrics.find((x) => x.key === m.key);
    if (old && !['balance', 'cancelBalance'].includes(m.key)) m.previous = old.value;
  }
  if (prior.failed || prior.partial || prior.stale) {
    current.partial = true;
    current.notes.push('נתוני ההשוואה חלקיים או זמניים.');
  }
  return current;
}
