# Verify the marketing CRM safely

## Local review without provider accounts

Use a fresh checkout of the review branch with Node 24, npm and no copied environment files or cloud credentials. Run `npm ci`. The following Bash commands use a loopback-only database address with no server behind it and synthetic credentials. CRM operational queries on the dashboard may show unavailable; the marketing demo pages remain navigable.

```bash
export USERNAME=local-review PASSWORD=local-review-only
export SESSION_SECRET="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
export DATABASE_URL=postgresql://fixture:fixture@127.0.0.1:59999/fixture
export MARKETING_DEMO=1
npm run dev -- --host 127.0.0.1 --port 4321
```

Open `http://127.0.0.1:4321/clients/dashboard`, sign in, and choose **תנועה באתר**. Switch between the historical, realtime and Google Search tabs. Check the demo label and date filters and open each tab directly by URL. These three views require no database migrations. The existing CRM dashboard still uses its original database configuration.

## Repeat the browser and built-handler checks

With the local demo running, use a Python environment with Playwright and Chromium installed. The browser smoke blocks non-loopback HTTP requests.

```bash
LOCAL_REVIEW_USER="$USERNAME" LOCAL_REVIEW_PASSWORD="$PASSWORD" \
  CHROMIUM_PATH=/usr/bin/chromium python tests/browser/marketing-audit.py
```

To test the built Vercel function locally, use a clean throwaway checkout with no environment files. Run these commands in a subshell. The login and signing values below are public test fixtures for this build only. The smoke calls the built handler directly and blocks outbound fetch. With the demo flag deliberately set, Traffic and SEO should show connection failures and Live should return 503. Removed marketing routes should return 404 for a signed-in user.

```bash
(
  export USERNAME=review-local PASSWORD=demo-only SESSION_SECRET=local-fixture-signing-key
  export DATABASE_URL=postgresql://fixture:fixture@127.0.0.1:59999/fixture
  export MARKETING_DEMO=1
  unset MARKETING_GOOGLE_CREDENTIALS MARKETING_GA_PROPERTY MARKETING_SEARCH_PROPERTY
  ASTRO_TELEMETRY_DISABLED=1 npm run build && node tests/integration/marketing-built.mjs
)
```

## Later staging verification

Configure the CRM login and server-side read-only Google settings in the intended preview. Compare a completed period with GA4 and Search Console in their respective reporting timezones, and compare realtime during a known period of web activity. Check all three tabs on iPhone Safari.

[GA4 settings and realtime](marketing-ga4.md) · [Google Search settings](marketing-search.md)
