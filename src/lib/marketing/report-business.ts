import { attributionQuery, sources, type AttributionRow } from './attribution.ts';
import { blank, metric, type Period, type Panel } from './model.ts';
import { PRICES } from '../pricing.ts';
export const financeQuery = `SELECT
 (SELECT count(*)::int FROM session_payments WHERE stage='deposit' AND paid_on BETWEEN $1 AND $2) bookings,
 (SELECT CASE WHEN count(s.session_price)=count(*) THEN coalesce(sum(s.session_price::numeric),0)::text END
  FROM session_payments p JOIN sessions s ON s.id=p.session_id WHERE p.stage='deposit' AND p.paid_on BETWEEN $1 AND $2) booked,
 (SELECT count(DISTINCT s.client_id)::int FROM session_payments p JOIN sessions s ON s.id=p.session_id WHERE p.paid_on BETWEEN $1 AND $2) paying,
 (SELECT coalesce(sum(amount),0)::text FROM session_payments WHERE paid_on BETWEEN $1 AND $2) collected,
 (SELECT CASE WHEN count(to_pay)=count(*) THEN coalesce(sum(to_pay::numeric),0)::text END FROM sessions WHERE workflow->>'status' IS DISTINCT FROM 'cancelled') balance,
 (SELECT CASE WHEN count(to_pay)=count(*) THEN coalesce(sum(to_pay::numeric),0)::text END FROM sessions WHERE workflow->>'status'='cancelled') cancelled`;
export const packagesQuery = `SELECT s.session_type,s.package_type,count(*)::int bookings
 FROM sessions s JOIN session_payments p ON p.session_id=s.id
 WHERE p.stage='deposit' AND p.paid_on BETWEEN $1 AND $2 GROUP BY 1,2 ORDER BY 3 DESC,1,2`;
interface Finance {
  bookings: number;
  booked: string | null;
  collected: string;
  paying: number;
  balance: string | null;
  cancelled: string | null;
}
interface Package {
  session_type: string;
  package_type: number;
  bookings: number;
}
interface Facts {
  finance: Finance;
  packages: Package[];
  sources: AttributionRow[] | null;
}
async function readFacts(p: Period): Promise<Facts> {
  const { sql } = await import('../db.ts'),
    args = [p.start, p.end];
  const fetch = (includeSources: boolean) =>
    sql.transaction(
      [
        sql.query(financeQuery, args),
        sql.query(packagesQuery, args),
        ...(includeSources ? [sql.query(attributionQuery, args)] : []),
      ],
      { readOnly: true, isolationLevel: 'RepeatableRead' }
    );
  let result;
  try {
    result = await fetch(true);
  } catch (error) {
    if ((error as { code?: string }).code !== '42P01') throw error;
    result = await fetch(false);
  }
  const [summary, packages, sources] = result;
  return {
    finance: summary[0] as Finance,
    packages: packages as Package[],
    sources: (sources as AttributionRow[] | undefined) ?? null,
  };
}
function fixture(p: Period): Facts {
  // Synthetic events occur on the first calendar day of each month.
  let months = 0;
  for (let d = Date.parse(p.start); d <= Date.parse(p.end); d += 86400000) if (new Date(d).getUTCDate() === 1) months++;
  const amount = (cents: number) => ((months * cents) / 100).toFixed(2);
  return {
    finance: {
      bookings: months,
      paying: months ? 2 : 0,
      booked: amount(90025),
      collected: amount(67580),
      balance: '800.25',
      cancelled: '0.00',
    },
    packages: months ? [{ session_type: 'הריון', package_type: 2, bookings: months }] : [],
    sources: months
      ? [
          {
            source: 'referral',
            inquiries: months,
            unlinked: 0,
            converted: months,
            bookings: months,
            booked: amount(90025),
            collected: amount(10000),
            payments: months,
          },
          {
            source: 'unknown',
            inquiries: months,
            unlinked: months,
            converted: 0,
            bookings: 0,
            booked: '0',
            collected: '0',
            payments: 0,
          },
          {
            source: 'unmatched',
            inquiries: 0,
            unlinked: 0,
            converted: 0,
            bookings: 0,
            booked: '0',
            collected: amount(57580),
            payments: months,
          },
        ]
      : [],
  };
}
export async function businessReport(demo: boolean, p: Period, read = readFacts): Promise<Panel> {
  const panel = blank('פעילות עסקית', 'Asia/Jerusalem', p);
  panel.fetched = new Date().toISOString();
  try {
    const f = demo ? fixture(p) : await read(p),
      v = f.finance;
    panel.metrics = [
      metric('bookings', 'הזמנות שאושרו', v.bookings, 'סשנים עם מקדמה בתקופה, כולל ביטולים מאוחרים.'),
      metric('booked', 'שווי ההזמנות', v.booked, 'מחיר הסשן הרשום לכל הזמנה שאושרה בתקופה.', 'money'),
      metric('paying', 'לקוחות ששילמו', v.paying, 'לקוחות שונים עם תשלום רשום בתקופה. כל לקוח נספר פעם אחת.'),
      metric('collected', 'כסף שהתקבל', v.collected, 'תשלומים שנרשמו לפי תאריך הקבלה.', 'money'),
      metric('balance', 'יתרה פתוחה כיום', v.balance, 'יתרה בעת הפקת הדוח בסשנים שלא בוטלו.', 'money'),
      metric('cancelBalance', 'יתרה בסשנים שבוטלו כיום', v.cancelled, 'מוצגת בנפרד מהיתרה הפעילה.', 'money'),
    ];
    if ([v.booked, v.balance, v.cancelled].includes(null)) {
      panel.partial = true;
      panel.notes.push('חסר סכום באחד הסשנים. הסכום הכולל המתאים אינו זמין.');
    }
    panel.tables.push({
      key: 'packages',
      title: 'חבילות שהוזמנו בתקופה',
      columns: [{ label: 'סוג צילום' }, { label: 'חבילה' }, { label: 'הזמנות', unit: 'count' }],
      rows: f.packages.map((r) => [
        Object.hasOwn(PRICES, r.session_type) ? r.session_type : 'סוג אחר',
        r.package_type,
        r.bookings,
      ]),
    });
    if (f.sources) {
      const total = f.sources.reduce((n, r) => n + r.inquiries, 0);
      panel.metrics.unshift(metric('inquiries', 'פניות שתועדו', total, 'פניות ידניות לפי תאריך הפנייה.'));
      panel.tables.push({
        key: 'sources',
        title: 'מקורות הפנייה',
        columns: [
          { label: 'מקור' },
          { label: 'פניות', unit: 'count' },
          { label: 'הזמנות', unit: 'count' },
          { label: 'כסף שהתקבל', unit: 'money' },
        ],
        rows: f.sources.map((r) => [sources[r.source], r.inquiries, r.bookings, r.collected]),
      });
      const missing = f.sources
        .filter((r) => r.source === 'unknown' || r.source === 'unmatched')
        .reduce((n, r) => n + r.payments, 0);
      if (missing)
        panel.insights.push(
          `ל־${missing} תשלומים בתקופה חסר מקור ידוע. כדאי לבדוק קישורי פניות לסשנים במסך מקורות הפנייה.`
        );
    } else {
      panel.partial = true;
      panel.notes.push('נתוני הפניות והייחוס אינם זמינים.');
    }
    panel.notes.push('רשומות התשלום אינן כוללות היסטוריה מלאה של החזרים, זיכויים או חשבוניות.');
  } catch {
    panel.failed = true;
    panel.notes.push('נתוני ה־CRM אינם זמינים.');
  }
  return panel;
}
