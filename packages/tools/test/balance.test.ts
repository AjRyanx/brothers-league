/** The sums of `npm run balance`, on a made-up game whose rules we know */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { averages, type Goal, knobs, learn, type Pair, propose, scoreOf, type Values, writeIn } from '../src/balance-sums.ts';
import type { Report } from '../src/one-season.ts';

const rng = createRng('balance-test'), N = 40, RULE = [[3, 0, -1], [0, 0.5, 0.1], [0, 0, 2]];
const goals: Goal[] = [30, 3, 20].map((want, i) => ({ key: `g${i}`, name: `g${i}`, division: 1, want, slack: want / 20, weight: 1 }));
const truth = (z: number[]) => [36, 2.4, 25].map((v, g) => v + RULE[g]!.reduce((a, e, i) => a + e * z[i]!, 0));

test('it learns which number does what, and not from luck', () => {
  const pairs: Pair[] = Array.from({ length: 72 }, () => { const z = Array.from({ length: N }, () => (rng.next() < 0.5 ? -2 : 2)); return { z, d: RULE.map((r) => r.reduce((a, e, i) => a + e * z[i]!, 0) + rng.normal(0, 0.8)) }; });
  const effect = learn(pairs, N, 3); RULE.forEach((r, g) => r.forEach((e, i) => assert.ok(Math.abs(effect[g]![i]! - e) < 0.45, `${g} ${i}: ${effect[g]![i]}, really ${e}`)));
  const z = propose(goals, truth(Array(N).fill(0)), effect, Array.from({ length: N }, () => [-9, 9] as const), 3), after = truth(z);
  assert.ok(scoreOf(goals, after) < 0.25 * scoreOf(goals, truth(Array(N).fill(0))), `${after}`); assert.ok(goals.every((g, i) => Math.abs(after[i]! - g.want) < 1.5 * g.slack), `${after}`); assert.ok(z.every((v) => Math.abs(v) <= 3));
});
test('it stays inside the room it has', () => {
  const z = propose(goals, truth([0, 0, 0]), RULE, [[-0.5, 9], [-9, 0.25], [-9, 9]], 3); assert.ok(z[0]! >= -0.5 && z[1]! <= 0.25);
});
test('it only moves how often things happen, all of them real settings', () => {
  const l = knobs(TUNED as unknown as Values); assert.ok(l.length > 35); for (const k of l) { assert.ok(k.key in TUNED); assert.ok(k.lo <= (TUNED as unknown as Values)[k.key]! && k.hi >= (TUNED as unknown as Values)[k.key]!, k.key); assert.ok(k.step > 0); }
  for (const k of ['holds', 'flat', 'goalSide', 'push', 'brake', 'fair', 'reckless', 'press', 'patience', 'roams', /* never worse finishing */ 'openness', 'onTarget', 'headerFactor', 'alone', 'aloneTarget']) assert.ok(!l.some((x) => x.key === k), k);
});
test('it writes into TUNED only, and only over the number it started from', () => {
  const text = readFileSync(new URL('../../engine/src/match/tunables.ts', import.meta.url), 'utf8'), from = { openness: TUNED.openness, passError: TUNED.passError, crossing: TUNED.crossing }, r = writeIn(text, from, { ...from, openness: 0.123, passError: 1.77 }), at = text.indexOf('export const TUNED');
  assert.deepEqual(r.done, ['openness', 'passError']); assert.equal(r.text.slice(0, at), text.slice(0, at)); assert.match(r.text.slice(at), /\bopenness: 0\.123,/); assert.match(r.text.slice(at), /\bpassError: 1\.77,/); assert.ok(r.text.includes(`crossing: ${TUNED.crossing}`));
  assert.deepEqual(writeIn(text, { openness: 5 }, { openness: 6 }), { text, done: [], not: ['openness'] });
});
test('one broken value does not stop everything', () => {
  const g: Goal = { ...goals[0]!, key: 'bestDefence' }, r = (bestSheets: number) => ({ division: 1, bestSheets }) as unknown as Report; assert.deepEqual(averages([g], [r(10), r(-Infinity), r(20)]), [15]);
});
