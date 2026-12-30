import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { BREAK, CUP_WEEKS, dateOf, daysBetween, kickoffs, LEAGUE, makeFixtures, minuteAt, minutesBetween, type Slot, wallAt, WHISTLE } from '../src/index.ts';

const clubs = Array.from({ length: 20 }, (_, i) => i + 1), all = makeFixtures(clubs, createRng('k')), of = (r: number, d: 1 | 2 = 1) => kickoffs('seven', r, 38, d, all.filter((f) => f.round === r));
test('every match has a time between Friday evening and Sunday afternoon, and it never changes', () => {
  for (const d of [1, 2] as const) for (let r = 1; r <= 38; r++) {
    const m = of(r, d);
    assert.equal(m.size, 10); assert.deepEqual([...m], [...of(r, d)]);
    for (const s of m.values()) { assert.ok(s.day >= -1 && s.day <= 1 && s.at >= 12 * 60 && s.at <= 20 * 60); if (s.day === -1) assert.ok(s.at >= 19 * 60, 'Fridays are evenings'); }
  }
});
test('a club plays at many different times over a season, and on the last day everybody plays at once', () => {
  const seen = new Set<string>();
  for (let r = 1; r < 38; r++) { const f = all.find((x) => x.round === r && (x.home === 7 || x.away === 7))!, s = of(r).get(f.home)!; seen.add(`${s.day}/${s.at}`); }
  assert.ok(seen.size >= 6, `${seen.size} different times`);
  assert.equal(new Set([...of(38).values(), ...of(38, 2).values()].map((s) => `${s.day}/${s.at}`)).size, 1);
  const third = [...of(5, 2).values()].filter((s) => s.day === 0 && s.at === 900).length; assert.equal(third, 7);
});
test('everybody plays at once before the cut too', () => { assert.equal(new Set([...of(LEAGUE.cut).values(), ...of(LEAGUE.cut, 2).values()].map((s) => `${s.day}/${s.at}`)).size, 1); });
test('the first half ends in December, the run-in begins in January, and cup weekends are free', () => {
  for (let year = 2026; year < 2040; year++) {
    const all = Array.from({ length: LEAGUE.rounds }, (_, i) => dateOf(year, i + 1)), week = (d: string) => daysBetween(dateOf(year, 0), d) / 7;
    assert.match(all[0]!, new RegExp(`^${year}-08`)); assert.match(all[LEAGUE.cut - 1]!, new RegExp(`^${year}-12`)); assert.match(all[LEAGUE.cut]!, new RegExp(`^${year + 1}-01`)); assert.ok(all.at(-1)! < `${year + 1}-06-01`);
    assert.equal(new Set(all).size, LEAGUE.rounds); assert.ok(all.every((d) => new Date(`${d}T12:00Z`).getUTCDay() === 6 && !CUP_WEEKS.includes(week(d)))); assert.deepEqual([...all].sort(), all);
  }
});
test('the clock on the wall knows the break', () => {
  assert.equal(wallAt(30, 1), 30); assert.equal(wallAt(60, 2), 60 + BREAK); assert.ok(wallAt(90, 2) < WHISTLE);
  assert.equal(minuteAt(-1), undefined); assert.equal(minuteAt(50), 45);
  for (const m of [1, 44, 46, 90]) assert.equal(minuteAt(wallAt(m, m > 45 ? 2 : 1)), m);
  const sat: Slot = { day: 0, at: 1200 }, sun: Slot = { day: 1, at: 720 }; assert.equal(minutesBetween(sat, sun), 960);
});
