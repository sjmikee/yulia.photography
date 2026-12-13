import type { searchconsole_v1 } from '@googleapis/searchconsole';
import { publicMarketingPath } from './public-path.ts';
import { blank, metric, type Period, type Panel, type Table, type Value } from './model.ts';
import { dayIn, shift } from './dates.ts';
import { setting, readWithCooldown, serviceCredentials } from './ga-client.ts';
import { auth, searchconsole } from '@googleapis/searchconsole';
const guardedRead = readWithCooldown();
export function searchStatus(error: unknown) {
  const e = error as { response?: { status?: number }; code?: number };
  return Number(e?.response?.status ?? e?.code);
}
function searchRead<T>(load: () => Promise<T>) {
  return guardedRead(async () => {
    try {
      return await load();
    } catch (e) {
      const err = e as { response?: { status?: number; data?: { error?: { errors?: { reason?: string }[] } } } };
      if (
        err.response?.status === 403 &&
        err.response.data?.error?.errors?.some((x) =>
          ['quotaExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].includes(x.reason || '')
        )
      )
        throw Object.assign(Error('quota'), { code: 429 });
      throw e;
    }
  });
}
let clientInstance: ReturnType<typeof searchconsole> | undefined;
function searchClient() {
  return (clientInstance ??= searchconsole({
    version: 'v1',
    auth: new auth.GoogleAuth({
      credentials: serviceCredentials(),
      scopes: ['https://www.googleapis.com/auth/webmasters.readonly'],
    }),
  }));
}
function limit(key: string, fallback: number, min: number, max: number) {
  const n = Number(setting(key) || fallback);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

const zone = 'America/Los_Angeles';
const cols: Table['columns'] = [
  { label: 'קליקים', unit: 'count' },
  { label: 'חשיפות', unit: 'count' },
  { label: 'שיעור הקלקה', unit: 'ratio' },
  { label: 'מיקום ממוצע', unit: 'position' },
];
const options = { timeout: 5000, retry: false };
const dims = [
  ['date', 'מגמת חיפוש יומית', 'תאריך'],
  ['page', 'עמודים בתוצאות החיפוש', 'עמוד'],
  ['query', 'מה חיפשו', 'חיפוש'],
  ['country', 'מדינות בחיפוש', 'מדינה'],
  ['device', 'מכשירים בחיפוש', 'מכשיר'],
];
export function inspectable(raw: string, site: string) {
  if (!site || raw.length > 1000) throw new Error('scope');
  const u = new URL(raw);
  if (
    !['http:', 'https:'].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.port ||
    u.search ||
    u.hash ||
    !publicMarketingPath(u.pathname)
  )
    throw new Error('scope');
  if (site.startsWith('sc-domain:')) {
    const host = site.slice(10).toLowerCase();
    if (u.hostname !== host && !u.hostname.endsWith('.' + host)) throw new Error('scope');
  } else {
    const prefix = new URL(site);
    if (
      u.origin !== prefix.origin ||
      !(u.pathname === prefix.pathname || u.pathname.startsWith(prefix.pathname.replace(/\/?$/, '/')))
    )
      throw new Error('scope');
  }
  return u.href;
}
export function site() {
  const s = setting('MARKETING_SEARCH_PROPERTY');
  if (!s) throw new Error('property');
  return s;
}
export function searchValues(r: searchconsole_v1.Schema$ApiDataRow): Value[] {
  return [r.clicks ?? null, r.impressions ?? null, r.ctr ?? null, r.position ?? null];
}
export async function searchReport(p: Period, summary = false, client = searchClient(), siteUrl = site()) {
  const panel = blank('Google Search Console', zone, p);
  panel.fetched = new Date().toISOString();
  const read = async (dim: string) => {
    const rows: searchconsole_v1.Schema$ApiDataRow[] = [];
    for (let i = 0; i < 4; i++) {
      const result = await searchRead(() =>
        client.searchanalytics.query(
          {
            siteUrl,
            requestBody: {
              startDate: p.start,
              endDate: p.end,
              type: 'web',
              dataState: 'final',
              aggregationType: dim === 'page' ? 'byPage' : 'byProperty',
              dimensions: dim ? [dim] : [],
              rowLimit: 250,
              startRow: i * 250,
            },
          },
          options
        )
      ).catch((error: unknown) => {
        if (!rows.length || [401, 403].includes(searchStatus(error))) throw error;
        panel.partial = true;
        panel.notes.push('התקבלו רק חלק משורות הפילוח: ' + (dims.find(([key]) => key === dim)?.[1] || dim));
        return null;
      });
      if (!result) break;
      const { data } = result;
      rows.push(...(data.rows || []));
      if ((data.rows || []).length < 250) break;
      if (i === 3) {
        panel.partial = true;
        panel.notes.push('הטבלה מוגבלת ל־1,000 שורות.');
      }
    }
    return rows;
  };
  let totalsFailed = false,
    total: searchconsole_v1.Schema$ApiDataRow | undefined;
  try {
    [total] = await read('');
  } catch (e) {
    if ([401, 403, 429].includes(searchStatus(e))) throw e;
    totalsFailed = true;
    panel.partial = true;
    panel.notes.push('סיכום הנכס אינו זמין.');
  }

  const recent = p.end >= shift(dayIn(zone), -3);
  const vals = total ? searchValues(total) : recent || totalsFailed ? [null, null, null, null] : [0, 0, null, null];
  if (recent) {
    panel.partial = true;
    panel.notes.push('התקופה כוללת ימים אחרונים שייתכן שטרם פורסמו.');
  }
  panel.metrics = ['clicks', 'impressions', 'ctr', 'position'].map((k, i) =>
    metric(
      k,
      cols[i].label,
      vals[i],
      [
        'מספר הלחיצות על תוצאות חיפוש המובילות לאתר.',
        'הופעות בתוצאות החיפוש.',
        'קליקים חלקי חשיפות בנכס כולו.',
        'המיקום הממוצע לפי Google. מספר קטן יותר מציין מיקום גבוה יותר.',
      ][i],
      cols[i].unit
    )
  );
  for (const [key, title, label] of summary ? dims.filter((d) => d[0] === 'page') : dims) {
    try {
      let source = await read(key);
      if (key === 'page') {
        const visible = source.filter((row) => {
          try {
            inspectable(row.keys?.[0] || '', siteUrl);
            return true;
          } catch {
            return false;
          }
        });
        if (visible.length !== source.length) {
          panel.partial = true;
          panel.notes.push('טבלת העמודים מציגה רק כתובות ציבוריות מוכרות ללא פרמטרים. הסיכום מתייחס לכל הנכס.');
        }
        source = visible;
      }
      const rows = source.map((r) => [r.keys?.[0] || '—', ...searchValues(r)]);
      if (key === 'date') {
        rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
        if (rows.length) panel.notes.push('התאריך האחרון עם חשיפות מדווחות: ' + rows.at(-1)![0] + '.');
      }
      panel.tables.push({ key: key === 'date' ? 'trend' : key, title, columns: [{ label }, ...cols], rows });
    } catch {
      panel.partial = true;
      panel.notes.push('פילוח חסר: ' + title);
    }
  }
  if (!summary)
    try {
      const { data } = await searchRead(() => client.sitemaps.list({ siteUrl }, options));
      panel.tables.push({
        key: 'sitemaps',
        title: 'מפות אתר',
        columns: [{ label: 'מפה' }, { label: 'קריאה אחרונה' }, { label: 'מצב' }],
        rows: (data.sitemap || []).map((s) => [
          s.path || '—',
          s.lastDownloaded?.slice(0, 10) || '—',
          s.isPending
            ? 'ממתינה'
            : Number(s.errors)
              ? 'יש שגיאות'
              : Number(s.warnings)
                ? 'יש אזהרות'
                : s.lastDownloaded
                  ? 'נקראה'
                  : 'טרם דווחה קריאה',
        ]),
      });
    } catch {
      panel.partial = true;
      panel.notes.push('מפות האתר אינן זמינות.');
    }
  panel.notes.push(
    'נתוני חיפוש סופיים לפי שעון החוף המערבי בארה״ב. הימים האחרונים עשויים להתפרסם באיחור. Google מסתיר חיפושים נדירים ומחזיר שורות מובילות בלבד.'
  );
  if (totalsFailed && !panel.tables.length) throw Object.assign(Error('unavailable'), { code: 503 });
  return panel;
}
export function opportunities(current: Panel, prior: Panel) {
  const threshold = limit('MARKETING_MIN_IMPRESSIONS', 100, 10, 100000),
    low = limit('MARKETING_LOW_CTR', 0.02, 0.001, 0.5),
    delta = limit('MARKETING_CLICK_CHANGE', 10, 1, 10000);
  const before = new Map((prior.tables.find((t) => t.key === 'page')?.rows || []).map((r) => [r[0], r]));
  const out: string[] = [];
  for (const [url, clicks, impressions, ctr, position] of current.tables.find((t) => t.key === 'page')?.rows || []) {
    if (Number(impressions) < threshold || !url) continue;
    if (clicks == null) continue;
    let path: string;
    try {
      path = new URL(String(url)).pathname;
      if (!publicMarketingPath(path)) continue;
    } catch {
      continue;
    }
    if (ctr != null && Number(ctr) < low)
      out.push(path + ' · ' + impressions + ' חשיפות ו־' + clicks + ' קליקים. כדאי לבדוק אם הכותרת עונה לחיפוש.');
    if (Number(position) >= 11 && Number(position) <= 20)
      out.push(
        path +
          ' · מיקום ממוצע ' +
          Number(position).toFixed(1) +
          ' עם ' +
          impressions +
          ' חשיפות. כדאי לשפר את התוכן והקישורים לעמוד.'
      );
    const old = before.get(url);
    if (
      old &&
      old[1] != null &&
      current.period.end < shift(dayIn(zone), -3) &&
      prior.period.end < shift(dayIn(zone), -3) &&
      Number(old[2]) >= threshold &&
      Math.abs(Number(clicks) - Number(old[1])) >= delta &&
      Math.abs(Number(clicks) - Number(old[1])) >= 0.2 * Math.max(1, Number(old[1]))
    )
      out.push(
        path +
          ' · ' +
          (Number(clicks) > Number(old[1]) ? 'עלייה' : 'ירידה') +
          ' מ־' +
          old[1] +
          ' ל־' +
          clicks +
          ' קליקים לעומת תקופת ההשוואה. כדאי לבדוק את השאילתות לעמוד.'
      );
  }
  return out.slice(0, 12);
}
export async function inspect(raw: string, prop = site(), client = searchClient()) {
  const inspectionUrl = inspectable(raw, prop);
  const { data } = await searchRead(() =>
    client.urlInspection.index.inspect({ requestBody: { siteUrl: prop, inspectionUrl, languageCode: 'he' } }, options)
  );
  const r = data.inspectionResult?.indexStatusResult;
  return { verdict: r?.verdict || '—', coverage: r?.coverageState || '—', lastCrawl: r?.lastCrawlTime || '—' };
}

export async function searchHoursQuery(period: Period, dimension: string, siteUrl: string, client = searchClient()) {
  const { data } = await searchRead(() =>
    client.searchanalytics.query(
      {
        siteUrl,
        requestBody: {
          startDate: period.start,
          endDate: period.end,
          type: 'web',
          dataState: 'hourly_all',
          aggregationType: dimension === 'page' ? 'byPage' : 'byProperty',
          dimensions: dimension ? ['hour', dimension] : ['hour'],
          rowLimit: dimension ? 2500 : 100,
        },
      },
      options
    )
  );
  return data;
}
