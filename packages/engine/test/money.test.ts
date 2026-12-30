/** Prices, wages, contracts and budgets by themselves. Transfers and Seasons v2, sections 6 and 9. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { askedFor, billOf, INCOME, firstContracts, firstPurses, juneMoney, junePurses, makeWorld, nextContracts, outlook, shiftPurse, startSeason, valueOf, wageFor, type Season } from '../src/index.ts';

const near = (a: number, b: number, off = 0.06) => assert.ok(Math.abs(a / b - 1) <= off, `${a}, wanted ${b}`);
test('a price follows what he shows, his age, his promise and his contract', () => {
  near(valueOf(75, 75, 27, false, 4), 7.8e6); near(valueOf(84, 84, 27, false, 4), 52e6); near(wageFor(75, 27), 54e3); near(wageFor(84, 27), 275e3, 0.08);
  const full = valueOf(80, 80, 27, false, 5); near(valueOf(80, 80, 27, false, 2), full * 0.85); near(valueOf(80, 80, 27, false, 1), full * 0.6); near(valueOf(80, 80, 27, false, 0.2), full * 0.3);
  for (let y = 0; y < 5; y += 0.1) assert.ok(valueOf(80, 80, 27, false, y) <= valueOf(80, 80, 27, false, y + 0.1), 'a longer contract never makes him cheaper');
  for (let a = 28; a < 38; a++) for (const keeper of [false, true]) assert.ok(valueOf(80, 80, a + 1, keeper, 3) <= valueOf(80, 80, a, keeper, 3));
  assert.ok(valueOf(80, 80, 32, true, 3) > valueOf(80, 80, 32, false, 3)); assert.ok(valueOf(70, 85, 19, false, 3) > valueOf(70, 72, 19, false, 3) * 1.4); assert.ok(valueOf(70, 85, 28, false, 3) <= valueOf(70, 72, 28, false, 3) * 1.05, 'potential premium tapers away by age 28'); assert.ok(valueOf(70, 85, 26, true, 3) > valueOf(70, 85, 26, false, 3), 'keepers retain the potential premium three years later');
  assert.ok(wageFor(80, 31) < wageFor(80, 30)); assert.equal(askedFor(10e6, 'key', 's', 2026, 1), 13e6); assert.equal(askedFor(10e6, undefined, 's', 2026, 7), askedFor(10e6, undefined, 's', 2026, 7)); assert.ok(askedFor(10e6, 'spare', 's', 2026, 1) < 10e6);
});
test('contracts and budgets of a league, and what a summer makes of them', () => {
  const w = makeWorld(createRng('cash'), 'cash'), seasons: [Season, Season] = [startSeason(w, 1), startSeason(w, 2)], ids = [9, 10, 11], c = firstContracts(w, seasons, ids), purses = firstPurses(w, c, ids);
  assert.deepEqual(firstContracts(w, seasons, ids), c, 'the same league gives the same contracts'); assert.equal(c.size, w.clubs.flatMap((q) => q.squad).length);
  for (const id of ids) { assert.equal(purses.get(id)!.money, 20e6); assert.ok(w.clubs[id - 1]!.squad.filter((p) => c.get(p.id)!.ends === '2027-06-30').length <= 3); }
  assert.equal(juneMoney(1, 1), 30e6); assert.equal(juneMoney(1, 16), 14e6); assert.equal(juneMoney(1, 9), juneMoney(1, 6)); assert.ok(juneMoney(1, 9) > juneMoney(1, 8)); assert.equal(juneMoney(2, 1, 'up'), 14e6); assert.equal(juneMoney(1, 15, 'down'), 8e6); assert.equal(juneMoney(2, 16), 1.5e6);
  // the lower club always wins: numbers from the bottom of the table up
  for (const x of seasons) for (const f of x.fixtures) x.results.push({ ...f, score: f.home < f.away ? [1, 0] : [0, 1] });
  const next = junePurses(w, seasons, c, purses, ids); for (const q of w.clubs) { const g = next.get(q.id)!; assert.equal(g.purse.money, ids.includes(q.id) ? 20e6 + g.got : g.got + INCOME.steady[q.id <= 14 || q.id === 17 || q.id === 18 ? 1 : 2]); assert.equal(g.cut, undefined); assert.ok(g.purse.wages >= billOf(q, c) && g.purse.year === 2027); }
  assert.equal(next.get(1)!.got, 30e6); assert.equal(next.get(16)!.got, 8e6); assert.equal(next.get(17)!.got, 14e6);
  // a brother in the bottom two gets the prize of his place, and then loses a quarter of all he has
  const low = junePurses(w, seasons, c, purses, [16]).get(16)!; assert.equal(low.got, 14e6); assert.equal(low.cut, Math.round((purses.get(16)!.money + 14e6) / 4)); assert.equal(low.purse.money, purses.get(16)!.money + 14e6 - low.cut!);
  const later = { ...w, year: 2027 }, on = nextContracts(later, seasons.map((x) => ({ ...x, world: later })), c, ids);
  for (const [id, x] of on.contracts) { const old = c.get(id)!; assert.ok(x.ends > '2027-06-30'); if (old.ends > '2027-06-30') assert.equal(x, old); else assert.ok(on.renewed.some((r) => r.id === id && r.now === x.wage)); }
  for (const r of on.renewed) if (ids.includes(r.club)) assert.equal(r.ends, '2028-06-30');
  // a price may be worked out from what anybody can guess, and that guess is not the truth itself
  const off = w.clubs.flatMap((q) => q.squad).slice(0, 200).map((p) => { const [lo, hi] = outlook(w.seed, p, seasons[0].players.get(p.id)!.memory, 22); return hi - lo; }); assert.ok(off.filter((d) => d >= 4).length > 120);
});
test('budget slider moves funds cleanly between transfers and monthly wages at 12:1', () => {
  const start = { money: 20e6, wages: 500e3, year: 2026 };
  const toWages = shiftPurse(start, 600e3, 0, 400e3);
  assert.deepEqual(toWages, { money: 18.8e6, wages: 600e3, year: 2026 });
  const toTransfers = shiftPurse(toWages as typeof start, 400e3, 0, 400e3);
  assert.deepEqual(toTransfers, { money: 21.2e6, wages: 400e3, year: 2026 });
  assert.equal(typeof shiftPurse(start, 350e3, 0, 400e3), 'string');
  assert.equal(typeof shiftPurse(start, 2_500e3, 0, 400e3), 'string');
});
