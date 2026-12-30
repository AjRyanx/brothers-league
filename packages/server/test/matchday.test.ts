import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crowdShare, MATCHDAY } from '../src/matchday.ts';

test('cheap is always full, dear empties when you lose', () => {
  assert.ok(crowdShare('cheap', 16, 5, false, false) > 0.95);
  assert.ok(crowdShare('dear', 12, 5, false, false) < 0.6);
  assert.ok(crowdShare('dear', 1, 0, true, false) > 0.9);
  // a cheap seat brings less in than a full normal one, a dear one more only while you win
  const take = (p: 'cheap' | 'normal' | 'dear', place: number, lost: number) => MATCHDAY.price[p] * crowdShare(p, place, lost, false, false);
  assert.ok(take('dear', 2, 0) > take('normal', 2, 0));
  assert.ok(take('dear', 15, 4) < take('normal', 15, 4));
  assert.ok(take('cheap', 8, 2) < take('normal', 8, 2));
});
