/** Legs that jump while a man turns, legs through each other, and balls that move with nobody touching them. A real match through the real picture with a made-up clock: every run shows the same pictures.
 *  `npm run glitches -- [seconds of match] [show] [data] [pics=folder] [off] [try=from=>to]` */
// @ts-nocheck
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { awayChoice, keeperKit, makeBadges, makeKits, makeLook } from '@bl/art';
import { ageAt, assistantSheet, choiceOf, makeWorld, openRound, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch } from '@bl/server';
import { FRAME } from '@bl/server/protocol';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
/** In the page: what is wrong in each picture */
const LOOK = `
const PUSH = ${FRAME.push};
window.fresh = () => ({ pictures: 0, seenMen: 0, turning: 0, behind: [], legs: [], crossed: [], low: 0, slid: 0, skate: {}, ghosts: [], wins: [], touches: 0, was: {}, trail: [], quiet: 0, open: {} });
window.found = fresh();
const PARTS = [['trunk', 'root', 'spine01', 0.13], ['head', 'head', 'head', 0.09], ['thigh L', 'upperleg01.L', 'lowerleg01.L', 0.07], ['thigh R', 'upperleg01.R', 'lowerleg01.R', 0.07], ['shin L', 'lowerleg01.L', 'foot.L', 0.05], ['shin R', 'lowerleg01.R', 'foot.R', 0.05]];
const at = (b) => { const e = b.matrixWorld.elements; return [e[12], e[13], e[14]]; };
const gap = (p1, q1, p2, q2) => { const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], c = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r); let s = 0, t = 0;
  if (a < 1e-9) t = e < 1e-9 ? 0 : c(f / e); else { const k = dot(d1, r); if (e < 1e-9) s = c(-k / a); else { const b = dot(d1, d2), den = a * e - b * b; s = den > 1e-9 ? c((b * f - k * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = c(-k / a); } else if (t > 1) { t = 1; s = c((b - k) / a); } } }
  return Math.hypot(p1[0] + d1[0] * s - p2[0] - d2[0] * t, p1[1] + d1[1] * s - p2[1] - d2[1] * t, p1[2] + d1[2] * s - p2[2] - d2[2] * t); };
const BONES = [['root', 'spine01', 0.16], ['spine01', 'neck01', 0.16], ['head', 'head', 0.12], ['upperleg01.L', 'lowerleg01.L', 0.08], ['upperleg01.R', 'lowerleg01.R', 0.08], ['lowerleg01.L', 'foot.L', 0.055], ['lowerleg01.R', 'foot.R', 0.055], ['foot.L', 'ball.L', 0.055], ['foot.R', 'ball.R', 0.055], ['wrist.L', 'wrist.L', 0.08], ['wrist.R', 'wrist.R', 0.08]];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), r2 = (v) => Math.round(v * 100) / 100;
window.seen = (q, ball, men) => {
  if (!men.look || !q) return; const F = window.found, step = window.head; window.step = step; F.pictures++;
  const was = F.was; F.was = {}; const all = [];
  for (let i = 0; i < 23; i++) {
    const m = men.look(i); if (!m.shown || !m.man) continue; const b = (n) => at(m.man.bone(n)), root = b('root'), e = m.man.bone('spine03').matrixWorld.elements, p = was[i];
    const rel = (n) => { const v = b(n); return [v[0] - root[0], v[1], v[2] - root[2]]; };
    const now = { root, step, face: Math.atan2(e[8], e[10]), L: rel('foot.L'), R: rel('foot.R'), path: p ? p.path : [] };
    F.was[i] = now; all.push({ i, m, root });
    if (!p || Math.hypot(root[0] - p.root[0], root[2] - p.root[2]) > 0.3 || step - p.step > 0.5 || step <= p.step) { now.path = []; continue; }
    F.seenMen++; now.path = [...p.path, [root[0], root[2], now.face]].slice(-20);
    // he turns: the way he goes, or the way he looks, comes round
    let turning = false; if (now.path.length === 20) { const a = now.path[0], c = now.path[10], d = now.path[19], ux = c[0] - a[0], uz = c[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1]; turning = Math.abs(wrap(d[2] - a[2])) > 0.9 || (Math.hypot(ux, uz) > 0.15 && Math.hypot(vx, vz) > 0.15 && Math.abs(wrap(Math.atan2(vx, vz) - Math.atan2(ux, uz))) > 0.7); }
    if (turning) F.turning++;
    const doing = m.mover.doing || 'runs';
    // a foot that leaves where it was going, from one picture to the next
    for (const k of ['L', 'R']) {
      // the front of a foot that is on the grass: how fast does it slide over it?
      const toe = at(m.man.bone('ball.' + k)), low = toe[1] < (m.man.rest + 0.02) * m.man.group.scale.x, was = p['toe' + k]; now['toe' + k] = low ? toe : undefined;
      if (low && was) { const v = Math.hypot(toe[0] - was[0], toe[2] - was[2]) * 60, g = m.mover.gait, set = m.mover.doing ? 'does ' + (doing.includes('/') ? doing.split('/')[0] : doing) : g.kind + ' ' + (g.pace < 0.3 ? 'stands' : g.pace < 1.7 ? 'walks' : g.pace < 3.3 ? 'jogs' : g.pace < 5.2 ? 'runs' : 'sprints'); for (const n of ['all', set]) { const o = (F.skate[n] ??= [0, 0, 0, 0]); o[0]++; o[1] += v; if (v > 1) o[2]++; if (v > 2.5) o[3]++; } }
      const v = [now[k][0] - p[k][0], now[k][1] - p[k][1], now[k][2] - p[k][2]]; now['v' + k] = v;
      if (now[k][1] < 0.12 && p[k][1] < 0.12 && !m.mover.doing) { F.low++; if (Math.hypot(v[0] + root[0] - p.root[0], v[2] + root[2] - p.root[2]) * 60 > 1.5) F.slid++; }
      const u = p['v' + k]; if (!u) continue; const acc = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]);
      if (acc > 0.16 && step > (F.open[i] || 0)) { F.open[i] = step + 1.5; F.legs.push({ i, step: r2(step), doing, turning, size: r2(acc) }); }
    }
    const shin = (k) => [b('lowerleg01.' + k), b('foot.' + k)], l = shin('L'), r = shin('R'), deep = 0.1 - gap(l[0], l[1], r[0], r[1]);
    if (deep > 0.05 && step > (F.open['x' + i] || 0)) { F.open['x' + i] = step + 1.5; F.crossed.push({ i, step: r2(step), doing, turning, size: r2(deep) }); }
  }
  F.legs.sort((a, b) => b.size - a.size);
  touch(F, q, ball, all, step, q.a[48]);
  const o = all.find((x) => x.i === q.a[48]); if (o) { const y = o.m.mover.yaw, dx = ball.x - o.root[0], dz = ball.z - o.root[2]; window.state = { man: o.i, ahead: r2(dx * Math.sin(y) + dz * Math.cos(y)), beside: r2(dx * Math.cos(y) - dz * Math.sin(y)), doing: o.m.mover.doing || 'runs', feet: ['L', 'R'].map((k) => { const t = at(o.m.man.bone('ball.' + k)); return r2(Math.hypot(t[0] - ball.x, t[2] - ball.z)); }), ball: [r2(ball.x), r2(ball.z)], push: q.a[PUSH] }; } else window.state = { owner: q.a[48] };
};
/** the ball is struck or turned: how far is the nearest skin from it in that very picture */
function touch(F, q, ball, all, step, owner) {
  const b = [ball.x, ball.y, ball.z]; let near = 9, who = -1, part = '';
  for (const o of all) { if (Math.hypot(o.root[0] - b[0], o.root[2] - b[2]) > 3) continue; for (const [x, y, r] of BONES) { const d = gap(at(o.m.man.bone(x)), at(o.m.man.bone(y)), b, b) - r - 0.11; if (d < near) { near = d; who = o.i; part = x; } } }
  const T = F.trail, last = T[T.length - 1]; if (last && (step <= last.step || step - last.step > 0.5 || Math.hypot(b[0] - last.b[0], b[2] - last.b[2]) > 1.5)) T.length = 0;
  const o = all.find((x) => x.i === owner), yaw = o ? o.m.mover.yaw : 0;
  T.push({ doing: o ? (o.m.mover.doing || o.m.mover.gait.kind + ' ' + r2(o.m.mover.gait.pace)) : '', b, step, near, who, part, owner: o ? owner : -1, ahead: o ? (b[0] - o.root[0]) * Math.sin(yaw) + (b[2] - o.root[2]) * Math.cos(yaw) : 0, fx: Math.sin(yaw), fz: Math.cos(yaw) }); if (T.length > 9) T.shift(); if (T.length < 9) return;
  // the ball is won from an opponent's feet: is the winner's foot at it, does it turn before that, and does it go through him afterwards?
  const W = F.wins.at(-1); if (W && step > W.at && step < W.at + 2.5) { const o = all.find((x) => x.i === W.i); if (o && b[1] < 0.5 && owner === W.i) W.through = Math.min(W.through, Math.hypot(o.root[0] - b[0], o.root[2] - b[2])); }
  if (F.had !== undefined && owner >= 0 && F.had >= 0 && owner !== F.had && owner < 11 !== F.had < 11 && step - F.hadAt < 0.3) F.wins.push({ i: owner, from: F.had, at: step, foot: 9, through: 9 });
  F.had = owner; F.hadAt = step;
  const N = F.wins.at(-1); for (const X of N ? [N] : []) if (step - X.at < 0.2) { const o = all.find((x) => x.i === X.i); if (o) for (const k of ['L', 'R']) X.foot = Math.min(X.foot, gap(at(o.m.man.bone('foot.' + k)), at(o.m.man.bone('ball.' + k)), b, b) - 0.055 - 0.11); }
  // the sharpest change of its way, in the middle of nine pictures
  const vel = (k) => [(T[k + 1].b[0] - T[k].b[0]) * 60, (T[k + 1].b[2] - T[k].b[2]) * 60], jerk = (k) => { const u = vel(k - 1), v = vel(k); return Math.hypot(v[0] - u[0], v[1] - u[1]); };
  const m = T[4], here = jerk(4); if (here < 1.2 || step < F.quiet) return; for (let k = 1; k < 8; k++) if (jerk(k) > here) return;
  const u = [(m.b[0] - T[0].b[0]) * 15, (m.b[2] - T[0].b[2]) * 15], v = [(T[8].b[0] - m.b[0]) * 15, (T[8].b[2] - m.b[2]) * 15], change = Math.hypot(v[0] - u[0], v[1] - u[1]);
  if (change < 1.2 || Math.abs(m.b[0]) > 52.3 || Math.abs(m.b[2]) > 33.8) return;
  // a bounce only takes speed off it, the same way
  const su = Math.hypot(...u), sv = Math.hypot(...v), turned = su > 0.5 && sv > 0.5 ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / su / sv))) : 0;
  if (Math.min(...T.map((o) => o.b[1])) < 0.2 && turned < 0.2 && sv < su) return;
  // nor is one that comes down fast and jumps up again: between two pictures nobody sees it on the grass
  const ys = T.map((o) => o.b[1]), low = ys.indexOf(Math.min(...ys)); if (low > 0 && low < 8 && ys[low] < 0.45 && ys[0] > ys[low] && ys[8] > ys[low] && turned < 0.2 && sv < su) return;
  if (Math.abs(m.b[0]) > 50 && Math.abs(m.b[2]) < 4.5) return;
  F.quiet = step + 1; F.touches++;
  // it lay behind the man who has it, and goes off the way he faces
  if (m.owner >= 0 && m.ahead < -0.12 && sv > 2 && (v[0] * m.fx + v[1] * m.fz) / sv > 0.5 && m.b[1] < 0.5) F.behind.push({ i: m.owner, step: r2(m.step), gap: r2(-m.ahead), to: r2(sv), name: 'behind' });
  const best = T.slice(2, 7).reduce((a, o) => (o.near < a.near ? o : a));
  if (best.near > 0.08) { F.ghosts.push({ i: best.who < 0 ? 0 : best.who, doing: m.doing, owner: m.owner, ahead: r2(m.ahead), step: r2(m.step), gap: r2(best.near), part: best.part, from: r2(su), to: r2(sv), turned: Math.round(turned * 57), high: r2(m.b[1]) }); F.ghosts.sort((a, b) => b.gap - a.gap); }
}
`;
const args = process.argv.slice(2), moment = args.find((a) => a.startsWith('at='))?.slice(3).split(',').map(Number), seconds = Number(args.find((a) => /^\d+$/.test(a)) ?? 120), show = args.includes('show'), pics = args.find((a) => a.startsWith('pics='))?.slice(5), seed = args.find((a) => a.startsWith('seed='))?.slice(5) ?? 'referee', world = makeWorld(createRng(seed), seed), x = startSeason(world, 1, [10]), badges = makeBadges(world.clubs, seed), readies = openRound(x, new Map([[10, choiceOf(x, 10, assistantSheet(x, 10))]])), club = (id) => world.clubs.find((c) => c.id === id), kits = (id) => makeKits(`${seed}/${club(id).name}`, club(id).colours);
const view = (id) => { const c = club(id); return { id, name: c.name, short: c.short, division: c.division, colours: c.colours, badge: badges[world.clubs.indexOf(c)], kits: kits(id), ground: c.ground, capacity: c.capacity, stands: [1, 1, 1, 1], ovr: 70, style: 'balanced', shape: '' }; };
const person = (p) => ({ id: p.id, name: p.name, number: p.number, look: makeLook(`${seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, world.year), 'm', p.attributes.strength), age: ageAt(p, world.year), apps: 12, goals: 1, assists: 1 });
const r = readies[0], h = kits(r.home), a = kits(r.away), away = a[awayChoice(h, a)], k0 = keeperKit(h.home, away, h.keeper), k1 = keeperKit(away, h.home, a.keeper, k0);
const live = { round: 1, home: r.home, away: r.away, side: 0, watching: true, may: 'nothing', beside: false, kits: [h.home, away], keepers: [k0, k1], players: [r.lineups[0].xi.map(person), r.lineups[1].xi.map(person)], bench: [r.lineups[0].bench.map(person), r.lineups[1].bench.map(person)], attendance: Math.round(club(r.home).capacity * 0.9), date: '2026-10-10', time: '15:00', others: [] };
const g = new LiveMatch(r, 0); while (g.head < 2 && !g.over) g.advance(0.05); const { seen: _, ...now } = g.now(0, null); g.finish();
const START = Number(args.find((x) => x.startsWith('from='))?.slice(5) ?? 30), frames = Buffer.concat(Array.from({ length: g.frames }, (_, k) => { const f = g.frame(k); return Buffer.from(f.buffer, f.byteOffset, FRAME.size * 2); }));
const json = JSON.stringify({ clubs: [view(r.home), view(r.away)], live, now: { ...now, events: [], phase: 'play' } });
const t = args.find((x) => x.startsWith('try='))?.slice(4).split('=>');
const site = await createServer({ root: fileURLToPath(new URL('../../client', import.meta.url)), logLevel: 'error', server: { port: Number(process.env.PORT ?? 4397), hmr: false, watch: null }, plugins: [{ name: 'glitches', enforce: 'pre', transform(code, id) {
  // `off`: without the room men give each other. `try`: with something in motion.ts replaced, to find a cause
  if (args.includes('off') && id.endsWith('match/men.ts')) return code.replace(/this\.#room\(this\.#rooms\[lens\][^;]*;/, ';').replace(/this\.#legs\(this\.#rooms\[lens\][^;]*;/, ';');
  if (t && id.endsWith('match/motion.ts')) { if (!code.includes(t[0])) throw new Error('not in motion.ts: ' + t[0]); return code.split(t[0]).join(t[1] ?? ''); }
  if (!id.endsWith('match/stage.ts')) return undefined;
  const at = 'this.#feel(dt, q);'; if (!code.includes(at)) throw new Error('stage.ts has changed');
  return code.replace(at, `${at} (globalThis as any).seen?.(q, this.#ball.position, this.#men);`).replace('powerPreference:', 'preserveDrawingBuffer: true, powerPreference:'); }, configureServer(s) { s.middlewares.use('/glitches.json', (_, res) => { res.setHeader('content-type', 'application/json'); res.end(json); }); s.middlewares.use('/frames.bin', (_, res) => { res.end(frames); }); } }] }); await site.listen();
const { existsSync } = await import('node:fs'), exe = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--enable-gpu', '--use-angle=metal'] });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('page error', e.message));
  await p.addInitScript(() => { let t = 1000, q = [], id = 0; performance.now = () => t; window.requestAnimationFrame = (f) => { q.push([++id, f]); return id; }; window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); }; window.advance = (d) => { t += d; const now = q; q = []; for (const [, f] of now) f(t); }; });
  await p.addInitScript({ content: LOOK });
  await p.goto(`http://localhost:${process.env.PORT ?? 4397}/glitches.html`); await p.waitForFunction(() => window.ready, undefined, { timeout: 120000, polling: 200 }); await p.evaluate((s) => { match.open(); match.from(s); }, START);
  // the men, their shirts and the ground load first
  for (let k = 0; k < 60; k++) { await p.evaluate(() => { for (let i = 0; i < 2; i++) match.tick(); }); await p.waitForTimeout(150); }
  if (moment) {
    // one moment: `at=step,man`, pictures of him from close by in `pics`
    mkdirSync(pics, { recursive: true });
    await p.evaluate(([s, i]) => { match.from(s - 30, i); window.found = fresh(); }, moment);
    let got = 0; for (let k = 0; k < 400 && got < 24; k++) { const o = await p.evaluate(([s]) => { match.tick(); return window.step >= s - 5 && window.step <= s + 5 ? [match.shot(), window.step, window.state] : null; }, moment); if (o && k % 3 === 0) { writeFileSync(`${pics}/at-${String(got++).padStart(2, '0')}.jpg`, Buffer.from(o[0].split(',')[1], 'base64')); console.log(got - 1, o[1].toFixed(1), JSON.stringify(o[2])); } }
  } else {
  await p.evaluate((s) => { match.from(s); window.found = fresh(); }, START);
  for (let i = 0; i < seconds * 60; i += 300) await p.evaluate((n) => { for (let j = 0; j < n; j++) match.tick(); }, Math.min(300, seconds * 60 - i));
  const f = await p.evaluate(() => window.found);
  report(f);
  if (pics) {
    mkdirSync(pics, { recursive: true });
    const worst = [...f.legs.slice(0, 4).map((e, k) => ({ ...e, name: `leg${k}` })), ...f.ghosts.slice(0, 4).map((e, k) => ({ ...e, name: `ghost${k}` })), ...f.behind.slice(0, 4).map((e, k) => ({ ...e, name: `behind${k}` }))];
    for (const e of worst) {
      // the same pictures again, this man from close by
      await p.evaluate(([s, i]) => { match.from(s, i); }, [Math.max(START, Math.floor(e.step) - 30), e.i]);
      let got = 0; for (let k = 0; k < 400 && got < 12; k++) { const pic = await p.evaluate(([at]) => { match.tick(); return window.step >= at ? match.shot() : ''; }, [e.step - 3]); if (pic && k % 2 === 0) writeFileSync(`${pics}/${e.name}-${String(got++).padStart(2, '0')}.jpg`, Buffer.from(pic.split(',')[1], 'base64')); }
    }
  }
  }
} finally { await browser.close(); await site.close(); }
function report(f) {
  console.log(`${f.pictures} pictures, ${seconds} seconds of match`);
  const tally = (list, key) => Object.entries(list.reduce((o, x) => { o[x[key]] = (o[x[key]] ?? 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, c]) => `${n} ${c}`).join(', ');
  for (const [name, list] of [['a foot jumps', f.legs], ['his own legs go through each other', f.crossed]]) {
    const turn = list.filter((e) => e.turning);
    console.log(`${name}: ${list.length} times${list === f.legs ? ` (${list.filter((e) => e.size > 0.25).length} by more than 25 cm)` : ''}, ${turn.length} of them while he turns (turning is ${(100 * f.turning / f.seenMen).toFixed(0)}% of the time). ${tally(turn, 'doing')}`);
  }
  console.log(`a foot low over the grass moves along it in ${(100 * f.slid / f.low).toFixed(1)}% of the pictures`);
  for (const [n, o] of Object.entries(f.skate).sort((a, b) => b[1][1] - a[1][1]).slice(0, show ? 40 : 8)) console.log(`  skating, ${n}: ${o[0]} pictures, slides ${(o[1] / o[0]).toFixed(2)} m/s, over 1 m/s ${(100 * o[2] / o[0]).toFixed(0)}%, over 2.5 ${(100 * o[3] / o[0]).toFixed(0)}%`);
  console.log(`the ball is sent forward from behind the man who has it: ${f.behind.length} times`);
  if (show) for (const e of f.behind.slice(0, 10)) console.log('  behind', JSON.stringify(e));
  const bad = f.ghosts;
  console.log(`the ball is struck or turned ${f.touches} times; with no foot, head or body on it: over 8 cm ${bad.length}, over 20 cm ${bad.filter((g) => g.gap > 0.2).length}, over 40 cm ${bad.filter((g) => g.gap > 0.4).length}`);
  const wins = f.wins.filter((w) => w.foot < 9), share = (g) => `${wins.filter(g).length} of ${wins.length}`;
  if (wins.length) console.log(`the ball is won from an opponent's feet ${wins.length} times; the winner's foot is more than 10 cm from it: ${share((w) => w.foot > 0.1)}, more than 25 cm: ${share((w) => w.foot > 0.25)}; afterwards it goes through him: ${share((w) => w.through < 0.2)}`);
  if (show) for (const w of wins) console.log('  win ', JSON.stringify({ ...w, foot: Math.round(w.foot * 100) / 100, through: Math.round(w.through * 100) / 100 }));
  if (show) { for (const e of f.legs.slice(0, 12)) console.log('  leg ', JSON.stringify(e)); for (const e of bad.slice(0, 60)) { console.log('  ball', JSON.stringify(e)); if (args.includes('data')) for (let k = Math.floor(e.step) - 3; k <= Math.floor(e.step) + 3; k++) { const f = g.frame(k), at = (i) => [f[i * 2] / 100, f[i * 2 + 1] / 100], own = f[48], m = own >= 0 ? at(own) : null, w = at(e.i); console.log('     ', k, 'ball', [0, 1, 2, 3].map((j) => { const o = j === 3 ? 44 : FRAME.path + j * 3; return `${(f[o] / 100).toFixed(1)},${(f[o + 1] / 100).toFixed(1)},${(f[o + 2] / 100).toFixed(1)}`; }).join(' | '), 'owner', own, m ? m.map((v) => v.toFixed(1)).join() : '', `man ${e.i}`, w.map((v) => v.toFixed(1)).join(), 'push', f[FRAME.push], 'kick', f[FRAME.kick], f[FRAME.kick + 2], 'pose', [own, e.i].map((i) => i < 0 ? '-' : (f[49 + (i >> 1)] >> (i % 2 ? 8 : 0)) & 255).join()); } } }
}
process.exit(0);
