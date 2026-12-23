import type { Price } from '~/types';
import type { PhotoshootPackage, SessionConfig } from './photoshoots';
import { PRICES } from './pricing';

type PackageCopy = Pick<PhotoshootPackage, 'title' | 'duration' | 'fit'> & { extra?: string };
interface Labels {
  recommended: string;
  action: string;
  highlight: string;
  message: string;
}

export function buildPackages<T extends SessionConfig>(
  config: T,
  copy: { packages: Record<T['packages'][number]['id'], PackageCopy>; labels: Labels },
  whatsapp: (message: string) => string
) {
  const prices: Record<number, number> = PRICES[config.priceKey];
  const { labels } = copy;
  const packages: PhotoshootPackage[] = config.packages.map(({ id, tier, photosFrom, photosTo }) => {
    const text = copy.packages[id as T['packages'][number]['id']];
    if (!text || prices[tier] == null) throw new Error(`Missing package copy or price for ${config.id}/${id}`);
    return { ...text, extra: text.extra ?? '', id, price: prices[tier], photos: `${photosFrom}–${photosTo}` };
  });
  const cards: Price[] = [...packages].reverse().map((p) => ({
    id: p.id,
    title: p.title,
    price: p.price,
    subtitle: p.fit,
    highlight: labels.highlight.replace('{0}', p.photos),
    hasRibbon: p.id === config.recommendedPackage,
    ribbonTitle: labels.recommended,
    period: p.duration,
    description: p.extra,
    callToAction: {
      text: labels.action,
      href: whatsapp(labels.message.replace('{0}', p.title)),
      target: '_blank',
      'data-lead-source': `${config.id}-package-${p.id}`,
    },
  }));
  return { packages, cards };
}
