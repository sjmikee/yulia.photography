import serviceHe from './intimate/service.he.json';
import serviceRu from './intimate/service.ru.json';
import pricingHe from './intimate/pricing.he.json';
import pricingRu from './intimate/pricing.ru.json';
import galleryHe from './intimate/gallery.he.json';
import galleryRu from './intimate/gallery.ru.json';
import { sessionMessages } from './session-messages';
const messages = {
  gallery: { he: galleryHe, ru: galleryRu },
  service: { he: serviceHe, ru: serviceRu },
  pricing: { he: pricingHe, ru: pricingRu },
};
export const intimateMessages = sessionMessages('intimate', messages);
