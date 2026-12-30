/** Wing Play, step 5: a wide man without the ball. `npm run offball` shows what becomes of it in matches. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { across, goesBack, habitsOf, nextOffer, type RoleId, roomFor, type WideSight } from '../src/index.ts';
import type { Playstyle } from '@bl/shared';

const even = () => 0.5, see = (x: Partial<WideSight> = {}, role: RoleId = 'winger', style?: Playstyle): WideSight => ({ x: 72, y: 60, bx: 60, by: 40, side: 1, line: 80, foes: [], habits: habitsOf(role, [], style, 'RW'), reads: 0.6, quick: 0.6, legs: 1, free: true, broke: false, aim: 'any', box: true, ...x });
/** how often each answer comes, over a hundred looks */
const often = (s: WideSight) => { const n: Record<string, number> = {}; let a = 1; const luck = () => (a = (a * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 400; i++) { const k = nextOffer(s, luck).kind; n[k] = (n[k] ?? 0) + 1; } return (k: string) => (n[k] ?? 0) / 400; };
test('the ball is out wide on the other side: he comes in to the far post, on his own side of the goal', () => {
  const go = nextOffer(see({ bx: 88, by: 8, line: 90 }), even); assert.equal(go.kind, 'far'); assert.ok(go.x > 94 && go.y > 36 && go.y < 44);
  const left = nextOffer(see({ bx: 88, by: 60, y: 8, side: -1, line: 90 }), even); assert.equal(left.kind, 'far'); assert.equal(left.y - 34, 34 - go.y);
  assert.ok(across(8, 1) && !across(60, 1) && across(60, -1));
});
test('who may not go into the box stays outside it, and never runs behind them', () => { const f = often(see({ bx: 88, by: 8, line: 90, box: false })), g = often(see({ box: false })); assert.equal(f('far'), 0); assert.ok(f('edge') > 0.3); assert.equal(g('behind'), 0); });
test('each playstyle does it in his own way', () => {
  const far = (s?: Playstyle) => often(see({ bx: 61, by: 10, line: 78 }, 'winger', s))('far'), behind = (s?: Playstyle) => often(see({}, 'winger', s))('behind');
  assert.ok(far('runner') > far() && far() > far('crosser') && far('crosser') > far('creator'), `${far('runner')} ${far()} ${far('crosser')} ${far('creator')}`); assert.ok(behind('speedster') > behind() && behind() > behind('creator'));
  const pressed = see({ free: false }, 'winger'), feet = (s?: Playstyle) => often({ ...pressed, habits: habitsOf('winger', [], s, 'RW') })('feet'); assert.ok(feet('trickster') > feet());
  assert.ok(often(see({}, 'wide playmaker', 'creator'))('between') > often(see())('between'));
});
test('just won, he goes at once; tired, he goes less', () => { const f = (x: Partial<WideSight>) => often(see(x))('behind'); assert.ok(f({ broke: true }) > f({}) + 0.2); assert.ok(f({ legs: 0.2 }) < f({})); });
test('he moves to where his full-back is not', () => { assert.ok(roomFor('round', 1) < 48 && roomFor('round', 1) > 34); assert.ok(roomFor('inside', 1) > 60); assert.equal(roomFor('round', 1) - 34, 34 - roomFor('round', -1)); });
test('going back: work rate, his legs and his job decide', () => {
  const g = (x = {}) => goesBack({ work: 0, legs: 1, hold: 0, duty: 0, press: 0, told: false, ...x });
  assert.ok(g({ work: 0.8 }) > g() + 0.15 && g({ work: -0.8 }) < g() - 0.15); assert.ok(g({ legs: 0.3 }) < g() - 0.1); assert.ok(g({ hold: -7 }) > 0.95 && g({ hold: 7 }) < 0.3); assert.ok(g({ told: true }) > g()); assert.ok(g({ press: 3 }) > g());
});
