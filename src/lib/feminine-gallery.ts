import type { Locale } from '~/i18n/routes';
import hebrewAlts from '~/i18n/feminine/gallery-images.he.json';
import russianAlts from '~/i18n/feminine/gallery-images.ru.json';
import type { ImageMetadata } from 'astro';

// Public photo anchors use these fixed IDs, independent of the display order.
// All photographs in feminine_gallery, in curated display order; descriptions visually checked.
const selection = [
  { id: 1, filename: 'Hela-45.jpg' },
  { id: 2, filename: 'Hela-106.jpg' },
  { id: 3, filename: 'Hela-133.jpg' },
  { id: 4, filename: 'Hela-97.jpg' },
  { id: 5, filename: 'Hela-115.jpg' },
  { id: 6, filename: 'Hela-99.jpg' },
  { id: 7, filename: 'Hela-137.jpg' },
  { id: 8, filename: 'Hela-51.jpg' },
  { id: 9, filename: 'Hela-73.jpg' },
  { id: 10, filename: 'feminine_pricing.jpg' },

  {
    id: 11,
    filename: 'בחורה_בסטודיו_יושבת_על_כיסא_גבוה_עם_תאורה_אדומה_צילומי_תדמית.jpg',
  },
  {
    id: 12,
    filename: 'בחורה_יושבת_ביער_על_ספסל_עץ_אור_שמש_נכנס_בין_העצים_בוק_אישי.jpg',
  },
  {
    id: 13,
    filename: 'בחורה_יושבת_על_הריצפה_על_רקע_לבן_בסטודיו_צילומי_תדמית.jpg',
  },
  {
    id: 14,
    filename: 'בחורה_יושבת_על_הרצפה_בתוך_מבנה_נטוש_אור_שמש_נכנס_מהחלון_צילומי_תדמית.jpg',
  },
  {
    id: 15,
    filename: 'בחורה_ליד_מסגרת_עץ_שחור_לבן_פורטר_בוק_אישי_צילום_תדמית.jpg',
  },
  {
    id: 16,
    filename: 'בחורה_על_רקע_שיחים_בשחור_לבן_פורטר_בוק_אישי.jpg',
  },
];
const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/feminine_gallery/*.jpg', { eager: true });
export const feminineGalleryImages = selection.map(({ id, filename }) => {
  const alt = (hebrewAlts as Record<string, string>)[filename];
  const image = files[`/src/assets/feminine_gallery/${filename}`]?.default;
  if (!image || !alt) throw new Error(`Missing feminine gallery image or description: ${filename}`);
  return { id, image, alt, filename };
});

const selectedImage = (filename: string) => {
  const entry = feminineGalleryImages.find((image) => image.filename === filename);
  if (!entry) throw new Error(`Missing selected feminine image: ${filename}`);
  return entry;
};
export const feminineFeaturedImages = [
  selectedImage('Hela-45.jpg'),
  selectedImage('Hela-97.jpg'),
  selectedImage('feminine_pricing.jpg'),
];
export const feminineHeroImage = selectedImage('Hela-45.jpg');
export const feminineStudioImage = selectedImage('בחורה_בסטודיו_יושבת_על_כיסא_גבוה_עם_תאורה_אדומה_צילומי_תדמית.jpg');
export const feminineOutdoorImage = selectedImage('Hela-115.jpg');

export const feminineHomepageImages = [selectedImage('Hela-115.jpg'), selectedImage('Hela-137.jpg')];

export function getFeminineGallery(locale: Locale) {
  const localize = (image: (typeof feminineGalleryImages)[number]) => {
    if (locale === 'he') return image;
    const alt = (russianAlts as Record<string, string>)[image.filename];
    if (!alt) throw new Error(`Missing Russian feminine image description: ${image.filename}`);
    return { ...image, alt };
  };
  return {
    images: feminineGalleryImages.map(localize),
    featured: feminineFeaturedImages.map(localize),
    hero: localize(feminineHeroImage),
    studio: localize(feminineStudioImage),
    outdoor: localize(feminineOutdoorImage),
  };
}

export function selectFemininePhotos(photos: typeof feminineGalleryImages, ids: readonly number[]) {
  return ids.map((id) => {
    const photo = photos.find((item) => item.id === id);
    if (!photo) throw new Error(`Missing feminine photograph ${id}`);
    return photo;
  });
}
