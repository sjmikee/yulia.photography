import { withPhotoEnquiries } from '~/lib/session-gallery';
import type { getFeminineGallery } from '~/lib/feminine-gallery';
import { feminineMessages } from '~/i18n/feminine';
import { translatedPath, type Locale } from '~/i18n/routes';
import { feminineLinks } from '~/lib/feminine';
import { session } from '~/lib/sessions/feminine';

export function presentation(locale: Locale) {
  const t = feminineMessages('service', locale);
  return {
    photographer: session.photographer && { byline: t('byline'), introduction: t('introduction') },
    publication: session.publicationNote && {
      summary: t('publicationSummary'),
      label: t('privacyLink'),
      href: translatedPath(feminineLinks.service + '#privacy', locale)!,
    },
  };
}

export function enquiryPhotos(
  photos: ReturnType<typeof getFeminineGallery>['images'],
  locale: Locale,
  site: URL | undefined,
  source: 'service' | 'gallery',
  whatsapp: (message: string) => string
) {
  const t = feminineMessages('gallery', locale);
  return withPhotoEnquiries(
    photos,
    session.gallery.photoEnquiries
      ? {
          gallery: new URL(translatedPath(feminineLinks.gallery, locale)!, site ?? 'https://yulia.photography'),
          label: t('photoAction'),
          source: session.id + '-' + source + '-photo',
          message: (id) => t('photoMessage', id),
          whatsapp,
        }
      : undefined
  );
}
