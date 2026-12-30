import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Body, inside, Room } from '../src/match/room.ts';

const DT = 1 / 60;
const man = (i: number, x: number, z: number, vx = 0, vz = 0, gives = 1): Body => ({ i, x, z, vx, vz, gives });
/** two men run for a while; returns how near their middles came */
function meet(a: Body, b: Body, seconds: number): { near: number; a: Body; b: Body } {
  const room = new Room(); let near = 99, x = a, y = b;
  for (let t = 0; t < seconds; t += DT) {
    x = { ...a, x: a.x + a.vx * t, z: a.z + a.vz * t }; y = { ...b, x: b.x + b.vx * t, z: b.z + b.vz * t };
    room.step([x, y], DT); near = Math.min(near, Math.hypot(x.x - y.x, x.z - y.z));
  }
  return { near, a: x, b: y };
}

test('men who run at each other pass beside each other', () => {
  const { near } = meet(man(0, -4, 0, 5, 0), man(11, 4, 0, -5, 0), 1.6);
  assert.ok(near > 0.45, `middles ${near.toFixed(2)} m apart at the nearest`);
});

test('the man at the ball holds his line and the other goes round him', () => {
  const room = new Room(), at = man(0, 0, 0, 0, 0, 0), other = man(11, 0.1, 0);
  for (let k = 0; k < 40; k++) { at.x = 0; other.x = 0.1; other.z = 0; room.step([at, other], DT); }
  assert.deepEqual([at.x, at.z], [0, 0]);
  assert.ok(Math.hypot(other.x, other.z) > 0.55);
});

test('nobody who is left alone is moved, and two on the ground stay where they lie', () => {
  const room = new Room(), a = man(0, 0, 0), b = man(11, 3, 0), c = man(1, 10, 0, 0, 0, 0), d = man(12, 10.1, 0, 0, 0, 0);
  room.step([a, b, c, d], DT);
  assert.deepEqual([a.x, b.x, c.x, d.x], [0, 3, 10, 10.1]);
});

test('two who are meant to touch may', () => {
  const room = new Room(), a = { ...man(0, 0, 0, 0, 0, 0) }, b = { ...man(11, 0.4, 0), meets: 0 };
  room.step([a, b], DT);
  assert.equal(b.x, 0.4);
});

test('how far one man is inside another', () => {
  const trunk = (x: number) => [[[x, 1, 0], [x, 1.5, 0], 0.13]] as const;
  assert.ok(Math.abs(inside(trunk(0), trunk(0.2)) - 0.06) < 1e-6);
  assert.equal(inside(trunk(0), trunk(1)), 0);
});

test('two whose ways cross while side by side go round each other, not through', () => {
  // they drift across one another slowly, as when the ball changes hands between them
  const { near } = meet(man(0, -0.5, 0, 0.5, 0.05, 0.3), man(11, 0.5, 0, -0.5, -0.05, 1), 2);
  assert.ok(near > 0.45, `middles ${near.toFixed(2)} m apart at the nearest`);
});

test('a tackle in which the two cross on the same spot: one goes round the other', () => {
  // both at the ball, so neither gives much, and their ways cross exactly
  const { near } = meet(man(0, -0.6, 0, 1.2, 0, 0.06), man(11, 0.6, 0.01, -1.2, 0, 0.2), 1);
  assert.ok(near > 0.45, `middles ${near.toFixed(2)} m apart at the nearest`);
});
