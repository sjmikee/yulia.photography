import { format } from './model.ts';
import { reportScopes, type StudioReport } from './report.ts';

export function dashboardSummary(report: StudioReport, id: string | null) {
  const keys = ['bookings', 'collected', 'totalUsers', 'clicks'];
  const cards = report.panels
    .filter((p) => !p.failed)
    .flatMap((p) =>
      p.metrics
        .filter((m) => keys.includes(m.key))
        .map((m) => ({
          label: m.label,
          value: format(m.value, m.unit),
          note: m.note,
        }))
    );
  return {
    cards,
    demo: report.demo,
    title: reportScopes[report.scope],
    period: report.period,
    partial: report.panels.some((p) => p.failed || p.stale || p.partial),
    href: id ? '/clients/marketing/archive?id=' + id : '/clients/marketing/reports',
  };
}
