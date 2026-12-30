/** Do men go through each other on screen? Plays a real match in a real browser and looks at trunks, heads and legs in every picture. `npm run bodies -- [seconds] [show]` */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const args = process.argv.slice(2), seconds = Number(args.find((a) => /^\d+$/.test(a)) ?? 90), show = args.includes('show'), seed = args.find((a) => a.startsWith('seed='))?.slice(5) ?? 'seven';
/** In the page: each man as capsules (a line with a thickness), and how far two of them reach into each other */
const LOOK = `
window.fresh = () => ({ pictures: 0, time: 0, runs: [], open: {}, last: 0, trail: [], ghosts: [], samples: [], was: {}, feet: 0, slid: 0, snaps: {}, quiet: 0, turns: 0, cuts: -1 });
window.found = fresh();
const PARTS = [['trunk', 'root', 'spine01', 0.13], ['head', 'head', 'head', 0.09], ['thigh L', 'upperleg01.L', 'lowerleg01.L', 0.07], ['thigh R', 'upperleg01.R', 'lowerleg01.R', 0.07], ['shin L', 'lowerleg01.L', 'foot.L', 0.05], ['shin R', 'lowerleg01.R', 'foot.R', 0.05]];
const at = (b) => { const e = b.matrixWorld.elements; return [e[12], e[13], e[14]]; };
const gap = (p1, q1, p2, q2) => { const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], c = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r); let s = 0, t = 0;
  if (a < 1e-9) t = e < 1e-9 ? 0 : c(f / e); else { const k = dot(d1, r); if (e < 1e-9) s = c(-k / a); else { const b = dot(d1, d2), den = a * e - b * b; s = den > 1e-9 ? c((b * f - k * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = c(-k / a); } else if (t > 1) { t = 1; s = c((b - k) / a); } } }
  return Math.hypot(p1[0] + d1[0] * s - p2[0] - d2[0] * t, p1[1] + d1[1] * s - p2[1] - d2[1] * t, p1[2] + d1[2] * s - p2[2] - d2[2] * t); };
window.seen = (t, q, ball, eye, look, men) => {
  if (!men.look || !q) return; const F = window.found, dt = F.last ? Math.min(0.1, (t - F.last) / 1000) : 0; F.last = t; F.pictures++; F.time += dt;
  const all = [];
  for (let i = 0; i < 23; i++) { const m = men.look(i); if (!m.shown || !m.man) continue; const root = at(m.man.bone('root')); all.push({ i, m, root }); }
  const open = {};
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
    const A = all[a], B = all[b]; const apart = Math.hypot(A.root[0] - B.root[0], A.root[2] - B.root[2]); if (apart > 1.6) continue;
    const pa = A.p ||= PARTS.map(([n, x, y, r]) => { const u = at(A.m.man.bone(x)), v = at(A.m.man.bone(y)); if (n === 'head') v[1] += 0.08; return [n, u, v, r]; });
    const pb = B.p ||= PARTS.map(([n, x, y, r]) => { const u = at(B.m.man.bone(x)), v = at(B.m.man.bone(y)); if (n === 'head') v[1] += 0.08; return [n, u, v, r]; });
    let deep = 0, part = '';
    for (const x of pa) for (const y of pb) { const d = x[3] + y[3] - gap(x[1], x[2], y[1], y[2]); if (d > deep) { deep = d; part = [x[0].split(' ')[0], y[0].split(' ')[0]].sort().join('/'); } }
    if (deep < 0.03) continue;
    const key = A.i + '-' + B.i, does = (o) => o.m.mover.doing ? o.m.mover.act.clip : (o.root[1] < 0.45 ? 'down' : 'runs');
    let r = F.open[key];
    if (!r) { r = { t: F.time, who: A.i + ' and ' + B.i, kind: '', long: 0, deep: 0, part: '', apart: 9 }; F.runs.push(r); }
    r.long += dt; r.apart = Math.min(r.apart, apart);
    if (deep > r.deep) { r.deep = deep; r.part = part; r.kind = [does(A), does(B)].sort().join('+'); }
    open[key] = r;
  }
  F.open = open;
  ghost(F, q, ball, all, dt);
  moves(F, q, all, dt);
};
/** feet that slide over the grass, and legs or chests that jump from one picture to the next */
function moves(F, q, all, dt) {
  const was = F.was; F.was = {}; if (dt < 0.012 || dt > 0.022 || q.pace > 8 || q.cuts !== F.cut2) { F.cut2 = q.cuts; return; }
  for (const o of all) {
    const bone = (n) => at(o.m.man.bone(n)), e = o.m.man.bone('spine03').matrixWorld.elements;
    const now = { on: o.m.mover.stands, yaw: o.m.mover.yaw, root: o.root, face: Math.atan2(e[8], e[10]), L: bone('ball.L'), R: bone('ball.R'), doing: o.m.mover.doing };
    F.was[o.i] = now; const p = was[o.i]; if (!p || Math.hypot(now.root[0] - p.root[0], now.root[2] - p.root[2]) > 0.3) continue;
    const spin = Math.abs(Math.atan2(Math.sin(now.face - p.face), Math.cos(now.face - p.face))) / dt;
    let leg = 0;
    for (const k of ['L', 'R']) {
      leg = Math.max(leg, Math.hypot(now[k][0] - p[k][0] - now.root[0] + p.root[0], now[k][1] - p[k][1], now[k][2] - p[k][2] - now.root[2] + p.root[2]) / dt);
      if (now.on[k] && p.on[k] && !now.doing) { F.feet++; if (Math.hypot(now[k][0] - p[k][0], now[k][2] - p[k][2]) / dt > 1) F.slid++; }
    }
    if (leg > 30 || spin > 16) { const w = (now.doing || 'runs') + (leg > 30 ? ' leg' : ' spin'); F.snaps[w] = (F.snaps[w] || 0) + 1;
      if (!now.doing && F.samples.length < 4000) F.samples.push({ spin, leg, yaw: Math.abs(Math.atan2(Math.sin(now.yaw - p.yaw), Math.cos(now.yaw - p.yaw))) / dt, v: Math.hypot(now.root[0] - p.root[0], now.root[2] - p.root[2]) / dt, after: p.doing || '', low: o.root[1], L: Math.hypot(now.L[0] - p.L[0] - now.root[0] + p.root[0], now.L[2] - p.L[2] - now.root[2] + p.root[2]) / dt, up: Math.abs(now.L[1] - p.L[1]) / dt, t: F.time, i: o.i }); }
  }
}
/** the ball turns or is struck, and nobody has a foot, a head, a hand or his body anywhere near it */
const BONES = [['root', 'spine01', 0.16], ['spine01', 'neck01', 0.16], ['head', 'head', 0.13], ['upperleg01.L', 'lowerleg01.L', 0.08], ['upperleg01.R', 'lowerleg01.R', 0.08], ['lowerleg01.L', 'foot.L', 0.06], ['lowerleg01.R', 'foot.R', 0.06], ['foot.L', 'ball.L', 0.06], ['foot.R', 'ball.R', 0.06], ['wrist.L', 'wrist.L', 0.09], ['wrist.R', 'wrist.R', 0.09]];
const near = (ball, all) => { const b = [ball.x, ball.y, ball.z]; let best = 9; for (const o of all) { if (Math.hypot(o.root[0] - b[0], o.root[2] - b[2]) > 3) continue; for (const [x, y, r] of BONES) { const X = o.m.man.bone(x), Y = o.m.man.bone(y); if (!X || !Y) continue; const d = gap(at(X), at(Y), b, b) - r - 0.11; if (d < best) best = d; } } return best; };
function ghost(F, q, ball, all, dt) {
  const step = q.a[47] + q.u; if (q.cuts !== F.cuts || q.pace > 12 || q.again || !(step > F.step) || step - F.step > 1) { F.cuts = q.cuts; F.step = step; F.trail.length = 0; return; } F.step = step;
  F.trail.push({ x: ball.x, y: ball.y, z: ball.z, t: F.time, near: near(ball, all) }); F.trail[F.trail.length - 1].t = step / 6.8; if (F.trail.length > 11) F.trail.shift();
  if (F.trail.length < 11) return; const a = F.trail[0], m = F.trail[5], c = F.trail[10], t1 = m.t - a.t, t2 = c.t - m.t;
  if (t1 <= 0 || t2 <= 0 || Math.hypot(c.x - a.x, c.z - a.z) > 8) return;
  if (Math.abs(m.x) > 52.3 || Math.abs(m.z) > 33.8) return;
  const ux = (m.x - a.x) / t1, uz = (m.z - a.z) / t1, vx = (c.x - m.x) / t2, vz = (c.z - m.z) / t2, u = Math.hypot(ux, uz), v = Math.hypot(vx, vz), change = Math.hypot(vx - ux, vz - uz);
  const turned = u > 1 && v > 1 ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uz * vz) / u / v))) : 0;
  const bounce = Math.min(...F.trail.map((o) => o.y)) < 0.25 && turned < 0.2 && v < u;
  if (change < 3.5 || bounce || step < F.quiet) return;
  F.quiet = step + 2.4; F.turns++;
  const d = Math.min(...F.trail.slice(2, 9).map((o) => o.near));
  if (d > 0.25) F.ghosts.push({ t: m.t, gap: d, from: u, to: v, turned: turned * 57.3, high: m.y });
}
`;
const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'], app = apps.find((p) => p && existsSync(p));
if (!app) { console.error('No Brave, Chrome or Edge found. Set BL_BROWSER to its path.'); process.exit(1); }
const dir = mkdtempSync(join(tmpdir(), 'bl-smooth-')), pages = join(dir, 'dist');
await build({ root: fileURLToPath(new URL('../../client', import.meta.url)), logLevel: 'error', build: { outDir: pages, minify: false }, plugins: [{ name: 'watch', enforce: 'pre', transform(code, id) {
  // where everything is in every picture, only in this copy of the screens
  // `off`: without the room men give each other, to compare
  if (args.includes('off') && id.endsWith('match/men.ts')) return code.replace(/this\.#room\(this\.#rooms\[lens\][^;]*;/, ';');
  // `try=from=>to`: with that in motion.ts replaced, to find what causes a fault
  const t = args.find((x) => x.startsWith('try='))?.slice(4).split('=>');
  if (t && id.endsWith('match/motion.ts')) { if (!code.includes(t[0]!)) throw new Error('not in motion.ts: ' + t[0]); return code.split(t[0]!).join(t[1] ?? ''); }
  if (!id.endsWith('match/stage.ts')) return undefined;
  const at = 'this.#feel(dt, q);'; if (!code.includes(at)) throw new Error('stage.ts has changed: smooth.ts no longer knows where to look');
  return code.replace(at, `${at} (globalThis as any).seen?.(t, q, this.#ball.position, this.#eye.position, this.#look, this.#men);`);
} }] });
const site = await serve(new Game(join(dir, 'saves'), new Crew(2)), pages, 0, { log: () => {} });
site.room.game.walk = 0;
const browser = await chromium.launch({ executablePath: app, headless: true, args: ['--enable-gpu', '--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'default')] });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', (e) => console.log('page error:', e.message));
  await p.addInitScript({ content: LOOK });
  await site.room.run({ local: true, from: '', seat: 1, send() {}, close() {} } as never, 'new' as never, { name: 'Bodies', manager: 'Dan', seed, club: 10, g: 'm', face: 1 } as never); await site.room.game.run('scouts', { stops: false }, 1);
  await p.goto(`http://localhost:${site.port}`); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero');
  for (let k = 0; k < 8 && !(await p.locator('.match .stage canvas').count()); k++) {
    const go = p.getByRole('button', { name: /^(Kick off|Play|Start|Continue|To the match)/ }).first(); await go.click({ timeout: 20_000 }).catch(() => {}); await p.waitForTimeout(1500);
  }
  if (!(await p.locator('.match .stage canvas').count())) throw new Error('The match did not start');
  await p.waitForTimeout(4000);
  await p.evaluate('window.found = fresh()');
  await p.waitForTimeout(seconds * 1000);
  const f = await p.evaluate('window.found') as { pictures: number; time: number; hit: Record<string, number>; runs: { t: number; who: string; kind: string; long: number; deep: number; part: string; apart: number }[]; jumps: number; turns: number; feet: number; slid: number; snaps: Record<string, number>; samples: Record<string, number | string>[]; ghosts: { t: number; gap: number; from: number; to: number; turned: number; high: number }[] };
  const bad = f.runs.filter((r) => r.deep >= 0.06);
  console.log(`${f.pictures} pictures, ${f.time.toFixed(0)} seconds of play seen`);
  console.log(`men inside each other by 6 cm or more: ${bad.length} times, ${(bad.length / f.time * 60).toFixed(0)} a minute, ${bad.reduce((a, r) => a + r.long, 0).toFixed(1)} seconds in all`);
  console.log(`  by 12 cm or more (plainly through him): ${bad.filter((r) => r.deep >= 0.12).length}; middles closer than 25 cm: ${bad.filter((r) => r.apart < 0.25).length}`);
  const group = (k: 'kind' | 'part') => Object.entries(bad.reduce<Record<string, number>>((o, r) => { o[r[k]] = (o[r[k]] ?? 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n, c]) => `${n} ${c}`).join(', ');
  console.log(`  what they were doing: ${group('kind')}\n  what was inside what: ${group('part')}`);
  console.log(`ball struck or turned ${f.turns} times, of which with nobody within 25 cm: ${f.ghosts.length} (${(f.ghosts.length / f.time * 60).toFixed(0)} a minute); over 50 cm: ${f.ghosts.filter((g) => g.gap > 0.5).length}`);
  console.log(`a foot on the grass slides in ${(100 * f.slid / Math.max(1, f.feet)).toFixed(1)}% of the time`);
  const snaps = Object.entries(f.snaps).sort((a, b) => b[1] - a[1]);
  console.log(`a leg or a chest jumps: ${snaps.reduce((a, b) => a + b[1], 0)} pictures: ${snaps.slice(0, 14).map(([n, c]) => `${n} ${c}`).join(', ')}`);
  const sm = f.samples, q = (l: number[], u: number) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * u)] ?? 0, col = (k: string) => sm.map((x) => x[k] as number), after = sm.reduce<Record<string, number>>((o, x) => { o[String(x.after)] = (o[String(x.after)] ?? 0) + 1; return o; }, {});
  for (const k of ['spin', 'leg', 'yaw', 'v', 'L', 'up', 'low']) console.log(`  runner jumps, ${k}: 10% ${q(col(k), 0.1).toFixed(1)} half ${q(col(k), 0.5).toFixed(1)} 90% ${q(col(k), 0.9).toFixed(1)}`);
  console.log('  just after a movement:', JSON.stringify(Object.entries(after).sort((a, b) => b[1] - a[1]).slice(0, 8)));
  if (show) for (const x of sm.slice(100, 130)) console.log('  ', JSON.stringify(x, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
  if (show) for (const g of [...f.ghosts].sort((a, b) => b.gap - a.gap).slice(0, 15)) console.log(`  ghost at ${g.t.toFixed(1)} s: ${g.from.toFixed(0)} to ${g.to.toFixed(0)} m/s, turns ${g.turned.toFixed(0)} deg, ${g.high.toFixed(1)} m high, nearest ${(g.gap * 100).toFixed(0)} cm`);
  if (show) for (const r of [...bad].sort((a, b) => b.deep - a.deep).slice(0, 30)) console.log(`  at ${r.t.toFixed(1)} s ${r.who}, ${r.kind}, ${r.part}, ${(r.deep * 100).toFixed(0)} cm for ${r.long.toFixed(2)} s, middles ${(r.apart * 100).toFixed(0)} cm`);
} finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
process.exit(0);
