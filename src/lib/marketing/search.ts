import { searchAuth, searchProperty } from './google.ts';
import { configured, MarketingError, retry } from './env.ts';
import type { Range } from './dates.ts';
import { column, table, type Report } from './model.ts';
type Row = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
const root = 'https://www.googleapis.com/webmasters/v3/sites/';
function api<T>(url: string, data?: unknown) {
  return retry(async () => {
    const auth = await searchAuth();
    return (await auth.request<T>({ url, method: data ? 'POST' : 'GET', data, timeout: 7000, retry: false })).data;
  });
}
const siteUrl = (property: string) => root + encodeURIComponent(property);
const query = (
  property: string,
  range: Range,
  dimensions: string[] = [],
  startRow = 0,
  rowLimit = dimensions[0] === 'date' ? 366 : 500
) =>
  api<{ rows?: Row[]; metadata?: { first_incomplete_date?: string } }>(siteUrl(property) + '/searchAnalytics/query', {
    startDate: range.start,
    endDate: range.end,
    dimensions,
    rowLimit,
    startRow,
    dataState: 'all',
    type: 'web',
  });
async function detailed(property: string, range: Range, dimension: 'query' | 'page') {
  const first = await query(property, range, [dimension]);
  if ((first.rows?.length ?? 0) < 500) return { ...first, incompletePage: false };
  const next = await query(property, range, [dimension], 500).catch(() => null);
  return { ...first, rows: [...(first.rows ?? []), ...(next?.rows ?? [])], incompletePage: !next };
}
const totals = (r: Row | undefined) =>
  [
    r?.clicks ?? 0,
    r?.impressions ?? 0,
    r?.impressions ? r.clicks / r.impressions : 0,
    r?.impressions ? r.position : null,
  ] as const;
