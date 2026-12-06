import { createHash } from 'node:crypto';
import type { Envelope, Report } from './model.ts';
const inFlight = new Map<string, Promise<Envelope>>();
export async function cached(
  key: string,
  seconds: number,
  loader: () => Promise<Report>,
  persist: boolean
): Promise<Envelope> {
  const cacheKey = createHash('sha256').update(key).digest('hex');
  const active = inFlight.get(cacheKey);
  if (active) return active;
  const run = async (): Promise<Envelope> => {
    let old: { payload: Report; refreshed_at: string; expires_at: string } | undefined;
    let sql: (typeof import('../db'))['sql'] | undefined;
    if (persist)
      try {
        sql = (await import('../db')).sql;
        const [row] = await sql.query(
          "SELECT payload,refreshed_at,expires_at FROM marketing_analytics_cache WHERE cache_key=$1 AND refreshed_at > now()-interval '24 hours'",
          [cacheKey]
        );
        old = row as typeof old;
        if (old && Date.parse(old.expires_at) > Date.now())
          return { data: old.payload, updated: old.refreshed_at, stale: false, demo: false };
      } catch {
        /* Cache absence must not block reports. */
      }
    try {
      const data = await loader(),
        updated = new Date().toISOString();
      if (sql)
        try {
          await sql.query(
            `WITH expired AS (
          DELETE FROM marketing_analytics_cache WHERE cache_key IN (
            SELECT cache_key FROM marketing_analytics_cache WHERE refreshed_at<now()-interval '24 hours' LIMIT 50))
          INSERT INTO marketing_analytics_cache(cache_key,payload,expires_at)
          SELECT $1,$2::jsonb,now()+make_interval(secs=>$3)
          WHERE EXISTS(SELECT 1 FROM marketing_analytics_cache WHERE cache_key=$1)
            OR (SELECT count(*) FROM marketing_analytics_cache LIMIT 500) < 500
          ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload, refreshed_at=now(), expires_at=excluded.expires_at`,
            [cacheKey, JSON.stringify(data), seconds]
          );
        } catch {
          /* Optional persistence. */
        }
      return { data, updated, stale: false, demo: false };
    } catch (e) {
      if (old) return { data: old.payload, updated: old.refreshed_at, stale: true, demo: false };
      throw e;
    }
  };
  const promise = run();
  inFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(cacheKey);
  }
}
