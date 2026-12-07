import type { APIRoute } from 'astro';
import { cronAuthorized, scheduleReports, type Query } from '../../lib/marketing/report-schedule';
import { mailSettings, deliverOne } from '../../lib/marketing/report-delivery';
export const prerender = false;
export const GET: APIRoute = async ({ request }) => {
  const reply = (body: unknown, status = 200) =>
    Response.json(body, {
      status,
      headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  if (request.method !== 'GET') return reply({ status: 'method' }, 405);
  if (process.env.MARKETING_SCHEDULE_ENABLED !== '1' || import.meta.env.MARKETING_DEMO === '1')
    return reply({ status: 'disabled' }, 404);
  if (!cronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET))
    return reply({ status: 'unauthorized' }, 401);
  try {
    const { sql } = await import('../../lib/db'),
      { loadReport } = await import('../../lib/marketing/report-loader');
    const query: Query = (text, args) => sql.query(text, args);
    const mail = mailSettings(process.env);
    const archive = await scheduleReports(new Date(), query, loadReport, mail?.destinationKey);
    const delivery = mail && archive.status !== 'outside_window' ? await deliverOne(query, mail) : 'inactive';
    return reply({ ...archive, delivery }, delivery === 'uncertain' || delivery === 'rejected' ? 502 : 200);
  } catch {
    return reply({ status: 'failed' }, 503);
  }
};
