/** The walk-out: scenes, places and speeds. Nobody jumps when the match takes over. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRAME, type LiveStart } from '@bl/server/protocol';
import { SHAPES, slotsOf } from '@bl/engine';
import { LIVE } from '../../server/src/live.ts';
import { cardsFrom, linesOf, partAt, PARTS, sitters, STILLS, stillsOf } from '../src/match/cards.ts';
import { Referee } from '../src/match/referee.ts';
import { CARDS, Clock, LENGTH, presentationSetting, type Scene, sceneAt, SHORT_CARD, STEP, WalkOut } from '../src/match/walkout.ts';

const live = { players: [0, 1].map((t) => Array.from({ length: 11 }, (_, i) => ({ id: t * 100 + i }))), cards: [{ captain: 7 }, { captain: 100 }] } as unknown as LiveStart, walk = new WalkOut(live);
const first = new Int16Array(FRAME.size); for (let i = 0; i < 22; i++) { first[i * 2] = i < 11 ? 400 + i * 440 : 10100 - (i - 11) * 440; first[i * 2 + 1] = 400 + ((i * 7) % 11) * 600; }
const kick = (i: number) => ({ x: first[i * 2]! / 100 - 52.5, z: first[i * 2 + 1]! / 100 - 34 });

test('each setting shows its scenes at their time', () => {
  const at = (how: 'full' | 'short' | 'off') => [-1, 1, 7, 21, 34.5, 37].map((t) => sceneAt(t, how));
  assert.deepEqual(at('full'), ['out', 'out', 'home', 'away', 'shake', 'places']); assert.deepEqual(at('short'), ['home', 'home', 'away', 'wait', 'wait', 'wait']); assert.equal(sceneAt(SHORT_CARD, 'short'), 'away'); assert.equal(sceneAt(2 * SHORT_CARD, 'short'), 'wait'); assert.equal(LENGTH, LIVE.walkOut - LIVE.lead, 'the server waits as long as it takes'); assert.ok(at('off').every((x) => x === 'wait'));
});
test('captains first, two files that never touch, and the last pictures are the match’s own', () => {
  assert.deepEqual([walk.order[7], walk.order[0], walk.order[11]], [0, 1, 0]); for (const t of [0, 11]) assert.deepEqual(walk.order.slice(t, t + 11).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const far = (scene: Scene, t: number) => { let min = 99; const p = Array.from({ length: 22 }, (_, i) => walk.man(i, scene, t, kick(i))); p.forEach((a, i) => p.slice(i + 1).forEach((b) => { min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z)); })); return min; };
  for (let t = -1; t < 6; t += 0.25) assert.ok(far('out', t) > 0.9, `${t}: ${far('out', t)}`); for (let t = 34; t < 36; t += 0.25) assert.ok(far('shake', t) > 0.85, `${t}`);
  for (const [scene, from, to, top] of [['out', -1, 6, 1.6], ['shake', 34, 36, 2.4], ['places', 36, 38, 3.6]] as const) for (let i = 0; i < 22; i++) for (let t: number = from; t < to; t += 0.05) { const a = walk.man(i, scene, t, kick(i)), b = walk.man(i, scene, t + 0.05, kick(i)), v = Math.hypot(b.x - a.x, b.z - a.z) / 0.05; assert.ok(v < top, `${scene} ${i} at ${t.toFixed(2)}: ${v.toFixed(1)} m/s`); }
  for (const scene of ['places', 'wait'] as const) assert.deepEqual([...walk.frame(LENGTH * STEP, scene, first).subarray(0, 44)], [...first.subarray(0, 44)]);
});
test('in every formation each man is on one card, and in the whole match no two stand alike', () => {
  for (const form of SHAPES) {
    const lines = linesOf(form), all = Object.values(lines).flat();
    assert.deepEqual([...all].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], form); assert.deepEqual(lines.keeper, [0]); assert.ok(lines.defenders.every((i) => slotsOf(form)[i]!.endsWith('B')));
    const match = (round: number) => stillsOf({ round, players: [0, 1].map((t) => Array.from({ length: 11 }, (_, i) => ({ id: 1000 * t + i * 8 }))), cards: [{ base: form }, { base: '4-4-2' }] } as unknown as LiveStart), of = match(1), men = of.flatMap((l) => l.slice(1, 11));
    assert.equal(new Set(men).size, 20, `${form}: two stand alike`); assert.notEqual(of[0][0], of[1][0]); assert.notEqual(of[0][11], of[1][11]); assert.deepEqual(match(1), of); assert.notDeepEqual(match(2), of);
    for (const l of [lines.defenders, lines.midfielders, lines.forwards]) { assert.ok(l.length > 0 && l.length < 7, `${form}: ${l.length} on a card`); const like = l.map((i) => STILLS.find((p) => p === of[0][i])!.like); assert.equal(new Set(like).size, l.length, `${form}: ${like}`); }
  }
});
test('the cards come one after the other, Short shows only the last, and the photos are of who is on them', () => {
  assert.deepEqual([0, 3, 5, 7, 9, 13].map((t) => partAt(t, 'full')), PARTS); assert.equal(partAt(-1, 'full'), 'club'); assert.equal(partAt(0, 'short'), 'team'); assert.equal(cardsFrom(1, 'full'), CARDS.from + CARDS.each);
  const man = (id: number) => ({ id, name: `A B${id}`, number: id, look: {}, age: 25 }), card = (captain: number, manager?: object) => ({ base: '4-4-2', captain, manager }), l = { players: [0, 1].map((t) => Array.from({ length: 11 }, (_, i) => man(t * 100 + i))), kits: ['a', 'b'], keepers: ['c', 'd'], cards: [card(7, { id: 1, look: {}, g: 'm' }), card(105)] } as unknown as LiveStart, keys = (side: 0 | 1, how: 'full' | 'short') => sitters(l, side, how, ['#000000', '#ffffff']).map((x) => x.key);
  assert.deepEqual(keys(0, 'full').slice(0, 2), ['0/boss', '0/0']); assert.equal(keys(0, 'full').length, 12); assert.equal(keys(1, 'full')[0], '1/105', 'without a brother the captain is on the first card'); assert.equal(new Set(keys(1, 'full')).size, 11); assert.equal(keys(0, 'short').length, 11);
});

test('the walk-out clock catches up without a jump, and the referee walks out at a walk, also when a picture is late', () => {
  // the server says it four times a second, and at first this screen is half a second behind
  const clock = new Clock(), ref = new Referee(); clock.heard(0, 1000); let was = clock.t(1000), next = 1250, seen = 0;
  for (let ms = 1000 + 1000 / 60; ms < 7000; ms += 1000 / 60) {
    if (ms >= next) { clock.heard((next - 1000) / 1000 + 0.5, next); next += 250; }
    const t = clock.t(ms), dt = 1 / 60; assert.ok(t > was && t - was < dt * 1.2, `${((t - was) / dt).toFixed(1)} times as fast`); was = t;
  }
  assert.ok(Math.abs(was - 6.5) < 0.05, `it is at ${was}`);
  // one picture that took a third of a second
  let t = 0; for (let k = 0; k < 120; k++) { const dt = 1 / 60; t += k === 60 ? 0.35 : dt; const at = walk.referee('out', t), d = ref.leads(k === 60 ? 0.05 : dt, at.x, at.z); if (k > 1) { seen++; assert.ok(Math.abs(d.vz - 1.45) < 0.1, `${d.vz.toFixed(1)} m/s`); } }
  assert.ok(seen > 100);
});
test('alone and together he sees all of it until he chooses, and each is kept for itself', () => {
  const kept = new Map<string, string>(), had = globalThis.localStorage; Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) } });
  try { assert.deepEqual([presentationSetting.get(false), presentationSetting.get(true)], ['full', 'full']); presentationSetting.set('short', true); presentationSetting.set('off', false); assert.deepEqual([presentationSetting.get(false), presentationSetting.get(true)], ['off', 'short']); } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: had }); }
});
