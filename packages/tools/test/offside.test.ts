import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playMatch, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { sampleTeam, STYLES } from '../src/teams.ts';

const offsides = (style: string, staysOnside: boolean, n = 24) => {
  let total = 0;
  for (let i = 0; i < n; i++) {
    const rng = createRng(`offside/${i}`);
    total += playMatch({ home: sampleTeam(rng.stream('a'), 50, STYLES[style]), away: sampleTeam(rng.stream('b'), 50), seed: i + 1, neutral: true }, { ...TUNED, staysOnside }).st[0].off;
  }
  return total / n;
};
test('low-block players no longer stand offside', () => {
  const before = offsides('block', false), after = offsides('block', true);
  assert.ok(before > 15, `expected the original bug to show, got ${before}`);
  assert.ok(after <= 4, `expected 4 or fewer, got ${after}`);
});
test('a high press stays within the offside limit', () => assert.ok(offsides('press', true) <= 4));
