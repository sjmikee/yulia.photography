import type { SessionConfig } from '../photoshoots';

export const session = {
  id: 'feminine',
  priceKey: 'נשיות',
  packages: [
    { id: 'basic', tier: 1, minutes: 45, photosFrom: 20, photosTo: 25 },
    { id: 'classic', tier: 2, minutes: 90, photosFrom: 25, photosTo: 35 },
    { id: 'premium', tier: 3, minutes: 120, photosFrom: 35, photosTo: 45 },
  ],
  recommendedPackage: 'classic',
  reviewer: 'hila',
  photographer: true,
  packageComparison: true,
  publicationNote: true,
  gallery: { invitationAfter: 8, photoEnquiries: true },
  photos: { service: [1, 11, 9, 16, 5], pricing: [3, 15, 4, 12] },
} as const satisfies SessionConfig;
