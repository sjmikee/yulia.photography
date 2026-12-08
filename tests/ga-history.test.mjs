import test from 'node:test';
import assert from 'node:assert/strict';
import { analytics, checkTrafficCompatibility } from '../src/lib/marketing/ga-history.ts';
import { configuration, failureMessage, googleRead } from '../src/lib/marketing/ga-client.ts';
const p = { start: '2026-01-01', end: '2026-01-07' },
  zone = 'Asia/Jerusalem';
const row = (dimensions, metrics) => ({
  dimensionValues: dimensions.map((value) => ({ value })),
  metricValues: metrics.map((value) => ({ value: String(value) })),
});
function fixture() {
  const calls = [];
  const report = (r) => {
    calls.push(r);
    const dim = r.dimensions[0]?.name;
    if (!dim) return { rowCount: 1, rows: [row([], [15, 20, 60, 0.5, 10, 1800, 3])] };
    const d = dim === 'date' ? '20260101' : dim === 'customEvent:contact_method' ? 'whatsapp' : '/pricing/couples';
    return {
      rowCount: dim === 'pagePath' ? 2 : 1,
      rows: [
        row(
          [r.offset ? '/clients/42?token=private' : d],
          r.metrics.map(() => 7)
        ),
      ],
      metadata: { subjectToThresholding: dim === 'pagePath' },
    };
  };
  return {
    calls,
    client: {
      runReport: async (r) => [report(r)],
      batchRunReports: async (r) => [{ reports: r.requests.map(report) }],
    },
  };
}
test('independent unique total, engagement denominator, paths, contacts, pagination and thresholds', async () => {
  const f = fixture(),
    out = await analytics(p, zone, false, f.client, 'properties/123');
  assert.equal(out.metrics[0].value, 15);
  assert.equal(out.metrics[3].value, 90);
  assert.equal(f.calls[0].dimensions.length, 0);
  const req = (dim) => f.calls.find((r) => r.dimensions[0]?.name === dim);
  assert.deepEqual(
    req('landingPage').metrics.map((m) => m.name),
    ['sessions', 'engagementRate']
  );
  assert.deepEqual(
    req('pagePath').metrics.map((m) => m.name),
    ['screenPageViews', 'userEngagementDuration']
  );
  assert.equal(req('customEvent:contact_method').dimensionFilter.filter.stringFilter.value, 'contact_click');
  assert.equal(out.tables.find((t) => t.key === 'pages').rows.length, 1);
  assert.equal(out.partial, true);
  assert.ok(f.calls.some((r) => r.offset === 1));
});
test('optional custom dimension failure preserves historical totals', async () => {
  const f = fixture(),
    run = f.client.runReport;
  f.client.runReport = (r) => (r.dimensions[0]?.name.startsWith('customEvent:') ? Promise.reject({ code: 3 }) : run(r));
  const out = await analytics(p, zone, false, f.client, 'properties/123');
  assert.equal(out.metrics[0].value, 15);
  assert.ok(out.partial);
  assert.ok(out.tables.some((t) => t.key === 'events'));
  assert.ok(!out.tables.some((t) => t.key === 'contacts'));
  assert.ok(out.tables.some((t) => t.key === 'contactPages'));
});
test('contact clicks by page uses only the configured event, normalizes counts and suppresses private rows', async (t) => {
  const f = fixture(),
    run = f.client.runReport;
  const previous = process.env.MARKETING_CONTACT_EVENT;
  process.env.MARKETING_CONTACT_EVENT = 'studio_contact';
  t.after(() => {
    if (previous === undefined) delete process.env.MARKETING_CONTACT_EVENT;
    else process.env.MARKETING_CONTACT_EVENT = previous;
  });
  let requests = 0;
  f.client.runReport = async (r) => {
    if (r.dimensions[0]?.name !== 'pagePath' || !r.dimensionFilter) return run(r);
    requests++;
    assert.deepEqual(r.dateRanges, [{ startDate: p.start, endDate: p.end }]);
    assert.deepEqual(r.metrics, [{ name: 'eventCount' }]);
    assert.deepEqual(r.dimensionFilter.filter, {
      fieldName: 'eventName',
      stringFilter: { value: 'studio_contact', matchType: 'EXACT', caseSensitive: true },
    });
    assert.equal(r.limit, 50);
    const paths = [
      '/pricing/couples',
      '/ru/gallery/solo',
      '/clients/42',
      '/contact?token=private',
      '/unrecognized',
      '(not set)',
    ];
    return [{ rows: paths.map((path, i) => row([path], [12 - i])), rowCount: 60 }];
  };
  const out = await analytics(p, zone, false, f.client, 'properties/123');
  assert.equal(requests, 1);
  assert.deepEqual(out.tables.find((t) => t.key === 'contactPages').rows, [
    ['/pricing/couples', 12],
    ['/ru/gallery/solo', 11],
  ]);
  assert.ok(out.partial);
  assert.ok(out.notes.some((n) => n.includes('50')));
});
test('an empty contact page report stays empty and a failed report preserves its siblings', async () => {
  for (const failed of [false, true]) {
    const f = fixture(),
      run = f.client.runReport;
    f.client.runReport = async (r) => {
      if (r.dimensions[0]?.name !== 'pagePath' || !r.dimensionFilter) return run(r);
      if (failed) throw { code: 3 };
      return [{ rows: [], rowCount: 0 }];
    };
    const out = await analytics(p, zone, false, f.client, 'properties/123');
    const table = out.tables.find((t) => t.key === 'contactPages');
    if (failed) {
      assert.equal(table, undefined);
      assert.ok(out.notes.some((n) => n.includes('לפי עמוד') && n.includes('אינו זמין')));
    } else assert.deepEqual(table.rows, []);
    assert.ok(out.tables.some((t) => t.key === 'contacts'));
    assert.equal(out.metrics[0].value, 15);
  }
});
test('screen loader selects explicit demo, preserves production failure and compares independently fetched totals', async () => {
  const { websiteTraffic } = await import('../src/lib/marketing/website-traffic.ts');
  const prior = { start: '2025-01-01', end: '2025-01-07' };
  let calls = 0;
  const denied = async () => {
    calls++;
    throw { code: 7 };
  };
  const demo = await websiteTraffic(true, p, prior, zone, denied);
  assert.ok(demo.metrics.length);
  assert.equal(calls, 0);
  const failure = await websiteTraffic(false, p, prior, zone, denied);
  assert.equal(failure.failed, true);
  assert.equal(failure.metrics.length, 0);
  assert.match(failure.notes[0], /הרשא/);
  const f = fixture();
  const out = await websiteTraffic(false, p, prior, zone, (dates, z, summary) =>
    analytics(dates, z, summary, f.client, 'properties/123')
  );
  assert.equal(out.metrics[0].previous, 15);
  assert.deepEqual(out.comparison, prior);
});

