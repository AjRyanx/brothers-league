import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const executablePath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('league navigation keeps a populated page visible on first and repeat visits', { skip: !executablePath, timeout: 120_000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-navigation-')), pages = join(dir, 'dist');
  const game = new Game(join(dir, 'saves'), new Crew(2));
  game.create('Navigation', 'tour', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(game, pages, 0, { log: () => {} });
  t.after(async () => { await site.close(); rmSync(dir, { recursive: true, force: true }); });
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors: string[] = [];
    page.setDefaultTimeout(10_000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://localhost:${site.port}`);
    await page.locator('.cont').first().click();
    await page.locator('main .card').first().waitFor();
    const monitor = await page.evaluateHandle(() => {
      const blanks: string[] = [];
      const check = () => {
        const main = document.querySelector('main');
        if (!main?.innerText.trim() || !main.getClientRects().length || /Loading…/.test(main.innerText)) {
          blanks.push(main?.parentElement?.dataset.at ?? 'no page');
        }
        requestAnimationFrame(check);
      };
      check();
      return blanks;
    });
    const nav = page.getByRole('navigation', { name: 'Screens' });
    for (let pass = 0; pass < 2; pass++) {
      for (const [name, route] of Object.entries({ Team: 'team', Squad: 'squad', Scouting: 'scouting', Transfers: 'transfers', Season: 'season', Club: 'mine', Finances: 'finances', Staff: 'staff', Home: 'club' })) {
        await nav.getByRole('button', { name, exact: true }).click();
        await page.locator(`[data-at="${route}"] main .card`).first().waitFor();
        await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
      }
    }
    await nav.getByRole('button', { name: 'Go back' }).click();
    await page.locator('[data-at="staff"] main .card').first().waitFor();
    assert.deepEqual(errors, []);
    assert.deepEqual(await monitor.jsonValue(), []);
  } finally { await browser.close(); }
});