type Sitemap = { path: string; lastDownloaded?: string; isPending?: boolean; errors?: string; warnings?: string };
export async function search(range: Range, previous?: Range): Promise<Report> {
  const property = searchProperty();
  const [main, prior, dates, queries, pages, country, device, sitemaps, priorQueries, priorPages] =
    await Promise.allSettled([
      query(property, range),
      previous ? query(property, previous) : Promise.resolve(null),
      query(property, range, ['date']),
      detailed(property, range, 'query'),
      detailed(property, range, 'page'),
      query(property, range, ['country']),
      query(property, range, ['device']),
      api<{ sitemap?: Sitemap[] }>(siteUrl(property) + '/sitemaps'),
      previous ? query(property, previous, ['query']) : Promise.resolve(null),
      previous ? query(property, previous, ['page']) : Promise.resolve(null),
    ] as const);
  if (main.status === 'rejected') throw main.reason;
  const current = totals(main.value.rows?.[0]),
    baseline = prior.status === 'fulfilled' && prior.value ? totals(prior.value.rows?.[0]) : undefined;
  const notes = [
    'Google Search Console משתמש בזמן פסיפיק. הנתונים החדשים ביותר עשויים להיות חלקיים או מושהים.',
    'שאילתות אנונימיות ושורות שלא הוחזרו אינן נכללות בטבלאות. הסיכומים נמשכים בנפרד.',
    'מיקום ממוצע משוקלל לפי הופעות, לא דירוג מדויק. אין חיבור בין מילת חיפוש ללקוח.',
  ];
  if (
    main.value.metadata?.first_incomplete_date ||
    (dates.status === 'fulfilled' && dates.value.metadata?.first_incomplete_date)
  )
    notes.push('Google סימנה ימים אחרונים כלא סופיים.');
  if (
    [prior, dates, queries, pages, country, device, sitemaps, priorQueries, priorPages].some(
      (r) => r.status === 'rejected'
    )
  )
    notes.push('חלק מנתוני ההשוואה או הפילוחים לא נטענו.');
  if ([queries, pages].some((r) => r.status === 'fulfilled' && r.value.incompletePage))
    notes.push('לא ניתן היה לקבל את העמוד הנוסף של תוצאות החיפוש.');
  const columns = ['לחיצות', 'הופעות', 'שיעור לחיצה', 'מיקום ממוצע'];
  const formats = ['number', 'number', 'percent', 'decimal'] as const;
  const tables = (
    [
      ['שאילתות', queries],
      ['דפים אורגניים', pages],
      ['מדינות', country],
      ['מכשירים', device],
    ] as const
  ).flatMap(([label, result]) =>
    result.status === 'fulfilled'
      ? [
          table(
            label,
            (result.value.rows ?? []).map((row) => [row.keys?.[0] ?? '', ...totals(row)]),
            [column('שם'), ...columns.map((c, i) => column(c, formats[i]))],
            'עד 1,000 מהשורות המובילות.'
          ),
        ]
      : []
  );
  if (sitemaps.status === 'fulfilled')
    tables.push(
      table(
        'מפות אתר',
        (sitemaps.value.sitemap ?? []).map((s) => [
          s.path,
          s.lastDownloaded ?? null,
          s.isPending ? 'ממתין' : 'עודכן',
          String(s.errors ?? 0),
          String(s.warnings ?? 0),
        ]),
        ['מפה', 'סריקה אחרונה', 'מצב', 'שגיאות', 'אזהרות'].map((x) => column(x))
      )
    );
  const min = Math.min(10000, Math.max(10, Number(configured('MARKETING_SEO_MIN_IMPRESSIONS')) || 50));
  const active = queries.status === 'fulfilled' ? (queries.value.rows ?? []) : [];
  const insights: string[] = [];
  for (const row of active.filter((r) => r.impressions >= min && r.ctr <= 0.02).slice(0, 3))
    insights.push(
      'שיעור לחיצה נמוך: ' +
        (row.keys?.[0] ?? '') +
        ' קיבלה ' +
        row.clicks +
        ' לחיצות מ-' +
        row.impressions +
        ' הופעות. בדקי כותרת ותיאור.'
    );
  for (const row of active.filter((r) => r.impressions >= min && r.position >= 11 && r.position <= 20).slice(0, 3))
    insights.push(
      'הזדמנות: ' +
        (row.keys?.[0] ?? '') +
        ' במיקום ממוצע ' +
        row.position.toFixed(1) +
        ' מתוך ' +
        row.impressions +
        ' הופעות. בדקי התאמת תוכן לחיפוש.'
    );
  const compareRows = (currentRows: Row[], earlier: Row[], label: string) => {
    const indexed = new Map(earlier.map((row) => [row.keys?.[0], row]));
    return currentRows
      .flatMap((row) => {
        const old = indexed.get(row.keys?.[0]);
        if (!old || Math.min(old.impressions, row.impressions) < min) return [];
        const change = row.impressions / old.impressions - 1;
        return Math.abs(change) >= 0.35
          ? [
              label +
                ' ' +
                (row.keys?.[0] ?? '') +
                ': ' +
                row.impressions +
                ' לעומת ' +
                old.impressions +
                ' הופעות. בדקי מגמה לאורך זמן.',
            ]
          : [];
      })
      .slice(0, 3);
  };
  if (priorQueries.status === 'fulfilled' && priorQueries.value)
    insights.push(...compareRows(active, priorQueries.value.rows ?? [], 'שאילתה'));
  if (pages.status === 'fulfilled' && priorPages.status === 'fulfilled' && priorPages.value)
    insights.push(...compareRows(pages.value.rows ?? [], priorPages.value.rows ?? [], 'דף'));
  return {
    title: 'חיפוש בגוגל',
    notes,
    tables,
    insights,
    range,
    comparison: previous,
    cards: columns.map((label, i) => ({ label, value: current[i], previous: baseline?.[i], format: formats[i] })),
    trend:
      dates.status === 'fulfilled'
        ? {
            title: 'לחיצות חיפוש לפי יום',
            points: (dates.value.rows ?? []).map((r) => ({ label: r.keys?.[0] ?? '', value: r.clicks })),
          }
        : undefined,
  };
}
export function inspectionTarget(raw: string, property: string) {
  try {
    if (raw.length > 2048) throw new Error();
    const target = new URL(raw);
    if (
      !['http:', 'https:'].includes(target.protocol) ||
      target.username ||
      target.password ||
      target.hash ||
      target.search
    )
      throw new Error();
    if (property.startsWith('sc-domain:')) {
      const host = property.slice(10).toLowerCase();
      if (target.port || (target.hostname !== host && !target.hostname.endsWith('.' + host))) throw new Error();
    } else {
      const prefix = new URL(property);
      if (
        target.origin !== prefix.origin ||
        !(target.pathname === prefix.pathname || target.pathname.startsWith(prefix.pathname.replace(/\/$/, '') + '/'))
      )
        throw new Error();
    }
    return target.href;
  } catch {
    throw new MarketingError('validation', 'הכניסי כתובת מלאה השייכת לנכס, בלי פרמטרים.');
  }
}
export async function inspect(raw: string) {
  const property = searchProperty(),
    inspectionUrl = inspectionTarget(raw, property);
  const result = await api<{
    inspectionResult?: {
      indexStatusResult?: {
        coverageState?: string;
        verdict?: string;
        lastCrawlTime?: string;
        googleCanonical?: string;
      };
    };
  }>('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
    inspectionUrl,
    siteUrl: property,
    languageCode: 'he-IL',
  });
  const data = result.inspectionResult?.indexStatusResult;
  return {
    state: data?.coverageState ?? 'לא זמין',
    verdict: data?.verdict ?? null,
    lastCrawl: data?.lastCrawlTime ?? null,
    canonical: data?.googleCanonical ?? null,
  };
}
