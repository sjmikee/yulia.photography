# Photography checks

- Select reviewed exports by stable filename or ID. Keep originals untouched. Check the final crop and focal point at phone and desktop sizes. Use different editorial photos for service and pricing. They can also appear in the full gallery. Keep the same selections in both languages.
- Reuse Photographer for the circular portrait. The visible 64px circle uses a square crop at 128, 192 or 256 pixels. Resizing only a landscape image's width can leave too little height.
- Use Gallery's story layout for varied rows. Keep the eager first row sized before layout. Lazy rows use automatic sizes with a fallback. A full-width closing photo needs up to 2400 pixels at 2x. Check the browser-selected resource against the displayed width multiplied by screen density. For cover crops, also check the height.
- The viewer uses optimized exports. Keep stable photo IDs when reordering. Invitations must stay out of the slide count. Never include identifying client information in filenames, alt text or enquiry drafts.
- Preserve the reviewed intimate selection in `src/lib/intimate-gallery.ts`, the original-file exclusion in `astro.config.ts` and metadata checks in `tests/i18n-built.test.mjs`. Check Open Graph previews separately from page heroes.
