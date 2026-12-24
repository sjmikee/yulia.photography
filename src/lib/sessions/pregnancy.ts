import type { SessionConfig } from '../photoshoots';

export const session = {
  id: 'pregnancy',
  priceKey: 'הריון',
  packages: [
    { id: 'basic', tier: 1, minutes: 45, photosFrom: 30, photosTo: 40 },
    { id: 'classic', tier: 2, minutes: 90, photosFrom: 40, photosTo: 50 },
    { id: 'premium', tier: 3, minutes: 120, photosFrom: 50, photosTo: 70 },
  ],
  recommendedPackage: 'classic',
  reviewer: 'zehava',
  photographer: true,
  packageComparison: true,
  gallery: { invitationAfter: 8, photoEnquiries: true },
  photos: { service: [6, 16, 14, 7, 15], pricing: [3, 25, 8, 11] },
} as const satisfies SessionConfig;
