/** What came of his changes: only what he changed himself, with numbers that are true, on Home and in Looking back */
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
import { lookBack } from '../src/came.ts';

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('what he changed stands beside the match before, in counted numbers', { timeout: 420_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-came-')), g = new Game(join(dir, 'saves'), new Crew(2)), ME = 10, looks = async () => lookBack(await g.run('season.past', undefined, 1), ME), sheet = async () => (await g.run('team', undefined, 1)).sheet;
  const play = async () => { while (!(await g.run('home', undefined, 1)).kickoff) await g.run('continue', undefined, 1); return g.run('quick', undefined, 1); };
  try {
    g.summer = false; g.create('Came', 'came', [{ name: 'Leo', g: 'm', face: 1, club: ME }]);
    assert.deepEqual(await looks(), []);
    const one = await sheet(); await g.run('team.save', { sheet: { ...one, plan: { ...one.plan, start: 'mid', press: 1 } } }, 1); await play();
    assert.deepEqual((await looks()).map((l) => l.list), [[]], 'nothing to put the first match beside');
    // a different start of the press, another striker or midfielder, and one instruction
    const two = await sheet(), squad = await g.run('squad', { club: ME }, 1), at = 10, off = two.xi[at]!, on = two.bench.find((id) => { const m = squad.find((q) => q.id === id)!; return m.position !== 'GK' && !m.out; })!, asked = two.xi[5]!, had = two.asks.find((a) => a[0] === 5)?.[1] ?? [];
    await g.run('team.save', { sheet: { ...two, plan: { ...two.plan, start: 'high' }, xi: two.xi.with(at, on), bench: two.bench.map((id) => (id === on ? off : id)), asks: [...two.asks.filter((a) => a[0] !== 5), [5, [...had.filter((a) => a !== 'shoot more' && a !== 'shoot less'), had.includes('shoot more') ? 'shoot less' : 'shoot more']]] } }, 1);
    const sent = await sheet(), r = await play(), [last] = await looks(), keys = last!.list.map((c) => c.key), side = r.home === ME ? 0 : 1;
    assert.deepEqual(r.kick!.sheet, sent, 'the team as it was sent out'); assert.ok(keys.includes('start') && keys.includes(`in/${on}`) && keys.includes(`man/${asked}`)); assert.ok(keys.every((k) => ['start', `in/${on}`, `man/${asked}`].includes(k)), `nothing he did not do: ${keys}`);
    const c = r.kick!.counts, row = r.working!.rows.find((q) => q.key === 'press high'); assert.equal(c.high, row?.tries ?? 0, 'the same number as in the report'); assert.match(last!.list.find((x) => x.key === 'start')!.now, new RegExp(` ${c.high} times?$`));
    const goals = r.players.find((p) => p.id === on)!.goals; assert.equal(/goal/.test(last!.list.find((x) => x.key === `in/${on}`)!.now), goals > 0);
    for (const [all, came] of [c.again, c.breaks, c.keeper, c.switches, c.crosses, c.duels, c.far, c.theirCrosses]) assert.ok(came <= all);
    assert.equal(c.corners[0], r.stats[side].cor, 'as many corners as in the statistics'); assert.ok(c.from.reduce((a, b) => a + b, 0) <= r.stats[side].sh && c.against.reduce((a, b) => a + b, 0) <= r.stats[side ? 0 : 1].sh);
    // it is still there after the save is opened again, and nothing changed means nothing listed
    const file = (await g.run('saves', undefined, 1)).find((s) => s.name === 'Came')!.file; await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual((await looks())[0]!.list, last!.list);
    if (!browserPath) return;
    const pages = join(dir, 'dist'), errors: string[] = []; await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
    const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath, headless: true });
    try {
      const p = await browser.newPage({ viewport: { width: 1366, height: 640 } }), shot = async (name: string) => { if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); }; p.setDefaultTimeout(30_000); p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(`http://localhost:${site.port}`); const card = p.locator('.card', { hasText: 'What came of it' }); await p.locator('.hero').or(p.getByRole('button', { name: /^Continue/ })).first().waitFor(); if (!(await p.locator('.hero').count())) await p.getByRole('button', { name: /^Continue/ }).first().click(); await card.waitFor();
      assert.equal(await card.locator('.came1>span').count(), Math.min(3, last!.list.length)); for (const [w, h] of [[1366, 640], [1366, 768], [1920, 1080]] as const) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600); await shot(`c-home-${w}-${h}`); assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)); assert.ok(await card.evaluate((e) => { const c = e.getBoundingClientRect(); return [...e.querySelectorAll('.came1>span>*')].every((x) => x.getBoundingClientRect().bottom <= c.bottom && x.scrollWidth <= x.clientWidth + 1); }), `cut off at ${w} by ${h}`); }
      await p.setViewportSize({ width: 1366, height: 640 }); await p.getByRole('button', { name: 'Looking back' }).click(); await p.locator('.drawer .gone1').first().waitFor(); await p.waitForTimeout(400); await shot('c-back'); assert.equal(await p.locator('.drawer .gone1').count(), 2); await p.keyboard.press('Escape');
      await card.locator('button.came').click(); await p.waitForSelector('.report'); assert.deepEqual(errors, []);
    } finally { await browser.close(); site.close(); }
  } finally { g.close?.(); rmSync(dir, { recursive: true, force: true }); }
});
