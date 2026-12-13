import type { searchconsole_v1 } from '@googleapis/searchconsole';
import { dayIn } from './dates.ts';
import { ReportCache } from './report-cache.ts';
import { inspectable, searchHoursQuery, searchStatus, site } from './search.ts';
import type { Table } from './model.ts';

const HOUR = 3600000;
const zone = 'America/Los_Angeles';
const groups = [
  ['page', 'עמודים בתוצאות החיפוש', 'עמוד'],
  ['query', 'מה חיפשו', 'חיפוש'],
  ['country', 'מדינות בחיפוש', 'מדינה'],
  ['device', 'מכשירים בחיפוש', 'מכשיר'],
];
export const columns = [
  { label: 'קליקים', unit: 'count' },
  { label: 'חשיפות', unit: 'count' },
  { label: 'שיעור הקלקה', unit: 'ratio' },
  { label: 'מיקום ממוצע', unit: 'position' },
] as const;
type Row = searchconsole_v1.Schema$ApiDataRow;
function values(rows: Row[]) {
  if (!rows.length) return [null, null, null, null];
  const clicks = rows.every((r) => r.clicks != null) ? rows.reduce((n, r) => n + r.clicks!, 0) : null;
  const impressions = rows.every((r) => r.impressions != null) ? rows.reduce((n, r) => n + r.impressions!, 0) : null;
  const position =
    impressions && rows.every((r) => !r.impressions || r.position != null)
      ? rows.reduce((n, r) => n + (r.position ?? 0) * (r.impressions ?? 0), 0) / impressions
      : null;
  return [clicks, impressions, impressions && clicks != null ? clicks / impressions : null, position];
}
function instant(key?: string | null) {
  return key && /(?:Z|[+-]\d\d:\d\d)$/.test(key) ? Date.parse(key) : NaN;
}
export async function readSearchHours(now: number, property: string, read = searchHoursQuery) {
  const last = Math.floor(now / HOUR) * HOUR,
    first = last - 23 * HOUR;
  const period = { start: dayIn(zone, new Date(first)), end: dayIn(zone, new Date(last)) };
  const inWindow = (r: Row) => {
    const t = instant(r.keys?.[0]);
    return t >= first && t <= last && t % HOUR === 0;
  };
  const response = await read(period, '', property);
  const rows = (response.rows ?? []).filter(inWindow);
  const metadata = response.metadata as
    (searchconsole_v1.Schema$Metadata & { first_incomplete_hour?: string }) | undefined;
  const preliminary = instant(metadata?.firstIncompleteHour ?? metadata?.first_incomplete_hour);
  const byTime = new Map(rows.map((r) => [instant(r.keys?.[0]), r]));
  const hours = Array.from({ length: 24 }, (_, i) => {
    const time = first + i * HOUR,
      row = byTime.get(time);
    return {
      time: new Date(time).toISOString(),
      values: values(row ? [row] : []),
      status: !row ? 'אין דיווח' : time >= preliminary || time === last ? 'ראשוני' : 'דווח',
    };
  });
  const tables: Table[] = [],
    notes: string[] = [];
  for (const [dim, title, label] of groups) {
    try {
      const data = await read(period, dim, property);
      const grouped = new Map<string, Row[]>();
      for (const r of (data.rows ?? []).filter(inWindow)) {
        const key = r.keys?.[1];
        if (!key) continue;
        if (dim === 'page') {
          try {
            inspectable(key, property);
          } catch {
            continue;
          }
        }
        if (dim === 'query' && (key.includes('@') || /\d[\d\s()-]{6,}\d/.test(key))) continue;
        const bucket = grouped.get(key) ?? [];
        bucket.push(r);
        grouped.set(key, bucket);
      }
      const detail = Array.from(grouped, ([key, rs]) => [key, ...values(rs)]).sort(
        (a, b) => Number(b[1]) - Number(a[1])
      );
      tables.push({
        key: dim,
        title,
        columns: [{ label }, ...columns],
        rows: detail.slice(0, 100),
        note:
          (data.rows?.length ?? 0) >= 2500
            ? 'הפילוח חלקי עקב מגבלת שורות. הסכומים בטבלה מבוססים על השורות שהתקבלו בלבד.'
            : undefined,
      });
    } catch (e) {
      if ([401, 403].includes(searchStatus(e))) throw e;
      notes.push('פילוח לא זמין: ' + title);
    }
  }
  return { hours, totals: values(rows), tables, notes, fetched: new Date(now).toISOString() };
}
const cache = new ReportCache<Awaited<ReturnType<typeof readSearchHours>>>(8);
export async function hourlyPerformance(demo: boolean, now = Date.now()) {
  if (demo) {
    const read: typeof searchHoursQuery = async (_p, dim) => {
      const last = Math.floor(now / HOUR) * HOUR;
      return {
        metadata: { firstIncompleteHour: new Date(last - 4 * HOUR).toISOString() },
        rows: Array.from({ length: 22 }, (_, i) => ({
          keys: [
            new Date(last - (23 - i) * HOUR).toISOString(),
            ...(dim
              ? [
                  {
                    page: 'https://example.test/pricing/couples',
                    query: 'צילומי זוגיות',
                    device: 'MOBILE',
                    country: 'isr',
                  }[dim] ?? dim,
                ]
              : []),
          ],
          clicks: i % 5,
          impressions: 10 + i,
          position: 5 + (i % 4),
        })),
      };
    };
    return { value: await readSearchHours(now, 'sc-domain:example.test', read), stale: false };
  }
  const prop = site();
  return cache.read(prop + '|' + Math.floor(now / HOUR), 300000, () => readSearchHours(now, prop));
}
