/** Clear chances end as in real football, and nobody turns his back on one. `npm run clear` measures it over more matches. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNED } from '@bl/engine';
import { clear, kindOf } from '../src/clear.ts';

const man = (x: number, y: number, gk = false) => ({ x, y, gk, off: false, t: 1 });
test('what people call it: a tap-in, an open goal, a man in the way', () => {
  assert.equal(kindOf(100.5, 34, [man(104, 34, true)], false, false), 'tap-in'); assert.equal(kindOf(98, 34, [man(96, 38, true)], false, false), 'open goal');
  assert.equal(kindOf(98, 34, [man(104, 34, true), man(100, 34)], false, false), 'men in the way, up to 11 m'); assert.equal(kindOf(98, 34, [man(104, 34, true)], false, false), 'clear, 6 to 11 m');
});
const o = clear(0, 70, TUNED), s = (k: string) => o[k] ?? 0, share = (...k: string[]) => k.reduce((a, b) => a + s(`${b} goal`), 0) / Math.max(1, k.reduce((a, b) => a + s(b), 0));
test('from close by, with nobody in the way, it often goes in', () => {
  assert.ok(share('open goal', 'tap-in') > 0.45, `${share('open goal', 'tap-in')}`); assert.ok(share('clear, 6 to 11 m') > 0.17, `${share('clear, 6 to 11 m')}`);
  assert.ok(share('open goal', 'tap-in') > share('clear, 6 to 11 m') && share('clear, 6 to 11 m') > share('men in the way, 11 to 18 m'));
});
test('who can shoot does not play it back', () => { assert.ok(s('could shoot, passed') / s('matches') < 1.6); assert.ok(s('could shoot, played back') / s('matches') < 0.5); });
test('and the match stays a football match', () => { const g = s('goals') / s('matches'); assert.ok(g > 2.4 && g < 4, `${g} goals`); });
