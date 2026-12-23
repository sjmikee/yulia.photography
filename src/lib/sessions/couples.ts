import type { SessionConfig } from '../photoshoots';

export const session = {
  id: 'couples',
  priceKey: 'זוגיות',
  packages: [
    { id: 'basic', tier: 1, minutes: 45, photosFrom: 30, photosTo: 40 },
    { id: 'classic', tier: 2, minutes: 90, photosFrom: 40, photosTo: 50 },
    { id: 'premium', tier: 3, minutes: 120, photosFrom: 50, photosTo: 70 },
  ],
  recommendedPackage: 'classic',
  reviewer: 'iryna',
  photographer: true,
  packageComparison: true,
  partnerSharing: true,
  gallery: { invitationAfter: 8, photoEnquiries: true },
  photos: { service: [20, 4, 19, 21, 11, 6], pricing: [3, 18, 10] },
} as const satisfies SessionConfig;
