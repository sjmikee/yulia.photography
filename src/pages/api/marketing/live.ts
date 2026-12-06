import type { APIRoute } from 'astro';
import { liveDemo } from '../../../lib/marketing/live-demo';
export const prerender = false;
export const GET: APIRoute = async () => {
  const demo = import.meta.env.DEV && !process.env.VERCEL && import.meta.env.MARKETING_DEMO === '1';
  if (demo) return Response.json(liveDemo());
  return Response.json({ error: 'חיבור זמן אמת אינו זמין.' }, { status: 503 });
};
