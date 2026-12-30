/** Can you see who attacks and who defends? Follows the real 3D men through real passages of play and counts how often somebody has his back to the ball. npm run looks -- [matches] [show] */
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { ballHeight, LASTS, type PoseName, POSES, SWING } from '@bl/art';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch } from '../../server/src/live.ts';
import { FRAME } from '@bl/server/protocol';
import { MeshBasicMaterial, Vector3 } from 'three';
import { Man } from '../../client/src/match/man.ts';
import { more, unpack } from '../../client/src/match/men-files.ts';
import { Library, Mover } from '../../client/src/match/motion.ts';
import { grow, recipe } from '../../client/src/match/people.ts';

type Sums = Record<string, number>;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), BACK = 1.92;
function run(from: number, to: number): Sums {
  const at = (n: string) => new URL(`../../client/public/men/${n}`, import.meta.url), json = (n: string) => JSON.parse(readFileSync(at(n), 'utf8')), bin = (n: string) => { const b = readFileSync(at(n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
  const files = { ...more(unpack(json('men.json'), bin('men.bin')), json('moves.json'), bin('moves.bin')), pictures: {} }, lib = new Library(files), plain = new MeshBasicMaterial();
  const men = Array.from({ length: 22 }, (_, i) => { const r = recipe({ id: 40 + i, look: { skin: 1, hair: 0, eye: 1, hs: 'short', tx: 0, fh: '', fc: [], build: 0, tall: 1 }, age: 26 }, i % 11 === 0, files); return new Man({ files, lashes: plain, boots: plain }, grow(files, r, i % 11 === 0), { skin: plain, hair: plain, brows: plain, eyes: plain, twist: plain, scalp: undefined, beard: undefined, layers: { scalp: { value: 1 }, beard: { value: 1 } }, end() {} }, { shirt: plain, shorts: plain, socks: plain }); });
  const seed = 'looks', world = makeWorld(createRng(seed), seed), x = startSeason(world, 1, [10]), readies = openRound(x, new Map([[10, choiceOf(x, 10, assistantSheet(x, 10))]])) as Ready[];
  const sums: Sums = {}, add = (k: string, v = 1) => { sums[k] = (sums[k] ?? 0) + v; }, A = new Vector3(), B = new Vector3();
  for (let n = from; n < to; n++) {
    const g = new LiveMatch({ ...readies[n % readies.length]!, seed: 7919 * (n + 1) }, 0), dt = 1 / 30, movers = men.map((_, i) => new Mover(lib, i)), vel = men.map(() => ({ x: 0, z: 0 })), since = men.map(() => ({ code: 0, t: 0 })), last = men.map(() => ({ yaw: 0, away: 0 }));
    let skipped = true, owner = -1;
    // one half is enough
    while (g.phase === 'play' && g.half === 1) {
      const was = g.head; g.advance(dt); const rate = (g.head - was) / dt, k = Math.floor(g.head), u = g.head - k;
      if (g.skips || rate > 12 || rate <= 0 || k < 2 || k + 4 >= g.frames) { skipped = true; continue; }
      const [p, a, b, q, l] = [k - 1, k, k + 1, k + 2, k + 4].map((i) => g.frame(i)) as [Int16Array, Int16Array, Int16Array, Int16Array, Int16Array], T = dt, hurry = Math.max(0.4, rate / 6.8);
      if (a[FRAME.star]) { skipped = true; continue; }
      if (skipped) { for (const m of movers) m.cut(); }
      const curve = (i: number, d = 0) => { const p1 = a[i]!, p2 = b[i]!, m1 = (p2 - p[i]!) / 2, m2 = (q[i]! - p1) / 2, v = u * u, w = v * u; return (d ? (6 * v - 6 * u) * p1 + (3 * v - 4 * u + 1) * m1 + (6 * u - 6 * v) * p2 + (3 * v - 2 * u) * m2 : (2 * w - 3 * v + 1) * p1 + (w - 2 * v + u) * m1 + (3 * v - 2 * w) * p2 + (w - v) * m2) / 100; };
      const ball = new Vector3(curve(44) - 52.5, ballHeight(Math.max(0, curve(46))), curve(45) - 34), fast = Math.hypot(curve(44, 1), curve(45, 1)) * 6.8, own = a[48]!, live = own >= 0 || Math.hypot(curve(44, 1), curve(45, 1)) > 0.3; if (own >= 0) owner = own;
      const taker = own < 0 ? (b[48]! >= 0 ? b : q[48]! >= 0 ? q : undefined) : undefined, X = (i: number) => curve(i * 2) - 52.5, Z = (i: number) => curve(i * 2 + 1) - 34;
      const kicks = a[FRAME.kick] ? a : b, kicker = kicks[FRAME.kick]! - 1, swing = a[FRAME.kick] ? a[FRAME.kick + 2]! / 100 + u : -1;
      if (!skipped && own >= 0 && own % 11) {
        // whoever is nearest to the man on the ball belongs between him and the goal, and so does the one who marks
        const goal = own < 11 ? 52.5 : -52.5, x = X(own), z = Z(own), gx = goal - x, gz = -z, d = Math.hypot(gx, gz); let j = -1, best = 5, ahead = 0;
        for (let i = own < 11 ? 12 : 1, e = i + 10; i < e; i++) { const m = Math.hypot(X(i) - x, Z(i) - z), a = ((X(i) - x) * gx + (Z(i) - z) * gz) / d; if (a > 0.3) ahead++; if (m < best) { best = m; j = i; } }
        if (d < 60) { if (j >= 0) { const a = ((X(j) - x) * gx + (Z(j) - z) * gz) / d, w = d < 30 ? ' near goal' : ''; add(`pressed${w}`); if (a > 0) add(`goal side${w}`); } add('open play'); add('men behind the ball', ahead); }
      }
      for (let i = 0; i < 22; i++) {
        const code = (a[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255, v = vel[i]!, s = since[i]!, soft = skipped ? 1 : Math.min(1, dt * 9), x = X(i), z = Z(i); v.x += (curve(i * 2, 1) * 6.8 - v.x) * soft; v.z += (curve(i * 2 + 1, 1) * 6.8 - v.z) * soft;
        if (s.code !== code) { s.code = code; s.t = 0; } else s.t += T * hurry;
        const speed = Math.hypot(v.x, v.z), pose: PoseName = code ? POSES[code - 1]! : speed < 0.7 ? 'stand' : speed < 2.6 ? 'walk' : 'run', to = (f: Int16Array, h: Int16Array, n: number) => ({ vx: ((h[i * 2]! - f[i * 2]!) * 0.068) / n, vz: ((h[i * 2 + 1]! - f[i * 2 + 1]!) * 0.068) / n }), hit = [a, b, q].find((f) => f[FRAME.kick] === kicker + 1 && f[FRAME.kick + 2] === SWING.strike * 100);
        const drawn = (f: Int16Array) => new Vector3(x + (f[44]! - f[i * 2]!) / 100, ballHeight(f[46]! / 100), z + (f[45]! - f[i * 2 + 1]!) / 100), him = own >= 0 && own < 11 !== i < 11 ? Math.hypot(X(own) - x, Z(own) - z) : 99;
        let r: number | undefined, near = 30; if (own === i || pose === 'tackle') for (let j = i < 11 ? 11 : 0, e = j + 11; j < e; j++) { const d = (X(j) - x) ** 2 + (Z(j) - z) ** 2; if (d < near) { near = d; r = j; } }
        movers[i]!.step(men[i]!, { x, z, vx: v.x, vz: v.z, size: 1, dt: T * hurry, pose, since: s.t, who: i + 40, ball, ballSpeed: fast, owns: own === i, keeper: i % 11 === 0, still: false, detail: 2, next: { ...to(q, l, 2), soon: to(b, q, 1), steps: 1.4 - u }, ...(him < 9 && { press: true }), ...(owner >= 0 && owner < 11 !== i < 11 && { guards: true }), ...(own >= 0 && own !== i && own < 11 === i < 11 && { mate: true }), ...(r !== undefined && { rival: { x: X(r), z: Z(r), vx: vel[r]!.x, vz: vel[r]!.z } }), ...(taker?.[48] === i && { takes: { steps: (taker === b ? 1 : 2) - u, ball: drawn(taker) } }), ...(code && i === kicker && swing >= 0 && { strike: { swing, angle: kicks[FRAME.kick + 1]! / 100, ...(kicks[FRAME.touch] && { far: Math.abs(kicks[FRAME.touch]! / 10), high: kicks[FRAME.touch]! < 0 }), ...(hit && { ball: drawn(hit) }) } }) });
        if (skipped || i % 11 === 0 || i === own || i === kicker || taker?.[48] === i || LASTS[pose] || code || !live || owner < 0) { last[i]!.away = 0; continue; }
        const far = Math.hypot(ball.x - x, ball.z - z); if (far > 25 || far < 1) continue;
        const pos = (n: string, o: Vector3) => o.setFromMatrixPosition(men[i]!.bone(n).matrixWorld); pos('upperarm01.L', A); pos('upperarm01.R', B); const chest = Math.atan2(B.z - A.z, A.x - B.x); A.set(0, 0, 1).transformDirection(men[i]!.bone('head').matrixWorld); const head = Math.atan2(A.x, A.z), look = Math.atan2(ball.x - x, ball.z - z), off = Math.abs(wrap(chest - look)), eyes = Math.abs(wrap(head - look)), pace = speed / 1.7, side = owner < 11 === i < 11 ? 'attack' : 'defend', band = pace < 1 ? 'stands' : pace < 2.2 ? 'walks' : pace < 4 ? 'jogs' : pace < 5.5 ? 'runs' : 'sprints';
        for (const key of [side, `${side} ${band}`, ...(far < 9 ? [`${side} near`] : [])]) { add(`n ${key}`); if (off > BACK) add(`back ${key}`); if (eyes > 1.4) add(`blind ${key}`); }
        // turning about from one picture to the next
        const o = last[i]!, d = Math.abs(wrap(movers[i]!.yaw - o.yaw)); o.yaw = movers[i]!.yaw; add(`turn ${side}`, Math.min(d, 1)); add('seconds', dt * hurry);
        if (off > BACK) { o.away += dt; if (o.away >= 0.7 && o.away - dt < 0.7) add(`long ${side}`); } else o.away = 0;
      }
      skipped = false;
    }
    add('halves');
  }
  return sums;
}
if (!isMainThread) parentPort!.on('message', ({ from, to }: { from: number; to: number }) => parentPort!.postMessage(run(from, to)));
else {
  const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 6), sums: Sums = {}, k = Math.min(n, 6, availableParallelism() - 1);
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise<void>((done, fail) => { const w = new Worker(new URL(import.meta.url)); w.on('error', fail); w.on('message', (r: Sums) => { for (const [a, v] of Object.entries(r)) sums[a] = (sums[a] ?? 0) + v; void w.terminate(); done(); }); w.postMessage({ from: Math.floor((i * n) / k), to: Math.floor(((i + 1) * n) / k) }); })));
  const s = (a: string) => sums[a] ?? 0;
  console.log('within 25 m of the ball           share   back to it   not looking');
  for (const side of ['defend', 'attack']) for (const w of ['', ' near', ' stands', ' walks', ' jogs', ' runs', ' sprints']) { const key = side + w, all = s(`n ${key}`); console.log(`${key.padEnd(32)}${((100 * all) / s(`n ${side}`)).toFixed(0).padStart(5)}%${((100 * s(`back ${key}`)) / all).toFixed(1).padStart(10)}%${((100 * s(`blind ${key}`)) / all).toFixed(1).padStart(12)}%`); }
  for (const side of ['defend', 'attack']) console.log(`${side}: his back to the ball for 0.7 s or more, times a half: ${(s(`long ${side}`) / s('halves')).toFixed(0)}; turns ${((57.3 * s(`turn ${side}`)) / s('seconds')).toFixed(0)}° a second`);
  for (const w of ['', ' near goal']) console.log(`the nearest opponent stands between him and the goal${w}: ${((100 * s(`goal side${w}`)) / s(`pressed${w}`)).toFixed(0)}%`);
  console.log(`men behind the ball: ${(s('men behind the ball') / s('open play')).toFixed(1)}`);
}
