import { verifyToken } from '../signed-token';
import type { StudioReport } from './report';
export async function postedReport(request: Request) {
  if (
    request.headers.get('origin') !== new URL(request.url).origin ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    return null;
  try {
    const token = (await request.formData()).get('preview');
    if (typeof token !== 'string' || token.length > 160000) return null;
    const payload = await verifyToken(token, 'report-preview');
    return payload?.report as StudioReport | undefined;
  } catch {
    return null;
  }
}
