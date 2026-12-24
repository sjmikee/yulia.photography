import serviceHe from './pregnancy/service.he.json';
import serviceRu from './pregnancy/service.ru.json';
import pricingHe from './pregnancy/pricing.he.json';
import pricingRu from './pregnancy/pricing.ru.json';
import galleryHe from './pregnancy/gallery.he.json';
import galleryRu from './pregnancy/gallery.ru.json';
import { sessionMessages } from './session-messages';

export const pregnancyMessages = sessionMessages('pregnancy', {
  service: { he: serviceHe, ru: serviceRu },
  pricing: { he: pricingHe, ru: pricingRu },
  gallery: { he: galleryHe, ru: galleryRu },
});
