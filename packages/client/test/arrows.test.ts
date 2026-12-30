import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Step } from '@bl/engine';
import { PerspectiveCamera, Vector3 } from 'three';
import { Arrows, drawnAt, overlook } from '../src/match/arrows.ts';

const path: Step[] = [{ what: 'pass', from: [60, 20], to: [80, 10], s: 100 }, { what: 'run', from: [80, 10], to: [95, 10], s: 101.6 }, { what: 'cross', from: [95, 10], to: [96, 33], s: 104 }, { what: 'shot', from: [96, 33], to: [105, 35], s: 105.5 }];
test('the arrows of a goal come one after the other, each when it happens', () => {
  assert.deepEqual(drawnAt(path, 99), [0, 0, 0, 0]);
  const early = drawnAt(path, 101); assert.ok(early[0]! > 0 && early[0]! < 1 && early[1] === 0);
  const run = drawnAt(path, 102.8); assert.equal(run[0], 1); assert.ok(Math.abs(run[1]! - 0.5) < 0.01);
  assert.deepEqual(drawnAt(path, 104), [1, 1, 0, 0]); assert.deepEqual(drawnAt(path, 130), [1, 1, 1, 1]);
});
test('nothing is drawn without a move, and what is drawn lies on the pitch', () => {
  const a = new Arrows(); a.show(undefined); assert.equal(a.group.visible, false);
  a.show(path, 130); assert.equal(a.group.visible, true); assert.equal(a.group.children.length, 5);
  for (const m of a.group.children.slice(1)) { const p = (m as unknown as { geometry: { getAttribute(n: string): { array: Float32Array } } }).geometry.getAttribute('position').array; for (let i = 0; i < p.length; i += 3) assert.ok(Math.abs(p[i]!) < 54 && p[i + 1] === 0 && Math.abs(p[i + 2]!) < 35); }
  a.show(undefined); assert.equal(a.group.visible, false); a.end();
});
test('from above, the end of every move and the goal are in the picture, clear of the score and the line below', () => {
  const turned = (p: Step): Step => ({ ...p, from: [105 - p.from[0], 68 - p.from[1]], to: [105 - p.to[0], 68 - p.to[1]] }), corner = (y: number): Step[] => [{ what: 'cross', from: [105, y], to: [98, 36], s: 1 }, { what: 'shot', from: [98, 36], to: [105, 33], s: 3 }], alone: Step[] = [{ what: 'shot', from: [87, 30], to: [105, 36], s: 1 }];
  for (const move of [path, corner(0), corner(68), alone]) for (const g of [1, -1]) for (const aspect of [1.3, 1.6, 2.3]) {
    const own = g > 0 ? move : move.map(turned), { eye, look } = overlook(own, g, 30, aspect), cam = new PerspectiveCamera(30, aspect, 0.1, 500); cam.position.copy(eye); cam.lookAt(look); cam.updateMatrixWorld();
    assert.ok(eye.y > 10 && eye.y < 75, `${eye.y} m up`);
    for (const [x, y] of [...own.flatMap((p) => [p.from, p.to]), [g > 0 ? 105 : 0, 30.3], [g > 0 ? 105 : 0, 37.7]] as [number, number][]) { if ((x - 52.5) * g < 12) continue; const v = new Vector3(x - 52.5, 0, y - 34).project(cam); assert.ok(Math.abs(v.x) < 0.9 && v.y < 0.5 && v.y > -0.62, `${x},${y}: ${v.x.toFixed(2)}, ${v.y.toFixed(2)}`); }
  }
});
