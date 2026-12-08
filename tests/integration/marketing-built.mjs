import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
globalThis.fetch = () => {
  throw Error('Network disabled for this test');
};
const { default: app } = await import(
  pathToFileURL(process.cwd() + '/.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs')
);
const origin = 'https://localhost',
  call = (path, options) => app.fetch(new Request(origin + path, options));
assert.equal((await call('/api/marketing/live')).status, 401);
const response = await call('/api/login', {
  method: 'POST',
  headers: { Origin: origin },
  body: new URLSearchParams({ username: 'review-local', password: 'demo-only' }),
});
assert.ok(response.headers.get('location')?.endsWith('/clients/dashboard'));
const session = response.headers.getSetCookie().find((s) => s.startsWith('session='));
assert.match(session, /HttpOnly/i);
assert.match(session, /Secure/i);
assert.match(session, /SameSite=Strict/i);
const headers = { cookie: session.split(';')[0] };
for (const page of ['analytics', 'seo']) {
  const r = await call('/clients/marketing/' + page, { headers });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control'), /private, no-store/);
  const body = await r.text();
  assert.ok(!body.includes('class="m-demo"'));
  assert.doesNotMatch(body, /googletagmanager\.com|GTM-PNSPZVVG/);
  assert.ok(body.includes('data-failed="true"'));
  for (const secret of ['demo-only', 'local-fixture-signing-key', 'postgresql://fixture'])
    assert.ok(!body.includes(secret));
}
// These property timezones have different calendar dates at the same instant.
for (const zone of ['Pacific/Kiritimati', 'Pacific/Honolulu']) {
  process.env.MARKETING_GA_TIMEZONE = zone;
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date());
  const response = await call('/clients/marketing/analytics', { headers });
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.ok(html.includes(day + ' – ' + day), zone);
  assert.ok(html.includes('הנתונים להיום חלקיים'), zone);
}
assert.equal((await call('/api/marketing/live', { headers })).status, 503);
for (const slug of ['reports', 'archive', 'attribution', 'inquiry', 'report-jobs'])
  assert.equal((await call('/clients/marketing/' + slug, { headers })).status, 404, slug);
for (const slug of ['report-save', 'report-csv', 'inquiry'])
  assert.equal(
    (await call('/api/marketing/' + slug, { method: 'POST', headers: { ...headers, Origin: origin } })).status,
    404,
    slug
  );
assert.equal((await call('/api/marketing/dashboard-summary', { headers })).status, 404);
assert.equal((await call('/jobs/marketing-reports', { headers })).status, 404);
console.log(
  'PASS built handler: real session, flags, authenticated failures with demo flag set, removed job route, no network'
);
