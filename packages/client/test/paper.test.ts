/** What the world says after his match is on Home, fits there with the longest names, and is gone on the next matchday */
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
test('the paper is there after a match and gone at the next kick-off', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 300_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-paper-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2)), home = () => g.run('home', undefined, 1), on = async () => { while (!(await home()).kickoff) await g.run('continue', undefined, 1); };
  g.summer = false; g.create('Paper', 'paper', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); assert.equal((await home()).paper, undefined);
  await Promise.all([build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } }), on().then(() => g.run('quick', undefined, 1))]);
  const sheet = (await g.run('team', undefined, 1)).sheet, first = (await home()).paper!; assert.deepEqual((await home()).paper, first, 'the same each time it is read');
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 640 } }), shot = async (name: string) => { if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); }, card = p.locator('.card.paper'); p.setDefaultTimeout(30_000); p.on('pageerror', (e) => errors.push(e.message));
    const open = async () => { await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.waitForSelector('.hero'); };
    const fits = async (what: string) => { for (const [w, h] of [[1366, 640], [1366, 768], [1920, 1080]] as const) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); await shot(`p-${what}-${w}-${h}`); assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1), `${what}: the page at ${w} by ${h}`); assert.ok(await card.evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1), `${what}: cut off at ${w} by ${h}`); assert.deepEqual(await whole(), [], `${what} at ${w} by ${h}`); } await p.setViewportSize({ width: 1366, height: 640 }); };
    /** cards inside the window, and nothing of the table behind an edge */
    const whole = () => p.evaluate(() => { const row = document.querySelector('.three3')!; return [...(row.getBoundingClientRect().bottom > innerHeight ? ['the row'] : []), ...[...row.querySelectorAll('.card')].flatMap((c) => { const e = c.getBoundingClientRect(); return [...c.querySelectorAll('td,li,em,.fit,.came1>span')].filter((x) => { const b = x.getBoundingClientRect(); return b.height > 0 && (b.right > e.right + 9 || b.bottom > e.bottom); }).map((x) => x.textContent!.slice(0, 40)); })]; });
    await open(); await card.waitFor(); assert.equal(await card.locator('h2').innerText(), first.headline); assert.equal(await card.locator('li').count(), 2); await fits('first');
    // a second match with changes, so that all four cards are there, and the longest words
    await on(); assert.equal((await home()).paper, undefined, 'the day of the next match is about that one'); await open(); assert.equal(await card.count(), 0); await p.locator('.xi1').waitFor();
    await g.run('team.save', { sheet: { ...sheet, plan: { ...sheet.plan, start: sheet.plan.start === 'high' ? 'low' : 'high', line: sheet.plan.line === 2 ? 0 : 2, win: sheet.plan.win === 'keep' ? 'counter' : 'keep' } } }, 1); await g.run('quick', undefined, 1); await open(); await card.waitFor(); await p.locator('.card', { hasText: 'What came of it' }).waitFor(); await fits('second');
    await card.evaluate((e) => { e.querySelector('h2 button')!.textContent = 'Millbridge Wanderers slip up against Brackenford United'; e.querySelector('p')!.textContent = 'On paper Millbridge Wanderers are clearly the stronger team. Brackenford United had the better chances: Millbridge Wanderers made 0.8 goals’ worth against 1.9.'; const q = e.querySelectorAll('q'); q[0]!.textContent = '18th for now, and the last three go down. We are worried.'; q[1]!.textContent = 'We lost the ball 24 times near our own goal. That can’t happen.'; }); await fits('longest');
    await card.locator('h2 button').click(); await p.waitForSelector('.report'); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
