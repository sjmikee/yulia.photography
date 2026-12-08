import test from 'node:test';
import assert from 'node:assert/strict';
import { searchReport, opportunities, inspectable, inspect } from '../src/lib/marketing/search.ts';
import { searchDemo } from '../src/lib/marketing/search-demo.ts';
import { ReportCache } from '../src/lib/marketing/report-cache.ts';
const p = { start: '2026-05-01', end: '2026-05-28' },
  site = 'sc-domain:example.test';
const row = (clicks, impressions, position, ...keys) => ({
  keys,
  clicks,
  impressions,
  position,
  ctr: clicks / impressions,
});
function fixture() {
  const calls = [];
  const client = {
    searchanalytics: {
      query: async ({ requestBody: r }) => {
        calls.push(r);
        const dim = r.dimensions[0];
        if (dim === 'device') throw { code: 400 };
        const rows = !dim
          ? [row(37, 1000, 7.4)]
          : dim === 'page' && r.startRow === 0
            ? Array.from({ length: 250 }, (_, i) =>
                row(1, 120, 15, 'https://example.test/' + (i ? 'clients/' + i + '?token=private' : 'pricing/couples'))
              )
            : dim === 'page'
              ? []
              : [row(5, 100, 8, dim === 'date' ? '2026-05-03' : 'fixture')];
        return { data: { rows } };
      },
    },
    sitemaps: { list: async () => ({ data: { sitemap: [{ path: 'https://example.test/sitemap.xml', errors: 1 }] } }) },
  };
  return { calls, client };
}
test('property totals independent of top rows, stable columns, partial breakdown, pagination and sitemaps', async () => {
  const { calls, client } = fixture();
  const panel = await searchReport(p, false, client, site);
  assert.deepEqual(calls[0].dimensions, []);
  assert.equal(calls[0].dataState, 'final');
  assert.deepEqual(
    panel.metrics.map((m) => m.value),
    [37, 1000, 0.037, 7.4]
  );
  assert.ok(calls.some((r) => r.startRow === 250));
  assert.ok(panel.partial);
  assert.equal(panel.tables.find((t) => t.key === 'sitemaps').rows[0][2], 'יש שגיאות');
  assert.ok(panel.tables.some((t) => t.key === 'query'));
});
test('opportunity thresholds and comparable sample requirements', async () => {
  const { client } = fixture();
  const cur = await searchReport(p, true, client, site),
    old = structuredClone(cur);
  old.tables[0].rows[0][1] = 30;
  assert.equal(opportunities(cur, old).length, 3);
  old.tables[0].rows[0][1] = 1;
  cur.tables[0].rows[0][1] = 40;
  assert.ok(opportunities(cur, old).some((n) => n.includes('עלייה')));
  cur.tables[0].rows[0][2] = 12;
  assert.equal(opportunities(cur, old).length, 0);
});
test('inspection accepts known public URLs only within configured property and calls read-only inspection', async () => {
  for (const raw of [
    'https://example.test.evil.com/',
    'https://example.test/clients/42',
    'https://example.test/contact?phone=123',
    'https://u@example.test/',
    'https://example.test/contact#x',
  ])
    assert.throws(() => inspectable(raw, site));
  assert.throws(() => inspectable('https://example.test/gallery/solo', 'https://example.test/pricing/'));
  let sent;
  const client = {
    urlInspection: {
      index: {
        inspect: async (r) => {
          sent = r;
          return { data: { inspectionResult: { indexStatusResult: { verdict: 'PASS', coverageState: 'indexed' } } } };
        },
      },
    },
  };
  assert.equal((await inspect('https://www.example.test/ru/pricing/couples', site, client)).verdict, 'PASS');
  assert.equal(sent.requestBody.siteUrl, site);
});
test('explicit fixtures repeat and bounded cache coalesces and retains expired data on temporary failure', async () => {
  assert.deepEqual(searchDemo(p), searchDemo(p));
  let t = 0,
    calls = 0;
  const cache = new ReportCache(2, () => t);
  const read = () => cache.read('one', 10, async () => ++calls);
  await Promise.all([read(), read()]);
  assert.equal(calls, 1);
  t = 20;
  assert.equal(
    (
      await cache.read('one', 10, async () => {
        throw { code: 503 };
      })
    ).stale,
    true
  );
  await assert.rejects(
    cache.read('one', 10, async () => {
      throw { code: 403 };
    })
  );
});
test('recent empty totals remain unknown, while failure of one source retains the other sections', async () => {
  const { client } = fixture();
  const query = client.searchanalytics.query;
  client.searchanalytics.query = async (r) => (r.requestBody.dimensions.length ? query(r) : { data: { rows: [] } });
  const today = new Date().toISOString().slice(0, 10);
  let out = await searchReport({ start: today, end: today }, false, client, site);
  assert.equal(out.metrics[0].value, null);
  assert.ok(out.partial);
  client.searchanalytics.query = async (r) => {
    if (!r.requestBody.dimensions.length) throw { code: 400 };
    return query(r);
  };
  out = await searchReport(p, false, client, site);
  assert.equal(out.metrics[1].value, null);
  assert.ok(out.tables.some((t) => t.key === 'query'));
});
test('later page failure preserves retrieved rows and HTTP permission failures propagate', async () => {
  const { client } = fixture();
  const request = client.searchanalytics.query;
  client.searchanalytics.query = async (r) => {
    if (r.requestBody.startRow) throw { response: { status: 400 } };
    return request(r);
  };
  const panel = await searchReport(p, false, client, site);
  assert.equal(panel.tables.find((table) => table.key === 'page').rows.length, 1);
  assert.ok(panel.partial);
  client.searchanalytics.query = async () => {
    throw { response: { status: 403 } };
  };
  await assert.rejects(searchReport(p, false, client, site), (error) => error.response.status === 403);
});
