/** Loans: what they cost, who is lent, and that a man does not play against his own club. Transfers and Seasons v2, step 5. */
import assert from 'node:assert/strict';
import { createRng } from '@bl/shared';
import { test } from 'node:test';
import { barred, billOf, conditionIn, firstContracts, giveBack, lend, loanEnds, loanFee, makeWorld, pickLineup, startSeason } from '../src/index.ts';

test('a loan costs less in January, and more when the owner goes on paying a part of the wage', () => {
  assert.equal(loanEnds('2026-07-10'), '2027-06-30'); assert.equal(loanEnds('2027-01-10'), '2027-06-30');
  const all = loanFee(10e6, 50e3, 1, '2026-07-10'), half = loanFee(10e6, 50e3, 0.5, '2026-07-10'), late = loanFee(10e6, 50e3, 1, '2027-01-10'); assert.equal(all, 800e3); assert.equal(half, 1.1e6); assert.ok(late > 300e3 && late < 500e3);
});
test('he is part of the other team, both clubs pay, he sits out against his own, and comes back whole', () => {
  const world = makeWorld(createRng('loan'), 'loan'), seasons = [startSeason(world, 1, [10]), startSeason(world, 2, [10])] as const, contracts = firstContracts(world, seasons, [10]), x = seasons[0], f = x.fixtures.find((q) => q.round === 1)!, from = f.home, to = f.away;
  const old = x.clubs.get(from)!, there = x.clubs.get(to)!, p = old.squad[5]!, wage = contracts.get(p.id)!.wage, bills = [billOf(old, contracts), billOf(there, contracts)], own = x.players.get(p.id)!, sizes = [old.squad.length, there.squad.length];
  const q = lend(world, seasons, contracts, { p, own }, from, to, 0.5, '2026-07-10'); assert.deepEqual([old.squad.length, there.squad.length], [sizes[0]! - 1, sizes[1]! + 1]);
  const part = Math.round(wage * 0.5); assert.deepEqual([billOf(old, contracts), billOf(there, contracts)], [bills[0]! - part, bills[1]! + part]);
  assert.equal(barred(x, p.id), true); assert.equal(conditionIn(x)(q).suspended, true); assert.ok(!pickLineup(there.squad, x.bosses.get(to)!.system, conditionIn(x))!.xi.some((m) => m.id === p.id));
  x.results.push({ round: 1, home: from, away: to, score: [0, 0] } as never); assert.equal(barred(x, p.id), false);
  giveBack(world, seasons, contracts, { p: q, own: x.players.get(p.id)! }); assert.deepEqual([billOf(old, contracts), billOf(there, contracts)], bills); assert.deepEqual([old.squad.length, there.squad.length], sizes); assert.equal(contracts.get(p.id)!.loan, undefined); assert.equal(x.players.get(p.id)!.lent, undefined);
});
