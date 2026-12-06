# Marketing & Analytics | implementation and rollout

Base inspected: main, afad350. The admin is on-demand Astro under /clients using ClientLayout (Hebrew RTL), while marketing pages remain prerendered and the Vercel adapter serves dynamic routes. Tailwind 4 and the existing admin styles are enough; use accessible inline SVG instead of React or a chart dependency. The middleware verifies signed cookies and disables caching/robots for /clients and /api; keep the same boundary and require same-origin POSTs for marketing mutations. No new admin identity or public endpoints carrying customer data.

Neon is accessed using a parameterized serverless client, with raw SQL migrations. The committed migration defines session_payments, linked to sessions and clients. Retain the existing positive-deposit booking definition, including later cancellations; classify completed sessions as in management-queries. Payment date and scheduled shoot date are distinct. Receipts are not an invoice ledger; refunds/credit notes and authoritative historical lead dates are not available here. Do not infer these records. Outstanding balance is an as-of figure, not a period total. New inquiries are manual CRM records, with separately recorded channel and acquisition source and optional verified session linkage. Historical or unlinked deposits remain unattributed.

Public GTM contact_click already sends contact_method and page context without identifying data. Its custom report dimensions and key-event mapping require property verification. Family and first-year pricing/service routes exist, but this checkout has no standalone galleries for them. Do not change events, capture public UTMs, or send CRM data to Google.

Implementation: five child routes under /clients/marketing and a shared RTL shell; /api/marketing/report for dashboard reads, /api/marketing/inquiry for manual logging/linking, /api/marketing/snapshot for immutable aggregate snapshots and CSV, /api/marketing/inspect for scoped URL inspection. The optional cron endpoint uses a separate secret and is not enabled by default. External providers, date handling, cache and reports live under src/lib/marketing. Extend the business overview with an independently loaded marketing summary. Google Analytics Data API uses the official SDK; Search Console uses the official API and Google authentication library. Reuse Resend only for optional configured report notifications. The Db migration is additive, tested on an isolated branch/database, and never run against production by this change.

Acceptance gates: deterministic demo is explicit and cannot silently replace live data; record API errors without exposing credentials; cross-check aggregate period totals independently of dimensioned rows; validate SEO aggregation, cache fallback, dates, money, and permissions. Test private routes signed out and with demo credentials, desktop/mobile RTL, report CSV and print, and run Astro build/check and available regression suite. Confirm live property access and current GA tracking separately before deployment.

Checklist:

- [x] Phase 0: repository discovery and design.
- [x] Phases 1–4: private navigation and report components, demo, historical GA4, SEO and realtime.
- [x] Phases 5–6: CRM metrics, controlled attribution and business overview.
- [x] Phases 7–8: reports, snapshots, exports and optional scheduling.
- [x] Phase 9: type check, scoped lint and format, production build, isolated PostgreSQL migration/aggregate tests, unauthenticated HTTP checks, and Chromium RTL and interaction smoke tests. No production changes.
- [ ] Deployment acceptance: confirm real Google property access, apply the migration in the intended Neon environment after approval, and verify live data and the optional schedule.
