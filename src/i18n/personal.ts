import serviceHe from './personal/service.he.json';
import serviceRu from './personal/service.ru.json';
import pricingHe from './personal/pricing.he.json';
import pricingRu from './personal/pricing.ru.json';
import galleryHe from './personal/gallery.he.json';
import galleryRu from './personal/gallery.ru.json';
import { sessionMessages } from './session-messages';

export const personalMessages = sessionMessages('personal', {
  service: { he: serviceHe, ru: serviceRu },
  pricing: { he: pricingHe, ru: pricingRu },
  gallery: { he: galleryHe, ru: galleryRu },
});
