# Manual reports and archive

Sign into the CRM and choose דוחות. Select a combined, business or search report and a completed week, completed month or custom period. The preview shows the comparison period, source timezones, freshness and any missing data. Printing uses the browser's print or Save as PDF destination. CSV export uses a signed copy of the displayed preview, preserving its values.

**Save a report** with שמירת עותק בארכיון. An authenticated same-origin POST accepts a server-signed preview for one hour. An expired preview requires a refresh. The archive stores the aggregate content as shown, including partial-data notices. A repeat submission of the same preview opens the original copy. Generating a new preview records a new generation timestamp and can produce a separate copy even for the same dates. Demo previews and previews with all sources unavailable cannot be saved.

**Read a report** through ארכיון דוחות. Saved copies are ordered newest first and paginated. Reopening a copy, exporting its CSV or printing it uses stored values without querying the original providers.

**Database setup.** Use the existing CRM migration order, followed by `migrations/20261208-marketing-reports.sql` in a separately authorized staging database. The migration creates an archive table, a unique content fingerprint, and triggers rejecting updates, deletion and truncation. It runs independently of application startup. Reverting the app can leave this additive table in place to preserve saved reports. Each server instance uses the CRM's existing session secret to validate preview signatures.

**Verification.** Run `node --test tests/marketing-reports.test.mjs`. The migration tests use disposable in-memory PostgreSQL and require no Neon or Google connection. Scheduling and email delivery are outside this checkpoint.

## CRM dashboard cards

The dashboard fetches a compact summary when the card section approaches the viewport. The authenticated endpoint reads one saved report. Its cards show the report period and available headline metrics, preserve the saved currency values and link back to that copy. An empty archive or failed summary request leaves the dashboard's existing tasks and navigation available. Local demo mode labels its independently generated fixture. Production dashboard rendering makes no calls to Google.
