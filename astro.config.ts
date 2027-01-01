import { readdir, readFile, unlink } from 'node:fs/promises';
import vercel from '@astrojs/vercel';
import path from 'path';
import { fileURLToPath } from 'url';

import { defineConfig, fontProviders } from 'astro/config';
import heeboRanges from '@fontsource-variable/heebo/unicode.json';

import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import icon from 'astro-icon';
import compress from 'astro-compress';

import astrowind from './vendor/integration';

import { readingTimeRemarkPlugin, responsiveTablesRehypePlugin, lazyImagesRehypePlugin } from './src/utils/frontmatter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

import { isIndexablePage } from './src/i18n/routes';
const isIndexableSitemapPage = (page: string) => isIndexablePage(new URL(page).pathname);

export default defineConfig({
  output: 'static',
  i18n: { defaultLocale: 'he', locales: ['he', 'ru'], routing: { prefixDefaultLocale: false } },
  // Preserve the HTML whitespace behavior used before Astro 7.
  compressHTML: true,
  adapter: vercel({}),

  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Heebo',
      options: {
        variants: [
          {
            src: ['@fontsource-variable/heebo/files/heebo-hebrew-wght-normal.woff2'],
            unicodeRange: [heeboRanges.hebrew],
          },
          {
            src: ['@fontsource-variable/heebo/files/heebo-latin-wght-normal.woff2'],
            unicodeRange: [heeboRanges.latin],
          },
        ],
      },
      cssVariable: '--font-heebo',
    },
  ],

  integrations: [
    {
      name: 'private-intimate-originals',
      hooks: {
        // Astro emits source JPEGs with embedded metadata alongside the optimized public images.
        'astro:build:done': async ({ dir }) => {
          const assets = new URL('_astro/', dir);
          for (const file of await readdir(assets)) {
            const match = /^(Intimate-couples-\d+)\.[^.]+\.jpg$/.exec(file);
            if (!match) continue;
            const source = path.join(__dirname, 'src/assets/intimate_couples_gallery', match[1] + '.jpg');
            const output = new URL(file, assets);
            if ((await readFile(output)).equals(await readFile(source))) await unlink(output);
          }
        },
      },
    },
    sitemap({ filter: isIndexableSitemapPage }),
    mdx(),
    icon({
      include: {
        tabler: ['*'],
        'flat-color-icons': [
          'template',
          'gallery',
          'approval',
          'document',
          'advertising',
          'currency-exchange',
          'voice-presentation',
          'business-contact',
          'database',
        ],
      },
    }),

    compress({
      CSS: true,
      HTML: {
        'html-minifier-terser': {
          removeAttributeQuotes: false,
        },
      },
      Image: false,
      JavaScript: true,
      SVG: false,
      Logger: 1,
    }),

    astrowind({
      config: './src/config.yaml',
    }),
  ],

  image: {
    domains: ['cdn.pixabay.com', 'yulia.photography'],
  },

  markdown: {
    processor: unified({
      smartypants: false,
      remarkPlugins: [readingTimeRemarkPlugin],
      rehypePlugins: [responsiveTablesRehypePlugin, lazyImagesRehypePlugin],
    }),
  },
  //   remarkPlugins: [readingTimeRemarkPlugin],
  //   rehypePlugins: [responsiveTablesRehypePlugin, lazyImagesRehypePlugin],
  // },

  vite: {
    optimizeDeps: {
      include: ['photoswipe', 'photoswipe/lightbox'],
    },
    plugins: [
      {
        name: 'separate-vite-caches',
        // A production build must not replace modules served by a running dev server.
        config: (_config, { command }) => ({
          cacheDir: path.resolve(__dirname, `./node_modules/.vite/${command}`),
        }),
      },
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '~': path.resolve(__dirname, './src'),
      },
    },
  },
});
