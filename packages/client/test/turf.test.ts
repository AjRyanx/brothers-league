import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type MeshLambertMaterial, ShaderLib } from 'three';
import { climateOf } from '../src/match/climate.ts';
import { TILE, tile, turfOf, wornOn } from '../src/match/turf.ts';

test('the piece of grass fits onto itself, and is as bright from far away as from close up', () => {
  const t = tile(), at = (x: number, y: number, c: number) => t[(y * TILE + x) * 4 + c]!; let mean = 0; for (let i = 0; i < t.length; i += 4) mean += t[i]!; mean /= t.length / 4; assert.ok(mean > 118 && mean < 129, `${mean}`);
  // over the edge the patches change no more than anywhere else
  for (const c of [1, 2]) { let edge = 0, inside = 0; for (let i = 0; i < TILE; i++) { edge += Math.abs(at(TILE - 1, i, c) - at(0, i, c)) + Math.abs(at(i, TILE - 1, c) - at(i, 0, c)); inside += Math.abs(at(200, i, c) - at(201, i, c)) + Math.abs(at(i, 200, c) - at(i, 201, c)); } assert.ok(edge < inside * 2 + TILE, `${edge} against ${inside}`); }
});
test('the grass is new in August and worn after the winter, and never changes in a jump during the season', () => {
  assert.equal(wornOn('2026-08-01'), 0.03); assert.ok(wornOn('2027-03-01') > 0.85 && wornOn('2026-10-10') < 0.4 && wornOn('2027-07-01') === 0);
  let was = wornOn('2026-08-01'); for (let d = Date.UTC(2026, 7, 2); d < Date.UTC(2027, 4, 31); d += 864e5) { const now = wornOn(new Date(d).toISOString().slice(0, 10)); assert.ok(Math.abs(now - was) < 0.02 && now >= 0 && now <= 1, new Date(d).toISOString()); was = now; }
});
test('every way of mowing has its own picture, and mud, water and snow are only worked out when there are any', () => {
  const seen = new Set<string>();
  for (const pattern of [0, 1, 2, 3]) for (const solid of [false, true]) for (const wet of [false, true]) {
    const t = turfOf(pattern, 0.5), m = t.field.material as MeshLambertMaterial; t.blades(solid); t.set({ ...climateOf(undefined), wet: wet ? 0.7 : 0 }, m.color, 0);
    const s = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader }; m.onBeforeCompile(s as never, undefined as never);
    assert.ok(s.fragmentShader.includes('float mark') && s.fragmentShader.includes('.8 * mark'), 'the lines are in it'); assert.equal(s.fragmentShader.includes('uMud'), wet); assert.equal(s.fragmentShader.includes('uStand *'), solid); seen.add(m.customProgramCacheKey());
  }
  assert.equal(seen.size, 16);
});
