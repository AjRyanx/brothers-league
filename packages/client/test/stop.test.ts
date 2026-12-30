/** Never more than three people at one stop, unless they are people who can't wait. Plan: Staff (v1). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atOneStop } from '../src/stop.ts';
const ask = (...ids: string[]) => ids.map((id) => ({ id })), until = new Map([['a', '2026-09-09'], ['b', '2026-09-02'], ['c', '2026-09-05'], ['d', '2026-09-03']]), ids = (x: { id: string }[]) => x.map((a) => a.id).join();
test('three at a stop, the most pressing first, and an answer does not bring the next one the same day', () => {
  assert.equal(ids(atOneStop(ask('bid', 'a', 'b', 'c', 'd'), until, 'one')), 'bid,b,d'); assert.equal(ids(atOneStop(ask('bid', 'a', 'c', 'd'), until, 'one')), 'bid,d');
  assert.equal(ids(atOneStop(ask('a', 'c', 'd'), until, 'two')), 'a,c,d'); assert.equal(ids(atOneStop(ask('w', 'x', 'y', 'z', 'a'), until, 'three')), 'w,x,y,z', 'what can cost him a man is never left out');
});
