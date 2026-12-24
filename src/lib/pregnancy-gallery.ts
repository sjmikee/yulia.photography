import hebrewDescriptions from '~/i18n/pregnancy/gallery-images.he.json';
import type { Locale } from '~/i18n/routes';
import russianDescriptions from '~/i18n/pregnancy/gallery-images.ru.json';
import type { ImageMetadata } from 'astro';
// Descriptions checked against the existing photographs, not inferred from filenames.
export const pregnancyImageDescriptions: Record<string, string> = hebrewDescriptions;

// Curated public selection: solo portraits, couples, nature, sea and a few details.
// The gallery folder contains only these selected photographs.
// IDs follow the original selection. Display order is independent of this list.
const selection = [
  { id: 1, filename: 'Inbal_Orig-4.jpg' },
  { id: 2, filename: 'Osher&Ariel-51.jpg' },
  { id: 3, filename: 'rotem&bar-3.jpg' },
  { id: 4, filename: 'Inbal-17.jpg' },
  { id: 5, filename: 'Zehava&Idan-23.jpg' },
  { id: 6, filename: 'Osher&Ariel-74.jpg' },
  { id: 7, filename: 'Inbal-24.jpg' },
  { id: 8, filename: 'Osher&Ariel-16.jpg' },
  { id: 9, filename: 'rotem&bar-15.jpg' },
  { id: 10, filename: 'Zehava&Idan-15.jpg' },
  { id: 11, filename: 'Inbal-18.jpg' },
  { id: 12, filename: 'rotem&bar-29.jpg' },
  { id: 13, filename: 'Osher&Ariel-40.jpg' },
  { id: 14, filename: 'Inbal-4.jpg' },
  { id: 15, filename: 'Zehava&Idan-58.jpg' },
  { id: 16, filename: 'rotem&bar-35.jpg' },
  { id: 17, filename: 'Inbal-54.jpg' },
  { id: 18, filename: 'Osher&Ariel-75.jpg' },
  { id: 19, filename: 'rotem&bar-37.jpg' },
  { id: 20, filename: 'Zehava&Idan-9.jpg' },
  { id: 21, filename: 'Osher&Ariel-65.jpg' },
  { id: 22, filename: 'rotem&bar-32.jpg' },
  { id: 23, filename: 'Zehava&Idan-68.jpg' },
  { id: 24, filename: 'Osher&Ariel-63.jpg' },
  { id: 25, filename: 'rotem&bar-50.jpg' },
  { id: 26, filename: 'Osher&Ariel-59.jpg' },
];
export const pregnancyGallerySelection = selection.map(({ filename }) => filename);

const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/pregnancy_gallery/*.jpg', { eager: true });
export const pregnancyGalleryImages = selection.map(({ id, filename }) => {
  const image = files[`/src/assets/pregnancy_gallery/${filename}`]?.default;
  const alt = pregnancyImageDescriptions[filename];
  if (!image || !alt) throw new Error(`Missing pregnancy gallery image or description: ${filename}`);
  return { id, filename, image, alt };
});

export function getPregnancyGalleryImages(locale: Locale) {
  if (locale === 'he') return pregnancyGalleryImages;
  return pregnancyGalleryImages.map((photo) => {
    const { filename } = photo;
    const alt = (russianDescriptions as Record<string, string>)[filename];
    if (!alt) throw new Error(`Missing Russian pregnancy image description: ${filename}`);
    return { ...photo, alt };
  });
}

export function selectPregnancyPhotos(images: ReturnType<typeof getPregnancyGalleryImages>, ids: readonly number[]) {
  return ids.map((id) => {
    const photo = images.find((entry) => entry.id === id);
    if (!photo) throw new Error(`Missing pregnancy session image: ${id}`);
    return photo;
  });
}