test('compatibility checks send actual schemas including the contact filter', async () => {
  const checks = await checkTrafficCompatibility(
    {
      checkCompatibility: async (r) => [
        {
          metricCompatibilities: r.metrics.map((m) => ({
            metricMetadata: { apiName: m.name },
            compatibility: 'COMPATIBLE',
          })),
          dimensionCompatibilities: r.dimensions.map((d) => ({
            dimensionMetadata: { apiName: d.name },
            compatibility: r.dimensionFilter && d.name.startsWith('customEvent:') ? 'INCOMPATIBLE' : 'COMPATIBLE',
          })),
        },
      ],
    },
    'properties/123'
  );
  assert.deepEqual(
    checks.filter((c) => !c.compatible).map((c) => c.report),
    ['contacts']
  );
  assert.ok(checks.find((c) => c.report === 'contactPages')?.compatible);
});
test('restricted empty results stay unknown and transient errors retry only once', async () => {
  const f = fixture();
  f.client.runReport = async () => [{ rows: [], rowCount: 0, metadata: { subjectToThresholding: true } }];
  const out = await analytics(p, zone, true, f.client, 'properties/123');
  assert.ok(out.partial);
  assert.ok(out.metrics.every((m) => m.value === null));
  let calls = 0;
  assert.equal(
    await googleRead(async () => {
      if (++calls === 1) throw { code: 14 };
      return 2;
    }),
    2
  );
  assert.equal(calls, 2);
});
test('injected service-account configuration and safe permission and quota messages', async () => {
  assert.throws(() => configuration(() => ''), /configuration/);
  const config = configuration((k) =>
    k === 'MARKETING_GA_PROPERTY'
      ? '123'
      : JSON.stringify({ type: 'service_account', client_email: 'fixture@example.invalid', private_key: 'synthetic' })
  );
  assert.equal(config.property, 'properties/123');
  assert.match(failureMessage({ code: 403 }), /הרשא/);
  assert.match(failureMessage({ code: 429 }), /מכס/);
  let calls = 0;
  await assert.rejects(
    googleRead(async () => {
      calls++;
      throw { code: 429 };
    })
  );
  await assert.rejects(
    googleRead(async () => {
      calls++;
    })
  );
  assert.equal(calls, 1);
});
