import type { Locale } from './routes';

type Dictionaries = Record<string, Record<Locale, Record<string, string>>>;

export function sessionMessages<T extends Dictionaries>(session: string, pages: T) {
  return <P extends keyof T>(page: P, locale: Locale) =>
    (key: keyof T[P]['he'] & string, ...values: (string | number)[]) => {
      const message = pages[page][locale][key];
      const field = `${session}.${String(page)}.${key}`;
      if (message === undefined) throw new Error(`Missing ${locale} translation: ${field}`);
      return message.replace(/\{(\d+)\}/g, (_, index) => {
        if (values[Number(index)] === undefined) throw new Error(`Missing value for ${field}`);
        return String(values[Number(index)]);
      });
    };
}
