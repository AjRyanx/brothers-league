/** Two brothers: each is at the hour of his match when it is next, and the other sees how far he is */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';
import { pair } from '../../server/test/pair.ts';
import { Screen } from '../../server/test/screen.ts';

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('a match against your brother: both hand in their teams, and then it begins', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 300_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-two-')), pages = join(dir, 'dist'), errors: string[] = [], g = Object.assign(new Game(join(dir, 'saves'), new Crew(2)), { summer: false, walk: 0 });
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  // two who meet on the first day
  const file = await pair(g, (a, b) => a.home === b.home);
  const site = await serve(g, pages, 0, { log: (_: string, m: string, d?: unknown) => { errors.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  const screen = async () => { const p = await (await browser.newContext({ viewport: { width: 1366, height: 640 } })).newPage(); p.setDefaultTimeout(40_000); p.on('pageerror', (e) => errors.push(e.message)); return p; };
  let last: Page | undefined; const shot = async (p: Page, name: string) => { last = p; if (process.env.BL_SHOTS) { await p.waitForTimeout(500); await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); } };
  const fits = async (p: Page, what: string) => { await p.waitForTimeout(400); await shot(p, what); assert.deepEqual(await p.evaluate(() => [...(document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1 ? ['page'] : []), ...[...document.querySelectorAll('.hero,.hero .mid,.eve3 .card,.side .body,main,.muster')].filter((e) => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2).map((e) => `${e.className} by ${e.scrollHeight - e.clientHeight}, ${e.scrollWidth - e.clientWidth}`)]), [], what); };
  try {
    const host = await Screen.at(`http://127.0.0.1:${site.port}`), { lobby } = await host.ask('host.open', { file }), dan = await screen(), sam = await screen(); last = dan;
    await dan.goto(`http://localhost:${site.port}`); await dan.getByRole('button', { name: /Go to your club/ }).click(); await dan.waitForSelector('.muster');
    await sam.goto(lobby!.addresses![0]!); await sam.getByPlaceholder('ABCDE').fill(lobby!.code!); await sam.getByRole('button', { name: 'Come in' }).click(); await sam.getByRole('button', { name: /Sam/ }).first().click(); await sam.getByPlaceholder('0000').fill('2222'); await sam.getByPlaceholder('0000').press('Enter'); await sam.waitForSelector('.muster');
    await sam.locator('nav[aria-label=Screens] button', { hasText: 'Season' }).click();
    for (const p of [dan, sam]) await p.getByRole('button', { name: /^Ready$/ }).click();
    // time stops for both, wherever they are
    for (const p of [dan, sam]) { last = p; await p.locator('.eve3').waitFor({ timeout: 120_000 }); assert.equal(await p.locator('.match').count(), 0); await p.locator('.muster .clock').waitFor(); }
    await fits(dan, 't1-home'); await dan.getByRole('button', { name: 'Look at the team' }).click(); await dan.locator('.sheet1 tr.pick').first().waitFor(); await dan.locator('.side').getByRole('button', { name: 'Opponent' }).click(); await dan.locator('.them1', { hasText: 'Sam, your brother' }).waitFor(); await fits(dan, 't2-opponent'); await dan.locator('.side').getByRole('button', { name: 'Team sheet' }).click(); await dan.locator('.sheet1 tr.pick').first().waitFor(); await fits(dan, 't3-team');
    // Dan changes his captain and submits. Sam sees it, and the match waits for him.
    const was = (await g.run('team', undefined, 1)).sheet.captain, to = was === 3 ? 4 : 3; await dan.locator('.sheet1 tr.pick').nth(to).locator('.name').click(); await dan.getByRole('button', { name: 'Make him captain' }).click();
    assert.match(await dan.locator('header .ready').innerText(), /Submit team\s*waiting for Sam/); await dan.locator('header .ready').click(); await dan.locator('header .ready', { hasText: 'Your team is in' }).waitFor(); assert.equal((await g.run('team', undefined, 1)).sheet.captain, to);
    await sam.locator('.muster li', { hasText: 'Dan' }).getByText('Team is in').waitFor(); await fits(dan, 't4-in'); await shot(sam, 't5-other'); assert.equal(await sam.locator('.match').count(), 0);
    // he takes it back, and submits it again
    await dan.getByRole('button', { name: 'Take my team back' }).click(); await sam.locator('.muster li', { hasText: 'Dan' }).getByText('Picking the team').waitFor(); await dan.locator('header .ready', { hasText: 'Submit team' }).click(); await dan.locator('header .ready', { hasText: 'Your team is in' }).waitFor();
    // Sam looks at the table first: nothing pulls him back, and the way to the match is there
    await sam.locator('nav[aria-label=Screens] button', { hasText: 'Season' }).click(); await sam.waitForSelector('.season'); await shot(sam, 't6-season'); await sam.locator('header .ready', { hasText: 'To the match' }).click(); await sam.locator('.eve3').waitFor(); assert.match(await sam.locator('header .ready').innerText(), /the last one/); await sam.locator('header .ready').click();
    for (const p of [dan, sam]) { last = p; await p.waitForSelector('.match .stage canvas', { timeout: 60_000 }); }
    assert.deepEqual(errors, []);
  } catch (e) { if (process.env.BL_SHOTS) await last?.screenshot({ path: join(process.env.BL_SHOTS, 'stop.png') }); throw e; } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
