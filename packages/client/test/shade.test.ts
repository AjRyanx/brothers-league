import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DirectionalLight, ShaderChunk, Vector3 } from 'three';
import { Shade } from '../src/match/shade.ts';
import { Shapes } from '../src/match/shapes.ts';
import { buildStands } from '../src/match/stands.ts';

const light = (s: Shade): DirectionalLight => s.group.children.find((o) => o instanceof DirectionalLight) as DirectionalLight;
test('the shadow covers the whole ground wherever the sun is, and is only drawn again when the sun has moved', () => {
  const s = new Shade([], 1024), l = light(s).shadow;
  for (const from of [[0.2, 0.9, 0.4], [-0.9, 0.3, 0.3], [0.1, 0.28, 0.95]] as const) {
    s.aim(new Vector3(...from).normalize(), 0.9); assert.ok(l.needsUpdate); assert.equal(l.autoUpdate, false);
    for (const x of [-60, 60]) for (const z of [-42, 42]) for (const y of [0, 25]) { const p = new Vector3(x, y, z).project(l.camera); assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1, `${from}: ${x} ${y} ${z}`); }
    l.needsUpdate = false; s.aim(new Vector3(...from).normalize(), 0.9); assert.ok(!l.needsUpdate, 'the sun stands still');
  }
  s.aim(new Vector3(0, 1, 0), 0); assert.equal(l.intensity, 0); assert.ok(!l.needsUpdate, 'none under floodlights');
});
test('the stadium shadow is in the light of every picture once, and only where there are two shadows', () => {
  assert.equal(ShaderChunk.lights_fragment_begin.split('directionalShadowMap[ 1 ]').length, 2); assert.match(ShaderChunk.lights_fragment_begin, /NUM_DIR_LIGHT_SHADOWS > 1/);
});
test('it is darker towards the back under a roof, and as bright as the pitch in the open', () => {
  const at = (level: number) => buildStands([level, level, level, level], () => ({ solid: new Shapes(), glow: new Shapes() }), { seats: ['#123456', '#234567'], aisle: '#ffffff' }).seats[0]!;
  assert.ok(at(1).every((s) => s.shade === 1));
  for (const level of [2, 3, 4]) { const seats = at(level), front = seats.find((s) => s.row === 0)!, last = Math.max(...seats.map((s) => s.row)), back = seats.find((s) => s.row === last)!; assert.equal(front.shade, 1); assert.ok(back.shade < 0.7 && seats.every((s) => s.shade > 0.4 && s.shade <= 1), `level ${level}`); }
});
