import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { metaCopy } from './src/data/metaCopy';

const SITE_URL = 'https://glyfaapp.com';
// public pages worth listing for search engines. /contact joins once it is live
const SITEMAP_PATHS = ['/', '/terms', '/privacy'];
// fonts the landing hero shows above the fold. loading them with the page stops the
// headline and cards jumping when they arrive (layout shift on mobile)
const PRELOAD_FONTS = [
  'instrument-serif-latin-400-normal',
  'instrument-serif-latin-400-italic',
  'inter-latin-400-normal',
  'inter-latin-500-normal',
];

// search engines are kept out unless the build is told otherwise. only the glyfaapp.com
// build sets ALLOW_INDEXING=true, so staging and previews never show up in search
function searchEngines(allow) {
  const robots = allow
    ? `User-agent: *\nAllow: /\nDisallow: /app/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n';
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...SITEMAP_PATHS.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

  return {
    name: 'glyfa-search-engines',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (allow) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
    },
    transformIndexHtml() {
      return allow ? [] : [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' }];
    },
  };
}

// link previews need a full address for their picture, on a site that has it. glyfaapp.com
// builds use their own; every other build uses staging's
function linkPreviews(origin) {
  let outDir = '';
  return {
    name: 'glyfa-link-previews',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: (html) => html.replaceAll(`${SITE_URL}/og-`, `${origin}/og-`),
    // WhatsApp and the others read the page's html without running the app, so the waitlist gets
    // its own copy with its own card. nginx serves waitlist.html for /waitlist
    async closeBundle() {
      const { title, description, imageAlt } = metaCopy.launch;
      let html = await readFile(join(outDir, 'index.html'), 'utf8');
      const swap = (from, to) => {
        if (!from.test(html)) throw new Error(`link previews: ${from} isn't in index.html`);
        html = html.replace(from, (_match, before, after) => before + to + after);
      };
      swap(/(<title>)[^<]*(<\/title>)/, title);
      swap(/(<meta\s+name="description"\s+content=")[^"]*(")/, description);
      swap(/(property="og:title" content=")[^"]*(")/, title);
      swap(/(property="og:description" content=")[^"]*(")/, description);
      swap(/(property="og:image" content=")[^"]*(")/, `${origin}/og-waitlist.jpg`);
      swap(/(property="og:image:alt" content=")[^"]*(")/, imageAlt);
      await writeFile(join(outDir, 'waitlist.html'), html);
    },
  };
}

function preloadFonts(base) {
  return {
    name: 'glyfa-preload-fonts',
    apply: 'build',
    transformIndexHtml(_html, ctx) {
      const files = Object.keys(ctx.bundle ?? {});
      return PRELOAD_FONTS.flatMap((font) => {
        const file = files.find((name) => name.includes(`/${font}-`) && name.endsWith('.woff2'));
        if (!file) return [];
        return [
          {
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `${base}${file}`, crossorigin: '' },
            injectTo: 'head-prepend',
          },
        ];
      });
    },
  };
}

const live = process.env.ALLOW_INDEXING === 'true';

// pages build sets this to /glyfa-web/preview/
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), searchEngines(live), linkPreviews(live ? SITE_URL : 'https://staging.glyfaapp.com'), preloadFonts(base)],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
