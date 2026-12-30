/** The whole people of the menus are 3D: the manager behind the main menu, both men on Home and the man on the player card. Without 3D they are drawn, never missing. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Game } from '@bl/server';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((a) => a && existsSync(a));
/** how much of each picture is a man, and whether its upper corners show the page behind it. Brave changes single pixels when a page reads them, so only many count. */
const seen = async (p: Page, n: number) => { await p.waitForFunction((n) => document.querySelectorAll('canvas.man[data-ready=true]').length === n, n); return p.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>('canvas.man')].map((c) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let full = 0, half = 0, corner = 0; for (let i = 3; i < d.length; i += 4) { const x = ((i >> 2) % c.width) / c.width, y = Math.floor((i >> 2) / c.width) / c.height; if (d[i]! > 200) full++; else if (d[i]! > 40) half++; if (y < 0.05 && x < 0.1 && d[i]! > 40) corner++; } const all = d.length / 4; return { full: full / all, half: half / all, corner }; })); };
const isMan = (m: { full: number; half: number; corner: number }, where: string) => { assert.ok(m.full > 0.12 && m.full < 0.75, `${where}: ${m.full} of the picture is a man`); assert.ok(m.half < 0.04, `${where}: ${m.half} of the picture can be seen through`); assert.ok(m.corner < 5, `${where}: the page behind him cannot be seen`); };
test('whole people in the menus are 3D, and drawn where 3D is not wanted or not possible', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 150_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-figure-')), pages = join(dir, 'dist');
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(new Game(join(dir, 'saves')), pages, 0, { log: () => {} }), browser = await chromium.launch({ executablePath: browserPath!, headless: true }), at = `http://localhost:${site.port}`;
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }), wrong: string[] = []; p.setDefaultTimeout(40_000); p.on('pageerror', (e) => wrong.push(e.message));
    await p.goto(at); isMan((await seen(p, 1))[0]!, 'the manager'); assert.equal(await p.locator('.boss svg').count(), 0);
    await p.getByRole('button', { name: 'New game' }).click(); await p.getByPlaceholder('Manager').fill('Test');
    // he is dressed in front of the mirror, and wears it from then on
    const mirror = () => p.locator('.mirror canvas').evaluate((c: HTMLCanvasElement) => { const [r, g, b] = c.getContext('2d')!.getImageData(c.width * 0.42, c.height * 0.85, 1, 1).data; return [r!, g!, b!]; });
    await seen(p, 2); const suit = await mirror(); await p.getByRole('button', { name: 'Jumper', exact: true }).click(); await p.waitForTimeout(100); await seen(p, 2); const jumper = await mirror(); assert.ok(jumper[1]! > jumper[0]! + 8 && jumper[1]! > jumper[2]!, `the jumper is green: ${jumper.join()}`); assert.notDeepEqual(jumper, suit);
    await p.locator('.pickclub button').nth(2).click(); await p.locator('button.go.big').click(); await p.waitForSelector('.hero');
    for (const m of await seen(p, 2)) isMan(m, 'Home');
    // the men on the Team screen are called `man` too, and must not wait for a 3D picture
    await p.keyboard.press('2'); await p.waitForSelector('.pitch .man'); assert.deepEqual(await p.locator('.pitch .man').evaluateAll((l) => l.map((e) => getComputedStyle(e).opacity)), Array(11).fill('1'));
    await p.keyboard.press('3'); await p.waitForSelector('.panel'); isMan((await seen(p, 1))[0]!, 'the player card'); assert.equal(await p.locator('.fig svg').count(), 0);
    assert.deepEqual(wrong, []);
    await p.getByRole('button', { name: 'Menu', exact: true }).click(); await p.waitForSelector('.boss'); await seen(p, 1);
    // whoever chose drawn players sees nobody in 3D, and a computer that cannot load him sees a drawn man
    const drawn = await browser.newPage(); await drawn.addInitScript(() => localStorage.setItem('bl.players', 'drawn')); await drawn.goto(at); await drawn.waitForSelector('.boss svg'); assert.equal(await drawn.locator('canvas.man').count(), 0);
    const lost = await browser.newPage(); await lost.route('**/men/boss.bin', (r) => r.abort()); await lost.goto(at); await lost.waitForSelector('.boss svg');
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
