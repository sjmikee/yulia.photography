import { analytics } from './ga-history.ts';
import { configuration, failureMessage, makeClient, setting } from './ga-client.ts';
import { blank, compare, type Period, type Panel } from './model.ts';
import { trafficDemo } from './traffic-demo.ts';

const entries = new Map<string, { panel: Panel; at: number }>();
const pending = new Map<string, Promise<Panel>>();
let client: ReturnType<typeof makeClient> | undefined;
async function historical(p: Period, zone: string, summary: boolean): Promise<Panel> {
  const config = configuration(),
    key = [config.property, config.credentials.client_email, zone, p.start, p.end, summary].join('|');
  const old = entries.get(key),
    age = old ? Date.now() - old.at : Infinity;
  const seconds = Number(setting('MARKETING_CACHE_SECONDS') || 300);
  const ttl = Math.min(3600, Math.max(15, Number.isFinite(seconds) ? seconds : 300)) * 1000;
  if (old && age < ttl) return structuredClone(old.panel);
  let request = pending.get(key);
  if (!request) {
    if (pending.size >= 32) throw new Error('busy');
    client ??= makeClient(config.credentials);
    request = analytics(p, zone, summary, client, config.property)
      .then((panel) => {
        entries.delete(key);
        entries.set(key, { panel, at: Date.now() });
        if (entries.size > 64) entries.delete(entries.keys().next().value!);
        return panel;
      })
      .finally(() => pending.delete(key));
    pending.set(key, request);
  }
  try {
    return structuredClone(await request);
  } catch (error) {
    const code = Number((error as { code?: number })?.code);
    if (old && age < ttl + 3600000 && [4, 8, 14, 429, 500, 502, 503, 504].includes(code)) {
      const panel = structuredClone(old.panel);
      panel.stale = true;
      panel.notes.push(failureMessage(error));
      return panel;
    }
    throw error;
  }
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
