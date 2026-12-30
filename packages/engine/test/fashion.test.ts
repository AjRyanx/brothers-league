/** The market learns from signings. Plan: Moneyball (v1), step 6. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageAt, believed, type Bought, dataClubs, FASHION, type Fashion, fashionOf, FIGURES, hotIn, learn, makeWorld, MEN, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';

const at = FIGURES.findIndex((f) => f.id === 'tackles'), rng = createRng('fashion'), man = (tackles?: number) => FIGURES.map((_, i) => (i === at && tackles !== undefined ? tackles : rng.int(0, 100)));
const plain = (n = 22): Bought[] => Array.from({ length: n }, () => ({ work: 'DM', above: man(), more: rng.normal(0, 3), weight: 1 })), mine = (more: number): Bought[] => Array.from({ length: 4 }, () => ({ work: 'DM', above: man(95), more, weight: FASHION.manager }));
test('what good signings have in common gets dearer, and out of fashion when nobody buys it any more', () => {
  let now: Fashion = {}; const by: number[] = []; for (let i = 0; i < 4; i++) { now = learn(now, [...plain(), ...mine(2)]); by.push(now.tackles ?? 0); }
  assert.ok(by[0]! > 0.1 && by[3]! > by[0]! * 1.5, by.join()); assert.ok(hotIn([], now).includes('tackles')); assert.equal(Math.max(...Object.values(now)), now.tackles);
  assert.ok(fashionOf(now, 'DM', man(100)) > fashionOf(now, 'DM', man(0))); assert.ok(Math.abs(fashionOf({ tackles: 9 }, 'DM', man(100))) <= FASHION.man);
  for (let i = 0; i < 9; i++) now = learn(now, []); assert.deepEqual(hotIn(['tackles'], now), []);
});
test('men who turned out much worse than believed are not copied, and few signings teach nothing', () => {
  const good = learn({}, [...plain(), ...mine(3)]).tackles ?? 0, bad = learn({}, [...plain(), ...mine(-6)]).tackles ?? 0; assert.ok(good > bad + 0.1, `${good} ${bad}`);
  assert.deepEqual(learn({}, plain(FASHION.least - 1)), {});
});
test('every figure has its words, the market reads what is written on a man, and four clubs buy by numbers', () => {
  for (const f of FIGURES) assert.ok(MEN[f.id], f.id);
  const world = makeWorld(createRng('fashion'), 'fashion'), s = startSeason(world, 1, []), c = [...s.clubs.values()][3]!, p = c.squad.find((q) => Math.abs(believed(world.seed, q, s.players.get(q.id)!, ageAt(q, world.year), c)) > 0)!, o = s.players.get(p.id)!, was = believed(world.seed, p, { ...o, buzz: 0 }, 25, c);
  assert.ok(believed(world.seed, p, { ...o, buzz: 1 }, 25, c) > was); assert.ok(believed(world.seed, p, { ...o, buzz: -1 }, 25, c) < was);
  const ids = world.clubs.map((q) => q.id).slice(0, 32), four = dataClubs('x', ids, new Set()); assert.equal(four.length, 4); assert.ok(!dataClubs('x', ids, new Set([four[0]!])).includes(four[0]!)); assert.deepEqual(dataClubs('x', ids, new Set()), four);
});
