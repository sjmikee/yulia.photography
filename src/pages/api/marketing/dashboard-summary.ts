import type { APIRoute } from 'astro';
import { dashboardSummary } from '../../../lib/marketing/dashboard-summary';
import { reportSelection, type StudioReport } from '../../../lib/marketing/report';
export const prerender = false;
export const GET: APIRoute = async () => {
  try {
    if (import.meta.env.DEV && !process.env.VERCEL && import.meta.env.MARKETING_DEMO === '1') {
      const { loadReport } = await import('../../../lib/marketing/report-loader');
      return Response.json(dashboardSummary(await loadReport(reportSelection(new URLSearchParams()), true), null));
    }
    const { sql } = await import('../../../lib/db');
    const [latest] = await sql.query(
      'SELECT id::text AS id,report FROM marketing_report_snapshots ORDER BY marketing_report_snapshots.id DESC LIMIT 1',
      []
    );
    return Response.json(latest ? dashboardSummary(latest.report as StudioReport, String(latest.id)) : null);
  } catch {
    return Response.json({ error: 'הדוח השמור אינו זמין כעת.' }, { status: 503 });
  }
};
