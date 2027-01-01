import { withPhotoEnquiries } from '~/lib/session-gallery';
import type { getPersonalGalleryImages } from '~/lib/personal-gallery';
import { personalMessages } from '~/i18n/personal';
import { translatedPath, type Locale } from '~/i18n/routes';
import { personalLinks } from '~/lib/personal';
import { session } from '~/lib/sessions/personal';

export function presentation(locale: Locale) {
  const t = personalMessages('service', locale);
  return {
    photographer: session.photographer && { byline: t('aboutLink'), introduction: t('introduction') },
  };
}

export function enquiryPhotos(
  photos: ReturnType<typeof getPersonalGalleryImages>,
  locale: Locale,
  site: URL | undefined,
  source: 'service' | 'gallery',
  whatsapp: (message: string) => string
) {
  const t = personalMessages('gallery', locale);
  return withPhotoEnquiries(
    photos,
    session.gallery.photoEnquiries
      ? {
          gallery: new URL(translatedPath(personalLinks.gallery, locale)!, site ?? 'https://yulia.photography'),
          label: t('photoAction'),
          source: session.id + '-' + source + '-photo',
          message: () => t('photoMessage'),
          whatsapp,
        }
      : undefined
  );
}
