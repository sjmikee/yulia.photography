# Building a session

Use the existing page wrappers in `src/pages`. Keep composition in `src/components/pages/<id>`. The following paths are relative to `src/`.

1. Add a plain data export named `session` to `lib/sessions/<id>.ts` using `as const satisfies SessionConfig` from `lib/photoshoots.ts`. Use only type imports in this file so the Node verifier can read it without Astro. See `lib/sessions/intimate.ts` for the small reference. Match the ID to the route prefix in `i18n/routes.ts`. No gallery route means omit the gallery feature.
2. Keep locale-specific decisions in a small adapter such as `components/pages/intimate/presentation.ts`. Pass localized props into the selected sections. Flags are inputs to page composition. The config alone does not generate routes or inject sections.
3. Use `i18n/session-messages.ts` for flat HE/RU dictionaries. For tiered packages, pass ID-keyed localized copy, the config and the session's WhatsApp function to `buildPackages` in `lib/session-packages.ts`. It reads `PRICES` and produces ascending packages and premium-first cards. Use that same data for comparisons, starting prices and schema. Keep bespoke pricing models in their own adapter.

## Reuse map

Components live in `components/photoshoots/` unless noted.

| Need                | Component or helper                  | Input                                                                                                                 |
| ------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Introduce Yulia     | Photographer                         | Localized byline and introduction                                                                                     |
| Explain publication | PublicationNote                      | Summary, label and localized details URL. Optional slot for gallery editing note                                      |
| Share a session     | PartnerShare                         | Localized clean service path, title, description, action and copy feedback                                            |
| Compare packages    | PackageComparison                    | Accessible label and premium-first rows with stable IDs. Put inside `#packages` beside `components/ui/PricingCards`   |
| Show pricing        | PricingHero, PricingCards            | Images, cards, inclusions and fees. Use the optional targetNote slot for direct package links                         |
| Navigate            | Journey, SessionFacts, ServiceSchema | Current page and links, factual answers, localized offers                                                             |
| Show evidence       | ClientReview, ReviewJumpLink         | Approved reviewer key from `i18n/client-reviews.ts`                                                                   |
| Invite mid-gallery  | GalleryInvitation                    | Place in Gallery's interlude slot, set breakAfter on Gallery, pass localized links and tracking source                |
| Ask about a photo   | `lib/session-gallery.ts`             | Call withPhotoEnquiries with stable IDs, localized gallery URL, label, message formatter, source and WhatsApp builder |

Keep existing lead-source values stable. Register the session's links and locale adapter once in `lib/session-routes.ts` for the floating WhatsApp button and language switch. Test the smallest edit on the reference session before changing a shared default.
