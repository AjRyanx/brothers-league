/**
 * Draws the Tactic Finder app icon in the game's own colours and type, then builds the macOS .icns.
 * Run from this folder: node build-icon.mjs
 */
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const font = readFileSync(path.resolve(here, '../../client/public/fonts/BricolageGrotesque-latin-1.woff2')).toString('base64');
const build = path.join(here, 'build');

function svg(size) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face{font-family:'Bricolage Grotesque';src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:300 800}
  html,body{margin:0;background:transparent}
  svg{display:block;width:${size}px;height:${size}px}
  </style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a7a55"/>
      <stop offset=".52" stop-color="#1e5b3c"/>
      <stop offset="1" stop-color="#103522"/>
    </linearGradient>
    <radialGradient id="shine" cx=".28" cy=".1" r=".85">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".22"/>
      <stop offset=".55" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="squircle"><rect x="100" y="100" width="824" height="824" rx="186"/></clipPath>
    <filter id="shadow" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#06140d" flood-opacity=".42"/>
    </filter>
  </defs>
  <g filter="url(#shadow)">
    <rect x="100" y="100" width="824" height="824" rx="186" fill="url(#bg)"/>
  </g>
  <g clip-path="url(#squircle)">
    <rect x="100" y="100" width="824" height="824" fill="url(#shine)"/>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${100 + i * 117.7}" y="100" width="117.7" height="824" fill="#ffffff" opacity="${i % 2 ? 0.028 : 0}"/>`).join('')}
    <g fill="none" stroke="#fffdf8" stroke-linecap="round">
      <line x1="512" y1="100" x2="512" y2="924" stroke-width="8" opacity=".08"/>
      <circle cx="512" cy="512" r="300" stroke-width="9" opacity=".11"/>
      <circle cx="512" cy="512" r="10" fill="#fffdf8" stroke="none" opacity=".14"/>
    </g>
    <text x="512" y="512" dy=".355em" text-anchor="middle" font-family="'Bricolage Grotesque'" font-weight="800" font-size="430" letter-spacing="-14" fill="#fffdf8">TF</text>
    <rect x="100" y="100" width="824" height="824" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="5"/>
  </g>
</svg></body></html>`;
}

const exe = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
if (!exe) throw new Error('No Chromium browser found for drawing the icon.');
const browser = await chromium.launch({ executablePath: exe, headless: true });

if (process.argv.includes('--preview')) {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 1024 } })).newPage();
  await page.setContent(svg(1024));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: process.argv[process.argv.indexOf('--preview') + 1] || path.join(build, 'icon.png'), omitBackground: true });
  await browser.close();
  process.exit(0);
}

const iconset = path.join(build, 'icon.iconset');
if (existsSync(iconset)) rmSync(iconset, { recursive: true });
mkdirSync(iconset, { recursive: true });
const sizes = [16, 32, 64, 128, 256, 512, 1024];
for (const s of sizes) {
  const page = await (await browser.newContext({ viewport: { width: s, height: s }, deviceScaleFactor: 1 })).newPage();
  await page.setContent(svg(s));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: s === 1024 ? path.join(build, 'icon.png') : path.join(build, `.tmp-${s}.png`), omitBackground: true });
  await page.close();
}
await browser.close();
const pairs = [[16, 'icon_16x16.png'], [32, 'icon_16x16@2x.png'], [32, 'icon_32x32.png'], [64, 'icon_32x32@2x.png'], [128, 'icon_128x128.png'], [256, 'icon_128x128@2x.png'], [256, 'icon_256x256.png'], [512, 'icon_256x256@2x.png'], [512, 'icon_512x512.png'], [1024, 'icon_512x512@2x.png']];
for (const [s, name] of pairs) {
  const from = s === 1024 ? path.join(build, 'icon.png') : path.join(build, `.tmp-${s}.png`);
  writeFileSync(path.join(iconset, name), readFileSync(from));
}
for (const s of sizes) { const f = path.join(build, `.tmp-${s}.png`); if (existsSync(f)) rmSync(f); }
execFileSync('iconutil', ['-c', 'icns', iconset, '-o', path.join(build, 'icon.icns')]);
console.log('Wrote build/icon.icns and build/icon.png');
