# Manual reports and archive

Sign into the CRM and choose דוחות. Select a combined, business or search report and a completed week, completed month or custom period. The preview shows the comparison period, source timezones, freshness and any missing data. Printing uses the browser's print or Save as PDF destination. CSV export uses a signed copy of the displayed preview, preserving its values.

**Save a report** with שמירת עותק בארכיון. An authenticated same-origin POST accepts a server-signed preview for one hour. An expired preview requires a refresh. The archive stores the aggregate content as shown, including partial-data notices. A repeat submission of the same preview opens the original copy. Generating a new preview records a new generation timestamp and can produce a separate copy even for the same dates. Demo previews and previews with all sources unavailable cannot be saved.

**Read a report** through ארכיון דוחות. Saved copies are ordered newest first and paginated. Reopening a copy, exporting its CSV or printing it uses stored values without querying the original providers.

**Database setup.** Use the existing CRM migration order, followed by `migrations/20261208-marketing-reports.sql` in a separately authorized staging database. The migration creates an archive table, a unique content fingerprint, and triggers rejecting updates, deletion and truncation. It runs independently of application startup. Reverting the app can leave this additive table in place to preserve saved reports. Each server instance uses the CRM's existing session secret to validate preview signatures.

**Verification.** Run `node --test tests/marketing-reports.test.mjs`. The migration tests use disposable in-memory PostgreSQL and require no Neon or Google connection. Scheduling and email delivery are outside this checkpoint.

## CRM dashboard cards

The dashboard fetches a compact summary when the card section approaches the viewport. The authenticated endpoint reads one saved report. Its cards show the report period and available headline metrics, preserve the saved currency values and link back to that copy. An empty archive or failed summary request leaves the dashboard's existing tasks and navigation available. Local demo mode labels its independently generated fixture. Production dashboard rendering makes no calls to Google.

## Optional scheduled archives

This branch ships the Astro GET endpoint `/jobs/marketing-reports` with scheduling disabled. The repository's Vercel configuration contains no cron registration. The endpoint requires server-only `MARKETING_SCHEDULE_ENABLED=1` and an exact `Authorization: Bearer <CRON_SECRET>` header. Use an independently generated strong cron secret. CRM cookies do not grant job access. Demo mode disables the route. Before any separately authorized staging test, apply the report archive migration followed by `20261209-marketing-report-jobs.sql`.

For a future approved invocation, the Vercel Cron configuration entry would be `{"path":"/jobs/marketing-reports","schedule":"0 7 * * *"}` (daily UTC). The application accepts work from 08:00 through 23:59 in Asia/Jerusalem, including DST transitions. The example usually arrives in the local morning. The first eligible invocation queues the last completed Sunday–Saturday week and the last completed calendar month. Each call claims at most one outstanding report, oldest period end first. Another daily or authenticated manual invocation can drain the next job. A period missed for its entire eligibility interval before ever being enqueued requires manual reporting.

A database period key deduplicates queueing. The worker claims a ten-minute lease using a row lock. Completion checks the owner and lease and atomically inserts the immutable snapshot and links the job. A later invocation can reclaim an expired lease. Errors allow retry after 15 minutes, up to five claims. Inspect `attempts`, `retry_at`, `last_error`, `lease_until` and `snapshot_id` in `marketing_report_jobs` for an authorized staging investigation. An exhausted job needs operator review. The archive preserves partial-data labels; an entirely unavailable report cannot be saved.

Vercel lists 100 legacy cron jobs per project on Hobby, Pro and Enterprise. Hobby has a daily minimum interval and hour-level precision. Pro and Enterprise have a minute minimum and minute-level precision. Function usage limits apply. Failed legacy cron invocations are not automatically retried. The Hobby terms allow personal or non-commercial use; production hosting for the photography business requires a commercially eligible arrangement. [Cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) · [Invocation and retry behavior](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs) · [Hobby eligibility](https://vercel.com/legal/terms).
