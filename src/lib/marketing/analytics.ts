import { BetaAnalyticsDataClient, protos } from '@google-analytics/data';
import { credentials, gaProperty, scopes } from './google.ts';
import { configured, retry } from './env.ts';
import { type Range } from './dates.ts';
import { column, number, table, type Format, type Report } from './model.ts';
type Request = protos.google.analytics.data.v1beta.IRunReportRequest;
type Row = protos.google.analytics.data.v1beta.IRow;
let client: BetaAnalyticsDataClient | undefined;
const service = () =>
  (client ??= new BetaAnalyticsDataClient({ credentials: credentials(), scopes: [scopes.ga], fallback: true }));
const metrics: { name: string; label: string; format?: Format }[] = [
  { name: 'sessions', label: 'ביקורים' },
  { name: 'activeUsers', label: 'משתמשים פעילים' },
  { name: 'newUsers', label: 'משתמשים חדשים' },
  { name: 'screenPageViews', label: 'צפיות בדפים' },
  { name: 'engagementRate', label: 'שיעור מעורבות', format: 'percent' },
  { name: 'userEngagementDuration', label: 'זמן מעורבות לביקור', format: 'duration' },
  { name: 'keyEvents', label: 'אירועים מרכזיים' },
];
const section = [
  ['sessionDefaultChannelGroup', 'ערוצי תנועה', 'ערוץ', 'sessions'],
  ['sessionSourceMedium', 'מקור ואמצעי', 'מקור / אמצעי', 'sessions'],
  ['sessionCampaignName', 'קמפיינים', 'קמפיין', 'sessions'],
  ['landingPage', 'דפי כניסה', 'דף', 'sessions'],
  ['pagePath', 'ביצועי דפים', 'דף', 'screenPageViews'],
  ['country', 'מדינות', 'מדינה', 'sessions'],
  ['city', 'ערים', 'עיר', 'sessions'],
  ['deviceCategory', 'מכשירים', 'מכשיר', 'sessions'],
  ['browser', 'דפדפנים', 'דפדפן', 'sessions'],
  ['operatingSystem', 'מערכות הפעלה', 'מערכת', 'sessions'],
  ['eventName', 'אירועים', 'אירוע', 'eventCount'],
] as const;

const compile = (range: Range, names: readonly string[], dimensions: readonly string[] = [], limit = 50): Request => ({
  dateRanges: [{ startDate: range.start, endDate: range.end }],
  dimensions: dimensions.map((name) => ({ name })),
  metrics: names.map((name) => ({ name })),
  limit,
  orderBys: dimensions.length
    ? dimensions[0] === 'date'
      ? [{ dimension: { dimensionName: 'date' } }]
      : [{ metric: { metricName: names[0] }, desc: true }]
    : undefined,
});
const dim = (row: Row, index = 0) => row.dimensionValues?.[index]?.value || '';
const metric = (row: Row | undefined, index = 0) => number(row?.metricValues?.[index]?.value);
const limited = (report: {
  metadata?: { subjectToThresholding?: boolean | null; dataLossFromOtherRow?: boolean | null } | null;
  rowCount?: number | null;
  rows?: unknown[] | null;
}) =>
  Boolean(
    report.metadata?.subjectToThresholding ||
    report.metadata?.dataLossFromOtherRow ||
    (report.rowCount ?? 0) > (report.rows?.length ?? 0)
  );

