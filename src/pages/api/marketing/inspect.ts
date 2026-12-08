import type { APIRoute } from 'astro';
import { inspectable, inspect } from '../../../lib/marketing/search';
import { setting } from '../../../lib/marketing/ga-client';
export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  if (
    request.headers.get('origin') !== new URL(request.url).origin ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    return new Response(null, { status: 403 });
  const demo = import.meta.env.DEV && !process.env.VERCEL && import.meta.env.MARKETING_DEMO === '1',
    site = demo ? 'sc-domain:yulia.photography' : setting('MARKETING_SEARCH_PROPERTY');
  if (!site) return Response.json({ error: 'נכס Search Console אינו מוגדר.' }, { status: 503 });
  let raw: string;
  try {
    raw = inspectable(String((await request.formData()).get('url') || ''), site);
  } catch {
    return Response.json({ error: 'יש להזין עמוד ציבורי מוכר בנכס המוגדר, ללא פרמטרים.' }, { status: 400 });
  }
  try {
    return Response.json(
      demo ? { verdict: 'הדגמה', coverage: 'העמוד נכלל באינדקס', lastCrawl: '2026-11-20' } : await inspect(raw)
    );
  } catch {
    return Response.json({ error: 'הבדיקה אינה זמינה. יש לבדוק הרשאות ומכסה.' }, { status: 503 });
  }
};
