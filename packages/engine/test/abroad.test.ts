/** The world market: who is there, and who comes and goes. The Crown (v2), step 7. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageAt, arrivals, type Free, KINDS_ABROAD, kindAbroad, outlook, remaining, sees, staffOf, valueOf, wanted, WORLD_MARKET } from '../src/index.ts';

const all = arrivals('s', '2026-07-01', 2026, [], 500_000), of = (men: Free[], kind: string, year = 2026) => men.filter((f) => kindAbroad(ageAt(f.p, year)) === kind), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
test('two hundred men of three kinds, in every position, always the same for a league', () => {
  assert.equal(all.length, 209); assert.deepEqual(all, arrivals('s', '2026-07-01', 2026, [], 500_000)); assert.equal(new Set(all.map((f) => f.p.id)).size, 209); assert.equal(new Set(all.map((f) => f.p.name)).size, 209); assert.ok(all.every((f) => f.p.id < 1e6), 'pairs of men are kept by two numbers below a million');
  for (const k of KINDS_ABROAD) { assert.equal(of(all, k).length, WORLD_MARKET.men[k]); for (const [pos, n] of wanted(k)) assert.equal(of(all, k).filter((f) => f.p.position === pos).length, n); }
  assert.ok(all.every((f) => f.abroad!.ends > '2027-01-01' && !['ENG', 'SCO', 'WAL', 'IRL'].includes(f.abroad!.country)));
});
test('talents are cheap and far from their best, mostly from South America and West Africa; old stars are good now', () => {
  const young = of(all, 'talent'), old = of(all, 'old'); assert.ok(young.every((f) => { const a = ageAt(f.p, 2026); return a >= 17 && a <= 21 && f.p.nationality === f.abroad!.country; })); assert.ok(young.filter((f) => ['BRA', 'ARG', 'NGA', 'GHA'].includes(f.p.nationality)).length > young.length * 0.65);
  assert.ok(mean(young.map((f) => f.p.potential - f.p.ability)) > 10); assert.ok(mean(old.map((f) => f.p.ability)) > mean(young.map((f) => f.p.ability)) + 10); assert.ok(old.every((f) => ageAt(f.p, 2026) >= 31));
  const price = (f: Free) => { const a = ageAt(f.p, 2026), [lo, hi] = outlook('s', f.p, f.own.memory, a); return valueOf(f.p.ability, Math.max(f.p.ability, (lo + hi) / 2), a, f.p.position === 'GK', 3); }, prices = young.map(price).sort((a, b) => a - b); assert.ok(prices[prices.length >> 1]! < 2e6);
});
test('in January some leave and in July most, everybody a year older, and the market is full again', () => {
  const jan = remaining('s', '2027-01-01', 2026, all, false, () => false), kept = remaining('s', '2027-01-01', 2026, all, false, (id) => id < 500_050); assert.ok(jan.length > 110 && jan.length < 150, `${jan.length}`); assert.ok(kept.filter((f) => f.p.id < 500_050).length === 50, 'whoever a manager is after stays'); assert.ok(jan.every((f) => all.find((q) => q.p.id === f.p.id)!.p === f.p));
  const full = [...jan, ...arrivals('s', '2027-01-01', 2026, jan, 500_500)]; assert.equal(full.length, 209); assert.equal(new Set(full.map((f) => f.p.id)).size, 209);
  const july = remaining('s', '2027-07-01', 2027, full, true, () => false); assert.ok(july.length > 55 && july.length < 105, `${july.length}`); assert.ok(july.every((f) => f.abroad!.ends >= '2027-07-01')); const grown = july.filter((f) => ageAt(f.p, 2027) <= 21); assert.ok(mean(grown.map((f) => f.p.ability - full.find((q) => q.p.id === f.p.id)!.p.ability)) > 0.5);
  const next = [...july, ...arrivals('s', '2027-07-01', 2027, july, 501_000)]; assert.ok(next.length >= 209 && next.length < 245); for (const k of KINDS_ABROAD) assert.ok(of(next, k, 2027).length >= WORLD_MARKET.men[k]);
});
test('a scout is further off about a man abroad, until he has followed him for a while', () => {
  const scout = staffOf('s', 1, 'scout'), off = (n: number, abroad: boolean) => sees(scout, 's/1', all[0]!.p, all[0]!.own, 20, n, undefined, abroad)!.off; assert.ok(off(0, true) > off(0, false) * 1.3); assert.ok(off(8, true) < off(0, false)); assert.ok(off(8, true) - off(8, false) < 0.4);
});
