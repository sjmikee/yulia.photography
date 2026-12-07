import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, reportSelection, reportCsv } from '../src/lib/marketing/report.ts';
import { businessReport } from '../src/lib/marketing/report-business.ts';

test('calendar reports select completed Israeli weeks and months and validate custom dates', () => {
  const date = new Date('2026-12-05T22:30:00Z'),
    get = (s) => reportSelection(new URLSearchParams(s), date);
  assert.deepEqual(get('').period, { start: '2026-11-29', end: '2026-12-05' });
  assert.deepEqual(get('range=monthly').prior, { start: '2026-10-01', end: '2026-10-31' });
  for (const s of ['range=custom&start=2026-02-30&end=2026-03-01', 'range=bad', 'scope=bad'])
    assert.throws(() => get(s));
});
test('CSV quotes all cells and neutralizes formulas before escaping fields', () => {
  for (const x of ['=1', ' \t+2', '-4', '@x', '\rtext', '\uFEFF＝1']) assert.ok(csvCell(x).startsWith('"\''));
  assert.equal(csvCell('a,"b"\nc'), '"a,""b""\nc"');
});
test('demo remains isolated and exported metrics distinguish booked, collected and present balance', async () => {
  const selection = reportSelection(new URLSearchParams('range=monthly'), new Date('2026-12-06'));
  const panel = await businessReport(true, selection.period, () => assert.fail('DB read in demo'));
  const csv = reportCsv({ ...selection, version: 1, demo: true, generated: '2026-12-06T00:00:00Z', panels: [panel] });
  for (const text of ['נתוני הדגמה', '900.25', '675.80', '800.25', 'ללא פנייה מקושרת']) assert.ok(csv.includes(text));
  const unavailable = await businessReport(false, selection.period, async () => {
    throw Error('offline');
  });
  assert.ok(unavailable.failed);
  assert.equal(unavailable.metrics.length, 0);
});

import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { archiveId, snapshotPayload, insertSnapshot, listSnapshots } from '../src/lib/marketing/report-archive.ts';
import { financeQuery, packagesQuery } from '../src/lib/marketing/report-business.ts';
test('isolated archive enforces replay safety, immutability and live-only snapshots; ledger totals stay exact', async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL('../migrations/20261208-marketing-reports.sql', import.meta.url), 'utf8'));
    const sel = reportSelection(new URLSearchParams('range=monthly'), new Date('2026-12-06'));
    await db.exec(`CREATE TABLE sessions(id int, session_price numeric, to_pay numeric, workflow jsonb, session_type text, package_type int,client_id int);
    CREATE TABLE session_payments(session_id int,stage text,paid_on date,amount numeric);
    INSERT INTO sessions VALUES(1,900.25,0,'{}','test',2,42),(2,500,400,'{"status":"cancelled"}','test',1,42);
    INSERT INTO session_payments VALUES(1,'deposit','2026-11-03',100),(1,'balance','2026-11-06',800.25),(2,'deposit','2026-10-02',100);`);
    const args = [sel.period.start, sel.period.end];
    const f = (await db.query(financeQuery, args)).rows[0];
    assert.deepEqual(f, {
      bookings: 1,
      paying: 1,
      booked: '900.25',
      collected: '900.25',
      balance: '0',
      cancelled: '400',
    });
    await db.exec('UPDATE sessions SET to_pay=NULL WHERE id=2');
    assert.equal((await db.query(financeQuery, args)).rows[0].cancelled, null);
    const pk = (await db.query(packagesQuery, args)).rows;
    assert.equal(pk[0].bookings, 1);
    const panel = await businessReport(false, sel.period, async () => ({ finance: f, packages: pk, sources: null }));
    const report = { version: 1, demo: false, ...sel, generated: '2026-12-06T00:00:00Z', panels: [panel] };
    const values = snapshotPayload(report);
    assert.throws(() => snapshotPayload({ ...report, demo: true }));
    assert.throws(() => snapshotPayload({ ...report, panels: [] }));
    assert.equal((await db.query(insertSnapshot, values)).rows.length, 1);
    assert.equal((await db.query(insertSnapshot, values)).rows.length, 0);
    assert.equal((await db.query(listSnapshots, [null])).rows[0].start, sel.period.start);
    for (const q of [
      'DELETE FROM marketing_report_snapshots',
      'UPDATE marketing_report_snapshots SET report=report',
      'TRUNCATE marketing_report_snapshots',
    ])
      await assert.rejects(db.exec(q), /immutable/);
    await assert.rejects(db.query(insertSnapshot, ['a'.repeat(64), JSON.stringify({ ...report, demo: true })]));
    for (const id of ['0', '1e2', '9223372036854775808']) assert.throws(() => archiveId(id));
  } finally {
    await db.close();
  }
});

import { dashboardSummary } from '../src/lib/marketing/dashboard-summary.ts';
test('dashboard uses the saved period, exact amounts and partial status, omitting failed source metrics', async () => {
  const selection = reportSelection(new URLSearchParams('range=monthly'), new Date('2026-12-06'));
  const panel = await businessReport(true, selection.period);
  const r = {
    version: 1,
    demo: false,
    ...selection,
    generated: '2026-12-06T00:00:00Z',
    panels: [panel, { ...panel, failed: true }],
  };
  const summary = dashboardSummary(r, '42');
  assert.equal(summary.href, '/clients/marketing/archive?id=42');
  assert.deepEqual(summary.period, selection.period);
  assert.ok(summary.partial);
  assert.deepEqual(
    summary.cards.map((c) => c.value),
    ['1', '675.80 ₪']
  );
});
