import type { Range } from './dates.ts';
export type Page = 'analytics' | 'seo' | 'live' | 'attribution' | 'reports';
export type Format = 'number' | 'percent' | 'duration' | 'money' | 'decimal';
export type Value = number | string | null;
export type Metric = {
  label: string;
  value: number | null;
  format?: Format;
  previous?: number | null;
  detail?: string;
};
export type Table = { title: string; columns: { label: string; format?: Format }[]; rows: Value[][]; note?: string };
export type Point = { label: string; value: number };
export type Report = {
  title: string;
  cards: Metric[];
  trend?: { title: string; points: Point[] };
  tables: Table[];
  notes: string[];
  insights?: string[];
  range?: Range;
  comparison?: Range;
};
export type Envelope = { data: Report; updated: string; stale: boolean; demo: boolean };
export const pages: { id: Page; label: string; icon: string; description: string }[] = [
  {
    id: 'analytics',
    label: 'תנועה באתר',
    icon: 'chart-line',
    description: 'מאיפה מגיעים המבקרים, מה הם רואים ואילו פעולות הם מבצעים.',
  },
  {
    id: 'seo',
    label: 'חיפוש בגוגל',
    icon: 'search',
    description: 'שאילתות חיפוש, דפי כניסה והזדמנויות לשיפור הנראות.',
  },
  { id: 'live', label: 'בזמן אמת', icon: 'activity', description: 'פעילות שנמדדה באתר בדקות האחרונות.' },
  {
    id: 'attribution',
    label: 'מקורות פנייה',
    icon: 'route',
    description: 'מה מקור הפניות ואילו פניות הפכו להזמנות ששולמה עליהן מקדמה.',
  },
  {
    id: 'reports',
    label: 'דוחות',
    icon: 'file-analytics',
    description: 'סיכומים שמורים, השוואת תקופות וייצוא נתונים.',
  },
];
const formatters = {
  number: new Intl.NumberFormat('he-IL', { maximumFractionDigits: 0 }),
  decimal: new Intl.NumberFormat('he-IL', { maximumFractionDigits: 2 }),
  percent: new Intl.NumberFormat('he-IL', { style: 'percent', maximumFractionDigits: 1 }),
  money: new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' }),
};
export function formatValue(value: Value, format: Format = 'number'): string {
  if (value === null) return 'לא זמין';
  if (typeof value === 'string') return value || 'לא צוין';
  if (format === 'duration') return Math.round(value) + ' שנ׳';
  return formatters[format].format(value);
}
export const table = (title: string, rows: Value[][], columns: Table['columns'], note?: string): Table => ({
  title,
  rows,
  columns,
  note,
});
export const column = (label: string, format?: Format) => ({ label, format });
export const number = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
export const sources = {
  google: 'חיפוש בגוגל',
  instagram: 'אינסטגרם',
  facebook: 'פייסבוק',
  referral: 'המלצה',
  returning: 'לקוח חוזר',
  direct: 'ישיר',
  other: 'אחר',
  unknown: 'לא ידוע',
};
export type Source = keyof typeof sources;
export const channels = { whatsapp: 'וואטסאפ', instagram: 'אינסטגרם', phone: 'טלפון', email: 'דוא״ל', other: 'אחר' };
