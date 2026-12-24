import { withPhotoEnquiries } from '~/lib/session-gallery';
import type { getCouplesGalleryImages } from '~/lib/couples-gallery';
import { couplesMessages } from '~/i18n/couples';
import { translatedPath, type Locale } from '~/i18n/routes';
import { couplesLinks } from '~/lib/couples';
import { session } from '~/lib/sessions/couples';

export function presentation(locale: Locale) {
  const t = couplesMessages('service', locale);
  return {
    photographer: session.photographer && { byline: t('aboutLink'), introduction: t('introduction') },
    share: session.partnerSharing && {
      path: translatedPath(couplesLinks.service, locale)!,
      title: t('shareTitle'),
      description: t('shareBody'),
      action: t('share'),
      copied: t('copied'),
      copyLink: t('copyLink'),
    },
  };
}

export function enquiryPhotos(
  photos: ReturnType<typeof getCouplesGalleryImages>,
  locale: Locale,
  site: URL | undefined,
  source: 'service' | 'gallery',
  whatsapp: (message: string) => string
) {
  const t = couplesMessages('gallery', locale);
  return withPhotoEnquiries(
    photos,
    session.gallery.photoEnquiries
      ? {
          gallery: new URL(translatedPath(couplesLinks.gallery, locale)!, site ?? 'https://yulia.photography'),
          label: t('photoAction'),
          source: session.id + '-' + source + '-photo',
          message: (id) => t('photoMessage', id),
          whatsapp,
        }
      : undefined
  );
}
