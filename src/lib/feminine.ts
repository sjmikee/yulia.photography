import he from '../i18n/feminine/packages.he.json';
import ru from '../i18n/feminine/packages.ru.json';
import { translatedRoutes, type Locale } from '../i18n/routes';
import { buildPackages } from './session-packages';
import { session } from './sessions/feminine';
import type { PhotoshootJourney, PhotoshootService } from './photoshoots';

export const feminineLinks = {
  service: translatedRoutes.feminineService,
  pricing: translatedRoutes.femininePricing,
  gallery: translatedRoutes.feminineGallery,
};

export const feminineWhatsApp = (message = 'היי יוליה, בא לי לעשות צילומי נשיות בשביל עצמי. אפשר לדבר על זה?') =>
  `https://wa.me/972525836940?text=${encodeURIComponent(message)}`;

export const femininePackageFacts = session.packages;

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
export const { packages: femininePackages, cards: femininePricingCards } = offers(he, feminineWhatsApp);
export const feminineJourney: PhotoshootJourney = {
  label: 'עוד על צילומי נשיות',
  links: [
    { id: 'service', href: feminineLinks.service, label: 'איך נראה הסשן' },
    { id: 'pricing', href: feminineLinks.pricing + '#packages', label: 'מחירון וחבילות' },
    { id: 'gallery', href: feminineLinks.gallery, label: 'גלריית צילומי נשיות' },
  ],
  contact: {
    title: 'איך בא לך לראות את עצמך?',
    description:
      'אולי כבר דמיינת את התמונה. ואולי כל מה שאת יודעת זה שבא לך להרגיש יפה ולעשות משהו בשביל עצמך. אפשר להתחיל בדיוק משם.',
    action: {
      text: 'לכתוב ליוליה בוואטסאפ',
      href: feminineWhatsApp(),
      target: '_blank',
      icon: 'tabler:brand-whatsapp',
    },
    phone: { href: 'tel:+972525836940', label: 'מעדיפה לדבר? 052-5836940' },
  },
};
export const feminineService: PhotoshootService = {
  name: 'צילומי נשיות ובודואר בחולון ובמרכז',
  serviceType: 'צילומי נשיות',
  url: feminineLinks.service,
  areaServed: ['חולון', 'מרכז הארץ'],
  offers: femininePackages.map((p) => ({
    name: p.title,
    price: p.price,
    description: `${p.photos} תמונות בעריכה מלאה וגלריה דיגיטלית בצילומי חוץ. משך צילום משוער: ${p.duration}. סטודיו בתוספת תשלום.`,
    url: `${feminineLinks.pricing}#${p.id}`,
  })),
};

export const feminineFacts = [
  { label: 'מי מצלמת ואיפה?', value: 'יוליה קורנסקי · צילומי נשיות ובודואר בחולון ובמרכז הארץ.' },
  {
    label: 'כמה עולה הסשן?',
    value: `חבילות צילומי חוץ החל מ־${femininePackages[0].price} ש״ח. סטודיו בתוספת תשלום ובתיאום מראש.`,
  },
  { label: 'מה מקבלים?', value: 'הכוונה לפני הצילום ובמהלכו, תמונות בעריכה מלאה לפי החבילה וגלריה דיגיטלית להורדה.' },
  { label: 'מתי התמונות מגיעות?', value: 'עד 14 ימי עסקים מיום הצילום.' },
];

/** Localized presentation shares the existing numeric prices and package IDs. */
export function getFeminine(locale: Locale) {
  if (locale === 'he')
    return {
      packages: femininePackages,
      journey: feminineJourney,
      service: feminineService,
      whatsapp: feminineWhatsApp,
      cards: femininePricingCards,
      facts: feminineFacts,
    };
  const whatsapp = (
    message = 'Здравствуйте, Юлия! Хочу устроить себе женскую фотосессию. Можем обсудить, какой она будет?'
  ) => feminineWhatsApp(message);
  const { packages, cards } = offers(ru, whatsapp);
  const journey: PhotoshootJourney = {
    label: 'Подробнее о женской и будуарной съёмке',
    links: [
      { id: 'service', href: '/ru' + feminineLinks.service, label: 'Как проходит съёмка' },
      { id: 'pricing', href: '/ru' + feminineLinks.pricing + '#packages', label: 'Цены и пакеты' },
      { id: 'gallery', href: '/ru' + feminineLinks.gallery, label: 'Галерея' },
    ],
    contact: {
      title: 'Какой вы хотите увидеть себя на фотографиях?',
      description:
        'Может, вы уже представляете этот портрет. А может, пока просто хочется почувствовать себя красивой и сделать что-то для себя. Давайте поговорим.',
      action: { text: 'Написать Юлии в WhatsApp', href: whatsapp(), target: '_blank', icon: 'tabler:brand-whatsapp' },
      phone: { href: feminineJourney.contact.phone.href, label: 'Удобнее позвонить? 052-5836940' },
    },
  };
  const service: PhotoshootService = {
    name: 'Женская и будуарная фотосессия в Холоне и центре Израиля',
    serviceType: 'Женская и будуарная фотосессия',
    url: '/ru' + feminineLinks.service,
    areaServed: ['Холон', 'Центр Израиля'],
    offers: packages.map((p) => ({
      name: p.title,
      price: p.price,
      description: `${p.photos} фотографий в полной обработке и онлайн-галерея. Съёмка на природе, примерная продолжительность: ${p.duration}. Студия — за дополнительную плату.`,
      url: `/ru${feminineLinks.pricing}#${p.id}`,
    })),
  };
  const facts = [
    {
      label: 'Кто фотографирует и где?',
      value: 'Юлия Коренская · женская и будуарная съёмка в Холоне и центре Израиля.',
    },
    {
      label: 'Сколько стоит съёмка?',
      value: `Пакеты съёмки на улице от ${packages[0].price} ₪. Студия — за дополнительную плату и по предварительной договорённости.`,
    },
    {
      label: 'Что вы получите?',
      value:
        'Подготовку и помощь во время съёмки, фотографии в полной обработке по выбранному пакету и онлайн-галерею для скачивания.',
    },
    { label: 'Когда будут готовы фотографии?', value: 'В течение 14 рабочих дней после съёмки.' },
  ];
  return { packages, cards, journey, service, whatsapp, facts };
}
