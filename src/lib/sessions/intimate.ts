import type { SessionConfig } from '../photoshoots';

// Keep this plain data. The verifier reads it without loading Astro or the photo library.
export const session = {
  id: 'intimate',
  priceKey: 'זוגיות-אינטימי',
  packages: [
    { id: 'basic', tier: 1, minutes: 45, photosFrom: 15, photosTo: 20 },
    { id: 'classic', tier: 2, minutes: 90, photosFrom: 20, photosTo: 35 },
    { id: 'premium', tier: 3, minutes: 120, photosFrom: 35, photosTo: 50 },
  ],
  recommendedPackage: 'classic',
  reviewer: 'lili',
  photographer: true,
  packageComparison: true,
  partnerSharing: true,
  publicationNote: true,
  gallery: { invitationAfter: 8, photoEnquiries: true },
  photos: { service: [9, 17, 7], pricing: [8, 4, 16, 19] },
} as const satisfies SessionConfig;
