import type { BetaAnalyticsDataClient, protos } from '@google-analytics/data';
import { configuration, makeClient, readWithCooldown } from './ga-client.ts';
import { ReportCache } from './report-cache.ts';
import type { LiveReport } from './live-demo.ts';

import { liveLabel } from './live-labels.ts';

type Row = protos.google.analytics.data.v1beta.IRow;
type Client = Pick<BetaAnalyticsDataClient, 'runRealtimeReport'>;
const read = readWithCooldown();
const names = new Map([
  ['mobile', 'נייד'],
  ['desktop', 'מחשב'],
  ['tablet', 'טאבלט'],
]);

function count(row: Row) {
  const raw = row.metricValues?.[0]?.value;
  if (!raw || !/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) throw Error('invalid metric');
  return Number(raw);
}

export async function realtimeReport(client: Client, property: string): Promise<LiveReport> {
  const at = new Date().toISOString();
  async function rows(startMinutesAgo: number, dimension = '', metric = 'activeUsers', limit = 1) {
    const [report] = await read(() =>
      client.runRealtimeReport(
        {
          property,
          metrics: [{ name: metric }],
          dimensions: dimension ? [{ name: dimension }] : [],
          ...(metric !== 'activeUsers' && {
            orderBys: [{ metric: { metricName: metric }, desc: true }, { dimension: { dimensionName: dimension } }],
          }),
          minuteRanges: [{ startMinutesAgo, endMinutesAgo: 0 }],
          dimensionFilter: {
            filter: { fieldName: 'platform', stringFilter: { matchType: 'EXACT', value: 'web', caseSensitive: false } },
          },
          limit,
        },
        { timeout: 4000, retry: null }
      )
    );
    const rows = report.rows || [];
    const totalRows = report.rowCount ?? rows.length;
    const expectedRows = metric === 'activeUsers' ? totalRows : Math.min(totalRows, limit);
    if (report.metricHeaders?.[0]?.name !== metric || expectedRows !== rows.length || rows.length > limit)
      throw Error('incomplete report');
    return rows;
  }
  async function total(start: number) {
    const result = await rows(start);
    return result.length ? count(result[0]) : 0;
  }
  const [five, thirty] = await Promise.all([total(4), total(29)]);
  async function breakdown(dimension: string, metric: string) {
    try {
      const grouped = new Map<string, number>();
      for (const row of await rows(29, dimension, metric, 10)) {
        const label = liveLabel(dimension, row.dimensionValues?.[0]?.value || '');
        grouped.set(label, (grouped.get(label) || 0) + count(row));
      }
      return Array.from(grouped, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
    } catch {
      return null;
    }
  }
  const [devices, pages, actions] = await Promise.all([
    rows(29, 'deviceCategory', 'activeUsers', 20)
      .then((result) =>
        result.map((row) => ({
          name: names.get(row.dimensionValues?.[0]?.value?.toLowerCase() || '') || 'אחר / לא ידוע',
          users: count(row),
        }))
      )
      .catch(() => null),
    breakdown('unifiedScreenName', 'screenPageViews'),
    breakdown('eventName', 'eventCount'),
  ]);
  return { at, five, thirty, devices, pages, actions };
}

let client: BetaAnalyticsDataClient | undefined;
const cache = new ReportCache<LiveReport>(4);
export async function currentRealtime() {
  const { credentials, property } = configuration();
  client ??= makeClient(credentials);
  const result = await cache.read(property, 30000, () => realtimeReport(client!, property), 300000);
  return { ...result.value, stale: result.stale };
}
