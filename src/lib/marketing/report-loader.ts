import { businessReport } from './report-business.ts';
import { compare, type Panel } from './model.ts';
import { searchPerformance } from './search-performance.ts';
import { websiteTraffic } from './website-traffic.ts';
import { setting } from './ga-client.ts';
import { reportSelection, type StudioReport } from './report.ts';
export async function loadReport(q: ReturnType<typeof reportSelection>, demo: boolean): Promise<StudioReport> {
  const work: Promise<Panel>[] = [];
  if (q.scope !== 'seo')
    work.push(
      Promise.all([businessReport(demo, q.period), businessReport(demo, q.prior)]).then(([a, b]) => compare(a, b))
    );
  if (q.scope === 'all')
    work.push(
      websiteTraffic(demo, q.period, q.prior, setting('MARKETING_GA_TIMEZONE') || 'Asia/Jerusalem').then((p) => ({
        ...p,
        tables: p.tables.filter((t) => t.key === 'channels'),
      }))
    );
  if (q.scope !== 'business')
    work.push(
      searchPerformance(demo, q.period, q.prior).then((p) => ({ ...p, tables: [], insights: p.insights.slice(0, 3) }))
    );
  const panels = await Promise.all(work);
  return {
    version: 1,
    demo,
    scope: q.scope,
    period: q.period,
    prior: q.prior,
    generated: new Date().toISOString(),
    panels,
  };
}
