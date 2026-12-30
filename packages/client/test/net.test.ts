import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { GOAL } from '@bl/server/protocol';

// the net paints its pattern on a canvas, and nothing here looks at it
(globalThis as { document?: unknown }).document = { createElement: () => ({ getContext: () => ({ strokeRect() {} }) }) };
const { Net } = await import('../src/match/net.ts');
const X = 52.5, far = new Vector3(0, 0.34, 0);
test('a net bulges where the ball hits it, ripples, and hangs still again', () => {
  for (const side of [1, -1] as const) {
    const n = new Net(side), ball = new Vector3(side * (X - 2), 1, 1);
    n.update(1 / 60, ball); assert.equal(n.bulge, 0);
    for (let i = 0; i < 12; i++) { ball.x += side * 0.38; n.update(1 / 60, ball); }
    const most = n.bulge;
    assert.ok(most > 0.25 && most < 2, `bulge of ${most.toFixed(2)} m`);
    for (let i = 0; i < 60; i++) n.update(1 / 60, far);
    assert.ok(n.bulge < most * 0.7, `still ${n.bulge.toFixed(2)} m after a second`);
    for (let i = 0; i < 240; i++) n.update(1 / 60, far);
    assert.ok(n.bulge < 0.06, `${n.bulge.toFixed(3)} m after five seconds`);
  }
});
test('a slow computer and a ball pressed into the corner cannot break the net', () => {
  const n = new Net(1);
  for (let i = 0; i < 900; i++) { n.update([1 / 144, 1 / 60, 0.05][i % 3]!, new Vector3(X + 1.6 + Math.sin(i) * 0.6, 0.4 + (i % 7) * 0.3, GOAL.half - 0.2)); assert.ok(n.bulge < 2.5, `${n.bulge}`); }
});
test('a storm moves the net, a breeze does not', () => {
  const far = new Vector3(0, 0.11, 0), blown = (wind: number) => { const n = new Net(1); let most = 0; for (let i = 0; i < 240; i++) { n.update(1 / 60, far, wind); most = Math.max(most, n.bulge); } return most; };
  assert.equal(blown(4), 0); const storm = blown(19); assert.ok(storm > 0.02 && storm < 0.5, `${storm.toFixed(3)} m`);
});
