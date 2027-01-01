import { personalLinks, getPersonal } from './personal';
import { pregnancyLinks, getPregnancy } from './pregnancy';
import { feminineLinks, getFeminine } from './feminine';
import { couplesLinks, getCouples } from './couples';
import { basePath, localeFromPath, type Locale } from '~/i18n/routes';
import { getIntimate, intimateLinks } from './couples-intimate';

interface SessionRoutes {
  links: { service: string; pricing: string; gallery?: string };
  localize: (locale: Locale) => { whatsapp: () => string };
}

// Add one entry per migrated session. Unregistered routes keep their existing controls.
const sessions: SessionRoutes[] = [
  { links: personalLinks, localize: getPersonal },
  { links: pregnancyLinks, localize: getPregnancy },
  { links: couplesLinks, localize: getCouples },
  { links: intimateLinks, localize: getIntimate },
  { links: feminineLinks, localize: getFeminine },
];

export function sessionFor(pathname: string) {
  const path = basePath(pathname);
  return sessions.find(({ links }) => Object.values(links).includes(path));
}

export function sessionWhatsApp(pathname: string) {
  return sessionFor(pathname)?.localize(localeFromPath(pathname)).whatsapp();
}
