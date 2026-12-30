/** Training in a real browser: a focus, extra time, January's words and the physio's question, all on one screen */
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
test('a manager sets the training and lets a man play early', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-train-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(1), g = new Game(join(dir, 'saves'), crew);
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Train', 'train', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const { file } = (await g.run('saves', undefined, 1))[0]!, coaches = (await g.run('training', undefined, 1)).coaches, star = [...await g.run('squad', undefined, 1)].sort((a, b) => b.ovr! - a.ovr!)[0]!; await g.run('close', undefined, 1);
  // a January that July has answered, and his best man one match from being back
  const db = openSave(join(dir, 'saves', file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); x.staff[1].report = { year: 2026, men: coaches.flatMap((c) => c.men.map((m, i) => ({ player: m.id, by: c.job, says: (i % 3) - 1, found: (i % 2) }))) }; db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x));
  const r = db.prepare('SELECT state_json AS j FROM player_seasons WHERE player_id = ?').get(star.id) as { j: string }; db.prepare('UPDATE player_seasons SET state_json = ? WHERE player_id = ?').run(JSON.stringify({ ...JSON.parse(r.j), injured: 1, injury: 'a muscle strain' }), star.id); db.close();
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(25_000); p.on('pageerror', (e) => errors.push(e.message));
    const nav = p.locator('nav[aria-label=Screens]'), cards = p.locator('.people9 button'), side = p.locator('.one9'), rows = p.locator('.free9 tbody tr'), tab = (name: string) => p.getByRole('group', { name: 'Staff' }).getByRole('button', { name }).click(), coach = (name: string) => p.getByRole('group', { name: 'Coach' }).getByRole('button', { name }).click();
    const fits = async (what: string) => { for (const [w, h] of [[1280, 620], [1366, 768], [1920, 1080]] as const) {
      await p.setViewportSize({ width: w, height: h }); const bad = await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 ? ['the page scrolls'] : []), ...(document.documentElement.scrollWidth > innerWidth ? ['the page is too wide'] : []), ...[...document.querySelectorAll('.staff > .card')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `a card scrolls by ${e.scrollHeight - e.clientHeight}, ${e.scrollWidth - e.clientWidth}`), ...[...document.querySelectorAll('.free9')].filter((e) => e.scrollWidth > e.clientWidth + 1).map(() => 'the list is too wide'), ...[...document.querySelectorAll('.focus9 button, .focus9 span')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `cut off: ${(e as HTMLElement).innerText}`)]);
      if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${what}-${w}.png`) }); assert.deepEqual(bad, [], `${what} at ${w} by ${h}`); } await p.setViewportSize({ width: 1280, height: 620 }); };
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await nav.count()) await p.getByRole('button', { name: /^Continue/ }).first().click(); await nav.getByRole('button', { name: 'Staff' }).click(); await cards.first().waitFor();
    await tab('Training'); await rows.first().waitFor(); await fits('attack');
    for (const [name, n] of [['Defence', 6], ['Goalkeepers', 5], ['Youngsters', 3]] as const) { await coach(name); assert.equal(await side.locator('.focus9 button').count(), n); await fits(name.toLowerCase()); }
    await coach('Defence'); const boxes = p.locator('.free9 input[type=checkbox]'); assert.equal(await p.locator('.free9 input:checked').count(), 3); await side.getByText('chose the youngest who play').waitFor();
    await side.getByRole('button', { name: /^Heading/ }).click(); await side.getByRole('button', { name: /^Heading/, pressed: true }).waitFor(); await side.getByText('Men learn less of everything else.').waitFor();
    await p.locator('.free9 input:checked').first().click(); await side.getByText('You chose.').waitFor(); assert.equal(await p.locator('.free9 input:checked').count(), 2); await p.locator('.free9 input:not(:checked):not(:disabled)').last().click(); await p.locator('.free9 input:not(:checked):disabled').first().waitFor(); assert.ok(await boxes.count() > 3); await fits('chosen');
    const saved = (await g.run('training', undefined, 1)).coaches.find((c) => c.job === 'defence')!; assert.ok(saved.own && saved.focus === 'heading' && saved.men.filter((m) => m.special).length === 3);
    await side.getByRole('button', { name: /^Let (him|her) choose/ }).click(); await side.getByText('chose the youngest who play').waitFor();
    // the physio asks at the Continue button
    await nav.getByRole('button', { name: 'Home' }).click(); await p.getByRole('button', { name: new RegExp(`${star.name} is nearly back`) }).first().click(); await p.getByText(`${star.name} could play one match early.`).waitFor(); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, 'early.png') });
    await p.getByRole('button', { name: 'He plays', exact: true }).click(); await p.getByText('You can put him in your team').waitFor(); assert.equal((await g.run('home', undefined, 1)).early, undefined);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
