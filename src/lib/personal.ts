import he from '../i18n/personal/packages.he.json';
import ru from '../i18n/personal/packages.ru.json';
import { translatedRoutes, translatedPath, type Locale } from '../i18n/routes';
import { buildPackages } from './session-packages';
import { session } from './sessions/personal';
import type { PhotoshootJourney, PhotoshootService } from './photoshoots';

export const personalLinks = {
  service: translatedRoutes.personalService,
  pricing: translatedRoutes.personalPricing,
  gallery: translatedRoutes.personalGallery,
};
export const personalPackageFacts = session.packages;

function localize(locale: Locale) {
  const copy = locale === 'he' ? he : ru;
  const link = (path: string) => translatedPath(path, locale) ?? path;
  const whatsapp = (message = copy.question) => `https://wa.me/972525836940?text=${encodeURIComponent(message)}`;
  const { packages: offers, cards } = buildPackages(session, copy, whatsapp);
  const packages = offers.map((pkg, i) => ({
    ...pkg,
    shortFit: copy.packages[session.packages[i].id].shortFit,
  }));
  const journey: PhotoshootJourney = {
    label: copy.journey,
    links: [
      { id: 'service', href: link(personalLinks.service), label: copy.service },
      { id: 'pricing', href: link(personalLinks.pricing) + '#packages', label: copy.pricing },
      { id: 'gallery', href: link(personalLinks.gallery), label: copy.gallery },
    ],
    contact: {
      title: copy.contactTitle,
      description: copy.contactBody,
      action: {
        text: copy.contactAction,
        href: whatsapp(),
        target: '_blank',
        icon: 'tabler:brand-whatsapp',
        'data-lead-source': 'personal-bottom-cta',
      },
      phone: { href: 'tel:+972525836940', label: copy.phone },
    },
  };
  const service: PhotoshootService = {
    name: copy.name,
    serviceType: copy.serviceType,
    url: link(personalLinks.service),
    areaServed: [copy.city, copy.region],
    offers: packages.map((pkg) => ({
      name: pkg.title,
      price: pkg.price,
      description: copy.offer.replace('{0}', pkg.photos).replace('{1}', pkg.duration),
      url: link(personalLinks.pricing) + '#' + pkg.id,
    })),
  };
  return { packages, cards, journey, service, whatsapp };
}

const hebrew = localize('he');
// Keep the existing minimum wording for client records. Public pages show the range.
export const personalPackages = hebrew.packages.map((pkg) => ({ ...pkg, photos: 'לפחות ' + pkg.photos }));
export const {
  cards: personalPricingCards,
  journey: personalJourney,
  service: personalService,
  whatsapp: personalWhatsApp,
} = hebrew;
export function getPersonal(locale: Locale) {
  return locale === 'he' ? hebrew : localize(locale);
}
