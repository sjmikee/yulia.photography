import hebrewAlts from '~/i18n/personal/gallery-images.he.json';
import type { Locale } from '~/i18n/routes';
import russianAlts from '~/i18n/personal/gallery-images.ru.json';
import type { ImageMetadata } from 'astro';
// 25 visually curated portraits: varied people, settings and moods, with fewer repeated poses.
// Keep these IDs stable for links shared from the photo viewer.
const selection = [
  { id: 1, filename: 'גבר_צוחק_בחולצת_פסים_עומד_ברחוב_ביפו_העתיקה_בוק_אישי.jpg' },
  { id: 2, filename: 'א_אישה_בחוף_הים_בשקיעה.jpg' },
  { id: 3, filename: 'סטודיו_גבר_יושב_על_כיסא_גבוה_עושה_פקצוף_מצחיק_צילומי_תדמית.jpg' },
  { id: 4, filename: 'צילומים_אישיים_בחורה_מקרוב.jpg' },
  { id: 5, filename: 'א_פנים_של_גבר_שעומד_בין_עלים_של_שיח_בוק_אישי.jpg' },
  { id: 6, filename: 'אור_שמש_נופל_על_בחורה_שעומדת_בתוך_מבנה_האור_עובר_דרך_תריסים_צילום_תדמית.jpg' },
  { id: 7, filename: 'בחור_במשקפיים_צילומים_אישיים.jpg' },
  { id: 8, filename: 'בחורה_יושבת_בכיתה_צילום_אישי.jpg' },
  { id: 9, filename: 'בחור_בערב_יושב_על_כיסא_בוק_אישי.jpg' },
  { id: 10, filename: 'בחורה_עם_מששקפי_שמש_עומדת_מאחורי_חלון_עם_סורגים_צילומי_תדמית.jpg' },
  { id: 11, filename: 'גבר_במעבר_מואר_באור_שמש_ביפו_העתיקה_בוק_אישי.jpg' },
  { id: 12, filename: 'פורטרט_הפוך_בחורה_בתוך_הים.jpg' },
  { id: 13, filename: 'בחור_בלי_חולצה_יושב_על_הריצפה_צילומי_סולו.jpg' },
  { id: 14, filename: 'בחורה_עומדת_במדרגות_צילומים_אישיים.jpg' },
  { id: 15, filename: 'בחור_עומד ליד_קיר_עץ_צילומים_אישיים.jpg' },
  { id: 16, filename: 'שדה_של_פרחים_צהובים_ובחורה_יושבת_בחולצה_אדומה_בוק_אישי.jpg' },
  { id: 17, filename: 'צילומי_פורטרט_בחור_יושב_בכיתה.jpg' },
  { id: 18, filename: 'בחורה_עם_משקםי_שמש_מציצה_מתוך_צמיג_ישן_של_מכונית_בוק.jpg' },
  { id: 19, filename: 'בחור_בשקיעה_יושב_על_בלוק_קש_צילומים_אישיים.jpg' },
  { id: 20, filename: 'בחורה_ליד_קיר_בוק.jpg' },
  { id: 21, filename: 'חצי_פנים_של_גבר_וחצי_קיר_אבן_יפו_העתיקה_בוק_אישי.jpg' },
  { id: 22, filename: 'קיר_לבנים_צהובות_עם_מנורה_ישנה_למעלה_בחורה_עומדת_מתחת_בוק_אישי.jpg' },
  { id: 23, filename: 'בחור_על_כיסא_צילומי_בוק.jpg' },
  { id: 24, filename: 'תחורה_עומדת_ליד_מסגרת_עץ_ישנה_ספוט_אור_עליה_בוק_אישי.jpg' },
  { id: 25, filename: 'שחור_לבן_גבר_מסתכל_למרחק_צילומי_תדמית.jpg' },
];
const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/solo_gallery/*.jpg', { eager: true });
export const personalGalleryImages = selection.map(({ id, filename }) => {
  const alt = (hebrewAlts as Record<string, string>)[filename];
  const image = files[`/src/assets/solo_gallery/${filename}`]?.default;
  if (!image || !alt) throw new Error(`Missing personal gallery image: ${filename}`);
  return { id, image, alt, filename };
});
export const personalFeaturedImages = personalGalleryImages.slice(0, 3);
export const personalHeroImage = personalGalleryImages[0];

export function getPersonalGalleryImages(locale: Locale) {
  if (locale === 'he') return personalGalleryImages;
  return personalGalleryImages.map((image) => {
    const alt = (russianAlts as Record<string, string>)[image.filename];
    if (!alt) throw new Error(`Missing Russian personal image description: ${image.filename}`);
    return { ...image, alt };
  });
}

export function selectPersonalPhotos(images: ReturnType<typeof getPersonalGalleryImages>, ids: readonly number[]) {
  return ids.map((id) => {
    const photo = images.find((entry) => entry.id === id);
    if (!photo) throw new Error(`Missing personal session image: ${id}`);
    return photo;
  });
}
