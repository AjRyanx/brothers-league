/** Who is waiting: the scout comes with names, points to the briefs, and an answer is still there after a reload. A man his clause may cost is warned about. `BL_SHOTS` keeps pictures. */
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

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'].find((p) => p && existsSync(p));
test('people wait on the button, the scout points to the briefs, and answers outlive a reload', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 120_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-visits-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(1));
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Visits', 'window', [{ name: 'Dan', g: 'm', face: 1, club: 10 }]); await g.run('close', undefined, 1);
  const site = await serve(g, pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(e.message));
    const enter = async () => { await p.goto(`http://localhost:${site.port}`); await p.locator('.cont').click(); await p.waitForSelector('nav[aria-label=Screens]'); }, scout = p.locator('.visit', { hasText: 'your chief scout' });
    /** presses the button until the scout stands there */
    const on = async (what: () => Promise<boolean>) => { for (let i = 0; i < 60 && !(await what()); i++) { await p.evaluate(() => document.querySelector<HTMLButtonElement>('header .ready:not([disabled])')?.click()); await p.waitForTimeout(400); } assert.ok(await what()); };
    await enter(); await p.evaluate(() => { (window as unknown as { faces: number }).faces = 0; new MutationObserver(() => { const f = document.querySelector('.ready .faces'); if (f && getComputedStyle(f).display === 'flex') (window as unknown as { faces: number }).faces++; }).observe(document.body, { childList: true, subtree: true }); }); await on(async () => (await scout.count()) > 0);
    assert.equal(await p.locator('.finds li').count(), 3); assert.match(await p.locator('.finds').innerText(), /weakest position|Better than|for now/);
    assert.ok(await p.evaluate(() => (window as unknown as { faces: number }).faces) > 0, 'his face was on the button');
    if (process.env.BL_SHOTS) { await p.waitForTimeout(1500); await p.screenshot({ path: join(process.env.BL_SHOTS, 'v1.png') }); }
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.visit,.say,.proof')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.className)), []);
    await scout.getByRole('button', { name: 'Change your briefs' }).waitFor();
    await p.getByRole('button', { name: 'None of them' }).click(); await scout.waitFor({ state: 'detached' });
    await enter(); await p.waitForTimeout(1500); assert.equal(await p.locator('.asks', { hasText: 'for you' }).count(), 0, 'he does not ask the same again');
    // the next Monday he brings only what was asked for, or says why not
    const before = (await g.run('deals', undefined)).scouted;
    await on(async () => { const h = await g.run('home', undefined), d = await g.run('deals', undefined); return d.scouted !== before || h.inbox.some((m) => m.subject === 'No names this time'); });
    const d = await g.run('deals', undefined); if (d.scouted !== before) assert.ok(d.tips.length);
    // from a name straight into the offer
    if (d.scouted !== before) { await on(async () => (await scout.count()) > 0); await p.locator('.finds').getByRole('button', { name: 'Make an offer' }).first().click(); await p.waitForSelector('.offer form'); }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
