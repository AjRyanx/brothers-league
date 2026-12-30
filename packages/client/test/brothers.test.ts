/** A transfer window in three browser windows: a secret bid, an offer to a brother, his answer, and everybody hears of it. `BL_SHOTS` keeps pictures. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import type { DealForm } from '@bl/server/protocol';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';
import { Screen } from '../../server/test/screen.ts';

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'].find((p) => p && existsSync(p));
test('three brothers in one window: offers reach the right one, and time stops for all of them', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-window-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2));
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Window', 'window', [{ name: 'Dan', g: 'm', face: 1, club: 10 }, { name: 'Sam', g: 'm', face: 2, club: 9 }, { name: 'Leo', g: 'm', face: 3, club: 11 }], true); const { file } = (await g.run('saves', undefined))[0]!; await g.run('close', undefined);
  const site = await serve(g, pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  site.room.dressing = false;
  const screen = async () => { const c = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.setDefaultTimeout(20_000); p.on('pageerror', (e) => errors.push(`page: ${e.message}`)); return p; };
  const shot = async (p: Page, name: string) => { if (process.env.BL_SHOTS) { await p.waitForTimeout(400); await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); } }, press = (p: Page, name: string | RegExp) => p.getByRole('button', { name }).first().click();
  const deals = async (p: Page) => { await p.locator('nav[aria-label=Screens] button', { hasText: 'Transfers' }).click(); await press(p, /^My deals/); await p.locator('.window').waitFor(); };
  try {
    const host = await Screen.at(`http://127.0.0.1:${site.port}`), { lobby } = await host.ask('host.open', { file }), dan = await screen(), sam = await screen(), leo = await screen();
    await dan.goto(`http://localhost:${site.port}`); await press(dan, /Go to your club|^Continue|Back to/); await dan.waitForSelector('nav[aria-label=Screens]');
    for (const [p, name, pin] of [[sam, 'Sam', '2222'], [leo, 'Leo', '3333']] as const) { await p.goto(lobby!.addresses![0]!); await p.getByPlaceholder('ABCDE').fill(lobby!.code!); await press(p, 'Come in'); await press(p, new RegExp(name)); await p.getByPlaceholder('0000').fill(pin); await p.getByPlaceholder('0000').press('Enter'); await p.waitForSelector('nav[aria-label=Screens]'); }
    // Dan wants one of Sam's men
    let d: DealForm | undefined; for (const q of [...(await g.run('money', undefined, 2)).men].sort((a, b) => a.worth - b.worth)) { if (q.last || q.worth < 1e6 || q.position === 'GK') continue; const x = await g.run('deal', { player: q.id }, 1); if (x.comes && !x.closed && x.wants < x.wages && x.asks < x.money) { d = x; break; } } assert.ok(d);
    await dan.locator('nav[aria-label=Screens] button', { hasText: 'Transfers' }).click(); await press(dan, 'Players'); await dan.locator('.find input').fill(d.name); await dan.locator('.market .pick .name').first().click(); await press(dan, 'Make an offer'); await dan.locator('.offer', { hasText: 'Sam decides' }).waitFor(); await shot(dan, 'b1'); await press(dan, 'Send the offer'); await dan.waitForSelector('.offer', { state: 'detached' });
    await deals(sam); assert.equal(await sam.locator('.bids li').count(), 0); await deals(dan); await dan.locator('.deals', { hasText: 'Sam gets it' }).waitFor();
    for (const p of [dan, sam, leo]) await press(p, 'Ready');
    const his = sam.locator('.bids li', { hasText: d.name }); await his.waitFor(); await shot(sam, 'b2'); await dan.locator('.deals', { hasText: 'Sam decides' }).waitFor(); await shot(dan, 'b3');
    // Dan stands in front of Sam, and nobody else hears that somebody asked
    await press(sam, 'Home'); const dans = sam.locator('.visit', { hasText: 'Your brother' }); for (let i = 0; i < 6 && !(await dans.count()); i++) { await sam.locator('header .ready.asks').click(); await sam.waitForTimeout(400); }
    await dans.waitFor(); assert.match(await dans.innerText(), new RegExp(d.name)); await shot(sam, 'b2v'); assert.equal(await leo.getByText(`Dan wants ${d.name}`).count(), 0);
    await dans.getByRole('button', { name: /^Sell for/ }).click(); await dans.waitFor({ state: 'detached' }); await dan.locator('.deals', { hasText: 'Joined' }).waitFor(); await deals(leo); await press(leo, 'News'); await leo.locator('.deals tr', { hasText: d.name }).waitFor(); await shot(leo, 'b4');
    for (const p of [dan, sam, leo]) assert.deepEqual(await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.card')].filter((c) => c.scrollWidth > c.clientWidth + 1).length]), [true, 0]);
    await deals(leo); assert.equal(await leo.locator('.window input').first().isDisabled(), true); assert.deepEqual(errors, []);
  } catch (e) { await shot(browser.contexts()[0]!.pages()[0]!, 'b-err1'); const s = browser.contexts()[1]?.pages()[0]; if (s) await shot(s, 'b-err2'); throw e; } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