export async function analytics(range: Range, previous?: Range): Promise<Report> {
  const property = gaProperty();
  const batch = (requests: Request[]) =>
    retry(async () => (await service().batchRunReports({ property, requests }, { timeout: 8500 }))[0].reports ?? []);
  const names = metrics.map((m) => m.name);
  const core = await batch([
    compile(range, names),
    compile(range, ['sessions'], ['date'], 366),
    ...(previous ? [compile(previous, names)] : []),
  ]);
  const details = await Promise.allSettled(
    [0, 5, 10].map((offset) =>
      batch(section.slice(offset, offset + 5).map(([key, , , m]) => compile(range, [m], [key])))
    )
  );
  const current = core[0]?.rows?.[0],
    prior = core[2]?.rows?.[0];
  const notes = [
    'מספרי משתמשים מחושבים לכל הטווח בנפרד, לא כסכום יומי.',
    'אירוע מרכזי אינו בהכרח פנייה. לחיצה על וואטסאפ אינה הודעה שנשלחה.',
    'נתוני היום והימים האחרונים עשויים להשתנות. טבלאות מציגות עד 50 שורות.',
  ];
  if (core.some(limited)) notes.push('חלק מהנתונים עשויים להיות מוגבלים לפי סף פרטיות או קיבוץ של Google.');
  const bySection = details.flatMap((result, index) => {
    if (result.status === 'rejected') {
      notes.push('חלק מפילוחי התנועה לא נטענו.');
      return [];
    }
    return result.value.map((entry, i) => {
      const [_, label, heading, key] = section[index * 5 + i];
      return table(
        label,
        (entry.rows ?? []).map((row) => [dim(row), metric(row)]),
        [column(heading), column(key === 'sessions' ? 'ביקורים' : key === 'eventCount' ? 'אירועים' : 'צפיות')],
        limited(entry) ? 'Google החזירה נתונים חלקיים או שהטבלה מוגבלת לשורות המובילות.' : undefined
      );
    });
  });
  const selectedEvents = (configured('MARKETING_CONTACT_EVENTS') || 'contact_click')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(s))
    .slice(0, 12);
  if (selectedEvents.length) {
    const req = compile(range, ['eventCount'], ['pagePath', 'eventName'], 50);
    req.dimensionFilter = {
      filter: { fieldName: 'eventName', inListFilter: { values: selectedEvents, caseSensitive: true } },
    };
    try {
      const [contacts] = await batch([req]);
      bySection.push(
        table(
          'פעולות יצירת קשר לפי דף',
          (contacts?.rows ?? []).map((row) => [dim(row), dim(row, 1), metric(row)]),
          [column('דף'), column('אירוע'), column('פעולות')],
          'אירוע contact_click קיים באתר; פירוט וואטסאפ/טלפון דורש רישום contact_method כממד מותאם.'
        )
      );
    } catch {
      notes.push('לא ניתן להציג את אירועי הקשר לפי דף.');
    }
  }
  if (configured('MARKETING_GA4_CONTACT_METHOD_DIMENSION') === '1' && selectedEvents.length) {
    const req = compile(range, ['eventCount'], ['pagePath', 'customEvent:contact_method'], 50);
    req.dimensionFilter = {
      filter: { fieldName: 'eventName', inListFilter: { values: selectedEvents, caseSensitive: true } },
    };
    try {
      const [methods] = await batch([req]);
      bySection.push(
        table(
          'וואטסאפ, טלפון ודוא״ל לפי דף',
          (methods?.rows ?? []).map((row) => [dim(row), dim(row, 1), metric(row)]),
          [column('דף'), column('אמצעי קשר'), column('לחיצות')],
          'לחיצות אינן פניות שהתקבלו. מוצג רק מידע הזמין לממד המותאם.'
        )
      );
    } catch {
      notes.push('ממד contact_method לא הוחזר. בדקי שהממד רשום בנכס ובעל נתונים.');
    }
  }
  const cards = metrics.map((m, index) => {
    const get = (r: Row | undefined) =>
      index === 5 ? (metric(r, 0) > 0 ? metric(r, index) / metric(r, 0) : 0) : metric(r, index);
    return { label: m.label, format: m.format, value: get(current), previous: previous ? get(prior) : undefined };
  });
  const value = cards[0]?.value ?? 0,
    base = cards[0]?.previous ?? 0;
  const insights =
    base >= 20 && Math.abs(value / base - 1) >= 0.25
      ? ['ביקורים: ' + value + ' לעומת ' + base + ' בתקופת ההשוואה. בדקי את פילוח הערוצים לפני שמסיקים מה השתנה.']
      : [];
  return {
    title: 'תנועה באתר',
    cards,
    notes,
    tables: bySection,
    insights,
    range,
    comparison: previous,
    trend: {
      title: 'ביקורים לפי יום',
      points: (core[1]?.rows ?? []).map((row) => ({
        label: dim(row).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'),
        value: metric(row),
      })),
    },
  };
}

export async function realtime(): Promise<Report> {
  const property = gaProperty();
  const request = async (dimensions: string[], metricName: string, startMinutesAgo: number) =>
    retry(
      async () =>
        (
          await service().runRealtimeReport(
            {
              property,
              dimensions: dimensions.map((name) => ({ name })),
              metrics: [{ name: metricName }],
              minuteRanges: [{ startMinutesAgo, endMinutesAgo: 0 }],
              limit: 30,
              orderBys:
                dimensions[0] === 'minutesAgo'
                  ? [{ dimension: { dimensionName: 'minutesAgo' }, desc: true }]
                  : dimensions.length
                    ? [{ metric: { metricName }, desc: true }]
                    : undefined,
            },
            { timeout: 7500 }
          )
        )[0]
    );
  const [all, recent] = await Promise.all([request([], 'activeUsers', 29), request([], 'activeUsers', 4)]);
  const types = [
    ['eventName', 'אירועים', 'eventCount'],
    ['city', 'ערים', 'activeUsers'],
    ['deviceCategory', 'מכשירים', 'activeUsers'],
    ['unifiedScreenName', 'כותרות דפים', 'screenPageViews'],
  ] as const;
  const [trend, ...reports] = await Promise.allSettled([
    request(['minutesAgo'], 'eventCount', 29),
    ...types.map(([key, _, m]) => request([key], m, 29)),
  ]);
  const notes = ['משתמשים פעילים בתקופה שנמדדה, לא חיבורים פתוחים. כותרת דף אינה נתיב ולא מוצגים פרטי מבקרים.'];
  if (trend.status === 'rejected' || reports.some((r) => r.status === 'rejected'))
    notes.push('חלק מהפילוחים הזמניים לא זמינים.');
  return {
    title: 'בזמן אמת',
    cards: [
      { label: 'פעילים ב-5 דקות', value: metric(recent.rows?.[0]) },
      { label: 'פעילים ב-30 דקות', value: metric(all.rows?.[0]) },
    ],
    notes,
    tables: reports.flatMap((r, i) =>
      r.status === 'fulfilled'
        ? [
            table(
              types[i][1],
              (r.value.rows ?? []).map((row) => [dim(row), metric(row)]),
              [column('פילוח'), column(types[i][2] === 'activeUsers' ? 'משתמשים' : 'ספירה')]
            ),
          ]
        : []
    ),
    trend:
      trend.status === 'fulfilled'
        ? {
            title: 'אירועים לפי דקות לאחור',
            points: (trend.value.rows ?? []).map((row) => ({ label: dim(row) + ' דק׳', value: metric(row) })),
          }
        : undefined,
  };
}
