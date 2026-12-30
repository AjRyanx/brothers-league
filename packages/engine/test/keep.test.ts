/** Selling and keeping: clauses, what clubs pay, January's renewals, and contracts that end. Transfers and Seasons v2, step 4. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { ambitious, ageAt, clauseAt, dropMan, firstClauses, firstContracts, KEEP, lastHalf, makeWorld, nextContracts, releaseCost, renewNeeded, ROUNDS, shownOf, startSeason, willPay } from '../src/index.ts';

const league = () => { const world = makeWorld(createRng('keep'), 'keep'), seasons = [startSeason(world, 1, [10]), startSeason(world, 2, [10])] as const, contracts = firstContracts(world, seasons, [10]); return { world, seasons: [...seasons], contracts }; };
test('about a quarter of the best have a clause, none of his own, and nobody loses one', () => {
  const { world, seasons, contracts } = league(); firstClauses(world, seasons, contracts, [10]); const with_ = [...contracts].filter(([, c]) => c.clause); assert.ok(with_.length >= 20 && with_.length < 60, String(with_.length));
  assert.ok(world.clubs.find((c) => c.id === 10)!.squad.every((p) => !contracts.get(p.id)!.clause)); const was = structuredClone(with_); firstClauses(world, seasons, contracts, [10]); assert.deepEqual([...contracts].filter(([, c]) => c.clause), was);
});
test('a clause is 1.5 to 3 times his worth, clubs never pay more than he costs, and about a third ask for one', () => {
  for (let i = 1; i < 300; i++) { const c = clauseAt(10e6, 'x', 2026, i), p = willPay(10e6, i % 2 ? 0 : 1, 'x', 2026, 3, i); assert.ok(c >= 15e6 && c <= 30e6); assert.ok(p >= 8e6 && p <= 10.3e6); }
  const n = Array.from({ length: 1000 }, (_, i) => ambitious('x', i, 24)).filter(Boolean).length; assert.ok(n > 240 && n < 360); assert.equal(ambitious('x', 1, 34), false); assert.equal(releaseCost({ wage: 50e3, ends: '2028-06-30' }, '2026-07-01'), 600e3); assert.deepEqual(ROUNDS, [1140, 1200, 1260, 1320, 1380]);
});
test('in January clubs renew most of the men they need, and in summer his own contracts just end', () => {
  const { world, seasons, contracts } = league(), last = () => [...contracts].filter(([, c]) => lastHalf(c.ends, '2027-01-01')).map(([id]) => id), mine = new Set(world.clubs.find((c) => c.id === 10)!.squad.map((p) => p.id)), before = last(); renewNeeded(world, seasons, contracts, [10], '2027-01-01');
  const after = last(), theirs = (ids: number[]) => ids.filter((id) => !mine.has(id)).length; assert.ok(theirs(after) > 10 && theirs(after) < theirs(before) * 0.6, `${theirs(before)} to ${theirs(after)}`); assert.deepEqual(after.filter((id) => mine.has(id)), before.filter((id) => mine.has(id)));
  const next = { ...world, year: 2027 }, one = nextContracts(next, seasons, contracts, [10], true).contracts, two = nextContracts(next, seasons, contracts, [10]).contracts; for (const id of before.filter((i) => mine.has(i))) { assert.equal(one.get(id)!.ends, '2027-06-30'); assert.equal(two.get(id)!.ends, '2028-06-30'); }
});
test('somebody who is let go leaves nothing behind at his club', () => {
  const { seasons } = league(), x = seasons[0]!, c = x.clubs.get(10)!, p = c.squad[4]!, n = c.squad.length, got = dropMan(seasons, 10, p.id); assert.equal(got.p.id, p.id); assert.equal(c.squad.length, n - 1); assert.equal(x.players.has(p.id), false); assert.ok(![...x.pairs.keys()].some((k) => String(k).split(/\D/).includes(String(p.id)))); assert.ok(shownOf(p, got.own.memory) > 0 && ageAt(p, 2026) > 15); assert.ok(KEEP.men < KEEP.fill);
});
