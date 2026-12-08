import type { APIRoute } from 'astro';
import { liveDemo } from '../../../lib/marketing/live-demo';
import { currentRealtime } from '../../../lib/marketing/ga-live';
import { failureMessage } from '../../../lib/marketing/ga-client';
export const prerender = false;
export const GET: APIRoute = async () => {
  const demo = import.meta.env.DEV && !process.env.VERCEL && import.meta.env.MARKETING_DEMO === '1';
  if (demo) return Response.json(liveDemo());
  try {
    return Response.json(await currentRealtime());
  } catch (error) {
    return Response.json({ error: failureMessage(error) }, { status: 503 });
  }
};
