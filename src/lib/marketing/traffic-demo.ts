import { blank, metric, type Period, type Table } from './model.ts';
import { dayMs, shift } from './dates.ts';
const dateSeed = (day: string) => Math.floor(Date.parse(day) / dayMs);
function visits(day: string) {
  const n = dateSeed(day);
  return 14 + ((n * 13) % 19) + Math.round(7 * Math.sin(n * 1.4));
}
export function trafficDemo(p: Period, zone: string) {
  const daily: Table['rows'] = [];
  for (let day = p.start; day <= p.end; day = shift(day, 1)) daily.push([day, visits(day)]);
  const n = daily.reduce((s, r) => s + Number(r[1]), 0),
    count = (v: number) => Math.round(n * v);
  const panel = blank('פעילות באתר', zone, p);
  const table = (key: string, title: string, dim: string, measure: string, rows: Table['rows']): Table => ({
    key,
    title,
    columns: [{ label: dim }, { label: measure, unit: 'count' }],
    rows,
  });
  panel.metrics = [
    metric('totalUsers', 'מבקרים ייחודיים', count(0.78), 'אנשים שונים לאורך כל התקופה.'),
    metric('sessions', 'ביקורים', n, 'כל הביקורים שהתחילו בתקופה.'),
    metric('screenPageViews', 'צפיות בעמודים', count(2.7), 'כולל צפיות חוזרות.'),
    metric('perSession', 'זמן פעילות לביקור', 84, 'ממוצע זמן פעילות בכל ביקור.', 'seconds'),
    metric('engagementRate', 'שיעור מעורבות', 0.683, 'חלקם של ביקורים מעורבים.', 'ratio'),
    metric('newUsers', 'מבקרים חדשים', count(0.52), 'מבקרים בפעם הראשונה.'),
    metric('userEngagementDuration', 'זמן פעילות כולל', n * 84, 'זמן שבו האתר היה בחזית.', 'seconds'),
    metric('keyEvents', 'אירועים מרכזיים', count(0.035), 'לפי ההגדרה בנכס GA4.'),
  ];
  panel.tables = [table('trend', 'ביקורים לפי יום', 'תאריך', 'ביקורים', daily)];
  for (const [key, title, dim, measure, names] of [
    [
      'landing',
      'איפה התחיל הביקור',
      'עמוד כניסה',
      'ביקורים',
      ['/services/couples-photography', '/pricing/pregnancy', '/', '/ru/gallery/solo'],
    ],
    [
      'pages',
      'עמודים שצפו בהם',
      'עמוד',
      'צפיות',
      ['/gallery/couples', '/pricing/pregnancy', '/pricing/family', '/gallery/solo'],
    ],
    ['events', 'מה עשו באתר', 'פעולה', 'פעולות', ['צפייה בעמוד', 'גלילה', 'פעילות באתר', 'לחיצה ליצירת קשר']],
    ['contacts', 'לחיצות ליצירת קשר לפי אמצעי', 'אמצעי', 'פעולות', ['whatsapp', 'phone', 'email']],
    [
      'contactPages',
      'לחיצות ליצירת קשר לפי עמוד',
      'עמוד',
      'לחיצות',
      ['/pricing/couples', '/gallery/couples', '/contact'],
    ],
    ['channels', 'ערוצי הגעה', 'ערוץ', 'ביקורים', ['Organic Search', 'Organic Social', 'Direct', 'Referral']],
  ] satisfies [string, string, string, string, string[]][])
    panel.tables.push(
      table(
        key,
        title,
        dim,
        measure,
        names.map((name, i) => [
          name,
          count([0.46, 0.29, 0.15, 0.1][i] * (key === 'contacts' || key === 'contactPages' ? 0.06 : 1)),
        ])
      )
    );
  panel.notes.push('המדד סופר לחיצות ליצירת קשר. כדי לדעת כמה פניות התקבלו בפועל, יש לבדוק את ההודעות והשיחות.');
  return panel;
}
