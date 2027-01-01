import { blank, metric, type Period, type Table } from './model.ts';
import { dayMs, shift } from './dates.ts';
const dateSeed = (day: string) => Math.floor(Date.parse(day) / dayMs);
function visits(day: string) {
  const n = dateSeed(day);
  return 14 + ((n * 13) % 19) + Math.round(7 * Math.sin(n * 1.4));
}
export function searchDemo(p: Period, zone = 'America/Los_Angeles') {
  const daily: Table['rows'] = [];
  for (let day = p.start; day <= p.end; day = shift(day, 1)) daily.push([day, visits(day)]);
  const n = daily.reduce((s, r) => s + Number(r[1]), 0),
    count = (v: number) => Math.round(n * v);
  const panel = blank('Google Search Console', zone, p);
  const table = (key: string, title: string, dim: string, measure: string, rows: Table['rows']): Table => ({
    key,
    title,
    columns: [{ label: dim }, { label: measure, unit: 'count' }],
    rows,
  });
  const clicks = count(0.37),
    imp = count(11.2);
  panel.metrics = [
    metric('clicks', 'קליקים', clicks, 'כניסות מחיפוש Google.'),
    metric('impressions', 'חשיפות', imp, 'הופעות בתוצאות החיפוש.'),
    metric('ctr', 'שיעור הקלקה', clicks / imp, 'קליקים חלקי חשיפות.', 'ratio'),
    metric('position', 'מיקום ממוצע', 13.7, 'מיקום ממוצע לפי Google.', 'position'),
  ];
  panel.tables = [
    table(
      'trend',
      'קליקים לפי יום',
      'תאריך',
      'קליקים',
      daily.map(([d, v]) => [d, Math.floor(Number(v) * 0.37)])
    ),
  ];
  for (const [key, title, items] of [
    [
      'page',
      'עמודים בתוצאות החיפוש',
      ['https://yulia.photography/pricing/couples', 'https://yulia.photography/gallery/pregnancy'],
    ],
    ['query', 'מה חיפשו', ['צילומי זוגיות בטבע', 'חבילת צילומי הריון']],
    ['country', 'מדינות', ['isr', 'usa']],
    ['device', 'מכשירים', ['MOBILE', 'DESKTOP']],
  ] satisfies [string, string, string[]][]) {
    panel.tables.push({
      key,
      title,
      columns: [
        { label: title },
        { label: 'קליקים', unit: 'count' },
        { label: 'חשיפות', unit: 'count' },
        { label: 'שיעור הקלקה', unit: 'ratio' },
        { label: 'מיקום', unit: 'position' },
      ],
      rows: items.map((x, i) => {
        const a = count(i ? 0.16 : 0.05),
          b = count(i ? 4.5 : 4);
        return [x, a, b, b ? a / b : null, i ? 8.4 : 15.2];
      }),
    });
  }
  panel.tables.push({
    key: 'sitemaps',
    title: 'מפות אתר',
    columns: [{ label: 'מפה' }, { label: 'קריאה אחרונה' }, { label: 'מצב' }],
    rows: [['/sitemap-index.xml', p.end, 'נקראה']],
  });
  panel.notes.push('חיפושים נדירים עשויים להיות מוסתרים. הנתונים לפי שעון החוף המערבי.');
  return panel;
}
