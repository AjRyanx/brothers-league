/** In the box: whoever can see the goal shoots, whatever his position. `npm run box` measures it over more matches. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNED } from '@bl/engine';
import { box } from '../src/box.ts';

const now = box(0, 40, TUNED), before = box(0, 40, { ...TUNED, decisive: 0, trueChance: 0 }), share = (o: Record<string, number>, how: string) => (o[`sight ${how}`] ?? 0) / o.sights!;
test('a man who sees the goal shoots, and does it quickly', () => {
  assert.ok(now.sights! > 80, `${now.sights}`); assert.ok(share(now, 'shot') > 0.65, `${share(now, 'shot')}`); assert.ok(share(now, 'shot') > share(before, 'shot') + 0.25);
  assert.ok(now['to shot']! / now['sight shot']! < 0.8); assert.ok(share(now, 'lost') < 0.18, `${share(now, 'lost')}`);
});
test('a pass from there is one to a man who does better', () => { assert.ok(share(now, 'pass') < 0.24, `${share(now, 'pass')}`); assert.ok(share(now, 'pass') < share(before, 'pass') * 0.6, `${share(before, 'pass')} before`); });
test('not only strikers', () => { for (const k of ['wide man', 'midfielder']) assert.ok(now[`${k} shots`]! / now[`${k} sights`]! > 0.5, k); });
