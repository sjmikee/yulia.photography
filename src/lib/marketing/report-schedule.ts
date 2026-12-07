import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { reportSelection, type StudioReport } from './report.ts';
import { previous } from './dates.ts';
import { snapshotPayload } from './report-archive.ts';

type Cadence = 'weekly' | 'monthly';
type Job = { cadence: Cadence; period_start: string; period_end: string };
export type Query = (sql: string, args: (string | number)[]) => Promise<Record<string, unknown>[]>;
type Generate = (selection: ReturnType<typeof reportSelection>, demo: false) => Promise<StudioReport>;
export function cronAuthorized(header: string | null, secret: string | undefined) {
  if (!secret || !header) return false;
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(header), hash('Bearer ' + secret));
}
export function dueSelections(now: Date) {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jerusalem' }).format(now)
  );
  if (hour < 8) return [];
  return (['weekly', 'monthly'] as const).map((range) => reportSelection(new URLSearchParams({ range }), now));
}
export const claimJob = `WITH candidate AS (
 SELECT cadence,period_start,period_end FROM marketing_report_jobs WHERE snapshot_id IS NULL
 AND attempts<5 AND retry_at<=now() AND (lease_until IS NULL OR lease_until<=now())
 ORDER BY period_end,period_start FOR UPDATE SKIP LOCKED LIMIT 1
) UPDATE marketing_report_jobs j SET attempts=j.attempts+1,lease_token=$1,lease_until=now()+interval '10 minutes'
 FROM candidate c WHERE (j.cadence,j.period_start,j.period_end)=(c.cadence,c.period_start,c.period_end)
 RETURNING j.cadence,j.period_start::text,j.period_end::text`;
const archiveCte = `WITH owner AS (
 SELECT * FROM marketing_report_jobs WHERE lease_token=$1 AND lease_until>now() AND snapshot_id IS NULL FOR UPDATE
), saved AS (
 INSERT INTO marketing_report_snapshots(fingerprint,report) SELECT $2,$3::jsonb FROM owner RETURNING id
 )`;
const markComplete = `UPDATE marketing_report_jobs j SET snapshot_id=saved.id,lease_until=NULL,lease_token=NULL,last_error=NULL
 FROM saved WHERE j.lease_token=$1 RETURNING j.snapshot_id::text`;
export const finishJob = archiveCte + ' ' + markComplete;
const finishWithDelivery =
  archiveCte +
  ', completed AS (' +
  markComplete +
  `)
 INSERT INTO marketing_report_deliveries(snapshot_id,destination_key) SELECT snapshot_id::bigint,$4 FROM completed RETURNING snapshot_id::text`;
export async function scheduleReports(now: Date, query: Query, generate: Generate, destinationKey?: string) {
  const due = dueSelections(now);
  if (!due.length) return { status: 'outside_window' };
  for (const d of due)
    await query(
      `INSERT INTO marketing_report_jobs(cadence,period_start,period_end) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
      [d.range, d.period.start, d.period.end]
    );
  const token = randomUUID(),
    [row] = await query(claimJob, [token]);
  if (!row) return { status: 'idle' };
  const job = row as Job,
    period = { start: job.period_start, end: job.period_end };
  try {
    const report = await generate(
      {
        range: job.cadence,
        scope: 'all',
        period,
        prior: previous(period, 'previous', job.cadence === 'monthly' ? 'lastMonth' : ''),
      },
      false
    );
    const [, json] = snapshotPayload(report);
    const fingerprint = createHash('sha256')
      .update(['scheduled-v1', job.cadence, period.start, period.end].join('|'))
      .digest('hex');
    const [saved] = destinationKey
      ? await query(finishWithDelivery, [token, fingerprint, json, destinationKey])
      : await query(finishJob, [token, fingerprint, json]);
    return { status: saved ? 'archived' : 'lease_lost', snapshot: saved?.snapshot_id };
  } catch {
    // If a commit succeeded but its reply was lost, the completed row no longer carries this lease.
    await query(
      `UPDATE marketing_report_jobs SET lease_token=NULL,lease_until=NULL,last_error='generation_or_archive_failed',
    retry_at=now()+interval '15 minutes' WHERE lease_token=$1 AND snapshot_id IS NULL`,
      [token]
    );
    throw Error('report_job_failed');
  }
}
