import type { ImageMetadata } from 'astro';
import { selectPhotos } from './select-photos';
import type { Locale } from '~/i18n/routes';

const photos = import.meta.glob<ImageMetadata>('../assets/intimate_couples_gallery/Intimate-couples-*.jpg', {
  eager: true,
  import: 'default',
});

// Only publish reviewed edits, even when new exports are added to the folder.
const selection = [
  [17, 'יד מונחת על הגב בין מצעים לבנים', 'Ладонь на спине среди белых простыней'],
  [8, 'נשיקה על רקע כהה', 'Поцелуй на тёмном фоне'],
  [19, 'אחיזה עדינה בפרק כף היד', 'Нежное прикосновение к запястью'],
  [5, 'שפתיים נוגעות בצוואר', 'Лёгкое касание губами шеи'],
  [16, 'מגע עדין על הגב בין סדינים לבנים', 'Прикосновение к спине среди белых простыней'],
  [4, 'נשיקה בצוואר בתקריב', 'Поцелуй в шею крупным планом'],
  [9, 'רגע לפני נשיקה באור אדום', 'Мгновение до поцелуя в красном свете'],
  [6, 'חיבוק זוגי בבגדים לבנים ובתחרה שחורה', 'Пара в объятиях — белые брюки и чёрное кружево'],
  [10, 'תחרה שחורה באור צדדי', 'Чёрное кружево в боковом свете'],
  [1, 'דוגמת אור על המצעים לצד תחרה שחורה', 'Узор света на постели рядом с чёрным кружевом'],
  [2, 'תחרה שחורה באור אדום ליד החלון', 'Чёрное кружево в красном свете у окна'],
  [3, 'אור וצל על עור חשוף', 'Свет и тень на коже'],
  [18, 'אצבעות אוחזות בתחרה אדומה', 'Пальцы держат красное кружево'],
  [7, 'יד על המותן לצד שרוול תחרה', 'Ладонь на талии рядом с кружевным рукавом'],
  [11, 'יד עם טבעת על הירך', 'Ладонь с кольцом на бедре'],
  [13, 'חיבוק מאחור בתאורה אדומה', 'Объятие со спины в красном свете'],
  [12, 'בני הזוג חבוקים באור אדום על רקע שחור', 'Пара в объятиях на чёрном фоне в красном свете'],
  [15, 'תקריב אנכי של חיבוק מאחור', 'Вертикальный кадр объятия со спины'],
  [14, 'ידיים עוטפות את הגוף באור אדום', 'Руки обнимают тело в красном свете'],
] as const;

export function getIntimateGallery(locale: Locale) {
  return selection.map(([id, he, ru]) => {
    const filename = `Intimate-couples-${id}.jpg`;
    const image = photos[`../assets/intimate_couples_gallery/${filename}`];
    if (!image) throw new Error(`Missing intimate gallery photo: ${filename}`);
    return { id, filename, image, alt: locale === 'he' ? he : ru };
  });
}

export function getIntimatePhotos(locale: Locale, ids: (typeof selection)[number][0][]) {
  return selectPhotos(
    getIntimateGallery(locale),
    ids.map((id) => `Intimate-couples-${id}.jpg`)
  );
}
