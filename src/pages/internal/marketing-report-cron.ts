import type { APIRoute } from 'astro';
import { configured } from '~/lib/marketing/env';
import { json } from '~/lib/marketing/http';
import { authorizedCron, runSchedule } from '~/lib/marketing/scheduler';

export const prerender = false;
export const GET: APIRoute = async ({ request }) => {
  if (!authorizedCron(request.headers.get('authorization'), configured('CRON_SECRET')))
    return json({ error: 'Unauthorized' }, 401);
  if (configured('MARKETING_SCHEDULE_ENABLED') !== '1') return json({ error: 'Scheduling disabled' }, 404);
  try {
    const records = await runSchedule();
    return json({ records }, records.some((r) => r.state === 'failed') ? 503 : 200);
  } catch {
    return json({ error: 'Scheduled report failed' }, 503);
  }
};
