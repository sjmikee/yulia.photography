# Marketing checkpoint

- **Branch** — feat/marketing-analytics-codex. Resume this branch. Base main was afad350c698ed59304fe22fbdfea243c39dd787b. Discovery was committed at bfc38cb.
- **Verified screen** — Website Traffic under the existing CRM navigation, using deterministic fixtures. For local review set MARKETING_DEMO=1 in the development environment and start Astro with the normal CRM login and a disposable database configuration. Sign in, open the dashboard, then select תנועה באתר. In production the page shows that a data connection has yet to be configured.
- **Last check** — Real login → dashboard → Website Traffic passed in Chromium at 390px. Verified RTL width, active time per visit, landing pages, viewed pages, actions, gallery filtering, date selection and desktop rendering. Two focused Node tests passed. Screenshots are in marketing-review/.
- **Next task** — Review the Traffic screen, then add the read-only historical GA4 provider on the same branch as a separately tested checkpoint. Public collection remains an owner decision.

Verified implementation commit: `476a8be8421b218590b510e8d6c85ea3fcf28d15`. Production build, Astro type check and ESLint passed. The full suite passed 157 of 163 tests. The same six public Russian-language built-page tests failed on the clean base (155 of 161 passed). Physical iPhone Safari and live GA4 remain unverified.
