import type { APIRoute } from 'astro';
import { inquiryStatement } from '../../../lib/marketing/inquiry-input';
export const prerender = false;
export const POST: APIRoute = async ({ request, url }) => {
  if (request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site')
    return new Response(null, { status: 403 });
  if (import.meta.env.DEV && !process.env.VERCEL && import.meta.env.MARKETING_DEMO === '1')
    return new Response('התצוגה להדגמה בלבד.', { status: 403 });
  let statement;
  try {
    statement = inquiryStatement(await request.formData());
  } catch {
    return new Response('יש לבדוק את התאריך, המקור, הערוץ ומספר הסשן.', { status: 400 });
  }
  try {
    const { sql } = await import('../../../lib/db');
    const rows = await sql.query(statement.query, statement.args);
    if (!rows.length) return new Response('הרשומה השתנתה. יש לרענן לפני שמירה נוספת.', { status: 409 });
    return Response.redirect(
      new URL('/clients/marketing/attribution?month=' + String(statement.args[0]).slice(0, 7) + '#inquiries', url),
      303
    );
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === '23505') return new Response('הסשן כבר מקושר לפנייה אחרת.', { status: 409 });
    if (code === '23503') return new Response('מספר הסשן לא נמצא.', { status: 400 });
    return new Response('לא ניתן לשמור כרגע. אפשר לנסות שוב.', { status: 503 });
  }
};
