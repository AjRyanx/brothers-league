/** The Staff page in a real browser: eight people, one opened, and everything on one screen */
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

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('a manager meets his staff', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 300_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-staff-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(4), g = new Game(join(dir, 'saves'), crew); g.summer = false;
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Staff', 'staff', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); await g.run('close', undefined, 1);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(e.message));
    const nav = p.locator('nav[aria-label=Screens]'), cards = p.locator('.people9 button'), side = p.locator('.one9');
    const enter = async () => { await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await nav.count()) await p.getByRole('button', { name: /^Continue/ }).first().click(); await nav.waitFor(); await nav.getByRole('button', { name: 'Staff' }).click(); await cards.first().waitFor(); };
    const fits = async (what: string) => { for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) {
      await p.setViewportSize({ width: w, height: h }); const bad = await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 ? ['the page scrolls'] : []), ...(document.documentElement.scrollWidth > innerWidth ? ['the page is too wide'] : []), ...[...document.querySelectorAll('.people9 button, .tx9 > *, header nav button')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `cut off: ${(e as HTMLElement).innerText}`)]);
      assert.deepEqual(bad, [], `${what} at ${w} by ${h}`); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${what}-${w}.png`) }); } };
    await p.goto(`http://localhost:${site.port}`); await enter(); assert.equal(await cards.count(), 8);
    await cards.filter({ hasText: 'Attacking coach' }).click(); await side.getByText('Too early to say').waitFor(); await side.getByText('Believes in').waitFor(); await fits('new');
    for (let i = 0; i < 30 && (await g.run('staff', undefined, 1)).matches < 5; i++) await g.matchday(new Set([1]));
    await p.reload(); await enter(); await cards.filter({ hasText: 'Attacking coach' }).click(); await side.getByText(/gained on the rest of the league and \d+ fell back/).waitFor(); assert.ok(await side.locator('.men9 li').count() > 4); assert.match(await cards.first().innerText(), /Picked 5 teams/); await fits('coach');
    await cards.filter({ hasText: 'Head physio' }).click(); await side.getByRole('heading', { level: 2 }).waitFor(); await fits('physio');
    // Back finds the one who was open, and a man leads to his page
    await cards.filter({ hasText: 'Youth coach' }).click(); await nav.getByRole('button', { name: 'Home' }).click(); await p.getByRole('button', { name: 'Go back' }).click(); assert.match(await side.innerText(), /Youth coach/); await fits('youth');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
