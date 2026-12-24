import he from '../i18n/pregnancy/packages.he.json';
import ru from '../i18n/pregnancy/packages.ru.json';
import { translatedRoutes, type Locale } from '../i18n/routes';
import { buildPackages } from './session-packages';
import { session } from './sessions/pregnancy';
import type { PhotoshootJourney, PhotoshootService } from './photoshoots';

export const pregnancyLinks = {
  service: translatedRoutes.pregnancyService,
  pricing: translatedRoutes.pregnancyPricing,
  gallery: translatedRoutes.pregnancyGallery,
};

export const pregnancyWhatsApp = (
  message = 'היי יוליה, אני מתעניינת בצילומי הריון. אפשר לדבר על הסגנון ועל תאריך שמתאים לי?'
) => `https://wa.me/972525836940?text=${encodeURIComponent(message)}`;

export const pregnancyChildSupplement = 100;
export const pregnancyPackageFacts = session.packages;

function offers(copy: typeof he, whatsapp: (message: string) => string) {
  const { packages, cards } = buildPackages(session, copy, whatsapp);
  return {
    packages: packages.map((pkg, i) => ({
      ...pkg,
      shortFit: copy.packages[session.packages[i].id].shortFit,
      // Preserve the published minimum wording, also used by the CRM.
      photos: copy.labels.minimum.replace('{0}', pkg.photos),
      range: pkg.photos,
    })),
    // Existing package enquiries are attributed to the content placement.
    cards: cards.map((card) => ({
      ...card,
      callToAction: { ...card.callToAction, 'data-lead-source': 'content' },
    })),
  };
}
export const { packages: pregnancyPackages, cards: pregnancyPricingCards } = offers(he, pregnancyWhatsApp);
export const pregnancyJourney: PhotoshootJourney = {
  label: 'עוד על צילומי הריון',
  links: [
    { id: 'service', href: pregnancyLinks.service, label: 'איך נראה הסשן' },
    { id: 'pricing', href: pregnancyLinks.pricing + '#packages', label: 'מחירון וחבילות' },
    { id: 'gallery', href: pregnancyLinks.gallery, label: 'גלריית צילומי הריון' },
  ],
  contact: {
    title: 'איך היית רוצה להצטלם?',
    description:
      'ספרי לי באיזה שבוע את ומה יעזור לך להרגיש בנוח. גם אם את עדיין מתלבטת מה ללבוש או אם להגיע לבד, נחשוב על זה יחד.',
    action: {
      text: 'לכתוב ליוליה בוואטסאפ',
      href: pregnancyWhatsApp(),
      target: '_blank',
      icon: 'tabler:brand-whatsapp',
    },
    phone: { href: 'tel:+972525836940', label: 'מעדיפה לדבר? 052-5836940' },
  },
};
export const pregnancyService: PhotoshootService = {
  name: 'צילומי הריון בטבע ובים בחולון ובמרכז',
  serviceType: 'צילומי הריון',
  url: pregnancyLinks.service,
  areaServed: ['חולון', 'מרכז הארץ'],
  offers: pregnancyPackages.map((p) => ({
    name: p.title,
    price: p.price,
    description: `${p.photos} תמונות בעריכה מלאה וגלריה דיגיטלית בצילומי חוץ. משך צילום משוער: ${p.duration}. ילדים וסטודיו בתוספת תשלום.`,
    url: `${pregnancyLinks.pricing}#${p.id}`,
  })),
};

/** Localized presentation shares the existing numeric prices and package IDs. */
export function getPregnancy(locale: Locale) {
  if (locale === 'he')
    return {
      packages: pregnancyPackages,
      journey: pregnancyJourney,
      service: pregnancyService,
      whatsapp: pregnancyWhatsApp,
      cards: pregnancyPricingCards,
    };
  const whatsapp = (message = 'Здравствуйте, Юлия! Хочу обсудить стиль и дату фотосессии беременности.') =>
    pregnancyWhatsApp(message);
  const { packages, cards } = offers(ru, whatsapp);
  const journey: PhotoshootJourney = {
    label: 'Подробнее о съёмке беременности',
    links: [
      { id: 'service', href: '/ru' + pregnancyLinks.service, label: 'Как проходит съёмка' },
      { id: 'pricing', href: '/ru' + pregnancyLinks.pricing + '#packages', label: 'Цены и пакеты' },
      { id: 'gallery', href: '/ru' + pregnancyLinks.gallery, label: 'Галерея' },
    ],
    contact: {
      title: 'Какими вы представляете свои фотографии?',
      description:
        'Расскажите, какой у вас срок и что поможет вам чувствовать себя свободнее. Если пока не решили, что надеть и с кем прийти, давайте подумаем вместе.',
      action: { text: 'Написать Юлии в WhatsApp', href: whatsapp(), target: '_blank', icon: 'tabler:brand-whatsapp' },
      phone: { href: pregnancyJourney.contact.phone.href, label: 'Удобнее позвонить? 052-5836940' },
    },
  };
  const service: PhotoshootService = {
    name: 'Фотосессия беременности на природе и у моря в Холоне и центре Израиля',
    serviceType: 'Фотосессия беременности',
    url: '/ru' + pregnancyLinks.service,
    areaServed: ['Холон', 'Центр Израиля'],
    offers: packages.map((p) => ({
      name: p.title,
      price: p.price,
      description: `${p.photos} фотографий в полной обработке и онлайн-галерея. Съёмка на природе, примерная продолжительность: ${p.duration}. Дети и студия - за дополнительную плату.`,
      url: `/ru${pregnancyLinks.pricing}#${p.id}`,
    })),
  };
  return { packages, cards, journey, service, whatsapp };
}
