import { createHash } from 'node:crypto';
import type { StudioReport } from './report.ts';

export function snapshotPayload(report: StudioReport) {
  if (report.version !== 1 || report.demo || !report.panels.some((p) => !p.failed)) throw Error('unavailable');
  const json = JSON.stringify(report);
  return [createHash('sha256').update(json).digest('hex'), json];
}
export function archiveId(id: string | null) {
  if (!id || !/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) throw Error('id');
  return id;
}
export const insertSnapshot = `INSERT INTO marketing_report_snapshots(fingerprint,report) VALUES($1,$2::jsonb)
 ON CONFLICT(fingerprint) DO NOTHING RETURNING id::text`;
export const existingSnapshot = 'SELECT id::text FROM marketing_report_snapshots WHERE fingerprint=$1';
export const listSnapshots = `SELECT id::text AS id,saved_at::text,report->>'scope' AS scope,report->'period'->>'start' AS start,report->'period'->>'end' AS finish
 FROM marketing_report_snapshots WHERE ($1::bigint IS NULL OR marketing_report_snapshots.id<$1)
 ORDER BY marketing_report_snapshots.id DESC LIMIT 21`;
