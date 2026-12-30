/** Two sizes of money: leagues from before keep theirs, new ones are at real size */
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createRng } from '@bl/shared';
import { firstContracts, firstPurses, makeWorld, MONEY, startMoney, startSeason, useEconomy, valueOf, wageFor } from '../src/index.ts';

after(() => useEconomy(false));
const purses = () => { const w = makeWorld(createRng('size'), 'size'), seasons = [startSeason(w, 1), startSeason(w, 2)] as const, c = firstContracts(w, seasons, [1]); return { w, p: firstPurses(w, c, [1, 16]) }; };

test('a league from before keeps the same 20m for every manager and its prices', () => {
  useEconomy(false); const { p } = purses();
  assert.equal(p.get(1)!.money, 20e6); assert.equal(p.get(16)!.money, 20e6); assert.equal(MONEY.price, 5000);
});

test('at real size a club starts with what its name is worth', () => {
  useEconomy(true); const { w, p } = purses();
  assert.equal(p.get(1)!.money, 200e6); assert.equal(p.get(16)!.money, 30e6); assert.equal(p.get(17)!.money, 30e6); assert.equal(p.get(32)!.money, 6e6);
  for (let id = 2; id <= 16; id++) assert.ok(p.get(id)!.money < p.get(id - 1)!.money);
  assert.equal(startMoney(w, w.clubs[0]!), 200e6);
  assert.ok(valueOf(84, 84, 27, false, 4) > 80e6 && valueOf(84, 84, 27, false, 4) < 110e6); assert.ok(wageFor(84, 27) > 1e6);
});

test('switching back gives the old figures again', () => {
  useEconomy(true); useEconomy(false);
  assert.equal(MONEY.price, 5000); assert.equal(MONEY.wage, 100); assert.equal(MONEY.ladder, undefined);
});
