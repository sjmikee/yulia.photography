import { responseError } from './env.ts';
export const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
export function sameOrigin(request: Request, url: URL) {
  return request.headers.get('origin') === url.origin && request.headers.get('sec-fetch-site') !== 'cross-site';
}
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: privateHeaders });
export function errorResponse(error: unknown) {
  const { status, message } = responseError(error);
  return json({ error: message }, status);
}
