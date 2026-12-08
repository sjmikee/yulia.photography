import test from 'node:test';
import assert from 'node:assert/strict';
import { searchDemo } from '../src/lib/marketing/search-demo.ts';

test('SEO demo gives repeatable period metrics, page and query rows, and weighted CTR', () => {
  const period = { start: '2026-05-01', end: '2026-05-28' };
  const data = searchDemo(period);
  assert.deepEqual(data, searchDemo(period));
  const metrics = Object.fromEntries(data.metrics.map(({ key, value }) => [key, value]));
  assert.equal(metrics.ctr, metrics.clicks / metrics.impressions);
  for (const key of ['page', 'query']) {
    const table = data.tables.find((item) => item.key === key);
    assert.ok(table.rows.length);
    for (const [, clicks, impressions, ctr] of table.rows) assert.equal(ctr, clicks / impressions);
  }
});
