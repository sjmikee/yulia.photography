import { dayIn, lastWeek, periodFor, previous } from './dates.ts';
import { format, type Panel, type Period, type Value } from './model.ts';
export const reportScopes = { all: 'דוח משולב', business: 'דוח עסקי', seo: 'דוח חיפוש בגוגל' };
export const reportPeriods = { weekly: 'השבוע המלא האחרון', monthly: 'החודש המלא האחרון', custom: 'טווח מותאם' };
export function reportSelection(params: URLSearchParams, now = new Date()) {
  const scope = params.get('scope') || 'all',
    range = params.get('range') || 'weekly',
    zone = 'Asia/Jerusalem';
  if (!Object.hasOwn(reportScopes, scope) || !Object.hasOwn(reportPeriods, range)) throw Error('selection');
  const preset = range === 'monthly' ? 'lastMonth' : 'custom',
    dates = new URLSearchParams(params);
  dates.set('preset', preset);
  const period = range === 'weekly' ? lastWeek(dayIn(zone, now)) : periodFor(dates, zone, now);
  return {
    scope: scope as keyof typeof reportScopes,
    range: range as keyof typeof reportPeriods,
    period,
    prior: previous(period, 'previous', preset),
  };
}
export interface StudioReport {
  version: 1;
  demo: boolean;
  scope: keyof typeof reportScopes;
  period: Period;
  prior: Period;
  generated: string;
  panels: Panel[];
}
export function csvCell(value: Value | undefined) {
  let s = String(value ?? '');
  // Prefix before quoting: spreadsheet readers remove CSV quotes before evaluating formulas.
  if (/^[\s\uFEFF]*[=+@\-＝＋－＠]/u.test(s) || /^[\t\r\n]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function reportCsv(r: StudioReport) {
  const rows: (Value | undefined)[][] = [
    [reportScopes[r.scope], r.demo ? 'נתוני הדגמה' : 'נתוני מערכת'],
    ['תקופה', r.period.start, r.period.end],
    ['תקופת השוואה', r.prior.start, r.prior.end],
    ['הופק', r.generated],
  ];
  for (const p of r.panels) {
    rows.push(
      [],
      [
        p.name,
        p.zone,
        p.failed ? 'לא זמין' : p.stale ? 'נתונים שמורים' : p.partial ? 'חלקי' : 'זמין',
        p.failed ? '' : p.fetched,
      ],
      ['מדד', 'בתקופה', 'בתקופת ההשוואה', 'הגדרה']
    );
    for (const m of p.metrics) rows.push([m.label, format(m.value, m.unit), format(m.previous, m.unit), m.note]);
    for (const t of p.tables) {
      rows.push(
        [t.title],
        t.columns.map((c) => c.label)
      );
      for (const row of t.rows) rows.push(row.map((v, i) => format(v, t.columns[i]?.unit)));
    }
    for (const n of [...p.insights, ...p.notes]) rows.push([n]);
  }
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
