/** The second collection of movements: every recording in it meets the ball, not only the ones that are taken most, and nobody goes into the grass or jumps from one movement to the next. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ballHeight, type PoseName, touchAt } from '@bl/art';
import { MeshBasicMaterial, Vector3 } from 'three';
import { Man } from '../src/match/man.ts';
import { more, unpack } from '../src/match/men-files.ts';
import { Library, Mover, type Say, TEMPO } from '../src/match/motion.ts';
import { grow, recipe } from '../src/match/people.ts';
import { official, Referee } from '../src/match/referee.ts';

const at = (n: string) => new URL(`../public/men/${n}`, import.meta.url), json = (n: string) => JSON.parse(readFileSync(at(n), 'utf8')), bin = (n: string) => { const b = readFileSync(at(n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const few = unpack(json('men.json'), bin('men.bin')), files = { ...more(few, json('moves.json'), bin('moves.bin')), pictures: {} }, sets = files.sets!, plain = new MeshBasicMaterial(), dt = 1 / 60;
const men = [0, 0.7].map((build, i) => (keeper: boolean) => { const r = recipe({ id: 40 + i, look: { skin: 1, hair: 0, eye: 1, hs: 'short', tx: 0, fh: '', fc: [], build, tall: 1 + build * 0.1 }, age: 26 }, keeper, files); return new Man({ files, lashes: plain, boots: plain }, grow(files, r, keeper), { skin: plain, hair: plain, brows: plain, eyes: plain, twist: plain, scalp: undefined, beard: undefined, layers: { scalp: { value: 1 }, beard: { value: 1 } }, end() {} }, { shirt: plain, shorts: plain, socks: plain }); });
const place = (m: Man, n: string) => new Vector3().setFromMatrixPosition(m.bone(n).matrixWorld), JOINTS = ['head', 'root', 'wrist.L', 'wrist.R', 'ball.L', 'ball.R'];
const say = (o: Partial<Say>): Say => ({ x: 0, z: 0, vx: 0, vz: 0, size: 1, dt, pose: 'stand', since: 0, ball: new Vector3(9, 0.15, 0), ballSpeed: 0, owns: false, keeper: false, still: false, detail: 0, ...o });
/** a library in which there is only this recording of a movement */
const only = (name: string, play: string) => new Library({ ...files, clips: { ...files.clips, [name]: files.clips[play]! }, sets: {} });
/** follows a man: how far a joint gets in one picture, and how low he comes */
const watch = (man: Man) => { let was: Vector3[] | undefined, fast = 0, low = 9, what = '', under = '', n = 0; return { see() { const now = JOINTS.map((n) => place(man, n)); if (was) for (const [i, p] of now.entries()) if (p.distanceTo(was[i]!) > fast) { fast = p.distanceTo(was[i]!); if (REPORT) what = `${JOINTS[i]}@${n}`; } was = now; n++; for (const [i, p] of now.entries()) if (p.y < low) { low = p.y; if (REPORT) under = `${JOINTS[i]}@${n}`; } }, get what() { return `${what} ${under}`; }, get fast() { return fast; }, get low() { return low; } }; };
const REPORT = process.env.BL_MOVES, check = (ok: boolean, text: string) => { if (REPORT) { if (!ok) console.log('BAD', text); } else assert.ok(ok, text); };

