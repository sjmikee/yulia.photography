import { createHash } from 'node:crypto';
import type { Query } from './report-schedule.ts';
export function mailSettings(env: NodeJS.ProcessEnv) {
  if (env.MARKETING_REPORT_EMAIL_ENABLED !== '1') return null;
  const to = env.MARKETING_REPORT_EMAIL_TO || '',
    key = env.RESEND_API_KEY,
    origin = new URL(env.MARKETING_REPORT_ORIGIN || '');
  if (
    !key ||
    !/^\S+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) ||
    /[\s,;<>]/.test(to) ||
    to.split('@').length !== 2 ||
    origin.protocol !== 'https:' ||
    origin.href !== origin.origin + '/'
  )
    throw Error('mail_configuration');
  return {
    to,
    key,
    origin: origin.origin,
    destinationKey: createHash('sha256')
      .update(JSON.stringify([to, origin.origin]))
      .digest('hex'),
  };
}
type Settings = NonNullable<ReturnType<typeof mailSettings>>;
type Sender = (id: string, settings: Settings) => Promise<{ id?: string; status?: number }>;
export async function resendArchiveLink(id: string, settings: Settings) {
  const { Resend } = await import('resend');
  const result = await new Resend(settings.key).emails.send(
    {
      from: 'Yulia Photography <send@yulia.photography>',
      to: settings.to,
      subject: 'דוח הסטודיו זמין לעיון',
      text:
        'דוח השיווק והפעילות העסקית נשמר בארכיון הסטודיו. לצפייה בדוח יש להיכנס למערכת הלקוחות:\n' +
        settings.origin +
        '/clients/marketing/archive?id=' +
        id,
    },
    { idempotencyKey: 'studio-report-' + settings.destinationKey + '-' + id }
  );
  return { id: result.data?.id, status: result.error?.statusCode ?? undefined };
}
export async function deliverOne(query: Query, settings: Settings, send: Sender = resendArchiveLink) {
  // Persist uncertainty before handoff. A crash on either side of the network call
  // must never make this row eligible for automatic delivery again.
  const [claim] = await query(
    `WITH candidate AS (
 SELECT snapshot_id FROM marketing_report_deliveries WHERE state='pending' AND destination_key=$1
 ORDER BY snapshot_id FOR UPDATE SKIP LOCKED LIMIT 1
 ) UPDATE marketing_report_deliveries d SET state='uncertain',updated_at=now() FROM candidate c
 WHERE d.snapshot_id=c.snapshot_id RETURNING d.snapshot_id::text`,
    [settings.destinationKey]
  );
  if (!claim) return 'idle';
  const id = String(claim.snapshot_id);
  let result;
  try {
    result = await send(id, settings);
  } catch {
    return 'uncertain';
  }
  const state = result.id ? 'accepted' : [400, 401, 403, 422].includes(result.status ?? 0) ? 'rejected' : 'uncertain';
  if (state !== 'uncertain')
    await query(
      "UPDATE marketing_report_deliveries SET state=$2,provider_id=nullif($3,''),updated_at=now() WHERE snapshot_id=$1 AND state='uncertain'",
      [id, state, result.id || '']
    );
  return state;
}
