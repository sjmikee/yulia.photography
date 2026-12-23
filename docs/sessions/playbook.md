# One session at a time

Start with [status](status.md). Work on a feature branch. Preserve existing public URLs, language alternates, tracking placements, business terms and search titles unless the task explicitly changes them. Keep private client management out of scope.

| Current task                         | Open next                   |
| ------------------------------------ | --------------------------- |
| Layout, optional features, migration | [Components](components.md) |
| Copy, prices, SEO, translation       | [Content](content.md)       |
| Gallery or crops                     | [Images](images.md)         |
| Test or hand off                     | [Checklist](checklist.md)   |

## New migration

1. Pick one session ID. Find its existing routes in `src/i18n/routes.ts`. Capture the current prices, offers, review IDs and links from that session's own source. Check for exceptions such as per-child charges or absent galleries.
2. Treat each entry independently. The service explains what the experience feels like. Pricing helps visitors choose and ask about a package. The gallery shows the work and makes it easy to enquire about a specific photo. Give each page a short path to the other available pages and WhatsApp.
3. Reuse the components that fit. Put differences in the session config and HE/RU dictionaries. Keep the existing layout where it serves this audience. Review one change at a time.
4. Run `npm run verify:session -- intimate` with the target ID substituted. Use `--built` after an unchanged build. Read failures only. Check crops manually. Record the result and next step in the session's status row.

## Fresh conversation prompt

> Upgrade **[session]** in a new branch following the public session playbook. Read its status row first. Work on **[phase or specific change]** in Hebrew and Russian. Preserve published terms and URLs. Reuse the shared components. Run scoped checks and report only decisions, failures and verification limits. Leave production unchanged.

For an interrupted task, replace the phase with the recorded next step. Check the current branch and diff before editing. Avoid re-auditing completed work.
