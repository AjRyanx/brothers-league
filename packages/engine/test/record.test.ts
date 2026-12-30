/** What a judge of men always gets wrong: said only when it is no chance. Plan: Moneyball (v1), section 7. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Habit, LOOKBACK, patternOf } from '@bl/engine';
import { createRng } from '@bl/shared';

const men = (n: number, seed: string, more: number, kind: Habit = 'young') => { const r = createRng(seed); return Array.from({ length: n }, (_, i) => { const it = i % 2 === 0; return { kinds: it ? [kind] : [], miss: r.normal(0, 2) + (it ? more : 0) }; }); };
test('a clear weakness is named, with its direction and how many it rests on', () => {
  const p = patternOf(men(24, 'a', 6))!; assert.equal(p.kind, 'young'); assert.equal(p.high, true); assert.equal(p.of, 12); assert.ok(p.n / p.of >= LOOKBACK.share);
  assert.equal(patternOf(men(24, 'a', -6, 'old'))!.high, false);
});
test('nothing is said about too few men, and hardly ever by chance', () => {
  assert.equal(patternOf(men(LOOKBACK.judged - 1, 'b', 9)), undefined); assert.equal(patternOf([]), undefined);
  let wrong = 0; for (let i = 0; i < 400; i++) if (patternOf(men(30, `c${i}`, 0))) wrong++; assert.ok(wrong <= 8, `${wrong} of 400`);
});
