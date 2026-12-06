import { createHash, timingSafeEqual } from 'node:crypto';
import { Resend } from 'resend';
import { configured, demoMode } from './env.ts';
import { createSnapshot, snapshotRange, type Kind } from './reports.ts';

const digest = (s: string) => createHash('sha256').update(s).digest();
export function authorizedCron(header: string | null, secret: string | undefined) {
  return !!secret && secret.length >= 32 && !!header && timingSafeEqual(digest(header), digest('Bearer ' + secret));
}
export async function runSchedule(now = new Date()) {
  if (configured('MARKETING_SCHEDULE_ENABLED') !== '1' || demoMode()) return [];
  const { sql } = await import('../db');
  const modes = configured('MARKETING_SCHEDULE_KINDS')
    ?.split(',')
    .map((x) => x.trim()) ?? ['weekly', 'monthly'];
  const recipient = configured('MARKETING_REPORT_RECIPIENT'),
    sender = configured('MARKETING_REPORT_FROM');
  const resendKey = configured('RESEND_API_KEY');
  const sendEmail = !!resendKey && !!recipient && !!sender && configured('MARKETING_EMAIL_ENABLED') === '1';
  const results: { kind: Kind; state: string }[] = [];
  for (const kind of ['weekly', 'monthly'] as const) {
    if (!modes.includes(kind)) continue;
    const range = snapshotRange(kind, new URLSearchParams(), now),
      key = kind + ':' + range.start + ':' + range.end;
    const [claimed] = await sql.query(
      `INSERT INTO marketing_report_executions(execution_key,status)
      VALUES($1,'running') ON CONFLICT(execution_key) DO UPDATE SET status='running',updated_at=now(),
      attempts=marketing_report_executions.attempts+1 WHERE marketing_report_executions.attempts<3
        AND (marketing_report_executions.status='failed' OR (marketing_report_executions.status='running'
          AND marketing_report_executions.updated_at<now()-interval '20 minutes')) RETURNING attempts`,
      [key]
    );
    if (!claimed) {
      results.push({ kind, state: 'skipped' });
      continue;
    }
    let id: string;
    try {
      id = await createSnapshot(kind, range, key);
      await sql.query(
        `UPDATE marketing_report_executions SET status='complete',updated_at=now(),snapshot_id=$2::uuid,
        delivery=CASE WHEN $3 THEN 'pending' ELSE 'disabled' END WHERE execution_key=$1`,
        [key, id, sendEmail]
      );
    } catch {
      await sql.query(
        "UPDATE marketing_report_executions SET status='failed',updated_at=now() WHERE execution_key=$1",
        [key]
      );
      results.push({ kind, state: 'failed' });
      continue;
    }
    if (sendEmail) {
      try {
        const site = new URL(configured('MARKETING_REPORT_SITE_ORIGIN') ?? 'https://yulia.photography');
        if (
          site.protocol !== 'https:' ||
          site.pathname !== '/' ||
          site.username ||
          site.password ||
          site.search ||
          site.hash
        )
          throw new Error('Invalid report origin');
        const result = await new Resend(resendKey!).emails.send(
          {
            from: sender!,
            to: recipient!,
            subject: 'דוח שיווק חדש | ' + range.end,
            text:
              'דוח שיווקי מוכן באזור הניהול (נדרשת כניסה): ' +
              new URL('/clients/marketing/reports?snapshot=' + id, site).href,
          },
          { idempotencyKey: 'marketing-' + key }
        );
        if (result.error) throw new Error('Email rejected');
        await sql.query(
          "UPDATE marketing_report_executions SET delivery='sent',updated_at=now() WHERE execution_key=$1",
          [key]
        );
      } catch {
        // Avoid a second send when the outcome is uncertain. Reconcile in Resend before a manual resend.
        await sql.query(
          "UPDATE marketing_report_executions SET delivery='needs_review',updated_at=now() WHERE execution_key=$1",
          [key]
        );
      }
    }
    results.push({ kind, state: 'complete' });
  }
  return results;
}
export async function executions() {
  const { sql } = await import('../db');
  return sql.query(`SELECT execution_key,status,
    CASE WHEN delivery='pending' AND updated_at<now()-interval '20 minutes'
      THEN 'needs_review' ELSE delivery END delivery,
    attempts,updated_at::text FROM marketing_report_executions ORDER BY updated_at DESC LIMIT 8`);
}
