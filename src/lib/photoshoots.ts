import type { CallToAction } from '~/types';

export interface PhotoshootPackage {
  id: string;
  title: string;
  price: number;
  duration: string;
  photos: string;
  fit: string;
  extra: string;
}

export interface PhotoshootJourney {
  label: string;
  links: Array<{ id: string; href: string; label: string }>;
  contact: {
    title: string;
    description: string;
    action: CallToAction;
    phone: { href: string; label: string };
  };
}

export interface PhotoshootService {
  name: string;
  serviceType: string;
  url: string;
  areaServed: string[];
  offers: Array<{ name: string; price: number; description: string; url: string }>;
}

/** Only opt into features supported by the session. A gallery is optional. */
export interface SessionConfig {
  id: string;
  priceKey: keyof typeof import('./pricing').PRICES;
  packages: readonly {
    id: string;
    tier: number;
    minutes: number;
    photosFrom: number;
    photosTo: number;
  }[];
  recommendedPackage?: string;
  reviewer?: keyof typeof import('../i18n/client-reviews').clientReviews;
  photographer?: boolean;
  packageComparison?: boolean;
  partnerSharing?: boolean;
  publicationNote?: boolean;
  gallery?: { invitationAfter?: number; photoEnquiries?: boolean };
  photos?: { service: readonly (string | number)[]; pricing: readonly (string | number)[] };
}
