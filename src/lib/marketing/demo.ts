import { rangeDays, shift, type Range } from './dates.ts';
import { column, table, type Page, type Report } from './model.ts';
export function demo(page: Page | 'business' | 'summary', range: Range, comparison?: Range): Report {
  const base = rangeDays(range);
  const data = {
    analytics: ['תנועה באתר', 'ביקורים', 'משתמשים פעילים', 'ערוצי תנועה', ['חיפוש אורגני', 'ישיר', 'אינסטגרם']],
    seo: ['חיפוש בגוגל', 'לחיצות', 'הופעות', 'שאילתות', ['צילומי זוגיות', 'צלמת משפחה בחולון', 'מחיר צילומי הריון']],
    live: [
      'בזמן אמת',
      'פעילים ב-5 דקות',
      'פעילים ב-30 דקות',
      'אירועים',
      ['page_view', 'session_start', 'contact_click'],
    ],
    attribution: ['מקורות פנייה', 'פניות שנרשמו', 'פניות שהפכו להזמנה', 'מקורות', ['חיפוש בגוגל', 'המלצה', 'לא ידוע']],
    business: ['נתוני העסק', 'הזמנות עם מקדמה', 'תשלומים שהתקבלו', 'חבילות', ['זוגיות', 'משפחה', 'הריון']],
    reports: ['דוחות', 'ביקורים', 'לחיצות חיפוש', 'פריטי דוח', ['תנועה באתר', 'חיפוש בגוגל', 'נתוני העסק']],
    summary: ['שיווק וניתוח', 'ביקורים', 'לחיצות חיפוש', 'תנועה', ['אורגני', 'המלצה', 'ישיר']],
  } as const;
  const [title, first, second, section, labels] = data[page];
  return {
    title,
    range,
    comparison,
    cards: [
      { label: first, value: page === 'live' ? 3 : base * 7 + 9, previous: comparison ? base * 6 : undefined },
      { label: second, value: page === 'live' ? 11 : base * 4 + 8, previous: comparison ? base * 4 : undefined },
    ],
    trend: {
      title: 'מדד לדוגמה',
      points: Array.from({ length: Math.min(base, 30) }, (_, i) => ({
        label: shift(range.start, i),
        value: ((i * 11) % 19) + i / 3 + 3,
      })),
    },
    tables: [
      table(
        section,
        labels.map((label: string, i: number) => [label, base * (4 - i) + 10]),
        [column('שם'), column('ספירה')]
      ),
    ],
    notes: ['נתוני הדגמה בלבד. הם אינם נתוני האתר ולא נשמרים בדוחות.'],
    insights: ['אפשר לבחור טווח תאריכים ולהשוות בין תקופות.'],
  };
}
