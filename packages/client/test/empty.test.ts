/** A new game has no empty places: every page offers something, or says what will be there. All of it is true, and it fits. */
import { tierOf } from '@bl/engine';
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
test('a new game has something on every page', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 300_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-empty-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2)), ME = 10;
  g.create('Empty', 'tour', [{ name: 'Leo', g: 'm', face: 1, club: ME }]);
  const home = await g.run('home', undefined, 1), team = await g.run('team', undefined, 1), market = await g.run('market', undefined, 1), money = await g.run('money', undefined, 1); assert.ok(!home.inbox.some((m) => /Saturday/.test(m.body)), 'the first match need not be on a Saturday');
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 640 } }), main = p.locator('main'); p.setDefaultTimeout(20_000); p.on('pageerror', (e) => errors.push(e.message)); let k = 0;
    const page = (name: string) => p.locator('nav').getByRole('button', { name }).click(), tab = (name: string) => main.locator('.seg button', { hasText: name }).first().click(), text = () => main.innerText();
    const fits = async (what: string) => { await p.waitForTimeout(350); if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${k++}-${what}.png`) }); assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1), what); };
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().click();
    const five = p.locator('.card', { hasText: 'First five' }); await five.waitFor(); assert.equal(await five.locator('li').count(), 5); await fits('home');

    await page('Squad'); await p.locator('.players .why1').first().waitFor(); assert.equal(await p.locator('th.why1').innerText(), 'Playstyle'); assert.equal(await p.locator('.players th', { hasText: 'Goals' }).count(), 0); const width = await p.locator('.players thead th').count(); assert.equal(await p.locator('.players tr.pick').first().locator('td').count(), width); await fits('squad');
    const x = team.tonight.players[4]!, him = money.men.find((m) => m.id === x.player)!, out = money.men.find((m) => !team.sheet.xi.includes(m.id))!;
    await p.locator('.players .link.name', { hasText: him.name }).first().click(); await p.locator('.panel h2', { hasText: him.name }).waitFor(); await p.locator('.panel .seg button', { hasText: 'Form' }).click(); await p.locator('.today1').waitFor(); assert.equal(await p.locator('.today1 .lvl').getAttribute('data-tier'), String(tierOf(x.level))); await fits('form');
    await p.locator('.players .link.name', { hasText: out.name }).first().click(); await p.getByText('He is not in your eleven now.').waitFor();

    await page('Transfers'); const weak = p.locator('.weakest button'); await weak.first().waitFor(); assert.equal(await weak.count(), 3); await fits('transfers');
    const open = weak.and(p.locator(':enabled')).first(), said = await open.innerText(), n = Number(/(\d+) your staff call better/.exec(said)![1]), pos = said.slice(0, 2), low = Number(await open.locator('.lvl').getAttribute('data-tier'));
    assert.ok(low >= 0.5 && low <= 5); assert.doesNotMatch(said, /\d\s*$/, 'bars, never a number'); await open.click(); await p.waitForFunction((a) => (document.querySelector('.find select') as HTMLSelectElement).value === a, pos === 'GK' ? 'Keeper' : pos);
    const count = Number(/^(\d+)/.exec(await p.locator('.found [role=status]').innerText())![1]); assert.ok(count >= n && n > 0); assert.equal(await p.locator('.players tbody tr:not(.me) .word').evaluateAll((all) => all.filter((e) => ['star', 'starter'].includes(e.getAttribute('data-rung')!)).length), Math.min(60, n), 'as many better men as it said'); assert.ok(market.length > count);
    await tab('My deals'); await p.getByText(/Your scouts bring three names on \d+ \w+\./).waitFor(); await fits('deals');
    await tab('Books'); await p.getByText('Who earns the most').waitFor(); assert.match(await text(), /On 1 August the first month is in the books/); await fits('books');
    await tab('News'); await p.getByText(/Every move in both divisions is listed here/).waitFor(); await tab('Your club'); await p.getByText('Nobody has come or gone at your club yet.').waitFor();

    await page('Season'); await tab('Top scorers'); await p.getByText('these are the strongest attackers of Division 1').waitFor(); assert.equal(await main.locator('.grow tbody tr').count(), 15); await fits('scorers');
    await tab('Your ideas'); const ideas = team.sheet.plan.ideas ?? []; await p.getByText(/after your next match you see here what/i).waitFor(); assert.equal(await p.locator('.ideas tbody tr').count(), ideas.length); await fits('ideas'); await main.locator('.grow .link').first().click(); await p.locator('.pitch').waitFor();
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
