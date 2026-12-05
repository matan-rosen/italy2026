import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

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

export default defineConfig({
  base: '/italy2026/',
  plugins: [tripData()],
  test: { include: ['tests/**/*.test.ts'] },
});
