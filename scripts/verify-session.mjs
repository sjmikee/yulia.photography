// Use the real built pages. Playwright serves files in memory, with all third-party requests blocked.
import { statSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { translatedRoutes, translatedPath } from '../src/i18n/routes.ts';
import { PRICES } from '../src/lib/pricing.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve('dist/client');
const origin = 'https://yulia.photography';
const [input, ...args] = process.argv.slice(2);
const sessions = Object.keys(translatedRoutes)
  .filter((k) => k.endsWith('Service'))
  .map((k) => k.slice(0, -7));
const id = input === 'first-year' ? 'firstYear' : input;
const failures = new Set();
function check(ok, message) {
  if (!ok) failures.add(message);
}
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const fileFor = (path) => join(root, path, 'index.html');
const compact = (text) => text.replace(/\s+/g, ' ').trim();

function keys(data, prefix = '') {
  return Object.entries(data).flatMap(([key, value]) => {
    const field = prefix + key;
    if (typeof value === 'object' && value) return keys(value, field + '.');
    check(typeof value === 'string' && !!value.trim(), 'Missing text in ' + field);
    return [field + ':' + (String(value).match(/\{\d+\}/g) ?? []).sort().join(',')];
  });
}

function translations(dir) {
  const files = readdirSync(dir);
  const names = new Set(files.filter((s) => /\.(he|ru)\.json$/.test(s)).map((s) => s.split('.')[0]));
  check(names.size > 0, 'No paired dictionaries in ' + dir);
  for (const name of names) {
    const [he, ru] = ['he', 'ru'].map((lang) => keys(json(join(dir, name + '.' + lang + '.json'))));
    for (const key of new Set([...he, ...ru])) {
      check(he.includes(key) && ru.includes(key), name + ' translation key or placeholder mismatch ' + key);
    }
  }
}

async function serve(route) {
  const url = new URL(route.request().url());
  if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
  const path = decodeURIComponent(url.pathname);
  const file = resolve(root, '.' + path);
  if (!file.startsWith(root + sep)) return route.abort();
  const local = existsSync(fileFor(path)) ? fileFor(path) : file;
  if (!existsSync(local) || !statSync(local).isFile()) return route.fulfill({ status: 404, body: 'Missing file' });
  return route.fulfill({ path: local });
}

function whatsapp(href, label) {
  const url = new URL(href || '/', origin);
  const message = url.searchParams.get('text') || '';
  check(
    url.origin === 'https://wa.me' &&
      url.pathname === '/972525836940' &&
      !!message.trim() &&
      !/undefined|\{\d+\}/.test(message),
    label + ' has a broken WhatsApp draft'
  );
  return message;
}

async function inspectPage(page, lang, path, routes, config, kind) {
  const info = await page.evaluate(() => {
    const main = document.querySelector('main');
    const attr = (selector, name) => document.querySelector(selector)?.getAttribute(name);
    return {
      title: document.title.trim(),
      h1: main.querySelectorAll('h1').length,
      description: attr('meta[name="description"]', 'content'),
      robots: attr('meta[name="robots"]', 'content'),
      canonical: attr('link[rel="canonical"]', 'href'),
      alternates: Object.fromEntries([...document.querySelectorAll('link[hreflang]')].map((a) => [a.hreflang, a.href])),
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      links: [...main.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
      floating: attr('#whatsapp', 'data-whatsapp-url'),
      portrait: !!main.querySelector('.photographer img'),
      publication: !!main.querySelector('[role="note"] a[href$="#privacy"]'),
      share: !!main.querySelector('partner-share button'),
      photos: [...main.querySelectorAll('img')]
        .filter((i) => !i.closest('.photographer'))
        .map((i) => i.src.split('/').pop().split('.')[0]),
      packageCards: [...main.querySelectorAll('article.package')].map((el) => ({
        id: el.id,
        title: el.querySelector('h3')?.innerText.trim(),
        price: el.querySelector('.package-price span')?.innerText,
        ribbon: !!el.querySelector('.recommendation'),
        href: el.querySelector('a[href*="wa.me"]')?.href,
        facts: el.querySelector('.facts')?.textContent,
      })),
      comparison: [...main.querySelectorAll('[data-package-comparison] a')].map((a) => ({
        id: a.hash.slice(1),
        text: a.textContent,
      })),
    };
  });
  check(
    info.title && info.description && info.h1 === 1 && !/undefined|\{\d+\}/.test(info.title + info.description),
    path + ' title, description or H1'
  );
  check(info.lang === lang && info.dir === (lang === 'he' ? 'rtl' : 'ltr'), path + ' language or direction');
  check(info.canonical === origin + path && !info.robots?.includes('noindex'), path + ' canonical/indexing');
  for (const code of ['he', 'ru', 'x-default'])
    check(
      info.alternates[code] === origin + translatedPath(path, code === 'ru' ? 'ru' : 'he'),
      path + ' alternate ' + code
    );
  whatsapp(info.floating, path + ' floating button');
  const hrefs = new Set(info.links);
  for (const href of hrefs) {
    const url = new URL(href, origin + path);
    if (url.hostname === 'wa.me') whatsapp(href, path);
    if (url.origin !== origin) continue;
    if (url.pathname.startsWith('/_astro/')) {
      // URL paths percent-encode Hebrew names. Match serve() and check the actual file.
      const asset = resolve(root, '.' + decodeURIComponent(url.pathname));
      check(
        asset.startsWith(join(root, '_astro') + sep) && existsSync(asset) && statSync(asset).isFile(),
        path + ' missing viewer asset ' + href
      );
      continue;
    }
    if (args.includes('--session-only') && !routes.includes(url.pathname)) continue;
    const file = fileFor(url.pathname);
    const exists = existsSync(file);
    check(exists, path + ' missing link ' + href);
    if (url.hash && exists)
      check(readFileSync(file, 'utf8').includes('id="' + url.hash.slice(1) + '"'), path + ' missing anchor ' + href);
  }
  if (config) {
    for (const target of routes.filter((p) => p !== path))
      check(
        [...hrefs].some((h) => h.split('#')[0] === target),
        path + ' missing journey link to ' + target
      );
    check(info.portrait === !!config.photographer, path + ' photographer');
    check(info.publication === !!config.publicationNote, path + ' publication link');
    if (kind === 'Service') check(info.share === !!config.partnerSharing, path + ' partner sharing');
    if (kind === 'Pricing') {
      const expected = [...config.packages].reverse();
      check(info.packageCards.length === expected.length, path + ' package count');
      for (const [i, pkg] of expected.entries()) {
        const card = info.packageCards[i],
          price = PRICES[config.priceKey][pkg.tier];
        check(
          card?.id === pkg.id &&
            Number(card?.price) === price &&
            card?.facts?.includes(pkg.photosFrom + '-' + pkg.photosTo),
          path + ' package ' + pkg.id
        );
        check(card?.ribbon === (config.recommendedPackage === pkg.id), path + ' recommendation ' + pkg.id);
        check(whatsapp(card?.href, path + ' ' + pkg.id).includes(card?.title), path + ' WhatsApp package ' + pkg.id);
        if (config.packageComparison) {
          const row = info.comparison[i];
          check(
            row?.id === pkg.id && row.text.includes(String(price)) && row.text.includes(String(pkg.minutes)),
            path + ' comparison ' + pkg.id
          );
        }
      }
    }
  }
  return info;
}

async function layout(page, path, width) {
  const result = await page.evaluate(() => {
    const floats = [...document.querySelectorAll('#whatsapp,#scrollToTop')].map((e) => e.getBoundingClientRect());
    const prices = [...document.querySelectorAll('.package-price,[data-package-comparison] bdi')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width);
    return {
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      collision: prices.some((r) => floats.some((f) => r.right > f.left + 1 && r.left < f.right - 1)),
    };
  });
  check(!result.overflow, path + ' horizontal overflow at ' + width);
  // Prices pass the fixed controls at some scroll position if their horizontal ranges intersect.
  check(!result.collision, path + ' price overlaps floating actions at ' + width);
}

async function images(page, path, width, dpr) {
  const photos = page.locator('main img');
  for (const image of await photos.all()) {
    if (!(await image.isVisible())) continue;
    await image.scrollIntoViewIfNeeded();
    const result = await image.evaluate(async (i) => {
      try {
        await i.decode();
      } catch {
        return { broken: true, src: i.getAttribute('src') };
      }
      const src = i.currentSrc;
      const match = i.srcset
        .split(',')
        .map((s) => s.trim().split(/\s+/))
        .find(([url]) => new URL(url, document.baseURI).href === src);
      const supplied = match?.[1]?.endsWith('w') ? parseInt(match[1]) : i.naturalWidth * parseFloat(match?.[1] || '1');
      return {
        src: src.split('/').pop(),
        supplied,
        width: i.clientWidth,
        portrait: !!i.closest('.photographer'),
        story: !!i.closest('photoshoot-gallery.story'),
        alt: i.alt,
      };
    });
    check(!result.broken, path + ' missing image ' + result.src);
    if (result.story || result.portrait) {
      check(
        result.supplied + 2 >= result.width * dpr,
        path + ' ' + width + 'px ' + result.src + ' undersized (' + result.supplied + 'px)'
      );
      if (result.story) check(result.alt?.trim(), path + ' empty gallery alt');
    }
  }
}

async function interaction(page, path, kind, config) {
  if (kind === 'Service' && config.partnerSharing) {
    const button = page.locator('partner-share button');
    await button.click();
    check(
      (await page.evaluate(() => window.sharedURL)) === origin + path,
      path + ' sharing must strip query and fragment'
    );
  }
  if (kind === 'Pricing' && config.packageComparison) {
    const rows = page.locator('[data-package-comparison] a');
    await rows.last().click();
    const id = config.packages[0].id;
    await page.waitForURL((url) => url.hash === '#' + id);
    check(new URL(page.url()).hash === '#' + id, path + ' direct package link');
    if (config.publicationNote)
      check(await page.locator('article:target [role="note"]').isVisible(), path + ' direct package notice');
    if (config.recommendedPackage) {
      const hash = '#' + config.recommendedPackage;
      await page.locator(`[data-package-comparison] a[href="${hash}"]`).click();
      await page.waitForURL((url) => url.hash === hash);
      // Put the inline action at the height of the floating controls on a phone.
      const action = page.locator('article:target a[href^="https://wa.me/"]');
      await action.evaluate((a) =>
        window.scrollBy({ top: a.getBoundingClientRect().bottom - innerHeight + 75, behavior: 'instant' })
      );
      await page.waitForFunction(() => {
        const link = document.querySelector('article:target a[href^="https://wa.me/"]');
        const rect = link.getBoundingClientRect();
        return [rect.left + 12, rect.right - 12].every((x) =>
          link.contains(document.elementFromPoint(x, rect.top + rect.height / 2))
        );
      });
    }
  }
  if (kind === 'Gallery' && config.gallery?.photoEnquiries) {
    const photos = page.locator('main a[data-pswp-width]');
    const refs = await photos.evaluateAll((nodes) => nodes.map((n) => ({ id: n.id, url: n.dataset.enquiryUrl })));
    check(refs.length > 1 && new Set(refs.map((r) => r.id)).size === refs.length, path + ' duplicate gallery ID');
    for (const ref of refs)
      check(
        ref.id && whatsapp(ref.url, path + ' ' + ref.id).includes(origin + path + '#' + ref.id),
        path + ' wrong reference ' + ref.id
      );
    const before = config.gallery.invitationAfter ?? 1;
    if (config.gallery.invitationAfter)
      check(
        (await page.locator('main .interlude ~ a[data-pswp-width]').count()) === refs.length - before,
        path + ' gallery invitation position'
      );
    await photos.nth(before - 1).click();
    const action = page.locator('.pswp__photo-enquiry');
    await action.waitFor();
    check((await action.getAttribute('href')) === refs[before - 1].url, path + ' initial viewer draft');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction((url) => document.querySelector('.pswp__photo-enquiry')?.href === url, refs[before].url);
    check(
      (await page.locator('.pswp__counter').innerText()).endsWith('/ ' + refs.length),
      path + ' viewer slide count'
    );
    await page.keyboard.press('Escape');
  }
}

async function run() {
  if (!sessions.includes(id) || args.some((a) => !['--built', '--session-only'].includes(a)))
    throw Error('Usage: npm run verify:session -- <' + sessions.join('|') + '> [--built] [--session-only]');
  const configFile = '../src/lib/sessions/' + id + '.ts';
  const config = existsSync(new URL(configFile, import.meta.url)) ? (await import(configFile)).session : null;
  const entries = ['Service', 'Pricing', 'Gallery']
    .map((kind) => [kind, translatedRoutes[id + kind]])
    .filter(([, route]) => route);
  if (config) {
    check(
      config.id === id && !!config.gallery === entries.some(([k]) => k === 'Gallery'),
      'Session config / routes mismatch'
    );
    check(
      !config.recommendedPackage || config.packages.some((p) => p.id === config.recommendedPackage),
      'Unknown recommended package'
    );
    translations('src/i18n/' + id);
  }
  if (!args.includes('--built')) {
    const build = spawnSync(
      process.execPath,
      process.env.npm_execpath
        ? [process.env.npm_execpath, 'run', 'build']
        : ['node_modules/astro/bin/astro.mjs', 'build'],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    );
    if (build.status !== 0) throw Error((build.stdout + '\n' + build.stderr).trim().split('\n').slice(-14).join('\n'));
  }
  for (const [, route] of entries)
    if (!existsSync(fileFor(route))) throw Error('Missing built page ' + route + '. Run without --built.');
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  try {
    const titles = new Set(),
      descriptions = new Set(),
      originals = new Map();
    for (const lang of ['he', 'ru']) {
      const paths = entries.map(([, route]) => translatedPath(route, lang));
      const used = new Set();
      for (const [i, [kind]] of entries.entries()) {
        const path = paths[i];
        for (const [width, dpr] of [
          [390, 3],
          [1440, 2],
        ]) {
          const page = await browser.newPage({
            viewport: { width, height: 850 },
            deviceScaleFactor: dpr,
            reducedMotion: 'reduce',
            serviceWorkers: 'block',
          });
          page.setDefaultTimeout(5000);
          try {
            await page.route('**/*', serve);
            await page.addInitScript(() =>
              Object.defineProperty(navigator, 'share', {
                value: async (data) => {
                  window.sharedURL = data.url;
                },
              })
            );
            page.on('pageerror', (e) => failures.add(path + ' ' + e.message));
            await page.goto(origin + path + '?utm_source=verify');
            if (width === 390) {
              const info = await inspectPage(page, lang, path, paths, config, kind);
              for (const [s, value] of [
                [titles, info.title],
                [descriptions, info.description],
              ]) {
                check(!s.has(value), path + ' repeated title or description');
                s.add(value);
              }
              if (config) {
                for (const name of info.photos) {
                  if (kind !== 'Gallery') {
                    check(!used.has(name), path + ' reused service or pricing photo ' + name);
                    used.add(name);
                  }
                }
                check(new Set(info.photos).size === info.photos.length, path + ' duplicate photos');
                if (lang === 'he') originals.set(kind, info.photos);
                else
                  check(
                    JSON.stringify(info.photos) === JSON.stringify(originals.get(kind)),
                    path + ' different HE/RU photographs'
                  );
              }
            }
            await images(page, path, width, dpr);
            await layout(page, path, width);
            if (width === 390 && config) await interaction(page, path, kind, config);
            if (width === 1440)
              for (const w of [320, 768, 900, 1024, 1250]) {
                await page.setViewportSize({ width: w, height: 800 });
                await layout(page, path, w);
              }
          } catch (e) {
            failures.add(path + ' ' + width + 'px ' + compact(e.message).slice(0, 190));
          } finally {
            await page.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.size) throw Error([...failures].join('\n'));
  console.log(
    'PASS ' +
      id +
      ' · ' +
      entries.length * 2 +
      ' pages · HE/RU · 7 widths · mobile 3x / desktop 2x · ' +
      (config ? 'configured session' : 'baseline only') +
      (args.includes('--session-only') ? ' · external pages skipped' : '')
  );
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
