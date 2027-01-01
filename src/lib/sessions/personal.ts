import type { SessionConfig } from '../photoshoots';

export const session = {
  id: 'personal',
  priceKey: 'בוק-אישי',
  packages: [
    { id: 'basic', tier: 1, minutes: 45, photosFrom: 30, photosTo: 40 },
    { id: 'classic', tier: 2, minutes: 90, photosFrom: 40, photosTo: 50 },
    { id: 'premium', tier: 3, minutes: 120, photosFrom: 50, photosTo: 70 },
  ],
  recommendedPackage: 'classic',
  reviewer: 'ira',
  photographer: true,
  packageComparison: true,
  gallery: { invitationAfter: 8, photoEnquiries: true },
  photos: { service: [1, 2, 3, 20, 5, 8], pricing: [7, 6, 15, 18] },
} as const satisfies SessionConfig;
