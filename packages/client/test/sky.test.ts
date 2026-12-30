import assert from 'node:assert/strict';
import { test } from 'node:test';
import { climateOf } from '../src/match/climate.ts';
import { covered, heaps } from '../src/match/sky.ts';
import { lightAt } from '../src/match/sun.ts';
import { kept, planOf, STREETS } from '../src/match/town.ts';

const PLACES = ['city', 'suburb', 'park'] as const;
test('nothing of the town stands on the club\'s land or in front of the camera', () => {
  for (const place of PLACES) for (let seed = 1; seed <= 20; seed++) {
    const p = planOf(place, seed); assert.ok(p.houses.length > 40 && p.trees.length > 60 && p.lamps.length > 40, `${place} ${seed}: ${p.houses.length} houses, ${p.trees.length} trees`);
    for (const h of p.houses) for (const x of [-1, 1]) for (const z of [-1, 1]) assert.ok(!kept(h.x + x * h.wide / 2, h.z + z * h.deep / 2), `a house at ${h.x.toFixed(0)}, ${h.z.toFixed(0)}`);
    for (const t of p.trees) assert.ok(!kept(t.x, t.z), `a tree at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    for (const c of p.cars) assert.ok(Math.abs(c.x) > 88 || Math.abs(c.z) > 70, 'cars are parked at the edge of the ground');
  }
});
test('houses leave the streets free and do not stand in each other', () => {
  for (const place of PLACES) for (let seed = 1; seed <= 8; seed++) {
    const { houses } = planOf(place, seed);
    houses.forEach((a, i) => {
      for (const s of STREETS.along) assert.ok(Math.abs(Math.abs(a.z) - s) >= a.deep / 2 + STREETS.half); for (const s of STREETS.across) assert.ok(Math.abs(Math.abs(a.x) - s) >= a.wide / 2 + STREETS.half);
      for (const b of houses.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) > (a.wide + b.wide) / 2 - 0.01 || Math.abs(a.z - b.z) > (a.deep + b.deep) / 2, `${place} ${seed}: two houses at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`);
    });
  }
});
test('a club always plays in the same town', () => { assert.deepEqual(planOf('suburb', 5), planOf('suburb', 5)); assert.notDeepEqual(planOf('suburb', 5), planOf('suburb', 6)); });
test('the clouds fit the weather', () => {
  const w = (sky: 'sun' | 'cloud' | 'rain' | 'storm' | 'fog') => covered(climateOf({ sky, deg: 12, wind: 3, wet: 0, mud: 0, lying: 0 } as Parameters<typeof climateOf>[0]));
  assert.ok(w('sun') > 0.1 && w('sun') < 0.4 && w('sun') < w('cloud') && w('cloud') < w('rain') && w('rain') < w('storm') && w('storm') <= 1); assert.equal(w('fog'), 0);
});
test('the picture of the clouds repeats without a seam', () => {
  const n = 64, h = heaps(n), at = (x: number, y: number) => h[((y % n) * n + (x % n)) * 2]!; let seam = 0, inside = 0;
  for (let i = 0; i < n; i++) { seam += Math.abs(at(n - 1, i) - at(n, i)); inside += Math.abs(at(n / 2 - 1, i) - at(n / 2, i)) + Math.abs(at(20, i) - at(21, i)); } assert.ok(seam < inside * 1.5 + 200, `${seam} at the seam, ${inside} inside`);
});
test('the sun is drawn where it really stands', () => { const l = lightAt('2026-10-24', 17 * 60 + 15); assert.ok(l.high > 0 && l.high < 8); assert.ok(l.from[1] > 20, 'the light itself never lies so flat'); });
