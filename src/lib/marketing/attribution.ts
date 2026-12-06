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
  booked: string;
  collected: string;
  payments: number;
};
// Aggregate each population at its own grain before combining. One inquiry can
// link to one session, and the workflow migration makes each payment stage unique.
export const attributionQuery = `
WITH facts AS (
  SELECT source, 1 AS inquiries, (session_id IS NULL)::int AS unlinked,
    0 AS bookings, 0::numeric AS booked, 0::numeric AS collected, 0 AS payments
  FROM marketing_inquiries WHERE received_on BETWEEN $1::date AND $2::date
  UNION ALL
  SELECT COALESCE(i.source, 'unmatched'), 0, 0, (p.stage = 'deposit')::int,
    CASE WHEN p.stage = 'deposit' THEN s.session_price::numeric ELSE 0 END,
    p.amount, 1
  FROM session_payments p JOIN sessions s ON s.id = p.session_id
  LEFT JOIN marketing_inquiries i ON i.session_id = s.id
  WHERE p.paid_on BETWEEN $1::date AND $2::date
)
SELECT source, sum(inquiries)::int AS inquiries, sum(unlinked)::int AS unlinked,
  sum(bookings)::int AS bookings, sum(booked)::text AS booked,
  sum(collected)::text AS collected, sum(payments)::int AS payments
FROM facts GROUP BY source ORDER BY source`;
