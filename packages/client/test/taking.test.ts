/** Taking a brother's physio, and staff who want something, in a real browser */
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
test('a manager takes a physio from his brother, and his brother can keep her', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-take-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(1), g = new Game(join(dir, 'saves'), crew); g.summer = false;
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Take', 'taken', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Anton', g: 'm', face: 2, club: 9 }]); const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  const db = openSave(join(dir, 'saves', file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); for (const q of [1, 2]) x.staff[q].courted = '2026-06-01'; x.staff[1].wishes = [{ id: 1, job: 'attack', is: 'raise', wage: 250e3, why: '6 of my 12 men have gained on the rest of the league.', made: '2026-08-01', until: '2026-08-13' }, { id: 2, job: 'defence', is: 'football', made: '2026-08-01', until: '2026-08-13' }]; x.staff[1].people.find((q: { job: string }) => q.job === 'scout').sore = 'refused'; db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close();
  await g.run('open', { file }, 1); const his = (await g.run('staff.others', { job: 'youth' }, 2)).find((r) => r.brother)!; await g.run('staff.offer', { from: 10, job: 'youth', wage: his.asks[1], years: 2 }, 2);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(25_000); p.on('pageerror', (e) => errors.push(e.message));
    const nav = p.locator('nav[aria-label=Screens]'), side = p.locator('.one9'), rows = p.locator('.free9 tbody tr'), group = (name: string, b: string) => p.getByRole('group', { name, exact: true }).getByRole('button', { name: b }).click();
    const fits = async (what: string) => { for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) {
      await p.setViewportSize({ width: w, height: h }); const bad = await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 ? ['the page scrolls'] : []), ...(document.documentElement.scrollWidth > innerWidth ? ['the page is too wide'] : []), ...[...document.querySelectorAll('.staff > .card, .visit, .say, .proof')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `a card scrolls by ${e.scrollHeight - e.clientHeight}, ${e.scrollWidth - e.clientWidth}`), ...[...document.querySelectorAll('.free9')].filter((e) => e.scrollWidth > e.clientWidth + 1).map(() => 'the list is too wide'), ...[...document.querySelectorAll('.people9 button, .tx9 > *')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `cut off: ${(e as HTMLElement).innerText}`)]);
      if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${what}-${w}.png`) }); assert.deepEqual(bad, [], `${what} at ${w} by ${h}`); } await p.setViewportSize({ width: 1280, height: 620 }); };
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await nav.count()) await p.getByRole('button', { name: /^Continue/ }).first().click();
    // his brother wants somebody: that stands first
    await nav.getByRole('button', { name: 'Home' }).click(); await p.getByRole('button', { name: new RegExp(`Anton wants ${his.name}`) }).first().click(); await p.getByText('Anton wants me. Do I stay?').waitFor(); await fits('wanted');
    await p.getByRole('button', { name: /^Pay .* a year/ }).click(); await p.getByText('Anton wants me. Do I stay?').waitFor({ state: 'detached' }); assert.ok((await g.run('staff', undefined, 1)).people.find((q) => q.job === 'youth')!.wage > his.asks[1] * 0.9);
    await p.getByText('Can we talk about my contract?').or(p.getByText('I no longer believe in the way we play.')).first().waitFor(); await fits('wish');
    await nav.getByRole('button', { name: 'Staff' }).click(); await p.locator('.people9 button', { hasText: 'Chief scout' }).click(); await side.getByText('Easier for other clubs to take.').waitFor(); await fits('sore');
    await group('Staff', 'Market'); await group('Where they are', 'At a club'); await p.getByLabel('Post').selectOption('physio'); await rows.filter({ has: p.locator('td > b', { hasText: 'Anton' }) }).waitFor(); assert.equal(await rows.count(), 31); await fits('others'); await p.getByLabel('Post').selectOption('attack'); await p.locator('.free9 th', { hasText: 'Believes in' }).waitFor(); await fits('coaches'); await p.getByLabel('Post').selectOption('physio'); await rows.filter({ has: p.locator('td > b', { hasText: 'Anton' }) }).click();
    await side.getByRole('button', { name: /^Offer/ }).click(); await side.getByText(/can keep/).waitFor(); await fits('offered'); assert.equal((await g.run('home', undefined, 2)).wants!.length, 1); await side.getByRole('button', { name: 'Take the offer back' }).click(); await side.getByRole('button', { name: /^Offer/ }).waitFor(); assert.equal((await g.run('home', undefined, 2)).wants!.length, 0); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('the physio wants to rest a man, and a coach sees it differently', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-two-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(1), g = new Game(join(dir, 'saves'), crew); g.walk = 0; g.summer = false;
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Two', 'two', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const { next } = await g.run('home', undefined, 1); for (let i = 0; (await g.run('home', undefined, 1)).date < next!.date; i++) { assert.ok(i < 40); await g.run('continue', { to: next!.date }, 1); }
  // a man of the eleven who is far better than whoever could take his place is tired
  const { sheet } = await g.run('team', undefined, 1), squad = await g.run('squad', undefined, 1), star = squad.filter((q) => sheet.xi.includes(q.id) && q.position !== 'GK').map((q) => ({ q, gap: (q.ovr ?? 0) - Math.max(0, ...squad.filter((r) => !sheet.xi.includes(r.id) && (r.position === q.position || r.others.includes(q.position))).map((r) => r.ovr ?? 0)) })).filter((r) => r.gap >= 4 && r.gap < 30).sort((a, b) => b.gap - a.gap)[0]!.q;
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); const db = openSave(join(dir, 'saves', file)); db.prepare("UPDATE player_seasons SET state_json = json_set(state_json, '$.energy', 50) WHERE player_id = ?").run(star.id); db.close(); await g.run('open', { file }, 1);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(25_000); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(`http://localhost:${site.port}`); const ask = p.getByRole('button', { name: new RegExp(`${star.name} is tired`) }).first(); await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await p.locator('nav[aria-label=Screens]').count()) await p.getByRole('button', { name: /^Continue/ }).first().click();
    await ask.click(); await p.locator('.against9').waitFor(); assert.match(await p.locator('.against9').innerText(), new RegExp(`${star.name} has to play`)); await p.waitForTimeout(800); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, 'two.png') });
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.visit,.say,.proof')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className} ${e.scrollHeight - e.clientHeight}`)), []); assert.equal(await p.locator('.visit .row.wrap .go').count(), 0, 'neither answer is the obvious one'); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
