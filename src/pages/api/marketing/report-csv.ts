import type { APIRoute } from 'astro';
import { postedReport } from '../../../lib/marketing/preview-token';
import { reportCsv } from '../../../lib/marketing/report';
export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  const report = await postedReport(request);
  if (!report) return new Response('יש לרענן את התצוגה ולנסות שוב.', { status: 403 });
  return new Response(reportCsv(report), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="studio-${report.period.start}-${report.period.end}.csv"`,
    },
  });
};
