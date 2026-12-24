import { intimateMessages } from '~/i18n/intimate';
import { translatedPath, type Locale } from '~/i18n/routes';
import { intimateLinks } from '~/lib/couples-intimate';
import { session } from '~/lib/sessions/intimate';

export function presentation(locale: Locale) {
  const t = intimateMessages('service', locale);
  const path = translatedPath(intimateLinks.service, locale)!;
  return {
    photographer: session.photographer && { byline: t('aboutLink'), introduction: t('introduction') },
    publication: session.publicationNote && {
      summary: t('publicationSummary'),
      label: t('privacyLink'),
      href: path + '#privacy',
    },
    share: session.partnerSharing && {
      path,
      title: t('hesitationQuestion'),
      description: t('hesitationAnswer'),
      action: t('share'),
      copied: t('copied'),
      copyLink: t('copyLink'),
    },
  };
}
