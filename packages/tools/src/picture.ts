/** What each part of the match picture costs: `npm run picture -- sky=0 ground=2 time=15:00`, and `level=low` for a slow computer. In milliseconds for one picture of 1920 by 1080, with that part left out and put back. Other programs that are busy make every number bigger. */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const said = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))) as Record<string, string>, { sky = '0', ground: groundK = '2', time = '15:00', level = 'high' } = said, root = fileURLToPath(new URL('../../client', import.meta.url));
const exe = [process.env.BROWSER_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
if (!exe) { console.error('It needs Chrome, Brave or Edge. Or say where it is: BROWSER_PATH=...'); process.exit(1); }
const vite = await createServer({ root, configFile: `${root}/vite.config.ts`, cacheDir: `${root}/node_modules/.vite-picture`, server: { port: 4395, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await vite.listen();
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => console.error(e.message));
await p.addInitScript((l) => localStorage.setItem('bl.picture', l), level);
await p.goto(`${vite.resolvedUrls!.local[0]}weather.html?sky=${sky}&ground=${groundK}&time=${time}`); await p.waitForSelector('canvas', { timeout: 60000 });
// the page's own copy of three.js tells which scene, camera and renderer it uses
await p.evaluate(async () => {
  const url = (await (await fetch('/src/match/stage.ts')).text()).match(/from "([^"]*three\.js[^"]*)"/)![1]!, T = await import(url), g = globalThis as any, was = T.Object3D.prototype.updateMatrixWorld; g.T3 = T;
  T.Object3D.prototype.updateMatrixWorld = function (this: any, f: any) { if (this.isScene && this.background && !g.SC) { g.SC = this; this.onBeforeRender = (r: any, _: any, c: any) => { g.GL = r; if (c.isPerspectiveCamera) g.CAM = c; }; } return was.call(this, f); };
});
await p.waitForTimeout(5000);
const measure = () => p.evaluate(() => {
  const g = globalThis as any, T = g.T3, gl = g.GL, sc = g.SC, cam = g.CAM.clone(), film = new T.WebGLRenderTarget(1920, 1080, { samples: 4, type: T.HalfFloatType }), px = new Uint16Array(4); cam.updateMatrixWorld();
  const draw = () => { gl.setRenderTarget(film); gl.render(sc, cam); };
  // reading one point back waits until the graphics card is done. The best of five, because other programs only ever slow it down.
  const took = (n = 12): number => { let best = 1e9; for (let k = 0; k < 5; k++) { const t = performance.now(); for (let i = 0; i < n; i++) draw(); gl.readRenderTargetPixels(film, 0, 0, 1, 1, px); best = Math.min(best, (performance.now() - t) / n); } return best; };
  const kind = (o: any): string => { if (o.isInstancedMesh) return 'crowd and seats'; if (o.isSkinnedMesh) return 'players'; const q = o.geometry?.parameters; return q?.width === 117 ? 'pitch' : !q && (o.geometry?.getAttribute?.('position')?.count ?? 0) > 4000 ? 'stands and town' : 'everything else'; };
  const kinds = new Map<string, any[]>(); let fans = 0; sc.traverse((o: any) => { if (!o.isMesh && !o.isPoints) return; const k = kind(o); kinds.set(k, [...(kinds.get(k) ?? []), o]); if (o.isInstancedMesh && !o.parent?.isInstancedMesh) fans += o.count; });
  took(4); const whole = took(); gl.info.autoReset = false; gl.info.reset(); draw(); const { calls, triangles } = gl.info.render; gl.info.autoReset = true;
  const parts = [...kinds].map(([name, all]) => { const was = all.map((o) => o.layers.mask); for (const o of all) o.layers.mask = 0; const without = took(); all.forEach((o, i) => (o.layers.mask = was[i])); return [name, whole - without] as const; });
  gl.setRenderTarget(null); film.dispose(); return { whole, calls, triangles, fans, parts };
});
for (const view of ['TV', 'Tactical', 'Pitchside']) {
  await p.evaluate((n) => { ([...document.querySelectorAll('.controls button')].find((b) => b.textContent!.trim() === n) as HTMLElement).click(); }, view); await p.waitForTimeout(2000);
  const m = await measure(); console.log(`${view}: ${m.whole.toFixed(1)} ms, ${m.calls} pieces, ${Math.round(m.triangles / 1000)} thousand triangles, ${m.fans} fans in the ground\n  ${m.parts.map(([n, v]) => `${n} ${Math.max(0, v).toFixed(1)}`).join(', ')}`);
}
await b.close(); await vite.close(); process.exit(0);
