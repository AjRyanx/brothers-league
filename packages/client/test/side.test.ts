import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Crowd } from '../src/match/crowd.ts';
import { Shapes } from '../src/match/shapes.ts';
import { posts, rolled } from '../src/match/side.ts';
import { buildStands } from '../src/match/stands.ts';

test('whoever works beside the pitch is out of the way of the play and of the teams that come out', () => {
  for (const hall of [0, 1, 2, 3, 4]) {
    const all = posts(hall); assert.equal(all.filter((p) => p.kind === 'bench').length, 14); assert.equal(all.filter((p) => p.kind === 'boss').length, 4);
    for (const p of all) {
      assert.ok(Math.abs(p.x) > 52.5 + 3 || Math.abs(p.z) > 34 + 2, `${p.kind} at ${p.x}, ${p.z}`); assert.ok(p.z > 0 || Math.abs(p.x) > 4, `${p.kind} in the way out`);
      // nobody blocks the goal, and nobody stands in a stand
      if (p.kind !== 'steward' && Math.abs(p.x) > 52.5) assert.ok(Math.abs(p.z) > 8, `${p.kind} behind the goal`); assert.ok(Math.abs(p.x) < 59.4 && Math.abs(p.z) < 41.4, `${p.kind} in the stand`);
    }
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.6, `${a.kind} and ${b.kind} in one place`);
  }
  assert.ok(posts(4).length > posts(2).length && posts(2).length > posts(0).length);
});
test('they are photos like the fans, and never thinned out', () => { const c = new Crowd({ home: ['#c8102e', '#1d3a8a'], away: ['#ffffff', '#e8932b'], full: 0.8 }), m = c.beside(posts(4)); c.share(0.5); assert.equal(m.count, posts(4).length); });
test('an advertisement stands still most of the time, and the next one follows on without a jump', () => {
  let still = 0, was = rolled(0); for (let t = 0; t < 112; t += 1 / 60) { const now = rolled(t); assert.ok(now >= was && now - was < 0.05, `${t}`); if (now === was) still++; was = now; } assert.ok(still / (112 * 60) > 0.9); assert.equal(rolled(112), 8);
});
test('rails and steel are apart from the rest, so that a slow computer can leave them out, and nobody sits in an exit', () => {
  for (const level of [1, 2, 3, 4]) {
    const s = { solid: new Shapes(), glow: new Shapes(), fine: new Shapes() }, g = buildStands([level, level, level, level], () => s, { seats: ['#123456', '#234567'], aisle: '#ffffff' });
    assert.ok(!s.fine.empty); if (level < 2) continue;
    const north = g.seats[0]!, by = north.filter((q) => q.row >= 4 && q.row < 7 && Math.abs(q.along - 13.5) < 1.1); assert.equal(by.length, 0, `level ${level}`);
  }
});
