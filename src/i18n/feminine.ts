import serviceHe from './feminine/service.he.json';
import serviceRu from './feminine/service.ru.json';
import pricingHe from './feminine/pricing.he.json';
import pricingRu from './feminine/pricing.ru.json';
import galleryHe from './feminine/gallery.he.json';
import galleryRu from './feminine/gallery.ru.json';
import { sessionMessages } from './session-messages';

export const feminineMessages = sessionMessages('feminine', {
  service: { he: serviceHe, ru: serviceRu },
  pricing: { he: pricingHe, ru: pricingRu },
  gallery: { he: galleryHe, ru: galleryRu },
});
