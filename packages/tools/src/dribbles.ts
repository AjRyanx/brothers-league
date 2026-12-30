/** What a man who runs with the ball looks like: how often he touches it, with which foot, how far it runs ahead, and whether his foot is really there. Follows the real 3D men through real matches. npm run dribbles -- [halves] */
import { readFileSync } from 'node:fs';
import { ballHeight, type PoseName, POSES, SWING } from '@bl/art';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { FRAME, TRICKS } from '@bl/server/protocol';
import { MeshBasicMaterial, Vector3 } from 'three';
import { LiveMatch } from '../../server/src/live.ts';
import { Man } from '../../client/src/match/man.ts';
import { more, unpack } from '../../client/src/match/men-files.ts';
import { Library, Mover } from '../../client/src/match/motion.ts';
import { grow, recipe } from '../../client/src/match/people.ts';

const n = Number(process.argv[2] ?? 2), at = (f: string) => new URL(`../../client/public/men/${f}`, import.meta.url), json = (f: string) => JSON.parse(readFileSync(at(f), 'utf8')), bin = (f: string) => { const b = readFileSync(at(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const files = { ...more(unpack(json('men.json'), bin('men.bin')), json('moves.json'), bin('moves.bin')), pictures: {} }, lib = new Library(files), plain = new MeshBasicMaterial(), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const men = Array.from({ length: 22 }, (_, i) => { const r = recipe({ id: 40 + i, look: { skin: 1, hair: 0, eye: 1, hs: 'short', tx: 0, fh: '', fc: [], build: 0, tall: 1 }, age: 26 }, i % 11 === 0, files); return new Man({ files, lashes: plain, boots: plain }, grow(files, r, i % 11 === 0), { skin: plain, hair: plain, brows: plain, eyes: plain, twist: plain, scalp: undefined, beard: undefined, layers: { scalp: { value: 1 }, beard: { value: 1 } }, end() {} }, { shirt: plain, shorts: plain, socks: plain }); });
const world = makeWorld(createRng('looks'), 'looks'), x0 = startSeason(world, 1, [10]), readies = openRound(x0, new Map([[10, choiceOf(x0, 10, assistantSheet(x0, 10))]])) as Ready[];
const lists: Record<string, number[]> = {}, add = (k: string, v: number) => { (lists[k] ??= []).push(v); }, band = (p: number) => (p < 2.2 ? 'walk' : p < 4 ? 'jog' : p < 5.5 ? 'run' : 'sprint');
const P = (n: string, i: number) => new Vector3().setFromMatrixPosition(men[i]!.bone(n).matrixWorld);
interface Shown { ball: Vector3; chest: Vector3; L: Vector3; R: Vector3; face: number; foot: number; T: number }
/** the last pictures of him; how often the ball changes its way with no foot near it, and how often he moves as nobody can, by what he does */
const trail: Shown[] = [], ghosts: Record<string, number> = {}, jerks: Record<string, number> = {}; let quiet = 0, quick = 0, time = 0;
for (let h = 0; h < n; h++) {
  const g = new LiveMatch({ ...readies[h % readies.length]!, seed: 7919 * (h + 1) }, 0), dt = 1 / 60, movers = men.map((_, i) => new Mover(lib, i)), vel = men.map(() => ({ x: 0, z: 0 }));
  const ballOf = (p: number): [number, number] => { const f = g.frame(p >> 2), k = p & 3, i = k === 3 ? 44 : FRAME.path + k * 3; return [f[i]! / 100, f[i + 1]! / 100]; };
  let skipped = true, own0 = -1, touch: { d: number; foot: string; tap: number; meant: string } | undefined, foot0 = '', carried = 0, since = 0, code0 = 0, doing0: string | undefined;
  while (g.phase === 'play' && g.half === 1) {
    const was = g.head; g.advance(dt); const rate = (g.head - was) / dt, k = Math.floor(g.head), u = g.head - k;
    if (g.skips || rate > 12 || rate <= 0 || k < 2 || k + 4 >= g.frames) { skipped = true; continue; }
    const [p, a, b, q, l] = [k - 1, k, k + 1, k + 2, k + 4].map((i) => g.frame(i)) as [Int16Array, Int16Array, Int16Array, Int16Array, Int16Array], hurry = Math.max(0.4, rate / 6.8), own = a[48]!;
    if (a[FRAME.star] || own < 0 || own % 11 === 0) { skipped = true; continue; }
    if (own !== own0) { skipped = true; own0 = own; foot0 = ''; touch = undefined; }
    const m = movers[own]!; if (skipped) m.cut();
    const curve = (i: number, d = 0) => { const p1 = a[i]!, p2 = b[i]!, m1 = (p2 - p[i]!) / 2, m2 = (q[i]! - p1) / 2, v = u * u, w = v * u; return (d ? (6 * v - 6 * u) * p1 + (3 * v - 4 * u + 1) * m1 + (6 * u - 6 * v) * p2 + (3 * v - 2 * u) * m2 : (2 * w - 3 * v + 1) * p1 + (w - 2 * v + u) * m1 + (3 * v - 2 * w) * p2 + (w - v) * m2) / 100; };
    const j = Math.floor((k + u) * 4) + 3, w = (k + u) * 4 + 3 - j, B0 = ballOf(j), B1 = ballOf(j + 1), high = curve(46), ball = new Vector3(B0[0] + (B1[0] - B0[0]) * w - 52.5, ballHeight(Math.max(0, high)), B0[1] + (B1[1] - B0[1]) * w - 34);
    const X = (i: number) => curve(i * 2) - 52.5, Z = (i: number) => curve(i * 2 + 1) - 34, x = X(own), z = Z(own), v = vel[own]!, soft = skipped ? 1 : Math.min(1, dt * 9); v.x += (curve(own * 2, 1) * 6.8 - v.x) * soft; v.z += (curve(own * 2 + 1, 1) * 6.8 - v.z) * soft;
    let r = -1, near = 5.5; for (let i = own < 11 ? 11 : 0, e = i + 11; i < e; i++) { const d = Math.hypot(X(i) - x, Z(i) - z); if (d < near) { near = d; r = i; } }
    const speed = Math.hypot(v.x, v.z), pace = speed / 1.7, code = (a[49 + (own >> 1)]! >> (own % 2 ? 8 : 0)) & 255, pose: PoseName = code ? POSES[code - 1]! : speed < 0.7 ? 'stand' : speed < 2.6 ? 'walk' : 'run', to = (f: Int16Array, h: Int16Array, n: number) => ({ vx: ((h[own * 2]! - f[own * 2]!) * 0.068) / n, vz: ((h[own * 2 + 1]! - f[own * 2 + 1]!) * 0.068) / n });
    if (code !== code0 || skipped) { code0 = code; since = 0; } else since += dt * hurry;
    const kicks = a[FRAME.kick] ? a : b, swing = a[FRAME.kick] ? a[FRAME.kick + 2]! / 100 + u : -1, mine = kicks[FRAME.kick]! - 1 === own;
    let taps: number | undefined, tapFoot: 'L' | 'R' | undefined; for (let j = k; j <= k + 5 && g.frame(j)?.[48] === own; j++) { const p = g.frame(j)[FRAME.push]!; if (!p) continue; const t = j - (4 - Math.abs(p)) / 4 - k - u; if (t < 0 && t < -0.5) continue; if (taps !== undefined && -taps < t) break; taps = t; tapFoot = p > 0 ? 'R' : 'L'; if (t >= 0) break; }
    const touches: { steps: number; foot: 'L' | 'R'; x: number; z: number }[] = []; for (let j = k; j <= k + 8 && g.frame(j)?.[48] === own; j++) { const p = g.frame(j)[FRAME.push]!; if (p) { const [tx, tz] = ballOf(j * 4 + Math.abs(p) - 1); touches.push({ steps: j - (4 - Math.abs(p)) / 4 - k - u, foot: p > 0 ? 'R' : 'L', x: tx - 52.5, z: tz - 34 }); } }
    const tf = a[FRAME.trick] ? a : b, trick = tf[FRAME.trick]! - 1 === own ? { kind: TRICKS[tf[FRAME.trick + 1]! - 1]!, turn: -tf[FRAME.trick + 2]! / 100, t: tf[FRAME.trick + 3]! / 100 + u - (tf === a ? 0 : 1) } : undefined;
    m.step(men[own]!, { x, z, vx: v.x, vz: v.z, size: 1, dt: dt * hurry, pose, since, who: own + 40, ball, ballSpeed: 5, owns: true, keeper: false, still: false, detail: 0, next: { ...to(q, l, 2), soon: to(b, q, 1), steps: 1.4 - u }, ...(r >= 0 && { rival: { x: X(r), z: Z(r), vx: 0, vz: 0 } }), ...(taps !== undefined && { taps, tapFoot: tapFoot! }), touches, ...(trick && { trick }), ...(mine && code && swing >= 0 && { strike: { swing, angle: kicks[FRAME.kick + 1]! / 100, far: Math.abs(kicks[FRAME.touch]! / 10), high: kicks[FRAME.touch]! < 0 } }) });
    carried += dt * hurry * 1.7; const free = !m.doing && !code, L = P('ball.L', own), R = P('ball.R', own), dl = Math.hypot(L.x - ball.x, L.z - ball.z), dr = Math.hypot(R.x - ball.x, R.z - ball.z);
    if (m.doing && m.doing !== doing0) add(`does ${m.act!.clip}`, 1); doing0 = m.doing;
    if (m.doing && pace > 1) add('share of time in a recorded movement', 1); else if (pace > 1) add('share of time in a recorded movement', 0);
    if (taps !== undefined && Math.abs(taps) < 0.12) { if (!touch || Math.abs(taps) < touch.tap) touch = { d: Math.min(dl, dr), foot: dl < dr ? 'L' : 'R', tap: Math.abs(taps), meant: tapFoot! }; }
    else if (touch) { const tapFoot0 = touch.meant; if (free && pace > 1) { add('foot to ball at a touch cm', touch.d * 100); add('the foot the match meant', touch.foot === tapFoot0 ? 1 : 0); if (foot0) add('same foot as before', foot0 === touch.foot ? 1 : 0); foot0 = touch.foot; } touch = undefined; }
    // what is really seen: the ball where he has it, against his feet and the way he runs
    const seen = ball.clone().lerp(m.held.at, m.held.w), T = dt * hurry * 1.7, B = P('spine03', own), e = men[own]!.bone('spine03').matrixWorld.elements, face = Math.atan2(e[8]!, e[10]!), foot = Math.min(Math.hypot(L.x - seen.x, L.z - seen.z), Math.hypot(R.x - seen.x, R.z - seen.z)), now: Shown = { ball: seen, chest: B, L, R, face, foot, T }, was3 = trail.at(-1);
    if (skipped || hurry > 1.4) trail.length = 0; trail.push(now); if (trail.length > 13) trail.shift(); quiet -= T;
    if (was3 && trail.length === 13 && !code) {
      time += T; const doing = m.doing ? m.act!.clip : 'runs', [a0, a1, a2] = [trail[0]!, trail[6]!, trail[12]!], t1 = trail.slice(1, 7).reduce((x, o) => x + o.T, 0), t2 = trail.slice(7).reduce((x, o) => x + o.T, 0), bend = Math.hypot((a2.ball.x - a1.ball.x) / t2 - (a1.ball.x - a0.ball.x) / t1, (a2.ball.z - a1.ball.z) / t2 - (a1.ball.z - a0.ball.z) / t1);
      if (bend > 2 && quiet < 0 && Math.min(...trail.slice(2, 11).map((o) => o.foot)) > 0.32) { quiet = 0.3; ghosts[doing] = (ghosts[doing] ?? 0) + 1; if (process.argv.includes('show')) console.log(`ghost: match ${h}, step ${(k + u).toFixed(1)}, man ${own}, ${doing}, ${bend.toFixed(1)} m/s, foot ${a1.foot.toFixed(2)} m away`); }
      const leg = Math.max(...(['L', 'R'] as const).map((f) => Math.hypot(now[f].x - was3[f].x - (now.chest.x - was3.chest.x), now[f].y - was3[f].y, now[f].z - was3[f].z - (now.chest.z - was3.chest.z)))) / T, spin = Math.abs(wrap(face - was3.face)) / T; quick -= T;
      if ((leg > 17 || spin > 14) && quick < 0) { quick = 0.3; const w = `${doing} ${leg > 17 ? 'leg' : 'spin'}`; jerks[w] = (jerks[w] ?? 0) + 1; if (process.argv.includes('show')) console.log(`jerk: match ${h}, step ${(k + u).toFixed(1)}, man ${own}, ${doing}, leg ${leg.toFixed(0)} m/s, chest ${spin.toFixed(0)} a second`); }
      if (pace > 2) { const c = v.x / speed, n = v.z / speed, dx = seen.x - x, dz = seen.z - z; add('ball beside the way he runs cm', Math.abs(dx * n - dz * c) * 100); add('ball behind him', dx * c + dz * n < -0.1 ? 1 : 0); }
    }
    skipped = false;
  }
  // the ball by itself
  const at = (e: number): number => e * 4 + Math.abs(g.frame(e)[FRAME.push]!) - 1;
  for (let e = 3; e < g.frames - 40; e++) {
    if (!g.frame(e)[FRAME.push]) continue; const o = g.frame(e)[48]!; let f = e + 1; while (f < e + 9 && !g.frame(f)[FRAME.push] && g.frame(f)[48] === o) f++; if (o < 0 || !g.frame(f)[FRAME.push] || g.frame(f)[48] !== o) continue;
    const s0 = at(e), s1 = at(f), man = (p: number): [number, number] => { const n = Math.floor((p - 3) / 4), u = (p - 3) / 4 - n, A = g.frame(n), B = g.frame(n + 1); return [(A[o * 2]! + (B[o * 2]! - A[o * 2]!) * u) / 100, (A[o * 2 + 1]! + (B[o * 2 + 1]! - A[o * 2 + 1]!) * u) / 100]; }, [mx, my] = man(s0), [nx, ny] = man(s1), T = (s1 - s0) / 16, pace = Math.hypot(nx - mx, ny - my) / T; if (pace < 1) continue;
    const s = band(pace), A = ballOf(s0), A1 = ballOf(s0 + 1), Z1 = ballOf(s1), Z0 = ballOf(s1 - 1), into = Math.atan2(ny - my, nx - mx), side = -(A[0] - mx) * Math.sin(into) + (A[1] - my) * Math.cos(into), front = (A[0] - mx) * Math.cos(into) + (A[1] - my) * Math.sin(into);
    add(`${s} seconds between touches`, T); add(`${s} ball speed off the foot, times his`, (Math.hypot(A1[0] - A[0], A1[1] - A[1]) * 16) / pace); add(`${s} ball speed at the next touch, times his`, (Math.hypot(Z1[0] - Z0[0], Z1[1] - Z0[1]) * 16) / pace); add(`${s} ball to his right at a touch cm`, side * 100); add(`${s} ball in front at a touch cm`, front * 100);
    let most = 0; for (let p = s0; p <= s1; p++) { const [bx, by] = ballOf(p), [px, py] = man(p); most = Math.max(most, Math.hypot(bx - px, by - py)); } add(`${s} most the ball is ahead cm`, most * 100); add('all: touches', 1); add('all: seconds', T); add('all: with the same foot', Math.sign(g.frame(e)[FRAME.push]!) === Math.sign(g.frame(f)[FRAME.push]!) ? 1 : 0);
  }
}
const q = (l: number[], u: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * u))]!;
for (const k of Object.keys(lists).sort()) { const l = lists[k]!; console.log(`${k.padEnd(52)} n ${String(l.length).padStart(6)}  mean ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2).padStart(8)}  10% ${q(l, 0.1).toFixed(2).padStart(8)}  half ${q(l, 0.5).toFixed(2).padStart(8)}  90% ${q(l, 0.9).toFixed(2).padStart(8)}  worst ${q(l, 1).toFixed(2).padStart(8)}`); }
const every = (o: Record<string, number>) => { const all = Object.values(o).reduce((a, b) => a + b, 0); return `${all} in ${time.toFixed(0)} seconds with the ball, one every ${(time / Math.max(1, all)).toFixed(1)}: ${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`; };
console.log(`the ball changes its way with no foot near it: ${every(ghosts)}\na leg or his chest moves too fast: ${every(jerks)}`);
