# Marketing checkpoint

- **Resume branch** — feat/marketing-analytics-codex, based on main at afad350c698ed59304fe22fbdfea243c39dd787b. The prior demo checkpoint is 263b829. The tested historical adapter checkpoint is d872e98.
- **Verified screen** — Sign in, open the dashboard and select תנועה באתר. It uses the read-only historical GA4 provider or an explicitly selected local demo. The provider, configuration and report definitions are documented in [Historical Website Traffic](marketing-ga4.md).
- **Last checks** — Chromium at 390px followed the login and dashboard navigation for both modes. The GA path rendered an injected 321 unique users, 90 active seconds per session, and a partial-data notice for an unavailable contact-method dimension. The demo retained its label and responsive layout. Eight focused tests passed. Earlier demo screenshots are in marketing-review/.
- **Next task** — Once separately authorized, verify the report schemas and counts on a staging GA4 property. The branch has no live-property verification, physical iPhone Safari check, or public tracking changes.

Final verification passed the production build, Astro type check and ESLint. The full suite passed 163 of 169 tests. The six failures matched the clean main baseline by test name and concerned existing Russian public-page output.

## Search Console demo checkpoint

Resumed from 605068c. Sign in, open the dashboard and select חיפוש בגוגל. The local development demo shows synthetic clicks, impressions, CTR, position, pages and queries. Tested in Chromium at 390px through login and navigation. Next task is to connect the historical read-only adapter with fixture tests. [Mobile review](marketing-review/seo-mobile.png).

## Search Console historical provider checkpoint

- Resume on `feat/marketing-analytics-codex`. The demo landed at `f975373`. Its successor connects the same authenticated screen to the read-only Search Console provider. [Setup and metric definitions](marketing-search.md).
- Verified with 15 focused tests, including independent property totals, pagination, partial responses, inspection scope and stale-cache handling. The production build, Astro type check and ESLint passed. The full suite passed 170 of 176 tests. The six failing Russian public-page tests match the main baseline.
- Chromium followed login → dashboard → חיפוש בגוגל at 390px and 1440px. Checks covered the demo label, page and query tables, filtering and sorting, allowed and denied inspections, and cross-origin rejection. [Mobile](marketing-review/seo-mobile.png) · [Desktop](marketing-review/seo-desktop.png).
- Next verification needs a separately authorized staging property to compare property totals, date coverage and indexed URL responses against Search Console. Physical iPhone Safari remains untested. All Google responses used during development and testing were fixtures.

## Live Visitors demo

Resumed from dd034d9. Sign in and choose מבקרים בזמן אמת. The explicit local demo shows distinct active users in two overlapping windows and a device breakdown. The fixture test and 390px Chromium login/navigation check passed, including unauthenticated API rejection and horizontal overflow checks. Next step is the read-only realtime adapter and mocked polling/failure checks. [Mobile review](marketing-review/live-mobile.png).

## Live Visitors provider checkpoint

