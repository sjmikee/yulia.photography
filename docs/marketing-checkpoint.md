# Marketing checkpoint

- **Resume branch** — feat/marketing-analytics-codex, based on main at afad350c698ed59304fe22fbdfea243c39dd787b. The prior demo checkpoint is 263b829. The tested historical adapter checkpoint is d872e98.
- **Verified screen** — Sign in, open the dashboard and select תנועה באתר. It uses the read-only historical GA4 provider or an explicitly selected local demo. The provider, configuration and report definitions are documented in [Historical Website Traffic](marketing-ga4.md).
- **Last checks** — Chromium at 390px followed the login and dashboard navigation for both modes. The GA path rendered an injected 321 unique users, 90 active seconds per session, and a partial-data notice for an unavailable contact-method dimension. The demo retained its label and responsive layout. Eight focused tests passed. Earlier demo screenshots are in marketing-review/.
- **Next task** — Once separately authorized, verify the report schemas and counts on a staging GA4 property. The branch has no live-property verification, physical iPhone Safari check, or public tracking changes.

Final verification passed the production build, Astro type check and ESLint. The full suite passed 163 of 169 tests. The six failures matched the clean main baseline by test name and concerned existing Russian public-page output.
