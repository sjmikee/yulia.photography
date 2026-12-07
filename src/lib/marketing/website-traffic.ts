import { analytics } from './ga-history.ts';
import { configuration, failureMessage, makeClient, setting } from './ga-client.ts';
import { blank, compare, type Period, type Panel } from './model.ts';
import { trafficDemo } from './traffic-demo.ts';

import { ReportCache } from './report-cache.ts';
const cache = new ReportCache<Panel>(64, Date.now, 32);
let client: ReturnType<typeof makeClient> | undefined;
async function historical(p: Period, zone: string, summary: boolean): Promise<Panel> {
  const config = configuration(),
    key = [config.property, config.credentials.client_email, zone, p.start, p.end, summary].join('|');
  const seconds = Number(setting('MARKETING_CACHE_SECONDS') || 300);
  const ttl = Math.min(3600, Math.max(15, Number.isFinite(seconds) ? seconds : 300)) * 1000;
  const result = await cache.read(key, ttl, () => {
    client ??= makeClient(config.credentials);
    return analytics(p, zone, summary, client, config.property);
  });
  return { ...structuredClone(result.value), stale: result.stale };
}
export async function websiteTraffic(demo: boolean, period: Period, prior: Period, zone: string, read = historical) {
  if (demo) return compare(trafficDemo(period, zone), trafficDemo(prior, zone));
  const safe = async (p: Period, summary: boolean) => {
    try {
      return await read(p, zone, summary);
    } catch (e) {
      const out = blank('Google Analytics', zone, p);
      out.failed = true;
      out.notes.push(failureMessage(e));
      return out;
    }
  };
  const current = await safe(period, false);
  if (current.failed) return current;
  return compare(current, await safe(prior, true));
}
