import he from '../i18n/couples/packages.he.json';
import ru from '../i18n/couples/packages.ru.json';
import { translatedRoutes } from '../i18n/routes';
import { buildPackages } from './session-packages';
import { session } from './sessions/couples';
import type { PhotoshootJourney, PhotoshootService } from './photoshoots';

export const couplesLinks = {
  service: translatedRoutes.couplesService,
  pricing: translatedRoutes.couplesPricing,
  gallery: translatedRoutes.couplesGallery,
};
export const couplesWhatsApp = (message = 'היי יוליה, נשמח לשמוע על צילומי זוגיות ולבדוק תאריך שמתאים לנו.') =>
  `https://wa.me/972525836940?text=${encodeURIComponent(message)}`;

export const couplesPackageFacts = session.packages;

function offers(copy: typeof he, whatsapp: (message: string) => string) {
  const { packages, cards } = buildPackages(session, copy, whatsapp);
  // The published minimum wording is also consumed by the booking system.
  return {
    packages: packages.map((p, i) => ({
      ...p,
      shortFit: copy.packages[session.packages[i].id].shortFit,
      photos: copy.labels.minimum.replace('{0}', p.photos),
    })),
    cards,
  };
}
export const { packages: couplesPackages, cards: couplesPricingCards } = offers(he, couplesWhatsApp);
export const couplesJourney: PhotoshootJourney = {
  label: 'עוד על צילומי זוגיות',
  links: [
    { id: 'service', href: couplesLinks.service, label: 'איך נראה הסשן' },
    { id: 'pricing', href: couplesLinks.pricing, label: 'מחירון וחבילות' },
    { id: 'gallery', href: couplesLinks.gallery, label: 'גלריית הזוגיות' },
  ],
  contact: {
    title: 'איך אתם אוהבים לבלות יחד?',
    description:
      'ספרו לי לאן אתם יוצאים כשיש לכם שעה פנויה יחד. משם נבחר מקום לצילומים. אפשר לכתוב גם לפני שבוחרים חבילה.',
    action: {
      text: 'לשאלות ובדיקת תאריך בוואטסאפ',
      href: couplesWhatsApp(),
      target: '_blank',
      icon: 'tabler:brand-whatsapp',
      'data-lead-source': 'couples-bottom-cta',
    },
    phone: { href: 'tel:+972525836940', label: 'מעדיפים לדבר? 052-5836940' },
  },
};
export const couplesService: PhotoshootService = {
  name: 'צילום זוגיות טבעי בחולון ובמרכז',
  serviceType: 'צילומי זוגיות',
  url: couplesLinks.service,
  areaServed: ['חולון', 'מרכז הארץ'],
  offers: couplesPackages.map((p) => ({
    name: p.title,
    price: p.price,
    description:
      `${p.photos} תמונות בעריכה מלאה, הכוונה וגלריה דיגיטלית להורדה. משך משוער: ${p.duration}. מקום הצילום ועלויות לוקיישן, אם נדרשות, בתיאום מראש. ${p.extra}`.trim(),
    url: `${couplesLinks.pricing}#${p.id}`,
  })),
};
export const couplesFacts = [
  { label: 'מי מצלמת ואיפה?', value: 'יוליה קורנסקי · חולון ומרכז הארץ. בים, בטבע, בעיר או בסטודיו בתיאום.' },
  {
    label: 'כמה עולה סשן זוגי?',
    value: `חבילות ב־${couplesPackages.map((p) => p.price).join(', ')} ש״ח, כולל הכוונה ועריכה מלאה.`,
  },
  { label: 'צריך ניסיון מול המצלמה?', value: 'לא. נתחיל בהליכה, בשיחה ובפעולות פשוטות יחד, עם הכוונה לאורך הצילום.' },
  { label: 'מתי מקבלים תמונות?', value: 'עד 14 ימי עסקים מיום הצילום, בגלריה דיגיטלית באיכות גבוהה להורדה.' },
];

/** Localized presentation shares package IDs and prices with the Hebrew site. */
export function getCouples(locale: import('~/i18n/routes').Locale) {
  if (locale === 'he')
    return {
      packages: couplesPackages,
      cards: couplesPricingCards,
      journey: couplesJourney,
      service: couplesService,
      whatsapp: couplesWhatsApp,
      facts: couplesFacts,
    };
  const whatsapp = (message = 'Здравствуйте, Юлия! Хотим узнать о фотосессии для пары и свободных датах.') =>
    couplesWhatsApp(message);
  const { packages, cards } = offers(ru, whatsapp);
  const journey: PhotoshootJourney = {
    label: 'Подробнее о фотосессии для пары',
    links: [
      { id: 'service', href: '/ru' + couplesLinks.service, label: 'Как проходит съёмка' },
      { id: 'pricing', href: '/ru' + couplesLinks.pricing, label: 'Цены и пакеты' },
      { id: 'gallery', href: '/ru' + couplesLinks.gallery, label: 'Галерея' },
    ],
    contact: {
      title: 'Как вы любите проводить время вдвоём?',
      description:
        'Расскажите, куда вы обычно идёте, когда есть свободный час на двоих. Это поможет выбрать место для съёмки. Пакет можно обсудить позже.',
      action: {
        text: 'Задать вопрос и узнать даты в WhatsApp',
        href: whatsapp(),
        target: '_blank',
        icon: 'tabler:brand-whatsapp',
        'data-lead-source': 'couples-bottom-cta',
      },
      phone: { href: couplesJourney.contact.phone.href, label: 'Удобнее позвонить? 052-5836940' },
    },
  };
  const service: PhotoshootService = {
    name: 'Естественная фотосессия для пары в Холоне и центре Израиля',
    serviceType: 'Фотосессия для пары',
    url: '/ru' + couplesLinks.service,
    areaServed: ['Холон', 'Центр Израиля'],
    offers: packages.map((p) => ({
      name: p.title,
      price: p.price,
      description:
        `${p.photos} фотографий в полной обработке, помощь с позированием и онлайн-галерея для скачивания. Примерная продолжительность: ${p.duration}. Место съёмки и возможная оплата локации согласовываются заранее. ${p.extra}`.trim(),
      url: `/ru${couplesLinks.pricing}#${p.id}`,
    })),
  };
  const facts = [
    {
      label: 'Кто фотографирует и где?',
      value: 'Юлия Коренская · Холон и центр Израиля. У моря, на природе, в городе или в студии по договорённости.',
    },
    {
      label: 'Сколько стоит съёмка для пары?',
      value: `Пакеты за ${packages.map((p) => p.price).join(', ')} ₪, включая помощь с позированием и полную обработку.`,
    },
    {
      label: 'Нужен опыт перед камерой?',
      value:
        'Нет. Начнём с прогулки, разговора и простых действий вдвоём. Я буду подсказывать на протяжении всей съёмки.',
    },
    {
      label: 'Когда будут готовы фотографии?',
      value: 'В течение 14 рабочих дней после съёмки, в онлайн-галерее для скачивания в высоком качестве.',
    },
  ];
  return { packages, cards, journey, service, whatsapp, facts };
}
