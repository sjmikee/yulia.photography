import type { APIRoute } from 'astro';
import { load, type Module } from '~/lib/marketing/reports';
import { errorResponse, json } from '~/lib/marketing/http';

export const prerender = false;
export const GET: APIRoute = async ({ url }) => {
  const page = url.searchParams.get('page');
  if (!page || !['analytics', 'seo', 'live', 'attribution', 'reports', 'summary'].includes(page))
    return json({ error: 'דוח לא נמצא.' }, 404);
  try {
    return json(await load(page as Module, url.searchParams));
  } catch (e) {
    return errorResponse(e);
  }
};
