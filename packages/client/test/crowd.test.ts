import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { Crowd, leaves } from '../src/match/crowd.ts';
import { FANS, POSES, SHEET, SIDES } from '../src/match/fans.ts';
import { drawing, lower, Pace } from '../src/match/quality.ts';
import { Shapes } from '../src/match/shapes.ts';
import { buildStands } from '../src/match/stands.ts';

const colours = { home: ['#c8102e', '#1d3a8a'], away: ['#ffffff', '#e8932b'] } as const;
const north = buildStands([3, 3, 3, 3], () => ({ solid: new Shapes(), glow: new Shapes() }), { seats: ['#123456', '#234567'], aisle: '#ffffff' }).seats[0]!;
test('every fan has a photo in every pose and from every side', () => {
  assert.equal(FANS.length, SHEET.down); assert.equal(POSES.length * SIDES.length, SHEET.across);
  for (const f of ['crowd.webp', 'crowd-map.webp']) assert.ok(existsSync(new URL(`../public/men/${f}`, import.meta.url)), `${f} is missing: npm run crowd`);
});
test('the stand is as full as it should be, and thins out on a slow computer', () => {
  const c = new Crowd({ ...colours, full: 0.8, seats: ['#111111', '#222222'] }), m = c.add(0, north), share = m.count / north.length;
  assert.ok(share > 0.76 && share < 0.84, `${share}`); const all = m.count; c.share(0.6); assert.equal(m.count, Math.ceil(all * 0.6)); assert.equal((m.children[0] as typeof m).count, north.length, 'the seats stay'); c.share(1); assert.equal(m.count, all);
});
test('hardly anybody sits next to his double, and hoods are for the rain', () => {
  const who = (hoods: number) => { const m = new Crowd({ ...colours, full: 1, hoods }).add(0, north), a = m.geometry.getAttribute('who'), e = m.instanceMatrix.array, at = new Map<string, number>(); for (let i = 0; i < m.count; i++) at.set(`${Math.round(e[i * 16 + 12]! / 0.68)}/${Math.round(e[i * 16 + 13]! * 10)}`, a.getX(i)); return at; };
  const dry = who(0); let twins = 0; for (const [k, p] of dry) { const [x, y] = k.split('/'); if (dry.get(`${Number(x) + 1}/${y}`) === p) twins++; }
  assert.ok(twins / dry.size < 0.03, `${twins} of ${dry.size}`); const hooded = (m: Map<string, number>) => [...m.values()].filter((p) => FANS[p]!.hood).length; assert.equal(hooded(dry), 0); assert.ok(hooded(who(0.7)) > 100);
});
test('people go home early only when it is late and lost', () => {
  assert.equal(leaves(60, 5), 0); assert.equal(leaves(89, 1), 0); assert.equal(leaves(89, -3), 0); assert.ok(leaves(85, 3) > leaves(80, 3) && leaves(80, 3) > 0); assert.ok(leaves(95, 9) <= 0.45);
});
test('each level is lighter than the one before, and one late picture is not a slow computer', () => {
  for (const own of [1, 1.25, 1.5, 2]) { const [a, b, c] = (['high', 'medium', 'low'] as const).map((l) => drawing(l, own)); assert.ok(a!.ratio > b!.ratio - 1e-9 && b!.ratio > c!.ratio && a!.shadow > b!.shadow && b!.shadow > c!.shadow, `at ${own}`); }
  assert.equal(lower('high'), 'medium'); assert.equal(lower('low'), undefined);
  const p = new Pace(); assert.ok(!p.see(0.2)); for (let i = 0; i < 100; i++) assert.ok(!p.see(1 / 60)); let n = 0; while (!p.see(1 / 40)) n++; assert.ok(n > 3 && n < 30, `${n}`); p.again(); assert.ok(!p.see(1 / 40));
});
