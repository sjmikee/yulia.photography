import { withPhotoEnquiries } from '~/lib/session-gallery';
import type { getPregnancyGalleryImages } from '~/lib/pregnancy-gallery';
import { pregnancyMessages } from '~/i18n/pregnancy';
import { translatedPath, type Locale } from '~/i18n/routes';
import { pregnancyLinks } from '~/lib/pregnancy';
import { session } from '~/lib/sessions/pregnancy';

export function presentation(locale: Locale) {
  const t = pregnancyMessages('service', locale);
  return {
    photographer: session.photographer && { byline: t('aboutLink'), introduction: t('introduction') },
  };
}

export function enquiryPhotos(
  photos: ReturnType<typeof getPregnancyGalleryImages>,
  locale: Locale,
  site: URL | undefined,
  source: 'service' | 'gallery',
  whatsapp: (message: string) => string
) {
  const t = pregnancyMessages('gallery', locale);
  return withPhotoEnquiries(
    photos,
    session.gallery.photoEnquiries
      ? {
          gallery: new URL(translatedPath(pregnancyLinks.gallery, locale)!, site ?? 'https://yulia.photography'),
          label: t('photoAction'),
          source: session.id + '-' + source + '-photo',
          message: () => t('photoMessage'),
          whatsapp,
        }
      : undefined
  );
}
