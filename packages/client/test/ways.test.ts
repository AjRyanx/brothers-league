/** Getting anywhere: the search, Back, and the small card on a name. In a real browser. */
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
test('search finds pages, clubs and players, Back opens each page as he left it, and a name has a card', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 180_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-ways-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2));
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.summer = false; g.create('Ways', 'fit', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const market = await g.run('market', undefined, 1), world = await g.run('world', undefined, 1); await g.run('close', undefined, 1);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 640 } }), shot = async (name: string) => { if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); }; p.setDefaultTimeout(20_000); p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.waitForSelector('.hero');
    const back = p.getByRole('button', { name: 'Go back' }), box = p.getByRole('dialog', { name: 'Search' }), hits = box.getByRole('option'), here = p.locator('nav [aria-current]'), fits = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)), open = async (q: string) => { await p.keyboard.press('Control+k'); await box.waitFor(); await p.keyboard.type(q); };
    assert.ok(await back.isDisabled(), 'nothing before the first page');

    // a player of another club, from the keyboard alone. Typed without accents
    const him = market.filter((m) => m.club !== undefined && m.club !== 10 && market.filter((x) => x.name === m.name).length === 1).sort((a, b) => b.price - a.price)[0]!, bare = him.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    await open(bare); await hits.filter({ hasText: him.name }).waitFor(); assert.match(await hits.first().innerText(), new RegExp(him.name)); await shot('w1-search'); await fits();
    await p.keyboard.press('Enter'); await p.locator('.panel h2', { hasText: him.name }).waitFor(); assert.equal(await box.count(), 0); await p.locator('.card h2', { hasText: world.find((c) => c.id === him.club)!.name }).first().waitFor();
    // he looks at another man there, goes to a page found by another word for it, and comes back to that man
    const other = p.locator('.players .pick:not(.on) .link.name').first(), name = await other.innerText(); await other.click(); await p.locator('.panel h2', { hasText: name }).waitFor();
    await open('standings'); await p.keyboard.press('Enter'); await p.waitForSelector('.standings'); await p.locator('.seg button', { hasText: 'Top scorers' }).click(); await p.locator('.seg button', { hasText: 'Fixtures' }).click();
    await open('contracts'); await p.keyboard.press('Enter'); await p.locator('.seg button[aria-pressed=true]', { hasText: 'My contracts' }).waitFor();
    // once with the button of the game, once with the one of the browser
    await back.click(); await p.locator('.season .seg button[aria-pressed=true]', { hasText: 'Fixtures' }).waitFor();
    await p.goBack(); await p.locator('.panel h2', { hasText: name }).waitFor();
    await p.goForward(); await p.locator('.season').waitFor(); assert.equal(await here.innerText(), 'Season');
    await back.click(); await p.locator('.panel').waitFor(); await back.click(); await p.waitForSelector('.hero'); assert.ok(await back.isDisabled(), 'Back in the game ends at the first page'); assert.equal(await p.locator('.menu').count(), 0);

    // clubs, nothing found, arrows and Escape
    const club = world.find((c) => c.id !== 10)!; await open(club.name); await p.keyboard.press('Enter'); await p.locator('.card h2', { hasText: club.name }).first().waitFor();
    await open('zzqx'); await box.getByText('Nobody and nothing').waitFor(); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' });
    await p.getByRole('button', { name: 'Search' }).click(); await box.waitFor(); await p.keyboard.press('ArrowDown'); assert.equal(await box.locator('[aria-selected=true] b').innerText(), 'Team'); await p.keyboard.press('Enter'); await p.locator('.pitch').waitFor();
    // the same man again, after another one was opened beside him
    const mine = market.filter((m) => m.club === 10 && market.filter((x) => x.name === m.name).length === 1)[0]!; for (let i = 0; i < 2; i++) { await open(mine.name); await hits.filter({ hasText: mine.name }).first().waitFor(); await p.keyboard.press('Enter'); await p.locator('.panel h2', { hasText: mine.name }).waitFor(); await p.locator('.players .pick:not(.on) .link.name').first().click(); await p.locator('.panel h2', { hasText: mine.name }).waitFor({ state: 'detached' }); }

    // changes to the team that he has not saved are there when he comes back, and the bar says so
    const team = p.locator('nav button', { hasText: 'Team' }), foot = p.locator('.side .foot'), captain = p.getByRole('group', { name: 'Mentality' }), saved = (await g.run('team', undefined, 1)).sheet;
    await team.click(); await p.locator('.side .seg button', { hasText: 'Instructions' }).click(); const other2 = captain.locator('button[aria-pressed=false]').first(), wish = await other2.innerText(); await other2.click(); await foot.getByRole('button', { name: 'Undo all' }).waitFor();
    await p.locator('nav button', { hasText: 'Squad' }).click(); await p.waitForSelector('.players'); assert.equal(await team.locator('.dot').count(), 1); assert.deepEqual((await g.run('team', undefined, 1)).sheet, saved, 'nothing is saved behind his back');
    // his coach changes a man meanwhile: both stay
    const swapped = { ...saved, bench: [...saved.bench].reverse() }; await g.run('team.save', { sheet: swapped }, 1);
    await back.click(); await foot.getByText('still here, not saved yet').waitFor(); assert.equal(await captain.locator('button[aria-pressed=true]').innerText(), wish); await shot('w4-kept');
    await foot.getByRole('button', { name: 'Use this team' }).click(); await foot.getByText('Your team is saved').waitFor(); assert.equal(await team.locator('.dot').count(), 0); const then = (await g.run('team', undefined, 1)).sheet; assert.notEqual(then.plan.ment, saved.plan.ment); assert.deepEqual(then.bench, swapped.bench);
    // taken back is taken back
    await captain.locator('button[aria-pressed=false]').first().click(); await foot.getByRole('button', { name: 'Undo all' }).click(); await p.locator('nav button', { hasText: 'Squad' }).click(); await p.waitForSelector('.players'); assert.equal(await team.locator('.dot').count(), 0);

    // the card on a club and on a man, inside the window, and gone again
    const peek = p.locator('.peek'), inside = async () => { const b = (await peek.boundingBox())!; assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1366 && b.y + b.height <= 640, JSON.stringify(b)); await fits(); };
    await p.locator('nav button', { hasText: 'Season' }).click(); await p.locator('.seg button', { hasText: 'Table' }).click(); const last = p.locator('.standings tr:last-child [data-club]'); await last.hover(); await peek.filter({ hasText: await last.locator('span:nth-child(2)').innerText() }).waitFor(); await inside(); await shot('w2-club');
    await p.mouse.move(700, 30); await peek.waitFor({ state: 'detached' });
    await p.locator('nav button', { hasText: 'Home' }).click(); await p.locator('.hero [data-man]').first().hover(); await peek.locator('.face').waitFor(); await inside(); await shot('w3-man'); await p.locator('nav button', { hasText: 'Home' }).hover(); await peek.waitFor({ state: 'detached' });

    // after a match Back does not lead into it again, and after the menu Back stays in the game
    await p.evaluate(() => { const t = setInterval(() => { const q = [...document.querySelectorAll<HTMLButtonElement>('header .bar2')].find((b) => b.textContent === 'Quick result'); if (q) { clearInterval(t); q.click(); } else document.querySelector<HTMLButtonElement>('header .ready:not([disabled])')?.click(); }, 300); });
    await p.waitForSelector('.report', { timeout: 60_000 }); await back.click(); await p.waitForSelector('.hero'); assert.equal(await p.locator('.toast[role=alert]').count(), 0);
    await p.getByRole('button', { name: 'Menu' }).click(); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero'); assert.ok(await back.isDisabled());
    // loaded again, an older entry of the browser does not break anything
    await p.reload(); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero'); for (let i = 0; i < 4; i++) { await p.goBack(); await p.waitForTimeout(150); } assert.ok(await p.locator('header .ready, .menu').count());
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
