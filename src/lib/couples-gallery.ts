import type { Locale } from '~/i18n/routes';
import hebrewAlts from '~/i18n/couples/gallery-images.he.json';
import russianAlts from '~/i18n/couples/gallery-images.ru.json';
import type { ImageMetadata } from 'astro';
// Curated shared couples gallery. Add new photographs explicitly when ready for publication.
// Explicit selection and descriptions visually checked; do not auto-publish new folder contents.
// The public photo numbers belong to the exports and never depend on their display order.
const selection = [
  { id: 1, filename: 'גבר_ואישה_מתחבקים_על_רקע_קיר_לבנים_צילומי_זוגיות.jpg' },
  { id: 2, filename: 'זוג_מתחבק_על_מדרגות_צילום_מלמטה_צילומי_זוגיות_במרכז.jpg' },
  { id: 3, filename: 'צילומי_זוגיות_בים.jpg' },
  { id: 4, filename: 'זוג_יושבים_ברכב_צילומי_זוגיות.jpg' },
  { id: 5, filename: 'צילום_רחב_זוג_על_רקע_מבנה_בנמל_קיסריה_צלמת_מומלצת.jpg' },
  { id: 6, filename: 'גבר_בחולצה_לבנה_ובחורה_עם_חצאית_אדומה_צלמת_מומלצת_במרכז.jpg' },
  { id: 7, filename: 'בחור_ובחורה_עומדים_ליד_חלון_בכיתה_צילומי_זוגיות.jpg' },
  { id: 8, filename: 'זוג_בכיתה_עם_לוח_ירוק_צילומי_זוגיות.jpg' },
  { id: 9, filename: 'זוג_בסגנון_בית_ספר_צילומי_זוגיות.jpg' },
  { id: 10, filename: 'זוג_ברקע_לוח_ירוק_צילומי_זוגיות.jpg' },
  { id: 11, filename: 'זוג_ליד_קיר_צילומי_זוגיות.jpg' },
  { id: 12, filename: 'זוג_מתחבק_ליד_קיר_לבנים_בנמל_קיסריה_צילומי_טראש.jpg' },
  { id: 13, filename: 'זוג_עומדים_אחד_ליד_השניה_אור_שמש_רך_צילומי_בוקר.jpg' },
  { id: 14, filename: 'זוג_עומדים_ליד_קיר_לבנים_בקיסריה_צלמת_זוגיות_מומלצת.jpg' },
  { id: 15, filename: 'צילום_מקרוב_זוג_יפה_מתחבק_צלמת_זוגיות_מקצועית.jpg' },
  { id: 16, filename: 'צילומי_זוגיות_בים_במרכז.jpg' },
  { id: 17, filename: 'צילומי_זוגיות_במרכז_בטבע.jpg' },
  { id: 18, filename: 'צילומי_זוגיות_זוג_במדרגות.jpg' },
  { id: 19, filename: 'צילומי_זוגיות_זוג_ליד_דלת_יפה.jpg' },
  { id: 20, filename: 'צילומי_זוגיות_צילומי_טראש.jpg' },
  { id: 21, filename: 'קמפיין_צילומי_זוגיות_זוג_על_רקע_חול.jpg' },
  { id: 22, filename: 'בחור_עומד_ליד_קיר_לבנים_בקיסריה_אור_שמש_רך_צלם_זוגיות_מקצועי.jpg' },
  { id: 23, filename: 'בחורה_בחצאית_אדומה_ליד_קיר_לבנים_צילומי_זוגיות_מקצועיים.jpg' },
  { id: 24, filename: 'בחורה_ליד_קיר_לבנים_אור_שמש_רך_צילומי_זוגיות_בטבע.jpg' },
  { id: 25, filename: 'בחורה_ליד_קיר_לבנים_בקיסריה_צלם_זוגיות_מומלץ.jpg' },
] as const;
const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/couples_gallery/*.jpg', { eager: true });
export const couplesGalleryImages = selection.map(({ id, filename }) => {
  const image = files[`/src/assets/couples_gallery/${filename}`]?.default;
  if (!image) throw new Error(`Missing couples gallery image: ${filename}`);
  return { id, image, alt: hebrewAlts[filename], filename };
});
export const couplesFeaturedImages = couplesGalleryImages.slice(0, 3);
export const couplesHeroImage = couplesGalleryImages[0];

export function getCouplesGalleryImages(locale: Locale) {
  if (locale === 'he') return couplesGalleryImages;
  return couplesGalleryImages.map((image) => {
    const alt = russianAlts[image.filename];
    if (!alt) throw new Error(`Missing Russian couples image description: ${image.filename}`);
    return { ...image, alt };
  });
}

export function selectCouplesPhotos(images: ReturnType<typeof getCouplesGalleryImages>, ids: readonly number[]) {
  return ids.map((id) => {
    const photo = images.find((entry) => entry.id === id);
    if (!photo) throw new Error(`Missing couples session image: ${id}`);
    return photo;
  });
}
