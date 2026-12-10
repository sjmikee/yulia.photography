import { couplesPackages } from './couples';
import { intimatePackages } from './couples-intimate';
import { femininePackages } from './feminine';
import { personalPackages } from './personal';
import { pregnancyPackages } from './pregnancy';
import { FAMILY_PRICE_KEY } from './family';
import { FIRST_YEAR_PRICE_KEY } from './first-year';
import { familyMessages } from '../i18n/family';
import { firstYearMessages } from '../i18n/first-year';

const packageTiers = new Map<string, 'basic' | 'classic' | 'premium'>([
  ['1', 'basic'],
  ['2', 'classic'],
  ['3', 'premium'],
]);
const catalogs = new Map([
  ['זוגיות', couplesPackages],
  ['זוגיות-אינטימי', intimatePackages],
  ['נשיות', femininePackages],
  ['בוק-אישי', personalPackages],
  ['הריון', pregnancyPackages],
]);

export function sessionPackagePhotos(sessionType: string, packageNumber: number | string) {
  const tier = packageTiers.get(String(packageNumber));
  if (!tier) return;
  if (sessionType === FAMILY_PRICE_KEY) return familyMessages('pricing', 'he')(`${tier}Photos`);
  if (sessionType === FIRST_YEAR_PRICE_KEY) return firstYearMessages('pricing', 'he')(`${tier}Photos`);
  return catalogs.get(sessionType)?.find((item) => item.id === tier)?.photos;
}
