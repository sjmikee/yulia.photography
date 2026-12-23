# Verification

From the repository root with the project's supported Node version, run `npm ci` and `npx playwright install chromium` once after checkout. An existing browser binary can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

```sh
npm run verify:session -- intimate
npm run verify:session -- intimate --built
```

The first command builds locally and checks the selected public pages. The second reuses **unchanged** output in `dist/client`. Playwright intercepts requests locally. No WhatsApp messages, real shares or analytics events are sent. The optional `--session-only` flag skips destinations outside the selected routes in a partial build. Run without it for a complete link check.

- Baseline checks cover registered HE/RU pages, headings and metadata, language alternates, local links, visible image loading, floating WhatsApp and horizontal overflow. Layout widths are 320, 390, 768, 900, 1024, 1250 and 1440. Image checks use a 3x phone and a 2x desktop.
- Configured sessions add dictionary and placeholder parity, offer data, recommendations, package drafts, shared sections, filename duplicates, image choices, and enabled sharing and gallery interactions. The resolution check targets the portrait and story grid. A baseline pass does not establish migration parity.
- For a shared change, repeat the reference check with `--built` and run `node --test tests/i18n-built.test.mjs` on a complete build. Run the project's Astro, lint and formatting checks before handoff.

Human review still covers natural language, privacy meaning, emotional fit, cropped faces and hands, hover/focus, legibility on photos and actual social previews. Compare the changed area at phone and desktop sizes. Capture only relevant differences. A successful build alone does not establish visual parity.
