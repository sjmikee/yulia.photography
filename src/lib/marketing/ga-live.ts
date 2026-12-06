import type { BetaAnalyticsDataClient, protos } from '@google-analytics/data';
import { configuration, makeClient, readWithCooldown } from './ga-client.ts';
import { ReportCache } from './report-cache.ts';
import type { LiveReport } from './live-demo.ts';

type Row = protos.google.analytics.data.v1beta.IRow;
type Client = Pick<BetaAnalyticsDataClient, 'runRealtimeReport'>;
const read = readWithCooldown();
const names = new Map([
  ['mobile', 'נייד'],
  ['desktop', 'מחשב'],
  ['tablet', 'טאבלט'],
]);

function users(row: Row) {
  const raw = row.metricValues?.[0]?.value;
  if (!raw || !/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) throw Error('invalid activeUsers');
  return Number(raw);
}

export async function realtimeReport(client: Client, property: string): Promise<LiveReport> {
  const at = new Date().toISOString();
  async function rows(startMinutesAgo: number, devices = false) {
    const [report] = await read(() =>
      client.runRealtimeReport(
        {
          property,
          metrics: [{ name: 'activeUsers' }],
          dimensions: devices ? [{ name: 'deviceCategory' }] : [],
          minuteRanges: [{ startMinutesAgo, endMinutesAgo: 0 }],
          dimensionFilter: {
            filter: { fieldName: 'platform', stringFilter: { matchType: 'EXACT', value: 'web', caseSensitive: false } },
          },
          limit: devices ? 20 : 1,
        },
        { timeout: 4000, retry: null }
      )
    );
    const rows = report.rows || [];
    if (report.metricHeaders?.[0]?.name !== 'activeUsers' || (report.rowCount ?? rows.length) !== rows.length)
      throw Error('incomplete report');
    return rows;
  }
  async function total(start: number) {
    const result = await rows(start);
    return result.length ? users(result[0]) : 0;
  }
  const [five, thirty] = await Promise.all([total(4), total(29)]);
  let devices: LiveReport['devices'] = null;
  try {
    devices = (await rows(29, true)).map((row) => ({
      name: names.get(row.dimensionValues?.[0]?.value?.toLowerCase() || '') || 'אחר / לא ידוע',
      users: users(row),
    }));
  } catch {
    // Independent totals remain valid when the optional breakdown is unavailable.
  }
  return { at, five, thirty, devices };
}

let client: BetaAnalyticsDataClient | undefined;
const cache = new ReportCache<LiveReport>(4);
export async function currentRealtime() {
  const { credentials, property } = configuration();
  client ??= makeClient(credentials);
  const result = await cache.read(property, 30000, () => realtimeReport(client!, property), 300000);
  return { ...result.value, stale: result.stale };
}
