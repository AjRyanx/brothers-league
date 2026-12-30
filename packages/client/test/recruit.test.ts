/** Recruitment in a real browser: a draft for a weak place, an own profile, the chart, a man followed, and two men side by side */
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
test('a manager looks for men by numbers', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 300_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-recruit-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2)); g.summer = false;
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Look', 'rec', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); await g.run('close', undefined, 1);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 620 } }); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(e.message));
    const open = async () => { await p.locator('nav[aria-label=Screens] button', { hasText: 'Transfers' }).click(); await p.getByRole('button', { name: 'Recruitment', exact: true }).click(); await p.getByRole('button', { name: 'The numbers', exact: true }).click(); }, list = p.locator('.recruit .pick'), scores = async () => (await p.locator('.recruit .score1').allInnerTexts()).map(Number), down = (v: number[]) => v.every((x, i) => !i || v[i - 1]! >= x);
    const enter = async () => { await p.getByRole('button', { name: /^Continue/ }).first().waitFor(); if (!await p.locator('nav[aria-label=Screens]').count()) await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.waitForSelector('nav[aria-label=Screens]'); await open(); };
    await p.goto(`http://localhost:${site.port}`); await enter(); await p.locator('.recruit h3', { hasText: 'No numbers yet' }).waitFor();
    for (let i = 0; i < 3; i++) await g.matchday(new Set([1]));
    await p.reload(); await enter(); await list.first().waitFor();
    // a weak place opens the draft for its role, and the best stand on top
    const weak = p.locator('.weakest button'); await weak.first().waitFor(); assert.ok(await weak.count() >= 1); await weak.last().click(); assert.equal(await weak.last().getAttribute('aria-pressed'), 'true'); assert.ok(down(await scores()));
    assert.ok((await p.locator('.weakest .lvl').first().boundingBox())!.width > 20, 'the bars lie side by side');
    const parts = p.locator('.parts li:not(.add)'), n = await parts.count(); await p.locator('.parts .add select').selectOption({ index: 1 }); assert.equal(await parts.count(), n + 1); await p.getByRole('button', { name: 'Keep as my profile' }).click(); await p.getByLabel('Name of the profile').fill('My men'); await p.getByRole('button', { name: 'Save', exact: true }).click(); await p.locator('.builder', { hasText: 'Your profile' }).waitFor(); assert.equal((await g.run('recruit', undefined, 1)).profiles[0]!.name, 'My men');
    // the filters, and the chart fits on the smallest screen
    const some = await list.count(); await p.locator('.recruit .find select').first().selectOption('2'); await p.waitForFunction((k) => document.querySelectorAll('.recruit .pick').length <= k, some); assert.ok((await p.locator('.recruit .club2 small').allInnerTexts()).every((t) => t === 'D2')); await p.getByRole('button', { name: 'Clear the filters' }).click();
    await p.getByRole('button', { name: 'Chart', exact: true }).click(); await p.waitForSelector('.dot1'); const chart = (await p.locator('.value1').boundingBox())!, card = (await p.locator('.card:has(.recruit)').boundingBox())!; assert.ok(chart.y + chart.height <= card.y + card.height, `the chart ends at ${chart.y + chart.height}, the card at ${card.y + card.height}`);
    await p.getByRole('button', { name: 'List', exact: true }).click();
    // open a man, let the scout follow him, compare him, and look for more like him
    await p.locator('.recruit .pick:not(.me) .name').first().click(); const him = await p.locator('.recruit .pick.on .name').innerText(); await p.getByRole('button', { name: 'Let the scout follow him' }).click(); await p.getByRole('button', { name: 'Stop following him' }).waitFor(); await p.locator('.recruit .pick.on .tag', { hasText: 'Followed' }).waitFor();
    await p.locator('.panel .seg button', { hasText: 'Numbers' }).click(); await p.getByRole('button', { name: 'Compare', exact: true }).click(); await p.waitForSelector('.compare .two2'); assert.match(await p.locator('.compare .two2').innerText(), new RegExp(him)); await p.keyboard.press('Escape'); await p.waitForSelector('.compare', { state: 'detached' });
    await p.getByRole('button', { name: 'Men like him' }).click(); await p.locator('.likes', { hasText: him }).waitFor(); assert.ok(down(await scores())); await p.getByRole('button', { name: 'Back to the profile' }).click(); await p.waitForSelector('.builder');
    await p.getByRole('button', { name: 'What you need' }).click(); await p.locator('.follows li', { hasText: him }).getByRole('button', { name: /Stop following/ }).click(); await p.locator('.follows li', { hasText: him }).waitFor({ state: 'detached' });
    // the scout's task offers the profile
    await p.getByRole('button', { name: 'My deals' }).click(); await p.getByRole('button', { name: 'Open Recruitment' }).waitFor();
    // a brief abroad: everybody's country, and at least one for later
    await p.getByRole('button', { name: 'Recruitment', exact: true }).click(); await p.getByRole('button', { name: 'Your brief', exact: true }).click(); await p.locator('.brief .find select').nth(1).selectOption('abroad'); await p.getByText('Nobody has numbers from abroad').waitFor(); const five = await p.locator('.brief .five .who1 small').allInnerTexts(); assert.ok(five.length && five.every((t) => /abroad/.test(t)), five.join()); assert.ok(await p.locator('.brief .five tr', { hasText: 'could become' }).count());
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close?.(); g.close(); rmSync(dir, { recursive: true, force: true }); }
});
