/** Alone: a match between two other clubs is marked in the calendar, watched when its time comes, and left again. `BL_SHOTS` keeps pictures. */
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

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((p) => p && existsSync(p));
test('alone: mark a match in the calendar, watch it, and go on', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 90_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-stands-')), pages = join(dir, 'dist'), errors: string[] = [];
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(Object.assign(new Game(join(dir, 'saves'), new Crew(3)), { summer: false }), pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  site.room.game.walk = 0;
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), button = (name: string | RegExp) => p.getByRole('button', { name }), shot = async (name: string) => { if (process.env.BL_SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`), fullPage: name.includes('calendar') }); } };
    p.setDefaultTimeout(20_000); p.on('pageerror', (e) => errors.push(`page: ${e.message}`));
    // in this world his first match is on Saturday at 14:00, and others kick off before it
    await site.room.run([...site.room.links][0] ?? { local: true, from: '', seat: 1, send() {}, close() {} }, 'new', { name: 'Alone', manager: 'Dan', seed: 'seven', club: 10, g: 'm', face: 1 }); await site.room.game.run('scouts', { stops: false }, 1);
    await p.goto(`http://localhost:${site.port}`); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero');
    await p.locator('nav').getByRole('button', { name: 'Season' }).click(); await button('Calendar').click(); await p.locator('.month .day').first().waitFor();
    await button('Month after').click(); await p.locator('.month .day:not(.past) button', { hasText: /match/ }).first().click(); await p.locator('.daymatches li').first().waitFor();
    const row = p.locator('.daymatches li', { has: p.locator('button.bt:enabled') }).first(); await row.locator('button.bt').click(); await button('Watching').waitFor(); await p.locator('.month .watchm').waitFor(); await shot('50-calendar');
    // time stops at it, before his own match
    await button('Continue').click(); await button(/^Watch \S+.* v /).first().waitFor({ timeout: 40_000 }); assert.equal(await button('Don’t watch').count(), 1); await shot('51-time');
    await p.locator('header .ready').click(); await p.waitForSelector('.match .stage canvas'); await p.getByText('You are watching from the stands').waitFor(); assert.equal(await button(/^Timeout/).count(), 0); await button('Line-ups').click(); await p.locator('.eleven li').nth(21).waitFor(); assert.equal(await p.locator('.eleven li').count(), 22); await shot('53-lineups'); await button('Stats').click(); await button('4×').click(); await p.waitForTimeout(2500); await shot('52-stands');
    // a page that is loaded again finds its way back
    await p.reload(); await p.locator('.menu .cont').click(); await p.waitForSelector('.match .stage canvas');
    await button('Skip to the end').click(); await button('Yes, to the end').click(); await button('Skip to the result').click(); await p.locator('.card8').getByRole('button', { name: 'Carry on' }).click(); await p.waitForSelector('.hero'); await p.waitForFunction(() => !document.querySelector('.match'));
    // and on to his own
    await button('Continue').click(); await button('Quick result').waitFor({ timeout: 40_000 }); await button('Quick result').click(); await p.waitForSelector('.report'); assert.deepEqual(await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.report .card')].filter((c) => c.scrollWidth > c.clientWidth + 1 || parseFloat(getComputedStyle(c).borderRadius) > 20).length]), [true, 0], 'the report keeps its shape'); assert.equal(await p.getByText('Moments').count(), 0);
    // on from the report means home
    await button('Continue').click(); await p.waitForSelector('.hero'); assert.equal(await p.locator('.report').count(), 0); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
