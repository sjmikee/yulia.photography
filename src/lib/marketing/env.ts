export class MarketingError extends Error {
  readonly code: 'configuration' | 'permission' | 'quota' | 'temporary' | 'validation';
  constructor(code: MarketingError['code'], message: string) {
    super(message);
    this.code = code;
  }
}
export function configured(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}
export function lookupTimezone(name: string, fallback: string) {
  const zone = configured(name) ?? fallback;
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format();
    return zone;
  } catch {
    throw new MarketingError('configuration', 'אזור הזמן שהוגדר אינו תקין.');
  }
}
export function demoMode() {
  return process.env.NODE_ENV === 'development' && configured('MARKETING_DEMO_MODE') === '1';
}
export function responseError(error: unknown) {
  if (error instanceof RangeError) return { status: 400, message: 'טווח התאריכים אינו תקין (עד 366 ימים).' };
  if (error instanceof MarketingError)
    return {
      status: { configuration: 503, permission: 502, quota: 429, temporary: 503, validation: 400 }[error.code],
      message: error.message,
    };
  return { status: 503, message: 'לא ניתן לטעון את הנתונים כרגע. נסי שוב בעוד רגע.' };
}
export function upstream(error: unknown): MarketingError {
  const e = error as { code?: number; response?: { status?: number } } | null;
  const code = e?.response?.status ?? e?.code;
  if ([7, 16, 401, 403].includes(code ?? 0))
    return new MarketingError('permission', 'לחשבון השירות אין גישת צפייה לנכס או שה-API אינו מופעל.');
  if ([8, 429].includes(code ?? 0)) return new MarketingError('quota', 'מכסת הבקשות זמנית מלאה. נסי שוב מאוחר יותר.');
  return new MarketingError('temporary', 'המקור אינו זמין כרגע. נסי שוב בעוד רגע.');
}
export async function retry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof MarketingError) throw e;
    const cause = e as { code?: number; response?: { status?: number } } | null;
    if (![8, 14, 429, 500, 502, 503, 504].includes(cause?.response?.status ?? cause?.code ?? 0)) throw upstream(e);
    await new Promise((resolve) => setTimeout(resolve, 250 + Math.random() * 150));
    try {
      return await fn();
    } catch (last) {
      throw upstream(last);
    }
  }
}
