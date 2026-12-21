import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../dist/client/', import.meta.url);
const illustrated = ['feminine', 'couples-intimate', 'couples', 'personal', 'pregnancy'];
const categories = [...illustrated, 'family', 'first-year'];

for (const prefix of ['', 'ru/']) {
  for (const category of categories) {
    const route = prefix + 'pricing/' + category;
    test(
      route + ' exposes three ordered offers and one shared summary',
      {
        skip: !existsSync(new URL('pricing/index.html', root)),
      },
      () => {
        const html = readFileSync(new URL(route + '/index.html', root), 'utf8');
        assert.equal(html.match(/class="included"/g)?.length, 1);
        const packages = html.match(/<article\b[^>]*class="package"[^>]*>[\s\S]*?<\/article>/g) ?? [];
        assert.equal(packages.length, 3);
        const entryName = prefix ? 'Знакомство' : 'חבילת היכרות';
        assert.equal(packages[2].match(/<h3[^>]*>([^<]+)<\/h3>/)?.[1], entryName);
        if (category === 'first-year') {
          const introduction = html.split('class="package-grid"')[0];
          assert.ok(introduction.includes(prefix ? 'Пакет «Знакомство» стоит' : 'חבילת היכרות עולה'));
        }
        if (category === 'pregnancy') {
          const photos = packages.map((offer) => offer.match(/<img\b[^>]*\ssrc="([^"]+)"/)?.[1]);
          assert.ok(photos.every(Boolean));
          assert.equal(new Set(photos).size, 3);
        }
        const prices = packages.map((offer, index) => {
          assert.equal(offer.includes('class="recommendation"'), index === 1);
          assert.equal(offer.includes('<img '), illustrated.includes(category));
          assert.match(offer, /<bdi[^>]* dir="ltr"[^>]*>\d+\s*[–-]\s*\d+<\/bdi>/);
          assert.match(offer, prefix ? /Примерная продолжительность/ : /משך צילום משוער/);
          const links = [...offer.matchAll(/href="(https:\/\/wa\.me\/[^"]+)"/g)];
          assert.equal(links.length, 1);
          const message = new URL(links[0][1]).searchParams.get('text');
          assert.ok(message);
          if (index === 2) assert.ok(message.includes(entryName));
          return Number(offer.match(/class="package-price"[^>]*>\s*<span[^>]*>(\d+)/)?.[1]);
        });
        assert.ok(prices[0] > prices[1] && prices[1] > prices[2]);
      }
    );
  }
}
