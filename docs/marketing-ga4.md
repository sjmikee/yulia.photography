# Historical Website Traffic

The existing CRM login opens the dashboard. Choose **תנועה באתר** to reach `/clients/marketing/analytics`. Reports run on the server behind the existing session guard and private cache headers. There is no migration. The module reads aggregates from the Google Analytics Data API through its official Node client.

| Traffic question             | GA4 report                                                                                                                                                                                                                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How many people visited?     | Dimensionless period report with totalUsers, newUsers, sessions, screenPageViews, engagementRate, userEngagementDuration and keyEvents. Foreground seconds divided by sessions gives active time per session. Zero sessions has no average. The comparison uses another independent totals request. |
| Where did visits begin?      | landingPage with sessions and engagementRate. Paths exclude query strings.                                                                                                                                                                                                                          |
| Which pages did people view? | pagePath with screenPageViews and userEngagementDuration. Includes repeat views. Gallery and pricing filters use the actual URL paths.                                                                                                                                                              |
| What actions occurred?       | eventName with eventCount and totalUsers. The contact-method table queries the registered customEvent:contact_method dimension with eventCount, filtered to contact_click. Legacy WhatsApp and call tags overlap the canonical click family. Clicks measure intent.                                 |
| What else is available?      | Daily visits and users, session acquisition channels/source-medium/campaign and country/device/browser/OS breakdowns. A person may appear in multiple rows.                                                                                                                                         |

The [official GA4 schema](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema) defines the dimensions and metrics. Registration and compatibility are property-specific. The exported checkTrafficCompatibility helper passes each exact request schema to Google's [checkCompatibility method](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/checkCompatibility). The fixture tests exercise this check offline.

## Configuration for an authorized staging environment

Use the numeric property ID for MARKETING_GA_PROPERTY, the GA reporting IANA timezone for MARKETING_GA_TIMEZONE (default Asia/Jerusalem), and service-account JSON for MARKETING_GOOGLE_CREDENTIALS in server-only secrets. The Data API must be enabled and the service account needs Viewer access to that property. The client requests analytics.readonly. Never put credentials in public-prefixed variables or a tracked file. Optional MARKETING_CONTACT_EVENT selects the canonical event name. MARKETING_EVENT_LABELS accepts a JSON object of event names and display labels.

Set MARKETING_DEMO=1 in local Astro development to use deterministic fixtures. On Vercel and production builds the page uses the historical provider. Missing configuration, permission denial and quota exhaustion have distinct messages. Dates are calendar days in the configured property timezone. Today's and recent figures may still change during GA processing.

Historical reports use batches of up to five and stable pagination capped at 1,000 rows per breakdown. A partial badge and explanatory notes cover truncated data, thresholding, sampling, grouped rows, restricted metrics and failed breakdowns. The optional contact report runs separately. Each request has a five-second timeout and at most one transient retry. A quota rejection pauses new calls for a minute on that instance. Normalized results are cached in process memory with 64 entries and at most 32 in-flight keys. MARKETING_CACHE_SECONDS defaults to 300, bounded to 15–3,600. A transient failure can serve a labeled prior result for up to one additional hour. Cold starts fetch again.

## Checkpoint and verification

Run `node --experimental-strip-types --test tests/ga-history.test.mjs tests/marketing-traffic.test.mjs`. Mocked tests cover request shape, independent totals, active time, pagination, thresholds, compatibility, missing custom dimensions, credential validation, permission/quota handling, and demo isolation.

Resume on feat/marketing-analytics-codex. The historical adapter was pushed at d872e98. The remaining external check is a separately authorized staging comparison against GA's UI for an identical property, date window and timezone, including contact-method registration. No Google account was accessed during implementation.

## Live Visitors

Sign in and choose **מבקרים בזמן אמת** to open `/clients/marketing/live`. The authenticated `GET /api/marketing/live` uses the same server-side read-only credentials and property ID as Website Traffic. Local development with `MARKETING_DEMO=1` returns a labeled, minute-seeded fixture.

The official client calls `runRealtimeReport` twice without grouping, once for each inclusive minute range (4–0 and 29–0). Each request measures distinct `activeUsers` and includes the current, incomplete minute. A third request groups the longer window by `deviceCategory`. All three restrict `platform` to web. Users can appear in both windows. A property can contain multiple web streams, and the counts describe recent activity across those streams. [Realtime schema](https://developers.google.com/analytics/devguides/reporting/data/v1/realtime-api-schema) · [Minute ranges and response fields](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runRealtimeReport).

The page refreshes on opening and returning to the tab, then waits 60 seconds after each visible refresh. Hiding or leaving cancels the pending timer and browser request. Time labels use Israel time. A failed refresh keeps the displayed snapshot with a stale label. If only the device report fails, the cards can refresh while the previous device rows retain their own timestamp. Expired sessions return to login. Successful empty reports show zero activity.

Each warm function instance coalesces concurrent requests and caches at most four aggregate snapshots for 30 seconds. On transient errors, that instance can serve a labeled stale snapshot for five additional minutes. Calls time out after four seconds with one transient retry and a one-minute quota cooldown. The feature writes no database records.

Run `node --test tests/marketing-live.test.mjs` for the mocked provider contracts. The optional Python Playwright test `tests/browser/marketing-live.py` targets a local demo server on port 4321. Supply the synthetic CRM login via `LOCAL_REVIEW_USER` and `LOCAL_REVIEW_PASSWORD`, and optionally `CHROMIUM_PATH`. It checks login, mobile RTL, timed polling, hidden tabs, stale values and recovery.
