export const sources = {
  google: 'חיפוש בגוגל',
  instagram: 'אינסטגרם',
  facebook: 'פייסבוק',
  referral: 'המלצה',
  returning: 'לקוח חוזר',
  direct: 'ישיר',
  other: 'אחר',
  unknown: 'מקור לא ידוע',
  unmatched: 'ללא פנייה מקושרת',
};
export const channels = {
  whatsapp: 'וואטסאפ',
  instagram: 'אינסטגרם',
  phone: 'טלפון',
  email: 'דוא״ל',
  other: 'אחר',
  unknown: 'ערוץ לא ידוע',
};

export type AttributionRow = {
  source: keyof typeof sources;
  inquiries: number;
  unlinked: number;
  bookings: number;
  booked: string | null;
  converted: number;
  collected: string;
  payments: number;
};
// Aggregate each population at its own grain before combining. One inquiry can
// link to one session, and the workflow migration makes each payment stage unique.
export const attributionQuery = `
WITH facts AS (
  SELECT i.source, 1 AS inquiries, (i.session_id IS NULL)::int AS unlinked,
    EXISTS (SELECT 1 FROM session_payments d WHERE d.session_id=i.session_id AND d.stage='deposit'
      AND d.paid_on BETWEEN i.received_on AND $2::date)::int AS converted,
    0 AS bookings, 0::numeric AS booked, 0::numeric AS collected, 0 AS payments
  FROM marketing_inquiries i WHERE received_on BETWEEN $1::date AND $2::date
  UNION ALL
  SELECT COALESCE(i.source, 'unmatched'), 0, 0, 0, (p.stage = 'deposit')::int,
    CASE WHEN p.stage = 'deposit' THEN s.session_price::numeric ELSE 0 END,
    p.amount, 1
  FROM session_payments p JOIN sessions s ON s.id = p.session_id
  LEFT JOIN marketing_inquiries i ON i.session_id = s.id
  WHERE p.paid_on BETWEEN $1::date AND $2::date
)
SELECT source, sum(inquiries)::int AS inquiries, sum(unlinked)::int AS unlinked,
  sum(converted)::int AS converted, sum(bookings)::int AS bookings,
  CASE WHEN count(booked)=count(*) THEN sum(booked)::text END AS booked,
  sum(collected)::text AS collected, sum(payments)::int AS payments
FROM facts GROUP BY source ORDER BY source`;

export interface Inquiry {
  id: number;
  revision: number;
  received_on: string;
  source: Exclude<keyof typeof sources, 'unmatched'>;
  channel: keyof typeof channels;
  session_id: number | null;
}
export const inquiryFields = 'id, revision, received_on::text, source, channel, session_id';
export const createInquiry = `INSERT INTO marketing_inquiries(received_on,source,channel,session_id,submission_key)
  VALUES ($1::date,$2,$3,$4,$5::uuid)
  ON CONFLICT(submission_key) DO UPDATE SET submission_key=EXCLUDED.submission_key
  WHERE (marketing_inquiries.received_on,marketing_inquiries.source,marketing_inquiries.channel,marketing_inquiries.session_id)
    IS NOT DISTINCT FROM (EXCLUDED.received_on,EXCLUDED.source,EXCLUDED.channel,EXCLUDED.session_id)
  RETURNING id`;
export const updateInquiry = `UPDATE marketing_inquiries SET received_on=$1::date, source=$2, channel=$3,
  session_id=$4, revision=revision+1 WHERE id=$5 AND revision=$6 RETURNING id`;
