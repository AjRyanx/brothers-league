/** Everybody on the pitch can be seen, even when his picture is finished long after the match has begun. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ATLAS } from '@bl/art';
import { Game } from '@bl/server';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((a) => a && existsSync(a));
/** Slows the players' pictures down, and notes for every picture on the graphics card whether it was empty when it was sent there. Brave changes single pixels when a page reads them, so only many solid ones count. */
const spy = (w: number, h: number) => `
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) { if (this.isConnected || !v.startsWith('data:image/svg')) src.set.call(this, v); else setTimeout(() => src.set.call(this, v), 1500); } });
  const gl = WebGL2RenderingContext.prototype, sent = (window.sent = new Map());
  for (const name of ['texImage2D', 'texSubImage2D']) { const own = gl[name]; gl[name] = function (...a) {
    const c = a.at(-1);
    if (c instanceof HTMLCanvasElement && c.width === ${w} && c.height === ${h}) sent.set(this.getParameter(this.TEXTURE_BINDING_2D), c.getContext('2d').getImageData(0, 0, 72, 146).data.filter((x, i) => i % 4 === 3 && x > 200).length > 500);
    return own.apply(this, a);
  }; }
  const drop = gl.deleteTexture; gl.deleteTexture = function (t) { sent.delete(t); return drop.call(this, t); };`;
test('no player is only a shadow, however slowly the pictures are made', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 90_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-players-')), pages = join(dir, 'dist');
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(new Game(join(dir, 'saves')), pages, 0, { log: () => {} }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  site.room.game.walk = 0;
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(20_000);
    await p.addInitScript(spy(ATLAS.w, ATLAS.h));
    // the drawn players, see men.test.ts for the others
    await p.addInitScript(() => localStorage.setItem('bl.players', 'drawn'));
    await p.goto(`http://localhost:${site.port}`);
    await p.getByRole('button', { name: 'New game' }).click();
    await p.getByPlaceholder('Manager').fill('Test');
    await p.locator('.pickclub button').nth(2).click();
    await p.locator('button.go.big').click();
    await p.waitForSelector('.hero');
    // straight to the matches: the transfer window has tests of its own
    await site.room.game.run('scouts', { stops: false }, 1);
    // to the day of the first match
    await p.getByRole('button', { name: 'Continue' }).click();
    await p.locator('header').getByRole('button', { name: 'Quick result' }).waitFor({ timeout: 60_000 });
    await p.locator('header .ready').click();
    await p.waitForSelector('.stage canvas');
    // a picture is sent when its man is first in sight, and only this camera has all 22 in sight
    await p.locator('.controls').getByText('Tactical', { exact: true }).click();
    const seen = () => p.evaluate(() => { const all = [...(window as unknown as { sent: Map<unknown, boolean> }).sent.values()]; return { all: all.length, full: all.filter(Boolean).length }; });
    let s = await seen();
    for (const end = Date.now() + 15_000; (s.full < 22 || s.full < s.all) && Date.now() < end; s = await seen()) await p.waitForTimeout(300);
    assert.ok(s.all >= 22, `${s.all} pictures on the graphics card`);
    assert.equal(s.full, s.all, `${s.all - s.full} of ${s.all} players are only a shadow`);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
