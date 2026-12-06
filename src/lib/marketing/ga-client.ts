import { BetaAnalyticsDataClient } from '@google-analytics/data';
export const setting = (key: string) => process.env[key] || import.meta.env?.[key] || '';
export function configuration(get = setting) {
  const id = get('MARKETING_GA_PROPERTY'),
    raw = get('MARKETING_GOOGLE_CREDENTIALS');
  if (!/^\d+$/.test(id) || !raw) throw Error('configuration');
  try {
    const c = JSON.parse(raw);
    if (
      c.type !== 'service_account' ||
      typeof c.client_email !== 'string' ||
      !c.client_email ||
      typeof c.private_key !== 'string' ||
      !c.private_key
    )
      throw Error();
    return { property: 'properties/' + id, credentials: { client_email: c.client_email, private_key: c.private_key } };
  } catch {
    throw Error('configuration');
  }
}
export const makeClient = (credentials: ReturnType<typeof configuration>['credentials']) =>
  new BetaAnalyticsDataClient({
    credentials,
    fallback: true,
    scopes: ['https://www.googleapis.com/auth/analytics.readonly'],
  });
function code(e: unknown) {
  const err = e as { code?: number; response?: { status?: number } };
  return Number(err?.response?.status ?? err?.code);
}
export function failureMessage(e: unknown) {
  if ((e as Error)?.message === 'configuration') return 'חיבור GA4 אינו מוגדר. יש לבדוק את הגדרות השרת.';
  if ([7, 16, 401, 403].includes(code(e))) return 'אין הרשאת קריאה לנכס GA4. יש לבדוק את הרשאות חשבון השירות.';
  if ([8, 429].includes(code(e))) return 'מכסת הבקשות של GA4 נוצלה. אפשר לנסות שוב בהמשך.';
  return 'לא ניתן לקרוא כרגע את נתוני GA4.';
}
let cooldown = 0;
export async function googleRead<T>(call: () => Promise<T>): Promise<T> {
  if (Date.now() < cooldown) throw Object.assign(Error('quota'), { code: 429 });
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (e) {
      if ([8, 429].includes(code(e))) cooldown = Date.now() + 60000;
      if (attempt || ![4, 14, 500, 502, 503, 504].includes(code(e))) throw e;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}
