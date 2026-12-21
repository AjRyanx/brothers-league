/** M2's automatic check: a real browser plays a whole season, the game is closed and opened again, and nothing is lost. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Game } from '@bl/server';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import { serve, type Site } from '../../server/src/http.ts';

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((p) => p && existsSync(p));
const errors: string[] = [], text = (p: Page, q: string) => p.locator(q).first().innerText();
/** Continue until it is matchday. The days go by on the screen first. */
async function matchday(p: Page): Promise<void> { const on = p.getByRole('button', { name: 'Continue' }); if (await on.count()) { await on.click(); await p.getByRole('button', { name: /^(Skip|Quick result)$/ }).first().waitFor({ timeout: 60_000 }); const skip = p.getByRole('button', { name: 'Skip' }); if (await skip.count()) await skip.click().catch(() => undefined); await p.getByRole('button', { name: 'Quick result' }).waitFor({ timeout: 60_000 }).catch(async (e: Error) => { throw new Error(`${e.message}\nheader: ${await p.locator('header').innerText()}\ntoast: ${await p.locator('.toast').allInnerTexts()}`); }); } }
async function quick(p: Page, from: number, to: number): Promise<void> {
  for (let r = from; r <= to; r++) { await matchday(p); await p.getByRole('button', { name: 'Quick result' }).click(); await p.waitForFunction((n) => !document.querySelector('.toast') && (n === 38 ? document.querySelector('header .sub')!.textContent!.includes('Season over') : [...document.querySelectorAll('header button')].some((b) => b.textContent === 'Continue')) && !!document.querySelector('.report'), r); }
}
const nav = async (p: Page, name: string, ready: string) => { await p.locator('nav').getByRole('button', { name, exact: true }).click(); await p.waitForSelector(ready); };
const table = async (p: Page) => { await nav(p, 'Table', '.table2 tbody tr'); return text(p, '.table2 .card table'); };
const squad = async (p: Page) => { await nav(p, 'Squad', '.players tbody tr.pick'); return text(p, '.players'); };

