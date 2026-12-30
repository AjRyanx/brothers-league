/** One screen without scrolling, from a laptop of 1366 by 768 up. In a real browser. */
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
test('every page fits on one screen of 1366 by 768, and only long tables scroll in their own box', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-fit-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(2));
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.summer = false; g.create('Fit', 'fit', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); await g.run('close', undefined, 1);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    // a browser on a laptop of 1366 x 768 has about 640 left for the page
    const p = await browser.newPage({ viewport: { width: 1366, height: 640 } }); p.setDefaultTimeout(40_000); p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.waitForSelector('.hero');
    const nav = async (name: string, on: string) => { await p.locator('nav[aria-label=Screens] button', { hasText: name }).click(); await p.waitForSelector(on); }, press = (box: string, name: string) => p.locator(box).getByRole('button', { name, exact: true }).first().click();
    /** What scrolls: the page never does, and of the boxes in it only those named here */
    const fits = async (what: string, may: string[] = []) => { for (const height of [640, 768, 950]) {
      await p.setViewportSize({ width: height === 950 ? 1920 : 1366, height }); await p.waitForTimeout(150);
      const over = await p.evaluate((ok) => [...(document.documentElement.scrollHeight > innerHeight + 1 ? ['page'] : []), ...[...document.querySelectorAll('main, main *')].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY) && !ok.some((k) => e.matches(k))).map((e) => `${e.className || e.tagName} by ${e.scrollHeight - e.clientHeight}`)], may);
      assert.deepEqual(over, [], `${what} at ${height}`);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.side .body, .side .body *')].filter((e) => { const b = e.closest('.side')!.getBoundingClientRect(), r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.manner') && r.right > b.right + 1; }).map((e) => `${e.className || e.tagName} too far right`).slice(0, 3)), [], `${what} at ${height}, width`);
    } };
    await fits('Home');
    await nav('Team', '.pitch .man'); await fits('Team', ['.side .body']);
    await press('.side', 'Instructions'); const names = await p.locator('.pages button').allInnerTexts(); assert.ok(names.length >= 10);
    for (const n of names) { await press('.pages', n); await fits(`Instructions, ${n}`); }
    await press('.side', 'Set pieces'); await fits('Set pieces'); await press('.side', 'Opponent'); await p.locator('.them1 tbody tr').first().waitFor(); await fits('Opponent'); await press('.side', 'Team sheet'); await p.locator('.sheet1').waitFor(); await fits('Team sheet');
    for (const i of [0, 2, 8]) { await p.locator('.pitch .man').nth(i).click(); for (const n of ['His role', ...(i ? ['Only for him'] : []), 'Replace or move him']) { await press('.side', n); await fits(`Man ${i}, ${n}`); } }
    // whoever he is, all who could play instead of him are on the screen
    for (let i = 0; i < 11; i++) { await p.locator('.pitch .man').nth(i).click(); await press('.side', 'Replace or move him'); await fits(`Instead of man ${i}`); await p.setViewportSize({ width: 1366, height: 640 }); await p.waitForTimeout(100); assert.deepEqual(await p.locator('.swap1 .men .nm').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), [], 'a name runs into what stands beside it'); }
    // the foot of the pitch, with the keeper, is on the screen
    assert.ok(await p.locator('.pitch').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight && e.clientHeight > 300));
    await nav('Squad', '.players tr.pick'); await p.locator('.players tr.pick').first().click(); await fits('Squad', ['.grow', '.panel .in']);
    await nav('Transfers', '.players tr.pick'); await fits('Transfers', ['.grow']);
    await nav('Season', '.standings'); for (const n of ['Table', 'Fixtures', 'Calendar']) { await press('.season', n); await fits(n, ['.scroll']); }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
