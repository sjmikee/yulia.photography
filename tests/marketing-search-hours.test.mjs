import test from 'node:test';
import assert from 'node:assert/strict';
import { readSearchHours } from '../src/lib/marketing/search-hours.ts';
import { searchHoursQuery } from '../src/lib/marketing/search.ts';
const property = 'sc-domain:example.test';
test('hourly web requests group by property independently of pages and request no daily totals', async () => {
  const calls = [];
  const client = {
    searchanalytics: {
      query: async (args, options) => {
        calls.push([args, options]);
        return { data: { rows: [] } };
      },
    },
  };
  for (const dim of ['', 'page', 'query', 'device', 'country'])
    await searchHoursQuery({ start: '2026-11-01', end: '2026-11-02' }, dim, property, client);
  for (const [i, [args, options]] of calls.entries()) {
    assert.equal(args.requestBody.type, 'web');
    assert.equal(args.requestBody.dataState, 'hourly_all');
    assert.deepEqual(
      args.requestBody.dimensions,
      [['hour'], ['hour', 'page'], ['hour', 'query'], ['hour', 'device'], ['hour', 'country']][i]
    );
    assert.equal(args.requestBody.aggregationType, i === 1 ? 'byPage' : 'byProperty');
    assert.ok(args.requestBody.rowLimit <= 2500);
    assert.equal(options.retry, false);
  }
});
test('fall-back repeated wall hours remain distinct, trim bounds, weight property and detail rows and suppress private paths', async () => {
  const now = Date.parse('2026-11-01T10:45:00Z');
  const read = async (p, dim) => {
    assert.deepEqual(p, { start: '2026-10-31', end: '2026-11-01' });
    if (dim === 'device') throw Error();
    const keys = (h) => (dim ? [h, dim === 'page' ? 'https://example.test/pricing/couples' : 'example'] : [h]);
    const rows = [
      ['2026-10-31T03:00:00-07:00', 99, 100, 100],
      ['2026-11-01T01:00:00-07:00', 1, 10, 8],
      ['2026-11-01T01:00:00-08:00', 0, 30, 4],
      ['2026-11-01T03:00:00-08:00', 99, 100, 100],
    ].map(([h, clicks, impressions, position]) => ({ keys: keys(h), clicks, impressions, position }));
    if (dim === 'page') rows.push({ ...rows[1], keys: [rows[1].keys[0], 'https://example.test/clients/123'] });
    return { rows, metadata: { first_incomplete_hour: '2026-11-01T01:00:00-08:00' } };
  };
  const r = await readSearchHours(now, property, read);
  assert.deepEqual(r.totals, [1, 40, 0.025, 5]);
  assert.equal(r.hours.length, 24);
  assert.deepEqual(
    r.hours.slice(-3).map((h) => h.status),
    ['דווח', 'ראשוני', 'אין דיווח']
  );
  assert.equal(r.hours.at(-2).values[0], 0);
  assert.deepEqual(r.hours.at(-1).values, [null, null, null, null]);
  assert.deepEqual(r.tables[0].rows, [['https://example.test/pricing/couples', 1, 40, 0.025, 5]]);
  assert.equal(r.notes.length, 1);
});
test('spring transition at Pacific midnight covers 24 distinct absolute hourly buckets', async () => {
  const r = await readSearchHours(Date.parse('2026-03-09T07:30Z'), property, async (p) => {
    assert.deepEqual(p, { start: '2026-03-08', end: '2026-03-09' });
    return { rows: [] };
  });
  assert.equal(r.hours[0].time, '2026-03-08T08:00:00.000Z');
  assert.deepEqual(r.totals, [null, null, null, null]);
});

test('published zero, unpublished values, incomplete metadata and capped detail stay distinguishable', async () => {
  const now = Date.parse('2026-08-01T12:30Z');
  const row = { keys: ['2026-08-01T11:00:00Z'], clicks: 0, impressions: 0 };
  const report = await readSearchHours(now, property, async (_p, dim) => {
    if (!dim) return { rows: [row], metadata: { firstIncompleteHour: row.keys[0] } };
    return {
      rows:
        dim === 'query'
          ? Array.from({ length: 2500 }, (_, i) => ({
              ...row,
              keys: [row.keys[0], i ? 'צילום' : 'private@example.test'],
            }))
          : [],
    };
  });
  assert.deepEqual(report.totals, [0, 0, null, null]);
  assert.equal(report.hours.at(-2).status, 'ראשוני');
  assert.deepEqual(report.hours.at(-1).values, [null, null, null, null]);
  const query = report.tables.find((t) => t.key === 'query');
  assert.ok(query.note);
  assert.equal(query.rows.length, 1);
  assert.equal(query.rows[0][0], 'צילום');
  await assert.rejects(
    readSearchHours(now, property, async (_p, dim) => {
      if (dim === 'page') throw Object.assign(Error(), { code: 403 });
      return { rows: [row] };
    }),
    { code: 403 }
  );
});
