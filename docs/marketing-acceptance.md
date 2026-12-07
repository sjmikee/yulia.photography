# Marketing CRM acceptance

Review branch `feat/marketing-analytics-codex`, audited from 3048c27 against main afad350. “Implemented” describes repository behavior exercised with fixtures. Michael reports that live GA4 works in his Vercel preview. Search Console setup is outstanding. The audit did not use either property.

| Area | Status | Evidence and limits |
| --- | --- | --- |
| CRM navigation, auth and presentation | Implemented; device QA partial | Five SSR pages share ClientLayout, signed session middleware, Hebrew RTL and local demo gating. Screenshots cover Chromium mobile widths. Physical Safari, VoiceOver and a full accessibility audit are pending. |
| Website Traffic | Implemented; property reconciliation pending | GA4 batch reports, independent unique totals, landing vs viewed pages, engagement, acquisition, actions, devices and geography. Date presets and previous/YoY comparisons. Specific events and custom contact dimensions depend on existing registration and consent. |
| SEO | Implemented with mocks; staging pending | Independent totals, query/page/device/country rows, Pacific dates, thresholds, opportunities, sitemaps and scoped URL inspection. Google omits some rows. Verify property spelling, permissions, quotas and indexed responses once configured. |
| Live Visitors | Implemented | Independent 5- and 30-minute web active-user totals, device breakdown, visible-tab polling and stale retention. Counts cover measured activity across web streams in the property. |
| Attribution and finance | Partial | Manually recorded inquiries, independent source/channel, explicit session linkage, cohort deposit conversion, package values, exact payment ledger and unknown coverage. CRM overview tracks completions and cancellations. The marketing report lacks a distinct customer count and a full cancellation/completion breakdown. Historic source, invoice, refund and credit data cannot be reconstructed from this schema. Attribution uses monthly selection; all Traffic/SEO date controls are not available here. |
| Reports and dashboard | Implemented; content partial | Combined, business and SEO previews, week/month/custom dates, comparison, deterministic insights, immutable archive, guarded CSV and browser print/PDF. Dashboard cards depend on a saved snapshot. PDF appearance depends on browser print settings. |
| Cache and failure behavior | Implemented per instance | TTL, bounded report and in-flight entries, concurrent-read coalescing and limited stale reuse. No cross-instance cache or global quota coordinator. CRM finance is queried on demand. |
| Scheduler and delivery | Implemented with mocks; activation gated | Daily invocation design, Israel calendar windows, period keys, fenced leases, archive/send deduplication and uncertain-delivery review. Periods missed before queueing may require a manual report. Neon staging, provider acceptance and inbox receipt remain unverified. |
| Public measurement and consent | Approval gated | Current click instrumentation is documented. Optional design: with consent, retain allowlisted UTM fields locally for a limited period, present them to the operator for confirmation at inquiry creation, and clear on consent withdrawal. Retention period and capture points need owner approval. No new public collection or keyword-to-client linkage. |
| Release | Pending staging | Owner review of source coverage, provider reconciliation, staging SQL and mobile accessibility precedes any separate release decision. |

[Isolated preview guide](marketing-preview.md) · [Checkpoint history](marketing-checkpoint.md)
