/** Wing Play, step 5, on the pitch: a few whole matches with the new behaviour and without it */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNED } from '@bl/engine';
import { type Box, offball } from '../src/offball.ts';

const N = 10, off = { ...TUNED, offers: 0, makesRoom: 0, goesBack: 0 }, sums = (b: Box, K = TUNED) => { const l = offball(b, 0, N, K); return (k: string) => l.reduce((a, m) => a + (m[k] ?? 0), 0); }, part = (s: (k: string) => number, a: string, b: string) => s(a) / s(b);
test('a winger makes room for his full-back, and is at the far post more often', () => {
  const now = sums({ role: 'winger' }), was = sums({ role: 'winger' }, off); assert.ok(part(now, 'comes in by', 'his full-back goes') > part(was, 'comes in by', 'his full-back goes') + 2.5); assert.ok(part(now, 'there for it', 'crosses from the other side') > part(was, 'there for it', 'crosses from the other side')); assert.ok(now('runs') < was('runs') * 0.7);
});
test('who works hard goes back with their full-back, who does not leaves him to the others, and a job counts for more', () => {
  const with_ = (b: Partial<Box>) => part(sums({ role: 'winger', ...b }), 'with him', 'their full-back is up'), lazy = with_({ work: 40 }), hard = with_({ work: 90 }), up = with_({ out: 'stay up' }), back = with_({ out: 'track back' });
  assert.ok(hard > lazy + 0.1, `${lazy} ${hard}`); assert.ok(back > 0.9 && up < 0.75, `${back} ${up}`);
});
