import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WAIT, Waiting } from '../src/waiting.ts';

const evening = (timer?: number) => { const w = new Waiting([1, 2, 3], timer); w.here(1, true, 0); w.here(2, true, 0); return w; };
test('it waits for whoever is present, and never for whoever has not come', () => {
  const w = evening(0);
  assert.deepEqual([1, 2, 3].map((id) => w.of(id, 0)), ['choosing', 'choosing', 'away']);
  w.ready(1, true, 10); assert.equal(w.due(10), false); assert.equal(w.due(1e6), false, 'no clock, no end');
  w.ready(2, true, 20); assert.equal(w.due(20), true);
  w.again(); assert.equal(w.due(30), false, 'nobody is ready, so nothing starts');
  w.away(1, true, 40); w.away(2, true, 40); assert.equal(w.due(1e6), false, 'not even when all are away');
});
test('the clock runs from the first ready, and stops when nobody is', () => {
  const w = evening();
  w.ready(1, true, 100); assert.equal(w.until, 100 + WAIT.timer); w.ready(2, false, 150); assert.equal(w.until, 100 + WAIT.timer);
  assert.equal(w.due(279), false); assert.equal(w.due(280), true); assert.equal(w.more(WAIT.more), true); assert.equal(w.due(280), false); assert.equal(w.next(200), 340);
  w.ready(1, false, 200); assert.equal(w.until, undefined); assert.equal(w.more(60), false);
  w.ready(1, true, 300); w.limit(90, 310); assert.equal(w.until, 400); w.limit(0, 320); assert.equal(w.until, undefined);
});
test('a lost connection counts for a minute, and a ready man who drops stays ready', () => {
  const w = evening(0);
  w.ready(1, true, 0); w.here(2, false, 10); assert.equal(w.of(2, 69), 'lost'); assert.equal(w.due(69), false); assert.equal(w.next(20), 70); assert.equal(w.due(70), true);
  w.here(1, false, 80); assert.equal(w.of(1, 500), 'ready');
});
test('away lasts through a reload, and ends after a real absence', () => {
  const w = evening();
  w.away(2, true, 0); w.here(2, false, 100); w.here(2, true, 102); assert.equal(w.of(2, 102), 'away');
  w.here(2, false, 200); w.here(2, true, 5000); assert.equal(w.of(2, 5000), 'choosing');
  w.away(2, true, 5001); w.ready(2, true, 5002); assert.equal(w.of(2, 5002), 'ready', 'pressing Ready means he is back');
});