test('every recording of a kick, a shot, a header or a throw meets the ball, and he runs on without a jump', () => {
  const how = { nod: ['header', 'head', 1.6], header: ['header', 'head', 1.95], leap: ['header', 'head', 2.2], crowded: ['header', 'head', 2.2], backhead: ['header', 'head', 2.1], fling: ['header', 'head', 1.2], volley: ['shoot', 'foot', 0.7], punt: ['kick', 'foot', 0.7], hurl: ['throw', 'hand', 1.7], goalkick: ['kick', 'foot', 0], short: ['kick', 'foot', 0], pass: ['kick', 'foot', 0], long: ['kick', 'foot', 0], cross: ['kick', 'foot', 0], place: ['shoot', 'foot', 0], shoot: ['shoot', 'foot', 0], drive: ['shoot', 'foot', 0], curl: ['shoot', 'foot', 0] } as const, goes = { short: { far: 9 }, pass: { far: 22 }, long: { far: 40, high: true }, goalkick: { far: 40, high: true }, cross: { far: 30, high: true }, place: { far: 9 }, shoot: { far: 16 }, drive: { far: 25 }, curl: { far: 19, curl: true } } as Record<string, object>;
  for (const [set, [pose, part, high]] of Object.entries(how)) for (const [n, play] of sets[set]!.entries()) {
    const keeper = part === 'hand' || set === 'goalkick' || set === 'punt', family = set === 'goalkick' ? 'long' : set === 'punt' ? 'volley' : set === 'curl' ? 'shoot' : set === 'crowded' || set === 'backhead' ? 'leap' : set, lib = set === 'curl' ? new Library({ ...files, sets: { curl: [play] } }) : only(family, play), dir = files.clips[play]!.touch!.dir;
    for (const pace of [0, 4]) {
      // the ball goes about where the recorded man sent it, seen from the way he runs
      const man = men[n % 2]!(keeper), mover = new Mover(lib, 3), v = pace * TEMPO, angle = -dir + ((n % 5) - 2) * 0.2, c = Math.cos(angle), s = Math.sin(angle), [a, b] = part === 'hand' ? [c * 0.42, s * 0.42] : touchAt(part, angle), x0 = family === 'cross' ? 40 : 0, z = family === 'cross' ? 25 : 0, w = watch(man); let x = x0;
      const ball = () => new Vector3(x + a!, ballHeight(high), z + b!), one = (o: Partial<Say>) => { mover.step(man, say({ x, z, vx: v, keeper, ...o })); w.see(); }; let gap = 0;
      for (let i = 0; i < 40; i++) { mover.step(man, say({ x, z, vx: v, keeper, owns: keeper, ball: new Vector3(x + 0.3, part === 'hand' ? 1.1 : 0.15, z), pose: pace ? 'run' : 'stand', since: i * dt })); x += v * dt; }
      for (let i = 0; i <= 45; i++) { one({ ball: i <= 18 ? ball() : new Vector3(x + c * i * 0.3, 0.5, z + s * i * 0.3), pose: pose as PoseName, strike: { swing: i / 9, angle, ...goes[set], ball: ball() }, since: i * dt }); if (i === 18) { const B = ball(); gap = part === 'head' ? Math.abs(place(man, 'head').distanceTo(B) - 0.25) : part === 'foot' ? Math.min(...['ball.L', 'ball.R'].map((q) => Math.abs(place(man, q).distanceTo(B) - 0.2))) : Math.abs(Math.min(...['L', 'R'].map((q) => place(man, `wrist.${q}`).distanceTo(B))) - 0.2); assert.equal(mover.act?.clip, family); } x += v * dt; }
      for (let i = 0; i < 150; i++) { one({ ball: new Vector3(x + 9, 0.15, z), pose: pace ? 'run' : 'stand', since: i * dt }); x += v * dt; }
      check(gap < 0.07, `${play}, ${pace} m/s: ${(gap * 100).toFixed(1)} cm`); check(w.fast < (set === 'fling' ? 0.9 : 0.8), `${play}, ${pace} m/s: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${play}: ${(w.low * 100).toFixed(1)} cm ${w.what}`); check(mover.act === undefined, `${play}: he runs on`);
    }
  }
});
test('every catch, punch, tip and dive has the ball at his hands', () => {
  for (const [set, least, most] of [['pickup', 0.15, 0.5], ['catch', 0.6, 1.6], ['claim', 1.8, 2.3], ['punch', 1.35, 1.9], ['tip', 2, 2.3]] as const) for (const [n, play] of sets[set]!.entries()) {
    const high = Math.min(most, Math.max(least, files.clips[play]!.touch!.at[1])), holds = set !== 'punch' && set !== 'tip', lib = only(set, play), man = men[n % 2]!(true), mover = new Mover(lib, 0), base = { x: -50, keeper: true, save: { high, holds } }, w = watch(man); let near = 9;
    for (let i = 0; i < 60; i++) mover.step(man, say({ ...base, ball: new Vector3(-30, high, 0), since: i * dt }));
    for (let i = 0; i <= 18; i++) { const B = new Vector3(-49.7 + (18 - i) * dt * 22, high, 0); mover.step(man, say({ ...base, ball: B, ballSpeed: 22, pose: 'catch', since: i * dt })); w.see(); near = Math.min(near, ...['L', 'R'].map((q) => place(man, `wrist.${q}`).distanceTo(B))); }
    assert.equal(mover.act?.clip, set);
    for (let i = 0; i < 20; i++) { mover.step(man, say({ ...base, ball: new Vector3(holds ? -49.75 : -49 + i * 0.2, 1.1, 0), owns: holds, pose: 'catch', since: 0.3 + i * dt })); w.see(); }
    check(near < 0.3, `${play}: ${(near * 100).toFixed(1)} cm`); check(w.fast < 0.45, `${play}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${play}: ${(w.low * 100).toFixed(1)} cm ${w.what}`); check(mover.held.w > 0.9 === holds, `${play}: held ${mover.held.w}`);
  }
  for (const [n, play] of sets.dive!.entries()) for (const side of [1, -1]) {
    const lib = new Library({ ...files, clips: { ...files.clips, diveLowL: { ...files.clips.diveLowL!, touch: { ...files.clips.diveLowL!.touch!, at: [0, 9, 0] } } }, sets: { dive: [play] } }), man = men[n % 2]!(true), mover = new Mover(lib, 0), high = Math.max(0.27, files.clips[play]!.touch!.at[1]), w = watch(man); let z = 0, near = 9;
    for (let i = 0; i < 40; i++) mover.step(man, say({ x: -50, keeper: true, ball: new Vector3(-30, 0.5, 0), since: i * dt }));
    for (let i = 0; i <= 150; i++) { const q = Math.min(3, i / 21), go = Math.min(1, q); z = side * 1.6 * go; const B = q <= 1 ? new Vector3(-49.7 + (1 - q) * 8, high, side * 2.4) : new Vector3(-49.7 + (i - 21) * 0.2, Math.max(0.15, high - (i - 21) * 0.05), side * (2.4 + (i - 21) * 0.15)); mover.step(man, say({ x: -50, z, vz: q < 1 ? side * 4.5 : 0, keeper: true, ball: B, ballSpeed: 22, pose: q < 3 ? 'dive' : 'stand', ...(q < 3 && { dive: { q, aim: side * high } }), since: i * dt })); w.see(); if (q <= 1) near = Math.min(near, ...['L', 'R'].map((k) => place(man, `wrist.${k}`).distanceTo(B))); if (i === 21) assert.equal(mover.plays, play); }
    check(near < 0.4, `${play}, ${side}: ${(near * 100).toFixed(1)} cm`); check(w.fast < 0.55, `${play}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${play}: ${(w.low * 100).toFixed(1)} cm ${w.what}`);
  }
});
test('tackles, falls and gestures end on his feet', () => {
  for (const set of ['tackle', 'block', 'slide', 'popup', 'trip', 'injured', 'argue', 'despair', 'fist', 'knees', 'belly'] as const) for (const [n, play] of sets[set]!.entries()) {
    const pose = set === 'block' ? 'tackle' : set === 'popup' ? 'slide' : set, lib = only(set === 'popup' || set === 'slide' ? 'slide' : set, play), long = pose === 'tackle' ? 0.4 : pose === 'slide' ? 0.35 : 2.4, man = men[n % 2]!(false), mover = new Mover(lib, 0), w = watch(man);
    if (set === 'popup') continue;
    for (let i = 0; i < 30; i++) mover.step(man, say({ since: i * dt }));
    for (let i = 0; i < long * 60; i++) { mover.step(man, say({ pose: pose as PoseName, since: i * dt, ball: new Vector3(0.9, 0.15, 0), ...(set === 'block' && { rival: { x: 1.5, z: 0, vx: -3, vz: 0 } }) })); w.see(); if (i === 5) assert.equal(mover.act?.clip, set); }
    for (let i = 0; i < 260; i++) { mover.step(man, say({ since: i * dt })); w.see(); }
    check(w.fast < 0.5, `${play}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${play}: ${(w.low * 100).toFixed(1)} cm ${w.what}`); check(mover.act === undefined && place(man, 'root').y > 0.85, `${play}: ${place(man, 'root').y}`);
  }
  for (const [n, play] of sets.control!.entries()) {
    const lib = only('control', play), man = men[n % 2]!(false), mover = new Mover(lib, 0), to = new Vector3(0.36, 0.15, 0.05); let ball = to, near = 9;
    for (let i = 0; i < 60; i++) mover.step(man, say({ since: i * dt })); for (let i = 0; i <= 18; i++) { ball = to.clone().setX(0.36 + (18 - i) * 0.2); mover.step(man, say({ ball, takes: { steps: (18 - i) / 9, ball: to }, since: 1 + i * dt })); }
    near = Math.min(...['ball.L', 'ball.R'].map((q) => place(man, q).distanceTo(ball))); assert.equal(mover.act?.clip, 'control'); check(near < 0.27 && near > 0.1, `${play}: ${(near * 100).toFixed(1)} cm`);
  }
});
test('a man who takes on an opponent touches the ball where the recorded one did, and is past him when the match says so', () => {
  for (const set of ['feint', 'push', 'cut', 'show', 'still', 'turnback'] as const) for (const [n, play] of sets[set]!.entries()) for (const pace of /* those from standing are never done at full speed */ set === 'still' || set === 'turnback' ? [1, 2, 3] : [2.5, 4, 5.5]) for (const side of [1, -1]) {
    const c = files.clips[play]!, lib = new Library({ ...files, sets: { ...files.sets, [set]: [play] } }), man = men[n % 2]!(false), mover = new Mover(lib, 0), v = pace * TEMPO, turn = c.turn! * side, w = watch(man), hits = new Set<number>(); let x = 0, z = 0, gap = 9, off = 0, step = 0, was: Vector3 | undefined, past = 0;
    for (let i = 0; i < 230; i++) {
      // the way the match has him go: straight on, then in half a second to the side
      const t = (i - 90) * dt * 6.8, yaw = Math.PI / 2 + turn * Math.max(0, Math.min(1, (t + 0.4) / 2)), vx = Math.sin(yaw) * v, vz = Math.cos(yaw) * v; x += vx * dt; z += vz * dt;
      const ball = new Vector3(x + Math.sin(yaw) * 0.5, 0.15, z + Math.cos(yaw) * 0.5); mover.step(man, say({ x, z, vx, vz, pose: 'run', ball, owns: true, ...(t > -4 && t < 5 && { trick: { kind: set, turn, t } }), since: i * dt })); if (i > 40) w.see();
      ball.lerp(mover.held.at, mover.held.w); if (was && i > 40) step = Math.max(step, was.distanceTo(ball)); was = ball.clone();
      if (i > 40) gap = Math.min(gap, ...['ball.L', 'ball.R'].map((q) => place(man, q).distanceTo(ball)));
      const a = mover.act; if (a?.clip === set) { assert.equal(mover.plays, play); if (Math.abs(t) < 0.06) past = a.t; for (const [k, b] of c.ball!.entries()) if (!hits.has(k) && a.t >= b[0] && a.t < b[0] + 0.05) { hits.add(k); off = Math.max(off, Math.min(...['ball.L', 'ball.R', 'foot.L', 'foot.R'].map((q) => place(man, q).distanceTo(ball)))); } }
    }
    const name = `${play} at ${pace}${side < 0 ? ', mirrored' : ''}`;
    check(hits.size > 0, `${name}: he does it`); check(gap > 0.08, `${name}: a foot is ${(gap * 100).toFixed(1)} cm from the middle of the ball`); check(off < 0.42, `${name}: ${(off * 100).toFixed(0)} cm at a touch`);
    /* his feet are quicker with the ball than without it */ check(w.fast < 0.53, `${name}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${name}: ${(w.low * 100).toFixed(1)} cm ${w.what}`); check(step < v * dt + 0.2, `${name}: the ball jumps ${(step * 100).toFixed(0)} cm`); check(Math.abs(past - (c.key! - 0.15)) < 0.03, `${name}: past at ${past.toFixed(2)} for ${c.key}`); check(mover.act === undefined, `${name}: and then he runs on`);
  }
});
test('a ball he runs with rolls by itself, he gets a foot to it at every touch, and no foot goes through it', () => {
  for (const who of [0, 1, 2, 3]) for (const [pace, steps] of [[1.8, 2], [3.2, 3], [4.6, 3], [6.5, 4]] as const) {
    const man = men[who % 2]!(false), mover = new Mover(new Library(files), 0), v = pace * TEMPO, w = watch(man), long = (steps * 0.25) / TEMPO; let x = 0, gap = 9, worst = 0, n = 0, before = 9;
    for (let i = 0; i < 420; i++) {
      // from touch to touch in a straight line, slower and slower, and never where his foot would like it
      const t = i * dt, u = (t / long) % 1, far = pace * steps * 0.25, k = Math.min(0.6, (3 * (steps * 0.25) ** 2) / (2 * far)); x = v * t;
      const ball = new Vector3(Math.floor(t / long) * v * long + v * long * (u * (1 + k) - k * u * u) + 0.45, 0.11, 0.05), was = ball.clone(), left = (1 - u) * steps, taps = left < 2 ? left : u * steps < 0.5 ? -u * steps : undefined;
      mover.step(man, say({ x, vx: v, who, pose: 'run', ball, owns: true, ...(taps !== undefined && { taps }), since: t }));
      assert.equal(mover.held.w, 0, 'nothing holds the ball'); assert.ok(ball.equals(was));
      if (i < 90) continue; w.see(); const d = Math.min(...['ball.L', 'ball.R'].map((q) => place(man, q).distanceTo(ball))); gap = Math.min(gap, d); before = Math.min(before, Math.abs(taps ?? 9) < 0.3 ? d : 9);
      if ((taps === undefined || taps > 0.5) && before < 9) { worst = Math.max(worst, before); n++; before = 9; }
    }
    const name = `man ${who}, ${pace} m/s`; check(n > 4, `${name}: ${n} touches`); check(gap > 0.08, `${name}: a foot is ${(gap * 100).toFixed(1)} cm from the middle of the ball`); check(worst < 0.27, `${name}: at a touch his foot is ${(worst * 100).toFixed(0)} cm away`); check(w.fast < 0.5, `${name}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${name}: ${(w.low * 100).toFixed(1)} cm ${w.what}`);
  }
});
test('he touches it with the foot the match says, a step at a time, and runs evenly on both legs', () => {
  for (const who of [0, 1, 2, 3]) for (const pace of [2, 3.2, 4.6, 6.5]) for (const every of [1, 2, 3]) {
    const man = men[who % 2]!(false), mover = new Mover(new Library(files), 0), v = pace * TEMPO, w = watch(man), rate = Math.min(3.4, 1.4 + pace), step = 1 / (rate * TEMPO), lead = { L: 0, R: 0 }; if (pace > 5 && every === 1) continue; let x = 0, front: 'L' | 'R' = 'L', steps = 0, right = 0, n = 0, off = 0;
    for (let i = 0; i < 420; i++) {
      // a touch every so many steps: left, right, left when it is an odd number of them
      const t = i * dt, k = Math.floor(t / (every * step)), left = ((k + 1) * every * step - t) * TEMPO * 4, past = (t - k * every * step) * TEMPO * 4, next = left < 2 || past >= 0.5, foot = ((next ? k + 1 : k) * every) % 2 ? 'L' : 'R', taps = next ? (left < 6 ? left : undefined) : -past; x = v * t;
      mover.step(man, say({ x, vx: v, who, pose: 'run', ball: new Vector3(x + 0.45 + Math.sin(Math.PI * Math.min(1, t / (every * step) - k)) * 0.15 * every, 0.11, foot === 'R' ? 0.08 : -0.08), owns: true, ...(taps !== undefined && { taps, tapFoot: foot }), since: t }));
      if (i < 120) continue; w.see(); const at = { L: place(man, 'ball.L'), R: place(man, 'ball.R') };
      if (left < TEMPO * 4 * dt) { n++; const B = new Vector3(x + 0.45, 0.11, foot === 'R' ? 0.08 : -0.08); if (at[foot].x > at[foot === 'L' ? 'R' : 'L'].x) right++; off = Math.max(off, at[foot].distanceTo(B)); }
      const gap = at.L.x - at.R.x, now: 'L' | 'R' = gap > 0.1 ? 'L' : gap < -0.1 ? 'R' : front; if (now !== front) steps++; front = now; lead[front]++;
    }
    const name = `man ${who}, ${pace} m/s, every ${every}`; check(right / n > 0.9, `${name}: the right foot ${right} of ${n} times`); check(off < 0.35, `${name}: ${(off * 100).toFixed(0)} cm from it`); check(w.fast < 0.5, `${name}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`);
    const long = 300 * dt * TEMPO * rate, even = lead.L / (lead.L + lead.R); check(Math.abs(steps - long) < 3, `${name}: ${steps} steps, not ${long.toFixed(0)}`); check(even > 0.33 && even < 0.67, `${name}: he limps, his left foot is in front ${(even * 100).toFixed(0)}% of the time`);
  }
});
test('after the last touch of a trick the ball rolls by itself, straight to where he touches it next', () => {
  for (const [n, play] of sets.push!.entries()) {
    const lib = new Library({ ...files, sets: { ...sets, push: [play] } }), man = men[n % 2]!(false), mover = new Mover(lib, 0), v = 4 * TEMPO, c = files.clips[play]!, last = c.ball!.at(-1)![0], way: Vector3[] = []; let x = 0, jump = 0, was: Vector3 | undefined;
    // he touches it by himself every four steps of the match, and at step 0 he is past his man
    for (let i = 0; i < 230; i++) {
      const t = (i - 90) * dt * 6.8; x += v * dt; const at = (k: number) => x + ((k - t) / 6.8) * v + 0.5, touches = [0, 1, 2].map((k) => (Math.floor(t / 4) + 1 + k) * 4).map((k) => ({ steps: k - t, foot: 'R' as const, x: at(k), z: 0.1 })).filter((o) => o.steps < 9), ball = new Vector3(x + 0.5, 0.11, 0.1);
      mover.step(man, say({ x, vx: v, pose: 'run', ball, owns: true, touches, ...(t > -4 && t < 5 && { trick: { kind: 'push' as const, turn: 0, t } }), since: i * dt })); const seen = ball.clone().lerp(mover.held.at, mover.held.w), a = mover.act;
      if (was && i > 40) jump = Math.max(jump, was.distanceTo(seen)); was = seen; if (a?.clip === 'push' && a.t > last + 0.05) way.push(seen);
    }
    assert.ok(way.length > 8, `${play}: ${way.length}`); const [A, Z] = [way[0]!, way.at(-1)!], far = A.distanceTo(Z), off = Math.max(...way.map((q) => Math.abs((q.x - A.x) * (Z.z - A.z) - (q.z - A.z) * (Z.x - A.x)) / far)); check(off < 0.03, `${play}: ${(off * 100).toFixed(0)} cm off a straight line`);
    const steps = way.slice(1).map((q, k) => q.distanceTo(way[k]!)); check(steps.every((d, k) => !k || d < steps[k - 1]! + 0.012), `${play}: it gets faster by itself`); check(jump < 0.4, `${play}: it jumps ${(jump * 100).toFixed(0)} cm`);
  }
});
test('a man who comes into the picture is on the grass at once, whatever he does just then', () => {
  for (const pace of [0, 1.5, 3, 5]) for (const more of [{}, { owns: true }, { pose: 'kick', strike: { swing: 0.5, angle: 0, far: 12, ball: new Vector3(0.36, 0.11, 0) } }, { pose: 'shoulder' in sets ? 'tackle' : 'stand' }, { next: { vx: 0, vz: pace * TEMPO, soon: { vx: 0, vz: pace * TEMPO }, steps: 0.4 } }, { next: { vx: 0, vz: 0, soon: { vx: 0, vz: 0 }, steps: 0.4 } }, { takes: { steps: 1, ball: new Vector3(0.36, 0.11, 0) } }] as Partial<Say>[]) for (const again of [false, true]) {
    const man = men[0]!(false), mover = new Mover(new Library(files), 0), v = pace * TEMPO; let x = 0, hips = 9;
    if (again) { for (let i = 0; i < 20; i++) mover.step(man, say({ since: i * dt })); mover.cut(); }
    for (let i = 0; i < 20; i++) { x += v * dt; mover.step(man, say({ x, vx: v, pose: pace ? 'run' : 'stand', ball: new Vector3(x + 0.5, 0.11, 0), since: i * dt, ...more })); hips = Math.min(hips, place(man, 'root').y); }
    check(hips > 0.5, `${pace} m/s, ${Object.keys(more)}: his hips are at ${hips.toFixed(2)} m`);
  }
});
test('a man who gets the ball or loses it goes on running, and does not sink into the grass', () => {
  for (const pace of [1.2, 2, 3, 4.6, 6.5]) for (const who of [0, 1]) for (const detail of [0, 2] as const) {
    const man = men[who]!(false), mover = new Mover(new Library(files), 0), v = pace * TEMPO, w = watch(man); let x = 0, hips = 9;
    for (let i = 0; i < 400; i++) { x += v * dt; mover.step(man, say({ x, vx: v, who, pose: 'run', ball: new Vector3(x + 0.6, 0.11, 0.05), owns: i % 80 > 40, detail, since: i * dt })); if (i < 30) continue; w.see(); hips = Math.min(hips, place(man, 'root').y); }
    check(hips > 0.7, `${pace} m/s: his hips come down to ${hips.toFixed(2)} m`); check(w.low > -0.02, `${pace} m/s: ${(w.low * 100).toFixed(1)} cm ${w.what}`); check(w.fast < 0.55, `${pace} m/s: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`);
  }
});
test('a goal kick has a run-up: he follows the recorded one from metres behind the ball, and his foot meets it', () => {
  for (const [n, play] of sets.goalkick!.entries()) for (const angle of [0, 0.6, -0.6]) for (const rate of [6.8, 12]) {
    const lib = new Library({ ...files, sets: { ...sets, goalkick: [play] } }), man = men[n % 2]!(true), mover = new Mover(lib, 0), ball = new Vector3(-47, 0.11, 6), c = Math.cos(angle), s = Math.sin(angle), from = [ball.x + s * 2.2 - c * 3.6, ball.z - c * 2.2 - s * 3.6], to = [ball.x - c * 0.36, ball.z - s * 0.36], hurry = Math.max(1, rate / 6.8), w = watch(man);
    const at = (u: number) => ({ x: from[0]! + (to[0]! - from[0]!) * u, z: from[1]! + (to[1]! - from[1]!) * u }); let gap = 9, start = 0, was = at(0);
    for (let i = 0; i < 40; i++) mover.step(man, say({ ...at(0), keeper: true, ball, since: i * dt }));
    for (let i = 0, k = -5; k < 5; i++, k = -5 + (i * dt * rate)) { const p = at(Math.min(1, (k + 5) / 7)), out = Math.max(0, k - 2), B = new Vector3(ball.x + c * out * 4, 0.11 + out, ball.z + s * out * 4); mover.step(man, say({ ...p, vx: (p.x - was.x) / dt / hurry, vz: (p.z - was.z) / dt / hurry, dt: dt * hurry ** 0.7, keeper: true, ball: B, pose: k < 0 ? 'run' : 'kick', strike: { swing: k, angle, far: 45, high: true, ...(k >= 0 && k <= 2 && { ball }) }, since: Math.max(0, k) / rate })); w.see(); was = p; if (!i) start = place(man, 'root').setY(0).distanceTo(ball); assert.equal(mover.plays, play); if (k <= 2) gap = Math.abs(place(man, 'ball.R').distanceTo(ball) - 0.2); }
    check(start > 3, `${play}: starts ${start.toFixed(1)} m behind it`); check(gap < 0.12, `${play} at ${angle}, ${rate} steps a second: ${(gap * 100).toFixed(1)} cm`); check(w.fast < 0.8 * hurry, `${play}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`);
  }
});
test('a keeper who has saved it comes to rest, gets up with the ball and plays it on his feet, and does not dive again', () => {
  for (const [n, play] of sets.dive!.entries()) {
    const lib = new Library({ ...files, clips: { ...files.clips, diveLowL: { ...files.clips.diveLowL!, touch: { ...files.clips.diveLowL!.touch!, at: [0, 9, 0] } } }, sets: { ...sets, dive: [play] } }), man = men[n % 2]!(true), mover = new Mover(lib, 0), rate = 6.8 / 60, meet = 2.4, z = 1.6; let lay = 9, up = 0, again = false, feet = 0;
    for (let i = 0; i < 40; i++) mover.step(man, say({ x: -50, keeper: true, ball: new Vector3(-30, 0.5, 0), since: i * dt }));
    for (let i = 0; i < 180; i++) {
      const k = i * rate, q = k < meet ? k / meet : k < meet + 4.5 ? 1 + Math.min(1, (k - meet) / 2.2) : Math.min(3, 2 + (k - meet - 4.5) / 2.5), kick = k > 10, busy = k < meet + 7, held = k > meet && k < 12;
      mover.step(man, say({ x: -50, z: z * Math.min(1, q), vz: q < 1 ? 4.5 : 0, keeper: true, ball: q <= 1 ? new Vector3(-49.7 + (1 - q) * 8, 0.8, 2.4) : held ? new Vector3(-49.7, busy ? 0.6 : 1.1, z) : new Vector3(-30, 3, 0), ballSpeed: q < 1 ? 22 : 0, owns: held, pose: kick && k < 15 ? 'throw' : busy || k > 15 ? 'dive' : 'stand', dive: { q, aim: 0.8 }, ...(kick && k < 15 && { strike: { swing: k - 10, angle: 0, far: 20, ball: new Vector3(-49.6, 1.7, z) } }), since: i * dt }));
      const y = place(man, 'root').y; if (q > 1.9 && q < 2.1) { lay = Math.min(lay, y); feet = Math.max(feet, Math.min(place(man, 'ball.L').y, place(man, 'ball.R').y)); } if (k > 9.4 && k < 10) up = y; if (k > 10.5 && mover.act?.clip === 'diveLowL') again = true; if (q > 1.2 && busy) check(mover.plays?.includes('gkdeflect') !== true, `${play}: he holds it, so he does not parry it`);
    }
    check(lay < 0.5, `${play}: he lies at ${lay.toFixed(2)} m`); check(feet < 0.55, `${play}: legs in the air, ${feet.toFixed(2)} m`); check(up > 0.75, `${play}: he is up at ${up.toFixed(2)} m`); check(!again, `${play}: dives again`);
  }
});
test('the match takes the recording that fits, and many different ones', () => {
  const lib = new Library(files), seen = new Set<string>(); let turned = 0, first = 0;
  for (let turn = 0; turn < 97; turn++) for (const go of [0, 0.8, -0.8, 1.6, -1.6, 3]) { const a = lib.pick('short', { yaw: 0, turn, go, pace: turn % 5 }), dir = files.clips[a.play]!.touch!.dir; seen.add(a.play); turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(go - (a.mirror ? -dir : dir)), Math.cos(go - (a.mirror ? -dir : dir))))); if (a.play === 'short') first++; }
  assert.ok(seen.size > 25, `${seen.size}`); assert.ok(turned < 1, `he never has to turn far first: ${turned}`); assert.ok(first < 300);
  assert.equal(more(few, { ...json('moves.json'), driven: ['another'] }, bin('moves.bin')).sets, undefined, 'recordings for other bones are left alone');
});

