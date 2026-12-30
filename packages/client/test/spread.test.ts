/** In play, labels make room for each other without moving men far from where the shape puts them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRESETS, type PresetId, type Spot, tacticsFor, teamShape } from '@bl/engine';
import { apart } from '../src/spread.ts';

const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

test('in-play marks stay close to where the shape really puts them', () => {
  for (const id of Object.keys(PRESETS) as PresetId[]) for (const ball of [15, 35, 50, 65, 90]) for (const withBall of [false, true]) {
    const raw = teamShape(tacticsFor(id), ball, withBall), out = apart(raw, 14, 11, 7, 97);
    assert.equal(out.length, raw.length);
    out.forEach((s, i) => {
      const r = raw[i]!, what = `${id}, ball ${ball}, ${withBall ? 'with' : 'without'} it, slot ${s.slot}`;
      assert.ok(Math.abs(s.x - cl(r.x, 7, 97)) <= 5 + 1e-6, `${what}: moved ${(s.x - r.x).toFixed(1)} m along the pitch`);
      assert.ok(Math.abs(s.y - cl(r.y, 8, 60)) <= 5 + 1e-6, `${what}: moved ${(s.y - r.y).toFixed(1)} m across the pitch`);
      assert.ok(s.x >= 7 - 1e-6 && s.x <= 97 + 1e-6 && s.y >= 8 - 1e-6 && s.y <= 60 + 1e-6, `${what}: off the pitch`);
    });
  }
});

test('a back line is split sideways instead of pushed up and down the pitch', () => {
  const line: Spot[] = [20, 29, 38, 47].map((y, i) => ({ slot: i, unit: 'Defence', x: 40, y })), out = apart(line, 14, 11, 7, 97);
  assert.deepEqual(out.map((s) => s.x), line.map((s) => s.x));
  out.slice(1).forEach((s, i) => assert.ok(s.y - out[i]!.y >= 11 - 1e-6 && s.slot > out[i]!.slot, `slot ${s.slot} only ${(s.y - out[i]!.y).toFixed(1)} m from the next`));
  assert.deepEqual(line.map((s) => s.y), [20, 29, 38, 47], 'the shape passed in is left alone');
});
