/** The recordings a striker finishes with: every one meets the ball, he gets up again, and the match's word for a shot picks its own kind. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ballHeight, touchAt } from '@bl/art';
import { STRIKES as ENGINE } from '@bl/engine';
import { STRIKES } from '@bl/server/protocol';
import { MeshBasicMaterial, Vector3 } from 'three';
import { Man } from '../src/match/man.ts';
import { more, unpack } from '../src/match/men-files.ts';
import { Library, Mover, type Say, TEMPO } from '../src/match/motion.ts';
import { grow, recipe } from '../src/match/people.ts';
const at = (n: string) => new URL(`../public/men/${n}`, import.meta.url), json = (n: string) => JSON.parse(readFileSync(at(n), 'utf8')), bin = (n: string) => { const b = readFileSync(at(n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const few = unpack(json('men.json'), bin('men.bin')), files = { ...more(few, json('moves.json'), bin('moves.bin')), pictures: {} }, sets = files.sets!, plain = new MeshBasicMaterial(), dt = 1 / 60;
const men = [0, 0.7].map((build, i) => (keeper: boolean) => { const r = recipe({ id: 40 + i, look: { skin: 1, hair: 0, eye: 1, hs: 'short', tx: 0, fh: '', fc: [], build, tall: 1 + build * 0.1 }, age: 26 }, keeper, files); return new Man({ files, lashes: plain, boots: plain }, grow(files, r, keeper), { skin: plain, hair: plain, brows: plain, eyes: plain, twist: plain, scalp: undefined, beard: undefined, layers: { scalp: { value: 1 }, beard: { value: 1 } }, end() {} }, { shirt: plain, shorts: plain, socks: plain }); });
const place = (m: Man, n: string) => new Vector3().setFromMatrixPosition(m.bone(n).matrixWorld), JOINTS = ['head', 'root', 'wrist.L', 'wrist.R', 'ball.L', 'ball.R'];
const WAYS = { place: ['placed', 0], drive: ['driven', 0], chip: ['chip', 0], poke: ['poke', 0], outfoot: ['outside', 0], stretch: ['stretch', 0], overhead: ['overhead', 1.52] } as const;
const say = (o: Partial<Say>): Say => ({ x: 0, z: 0, vx: 0, vz: 0, size: 1, dt, pose: 'stand', since: 0, ball: new Vector3(9, 0.15, 0), ballSpeed: 0, owns: false, keeper: false, still: false, detail: 0, ...o });
test('the screen knows the ways to shoot in the order of the match', () => assert.deepEqual([...STRIKES], [...ENGINE]));
test('each way to shoot is played with its own recordings, the foot meets the ball, and he is up again', () => {
  const bad: string[] = [];
  for (const [set, [way, high]] of Object.entries(WAYS)) for (const [n, play] of sets[set]!.entries()) for (const pace of set === 'stretch' ? [4] : [0, 4]) {
    const man = men[n % 2]!(false), mover = new Mover(new Library({ ...files, sets: { [set]: [play] } }), 3), v = pace * TEMPO, angle = -files.clips[play]!.touch!.dir, c = Math.cos(angle), s = Math.sin(angle), [a, b] = touchAt('foot', angle), lies = set === 'stretch' || set === 'overhead'; let x = 0, gap = 9, fast = 0, low = 9, was: Vector3[] | undefined;
    const see = () => { const now = JOINTS.map((q) => place(man, q)); if (was) now.forEach((p, i) => { fast = Math.max(fast, p.distanceTo(was![i]!)); }); low = Math.min(low, ...now.map((p) => p.y)); was = now; }, ball = () => new Vector3(x + a, ballHeight(high), b);
    for (let i = 0; i < 40; i++) { mover.step(man, say({ x, vx: v, ball: new Vector3(x + 0.3, 0.15, 0), pose: pace ? 'run' : 'stand', since: i * dt })); x += v * dt; }
    for (let i = 0; i <= 45; i++) { mover.step(man, say({ x, vx: i > 18 && lies ? 0 : v, ball: i <= 18 ? ball() : new Vector3(x + c * i * 0.3, 0.5, s * i * 0.3), pose: 'shoot', strike: { swing: i / 9, angle, foot: 'R', way, ball: ball() }, since: i * dt })); see(); if (i === 18) { const B = ball(); gap = Math.min(...['ball.L', 'ball.R'].map((q) => Math.abs(place(man, q).distanceTo(B) - 0.2))); assert.equal(mover.plays, play); } if (i <= 18 || !lies) x += v * dt; }
    for (let i = 0; i < 200; i++) { mover.step(man, say({ x, ball: new Vector3(x + 9, 0.15, 0), since: i * dt })); see(); }
    if (gap > 0.1) bad.push(`${play}, ${pace} m/s: ${(gap * 100).toFixed(0)} cm from the ball`); if (fast > 0.8) bad.push(`${play}, ${pace} m/s: a jump of ${(fast * 100).toFixed(0)} cm`); if (low < -0.03) bad.push(`${play}: ${(low * 100).toFixed(0)} cm in the grass`); if (mover.act) bad.push(`${play}: does not go on`);
  }
  assert.deepEqual(bad, []);
});
