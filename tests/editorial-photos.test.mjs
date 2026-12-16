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
