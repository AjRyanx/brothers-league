/** Photographs the people of the crowd and writes public/men/crowd.webp and crowd-map.webp. Run it again after a change to fans.ts or to the 3D people: `npm run crowd`. */
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../client', import.meta.url)), to = process.argv[2] ?? `${root}/public/men`, only = process.argv[3]?.split(',').map(Number);
const exe = [process.env.BROWSER_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
if (!exe) { console.error('It needs Chrome, Brave or Edge. Or say where it is: BROWSER_PATH=...'); process.exit(1); }
const vite = await createServer({ root, configFile: `${root}/vite.config.ts`, cacheDir: `${root}/node_modules/.vite-crowd`, server: { port: 4391, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await vite.listen();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error(e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
  await page.goto(`${vite.resolvedUrls!.local[0]}crowd.html`); await page.waitForFunction(() => 'photographs' in globalThis, undefined, { timeout: 60000 });
  const got = await page.evaluate((only) => (globalThis as unknown as { photographs: (o?: number[]) => Promise<[string, string]> }).photographs(only), only);
  for (const [i, n] of ['crowd.webp', 'crowd-map.webp'].entries()) { const b = Buffer.from(got[i]!.split(',')[1]!, 'base64'); writeFileSync(`${to}/${n}`, b); console.log(`${n}: ${Math.round(b.length / 1024)} KB`); }
} finally { await browser.close(); await vite.close(); }
process.exit(0);
