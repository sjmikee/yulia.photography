import type { APIRoute } from 'astro';
import { cronAuthorized, scheduleReports } from '../../lib/marketing/report-schedule';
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
    return reply(await scheduleReports(new Date(), (query, args) => sql.query(query, args), loadReport));
  } catch {
    return reply({ status: 'failed' }, 503);
  }
};
