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
        return [{ metricHeaders: request.metrics, ...reply(request) }];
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
      ...['deviceCategory', 'unifiedScreenName', 'eventName'].map((name) => [
        [{ name }],
        [{ startMinutesAgo: 29, endMinutesAgo: 0 }],
      ]),
    ]
  );
  for (const { request, options } of calls) {
    assert.equal(request.property, 'properties/42');
    const dim = request.dimensions[0]?.name;
    const metric = { unifiedScreenName: 'screenPageViews', eventName: 'eventCount' }[dim] || 'activeUsers';
    assert.deepEqual(request.metrics, [{ name: metric }]);
    if (metric !== 'activeUsers') {
      assert.equal(request.limit, 10);
      assert.equal(request.orderBys[0].metric.metricName, metric);
    }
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

test('top pages accept capped results, suppress unknown titles and isolate a failed action table', async () => {
  const title = 'גלריית צילומי זוגיות בטבע ובים | יוליה קורנסקי';
  const { client } = fixture((r) => {
    if (r.dimensions[0]?.name === 'eventName') throw { code: 7 };
    if (r.dimensions[0]?.name === 'unifiedScreenName')
      return {
        rowCount: 13,
        rows: [row('14', title), ...Array.from({ length: 9 }, (_, i) => row('1', 'Private record ' + i))],
      };
    return { rows: [] };
  });
  const data = await realtimeReport(client, 'properties/42');
  assert.deepEqual(data.pages, [
    { name: title, count: 14 },
    { name: 'כותרות אחרות או חסרות', count: 9 },
  ]);
  assert.equal(data.actions, null);
  assert.equal(data.thirty, 0);
  assert.ok(!JSON.stringify(data).includes('Private'));
});
test('empty page table and separate generic/legacy contact event counts', async () => {
  const data = await realtimeReport(
    fixture((r) => ({
      rows:
        r.dimensions[0]?.name === 'eventName'
          ? [
              row('3', 'contact_click'),
              row('2', 'whatsapp_chat_start'),
              row('1', 'click_to_call'),
              row('1', 'private_identifier'),
            ]
          : [],
    })).client,
    'properties/42'
  );
  assert.deepEqual(data.pages, []);
  assert.deepEqual(
    data.actions.map((r) => r.count),
    [3, 2, 1, 1]
  );
  assert.equal(data.actions[3].name, 'אירועים אחרים או ללא שם');
});
