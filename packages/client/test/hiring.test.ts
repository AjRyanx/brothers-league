/** The staff market in a real browser: an offer, a new man, an empty post and a new contract, all on one screen */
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
test('a manager hires, lets go and signs again', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-hire-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(1), g = new Game(join(dir, 'saves'), crew);
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Hire', 'hire', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const { file } = (await g.run('saves', undefined, 1))[0]!, squad = await g.run('squad', undefined, 1); await g.run('close', undefined, 1);
  // a contract that ends soon, and a scout with a record
  const db = openSave(join(dir, 'saves', file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); x.staff[1].people.find((p: { job: string }) => p.job === 'attack').ends = '2027-06-30'; x.staff[1].said = squad.slice(0, 6).map((p, i) => ({ player: p.id, name: p.name, position: p.position, by: 'scout', said: 3, found: 2 + i / 2 })); db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close();
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(25_000); p.on('pageerror', (e) => errors.push(e.message));
    const nav = p.locator('nav[aria-label=Screens]'), cards = p.locator('.people9 button'), side = p.locator('.one9'), rows = p.locator('.free9 tbody tr'), tab = (name: string) => p.getByRole('group', { name: 'Staff' }).getByRole('button', { name }).click();
    const fits = async (what: string) => { for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) {
      await p.setViewportSize({ width: w, height: h }); const bad = await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 ? ['the page scrolls'] : []), ...(document.documentElement.scrollWidth > innerWidth ? ['the page is too wide'] : []), ...[...document.querySelectorAll('.staff > .card')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `a card scrolls by ${e.scrollHeight - e.clientHeight}, ${e.scrollWidth - e.clientWidth}`), ...[...document.querySelectorAll('.free9')].filter((e) => e.scrollWidth > e.clientWidth + 1).map(() => 'the list is too wide'), ...[...document.querySelectorAll('.people9 button, .tx9 > *')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `cut off: ${(e as HTMLElement).innerText}`)]);
      if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${what}-${w}.png`) }); assert.deepEqual(bad, [], `${what} at ${w} by ${h}`); } await p.setViewportSize({ width: 1280, height: 620 }); };
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await nav.count()) await p.getByRole('button', { name: /^Continue/ }).first().click(); await nav.getByRole('button', { name: 'Staff' }).click(); await cards.first().waitFor();
    await cards.filter({ hasText: 'Chief scout' }).click(); await side.getByText('Right about 3 of 6').waitFor(); await fits('scout');
    await cards.filter({ hasText: 'Attacking coach' }).click(); await side.getByRole('button', { name: 'New contract' }).waitFor(); await fits('ends'); await side.getByRole('button', { name: 'New contract' }).click(); await side.getByLabel('Wage a year').waitFor(); await fits('contract');
    await tab('Market'); await rows.first().waitFor(); assert.ok(await rows.count() >= 20); await fits('market');
    await p.getByLabel('Post').selectOption('youth'); assert.equal(await rows.count(), 2); const page = await g.run('staff', undefined, 1), him = page.free.filter((q) => q.job === 'youth').find((q) => q.asks[1] <= page.most.youth)!; await rows.filter({ hasText: him.name }).click();
    const pay = side.getByLabel('Wage a year'); await pay.fill('1.9m'); assert.ok(await side.locator('.go').isDisabled()); await side.getByRole('button', { name: 'Offer that' }).click(); await side.locator('.go').click(); await side.getByText('The answer comes tomorrow morning').waitFor(); await fits('offer');
    await tab('My people'); await cards.filter({ hasText: `Waiting for ${him.name}` }).waitFor(); await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.getByRole('button', { name: 'See my staff' }).click(); await side.getByRole('heading', { name: him.name }).waitFor();
    await cards.filter({ hasText: 'Head physio' }).click(); await side.getByRole('button', { name: /^Let (him|her) go for/ }).click(); await side.getByRole('button', { name: /goes for good/ }).click(); await side.getByText('Nobody has this post').waitFor(); await fits('empty'); await side.getByRole('button', { name: 'Find somebody' }).click(); assert.ok((await rows.allInnerTexts()).every((t) => /Head physio/.test(t))); await rows.filter({ hasText: page.people.find((q) => q.job === 'physio')!.name }).click(); await side.getByText(/won’t come back/).waitFor(); await fits('back');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
