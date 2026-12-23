import serviceHe from './couples/service.he.json';
import serviceRu from './couples/service.ru.json';
import pricingHe from './couples/pricing.he.json';
import pricingRu from './couples/pricing.ru.json';
import galleryHe from './couples/gallery.he.json';
import galleryRu from './couples/gallery.ru.json';
import { sessionMessages } from './session-messages';

export const couplesMessages = sessionMessages('couples', {
  service: { he: serviceHe, ru: serviceRu },
  pricing: { he: pricingHe, ru: pricingRu },
  gallery: { he: galleryHe, ru: galleryRu },
});
