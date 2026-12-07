import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import {
  cronAuthorized,
  dueSelections,
  scheduleReports,
  claimJob,
  finishJob,
} from '../src/lib/marketing/report-schedule.ts';
test('bearer must match exactly and local due hour follows Israeli DST', () => {
  for (const header of [null, 'Bearer', 'x', 'Bearer token ']) assert.equal(cronAuthorized(header, 'token'), false);
  assert.equal(cronAuthorized('Bearer token', 'token'), true);
  assert.equal(cronAuthorized('Bearer ', ''), false);
  for (const [before, after] of [
    ['2026-03-27T04:59Z', '2026-03-27T05:00Z'],
    ['2026-10-25T05:59Z', '2026-10-25T06:00Z'],
  ]) {
    assert.equal(dueSelections(new Date(before)).length, 0);
    assert.equal(dueSelections(new Date(after)).length, 2);
  }
});
test('durable weekly/monthly claims, fenced expiry, retry and archive commit survive replay', async () => {
  const db = new PGlite(),
    q = async (sql, args) => (await db.query(sql, args)).rows;
  try {
    for (const file of ['20261208-marketing-reports', '20261209-marketing-report-jobs'])
      await db.exec(await readFile(new URL('../migrations/' + file + '.sql', import.meta.url), 'utf8'));
    const now = new Date('2026-12-07T07:00Z');
    const generate = async (s, demo) => ({
      version: 1,
      demo,
      scope: s.scope,
      period: s.period,
      prior: s.prior,
      generated: now.toISOString(),
      panels: [{ failed: false }],
    });
    await assert.rejects(
      scheduleReports(now, q, async () => {
        throw Error('offline');
      })
    );
    assert.equal(
      (await q('SELECT last_error FROM marketing_report_jobs WHERE attempts=1', []))[0].last_error,
      'generation_or_archive_failed'
    );
    const token = crypto.randomUUID();
    assert.equal((await q(claimJob, [token])).length, 1);
    assert.equal((await scheduleReports(now, q, generate)).status, 'idle');
    await db.exec(
      "UPDATE marketing_report_jobs SET lease_until=now()-interval '1 minute' WHERE lease_token IS NOT NULL"
    );
    assert.equal((await scheduleReports(now, q, generate)).status, 'archived');
    assert.equal((await q(finishJob, [token, 'a'.repeat(64), '{}'])).length, 0);
    await db.exec('UPDATE marketing_report_jobs SET retry_at=now()');
    const interrupted = async (sql, args) => {
      const rows = await q(sql, args);
      if (sql === finishJob) throw Error('lost reply');
      return rows;
    };
    await assert.rejects(scheduleReports(now, interrupted, generate));
    assert.equal((await scheduleReports(now, q, generate)).status, 'idle');
    assert.equal((await q('SELECT count(*)::int n FROM marketing_report_snapshots', []))[0].n, 2);
  } finally {
    await db.close();
  }
});
