/** The ball turns by itself in the air and on the grass, and only with the man who holds it in his hands. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { Spin } from '../src/match/spin.ts';

const DT = 1 / 60, R = 0.11, UP = new Vector3(0, 1, 0);
const run = (spin: Spin, turn: Quaternion, from: Vector3, v: Vector3, n: number) => { for (let k = 0; k < n; k++) spin.step(from.addScaledVector(v, DT), turn, R, DT); };
test('a ball on the grass rolls the way it goes', () => {
  const s = new Spin(), q = new Quaternion(); run(s, q, new Vector3(0, R, 0), new Vector3(3, 0, 0), 60);
  assert.ok(Math.abs(s.w.z + 3 / R) < 1.5, `${s.w.z}`); assert.ok(Math.abs(s.w.x) < 0.5);
});
test('in his hands it does not turn, whichever hands they are, and it turns when he does', () => {
  const s = new Spin(), q = new Quaternion(), at = new Vector3(0, 1.2, 0); run(s, q, at, new Vector3(12, 0, 0), 20);
  const chest = { w: 1, turn: new Quaternion().setFromAxisAngle(UP, 1) }, throwing = { w: 1, turn: new Quaternion().setFromAxisAngle(UP, -2) };
  s.step(at, q, R, DT, chest); let was = q.clone();
  for (let k = 0; k < 40; k++) { s.step(at, q, R, DT, k > 20 ? throwing : chest); assert.ok(was.angleTo(q) < 0.001, `turned ${was.angleTo(q)} in picture ${k}`); }
  was = q.clone(); throwing.turn.premultiply(new Quaternion().setFromAxisAngle(UP, 0.4)); s.step(at, q, R, DT, throwing);
  assert.ok(Math.abs(was.angleTo(q) - 0.4) < 0.001); assert.equal(s.w.length(), 0);
});
test('a long ball spins backwards, and never faster than the eye can follow', () => {
  const s = new Spin(), q = new Quaternion(), at = new Vector3(0, R, 0); run(s, q, at, new Vector3(0, 0, 0), 5); run(s, q, at, new Vector3(20, 8, 0), 6);
  assert.ok(s.w.z > 5, `${s.w.z}`); const was = q.clone(); run(s, q, at, new Vector3(20, 8, 0), 1); assert.ok(was.angleTo(q) < 0.56);
});
