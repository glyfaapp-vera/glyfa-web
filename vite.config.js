import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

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

// pages build sets this to /glyfa-web/preview/
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), searchEngines(process.env.ALLOW_INDEXING === 'true'), preloadFonts(base)],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
