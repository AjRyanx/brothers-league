/** Continue leads into the dressing room before a match: three steps, all true and on one screen, and the team goes in as he sees it */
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
test('the hour before a match', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 300_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-day-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2)), home = () => g.run('home', undefined, 1), on = async () => { while (!(await home()).kickoff) await g.run('continue', undefined, 1); };
  g.summer = false; g.create('Day', 'day', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  await Promise.all([build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } }), (async () => { await on(); await g.run('quick', undefined, 1); const eve = new Date(Date.parse((await home()).next!.date) - 864e5).toISOString().slice(0, 10); while ((await home()).date < eve || (await home()).hour) await g.run('continue', (await home()).date < eve ? { to: eve } : undefined, 1); })()]);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 640 } }), ready = p.locator('header .ready'), to = (name: string) => p.locator('header nav').getByRole('button', { name }).click(); p.setDefaultTimeout(40_000); p.on('pageerror', (e) => errors.push(e.message));
    const fits = async (what: string) => { for (const [w, h] of [[1366, 640], [1366, 768], [1920, 1080]] as const) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${what}-${w}-${h}.png`) });
      assert.deepEqual(await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1 ? ['page'] : []), ...[...document.querySelectorAll('.hero,.hero .mid,.eve3 .card,.side .body,main')].filter((e) => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2).map((e) => `${e.className} by ${e.scrollHeight - e.clientHeight}, ${e.scrollWidth - e.clientWidth}`)]), [], `${what} at ${w} by ${h}`); } await p.setViewportSize({ width: 1366, height: 640 }); };
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.waitForSelector('.hero');
    // on to the match: whoever has a question first, then the days, and Home is there at the hour of the match
    for (let i = 0; i < 90 && !(await p.locator('.eve3').count()); i++) { if (await ready.isEnabled().catch(() => false)) await ready.click().catch(() => undefined); await p.waitForTimeout(400); }
    await p.locator('.eve3').waitFor(); const h = await home(), n = h.next!; assert.equal(h.kickoff, true); assert.equal(await p.locator('header nav [aria-current]').innerText(), 'Home'); assert.equal(await p.locator('header nav button').count(), 7);
    // the round, in the order it is played, with his own match at this hour
    const round = await g.run('fixtures', { round: n.round, division: n.division }, 1); await p.waitForFunction((k) => document.querySelectorAll('.round1 li').length === k, round.length); assert.ok((await p.locator('.round1 .now').innerText()).includes(n.time)); assert.equal(await p.locator('.round1 em').count(), round.filter((f) => f.score).length * 2);
    // the places by hand
    const mine = h.table.find((r) => r.club === 10)!.points; for (const [i, more] of [3, 1, 0].entries()) { const rest = h.table.filter((r) => r.club !== 10), a = rest.filter((r) => r.points > mine + more).length + 1, b = a + rest.filter((r) => r.points === mine + more).length; assert.deepEqual((await p.locator('.eve3 td b').nth(i).innerText()).match(/\d+/g)!.map(Number), a === b ? [a] : [a, b]); }
    const team = await g.run('team', undefined, 1); assert.equal(await p.locator('.xi1 li').count(), 11); await fits('1-home'); await p.getByRole('button', { name: 'Look at the team' }).click(); await p.locator('.sheet1 tr.pick').first().waitFor();
    assert.equal(await p.locator('.sheet1 tr.pick').count(), 11 + team.sheet.bench.length); await fits('2-team');
    const other = n.home === 10 ? n.away : n.home, them = await g.run('squad', { club: other }, 1), tab = (name: string) => p.locator('.side').getByRole('button', { name, exact: true }).click(); await tab('Opponent'); await p.locator('.them1 tbody tr').first().waitFor(); assert.equal(await p.locator('.them1 tbody tr').count(), (['Keeper', 'Defence', 'Midfield', 'Attack'] as const).reduce((s, u, i) => s + Math.min([1, 4, 4, 3][i]!, them.filter((q) => q.unit === u && !q.out).length), 0)); for (const r of them.filter((q) => q.out)) assert.ok((await p.locator('.them1').innerText()).includes(r.name)); await fits('3-opponent'); await tab('Team sheet');
    // he changes his captain and goes back to Home without saving: it goes in all the same
    const who = p.locator('.sheet1 tr.pick').nth(3); await who.locator('.name').click(); await p.getByRole('button', { name: 'Make him captain' }).click(); await p.keyboard.press('Escape'); await p.locator('.sheet1 tr.pick').nth(3).locator('.duty1', { hasText: 'C' }).waitFor(); assert.ok(await p.locator('.sheet1 tr.pick').nth(3).evaluate((e) => { const a = e.getBoundingClientRect(), b = e.querySelector('.duty1')!.getBoundingClientRect(); return b.top >= a.top - 1 && b.bottom <= a.bottom + 1; }), 'the mark stands in his row');
    assert.deepEqual(await p.locator('.sheet1 tr.pick .lvl').evaluateAll((all) => all.slice(0, 11).map((e) => e.getAttribute('data-tier')).sort()), await p.locator('.pitch .man .lvl').evaluateAll((all) => all.map((e) => e.getAttribute('data-tier')).sort()), 'the same bars on the pitch and on the sheet');
    await to('Home'); await p.locator('.xi1', { hasText: 'With your changes' }).waitFor(); assert.notEqual(team.sheet.captain, 3); assert.equal((await g.run('team', undefined, 1)).sheet.captain, team.sheet.captain);
    // elsewhere the button leads back to Home, and only there does it start the match
    await to('Season'); await ready.filter({ hasText: 'To the match' }).click(); await p.locator('.eve3').waitFor(); assert.equal(await p.locator('.match').count(), 0); assert.match(await ready.innerText(), /Submit team/); await ready.click(); await p.waitForSelector('.match .stage canvas', { timeout: 60_000 });
    assert.equal((await g.run('team', undefined, 1)).sheet.captain, 3); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
