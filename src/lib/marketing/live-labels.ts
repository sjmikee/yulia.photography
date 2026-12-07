import titles from './public-titles.json' with { type: 'json' };

const publicTitles = new Set(titles);
const events = new Map([
  ['contact_click', 'לחיצה ליצירת קשר'],
  ['whatsapp_chat_start', 'לחיצה ל־WhatsApp (אירוע ישן)'],
  ['click_to_call', 'לחיצה לטלפון (אירוע ישן)'],
  ['page_view', 'צפייה בעמוד'],
  ['scroll', 'גלילה'],
  ['user_engagement', 'פעילות באתר'],
  ['session_start', 'תחילת ביקור'],
  ['first_visit', 'ביקור ראשון'],
  ['form_start', 'התחלת מילוי טופס'],
  ['form_submit', 'שליחת טופס שנמדדה'],
  ['click', 'לחיצה על קישור יוצא'],
]);

export function liveLabel(dimension: string, value: string) {
  if (dimension === 'unifiedScreenName') return publicTitles.has(value) ? value : 'כותרות אחרות או חסרות';
  return events.get(value) || 'אירועים אחרים או ללא שם';
}
