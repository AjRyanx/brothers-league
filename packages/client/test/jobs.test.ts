/** The Jobs page in a real browser: handing jobs over, a question at the Continue button, and what was done, on one screen */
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
test('a manager hands jobs over, answers a question and reads what was done', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-jobs-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(1), g = new Game(join(dir, 'saves'), crew);
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Jobs', 'jobs', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const { file } = (await g.run('saves', undefined, 1))[0]!, team = (await g.run('team', {}, 1)).sheet, today = (await g.run('home', undefined, 1)).date; await g.run('close', undefined, 1);
  const db = openSave(join(dir, 'saves', file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j), said = ['Federico Olivera and Harrison Thackray in for Kyle Underhill and Matteo Palumbo.', 'Against Ashmere Rovers: Somebody watches Ieuan Cadwaladr. Their back line stands high, so we counter behind it.', 'Kyle Underhill learns a habit: he curls it. About 8 weeks.'];
  x.staff[1].did = Array.from({ length: 12 }, (_, i) => ({ date: today, job: 'eleven', by: 'assistant', name: 'Liam Ridley', text: said[i % 3], link: 'team' })); x.staff[1].idea = 1; x.staff[1].ideas = [{ id: 1, job: 'takers', by: 'attack', made: today, until: '2099-01-01', short: 'Set pieces', title: 'Shall somebody else take the penalties?', text: 'I see them in training every day.', yes: 'Yes', quiet: 'Say nothing, and it stays as it is.', act: { is: 'takers', penalties: team.xi[7], corners: team.xi[8] } }];
  db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close();
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(25_000); p.on('pageerror', (e) => errors.push(e.message));
    const nav = p.locator('nav[aria-label=Screens]'), rows = p.locator('.jobs9 tbody tr'), hand = (job: string, name: string) => p.getByRole('group', { name: job }).getByRole('button', { name }), jobs = async () => Object.fromEntries((await g.run('jobs', undefined, 1)).jobs.map((j) => [j.job, j.hand]));
    const fits = async (what: string) => { for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) {
      await p.setViewportSize({ width: w, height: h }); const bad = await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 ? ['the page scrolls'] : []), ...(document.documentElement.scrollWidth > innerWidth ? ['the page is too wide'] : []), ...[...document.querySelectorAll('.staff > .card')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `a card scrolls by ${e.scrollHeight - e.clientHeight}, ${e.scrollWidth - e.clientWidth}`), ...[...document.querySelectorAll('.free9')].filter((e) => e.scrollWidth > e.clientWidth + 1).map(() => 'the list is too wide'), ...[...document.querySelectorAll('.jobs9 button, .jobs9 td')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `cut off: ${(e as HTMLElement).innerText}`)]);
      if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${what}-${w}.png`) }); assert.deepEqual(bad, [], `${what} at ${w} by ${h}`); } await p.setViewportSize({ width: 1280, height: 620 }); };
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await nav.count()) await p.getByRole('button', { name: /^Continue/ }).first().click();
    // the question first, then one line that leads to the list
    await p.getByRole('button', { name: /Set pieces/ }).first().waitFor(); const line = p.getByRole('button', { name: 'Your staff did 12 things this week.' }); for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) { await p.setViewportSize({ width: w, height: h }); assert.ok(await line.isVisible()); assert.ok(await line.evaluate((e) => { const a = e.getBoundingClientRect(), b = e.closest('.card')!.getBoundingClientRect(); return a.bottom <= b.bottom && a.bottom <= innerHeight; }), `the line can be seen at ${w}`); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `home-${w}.png`) }); }
    await p.setViewportSize({ width: 1280, height: 620 }); await p.getByRole('button', { name: /Set pieces/ }).first().click(); await p.getByText('Shall somebody else take the penalties?').waitFor(); await p.getByRole('button', { name: 'Yes', exact: true }).click(); await p.getByText('Shall somebody else take the penalties?').waitFor({ state: 'detached' });
    const now = (await g.run('team', {}, 1)).sheet; assert.equal(now.xi[now.penalties], team.xi[7]); assert.equal((await g.run('home', undefined, 1)).ideas!.length, 0);
    await line.click(); await rows.first().waitFor(); assert.equal(await rows.count(), 9); assert.equal(await p.locator('.log9 li').count(), 12); await fits('jobs');
    await hand('Substitutions during the match', 'They do it').click(); await p.locator('.jobs9 [aria-label^=Substitutions] button[aria-pressed=true]', { hasText: 'They do it' }).waitFor(); assert.equal((await jobs()).subs, 'he'); assert.equal(await p.getByRole('group', { name: 'Substitutions during the match' }).getByRole('button').count(), 2);
    const all = p.getByRole('checkbox', { name: 'Look after everything' }); await all.click(); await p.waitForFunction(() => document.querySelectorAll('.jobs9 button[aria-pressed=true]').length === 9 && [...document.querySelectorAll('.jobs9 button[aria-pressed=true]')].every((b) => b.textContent === 'They do it')); assert.ok(Object.values(await jobs()).every((h) => h === 'he')); await fits('everything');
    await hand('Pick the eleven and the bench', 'I do it').click(); await p.waitForFunction(() => !(document.querySelector('.bar9 input') as HTMLInputElement).checked); assert.equal((await jobs()).eleven, 'me'); assert.equal((await jobs()).rest, 'he');
    // on the morning of his match the line stands there too, and still fits
    await hand('Pick the eleven and the bench', 'They do it').click(); await p.waitForFunction(() => (document.querySelector('.bar9 input') as HTMLInputElement).checked); await nav.getByRole('button', { name: 'Home' }).click();
    for (let i = 0; i < 80 && !await p.locator('.eve3').count(); i++) { await p.evaluate(() => document.querySelector<HTMLButtonElement>('header .ready:not([disabled])')?.click()); await p.waitForTimeout(400); }
    await p.locator('.eve3').waitFor(); assert.equal(await p.locator('.eve3 .did9').count(), (await g.run('home', undefined, 1)).did!.length ? 1 : 0); assert.deepEqual((await g.run('home', undefined, 1)).problems, []); for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) { await p.setViewportSize({ width: w, height: h }); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `eve-${w}.png`) }); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.eve3 > .card')].filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => `${(e as HTMLElement).innerText.slice(0, 20)} ${e.scrollHeight - e.clientHeight}`)), [], `match morning at ${w}`); }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
