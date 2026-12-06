import type { Range } from './dates.ts';
import { column, number, sources, channels, table, type Report, type Source } from './model.ts';
import { MarketingError } from './env.ts';
const sourceNames = sources as Record<string, string>;
const modelColumns = [
  'מקור',
  'פניות',
  'פניות שהפכו להזמנה',
  'שיעור המרה',
  'הזמנות בתקופה',
  'תשלומים בתקופה',
  'שווי הזמנה ממוצע',
];
export const attributionQuery = `
WITH deposits AS (
  SELECT session_id, min(paid_on) AS paid_day FROM session_payments WHERE stage='deposit' AND amount>0 GROUP BY session_id
), inquiries AS (
  SELECT i.acquisition_source source, count(*)::int leads, count(d.session_id)::int converted
  FROM marketing_inquiries i LEFT JOIN deposits d ON d.session_id=i.session_id
    AND d.paid_day >= (i.received_at AT TIME ZONE 'Asia/Jerusalem')::date
  WHERE (i.received_at AT TIME ZONE 'Asia/Jerusalem')::date BETWEEN $1::date AND $2::date GROUP BY 1
), bookings AS (
  SELECT coalesce(i.acquisition_source,'unknown') source, count(*)::int bookings,
    round(avg(s.session_price)::numeric,2)::text avg_booked
  FROM deposits d JOIN sessions s ON s.id=d.session_id
  LEFT JOIN marketing_inquiries i ON i.session_id=s.id AND d.paid_day >= (i.received_at AT TIME ZONE 'Asia/Jerusalem')::date
  WHERE d.paid_day BETWEEN $1::date AND $2::date GROUP BY 1
), payments AS (
  SELECT coalesce(i.acquisition_source,'unknown') source, sum(p.amount)::text collected
  FROM session_payments p
  LEFT JOIN marketing_inquiries i ON i.session_id=p.session_id AND p.paid_on >= (i.received_at AT TIME ZONE 'Asia/Jerusalem')::date
  WHERE p.paid_on BETWEEN $1::date AND $2::date GROUP BY 1
)
SELECT source, coalesce(leads,0) leads, coalesce(converted,0) converted, coalesce(bookings,0) bookings,
  coalesce(collected,'0') collected, avg_booked
FROM (SELECT source FROM inquiries UNION SELECT source FROM bookings UNION SELECT source FROM payments) keys
LEFT JOIN inquiries USING(source) LEFT JOIN bookings USING(source) LEFT JOIN payments USING(source)
ORDER BY leads DESC, bookings DESC, source
`;
export const businessQuery = `
WITH deposits AS (
  SELECT session_id, min(paid_on) AS paid_day FROM session_payments WHERE stage='deposit' AND amount>0 GROUP BY 1
), bookings AS (
  SELECT s.*, d.paid_day FROM sessions s JOIN deposits d ON s.id=d.session_id
  WHERE d.paid_day BETWEEN $1::date AND $2::date
), received AS (
  SELECT p.*, s.session_type, s.package_type FROM session_payments p JOIN sessions s ON s.id=p.session_id
  WHERE paid_on BETWEEN $1::date AND $2::date
), packages AS (
  SELECT session_type, package_type, count(*)::int bookings, 0::numeric collected FROM bookings GROUP BY 1,2
  UNION ALL
  SELECT session_type, package_type, 0, sum(amount) FROM received GROUP BY 1,2
), package_summary AS (
  SELECT session_type, package_type, sum(bookings)::int bookings, sum(collected)::text collected FROM packages GROUP BY 1,2
)
SELECT
  (SELECT count(*)::int FROM bookings) confirmed,
  (SELECT count(DISTINCT b.client_id)::int FROM bookings b WHERE EXISTS
    (SELECT 1 FROM sessions old JOIN deposits d ON d.session_id=old.id WHERE old.client_id=b.client_id AND d.paid_day<$1::date)) AS returning_clients,
  (SELECT coalesce(sum(session_price),0)::text FROM bookings) booked,
  (SELECT coalesce(sum(amount),0)::text FROM received) collected,
  (SELECT coalesce(sum(to_pay),0)::text FROM sessions WHERE workflow->>'status' IS DISTINCT FROM 'cancelled') outstanding,
  (SELECT count(*)::int FROM sessions s WHERE workflow->>'status'='cancelled'
    AND left((CASE WHEN pg_input_is_valid(workflow->>'cancelled_at', 'timestamp with time zone')
      THEN to_char((workflow->>'cancelled_at')::timestamptz AT TIME ZONE 'Asia/Jerusalem','YYYY-MM-DD') ELSE '' END),10)
      BETWEEN $1::text AND $2::text) cancelled,
  (SELECT count(*)::int FROM sessions WHERE workflow->>'status' IS DISTINCT FROM 'cancelled'
    AND (CASE workflow->>'override_shoot_done' WHEN '1' THEN true WHEN '0' THEN false ELSE coalesce(workflow->>'shoot_done','')<>'' END)
    AND left(workflow->>'scheduled',10) BETWEEN $1::text AND $2::text
    AND pg_input_is_valid(left(workflow->>'scheduled',10), 'date')) completed,
  coalesce((SELECT json_agg(package_summary ORDER BY bookings DESC) FROM package_summary),'[]') packages
`;
export async function business(range: Range): Promise<Report> {
  const { sql } = await import('../db');
  const [r] = await sql.query(businessQuery, [range.start, range.end]);
  return {
    title: 'נתוני העסק',
    range,
    cards: [
      { label: 'הזמנות עם מקדמה', value: number(r.confirmed) },
      { label: 'תשלומים שהתקבלו', value: number(r.collected), format: 'money' },
      { label: 'שווי הזמנות עם מקדמה', value: number(r.booked), format: 'money' },
      { label: 'יתרות פתוחות כעת', value: number(r.outstanding), format: 'money' },
      { label: 'צילומים שהסתיימו', value: number(r.completed) },
      { label: 'ביטולים שנרשמו', value: number(r.cancelled) },
      { label: 'לקוחות חוזרים שהזמינו', value: number(r.returning_clients) },
    ],
    tables: [
      table(
        'חבילות',
        (r.packages as { session_type: string; package_type: string; bookings: number; collected: string }[]).map(
          (p) => [p.session_type, String(p.package_type), number(p.bookings), number(p.collected)]
        ),
        [column('סוג צילום'), column('חבילה'), column('הזמנות עם מקדמה'), column('תשלומים', 'money')]
      ),
    ],
    notes: [
      'מקדמות ותשלומים לפי תאריך התשלום. צילומים לפי התאריך המתוכנן וסימון הסיום, ללא סשנים מבוטלים.',
      'יתרות פתוחות הן תמונת מצב נוכחית. שווי הזמנות, תשלומים ויתרות אינם סכומים שניתן לחבר.',
      'אין מקור מאומת למועדי יצירת לקוחות, חשבוניות או החזרים. תשלומים מבוטלים אינם מוחזרים אוטומטית.',
    ],
  };
}
export async function attribution(range: Range, previous?: Range): Promise<Report> {
  const { sql } = await import('../db');
  const rows = await sql.query(attributionQuery, [range.start, range.end]);
  const leads = rows.reduce((n, r) => n + number(r.leads), 0),
    booked = rows.reduce((n, r) => n + number(r.converted), 0);
  const unknown = number(rows.find((r) => r.source === 'unknown')?.leads);
  let trend: Report['trend'];
  const notes = [
    'שיעור ההמרה: מתוך פניות שהתקבלו בתקופה, כמה קושרו לסשן עם מקדמה שנרשמה ביום הפנייה או אחריו. פניות חדשות עדיין יכולות להבשיל.',
    'הזמנות ותשלומים בתקופה נספרים לפי תאריך התשלום. הזמנות ללא קישור למקור נשארות ״לא ידוע״.',
    'מקור מוצהר אינו נתיב דיגיטלי. אין ייחוס ראשון/אחרון מהאתר עד לאישור איסוף מתאים.',
  ];
  let priorLeads: number | undefined, priorBooked: number | undefined;
  try {
    const trendRows = await sql.query(
      `SELECT to_char(received_at AT TIME ZONE 'Asia/Jerusalem','YYYY-MM') month,
      count(*) FILTER (WHERE acquisition_source <> 'unknown')::float / count(*) rate
      FROM marketing_inquiries WHERE (received_at AT TIME ZONE 'Asia/Jerusalem')::date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 1`,
      [range.start, range.end]
    );
    trend = {
      title: 'שיעור הפניות עם מקור ידוע (%)',
      points: trendRows.map((r) => ({ label: String(r.month), value: Math.round(number(r.rate) * 100) })),
    };
    if (previous) {
      const prior = await sql.query(attributionQuery, [previous.start, previous.end]);
      priorLeads = prior.reduce((n, r) => n + number(r.leads), 0);
      priorBooked = prior.reduce((n, r) => n + number(r.converted), 0);
    }
  } catch {
    notes.push('לא ניתן לטעון את נתוני ההשוואה.');
  }
  return {
    title: 'מקורות פנייה',
    range,
    comparison: previous,
    notes,
    trend,
    cards: [
      { label: 'פניות שנרשמו', value: leads, previous: priorLeads },
      { label: 'פניות שהפכו להזמנה', value: booked, previous: priorBooked },
      {
        label: 'שיעור המרה',
        format: 'percent',
        value: leads ? booked / leads : null,
        previous: priorLeads ? number(priorBooked) / priorLeads : null,
      },
      { label: 'מקור לא ידוע', format: 'percent', value: leads ? unknown / leads : null },
    ],
    insights:
      leads >= 5 && unknown / leads >= 0.3
        ? ['ל-' + unknown + ' מתוך ' + leads + ' פניות לא הוזן מקור. כדאי לרשום איך הלקוחות שמעו עלייך.']
        : [],
    tables: [
      table(
        'תוצאות לפי מקור',
        rows.map((r) => [
          sourceNames[r.source] ?? sourceNames.unknown,
          number(r.leads),
          number(r.converted),
          number(r.leads) ? number(r.converted) / number(r.leads) : null,
          number(r.bookings),
          number(r.collected),
          r.avg_booked === null ? null : number(r.avg_booked),
        ]),
        modelColumns.map((c, i) => column(c, i === 3 ? 'percent' : i >= 5 ? 'money' : undefined))
      ),
    ],
  };
}
export async function inquiries() {
  const { sql } = await import('../db');
  return sql.query(`SELECT id::text, to_char(received_at AT TIME ZONE 'Asia/Jerusalem','YYYY-MM-DD') day,
    acquisition_source,contact_channel,client_id,session_id
    FROM marketing_inquiries ORDER BY received_at DESC, id DESC LIMIT 20`);
}
export async function updateInquiry(form: FormData) {
  const source = String(form.get('source') || 'unknown') as Source,
    channel = String(form.get('channel') || '');
  if (!Object.hasOwn(sources, source) || !Object.hasOwn(channels, channel))
    throw new MarketingError('validation', 'בחרי מקור וערוץ תקינים.');
  const id = (key: string) => {
    const s = String(form.get(key) || '').trim();
    if (s && !/^[1-9]\d{0,9}$/.test(s)) throw new MarketingError('validation', 'יש להזין מספר רשומה תקין.');
    return s ? Number(s) : null;
  };
  const inquiry = id('id'),
    client = id('client'),
    session = id('session');
  const { sql } = await import('../db');
  const accepted = await sql.query(
    inquiry
      ? `UPDATE marketing_inquiries SET acquisition_source=$1,contact_channel=$2,
    client_id=coalesce((SELECT client_id FROM sessions WHERE id=$4),$3),session_id=$4,updated_at=now()
    WHERE id=$5 AND ($4::int IS NULL OR EXISTS (SELECT 1 FROM sessions WHERE id=$4 AND ($3::int IS NULL OR client_id=$3)))
    AND ($3::int IS NULL OR EXISTS (SELECT 1 FROM clients WHERE id=$3))
    AND ($4::int IS NULL OR NOT EXISTS (SELECT 1 FROM marketing_inquiries WHERE session_id=$4 AND id<>$5)) RETURNING id`
      : `INSERT INTO marketing_inquiries (acquisition_source,contact_channel,client_id,session_id)
      SELECT $1,$2,coalesce((SELECT client_id FROM sessions WHERE id=$4),$3),$4
      WHERE ($4::int IS NULL OR EXISTS (SELECT 1 FROM sessions WHERE id=$4 AND ($3::int IS NULL OR client_id=$3)))
      AND ($3::int IS NULL OR EXISTS (SELECT 1 FROM clients WHERE id=$3))
      ON CONFLICT(session_id) DO NOTHING RETURNING id`,
    inquiry ? [source, channel, client, session, inquiry] : [source, channel, client, session]
  );
  if (!accepted.length) throw new MarketingError('validation', 'הקישור לא נמצא, לא מתאים ללקוח או כבר משויך לפנייה.');
}
