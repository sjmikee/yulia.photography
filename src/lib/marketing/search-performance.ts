import { blank, compare, type Period, type Panel } from './model.ts';
import { searchReport, opportunities, searchStatus, site } from './search.ts';
import { setting } from './ga-client.ts';
import { searchDemo } from './search-demo.ts';
import { ReportCache } from './report-cache.ts';
const cache = new ReportCache<Panel>(32);
const zone = 'America/Los_Angeles';
export async function searchPerformance(demo: boolean, current: Period, prior: Period, read = searchReport) {
  const load = async (p: Period, summary: boolean) => {
    if (demo) return searchDemo(p);
    try {
      const key = [site(), p.start, p.end, summary].join('|');
      const seconds = Number(setting('MARKETING_CACHE_SECONDS') || 300);
      const ttl = 1000 * Math.min(3600, Math.max(15, Number.isFinite(seconds) ? seconds : 300));
      const result = await cache.read(key, ttl, () => read(p, summary));
      return { ...structuredClone(result.value), stale: result.stale };
    } catch (e) {
      const out = blank('Google Search Console', zone, p);
      out.failed = true;
      const code = searchStatus(e);
      out.notes.push(
        code === 403 || code === 401
          ? 'אין הרשאת קריאה לנכס החיפוש.'
          : code === 429
            ? 'מכסת החיפוש נוצלה. אפשר לנסות מאוחר יותר.'
            : 'נתוני החיפוש אינם זמינים. יש לבדוק את הגדרת הנכס וחיבור חשבון השירות.'
      );
      return out;
    }
  };
  const panel = await load(current, false);
  if (panel.failed) return panel;
  const old = await load(prior, true);
  panel.insights.push(...opportunities(panel, old));
  return compare(panel, old);
}
