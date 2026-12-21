# Reusing photoshoot sections

Keep photoshoot-specific wording, links, package data and schema offers in `src/lib/<photoshoot>.ts`. Shared input types live in `src/lib/photoshoots.ts`; pregnancy is the working example.

- `Journey`: takes a `journey` configuration, the current link ID and optional `cta`. Supplies cross-page navigation and the contact section.
- `ServiceSchema`: takes service details and offers; resolves URLs against the configured site.
- `Gallery`: takes an ordered array of `{ image: ImageMetadata, alt: string }`. Load and validate the image manifest in the photoshoot data module. Each instance manages its own lightbox and cleanup.
- `ImageSection`: takes an image, alt text and `imageFirst`; write rich page-specific content in its default slot.

Use `ui/PricingCards.astro` inside an existing section, or `widgets/Pricing.astro` for a heading and wrapper. Both render `Price` entries in the supplied order. Use `highlight` for edited photo quantities, `period` for duration, `subtitle` for whom the package suits and `description` for tier-specific extras. Keep shared inclusions and fees in the localized `inclusions` and `fees` props. Preserve the featured package with `hasRibbon` and `ribbonTitle`. When a page has three unique showcase images, move them into `photos` in display order and set crop positions with `focus`. Otherwise omit both props.

The existing HeroText, FAQs, Steps and Breadcrumbs components remain available for page composition. Keep editorial prose in pages; do not duplicate layout, lightbox or schema logic for each photoshoot.

Feminine is a second working example: `src/lib/feminine.ts` supplies the same shared components, and `src/lib/feminine-gallery.ts` explicitly selects assets from `src/assets/feminine_gallery` with visually checked descriptions. Reuse these source images across pages rather than copying binaries. Keep gallery wording accurate to the images available, and add new gallery routes to both header and footer navigation. Preserve published prices and booking terms when adapting a session type.

- `SessionFacts`: accepts a title and `{ label, value }[]` for a visible, semantic summary of verified service facts. Keep the values in the session data module and derive prices from package data.
- After a production build, run `python3 scripts/audit-photoshoot-seo.py pricing/<type> services/<service-slug> gallery/<type>` to check generated canonical URLs, indexing, headings, schemas, offer anchors, images and sitemap entries.

For balanced gallery previews, pass `layout: 'grid'` with four images to `Gallery`. It uses equal-height tiles in two columns on mobile and four on desktop; its default masonry layout remains available for full galleries. Keep preview selections separate from full gallery selections when their image counts differ.
