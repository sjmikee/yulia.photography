import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { compareRange, day, isoDay, resolveRange } from '../src/lib/marketing/dates.ts';
import { cached } from '../src/lib/marketing/cache.ts';
import { attributionQuery, businessQuery } from '../src/lib/marketing/crm.ts';
import { inspectionTarget } from '../src/lib/marketing/search.ts';
import { csvCell, snapshotRange } from '../src/lib/marketing/reports.ts';
import { authorizedCron } from '../src/lib/marketing/scheduler.ts';
import { sameOrigin } from '../src/lib/marketing/http.ts';
import { demo } from '../src/lib/marketing/demo.ts';

test('rolling date presets, local midnight, custom ranges and comparators', () => {
  const now = new Date('2026-10-25T22:15:00Z');
  assert.equal(isoDay(now, 'Asia/Jerusalem'), '2026-10-26');
  assert.equal(isoDay(now, 'America/Los_Angeles'), '2026-10-25');
  const { range } = resolveRange(new URLSearchParams('preset=7d'), 'Asia/Jerusalem', now);
  assert.deepEqual(range, { start: '2026-10-19', end: '2026-10-25' });
  assert.deepEqual(compareRange(range, 'previous'), { start: '2026-10-12', end: '2026-10-18' });
  assert.deepEqual(compareRange({ start: '2024-02-29', end: '2024-02-29' }, 'year'), {
    start: '2023-02-28',
    end: '2023-02-28',
  });
  assert.equal(day('2026-02-29'), false);
  assert.throws(() =>
    resolveRange(new URLSearchParams('preset=custom&start=2026-02-31&end=2026-03-02'), 'Asia/Jerusalem', now)
  );
  assert.throws(() =>
    resolveRange(new URLSearchParams('preset=custom&start=2026-02-01&end=2027-12-01'), 'Asia/Jerusalem', now)
  );
});
test('inspection accepts only the configured domain or URL prefix, with no query strings', () => {
  assert.equal(
    inspectionTarget('https://www.yulia.photography/pricing', 'sc-domain:yulia.photography'),
    'https://www.yulia.photography/pricing'
  );
  assert.equal(
    inspectionTarget('https://yulia.photography/pricing/couples', 'https://yulia.photography/pricing/'),
    'https://yulia.photography/pricing/couples'
  );
  for (const url of [
    'https://yulia.photography.evil.example/',
    'https://yulia.photography@evil.example/',
    'https://yulia.photography:8443/',
    'https://yulia.photography/path?secret=1',
    'ftp://yulia.photography/image.jpg',
  ])
    assert.throws(() => inspectionTarget(url, 'sc-domain:yulia.photography'));
  assert.throws(() => inspectionTarget('https://yulia.photography/not-pricing', 'https://yulia.photography/pricing/'));
});
test('CSV, scheduler authentication and same-origin mutation checks', () => {
  assert.equal(csvCell(' =HYPERLINK("a")'), '"\' =HYPERLINK(""a"")"');
  assert.equal(csvCell('-1'), '"\'-1"');
  assert.equal(csvCell(-1), '"-1"');
  const secret = 'only-for-a-local-test-01234567890123456789';
  assert.ok(authorizedCron('Bearer ' + secret, secret));
  assert.ok(!authorizedCron('Bearer ' + secret + 'x', secret));
  assert.ok(!authorizedCron('Bearer short', 'short'));
  const host = 'https://example.test';
  assert.ok(sameOrigin(new Request(host, { headers: { origin: host } }), new URL(host)));
  assert.ok(!sameOrigin(new Request(host, { headers: { origin: 'https://other.test' } }), new URL(host)));
  assert.deepEqual(snapshotRange('weekly', new URLSearchParams(), new Date('2026-12-07T07:00:00Z')), {
    start: '2026-11-30',
    end: '2026-12-06',
  });
  assert.deepEqual(snapshotRange('monthly', new URLSearchParams(), new Date('2027-01-01T07:00:00Z')), {
    start: '2026-12-01',
    end: '2026-12-31',
  });
});
test('independent cache keys do not coalesce and demo is deterministic', async () => {
  let runs = 0;
  const range = { start: '2026-12-01', end: '2026-12-02' };
  const report = demo('analytics', range);
  const loader = async () => {
    runs++;
    return report;
  };
  const one = cached('a:property', 60, loader, false);
  const two = cached('a:property', 60, loader, false);
  const three = cached('b:property', 60, loader, false);
  await Promise.all([one, two, three]);
  assert.equal(runs, 2);
  assert.deepEqual(demo('analytics', range), report);
});
test('additive migration, lead cohort and financial aggregates on isolated PostgreSQL', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE clients(id integer PRIMARY KEY);
      CREATE TABLE sessions (id integer PRIMARY KEY,client_id integer REFERENCES clients(id),
      session_type text, package_type int, session_price numeric(12,2),to_pay numeric(12,2));
      INSERT INTO clients VALUES (1),(2);`);
    for (const path of ['20261003-client-workflow', '20261206-marketing-analytics', '20261206-marketing-analytics'])
      await db.exec(await readFile(new URL('../migrations/' + path + '.sql', import.meta.url), 'utf8'));
    await db.exec(`INSERT INTO sessions VALUES
      (1,1,'couples',1,900,500,'{"scheduled":"2026-12-02T10:00","shoot_done":"1"}'),
      (2,2,'family',2,1000,500,'{"status":"cancelled","cancelled_at":"2026-12-02T22:30:00Z"}'),
      (3,1,'couples',1,800,800,'{"scheduled":"2026-12-03T10:00","shoot_done":"1","override_shoot_done":"0"}');
      INSERT INTO session_payments (session_id,stage,amount,paid_on) VALUES
      (1,'deposit',100.15,'2026-12-02'),(1,'balance',300.09,'2026-12-03'),(2,'deposit',100.01,'2026-12-02');
      INSERT INTO marketing_inquiries (received_at,acquisition_source,contact_channel,client_id,session_id) VALUES
      ('2026-12-01T07:00:00Z','google','whatsapp',1,1),('2026-12-01T08:00:00Z','unknown','instagram',null,null),
      ('2026-12-01T10:00:00Z','google','phone',null,null);`);
    const business = (await db.query(businessQuery, ['2026-12-01', '2026-12-07'])).rows[0];
    assert.equal(business.confirmed, 2);
    assert.equal(business.completed, 1);
    assert.equal(business.cancelled, 1);
    assert.equal(business.collected, '500.25');
    assert.equal(business.outstanding, '1300.00');
    assert.equal(business.booked, '1900.00');
    const attribution = (await db.query(attributionQuery, ['2026-12-01', '2026-12-07'])).rows;
    assert.equal(attribution.find((row) => row.source === 'google').leads, 2);
    assert.equal(attribution.find((row) => row.source === 'google').converted, 1);
    assert.equal(attribution.find((row) => row.source === 'google').collected, '400.24');
    assert.equal(attribution.find((row) => row.source === 'unknown').bookings, 1);
    assert.equal(attribution.find((row) => row.source === 'unknown').collected, '100.01');
    await assert.rejects(
      db.exec(
        "INSERT INTO marketing_inquiries (acquisition_source,contact_channel,client_id,session_id) VALUES ('google','phone',1,1)"
      )
    );
  } finally {
    await db.close();
  }
});
