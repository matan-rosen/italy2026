// Draws the home screen icons into public/icons with the preinstalled Playwright.
// Run: node tools/make_icons.cjs
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');

// Lucide "mountain-snow" (ISC), the same icon the list uses for views.
const glyph = `<path d="m8 3 4 8 5-5 5 15H2z"/><path d="M4.14 15.08q3.93-2.355 7.86.42c2.74 1.94 5.49 2 8.23.19"/>`;

function svg(size, pad, round) {
  const g = size * (1 - 2 * pad);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${round ? size * 0.22 : 0}" fill="#16181b"/>
  <svg x="${size * pad}" y="${size * pad}" width="${g}" height="${g}" viewBox="0 0 24 24" fill="none"
    stroke="#ecebe7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg>
  <circle cx="${size * 0.72}" cy="${size * 0.3}" r="${size * 0.06}" fill="#ff5c61"/>
</svg>`;
}

const out = [
  ['icon-192.png', 192, 0.2, true],
  ['icon-512.png', 512, 0.2, true],
  ['maskable-512.png', 512, 0.28, false], // Android crops it to a circle or squircle
  ['apple-touch-icon.png', 180, 0.18, false], // iOS rounds the corners itself
];

(async () => {
  mkdirSync('public/icons', { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [name, size, pad, round] of out) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg(size, pad, round)}`);
    await p.locator('svg').first().screenshot({ path: `public/icons/${name}`, omitBackground: true });
  }
  await b.close();
})();
