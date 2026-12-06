import test from 'node:test';
import assert from 'node:assert/strict';
import { liveDemo } from '../src/lib/marketing/live-demo.ts';

test('live fixture is stable within a minute and shows overlapping user windows', () => {
  const data = liveDemo(new Date('2026-10-01T09:00:01Z'));
  assert.deepEqual(data, liveDemo(new Date('2026-10-01T09:00:58Z')));
  assert.ok(data.five > 0 && data.five <= data.thirty);
});

import { realtimeReport } from '../src/lib/marketing/ga-live.ts';

function fixture(reply) {
  const calls = [];
  return {
    calls,
    client: {
      runRealtimeReport: async (request, options) => {
        calls.push({ request, options });
        return [{ metricHeaders: [{ name: 'activeUsers' }], ...reply(request) }];
      },
    },
  };
}
const row = (value, device) => ({ metricValues: [{ value }], dimensionValues: device ? [{ value: device }] : [] });
test('realtime requests independently count active web users in inclusive windows and group devices separately', async () => {
  const { client, calls } = fixture((r) => ({
    rows: r.dimensions.length
      ? [row('9', 'mobile'), row('6', 'desktop')]
      : [row(r.minuteRanges[0].startMinutesAgo === 4 ? '2' : '11')],
  }));
  const report = await realtimeReport(client, 'properties/42');
  assert.equal(report.five, 2);
  assert.equal(report.thirty, 11);
  assert.deepEqual(report.devices, [
    { name: 'נייד', users: 9 },
    { name: 'מחשב', users: 6 },
  ]);
  assert.deepEqual(
    calls.map(({ request: r }) => [r.dimensions, r.minuteRanges]),
    [
      [[], [{ startMinutesAgo: 4, endMinutesAgo: 0 }]],
      [[], [{ startMinutesAgo: 29, endMinutesAgo: 0 }]],
      [[{ name: 'deviceCategory' }], [{ startMinutesAgo: 29, endMinutesAgo: 0 }]],
    ]
  );
  for (const { request, options } of calls) {
    assert.equal(request.property, 'properties/42');
    assert.deepEqual(request.metrics, [{ name: 'activeUsers' }]);
    assert.equal(request.dimensionFilter.filter.fieldName, 'platform');
    assert.equal(request.dimensionFilter.filter.stringFilter.value, 'web');
    assert.equal(options.retry, null);
  }
});
test('empty totals are zero; incomplete device report leaves totals intact', async () => {
  const { client } = fixture((r) => ({ rows: [], rowCount: r.dimensions.length ? 2 : 0 }));
  const data = await realtimeReport(client, 'properties/42');
  assert.deepEqual([data.five, data.thirty, data.devices], [0, 0, null]);
});
test('permission failures, malformed metrics and incomplete totals cannot masquerade as zero', async () => {
  for (const reply of [
    () => {
      throw { code: 7 };
    },
    () => ({ rows: [row('')] }),
    () => ({ rowCount: 1, rows: [] }),
  ]) {
    await assert.rejects(realtimeReport(fixture(reply).client, 'properties/42'));
  }
});