test('a browser plays a full season and the save comes back exactly', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-season-')), pages = join(dir, 'dist'), log = { log: (_: string, m: string, d?: Record<string, unknown>) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } };
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  let site: Site = await serve(new Game(join(dir, 'saves')), pages, 0, log);
  const browser = await chromium.launch({ executablePath: browserPath!, headless: true }), port = site.port;
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(20_000);
    p.on('pageerror', (e) => errors.push(`page: ${e.message}`));
    await p.goto(`http://localhost:${port}`);
    await p.getByRole('button', { name: 'Online' }).click();
    await p.getByText('The host’s screen shows an address and a code').waitFor();
    await p.getByRole('button', { name: 'New game' }).click();
    await p.getByPlaceholder('Manager').fill('Test');
    await p.locator('.pickclub button').nth(2).click();
    await p.locator('button.go.big').click();
    await p.waitForSelector('.versus');

    // pick another shape, change an instruction, keep it as a tactic
    await nav(p, 'Team', '.man');
    const strikers = (n: number) => p.waitForFunction((k) => [...document.querySelectorAll('.man .lv i')].filter((x) => x.textContent === 'ST').length === k, n), phase = (name: string) => p.getByRole('button', { name, exact: true }).click();
    const choose = (name: string, f: string) => p.locator('.bar3').getByLabel(name, { exact: true }).selectOption(f), backs = (n: number) => p.waitForFunction((k) => [...document.querySelectorAll('.man .lv i')].filter((x) => x.textContent === 'CB').length === k, n);
    // clicks only select. A drag swaps two men, on the board and with the bench.
    const team = () => p.locator('.man .nm').allInnerTexts(), first = await team(), man = (i: number) => p.locator('.man').nth(i), bench = p.locator('.team .men').first().locator('button'), chosen = () => p.locator('.selected b').first().innerText();
    await man(2).click(); const one = await chosen(); await man(7).click();
    assert.notEqual(await chosen(), one); assert.deepEqual(await team(), first);
    await bench.nth(2).click(); assert.deepEqual(await team(), first); await bench.nth(2).click();
    await man(2).dragTo(man(3)); await p.waitForFunction((n) => document.querySelectorAll('.man .nm')[2]!.textContent !== n, first[2]!.replace(/\s+C$/, 'C'));
    const swapped = await team(); assert.equal(swapped[2]!.replace(/\s*C$/, ''), first[3]!.replace(/\s*C$/, '')); assert.equal(swapped[3]!.replace(/\s*C$/, ''), first[2]!.replace(/\s*C$/, ''));
    // the list moves once when the answer to the first swap arrives, so wait until it stands still
    for (let at = -1, calm = 0; calm < 4; ) { const y = (await bench.nth(2).boundingBox())!.y; calm = y === at ? calm + 1 : 0; at = y; await p.waitForTimeout(80); }
    await bench.nth(2).dragTo(man(3)); await p.waitForFunction((n) => document.querySelectorAll('.man .nm')[3]!.textContent !== n, swapped[3]!.replace(/\s+C$/, 'C'));
    // three formations: the base, with the ball, and without it. Changing one leaves the others alone.
    await choose('Base', '3-5-2'); await choose('With the ball', '4-4-2'); await choose('Without the ball', '4-4-2');
    await backs(3); await strikers(2);
    await phase('Without it'); await backs(2);
    // one striker drops into midfield without the ball, and stays up front with it
    await p.locator('.man:has(.lv i:text-is("ST"))').first().click();
    await p.locator('.spot[aria-label*="behind the strikers, lane 3"]').click();
    await strikers(1);
    assert.equal(await p.locator('.board svg path[marker-end]').count(), 1);
    await phase('With the ball'); await strikers(2); await backs(2);
    await phase('Base'); await strikers(2); await backs(3);
    assert.equal(await p.locator('.board svg path[marker-end]').count(), 0);
    await p.getByRole('button', { name: 'Instructions' }).click();
    await p.getByRole('group', { name: 'Tempo' }).getByRole('button', { name: 'Fast' }).click();
    await p.getByRole('button', { name: 'Use this team', exact: true }).click();
    await p.getByRole('button', { name: 'Team is set' }).waitFor();
    await p.getByPlaceholder('Name this one').fill('Two up front');
    await p.getByRole('button', { name: 'Save these tactics' }).click();
    await p.locator('.saved').waitFor();

    // the first match is watched: change of plan, substitution, timeout, half-time, end
    // the days: a calendar with this month, and the first match on its day
    await nav(p, 'Calendar', '.month .day'); assert.equal(await p.locator('.month .day.now').count(), 1); assert.equal(await p.locator('.month .day.game').count() >= 3, true);
    const before = await text(p, 'header .today'); await matchday(p); assert.notEqual(await text(p, 'header .today'), before);
    await p.locator('header .ready').click();
    await p.waitForSelector('.stage canvas');
    await p.waitForSelector('.men.live button');
    await p.getByRole('button', { name: '4×' }).click();
    await p.locator('aside').getByRole('button', { name: 'Tactics' }).click();
    await p.getByRole('group', { name: 'Mentality' }).getByRole('button', { name: 'Attacking' }).click();
    await p.getByRole('button', { name: 'Send to the team' }).click();
    await p.waitForSelector('.change');
    await p.locator('.controls .go').click();
    await p.waitForSelector('.pause h2:text("Timeout")');
    await p.locator('.pause .go').click();
    await p.locator('aside').getByRole('button', { name: 'Team', exact: true }).click();
    const on = await p.locator('.men.live').first().locator('button').nth(10).locator('.nm').innerText();
    await p.locator('.men.live').first().locator('button').nth(10).click();
    await p.locator('.men.live').nth(1).locator('button').last().click();
    await p.waitForFunction((name) => document.querySelectorAll('.men.live')[0]!.querySelectorAll('.nm')[10]!.textContent !== name, on);
    // a page that is loaded again in the middle of a match finds its way back
    await p.reload();
    await p.locator('.menu .cont').click();
    await p.waitForSelector('.stage canvas');
    await p.waitForSelector('.pause h2:text("Half-time")', { timeout: 60_000 });
    await p.locator('.pause .go').click();
    await p.getByRole('button', { name: 'Skip to the end' }).click();
    await p.getByRole('button', { name: 'Yes, to the end' }).click();
    await p.waitForSelector('.report');
    assert.match(await text(p, '.report .stack'), /Your changes[\s\S]*Timeout/);
    // the weekend may still have later kick-offs: it counts as played once they are in
    await p.waitForFunction(() => /Matchday [12] of 38/.test(document.querySelector('header .sub')!.textContent!));

    await p.locator('header').getByRole('button', { name: 'Menu' }).click();
    await p.getByRole('button', { name: 'Load game' }).click();
    await p.locator('.saves button').click();
    await p.waitForSelector('.versus');
    await quick(p, 2, 19);
    const half = [await table(p), await squad(p)];
    // stop the whole program and start it again
    await site.close();
    site = await serve(new Game(join(dir, 'saves')), pages, port, log);
    await p.goto(`http://localhost:${port}`);
    await p.locator('.menu .cont').click();
    await p.waitForSelector('.versus');
    assert.deepEqual([await table(p), await squad(p)], half);
    await nav(p, 'Team', '.saved');
    assert.match(await text(p, '.saved'), /Two up front/);
    await quick(p, 20, 38);
    await nav(p, 'Club', '.home');
    assert.match(await text(p, '.home .card'), /The season is over[\s\S]*You finished/);
    const end = [await table(p), await squad(p)];
    await p.reload();
    await p.locator('.menu .cont').click();
    await p.waitForSelector('.home');
    assert.deepEqual([await table(p), await squad(p)], end);
    const played = await table(p).then(() => p.locator('.table2 .card').first().locator('tbody tr td:nth-child(5)').allInnerTexts());
    assert.deepEqual([...new Set(played)], ['38']); assert.equal(played.length, 20);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
