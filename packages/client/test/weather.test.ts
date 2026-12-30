/** Weather in the stadium: the sums behind it, and that every kind can be drawn. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { MatchWeather } from '@bl/server/protocol';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { breathAt, climateOf, fades, under } from '../src/match/climate.ts';
import { lightAt } from '../src/match/sun.ts';

const day = (sky: MatchWeather['sky'], more: Partial<MatchWeather> = {}): MatchWeather => ({ sky, deg: 8, wind: 4, wet: 0, mud: 0, lying: 0, ...more });
test('a sunny match looks as it did before there was weather', () => {
  const l = lightAt('2026-10-10', 900); assert.equal(under(l, climateOf(undefined)), l); assert.equal(under(l, climateOf(day('sun'))), l);
  assert.deepEqual(fades(climateOf(day('sun')), 60), { near: 150, far: 420 });
});
test('under clouds there is no sharp shadow, and the floodlights come on when it is dark', () => {
  for (const [date, clock] of [['2026-08-08', 900], ['2026-11-14', 900], ['2026-12-19', 1200]] as const) for (const sky of ['cloud', 'rain', 'storm', 'snow', 'fog'] as const) {
    const l = lightAt(date, clock), u = under(l, climateOf(day(sky)));
    assert.ok(u.shadows[0]!.dark <= l.shadows[0]!.dark * 0.4 && u.power <= l.power * 0.45, sky); assert.ok(u.lamps >= l.lamps && u.stars <= l.stars);
    for (const c of ['top', 'low', 'men', 'land', 'town', 'crowd', 'air'] as const) for (const v of u[c]) assert.ok(v >= 0 && v <= 1, `${c} in ${sky}`);
    // the men can be seen in every weather
    const up = u.from[1] / Math.hypot(...u.from), grass = u.power * up + 2.1 * u.lamps * 0.85 + u.fill; assert.ok(grass > 1.9 && grass < 4.6, `${grass.toFixed(2)} in ${sky} on ${date}`);
  }
  assert.ok(under(lightAt('2026-10-10', 900), climateOf(day('storm'))).lamps > 0.6); assert.equal(under(lightAt('2026-10-10', 900), climateOf(day('cloud'))).lamps < 0.1, true);
});
test('in fog the ball can be seen from every camera, and the far end cannot', () => {
  for (const away of [12, 55, 75, 110]) { const f = fades(climateOf(day('fog')), away), hidden = (d: number) => (d - f.near) / (f.far - f.near); assert.ok(hidden(away) < 0.1); assert.ok(hidden(away + 50) > 0.95); }
});
test('breath shows on a cold evening, not on a mild one', () => {
  assert.equal(breathAt(climateOf(day('sun', { deg: 16 })), 1200), 0); assert.ok(breathAt(climateOf(day('sun', { deg: 1 })), 1200) > 0.9); assert.ok(breathAt(climateOf(day('sun', { deg: 7 })), 1200) > breathAt(climateOf(day('sun', { deg: 7 })), 840));
});
const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((a) => a && existsSync(a));
test('every kind of weather can be drawn, with 3D and with drawn players', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 90_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-weather-')), errors: string[] = [], kinds: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: dir } });
  const site = createServer((q, r) => { const f = join(dir, q.url!.split('?')[0]!); if (!existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': kinds[f.split('.').at(-1)!] ?? 'application/octet-stream' }).end(readFileSync(f)); });
  await new Promise<void>((ok) => { site.listen(0, '127.0.0.1', ok); }); const browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    await Promise.all(['3d', 'drawn'].map(async (players) => {
      const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(20_000);
      // a picture that cannot be drawn is only told to the console
      p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(`${players}: ${m.text().slice(0, 400)}`); });
      await p.addInitScript((v) => localStorage.setItem('bl.players', v), players);
      await p.goto(`http://127.0.0.1:${(site.address() as AddressInfo).port}/weather.html?sky=0`);
      for (const name of ['Sunny', 'Cloudy', 'Rain', 'Storm', 'Snow', 'The day after snow', 'Fog', 'Mud', 'Cold and clear']) { await p.locator('aside button', { hasText: name }).first().click(); await p.waitForSelector('.stage canvas'); await p.waitForTimeout(900); }
    }));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); site.close(); rmSync(dir, { recursive: true, force: true }); }
});
