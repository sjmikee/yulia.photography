import type { APIRoute } from 'astro';
import { archive, createSnapshot, kinds, reportCsv, snapshot, snapshotRange, type Kind } from '~/lib/marketing/reports';
import { errorResponse, privateHeaders, json, sameOrigin } from '~/lib/marketing/http';

export const prerender = false;
export const POST: APIRoute = async ({ request, url, redirect }) => {
  if (!sameOrigin(request, url)) return json({ error: 'בקשה לא מורשית.' }, 403);
  try {
    const body = await request.formData(),
      kind = String(body.get('kind') || '') as Kind;
    if (!kinds.includes(kind)) return json({ error: 'בחרי סוג דוח.' }, 400);
    const params = new URLSearchParams();
    for (const key of ['preset', 'start', 'end']) if (body.has(key)) params.set(key, String(body.get(key)));
    const id = await createSnapshot(kind, snapshotRange(kind, params));
    return redirect('/clients/marketing/reports?snapshot=' + id, 303);
  } catch (e) {
    return errorResponse(e);
  }
};
export const GET: APIRoute = async ({ url }) => {
  try {
    const id = url.searchParams.get('id');
    if (!id) return json(await archive());
    const report = await snapshot(id);
    if (!report) return json({ error: 'דוח לא נמצא.' }, 404);
    if (url.searchParams.get('format') !== 'csv') return json(report);
    return new Response(reportCsv(report), {
      headers: {
        ...privateHeaders,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="marketing-report.csv"',
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
};