- Resume on `feat/marketing-analytics-codex`. Demo checkpoint `43b7f61` is followed by the tested read-only provider. [Realtime scope and setup](marketing-ga4.md#live-visitors).
- Verified the 390px demo from login through dashboard navigation, 60-second visible-tab polling, hidden-tab pause, stale totals, retained device rows and recovery. A 1440px login-to-screen run with demo disabled and the official SDK transport replaced by fixtures displayed 17 and 23 active users with 19 in the device row.
- Production build, Astro type check and ESLint passed. All 19 focused marketing tests passed. The full suite passed 174 of 180, with the same six Russian public-page failures as the main baseline.
- Next verification is a separately authorized staging comparison against the property's realtime web stream data. Physical iPhone Safari and Google connectivity remain unverified.

## Attribution storage and reconciliation

Resumed from 2c28cda. There was no inquiry entity. Each new manual inquiry records its date, acquisition source, contact channel and optionally a unique session ID. Each payment belongs to that session through session_payments.session_id. A positive deposit confirms a gross booking by paid_on. The current stored session price includes extras. Cancellation preserves the deposit and cash history. Legacy balances, receipt issue status and workflow completion do not establish payment, invoice, credit or refund amounts.

The SQL fixture applies both migrations to an isolated in-memory PostgreSQL database. It checks exact decimals, two payments for one booking, repeat bookings, cancellation, unlinked cash, unknown source, invalid and duplicate links. No shared database was used. Next step is the protected CRM view and manual entry.

## Attribution screen and manual entry

- Resume on `feat/marketing-analytics-codex` after the storage checkpoint `8db3dd8`. Choose **מקורות הפנייה** in the CRM. The monthly view shows source coverage, inquiry cohort conversions, gross deposit-confirmed value and actual ledger payments. The session card and inquiry list open the manual editor. [Definitions and migration order](marketing-attribution.md) · [Mobile review](marketing-review/attribution-mobile.png).
- Verified login, same-origin enforcement, disabled demo writes and RTL at 390px. In an isolated PGlite-backed CRM run, created and edited a linked inquiry and checked that ₪950.25 booked value and ₪100.00 received moved together to the corrected source while WhatsApp remained its contact channel. Database tests cover foreign keys, unique links, replay and stale revisions.
- Production build, Astro type check and ESLint passed. Full suite passed 175 of 181; the six Russian public-page failures match the main baseline.
- Next verification requires a separately authorized staging migration and Neon smoke test. No shared database or Google account was used. Refunds, credits and invoices remain unmeasured because the repository provides no corresponding ledger.

## Manual Reports

Resumed from 62e69b8. Open דוחות after login for a combined, business or SEO report, using the previous full Israeli week, previous calendar month or custom dates. The preview, CSV and browser print/PDF share the same aggregate values and source limitations. Three focused tests passed; 390px Chromium followed login, dashboard navigation, custom date selection, CSV download and PDF generation. The next slice is immutable archive storage. [Mobile review](marketing-review/reports-mobile.png).

## Immutable report archive

Resumed at 8476b68. Login → דוחות → שמירת עותק בארכיון saves the signed preview and opens its immutable copy. Verified the migration and ledger with PGlite, including duplicate saves, mutation rejection and exclusion of demo data. A 390px Chromium session with an isolated CRM fixture verified login, origin and signature checks, replay returning the same archive ID, reopening the snapshot and downloading the original amounts. [Setup and semantics](marketing-reports.md). Next implementation slice is compact dashboard widgets.

## Dashboard summary checkpoint

Archive commit 5251cba was pushed first. The authenticated dashboard now shows headline cards from its latest saved report and links to that exact copy. It loads the summary independently near the viewport. The explicit local demo uses labeled fixtures. Chromium at 390px verified login protection, saved values, archive navigation, graceful empty/error states and mobile demo layout. [Widget review](marketing-review/dashboard-widgets-mobile.png).

The production build, Astro type check and ESLint passed. Five report/widget tests passed, including SQL immutability and idempotence. Full suite passed 180 of 186; the six Russian public-page test failures match the existing main baseline. Next external check is a separately authorized staging Neon migration and archive smoke test. Scheduling, email delivery and later hardening remain deferred.

## Scheduled archive checkpoint

Resumed from d725f5b. The daily invocation is documented and disabled by default. Isolated PostgreSQL tests passed for period deduplication, exclusive claims, lease recovery and fencing, failed generation, and replay after a lost archive commit acknowledgement. Tests covered exact bearer matching and both Israeli DST transitions. A local Astro GET returned 404 with scheduling off. [Configuration and limits](marketing-reports.md#optional-scheduled-archives). Next slice is optional email handoff.

## Optional report delivery checkpoint

Scheduling landed first at 3b6983e. The next commit atomically queues one optional delivery per newly scheduled archive. Provider acceptance, rejection and unresolved handoffs are visible in the authenticated job history. Neither scheduling nor email is enabled by default. [Runbook and migration order](marketing-reports.md#optional-report-email).

Verified both Israeli DST transitions, fenced leases, unique archives, replay after lost acknowledgement, recipient binding, no automatic resend after ambiguity, and SDK payload/idempotency-key construction with a mocked transport. A local Astro invocation with synthetic reports verified bearer-only access even with a valid CRM session, weekly/monthly archives, idle replay and job history access. Four focused tests passed. Build, Astro type checking, ESLint and changed-code formatting passed. Full suite passed 184 of 190; all six Russian public-page failures match the main baseline.

Remaining external verification requires a separately authorized Neon staging migration and Vercel environment. Provider account/sender configuration and inbox delivery remain unverified. No email or live Google request, cron registration or production migration was part of these checks.

## Final audit checkpoint

- Published the [acceptance matrix](marketing-acceptance.md) and [isolated preview guide](marketing-preview.md) at ea4daa6 before the implementation checks. Michael reported working GA4 in his preview. Search Console setup is pending.
- ff1a272 fixed unknown balances, counted distinct paying customers, made business report sections transactionally consistent, bounded historical reads and corrected stale-cache expiry. Entering the CRM from a public page now drops the public document and its listeners.
- 6ff3bda restricted GA4 and Search Console page breakdowns to recognized public routes, preserved independent totals and added browser coverage. Local Chromium passed at 390 and 1440 pixels via sign-in and all five tabs, including RTL overflow, unauthenticated endpoints, rejected cross-origin mutations, disabled scheduler and fresh-document entry.
- The Vercel production build, Astro check (zero errors and warnings), and ESLint passed. The Node suite passed 185/191. The six failing Russian public-page tests have the same names on main afad350 (155/161). All 30 focused marketing tests passed in the full suite, including SQL-backed archive and scheduler idempotency, payment precision, and cache bounds. Static build assets contained none of the synthetic database, password or signing-key markers. The built handler passed offline with an authenticated session, secure cookie flags, unavailable Google panels and demo disabled even when requested.
- Resume from the branch tip. Next verification requires an owner-authorized isolated staging database and a configured Search Console property, followed by provider reconciliation and iPhone Safari/accessibility review. Deployment, production migrations, recurring invocation, email and public collection remain separate owner decisions.

## Realtime pages and actions

Based on b8a972c. The authenticated Live Visitors view adds independent top-ten, web-only page title and action tables for the inclusive 29–0 minute range. Only reviewed public titles and recognized event labels leave the adapter. Totals, devices and each table retain their individual aggregation semantics. The developer demo and mocked mobile smoke cover empty, unavailable, stale and recovered results. The remaining property check is to reconcile both tables with GA4 Realtime during a known period of web activity and review how many titles or events fall into the anonymous groups.
