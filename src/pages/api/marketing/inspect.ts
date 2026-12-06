import type { APIRoute } from 'astro';
import { demoMode } from '~/lib/marketing/env';
import { errorResponse, json, sameOrigin } from '~/lib/marketing/http';
import { inspect } from '~/lib/marketing/search';

export const prerender = false;
export const POST: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request, url)) return json({ error: 'בקשה לא מורשית.' }, 403);
  try {
    const form = await request.formData();
    return json(
      demoMode()
        ? { state: 'דוגמה בלבד', verdict: null, lastCrawl: null, canonical: null }
        : await inspect(String(form.get('inspect_url') || ''))
    );
  } catch (e) {
    return errorResponse(e);
  }
};
