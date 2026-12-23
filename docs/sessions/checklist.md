# Verification

From the repository root with the project's supported Node version, run `npm ci` and `npx playwright install chromium` once after checkout. An existing browser binary can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

```sh
# Replace pregnancy with the current session ID.
npm run verify:session -- pregnancy
# For shared changes, check both references on the same build.
npm run verify:session -- couples --built
npm run verify:session -- intimate --built
```

The first command builds locally and checks the selected public pages. The two reference checks reuse **unchanged** output in `dist/client`. Playwright intercepts requests locally. No WhatsApp messages, real shares or analytics events are sent. The optional `--session-only` flag skips destinations outside the selected routes in a partial build. Run without it for a complete link check.

- Baseline checks cover registered HE/RU pages, headings and metadata, language alternates, local links, visible image loading, floating WhatsApp and horizontal overflow. Layout widths are 320, 390, 768, 900, 1024, 1250 and 1440. Image checks use a 3x phone and a 2x desktop.
- Configured sessions add dictionary and placeholder parity, offer data, recommendations, package drafts, shared sections, filename duplicates, image choices, and enabled sharing and gallery interactions. The resolution check targets the portrait and story grid. A baseline pass does not establish migration parity.
- On a complete build, run `node --test tests/{i18n-built,search-previews-built,pricing-packages,editorial-photos,session-package-photos,contact-tracking}.test.mjs` and `npm run check`. Record missing routes, sitemap or placeholder assets as verification limits when working with a partial checkout.

## First visit on a phone

1. Open each page directly in both languages. Check that the first screen identifies the session and makes its next step easy to find. Read the Russian labels on a narrow screen and check Hebrew number order.
2. For tiered sessions, follow the starting price to `#packages`, tap each comparison row and check the target card, fees and prefilled enquiry. Confirm the floating controls leave the button tappable, including on a short phone. Switch languages on the selected package.
3. Where available, open a service photo and the same gallery photo. Check the draft links to that exact image. Step across the invitation in the viewer and verify that the draft updates. Inspect drafts without sending them.

Human review still covers natural language, privacy meaning, emotional fit, cropped faces and hands, hover/focus, legibility on photos and actual social previews. Compare the changed area at phone and desktop sizes. Capture only relevant differences. A successful build alone does not establish visual parity.
