/** The head coach of another club: on the first page, on the page of his club, and before the match. In a real browser. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('the other club has a head coach with a face, a name and a character', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-coachpage-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2)), shot = async (p: Page, name: string) => { if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); };
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.summer = false; g.create('Look', 'look', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const home = await g.run('home', undefined, 1), coach = (await g.run('world', undefined, 1)).find((c) => c.id === home.opponent!.club)!.coach!; await g.run('close', undefined, 1);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(40_000); p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().click();
    await p.locator('.hero .how', { hasText: coach.name }).waitFor(); await p.waitForTimeout(500); await shot(p, 'c1');
    assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), 'Home fits without scrolling');
    await p.locator('.hero h2 button', { hasText: (await g.run('world', undefined, 1)).find((c) => c.id === home.opponent!.club)!.name }).click(); await p.locator('.coach b', { hasText: coach.name }).waitFor(); for (const k of coach.known) assert.ok((await p.locator('.coach').innerText()).includes(k)); assert.equal(await p.locator('.coach .face svg').count(), 1); await shot(p, 'c2');
    const ready = p.locator('header .ready'); for (let i = 0; i < 30 && !/Submit team/.test(await ready.innerText()); i++) { await ready.click(); await p.waitForTimeout(1000); }
    await ready.click();
    const lead = p.locator('.name7', { hasText: coach.name });
    await lead.waitFor(); assert.match(await lead.innerText(), /head coach/i); await p.locator('.lead7 img.him7').waitFor(); await p.waitForTimeout(700); await shot(p, 'c3');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
