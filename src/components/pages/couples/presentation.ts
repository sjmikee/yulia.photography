import { couplesMessages } from '~/i18n/couples';
import { translatedPath, type Locale } from '~/i18n/routes';
import { couplesLinks } from '~/lib/couples';
import { session } from '~/lib/sessions/couples';

export function presentation(locale: Locale) {
  const t = couplesMessages('service', locale);
  return {
    photographer: session.photographer && { byline: t('byline'), introduction: t('introduction') },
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
