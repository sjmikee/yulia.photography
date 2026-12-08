import type { protos, BetaAnalyticsDataClient } from '@google-analytics/data';
import { blank, metric, type Period, type Panel, type Value, type Unit } from './model.ts';
import { dayIn, shift } from './dates.ts';
import { googleRead, failureMessage, setting } from './ga-client.ts';
type Request = protos.google.analytics.data.v1beta.IRunReportRequest;
type Response = protos.google.analytics.data.v1beta.IRunReportResponse;
import { publicMarketingPath } from './public-path.ts';
const opts = { timeout: 5000, retry: null };
const definitions: Record<string, [string, Unit, string]> = {
  totalUsers: ['מבקרים ייחודיים', 'count', 'אנשים שונים בתקופה לפי GA4, מכל מקורות התנועה.'],
  sessions: ['ביקורים', 'count', 'מספר הביקורים שהתחילו בתקופה.'],
  screenPageViews: ['צפיות בעמודים', 'count', 'כולל צפיות חוזרות באותו עמוד.'],
  engagementRate: ['שיעור מעורבות', 'ratio', 'החלק של הביקורים שהוגדרו כמעורבים ב־GA4.'],
  newUsers: ['מבקרים חדשים', 'count', 'מבקרים עם אירוע ביקור ראשון.'],
  userEngagementDuration: ['זמן פעילות כולל', 'seconds', 'זמן שבו האתר היה בחזית המסך.'],
  keyEvents: ['אירועים מרכזיים', 'count', 'אירועים שסומנו כמרכזיים בנכס Google.'],
  eventCount: ['פעולות', 'count', 'מספר האירועים שנרשמו.'],
};
interface Spec {
  key: string;
  title: string;
  dim?: string;
  heading?: string;
  contactOnly?: boolean;
  limit?: number;
  metrics: string[];
}
const specs: Spec[] = [
  {
    key: 'total',
    title: 'סיכום',
    metrics: [
      'totalUsers',
      'sessions',
      'screenPageViews',
      'engagementRate',
      'newUsers',
      'userEngagementDuration',
      'keyEvents',
    ],
  },
  { key: 'trend', title: 'ביקורים לפי יום', dim: 'date', heading: 'תאריך', metrics: ['sessions', 'totalUsers'] },
  {
    key: 'landing',
    title: 'איפה התחיל הביקור',
    dim: 'landingPage',
    heading: 'עמוד כניסה',
    metrics: ['sessions', 'engagementRate'],
  },
  {
    key: 'pages',
    title: 'עמודים שצפו בהם',
    dim: 'pagePath',
    heading: 'עמוד',
    metrics: ['screenPageViews', 'userEngagementDuration'],
  },
  {
    key: 'channels',
    title: 'ערוצי הגעה',
    dim: 'sessionDefaultChannelGroup',
    heading: 'ערוץ',
    metrics: ['sessions', 'engagementRate'],
  },
  { key: 'source', title: 'מקורות ומדיום', dim: 'sessionSourceMedium', heading: 'מקור / מדיום', metrics: ['sessions'] },
  {
    key: 'campaigns',
    title: 'קמפיינים מתויגים',
    dim: 'sessionManualCampaignName',
    heading: 'קמפיין UTM',
    metrics: ['sessions'],
  },
  { key: 'events', title: 'מה עשו באתר', dim: 'eventName', heading: 'פעולה', metrics: ['eventCount', 'totalUsers'] },
  { key: 'country', title: 'מדינות', dim: 'country', heading: 'מדינה', metrics: ['sessions'] },
  { key: 'device', title: 'מכשירים', dim: 'deviceCategory', heading: 'מכשיר', metrics: ['sessions'] },
  { key: 'browser', title: 'דפדפנים', dim: 'browser', heading: 'דפדפן', metrics: ['sessions'] },
  { key: 'os', title: 'מערכות הפעלה', dim: 'operatingSystem', heading: 'מערכת', metrics: ['sessions'] },
  {
    key: 'contacts',
    contactOnly: true,
    title: 'לחיצות ליצירת קשר לפי אמצעי',
    dim: 'customEvent:contact_method',
    heading: 'אמצעי',
    metrics: ['eventCount'],
  },
  {
    key: 'contactPages',
    title: 'לחיצות ליצירת קשר לפי עמוד',
    dim: 'pagePath',
    heading: 'עמוד',
    metrics: ['eventCount'],
    contactOnly: true,
    limit: 50,
  },
];
function contactEvent() {
  const name = setting('MARKETING_CONTACT_EVENT') || 'contact_click';
  if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(name)) throw new Error('mapping');
  return name;
}
export function gaRequest(s: Spec, p: Period, offset = 0): Request {
  return {
    dateRanges: [{ startDate: p.start, endDate: p.end }],
    dimensions: s.dim ? [{ name: s.dim }] : [],
    metrics: s.metrics.map((name) => ({ name })),
    limit: s.limit ?? 250,
    offset,
    returnPropertyQuota: true,
    ...(s.dim
      ? {
          orderBys:
            s.dim === 'date'
              ? [{ dimension: { dimensionName: s.dim } }]
              : [{ metric: { metricName: s.metrics[0] }, desc: true }, { dimension: { dimensionName: s.dim } }],
        }
      : {}),
    ...(s.contactOnly
      ? {
          dimensionFilter: {
            filter: {
              fieldName: 'eventName',
              stringFilter: {
                value: contactEvent(),
                matchType: 'EXACT',
                ...(s.key === 'contactPages' && { caseSensitive: true }),
              },
            },
          },
        }
      : {}),
  };
}

