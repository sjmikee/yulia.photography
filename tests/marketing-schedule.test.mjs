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

import { mailSettings, deliverOne } from '../src/lib/marketing/report-delivery.ts';
test('opt-in delivery claims once, freezes destination and retains uncertainty across provider/DB errors', async () => {
  const db = new PGlite(),
    q = async (sql, args) => (await db.query(sql, args)).rows;
  const env = {
    MARKETING_REPORT_EMAIL_ENABLED: '1',
    MARKETING_REPORT_EMAIL_TO: 'studio@example.invalid',
    MARKETING_REPORT_ORIGIN: 'https://example.invalid',
    RESEND_API_KEY: 'fixture',
  };
  const settings = mailSettings(env);
  assert.equal(mailSettings({}), null);
  assert.throws(() => mailSettings({ ...env, MARKETING_REPORT_EMAIL_TO: 'a@example.test,b@example.test' }));
  try {
    for (const f of [
      '20261208-marketing-reports',
      '20261209-marketing-report-jobs',
      '20261210-marketing-report-deliveries',
    ])
      await db.exec(await readFile(new URL('../migrations/' + f + '.sql', import.meta.url), 'utf8'));
    const now = new Date('2026-12-07T08:00Z');
    const generate = async (s) => ({
      version: 1,
      demo: false,
      scope: s.scope,
      period: s.period,
      prior: s.prior,
      generated: now.toISOString(),
      panels: [{ failed: false }],
    });
    for (let i = 0; i < 2; i++) await scheduleReports(now, q, generate, settings.destinationKey);
    let calls = 0;
    assert.equal(
      await deliverOne(q, mailSettings({ ...env, MARKETING_REPORT_EMAIL_TO: 'other@example.invalid' }), () =>
        assert.fail()
      ),
      'idle'
    );
    const accepted = async () => {
      calls++;
      return { id: 'fixture-provider-id' };
    };
    assert.equal(await deliverOne(q, settings, accepted), 'accepted');
    assert.equal(
      await deliverOne(q, settings, async () => {
        calls++;
        throw Error('lost response');
      }),
      'uncertain'
    );
    assert.equal(await deliverOne(q, settings, accepted), 'idle');
    assert.equal(calls, 2);
    const rows = await q('SELECT state,provider_id FROM marketing_report_deliveries ORDER BY snapshot_id', []);
    assert.deepEqual(rows, [
      { state: 'accepted', provider_id: 'fixture-provider-id' },
      { state: 'uncertain', provider_id: null },
    ]);
    const next = new Date('2026-12-14T08:00Z');
    await scheduleReports(next, q, generate, settings.destinationKey);
    await assert.rejects(
      deliverOne(
        async (sql, args) => {
          if (sql.startsWith('UPDATE')) throw Error('lost db');
          return q(sql, args);
        },
        settings,
        accepted
      )
    );
    assert.equal(await deliverOne(q, settings, accepted), 'idle');
    await scheduleReports(new Date('2026-12-21T08:00Z'), q, generate, settings.destinationKey);
    assert.equal(await deliverOne(q, settings, async () => ({ status: 403 })), 'rejected');
  } finally {
    await db.close();
  }
});

test('Resend SDK builds a stable single-recipient archive link using an intercepted transport', async (t) => {
  const { Resend } = await import('resend');
  const { resendArchiveLink } = await import('../src/lib/marketing/report-delivery.ts');
  const calls = [];
  t.mock.method(Resend.prototype, 'post', async (...args) => {
    calls.push(args);
    return { data: { id: 'mock-id' }, error: null };
  });
  const settings = mailSettings({
    MARKETING_REPORT_EMAIL_ENABLED: '1',
    MARKETING_REPORT_EMAIL_TO: 'owner@example.invalid',
    MARKETING_REPORT_ORIGIN: 'https://studio.invalid',
    RESEND_API_KEY: 'mock',
  });
  assert.equal((await resendArchiveLink('42', settings)).id, 'mock-id');
  assert.equal(calls.length, 1);
  const [path, message, options] = calls[0];
  assert.equal(path, '/emails');
  assert.equal(message.to, settings.to);
  assert.ok(message.text.endsWith('https://studio.invalid/clients/marketing/archive?id=42'));
  assert.equal(options.idempotencyKey, 'studio-report-' + settings.destinationKey + '-42');
});