/** a run that changes: speed and way before and after, in metres a second and radians. `steps` counts down to the change. */
const course = (mover: Mover, man: Man, [v0, d0, v1, d1]: [number, number, number, number], each: (i: number, x: number, z: number) => Partial<Say>, see: () => void, n = 200) => {
  let x = 0, z = 0; for (let i = 0; i < n; i++) { const j = i - 60, u = Math.max(0, Math.min(1, j / 9)), vx = (v0 * Math.sin(d0) * (1 - u) + v1 * Math.sin(d1) * u) * TEMPO, vz = (v0 * Math.cos(d0) * (1 - u) + v1 * Math.cos(d1) * u) * TEMPO, steps = (4 - j) / 9; x += vx * dt; z += vz * dt; mover.step(man, say({ x, z, vx, vz, pose: Math.hypot(vx, vz) > 1 ? 'run' : 'stand', since: i * dt, ball: new Vector3(x, 0.15, z + 14), ...(steps > -1 && steps < 1.4 && { next: { vx: v1 * Math.sin(d1) * TEMPO, vz: v1 * Math.cos(d1) * TEMPO, steps } }), ...each(i, x, z) })); if (i > 30) see(); }
};
const facing = (man: Man) => { const e = man.bone('spine03').matrixWorld.elements; return Math.atan2(e[8]!, e[10]!); }, apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
test('every recorded turn, start and stop ends the way he goes on, without a jump', () => {
  for (const set of ['turn', 'start', 'stop', 'spin'] as const) for (const [n, play] of sets[set]!.entries()) for (const side of [1, -1]) {
    const c = files.clips[play]!, lib = new Library({ ...files, sets: { ...files.sets, [set]: [play] } }), man = men[n % 2]!(false), mover = new Mover(lib, 1), w = watch(man), by = c.turn! * side; let did = false;
    const fast = Math.max(2.4, Math.min(5, c.pace ?? 3)), run: [number, number, number, number] = set === 'turn' ? [fast, 0, Math.max(2, Math.min(5, c.goes!)), by] : set === 'start' ? [0, 0, 4, by] : set === 'stop' ? [fast, -by, 0, 0] : [0, 0, 0, 0];
    /* with the ball near he would keep his chest to it and shuffle in place of turning */ course(mover, man, run, (i, x, z) => (set !== 'spin' ? { ball: new Vector3(x, 0.15, z + 40) } : i > 60 ? { ball: new Vector3(x + Math.sin(by) * 14, 0.15, z + Math.cos(by) * 14) } : {}), () => { w.see(); did ||= mover.plays === play; }, 260);
    check(did, `${play}: he does it`); check(w.fast < 0.55, `${play}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${play}: ${(w.low * 100).toFixed(1)} cm ${w.what}`);
    check(mover.act === undefined, `${play}: and then he goes on`); const to = set === 'stop' ? 0 : by; check(apart(facing(man), to) < 0.9, `${play}: he looks ${apart(facing(man), to).toFixed(2)} away from it`);
  }
});
test('a ball that comes to a running man, or through the air, is taken with a movement for that', () => {
  // a ball from behind him, one that has just come down and a touch that gets away have their own: each set is tried by itself
  const plain = Object.fromEntries(Object.entries(files.sets!).filter(([k]) => !['controlback', 'controlbounce', 'heavy', 'atback', 'backturn', 'through'].includes(k)));
  for (const set of ['controlrun', 'controlhigh', 'controlback', 'controlbounce', 'heavy', 'atback', 'backturn', 'through'] as const) for (const [n, play] of sets[set]!.entries()) {
    const c = files.clips[play]!, t = c.touch!, lib = new Library({ ...files, sets: { ...plain, [set]: [play] } }), poor = set === 'heavy' ? { clean: -1 as const } : set === 'atback' || set === 'backturn' || set === 'through' ? { back: set } : {}, man = men[n % 2]!(false), mover = new Mover(lib, 1), w = watch(man), high = set === 'controlhigh' ? Math.max(0.5, Math.min(2.1, t.at[1])) : set === 'controlbounce' ? Math.max(0.5, Math.min(1.25, t.at[1])) : 0.15, up = set === 'controlbounce' ? -0.01 : 0.05, pace = set === 'controlback' ? Math.max(2.4, Math.min(5, c.pace!)) : set === 'controlrun' ? Math.max(2, Math.min(5, c.pace!)) : Math.min(5, c.pace!) < 1.2 ? 0 : Math.min(5, c.pace!), from = set === 'controlback' && Math.abs(t.dir) < 1.9 ? (t.dir < 0 ? -2.4 : 2.4) : t.dir, X = Math.sin(from) * 0.4, Z = Math.cos(from) * 0.4; let near = 9, did = false;
    course(mover, man, [pace, 0, pace, 0], (i, x, z) => { const j = 74 - i, to = new Vector3(x + X, high, z + Z), ball = j > 0 ? to.clone().add(new Vector3(X, up, Z).multiplyScalar(j * 0.5)) : j > -20 && set === 'controlhigh' ? to.clone().setY(Math.max(0.15, high + j * 0.1)) : to.clone().setY(0.15); return { ball, owns: j < 0, ...(j >= 0 && j < 13 && { takes: { steps: j / 9, ball: to, ...poor } }) }; }, () => { w.see(); did ||= mover.plays === play; });
    // once more, stopped at the touch
    const again = new Mover(lib, 1); let at: Vector3 | undefined; course(again, man, [pace, 0, pace, 0], (i, x, z) => { const j = 74 - i; at = new Vector3(x + X, high, z + Z); return { ball: at.clone().add(new Vector3(X, up, Z).multiplyScalar(j * 0.5)), ...(j < 13 && { takes: { steps: j / 9, ball: at, ...poor } }) }; }, () => {}, 75); near = Math.min(...['ball.L', 'ball.R'].map((q) => place(man, q).distanceTo(at!)));
    check(did, `${play}: he does it`); check(w.fast < 0.55, `${play}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${play}: ${(w.low * 100).toFixed(1)} cm ${w.what}`); check(mover.act === undefined, `${play}: and then he runs on`); if (t.how === 'foot') check(near < 0.45, `${play}: ${(near * 100).toFixed(0)} cm from his foot`);
  }
});
test('near the man with the ball he goes sideways and backwards with his eyes on it, and what was played last is not played again at once', () => {
  for (const pace of [1, 2.2, 3.5]) for (const way of [Math.PI / 2, -Math.PI / 2, Math.PI]) for (const keeper of [false, true]) {
    const man = men[0]!(keeper), mover = new Mover(new Library(files), 2), w = watch(man), v = pace * TEMPO; let x = keeper ? -48 : 0, z = 0;
    for (let i = 0; i < 160; i++) { const go = keeper ? way + Math.PI / 2 : way; x += Math.sin(go) * v * dt * (keeper ? 0.2 : 1); z += Math.cos(go) * v * dt; const ball = keeper ? new Vector3(x + 9, 0.15, z) : new Vector3(x, 0.15, z + 5); mover.step(man, say({ x, z, vx: Math.sin(go) * v, vz: Math.cos(go) * v, pose: 'run', since: i * dt, keeper, press: !keeper, ball })); if (i > 60) { w.see(); check(apart(facing(man), keeper ? Math.PI / 2 : 0) < 1.25, `${pace} m/s, ${way.toFixed(1)}${keeper ? ', keeper' : ''}: he looks ${apart(facing(man), keeper ? Math.PI / 2 : 0).toFixed(2)} away from the ball`); } }
    check(w.fast < 0.4, `${pace} m/s, ${way.toFixed(1)}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${pace} m/s: ${(w.low * 100).toFixed(1)} cm ${w.what}`);
  }
  const lib = new Library(files); let last = ''; for (let i = 0; i < 40; i++) { const { play } = lib.pick('pass', { yaw: 0, go: 0.2, turn: 5, pace: 3 }); assert.notEqual(play, last); last = play; lib.played(play); }
});
test('you can see who defends: he backs off with his chest to the ball, and one whose team has it goes side-on or runs on', () => {
  for (const [guards, pace, most] of [[true, 2.6, 0.9], [true, 3.8, 0.9], [false, 2.6, 1.6], [false, 5, 3.2]] as const) for (const way of [Math.PI, 2.4, -2.4]) {
    const man = men[0]!(false), mover = new Mover(new Library(files), 2), w = watch(man), v = pace * TEMPO; let x = 0, z = 0;
    // the ball is 18 m away and he goes away from it
    for (let i = 0; i < 160; i++) { x += Math.sin(way) * v * dt; z += Math.cos(way) * v * dt; mover.step(man, say({ x, z, vx: Math.sin(way) * v, vz: Math.cos(way) * v, pose: 'run', since: i * dt, ...(guards ? { guards } : { mate: true }), ball: new Vector3(x, 0.15, z + 18) })); if (i > 60) { w.see(); const off = apart(facing(man), 0); check(off < most, `${guards ? 'defends' : 'attacks'}, ${pace} m/s, ${way.toFixed(1)}: his chest is ${off.toFixed(2)} away from the ball`); if (pace === 5) check(off > 1.2, 'he runs on'); } }
    check(w.fast < 0.4, `${pace} m/s: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${pace} m/s: ${(w.low * 100).toFixed(1)} cm ${w.what}`);
  }
});
test('the referee follows the play without getting in its way, and shows what has happened', () => {
  const kit = (shirt: string) => ({ pattern: 'plain' as const, shirt, second: '#ffffff', sleeve: shirt, shorts: '#ffffff', sock: shirt, number: '#ffffff', collar: '#ffffff' }), who = (a: string, b: string) => official({ home: 3, round: 1, date: '2026-08-08', kits: [kit(a), kit(b)], keepers: [kit('#3aa655'), kit('#ff9ad5')] }).clothes as { shirt: string };
  assert.equal(who('#c8202c', '#ffffff').shirt, '#16181d'); assert.notEqual(who('#101010', '#ffffff').shirt, '#16181d'); assert.notEqual(who('#1e7a46', '#ffffff').shirt, '#16181d', 'dark green looks black from the stands');
  for (const hurry of [1, 6]) {
    const r = new Referee(), signs: string[] = [], others = Array.from({ length: 22 }, (_, i) => ({ x: (i % 11) * 8 - 40, z: (i * 13) % 50 - 25 })); let close = 0, fast = 0, far = 0, n = 0, was = r.x;
    for (let i = 0; i < 60 * 60; i++) {
      const t = i / 60, ball = { x: Math.sin(t * 0.2) * 45, z: Math.sin(t * 0.4) * 28 }; if (i === 600) r.foul({ x: 5, z: 5 }, 1); if (i === 640) r.card(4, 'red'); if (i === 1800) r.goalKick(-1); if (i === 2700) r.goal(); if (i === 3300) r.ends();
      const d = r.step(dt * hurry, hurry, ball, (k) => others[k]); assert.ok(Number.isFinite(d.x + d.z + d.vx + d.vz)); if (d.sign && signs.at(-1) !== d.sign.kind) signs.push(d.sign.kind);
      const gap = Math.hypot(d.x - ball.x, d.z - ball.z); if (i > 300) { n++; far += gap; if (gap < 2.5) close++; } fast = Math.max(fast, Math.hypot(d.vx, d.vz)); assert.ok(Math.abs(r.x - was) < 15 * dt * hurry); was = r.x; assert.ok(Math.abs(d.x) < 52 && Math.abs(d.z) < 34);
    }
    assert.ok(fast < 11.5, `${fast}`); assert.ok(close / n < 0.05, `${close / n} of the time in the way`); assert.ok(far / n > 8 && far / n < 26, `${far / n} m from the ball`);
    assert.match(signs.join(' '), /^ref(whistle|run) (refpoint )?refcard reflow refpoint refend$/);
  }
  // a red card comes before anything else, while the man who gets it is still there, and the next half begins at the middle
  const r = new Referee(), him = { x: 6, z: 4 }; for (let i = 0; i < 300; i++) r.step(dt, 1, { x: 8, z: 5 }, () => undefined);
  r.foul(him, 1); r.card(7, 'red'); assert.ok(r.books(7) && !r.books(8)); let up = -1, down = -1;
  for (let i = 0; i < 600; i++) { const d = r.step(dt, 1, { x: 8, z: 5 }, (k) => (k === 7 ? him : undefined)); if (d.sign && up < 0) { assert.equal(d.sign.kind, 'refcard'); assert.equal(d.sign.card, 'red'); up = i; } if (up >= 0 && down < 0 && !r.books(7)) down = i; }
  assert.ok(up >= 0 && up < 90, `the card comes after ${(up * dt).toFixed(1)} s`); assert.ok(down - up > 90 && down - up < 240, `it is up for ${((down - up) * dt).toFixed(1)} s`);
  r.ends(); for (let i = 0; i < 300; i++) r.step(dt, 1, { x: 40, z: 20 }, () => undefined); r.begins(); r.cut(); const first = r.step(dt, 1, { x: 0, z: 0 }, () => undefined); assert.equal(first.sign?.kind, 'refstart'); assert.ok(Math.hypot(r.x, r.z) < 11);
  // a penalty: no matter what he was about to show, he whistles, points at the spot and waits beside it, out of the way
  { const q = new Referee(), seen: string[] = []; for (let i = 0; i < 200; i++) q.step(dt, 1, { x: 34, z: 2 }, () => undefined); q.goalKick(1); q.penalty({ x: 38, z: 3 }, 1); let d = q.step(dt, 1, { x: 41.5, z: 0 }, () => undefined);
    for (let i = 0; i < 600; i++) { d = q.step(dt, 1, { x: 41.5, z: 0 }, () => undefined); if (d.sign && seen.at(-1) !== d.sign.kind) seen.push(d.sign.kind); }
    assert.match(seen.join(' '), /^ref(whistle|run) reflow$/); assert.ok(Math.abs(d.x - 43) < 2 && Math.abs(Math.abs(d.z) - 9) < 2, `he waits at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`); }
  // advantage: no whistle, and he goes on running
  { const q = new Referee(); for (let i = 0; i < 120; i++) q.step(dt, 1, { x: i * 0.1, z: 2 }, () => undefined); q.advantage(1); let fast = 0, sign = ''; for (let i = 0; i < 60; i++) { const d = q.step(dt, 1, { x: 12 + i * 0.12, z: 2 }, () => undefined); sign ||= d.sign?.kind ?? ''; fast = Math.max(fast, Math.hypot(d.vx, d.vz)); }
    assert.equal(sign, 'refplay'); assert.ok(fast > 3, `${fast} m/s`); }
  // for a second yellow both cards, one after the other, and the man waits for the last
  { const q = new Referee(), seen: string[] = []; let n = 0, gone = -1; for (let i = 0; i < 60; i++) q.step(dt, 1, { x: 8, z: 5 }, () => undefined);
    q.card(7, 'red', true); for (let i = 0; i < 700; i++) { const d = q.step(dt, 1, { x: 8, z: 5 }, (k) => (k === 7 ? him : undefined)); if (d.sign && d.sign.n !== n) { n = d.sign.n; seen.push(d.sign.card!); } if (seen.length < 2) assert.ok(q.books(7) && q.sends); if (gone < 0 && !q.books(7)) gone = i; }
    assert.deepEqual(seen, ['yellow', 'red']); assert.ok(!q.sends); assert.ok(gone > 0 && gone * dt < 6, `he goes after ${(gone * dt).toFixed(1)} s`); }
  // every sign ends, and only the card stays up as long as he is told
  for (const kind of ['refwhistle', 'refrun', 'refplay', 'refstart', 'refpoint', 'reflow', 'refcard', 'refend']) for (const go of [0, 1.5, -2.5]) {
    const man = men[0]!(false), mover = new Mover(new Library(files), 22), w = watch(man); let did = false;
    for (let i = 0; i < 420; i++) { mover.step(man, say({ since: i * dt, ...(i > 30 && i < 300 && { sign: { n: 1, kind, go, ...(kind === 'refcard' && { holds: true }) } }) })); w.see(); if (mover.act?.clip === kind) did = true; if (i === 290 && kind === 'refcard') assert.ok(mover.act && place(man, 'wrist.R').y > place(man, 'head').y); }
    check(did && mover.act === undefined, `${kind}: ends`); check(w.fast < 0.3, `${kind}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`); check(w.low > -0.02, `${kind}: ${(w.low * 100).toFixed(1)}`);
  }
});

