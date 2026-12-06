import type { APIRoute } from 'astro';
import { demoMode } from '~/lib/marketing/env';
import { errorResponse, json, sameOrigin } from '~/lib/marketing/http';
import { updateInquiry } from '~/lib/marketing/crm';

export const prerender = false;
export const POST: APIRoute = async ({ request, url, redirect }) => {
  if (!sameOrigin(request, url)) return json({ error: 'בקשה לא מורשית.' }, 403);
  if (demoMode()) return json({ error: 'לא רושמים פניות במצב הדגמה.' }, 400);
  try {
    await updateInquiry(await request.formData());
    return redirect('/clients/marketing/attribution?saved=1', 303);
  } catch (e) {
    return errorResponse(e);
  }
};
