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
