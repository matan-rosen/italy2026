import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

/** Never served or deployed: seat numbers and ticket links. Phones load it by hand. */
const PRIVATE = new Set(['bookings.csv']);

/** Ship data/*.csv as plain files next to the app, so a push changes the plan without a code change. */
function tripData(): Plugin {
  return {
    name: 'trip-data',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split('?')[0].split('/').pop() ?? '';
        if (req.url?.includes('/data/') && PRIVATE.has(name)) { res.statusCode = 404; res.end(); return; }
        next();
      });
    },
    generateBundle() {
      for (const f of readdirSync('data')) {
        if (!f.endsWith('.csv') || PRIVATE.has(f)) continue;
        this.emitFile({ type: 'asset', fileName: `data/${f}`, source: readFileSync(`data/${f}`) });
      }
    },
  };
}

/**
 * Put the stylesheet inside index.html. A page that loads is then always styled: a failed or
 * stale request for a separate CSS file left the live page bare.
 */
function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        for (const [name, chunk] of Object.entries(bundle)) {
          if (chunk.type !== 'asset' || !name.endsWith('.css')) continue;
          const link = new RegExp(`<link rel="stylesheet"[^>]*href="[^"]*/${name.replace(/[.]/g, '\\.')}"[^>]*>`);
          if (!link.test(html)) continue;
          const css = String(chunk.source).replace(/<\/style/gi, '<\\/style');
          html = html.replace(link, () => `<style>${css}</style>`);
          delete bundle[name];
        }
        return html;
      },
    },
  };
}

export default defineConfig({
  base: '/italy2026/',
  plugins: [
    tripData(),
    inlineCss(),
    VitePWA({
      // A new deploy takes over on the next load, with no prompt.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: {
        name: 'Italy, 16 to 22 Dec',
        short_name: 'Italy trip',
        description: 'Our Christmas road trip in northern Italy, day by day.',
        lang: 'en',
        start_url: '/italy2026/',
        scope: '/italy2026/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#121315',
        theme_color: '#121315',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The app shell. The CSVs are not precached: they follow the network, below.
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        navigateFallback: '/italy2026/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // The plan: the network first, so a push shows on the next load. The last copy when offline,
            // or when the network takes over 4 s on a mountain road. bookings.csv is never fetched or kept.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /\/data\/[^/]+\.csv$/.test(url.pathname) && !url.pathname.endsWith('/bookings.csv'),
            handler: 'NetworkFirst',
            options: { cacheName: 'trip-data', networkTimeoutSeconds: 4, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'font-css' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: { cacheName: 'font-files', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } },
          },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
