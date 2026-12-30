import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AWAY, whoSits } from '../src/match/crowd.ts';
import { Shapes } from '../src/match/shapes.ts';
import { buildStands, roofOf } from '../src/match/stands.ts';

const build = (levels: number[]) => { const s = { solid: new Shapes(), glow: new Shapes() }; return buildStands(levels, () => s, { seats: ['#123456', '#234567'], aisle: '#ffffff' }); };
test('stands grow with their level, corners join from level 3, and nobody sits on the pitch', () => {
  let was = 0;
  for (const level of [0, 1, 2, 3, 4]) {
    const g = build([level, level, level, level]), seats = g.seats.flat().filter(Boolean);
    assert.ok(seats.length > was * 1.25, `level ${level}: ${seats.length} seats after ${was}`); was = seats.length;
    assert.deepEqual(g.joined, Array(4).fill(level >= 3));
    for (const s of seats) assert.ok((Math.abs(s.x) > 57.5 || Math.abs(s.z) > 40) && s.y >= 0, `a seat at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`);
    if (level) assert.ok(roofOf(level).y > Math.max(...seats.map((s) => s.y)) + 2, 'the roof is above everybody');
  }
  assert.ok(was > 9000 && was < 18000, `${was} seats in the biggest ground`);
  assert.deepEqual(build([4, 3, 2, 3]).joined, [true, false, false, true]);
});
test('no two people share a place where a corner meets a stand', () => {
  const seats = build([4, 3, 3, 4]).seats.flat(), seen = new Map<string, number>();
  let close = 0;
  for (const s of seats) { const k = `${Math.round(s.x * 2)},${Math.round(s.z * 2)},${Math.round(s.y)}`; close += seen.get(k) ?? 0; seen.set(k, 1); }
  assert.ok(close / seats.length < 0.02, `${close} of ${seats.length}`);
});
test('away fans have their own section, apart from the home fans', () => {
  const east = build([3, 3, 3, 3]).seats[1]!, who = east.map((s, i) => [s.along, whoSits(1, s, (i * 0.618) % 1, 0.9)] as const), away = who.filter((w) => w[1] === 'away').map((w) => w[0]), home = who.filter((w) => w[1] === 'home').map((w) => w[0]);
  assert.ok(away.length > 200 && home.length > 500);
  assert.ok(Math.min(...away) - Math.max(...home) > AWAY.gap - 1.2, 'an empty strip between them');
  assert.ok(who.some((w) => w[1] === 'steward'));
  assert.ok(![0, 2, 3, 4].some((k) => whoSits(k, east[0]!, 0.1, 0.9) === 'away'));
});
test('the players’ tunnel is open: nothing of the stand is in it, nobody sits there, and the rest stays as it was', () => {
  const hole = { half: 2.08, high: 2.75 };
  for (const level of [0, 1, 2, 3, 4]) {
    const make = (h?: typeof hole) => { const s = { solid: new Shapes(), glow: new Shapes() }, g = buildStands([level, 2, 2, 2], () => s, { seats: ['#123456', '#234567'], aisle: '#ffffff' }, (k) => k === 0, h); return { seats: g.seats[0]!, at: s.solid.geometry() }; };
    const open = make(hole), whole = make(), at = open.at.getAttribute('position'), index = open.at.getIndex()!;
    for (let i = 0; i < index.count; i += 3) { const x = [0, 1, 2].map((k) => at.getX(index.getX(i + k))), y = [0, 1, 2].map((k) => at.getY(index.getX(i + k))), z = [0, 1, 2].map((k) => at.getZ(index.getX(i + k))); if (Math.max(...z) < -48.4) continue; assert.ok(Math.min(...x) >= hole.half - 0.51 || Math.max(...x) <= -hole.half + 0.51 || Math.min(...y) >= hole.high - 0.01, `level ${level}: something at ${x}, ${y}, ${z}`); }
    assert.ok(open.seats.every((s) => Math.abs(s.x) > hole.half + 0.4 || s.y >= hole.high)); assert.ok(open.seats.length >= whole.seats.length - 50 && open.seats.length < whole.seats.length, `${open.seats.length} of ${whole.seats.length}`);
  }
});
