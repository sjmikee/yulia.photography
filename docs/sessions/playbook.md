# One session at a time

Start with [status](status.md). Work on a feature branch. Preserve existing public URLs, language alternates, tracking placements, business terms and search titles unless the task explicitly changes them. Keep private client management out of scope.

| Current task                         | Open next                   |
| ------------------------------------ | --------------------------- |
| Layout, optional features, migration | [Components](components.md) |
| Copy, prices, SEO, translation       | [Content](content.md)       |
| Gallery or crops                     | [Images](images.md)         |
| Test or hand off                     | [Checklist](checklist.md)   |

## What carries over

Use [regular couples](../../src/components/pages/couples/) as the default for mobile layout and tiered pricing. Open the matching page for the current task. Use [intimate couples](../../src/components/pages/intimate/) for publication and privacy patterns when the session requires them.

Before writing, identify who arrives from Google, what might make them hesitate and what they would want to do next. Tailor the story, photographs, proof, section order and calls to action to that audience. For example, a parent might need to know how breaks work, while someone booking portraits might need help choosing a look. Use the session’s actual terms.

| Entry page | Reuse on mobile                                                                                                                                                 | Adapt for the visitor                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Service    | Compact hero photo, Yulia and area, one clear promise, starting price linking to pricing `#packages`, gallery shortcut if available and a quieter WhatsApp link | Address the main concern with a concrete example. Select a relevant full review and a short photo sequence. |
| Pricing    | Starting price, compare and WhatsApp actions, gallery link if available, premium-first comparison and cards, shared inclusions and booking terms                | Explain who each option suits and how extra time helps. Give each package its own localized enquiry.        |
| Gallery    | Short heading, price and service links, photos early, an invitation between groups and a clear next step after the last image                                   | Lead and close with the experience being sold. Invite visitors to ask about a specific photograph.          |

## New migration

1. Pick one session ID. Find its existing routes in `src/i18n/routes.ts`. Capture the current prices, offers, review IDs and links from that session's own source. Check for exceptions such as per-child charges or absent galleries.
2. Sketch the first screen for each entry page. Check that a new visitor can find the price, relevant examples and a way to contact Yulia without visiting the homepage first.
3. Reuse the shared components. Put differences in the session config and HE/RU dictionaries. Enable partner sharing, publication notes and galleries only where they serve the audience and have valid destinations.
4. Run `npm run verify:session -- <id>` with the target ID. Follow the [checklist](checklist.md) for shared changes. Use `--built` after an unchanged build. Read failures only. Check crops manually. Record the result and next step in the session's status row.

## Fresh conversation prompt

> Upgrade **[session]** in a new branch following the public session playbook. Read its status row first. Work on **[phase or specific change]** in Hebrew and Russian. Use the regular couples mobile layout and pricing format. Tailor the story, photos and calls to action to **[audience and main concern]**. Preserve published terms, SEO, tracking and URLs. Reuse the shared components. Run scoped checks and report only decisions, failures and verification limits. Leave production unchanged.

For an interrupted task, replace the phase with the recorded next step. Check the current branch and diff before editing. Avoid re-auditing completed work.
