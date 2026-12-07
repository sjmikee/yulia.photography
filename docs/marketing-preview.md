# Verify the marketing CRM safely

## Local review without provider accounts

Use a fresh checkout of the review branch with Node 24, npm and no copied environment files or cloud credentials. Run `npm ci`. The following Bash commands use a loopback-only database address with no server behind it and synthetic credentials. CRM operational queries on the dashboard may show unavailable; the marketing demo pages remain navigable.

```bash
export USERNAME=local-review PASSWORD=local-review-only
export SESSION_SECRET="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
export DATABASE_URL=postgresql://fixture:fixture@127.0.0.1:59999/fixture
export MARKETING_DEMO=1 MARKETING_SCHEDULE_ENABLED=0 MARKETING_REPORT_EMAIL_ENABLED=0
npm run dev -- --host 127.0.0.1 --port 4321
```

Open `http://127.0.0.1:4321/clients/dashboard`, sign in, then use the CRM navigation. Check the demo label on Traffic, SEO, Live Visitors, Attribution and Reports. Select a custom report range, download CSV and print to PDF. Archive writes and inquiry editing are disabled in demo. Sign out and open a private route again. To exercise real SQL locally, run `node --test tests/marketing-*.test.mjs tests/ga-history.test.mjs`; these tests use isolated fixtures and PGlite. Build before the full suite of built-page tests. Run `npm run check:astro`, `npm run check:eslint`, `npm run build` and `node --test tests/*.test.mjs`.

## Repeat the browser and built-handler checks

With the local demo running, use a Python environment with Playwright and Chromium installed. The browser smoke blocks non-loopback HTTP requests.

```bash
LOCAL_REVIEW_USER="$USERNAME" LOCAL_REVIEW_PASSWORD="$PASSWORD" \
  CHROMIUM_PATH=/usr/bin/chromium python tests/browser/marketing-audit.py
```

To test the built Vercel function locally, use a clean throwaway checkout with no environment files. Run these commands in a subshell. The login and signing values below are public test fixtures for this build only. The smoke calls the built handler directly and blocks outbound fetch. With the demo flag deliberately set, Traffic and SEO should show connection failures and Live should return 503. A valid session should still receive 404 from the disabled scheduler.

```bash
(
  export USERNAME=review-local PASSWORD=demo-only SESSION_SECRET=local-fixture-signing-key
  export DATABASE_URL=postgresql://fixture:fixture@127.0.0.1:59999/fixture
  export MARKETING_DEMO=1 MARKETING_SCHEDULE_ENABLED=0 MARKETING_REPORT_EMAIL_ENABLED=0
  unset MARKETING_GOOGLE_CREDENTIALS MARKETING_GA_PROPERTY MARKETING_SEARCH_PROPERTY
  ASTRO_TELEMETRY_DISABLED=1 npm run build && node tests/integration/marketing-built.mjs
)
```

## Later staging verification

An authorized staging environment needs its own CRM login/secret and an isolated database branch. Apply the SQL files in migrations/ in filename order after the base CRM schema. Keep schedule and delivery opt-ins disabled. For rollback, revert the app first and preserve the additive tables and their data. Configure only server-side secrets, scoped to that preview. Use the numeric GA4 property ID, its reporting timezone, exact Search Console property (domain or URL prefix), and read-only service-account access as described in the provider guides. A built preview always uses configured providers and shows failures explicitly. Local demo fixtures require Astro development mode.

Compare one completed date range with each provider's own totals and timezone; also check a recent incomplete range. Reconcile a synthetic inquiry, deposit, balance, cancellation and repeat booking in staging. Reopen a saved snapshot and compare the downloaded amounts. Verify both phone and desktop layouts, then physical iPhone Safari. Treat enabling jobs, sending a test email, applying production migrations and changing public consent or tracking as separate owner decisions.

[GA4 settings and realtime](marketing-ga4.md) · [Search Console](marketing-search.md) · [Attribution](marketing-attribution.md) · [Reports, archive and scheduling](marketing-reports.md)
