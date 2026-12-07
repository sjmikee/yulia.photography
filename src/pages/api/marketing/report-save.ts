import type { APIRoute } from 'astro';
import { postedReport } from '../../../lib/marketing/preview-token';
import { snapshotPayload, insertSnapshot, existingSnapshot } from '../../../lib/marketing/report-archive';
export const prerender = false;
export const POST: APIRoute = async ({ request, url }) => {
  if (import.meta.env.DEV && !process.env.VERCEL && import.meta.env.MARKETING_DEMO === '1')
    return new Response('ההדגמה לקריאה בלבד.', { status: 403 });
  const report = await postedReport(request);
  if (!report || report.demo) return new Response('יש לרענן את התצוגה ולנסות שוב.', { status: 403 });
  if (!report.panels.some((p) => !p.failed)) return new Response('אין נתונים זמינים לשמירה.', { status: 422 });
  try {
    const args = snapshotPayload(report),
      { sql } = await import('../../../lib/db');
    const [saved] = await sql.query(insertSnapshot, args);
    const record = saved ?? (await sql.query(existingSnapshot, [args[0]]))[0];
    return Response.redirect(new URL('/clients/marketing/archive?id=' + record.id, url), 303);
  } catch {
    return new Response('לא ניתן לאשר שמירה. אפשר לנסות שוב מאותה תצוגה.', { status: 503 });
  }
};
