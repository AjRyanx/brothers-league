/** After the final whistle: scenes, places and speeds, and on screen what he skips and what each setting shows. The result is saved before any of it. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import { FRAME } from '@bl/server/protocol';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';
import { type Closing, closingAt, FullTime } from '../src/match/fulltime.ts';
import { FROM, PLAYS, rest, REST } from '../src/match/ceremony.ts';

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((p) => p && existsSync(p));
const last = new Int16Array(FRAME.size); for (let i = 0; i < 22; i++) { last[i * 2] = i < 11 ? 400 + i * 440 : 10100 - (i - 11) * 440; last[i * 2 + 1] = 400 + ((i * 7) % 11) * 600; }
const from = (i: number) => ({ x: last[i * 2]! / 100 - 52.5, z: last[i * 2 + 1]! / 100 - 34 }), off = (...gone: number[]) => Array.from({ length: 22 }, (_, i) => gone.includes(i));
const PARTS: [Closing, number, number][] = [['joy', 0, 3.4], ['gloom', 3.4, 5.4], ['hands', 0, 4.4], ['thanks', 5.4, 8], ['card', 8, 12]];

test('a win and a draw have their own scenes, and each setting its length', () => {
  const at = (drawn: boolean, how: 'full' | 'short' | 'off') => [-1, 1, 4, 6, 9].map((t) => closingAt(t, drawn, how));
  assert.deepEqual(at(false, 'full'), ['joy', 'joy', 'gloom', 'thanks', 'card']); assert.deepEqual(at(true, 'full'), ['hands', 'hands', 'hands', 'thanks', 'card']);
  for (const how of ['short', 'off'] as const) assert.ok(at(false, how).every((s) => s === 'card'));
});
test('nobody jumps within a scene, nobody stands in another man, and a man who was sent off is not there', () => {
  for (const winner of [0, 1, undefined] as const) {
    const show = new FullTime({ winner, first: [9, 15], off: off(4) }); assert.deepEqual([show.order[9], show.order[15], show.order[4]], [0, 0, 99]);
    for (const [scene, a, b] of PARTS) {
      if ((scene === 'hands') !== (winner === undefined) && scene !== 'thanks' && scene !== 'card') continue;
      for (let t = a; t < b; t += 0.05) {
        const now = Array.from({ length: 22 }, (_, i) => show.man(i, scene, t, from(i))), then = Array.from({ length: 22 }, (_, i) => show.man(i, scene, t + 0.05, from(i)));
        now.forEach((p, i) => { const v = Math.hypot(then[i]!.x - p.x, then[i]!.z - p.z) / 0.05; assert.ok(v < 5, `${winner} ${scene} ${i} at ${t.toFixed(2)}: ${v.toFixed(1)} m/s`); });
        // the men in the picture
        now.forEach((p, i) => { if (i === 4) return; for (let j = i + 1; j < 22; j++) { const q = now[j]!; if (j !== 4 && show.order[i]! < 7 && show.order[j]! < 7) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.4, `${winner} ${scene}: ${i} and ${j} at ${t.toFixed(2)}`); } });
      }
    }
    assert.deepEqual([...show.frame(30, 'joy', last).subarray(8, 10)], [...last.subarray(8, 10)]);
  }
});
test('the cup lift and the champions: all of the club, nobody in another man and nobody at a sprint', () => {
  assert.deepEqual([9, 18, 25, 33, 38, 43].map((t) => closingAt(t, false, 'full', 'cup')), ['medals', 'climb', 'lift', 'round', 'photo', 'card']); assert.equal(closingAt(9, false, 'short', 'cup'), 'card');
  assert.deepEqual([1, 9, 18, 25, 33, 38, 43, 47, 51, 55].map((t) => closingAt(t, false, 'full', 'title')), ['joy', 'honour', 'climb', 'lift', 'round', 'photo', 'lap1', 'lap2', 'lap3', 'card']); assert.deepEqual([1, 7, 16].map((t) => closingAt(t, true, 'full', 'party')), ['joy', 'party', 'card']);
  for (const feast of ['cup', 'title', 'party'] as const) for (const winner of [0, 1] as const) {
    const show = new FullTime({ winner, first: [9, 15], off: off(), feast }), { parts, card } = PLAYS[feast], ends = [...parts.map((p) => FROM[p]), card];
    parts.forEach((part, n) => {
      for (let t = ends[n]!; t + 0.05 < ends[n + 1]!; t += 0.05) {
        const at = (u: number) => [...Array.from({ length: 22 }, (_, i) => (show.gone(i, part) ? undefined : show.man(i, part, u, from(i)))), ...REST.map((_, k) => rest(k, part, u, show.side))], now = at(t), then = at(t + 0.05);
        now.forEach((p, i) => { if (!p) return; assert.ok(Math.hypot(then[i]!.x - p.x, then[i]!.z - p.z) / 0.05 < 5, `${feast} ${part} ${i} at ${t.toFixed(2)}`); for (let j = i + 1; j < now.length; j++) { const q = now[j]; if (q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.5, `${feast} ${part}: ${i} and ${j} at ${t.toFixed(2)}`); } });
      }
    });
  }
});
test('on screen: the result is in the save first, he skips to the card and on, Short shows the card and Off nothing', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 150_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-full-')), pages = join(dir, 'dist'), errors: string[] = [];
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const game = new Game(join(dir, 'saves'), new Crew(2)), site = await serve(game, pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true }); game.walk = 0;
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }), button = (name: string | RegExp) => p.getByRole('button', { name }), card = p.locator('.card8'), report = p.locator('.report'); p.setDefaultTimeout(30_000); p.on('pageerror', (e) => errors.push(`page: ${e.message}`));
    await site.room.run([...site.room.links][0] ?? { local: true, from: '', seat: 1, send() {}, close() {} }, 'new', { name: 'Alone', manager: 'Dan', seed: 'seven', club: 10, g: 'm', face: 1 }); await site.room.game.run('scouts', { stops: false }, 1);
    await p.goto(`http://localhost:${site.port}`); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero');
    const toTheEnd = async (how: string) => { await p.evaluate((h) => localStorage.setItem('bl-presentation', h), how); await p.reload(); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero'); for (let i = 0; i < 60 && !(await button('Quick result').count()); i++) { await p.evaluate(() => document.querySelector<HTMLButtonElement>('header .ready:not([disabled])')?.click()); await p.waitForTimeout(500); } /* people with a question come before the match */ for (let i = 0; i < 40 && !(await p.locator('.stage').count()); i++) { await p.evaluate(() => document.querySelector<HTMLButtonElement>('header .ready:not([disabled])')?.click()); await p.waitForTimeout(500); } await p.waitForSelector('.match .stage canvas'); await button('Skip to the end').click(); await button('Yes, to the end').click(); };
    await toTheEnd('full'); await button('Skip to the result').waitFor();
    const saved = await game.run('report', { round: 1 }); assert.ok(saved, 'saved before the ending starts'); assert.equal(await card.count(), 0); assert.equal(await button(/^Yes, to the end/).count(), 0);
    await p.keyboard.press('Space'); await card.waitFor(); assert.equal((await card.locator('.teams8 strong').innerText()).replace(/\s/g, ''), saved.score.join('–')); assert.match(await card.innerText(), /Player of the match[\s\S]*rating/);
    // everything is inside the card, and the card inside the smallest window
    const cut = await card.evaluate((c) => { const r = c.getBoundingClientRect(); return [r.left >= 0, r.top >= 0, r.right <= innerWidth, r.bottom <= innerHeight, ...[...c.querySelectorAll('.result8, .who8, .did8')].map((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1)]; }); assert.ok(cut.every(Boolean), cut.join());
    assert.equal(await report.count(), 0, 'alone it stays until he goes on'); await p.keyboard.press('Space'); await report.waitFor();
    await toTheEnd('short'); await card.waitFor(); assert.equal(await button('Skip to the result').count(), 0); await button('To the report').click(); await report.waitFor();
    await toTheEnd('off'); await report.waitFor(); assert.equal(await card.count(), 0); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