test('a foul is seen: the foot is on his leg or the hand at his shirt when it happens, and he falls or stumbles without a jump', () => {
  const lib = new Library(files), REACH = { slide: 0.95, trip: 0.64, hold: 0.62, shove: 0.45 } as const, seen = new Set<string>();
  for (const kind of ['slide', 'trip', 'hold', 'shove'] as const) for (const from of [0, 1.57, 3.14, -1.57]) for (const pace of [0.5, 3]) for (const [n, stays] of [false, true, false].entries()) {
    const one = men[0]!(false), two = men[1]!(false), does = new Mover(lib, n), gets = new Mover(lib, n + 1), w = [watch(one), watch(two)], v = pace * TEMPO, hard = n === 2, /* a match does not put them at the right distance every time */ r = REACH[kind] + (n === 1 && kind !== 'hold' ? 0.35 : 0), what = `${kind} ${from} ${pace} ${stays ? 'stays' : 'falls'}`; let z = 0, near = 9, held = 9, low = 9, lz = 0, lg = 0, apart = 9;
    for (let i = -70; i < 200; i++) {
      const t = (i * dt * TEMPO) / 0.25, on = v * Math.max(0, Math.min(1, (55 - i) / 30)), off = r + Math.max(0, -t) * 0.2 + Math.max(0, t - 2) * 0.2, foul = t > -6 && t < 8 ? { kind, t, hard, stays } : undefined; z += on * dt;
      const a = { x: Math.sin(from) * off, z: z + Math.cos(from) * off }, b = { x: 0, z }, ball = new Vector3(0, 0.15, z + 0.6), va = { x: 0, z: i > -70 ? (a.z - lz) / dt : 0 }; lz = a.z;
      does.step(one, say({ ...a, vx: va.x, vz: va.z, pose: foul && t < 1 ? (kind === 'slide' ? 'slide' : 'tackle') : 'stand', since: Math.max(0, i) * dt, ball, ...(foul && { foul: { does: true, ...foul, ...b, man: two } }) }));
      gets.step(two, say({ ...b, vz: on, pose: t >= 0 && t < 8 && !stays ? 'trip' : 'stand', since: Math.max(0, i) * dt, ball, ...(foul && { foul: { does: false, ...foul, ...a, man: one } }) }));
      if (foul) does.strikes(one, two, foul, 1, dt);
      if (i > -60) for (const x of w) x.see();
      if (Math.abs(t) < 0.06) { let now = 9; for (const s of ['L', 'R']) for (const l of ['L', 'R']) { const q = place(one, `ball.${s}`), k = place(two, `lowerleg01.${l}`), f = place(two, `foot.${l}`), d = f.clone().sub(k), u = Math.max(0, Math.min(1, q.clone().sub(k).dot(d) / d.lengthSq())); now = Math.min(now, q.distanceTo(k.addScaledVector(d, u)) - 0.086); } near = near === 9 ? now : Math.max(near, now); apart = Math.min(apart, place(one, 'spine02').setY(0).distanceTo(place(two, 'spine02').setY(0))); }
      if (Math.abs(t) < 0.35) { for (const s of ['L', 'R']) held = Math.min(held, place(one, `wrist.${s}`).distanceTo(place(two, 'spine02'))); lg = 1; }
      if (gets.plays) seen.add(gets.plays.split('/')[0]!); if (t > 1 && t < 8) low = Math.min(low, place(two, 'root').y);
    }
    if (kind === 'slide' || kind === 'trip') check(near < 0.02, `${what}: his foot is ${(near * 100).toFixed(0)} cm from the skin of the leg`);
    if (kind === 'shove') check(apart < 0.42, `${what}: their bodies are ${(apart * 100).toFixed(0)} cm apart`);
    /* the middle of his back to the wrist: the fingers and half his body are between them */ if (kind === 'hold') check(held < 0.4, `${what}: his hand is ${(held * 100).toFixed(0)} cm from the shirt`);
    check(stays ? low > 0.55 : low < 0.55, `${what}: his hips get to ${low.toFixed(2)}`); check(lg === 1, what);
    for (const [k, x] of w.entries()) { /* a toe that kicks, and how far he runs in one picture: a plain run has 37 cm, and the toe of a lunge up to 63 in the recordings */ check(x.fast < (k ? 0.52 : 0.62) + (v * dt), `${what}: ${k ? 'fouled' : 'fouler'} jumps ${(x.fast * 100).toFixed(0)} cm ${x.what}`); check(x.low > -0.05, `${what}: ${k ? 'fouled' : 'fouler'} ${(x.low * 100).toFixed(1)} under the grass`); }
  }
  for (const set of ['felled', 'tumble', 'hauled', 'airfall', 'knocked', 'tugged']) check(seen.has(set), `${set} is never seen: ${[...seen].join()}`);
});

