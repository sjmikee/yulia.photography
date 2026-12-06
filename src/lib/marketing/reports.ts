import { configured, demoMode, lookupTimezone, MarketingError } from './env.ts';
import { cached } from './cache.ts';
import { compareRange, isoDay, rangeDays, resolveRange, shift, type Range } from './dates.ts';
import type { Envelope, Page, Report } from './model.ts';
import { demo } from './demo.ts';

export type Module = Page | 'business' | 'summary';
export const kinds = ['weekly', 'monthly', 'business', 'seo', 'custom'] as const;
export type Kind = (typeof kinds)[number];
export const kindLabels: Record<Kind, string> = {
  weekly: 'שבועי',
  monthly: 'חודשי',
  business: 'עסקי',
  seo: 'חיפוש בגוגל',
  custom: 'טווח מותאם',
};
const businessZone = 'Asia/Jerusalem';
export function reportRange(page: Module, query: URLSearchParams, now = new Date()) {
  const zone =
    page === 'seo'
      ? 'America/Los_Angeles'
      : page === 'analytics'
        ? lookupTimezone('MARKETING_GA4_TIMEZONE', businessZone)
        : businessZone;
  return { zone, ...resolveRange(query, zone, now) };
}
export async function load(page: Module, query: URLSearchParams): Promise<Envelope> {
  const { zone, range, comparison } = reportRange(page, query);
  const prior = page === 'live' ? undefined : compareRange(range, comparison);
  if (demoMode())
    return { data: demo(page, range, prior), demo: true, stale: false, updated: new Date().toISOString() };
  if (page === 'summary' || page === 'reports') {
    const names: Module[] = ['analytics', 'seo', 'business', 'attribution'];
    const results = await Promise.allSettled(names.map((name) => load(name, query)));
    if (results.every((r) => r.status === 'rejected'))
      throw new MarketingError('temporary', 'אף מקור לא הגיב. בדקי חיבור והרשאות.');
    const reports = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const data = compose(
      reports.map((r) => r.data),
      range,
      page === 'summary',
      results.length - reports.length
    );
    return { data, demo: false, stale: reports.some((x) => x.stale), updated: reports.map((x) => x.updated).sort()[0] };
  }
  const loader = async () => {
    if (page === 'analytics') return (await import('./analytics.ts')).analytics(range, prior);
    if (page === 'seo') return (await import('./search.ts')).search(range, prior);
    if (page === 'live') return (await import('./analytics.ts')).realtime();
    if (page === 'attribution') return (await import('./crm.ts')).attribution(range, prior);
    return (await import('./crm.ts')).business(range);
  };
  if (page === 'business' || page === 'attribution')
    return { data: await loader(), demo: false, stale: false, updated: new Date().toISOString() };
  const ttlKey =
    page === 'live' ? 'LIVE' : page === 'seo' ? 'SEO' : range.end === isoDay(new Date(), zone) ? 'TODAY' : 'GA';
  const ttl = Math.min(
    86400,
    Math.max(
      30,
      Number(configured('MARKETING_CACHE_' + ttlKey + '_SECONDS')) ||
        { LIVE: 60, SEO: 14400, TODAY: 300, GA: 3600 }[ttlKey]
    )
  );
  const key = JSON.stringify([
    'v1',
    page,
    page === 'live' ? null : range,
    prior,
    zone,
    configured('MARKETING_GA4_PROPERTY_ID'),
    configured('MARKETING_SEARCH_CONSOLE_PROPERTY'),
    configured('MARKETING_CONTACT_EVENTS'),
    configured('MARKETING_GA4_CONTACT_METHOD_DIMENSION'),
    configured('MARKETING_SEO_MIN_IMPRESSIONS'),
  ]);
  return cached(key, ttl, loader, configured('MARKETING_CACHE_ENABLED') === '1');
}
function compose(reports: Report[], range: Range, compact: boolean, missing: number): Report {
  return {
    title: compact ? 'שיווק וניתוח' : 'דוח שיווקי ועסקי',
    range,
    cards: reports.flatMap((r) => r.cards.slice(0, compact ? 1 : 4)),
    tables: compact
      ? []
      : reports.flatMap((r) =>
          r.tables.slice(0, 4).map((t) =>
            t.rows.length > 30
              ? {
                  ...t,
                  rows: t.rows.slice(0, 30),
                  note: [t.note, 'בדוח זה מוצגות עד 30 שורות.'].filter(Boolean).join(' '),
                }
              : t
          )
        ),
    notes: [
      ...(missing ? ['חלק מהמקורות לא היו זמינים בעת הפקת הדוח.'] : []),
      'מקורות חיצוניים ונתוני העסק אינם מסלול לקוח משותף. תאריכי המקורות מחושבים באזורי הזמן שלהם.',
      'סיכום: ' + reports.map((r) => r.title).join(' · '),
      ...Array.from(new Set(reports.flatMap((r) => r.notes))),
    ],
    insights: reports.flatMap((r) => r.insights ?? []),
  };
}
export function snapshotRange(kind: Kind, input: URLSearchParams, now = new Date()): Range {
  const today = isoDay(now, businessZone);
  if (kind === 'monthly') {
    const end = shift(today.slice(0, 7) + '-01', -1);
    return { start: end.slice(0, 7) + '-01', end };
  }
  if (kind === 'weekly') {
    const dow = new Date(today + 'T00:00:00Z').getUTCDay();
    const end = shift(today, -(dow || 7));
    return { start: shift(end, -6), end };
  }
  return resolveRange(input, businessZone, now).range;
}
export async function createSnapshot(kind: Kind, range: Range, scheduledKey?: string) {
  if (demoMode()) throw new MarketingError('validation', 'לא שומרים נתוני הדגמה.');
  if (!kinds.includes(kind) || rangeDays(range) > 366)
    throw new MarketingError('validation', 'סוג הדוח או הטווח לא תקינים.');
  const source = kind === 'seo' ? 'seo' : kind === 'business' ? 'business' : 'reports';
  const query = new URLSearchParams({ preset: 'custom', ...range, compare: 'previous' });
  const result = await load(source, query);
  if (result.stale) result.data.notes.push('לפחות מקור אחד הוצג ממטמון ישן.');
  const { sql } = await import('../db');
  const [row] = await sql.query(
    `INSERT INTO marketing_report_snapshots(kind,period_start,period_end,snapshot,scheduled_key)
    VALUES($1,$2::date,$3::date,$4::jsonb,$5)
    ON CONFLICT(scheduled_key) DO NOTHING RETURNING id`,
    [kind, range.start, range.end, JSON.stringify(result.data), scheduledKey ?? null]
  );
  if (row) return String(row.id);
  const [dup] = await sql.query('SELECT id FROM marketing_report_snapshots WHERE scheduled_key=$1', [scheduledKey]);
  if (!dup) throw new Error('Snapshot not created');
  return String(dup.id);
}
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export async function snapshot(id: string) {
  if (!idPattern.test(id)) return undefined;
  const { sql } = await import('../db');
  const [row] = await sql.query('SELECT snapshot FROM marketing_report_snapshots WHERE id=$1::uuid', [id]);
  return row?.snapshot as Report | undefined;
}
export async function archive() {
  if (demoMode()) return [];
  const { sql } = await import('../db');
  return sql.query(`SELECT id,kind,period_start::text,period_end::text,created_at FROM marketing_report_snapshots
    ORDER BY created_at DESC LIMIT 30`);
}
export function csvCell(value: unknown): string {
  const plain = value === null || value === undefined ? '' : String(value);
  const safe =
    typeof value === 'string' && (/^[\s\uFEFF]*[=+\-@]/.test(plain) || /^[\t\r\n]/.test(plain)) ? "'" + plain : plain;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function reportCsv(report: Report) {
  const lines = (rows: unknown[][]) => rows.map((row) => row.map(csvCell).join(','));
  return (
    '\uFEFF' +
    lines([
      [report.title],
      ['מתאריך', 'עד תאריך'],
      [report.range?.start, report.range?.end],
      [],
      ['מדד', 'ערך', 'תקופה קודמת'],
      ...report.cards.map((m) => [m.label, m.value, m.previous]),
      [],
      ...report.tables.flatMap((t) => [[t.title], t.columns.map((c) => c.label), ...t.rows, []]),
      ...report.notes.map((n) => [n]),
    ]).join('\r\n')
  );
}
