import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLogger, createRng } from '../src/index.ts';

const take = (r: { next(): number }, n: number) => Array.from({ length: n }, () => r.next());
test('the same seed gives the same numbers, another seed does not', () => {
  assert.deepEqual(take(createRng(7), 50), take(createRng(7), 50));
  assert.notDeepEqual(take(createRng(7), 50), take(createRng(8), 50));
});
test('a named stream does not depend on how much the parent was used', () => {
  const a = createRng('save'), b = createRng('save');
  take(a, 500);
  assert.deepEqual(take(a.stream('club/3'), 20), take(b.stream('club/3'), 20));
  assert.notDeepEqual(take(a.stream('club/3'), 20), take(a.stream('club/4'), 20));
});
test('numbers are spread evenly and stay in range', () => {
  const r = createRng(1), n = 200_000, xs = take(r, n), dice = new Array(6).fill(0);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  assert.ok(Math.abs(xs.reduce((s, x) => s + x) / n - 0.5) < 0.005);
  for (let i = 0; i < 60_000; i++) dice[r.int(1, 6) - 1]++;
  assert.ok(dice.every((d) => Math.abs(d - 10_000) < 500), String(dice));
  const g = Array.from({ length: n }, () => r.normal(10, 2)), mean = g.reduce((s, x) => s + x) / n;
  assert.ok(Math.abs(mean - 10) < 0.05 && Math.abs(Math.sqrt(g.reduce((s, x) => s + (x - mean) ** 2, 0) / n) - 2) < 0.05);
});
test('the log leaves out lines below its level', () => {
  const out: string[] = [], l = createLogger('info', (s) => out.push(s), () => new Date(0));
  l.log('debug', 'no'); l.log('warn', 'yes', { seed: 3 });
  assert.deepEqual(out.map((s) => JSON.parse(s)), [{ at: '1970-01-01T00:00:00.000Z', level: 'warn', message: 'yes', seed: 3 }]);
});
