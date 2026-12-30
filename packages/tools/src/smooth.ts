/** Is the match smooth? Plays a real one in a real browser and times every picture. `npm run smooth -- [seconds] [WIDTHxHEIGHT@points]`. `walkout`: from the first picture of the teams coming out, in place of the match */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const args = process.argv.slice(2), seconds = Number(args.find((a) => /^\d+$/.test(a)) ?? 30), [, w, h, dpr] = /^(\d+)x(\d+)@([\d.]+)$/.exec(args.find((a) => a.includes('x')) ?? '1728x1000@2') ?? [], free = !args.includes('vsync'), shot = args.find((a) => a.startsWith('shot='))?.slice(5), save = args.find((a) => a.startsWith('save='))?.slice(5), prof = args.includes('profile'), walkout = args.includes('walkout');
const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'], app = apps.find((p) => p && existsSync(p));
if (!app) { console.error('No Brave, Chrome or Edge found. Set BL_BROWSER to its path.'); process.exit(1); }
const dir = mkdtempSync(join(tmpdir(), 'bl-smooth-')), pages = join(dir, 'dist');
await build({ root: fileURLToPath(new URL('../../client', import.meta.url)), logLevel: 'error', build: { outDir: pages, minify: !prof }, plugins: [{ name: 'watch', enforce: 'pre', transform(code, id) {
  // where everything is in every picture, only in this copy of the screens
  if (!id.endsWith('match/stage.ts')) return undefined;
  const at = 'this.#feel(dt, q);'; if (!code.includes(at)) throw new Error('stage.ts has changed: smooth.ts no longer knows where to look');
  return code.replace(at, `${at} (globalThis as any).seen?.(t, q, this.#ball.position, this.#eye.position, this.#look, this.#men);`);
} }] });
const site = await serve(new Game(join(dir, 'saves'), new Crew(2)), pages, 0, { log: () => {} });
if (!walkout) site.room.game.walk = 0;
const browser = await chromium.launch({ executablePath: app, headless: true, args: ['--enable-gpu', '--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'default'), ...(free ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
try {
  const p = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: Number(dpr) });
  p.on('pageerror', (e) => console.log('page error:', e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('page says:', m.text().slice(0, 300)); });
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), log: number[][] = ((window as never as { log: number[][] }).log = []); let last = 0;
    window.requestAnimationFrame = (f) => raf((t) => { const from = performance.now(); f(t); log.push([t, t - last, performance.now() - from]); last = t; });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const trace: number[][] = ((window as any).trace = []); (window as any).seen = (t: number, q: any, ball: any, eye: any, look: any, men: any) => { if (!men.look || !q) return; const o = [t, q.pace, q.cuts, q.again ? 1 : 0, ball.x, ball.y, ball.z, eye.x, eye.y, eye.z, look.x, look.y, look.z, q.a[47] + q.u]; for (let i = 0; i < 23; i++) { const m = men.look(i); if (!m.shown || !m.man) { o.push(NaN, NaN, NaN, NaN, NaN, NaN); continue; } const g = m.man.group, e = m.man.bone('head').matrixWorld.elements; o.push(g.position.x, g.position.z, g.rotation.y, e[12], e[13], e[14]); } trace.push(o); };
    const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: never[]) { const c = (get as never as (...x: never[]) => unknown).apply(this, a); if (String(a[0]).startsWith('webgl')) Object.assign(window, { canvas: this, ctx: c }); return c; } as never;
  });
  await site.room.run({ local: true, from: '', seat: 1, send() {}, close() {} } as never, 'new' as never, { name: 'Smooth', manager: 'Dan', seed: 'seven', club: 10, g: 'm', face: 1 } as never); await site.room.game.run('scouts', { stops: false }, 1);
  await p.goto(`http://localhost:${site.port}`); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero');
  for (let k = 0; k < 8 && !(await p.locator('.match .stage canvas').count()); k++) {
    const go = p.getByRole('button', { name: /^(Kick off|Play|Start|Continue|To the match)/ }).first(); await go.click({ timeout: 20_000 }).catch(() => {}); await p.waitForTimeout(1500);
  }
  if (!(await p.locator('.match .stage canvas').count())) { console.log(await p.locator('button').allInnerTexts()); if (shot) await p.screenshot({ path: shot }); throw new Error('The match did not start'); }
  if (!walkout) await p.waitForTimeout(6000);
  const cdp = await p.context().newCDPSession(p); if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
  if (!walkout) await p.evaluate(() => { (window as never as { log: number[][] }).log.length = 0; (window as never as { trace: number[][] }).trace.length = 0; });
  if (walkout && shot) for (let k = 0; k < 8; k++) await p.screenshot({ path: shot.replace('.png', `-${k}.png`), scale: 'css' }); else await p.waitForTimeout(seconds * 1000);
  const { log, size, gpu } = await p.evaluate(() => { const x = window as never as { log: number[][]; canvas: HTMLCanvasElement; ctx: WebGL2RenderingContext }, e = x.ctx.getExtension('WEBGL_debug_renderer_info'); return { log: x.log, size: `${x.canvas.width}x${x.canvas.height}`, gpu: e ? x.ctx.getParameter(e.UNMASKED_RENDERER_WEBGL) as string : '?' }; });
  if (prof) {
    const { profile } = await cdp.send('Profiler.stop'), own = new Map<string, number>(), by = new Map(profile.nodes.map((n) => [n.id, n])); profile.samples!.forEach((id, i) => { const c = by.get(id)!.callFrame, key = `${c.functionName || '(none)'} :${c.lineNumber}`; own.set(key, (own.get(key) ?? 0) + profile.timeDeltas![i]! / 1000); });
    for (const [k, v] of [...own].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log((v / log.length).toFixed(3).padStart(8), 'ms a picture', k);
  }
  const of = (k: number) => log.map((x) => x[k]!).sort((a, b) => a - b), at = (l: number[], q: number) => l[Math.min(l.length - 1, Math.floor(l.length * q))]!.toFixed(1), gap = of(1), work = of(2);
  console.log(`${gpu}\npicture ${size}, ${free ? 'as fast as it can' : 'in step with the screen'}, ${(log.length / seconds).toFixed(0)} pictures a second`);
  console.log(`between pictures  half ${at(gap, 0.5)}  95% ${at(gap, 0.95)}  99% ${at(gap, 0.99)}  worst ${at(gap, 1)} ms; later than 17 ms: ${gap.filter((x) => x > 17.5).length}, later than 34 ms: ${gap.filter((x) => x > 34).length}`);
  console.log(`own work          half ${at(work, 0.5)}  95% ${at(work, 0.95)}  99% ${at(work, 0.99)}  worst ${at(work, 1)} ms`);
  if (save) writeFileSync(save, JSON.stringify(await p.evaluate(() => (window as never as { trace: number[][] }).trace)));
  if (shot) await p.screenshot({ path: shot });
} finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
process.exit(0);
