import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import sharp from 'sharp';

const root = new URL('../dist/client/', import.meta.url);
const categories = ['couples', 'couples-intimate', 'feminine', 'personal', 'pregnancy', 'family', 'first-year'];
const routes = [
  'pricing',
  'services',
  ...categories.flatMap((name) => [
    'pricing/' + name,
    'services/' + (name === 'couples-intimate' ? 'intimate-couples' : name) + '-photography',
  ]),
];

async function editorial(route) {
  const html = await readFile(new URL(route + '/index.html', root), 'utf8');
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main, route);
  return [...main.matchAll(/<img\b[^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => !tag.includes('rounded-full')) // Reviewer avatars
    .map((tag) => {
      const src = tag.match(/\ssrc="([^"]+)"/)?.[1];
      assert.ok(src?.startsWith('/_astro/') && /\salt="[^"]+"/.test(tag), route);
      // Compare the first responsive derivative instead of decoding a multi-megapixel fallback.
      return tag.match(/\ssrcset="([^" ,]+)/)?.[1] ?? src;
    });
}

// Compare decoded luminance, independent of file name, WebP quality, size and contrast.
// Probe center and off-center crops too. Still review alternate poses on contact sheets.
async function fingerprint(src) {
  const bytes = await readFile(new URL(src.slice(1), root));
  const image = sharp(bytes).resize(48, 48, { fit: 'fill' }).greyscale().raw();
  const pixels = await image.toBuffer();
  const samples = [];
  for (const [x, y, w, h] of [
    [0, 0, 48, 48],
    [6, 6, 36, 36],
    [8, 0, 32, 48],
    [0, 8, 48, 32],
    [0, 0, 48, 32],
    [16, 0, 32, 48],
    [0, 0, 32, 48],
  ]) {
    const values = [];
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        values.push(pixels[(y + Math.floor(((j + 0.5) * h) / 16)) * 48 + x + Math.floor(((i + 0.5) * w) / 16)]);
      }
    const mean = values.reduce((s, x) => s + x, 0) / values.length;
    const centered = values.map((x) => x - mean);
    const norm = Math.hypot(...centered);
    samples.push(centered.map((x) => x / norm));
  }
  return samples;
}

const similar = (a, b) => a.some((sample) => sample.reduce((sum, x, i) => sum + x * b[0][i], 0) > 0.96);
test(
  'built service and pricing photographs are unique across pages and paired across locales',
  { skip: !existsSync(new URL('pricing/index.html', root)) },
  async () => {
    const inventory = [];
    for (const route of routes) {
      const photos = await editorial(route);
      assert.ok(photos.length, route);
      assert.deepEqual(await editorial('ru/' + route), photos, route);
      for (const [index, src] of photos.entries()) {
        const key = route + ' #' + (index + 1);
        const samples = await fingerprint(src);
        for (const prior of inventory) {
          assert.ok(
            src !== prior.src && !similar(samples, prior.samples) && !similar(prior.samples, samples),
            key + ' repeats ' + prior.key
          );
        }
        inventory.push({ key, src, samples });
      }
    }
  }
);

test(
  'intimate service and pricing use only the dedicated session photos, including link previews',
  { skip: !existsSync(new URL('pricing/index.html', root)) },
  async () => {
    for (const prefix of ['', 'ru/']) {
      for (const route of ['services/intimate-couples-photography', 'pricing/couples-intimate']) {
        const photos = await editorial(prefix + route);
        assert.equal(photos.length, route.startsWith('services/') ? 3 : 4);
        for (const src of photos) assert.match(src, /^\/_astro\/Intimate-couples-\d+\./);
        const html = await readFile(new URL(prefix + route + '/index.html', root), 'utf8');
        assert.match(html, /<meta\b(?=[^>]*property="og:image")[^>]*Intimate-couples-\d+\./);
      }
    }
  }
);

test(
  'intimate thumbnails use distinct, optimized session photos in both languages',
  { skip: !existsSync(new URL('pricing/index.html', root)) },
  async () => {
    const used = new Set();
    for (const route of ['', 'services/', 'pricing/']) {
      const target = route === 'pricing/' ? 'pricing/couples-intimate' : 'services/intimate-couples-photography';
      const thumbnails = [];
      for (const prefix of ['', 'ru/']) {
        const html = await readFile(new URL(prefix + route + 'index.html', root), 'utf8');
        const images = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
          .filter(([, attrs, body]) => attrs.includes(`href="/${prefix}${target}"`) && body.includes('<img'))
          .map(([, , body]) => body);
        assert.equal(images.length, 1, prefix + route);
        const src = images[0].match(/\ssrc="(\/_astro\/Intimate-couples-\d+\.[\w-]+\.webp)"/)?.[1];
        assert.ok(src, prefix + route);
        assert.match(images[0], /\salt="[^"]+"/);
        assert.ok(existsSync(new URL(src.slice(1), root)));
        thumbnails.push(src);
      }
      assert.equal(thumbnails[0], thumbnails[1]);
      used.add(thumbnails[0].split('.')[0]);
    }
    assert.equal(used.size, 3);
  }
);
