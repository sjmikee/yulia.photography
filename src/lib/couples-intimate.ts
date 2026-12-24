import he from '~/i18n/intimate/packages.he.json';
import ru from '~/i18n/intimate/packages.ru.json';
import { buildPackages } from './session-packages';
import type { PhotoshootJourney, PhotoshootService } from './photoshoots';
import { session } from './sessions/intimate';
import { translatedRoutes } from '~/i18n/routes';
export const intimateLinks: Record<'service' | 'pricing' | 'gallery', string> = {
  service: translatedRoutes.intimateService,
  pricing: translatedRoutes.intimatePricing,
  gallery: translatedRoutes.intimateGallery,
};
export const intimateWhatsApp = (
  message = 'היי יוליה, נשמח לשמוע על צילומי זוגיות אינטימיים ולבדוק אם הסשן מתאים לנו.'
) => `https://wa.me/972525836940?text=${encodeURIComponent(message)}`;
export const intimatePackageFacts = session.packages;

export const { packages: intimatePackages, cards: intimatePricingCards } = buildPackages(session, he, intimateWhatsApp);
export const intimateJourney: PhotoshootJourney = {
  label: 'עוד על צילומי זוגיות אינטימיים',
  links: [
    { id: 'service', href: intimateLinks.service, label: 'איך נראה הסשן' },
    { id: 'pricing', href: intimateLinks.pricing, label: 'מחירון וחבילות' },
    { id: 'gallery', href: intimateLinks.gallery, label: 'גלריית צילומי זוגיות אינטימיים' },
  ],
  contact: {
    title: 'אפשר להתחיל רק בשאלה',
    description:
      'לא צריך לבחור חבילה כדי לדבר. כתבו לי מה מסקרן אתכם ומה חשוב לכם לדעת, ונבדוק יחד אם הסשן מתאים לשניכם - בלי התחייבות.',
    action: {
      text: 'לדבר עם יוליה בוואטסאפ',
      href: intimateWhatsApp(),
      target: '_blank',
      icon: 'tabler:brand-whatsapp',
      'data-lead-source': 'intimate-bottom-cta',
    },
    phone: { href: 'tel:+972525836940', label: 'מעדיפים לדבר? 052-5836940' },
  },
};
export const intimateService: PhotoshootService = {
  name: 'צילומי זוגיות אינטימיים וחושניים בחולון ובמרכז',
  serviceType: 'צילומי זוגיות אינטימיים',
  url: intimateLinks.service,
  areaServed: ['חולון', 'מרכז הארץ'],
  offers: intimatePackages.map((p) => ({
    name: p.title,
    price: p.price,
    description: `${p.photos} תמונות בעריכה מלאה, הכוונה וגלריה דיגיטלית פרטית. משך משוער: ${p.duration}. מקום הצילום ועלויות לוקיישן, אם נדרשות, בתיאום מראש.`,
    url: `${intimateLinks.pricing}#${p.id}`,
  })),
};
export const intimateFacts = [
  { label: 'מי מצלמת ואיפה?', value: 'יוליה קורנסקי · חולון ומרכז הארץ. לוקיישן בתיאום אישי.' },
  {
    label: 'כמה עולה הסשן?',
    value: `חבילות ב־${intimatePackages.map((p) => p.price).join(', ')} ש״ח, עם הכוונה ועריכה מלאה.`,
  },
  {
    label: 'צריך ניסיון מול המצלמה?',
    value: 'לא. ההכוונה כלולה בכל חבילה, והסגנון ורמת הקרבה נבחרים יחד איתכם.',
  },
  { label: 'מתי מקבלים תמונות?', value: 'עד 14 ימי עסקים מיום הצילום, בגלריה דיגיטלית פרטית להורדה.' },
];

/** Localized presentation shares package IDs and prices with the Hebrew site. */
export function getIntimate(locale: import('~/i18n/routes').Locale) {
  if (locale === 'he')
    return {
      packages: intimatePackages,
      cards: intimatePricingCards,
      journey: intimateJourney,
      service: intimateService,
      whatsapp: intimateWhatsApp,
      facts: intimateFacts,
    };
  const whatsapp = (
    message = 'Юлия, здравствуйте! Как проходит интимная съёмка для пары? Хотим понять, подойдёт ли она нам.'
  ) => intimateWhatsApp(message);
  const { packages, cards } = buildPackages(session, ru, whatsapp);
  const journey: PhotoshootJourney = {
    label: 'Подробнее об интимной фотосессии для пары',
    links: [
      { id: 'service', href: '/ru' + intimateLinks.service, label: 'Как проходит съёмка' },
      { id: 'pricing', href: '/ru' + intimateLinks.pricing, label: 'Цены и пакеты' },
      { id: 'gallery', href: '/ru' + intimateLinks.gallery, label: 'Галерея интимных съёмок для пар' },
    ],
    contact: {
      title: 'Можно начать с вопроса',
      description: 'Спрашивайте обо всём, что вас волнует. Пакет можно выбрать позже.',
      action: {
        text: 'Написать Юлии в WhatsApp',
        href: whatsapp(),
        target: '_blank',
        icon: 'tabler:brand-whatsapp',
        'data-lead-source': 'intimate-bottom-cta',
      },
      phone: { href: intimateJourney.contact.phone.href, label: 'Удобнее позвонить? 052-5836940' },
    },
  };
  const service: PhotoshootService = {
    name: 'Интимная и чувственная фотосессия для пары в Холоне и центре Израиля',
    serviceType: 'Интимная фотосессия для пары',
    url: '/ru' + intimateLinks.service,
    areaServed: ['Холон', 'Центр Израиля'],
    offers: packages.map((p) => ({
      name: p.title,
      price: p.price,
      description: `${p.photos} фотографий в полной обработке, помощь с позированием и приватная онлайн-галерея для скачивания. Примерная продолжительность: ${p.duration}. Место съёмки и возможная оплата локации согласовываются заранее.`,
      url: `/ru${intimateLinks.pricing}#${p.id}`,
    })),
  };
  const facts = [
    {
      label: 'Кто фотографирует и где?',
      value: 'Юлия Коренская · Холон и центр Израиля. Место съёмки выбираем индивидуально.',
    },
    {
      label: 'Сколько стоит съёмка для пары?',
      value: `Пакеты за ${packages.map((p) => p.price).join(', ')} ₪, включая помощь с позированием и полную обработку.`,
    },
    {
      label: 'Нужен опыт перед камерой?',
      value: 'Нет. Подсказки входят в каждый пакет, а стиль и степень близости выбираем вместе с вами.',
    },
    {
      label: 'Когда будут готовы фотографии?',
      value: 'В течение 14 рабочих дней после съёмки, в приватной онлайн-галерее для скачивания в высоком качестве.',
    },
  ];
  return { packages, cards, journey, service, whatsapp, facts };
}