test('no leg goes through the ball: it rolls past and between men who stand or run, from every side, and their feet make room', () => {
  const lib = new Library(files), A = new Vector3(), gap = (a: Vector3, b: Vector3, p: Vector3) => { const d = b.clone().sub(a), u = Math.max(0, Math.min(1, A.copy(p).sub(a).dot(d) / d.lengthSq())); return p.distanceTo(A.copy(a).addScaledVector(d, u)); };
  let inside = 0, near = 0;
  for (const owns of [false, true]) for (const detail of [0, 2] as const) for (const pace of [0, 1.2, 3.5]) for (let k = 0; k < 12; k++) for (const speed of [2, 6]) {
    const man = men[k % 2]!(false), mover = new Mover(lib, k), w = watch(man), v = pace * TEMPO, way = (k / 12) * Math.PI * 2, off = ((k % 5) - 2) * 0.09, what = `${pace} m/s, ball ${speed} m/s from ${k * 30}${owns ? ', his' : ''}, detail ${detail}`; let z = 0;
    for (let i = -80; i < 60; i++) {
      z += v * dt; const far = -i * dt * speed, ball = new Vector3(Math.sin(way) * far + Math.cos(way) * off, 0.11, z + Math.cos(way) * far - Math.sin(way) * off);
      mover.step(man, say({ z, vz: v, pose: pace ? 'run' : 'stand', since: (i + 80) * dt, ball, ballSpeed: speed, owns, detail })); if (i < -50) continue; w.see(); if (Math.abs(far) > 0.9 || mover.held.w) continue; near++;
      const deep = 0.11 - Math.min(...['L', 'R'].flatMap((n) => [gap(place(man, `foot.${n}`), place(man, `ball.${n}`), ball) - 0.03, gap(place(man, `foot.${n}`), place(man, `lowerleg01.${n}`), ball) - 0.04])); if (deep > 0.03) inside++;
    }
    check(w.fast < 0.5, `${what}: a jump of ${(w.fast * 100).toFixed(0)} cm ${w.what}`);
  }
  check(inside / near < 0.02, `the ball is in a leg in ${((inside / near) * 100).toFixed(1)}% of ${near} pictures`); if (REPORT) console.log('inside', inside, near);
});