// Use explicitly on an authorized staging property to check its registered dimensions.
export async function checkTrafficCompatibility(
  client: Pick<BetaAnalyticsDataClient, 'checkCompatibility'>,
  property: string
) {
  const checks: { report: string; compatible: boolean }[] = [];
  for (const s of specs) {
    const { dimensions, metrics, dimensionFilter } = gaRequest(s, { start: '2020-01-01', end: '2020-01-01' });
    const [result] = await googleRead(() =>
      client.checkCompatibility({ property, dimensions, metrics, dimensionFilter }, opts)
    );
    const ok = (value: unknown) => value === 'COMPATIBLE' || value === 1;
    checks.push({
      report: s.key,
      compatible: Boolean(
        metrics?.every((m) =>
          result.metricCompatibilities?.some((x) => x.metricMetadata?.apiName === m.name && ok(x.compatibility))
        ) &&
        dimensions?.every((d) =>
          result.dimensionCompatibilities?.some((x) => x.dimensionMetadata?.apiName === d.name && ok(x.compatibility))
        )
      ),
    });
  }
  return checks;
}
function readValue(str: string | null | undefined): number | null {
  return str != null && str !== '' && Number.isFinite(Number(str)) ? Number(str) : null;
}
function rowsOf(r: Response) {
  return (r.rows || []).map((row) => [
    ...(row.dimensionValues || []).map((d) => d.value || 'לא ידוע'),
    ...(row.metricValues || []).map((m) => readValue(m.value)),
  ]);
}
const eventLabels: Record<string, string> = {
  page_view: 'צפייה בעמוד',
  scroll: 'גלילה',
  user_engagement: 'פעילות באתר',
  contact_click: 'לחיצה ליצירת קשר',
  whatsapp_chat_start: 'לחיצת WhatsApp (מדידה ישנה)',
  click_to_call: 'לחיצת טלפון (מדידה ישנה)',
  session_start: 'תחילת ביקור',
  first_visit: 'ביקור ראשון',
  form_start: 'התחלת טופס',
  form_submit: 'שליחת טופס שנמדדה',
};
function apply(p: Panel, s: Spec, rows: Value[][]) {
  if (!s.dim) {
    const vals = rows[0] ?? s.metrics.map((k) => (k === 'engagementRate' ? null : 0));
    p.metrics = s.metrics.map((key, i) =>
      metric(key, definitions[key][0], vals[i], definitions[key][2], definitions[key][1])
    );
    const n = Number(vals[1]),
      duration = vals[5];
    p.metrics.splice(
      3,
      0,
      metric(
        'perSession',
        'זמן פעילות לביקור',
        n && duration != null ? Number(duration) / n : null,
        'סך זמן הפעילות בחזית חלקי מספר הביקורים.',
        'seconds'
      )
    );
    return;
  }
  if (s.dim === 'pagePath' || s.dim === 'landingPage') {
    const visible = rows.filter(
      ([path]) => (s.key !== 'contactPages' && path === '(not set)') || publicMarketingPath(String(path))
    );
    if (visible.length !== rows.length) {
      p.partial = true;
      p.notes.push(s.title + ': מוצגים רק נתיבים ציבוריים מוכרים. הסיכום מתייחס לכל הנכס.');
    }
    rows = visible;
  }
  if (s.key === 'contacts')
    rows = rows.filter((r) => ['whatsapp', 'phone', 'email', 'instagram', 'form', '(not set)'].includes(String(r[0])));
  if (s.key === 'events') {
    const custom = JSON.parse(setting('MARKETING_EVENT_LABELS') || '{}');
    for (const row of rows) {
      const k = String(row[0]);
      row[0] = String(custom[k] || eventLabels[k] || k);
    }
  }
  if (s.key === 'trend') for (const row of rows) row[0] = String(row[0]).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  p.tables.push({
    key: s.key,
    title: s.title,
    columns: [
      { label: s.heading! },
      ...s.metrics.map((k) => ({
        label: s.key === 'contactPages' ? 'לחיצות' : definitions[k][0],
        unit: definitions[k][1],
      })),
    ],
    rows,
  });
}
export async function analytics(
  p: Period,
  zone: string,
  summary: boolean,
  client: Pick<BetaAnalyticsDataClient, 'runReport' | 'batchRunReports'>,
  prop: string
) {
  const panel = blank('Google Analytics', zone, p),
    selected = summary ? specs.slice(0, 1) : specs;
  panel.fetched = new Date().toISOString();
  if (p.end >= shift(dayIn(zone), -1))
    panel.notes.push('התקופה כוללת ימים אחרונים. הנתונים עשויים להשתנות בזמן העיבוד ב־Google.');
  const read = async (s: Spec, first: Response) => {
    if (first.metadata?.emptyReason) panel.notes.push('Google לא החזיר שורות עבור ' + s.title + '.');

    let response = first,
      all: Value[][] = [];
    for (let page = 0; page < 4; page++) {
      const md = response.metadata;
      if (md?.schemaRestrictionResponse?.activeMetricRestrictions?.length) {
        panel.partial = true;
        panel.notes.push('הגישה לחלק מהמדדים מוגבלת בנכס.');
      }
      if (md?.subjectToThresholding || md?.dataLossFromOtherRow || md?.samplingMetadatas?.length) {
        panel.partial = true;
        panel.notes.push('Google מציין סף פרטיות, דגימה או קיבוץ שורות.');
      }
      if (md?.timeZone && md.timeZone !== zone) {
        panel.partial = true;
        panel.notes.push('אזור הזמן בנכס: ' + md.timeZone + ' • יש לעדכן את הגדרת אזור הזמן.');
      }
      const restricted = new Set(md?.schemaRestrictionResponse?.activeMetricRestrictions?.map((x) => x.metricName));
      const pageRows = rowsOf(response);
      for (const row of pageRows)
        for (const [i, key] of s.metrics.entries())
          if (restricted.has(key) || row[(s.dim ? 1 : 0) + i] == null) {
            row[(s.dim ? 1 : 0) + i] = null;
            panel.partial = true;
          }

      all = all.concat(pageRows);
      if (all.length >= (response.rowCount ?? 0)) break;
      if (s.limit) {
        panel.partial = true;
        panel.notes.push(s.title + ' · מוצגים עד ' + s.limit + ' עמודים מובילים.');
        break;
      }
      if (!pageRows.length || page === 3) {
        panel.partial = true;
        panel.notes.push('מוצגות עד 1,000 שורות בטבלה.');
        break;
      }
      try {
        [response] = await googleRead(() => client.runReport({ ...gaRequest(s, p, all.length), property: prop }, opts));
      } catch (e) {
        panel.partial = true;
        panel.notes.push(s.title + ' · מוצגות השורות שכבר התקבלו. ' + failureMessage(e));
        break;
      }
    }
    if (!s.dim && all.length === 0 && (panel.partial || first.metadata?.emptyReason)) all = [s.metrics.map(() => null)];
    apply(panel, s, all);
  };
  const single = async (spec: Spec) => {
    const [r] = await googleRead(() => client.runReport({ ...gaRequest(spec, p), property: prop }, opts));
    await read(spec, r);
  };
  await single(selected[0]);
  const core = selected.slice(1).filter((s) => !s.contactOnly);
  for (let i = 0; i < core.length; i += 5) {
    const batch = core.slice(i, i + 5);
    try {
      const [result] = await googleRead(() =>
        client.batchRunReports({ property: prop, requests: batch.map((s) => gaRequest(s, p)) }, opts)
      );
      for (const [j, s] of batch.entries()) {
        const r = result.reports?.[j];
        if (!r) {
          panel.partial = true;
          panel.notes.push('חסר פילוח: ' + s.title);
          continue;
        }
        await read(s, r);
      }
    } catch (e) {
      panel.partial = true;
      panel.notes.push(failureMessage(e) + ' · ' + batch.map((s) => s.title).join(', '));
      if ([7, 8, 16, 401, 403, 429].includes(Number((e as { code?: number }).code))) break;
    }
  }
  for (const spec of selected.filter((s) => s.contactOnly)) {
    try {
      await single(spec);
    } catch (e) {
      panel.partial = true;
      panel.notes.push(spec.title + ' · הפילוח אינו זמין. ' + failureMessage(e));
    }
  }
  panel.notes.push('סיכומי הנכס חושבו לכל התקופה. כל טבלה היא פילוח נפרד; מבקר יכול להופיע בכמה שורות.');
  panel.notes.push(
    'זמן הפעילות נספר כשהאתר בחזית. אירועי מגע ישנים עלולים לחפוף למדידה החדשה. לחיצה אינה מאשרת קבלת פנייה.'
  );
  return panel;
}
