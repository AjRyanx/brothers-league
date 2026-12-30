/** Money jobs in a real browser: the limits, a suggestion with a yes, and advice on an offer, on one screen */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game, openSave } from '@bl/server';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('a manager sets limits, hands money jobs over and says yes to a suggestion', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-purse-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(1), g = new Game(join(dir, 'saves'), crew);
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Purse', 'window', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  const db = openSave(join(dir, 'saves', file)); db.exec("UPDATE player_seasons SET state_json = json_set(state_json, '$.memory.seen', 25)"); db.close();
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(25_000); p.on('pageerror', (e) => errors.push(e.message));
    const nav = p.locator('nav[aria-label=Screens]'), money = async () => (await g.run('jobs', undefined, 1)).money, until = async (what: () => Promise<boolean>, why: string) => { for (let i = 0; i < 60 && !await what(); i++) await p.waitForTimeout(100); assert.ok(await what(), why); }, hand = (job: string, name: string) => p.getByRole('group', { name: job }).getByRole('button', { name }).click();
    const fits = async (what: string) => { for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) {
      await p.setViewportSize({ width: w, height: h }); const bad = await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 ? ['the page scrolls'] : []), ...(document.documentElement.scrollWidth > innerWidth ? ['the page is too wide'] : []), ...[...document.querySelectorAll('.staff > .card')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `a card scrolls by ${e.scrollHeight - e.clientHeight}, ${e.scrollWidth - e.clientWidth}`), ...[...document.querySelectorAll('.free9')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `the list is too big ${e.scrollWidth - e.clientWidth} ${e.scrollHeight - e.clientHeight}`), ...[...document.querySelectorAll('.purse9 .seg button, .purse9 select, .pos9 button')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `cut off: ${(e as HTMLElement).innerText}`)]);
      if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${what}-${w}.png`) }); assert.deepEqual(bad, [], `${what} at ${w} by ${h}`); } await p.setViewportSize({ width: 1280, height: 620 }); };
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await nav.count()) await p.getByRole('button', { name: /^Continue/ }).first().click();
    await nav.getByRole('button', { name: 'Staff' }).click(); await p.getByRole('group', { name: 'Staff' }).getByRole('button', { name: 'Jobs' }).click(); await p.getByRole('group', { name: 'Kind of job' }).getByRole('button', { name: 'Money' }).click(); assert.equal(await p.locator('.purse9 section').count(), 4); await p.locator('.pos9 button').first().waitFor(); await fits('money');
    const one = p.getByLabel('Most for one man'); await one.fill('lots'); await one.press('Enter'); assert.ok(!/lots/.test(await one.inputValue()), 'nonsense goes back'); await one.fill('5m'); await one.press('Enter'); await until(async () => (await money()).limits.buy.one === 5e6, 'the limit is saved');
    await p.getByLabel('Lowest price').selectOption('90'); await until(async () => (await money()).limits.offers.share === 90, 'the share'); const men = (await money()).men; for (const m of men.slice(4, 7)) { await p.getByLabel('Never sold').selectOption(String(m.id)); await p.getByRole('button', { name: `${m.name} may be sold again` }).waitFor(); } await p.getByRole('button', { name: `${men[4]!.name} may be sold again` }).click(); await until(async () => (await money()).limits.offers.never.length === 2, 'never sold');
    await p.locator('.pos9 button', { hasText: 'ST' }).click(); await until(async () => (await money()).limits.buy.positions.join() === 'ST', 'positions'); await p.locator('.pos9 button', { hasText: 'ST' }).click(); await until(async () => !(await money()).limits.buy.positions.length, 'none again');
    await hand('Buy players', 'Prepare it'); await until(async () => (await money()).jobs.find((j) => j.job === 'buy')!.hand === 'ask', 'handed over'); await hand('Lend out youngsters', 'They do it'); await until(async () => (await money()).jobs.find((j) => j.job === 'lend')!.hand === 'he', 'lending'); await p.locator('.log9 li').first().waitFor(); await fits('money-set');
    // the scout asks at the Continue button, and a yes makes the offer
    const idea = (await g.run('home', undefined, 1)).ideas!.find((i) => i.job === 'buy')!; assert.ok(idea); await nav.getByRole('button', { name: 'Home' }).click(); await p.getByRole('button', { name: new RegExp(idea.short) }).first().click(); await p.getByText(idea.title).waitFor(); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, 'money-ask.png') });
    await p.getByRole('button', { name: 'See him' }).click(); await p.getByText(idea.title).waitFor({ state: 'detached' }); assert.equal((await g.run('home', undefined, 1)).ideas!.length, 1, 'looking at him is no answer'); await nav.getByRole('button', { name: 'Home' }).click(); await p.getByRole('button', { name: new RegExp(idea.short) }).first().click();
    await p.getByRole('button', { name: 'Make the offer' }).click(); await until(async () => (await g.run('deals', undefined, 1)).offers.length === 1, 'the offer is made'); assert.ok((await g.run('deals', undefined, 1)).offers[0]!.fee <= 5e6); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
