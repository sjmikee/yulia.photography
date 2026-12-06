# CRM Attribution

Sign in and select **מקורות הפנייה**. Choose a reporting month, then use **תיעוד פנייה** to record an inquiry. Record how the person discovered the studio and how they contacted it in separate fields. If the source is unknown, leave it unknown. The CRM uses Israel calendar dates.

An inquiry can be saved before a booking exists. To link it later, select its original month, edit the inquiry and enter the session number shown in the CRM. Each session card links directly to its inquiry or opens a new form with the session number filled in. For a previously recorded inquiry, edit that existing row. Clearing the session field removes its link. Payments follow their existing session foreign key; repeat sessions for a client have independent links. Corrections to links or sources affect historical groupings.

| Measure | What is counted |
| --- | --- |
| Inquiries | Manual inquiry records received in the month. The unlinked count uses their current session links. |
| Inquiry cohort with deposit | Inquiries received in the month whose explicitly linked session has a deposit dated from inquiry receipt through month end. |
| Gross confirmed bookings | One session per deposit paid during the month, including sessions cancelled later. |
| Booked value | The current stored session price including extras, once per such deposit. An unknown price leaves that source's amount unavailable. |
| Cash received | Exact positive ledger amounts by payment date, including deposits, balances and payments on subsequently cancelled sessions. |
| Coverage | Payment rows with a linked inquiry and a known acquisition source divided by all payment rows in the month. |

The two date populations can differ. Unlinked payments appear separately from payments linked to inquiries with an unknown source. Monetary aggregation uses PostgreSQL NUMERIC and passes decimal text to the display formatter. Old balance reductions and receipt statuses do not supply missing payment rows. The current schema has no refund or credit ledger or invoice totals. GA activity does not participate in matching.

## Storage and verification

In an authorized isolated or staging database, apply the existing 20261003 client-workflow migration, then 20261206-marketing-inquiries.sql and 20261207-marketing-inquiry-submissions.sql, in order. The latter two add an inquiry table and a unique submission key. They create no historical inquiries and change no existing CRM rows. They are not run during build or application startup.

The protected POST endpoint validates the request origin, date, allowed enums and integer IDs. A unique session link and foreign key prevent ambiguous or missing session references. Repeated submissions use the same form key, and edits compare the stored revision before saving.

For rollback, revert the application first and retain the additional table to preserve any recorded inquiries. Removing it requires a verified backup and separate approval for deleting those records. Missing schema produces an unavailable state on the reporting page. Local development with MARKETING_DEMO=1 renders clearly labeled synthetic records and rejects inquiry writes.

Run `node --test tests/marketing-attribution.test.mjs` for the isolated PGlite migration, relationship, exact-money, submission replay and concurrent-edit checks. No external database is required.
