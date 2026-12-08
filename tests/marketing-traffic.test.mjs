import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trafficDemo } from '../src/lib/marketing/traffic-demo.ts';
import { periodFor, previous } from '../src/lib/marketing/dates.ts';
test('traffic fixture repeats exactly and explains engagement, entry pages, viewed pages and actions', () => {
  const p = { start: '2026-03-24', end: '2026-03-30' },
    a = trafficDemo(p, 'Asia/Jerusalem');
  assert.deepEqual(a, trafficDemo(p, 'Asia/Jerusalem'));
  assert.equal(
    a.metrics.find((m) => m.key === 'perSession').value * a.metrics.find((m) => m.key === 'sessions').value,
    a.metrics.find((m) => m.key === 'userEngagementDuration').value
  );
  for (const key of ['landing', 'pages', 'events', 'contacts'])
    assert.ok(a.tables.find((t) => t.key === key).rows.length);
  assert.equal(a.tables[0].rows.length, 7);
});
test('complete Israeli days around DST and leap-year comparisons', () => {
  assert.deepEqual(periodFor(new URLSearchParams('preset=7'), 'Asia/Jerusalem', new Date('2026-03-28T21:10:00Z')), {
    start: '2026-03-22',
    end: '2026-03-28',
  });
  assert.equal(previous({ start: '2024-02-29', end: '2024-03-01' }, 'year').start, '2023-02-28');
});
