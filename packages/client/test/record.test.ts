/** Looking back in a real browser: the signings, what came of one, and who can be trusted. The record itself is put into the save, the rules are tested in `server/test/lookback.test.ts`. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DRAFTS, FIGURES } from '@bl/engine';
import { Crew, Game } from '@bl/server';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { openSave } from '../../server/src/db.ts';
import { serve } from '../../server/src/http.ts';

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('a manager looks back at his signings', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 300_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-record-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2)); g.summer = false;
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Look', 'back', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const squad = await g.run('squad', undefined, 1), { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  const put = (change: (x: any) => void) => { const db = openSave(join(dir, 'saves', file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); change(x); db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close(); };
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(e.message));
    const enter = async () => { await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await p.locator('nav[aria-label=Screens]').count()) await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.waitForSelector('nav[aria-label=Screens]'); await p.locator('nav[aria-label=Screens] button', { hasText: 'Transfers' }).click(); await p.getByRole('button', { name: 'Looking back', exact: true }).click(); };
    const fits = async (what: string) => { const v = await p.evaluate(() => { const e = document.documentElement; return [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth, ...[...document.querySelectorAll('.record1, .record1 .long, .market .head')].map((x) => x.scrollWidth - x.clientWidth)]; }); assert.ok(v.every((n) => n <= 1), `${what}: ${v}`); };
    await enter(); await p.locator('.record1 h3', { hasText: 'Nobody has joined you yet' }).waitFor(); await p.locator('.back1', { hasText: 'You have not saved a profile yet' }).waitFor(); await fits('empty');
    await g.run('close', undefined, 1);
    const parts = DRAFTS.winger!.parts, above = (v: number) => FIGURES.map(() => v), one = (i: number, tier: number, is?: number) => ({ id: squad[i]!.id, name: squad[i]!.name, position: squad[i]!.position, date: '2026-07-20', year: 2026, round: 0, played: 0, age: 24, from: 3, division: 1, fee: 8e6, said: { tier, analyst: tier + 0.5, scout: tier }, before: { work: 'WG', division: 1, matches: 5, minutes: 400, above: above(82), over: 3 }, by: [{ id: 1, name: 'Wide men', parts, score: 82, now: 55 }], ...(is && { found: { date: '2026-11-01', tier: is, apps: 10, of: 12, worth: 5e6, after: { work: 'WG', division: 1, matches: 10, minutes: 800, above: above(55), over: 0 }, why: ['His numbers came from only 5 matches when you bought him.'] } }) });
    put((x) => {
      x.signed = { 1: [one(2, 3), one(3, 3.5, 2), one(4, 3, 3), one(5, 2, 3)] }; x.profiles = { 1: [{ id: 1, name: 'Wide men', work: 'WG', parts }] }; x.trials = { 1: { 1: { key: 'old', done: [] } } };
      x.fashion = { month: '2026-07', now: { tackles: 0.7, past: 0.3 }, hot: ['past', 'tackles'], buys: [], men: {} };
      const room = x.staff[1]; room.matches = 12; room.said = Array.from({ length: 12 }, (_, i) => ({ player: 5000 + i, name: 'Nobody', position: 'ST', by: 'scout', said: i % 2 ? 3 : 4, found: 3, other: true, kinds: i % 2 ? [] : ['young'], miss: i % 2 ? 0 : 5 + (i % 3) }));
    });
    await enter(); const rows = p.locator('.record1 tbody tr'); await rows.first().waitFor(); assert.equal(await rows.count(), 4); assert.deepEqual((await p.locator('.came1').allInnerTexts()).sort(), ['As expected', 'Better than expected', 'Worse than expected']); await p.locator('.record1 .sum1', { hasText: '2 of 3 signings were as good as expected' }).waitFor(); await fits('signings');
    const trust = p.locator('.back1'); await trust.getByText('Right about 6 of 12').waitFor(); await trust.getByText('Your scout rated 6 of 6 men of 22 and younger too high.').waitFor(); await trust.locator('b', { hasText: 'Wide men' }).waitFor();
    // one of them: said, turned out, why, and his numbers then and now
    await rows.filter({ hasText: 'Worse than expected' }).locator('.link.name').click(); await trust.getByText('His numbers came from only 5 matches').waitFor(); assert.equal(await trust.locator('.facts9 .lvl').count(), 3); assert.deepEqual((await trust.locator('.then1 tbody tr').first().locator('td').allInnerTexts()).slice(1), ['82', '55']); await fits('one man');
    await trust.getByRole('button', { name: 'Profiles and staff' }).click(); await trust.getByRole('button', { name: 'Your scout' }).click(); await p.locator('.one9', { hasText: 'Right about 6 of 12 men, also of those you did not buy.' }).waitFor();
    // what the market has learned stands above the news, the dearest first
    await p.locator('nav[aria-label=Screens] button', { hasText: 'Transfers' }).click(); await p.getByRole('button', { name: 'News', exact: true }).click(); await p.waitForSelector('.fashion1'); assert.deepEqual(await p.locator('.fashion1 li').allInnerTexts(), ['ball-winners, much more', 'men who go past opponents']); assert.equal(await p.locator('.fashion1 [data-club]').count(), 4); await fits('the news');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
