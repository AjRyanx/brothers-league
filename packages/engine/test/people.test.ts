/** The people who work for a club. Plan: Staff (v1), step 1. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { asks, carried, type Market, monthAfter, monthsLeft, nextStaffBudget, payOff, staffEnds, stockMarket, takes, JOBS, makeWorld, PEOPLE, peopleOf, renownOf, teachesOf, teachingAt } from '../src/index.ts';

const world = makeWorld(createRng('people'), 'people');
test('computer clubs keep the coaching they had, and always the same people', () => {
  for (const c of world.clubs) {
    const all = peopleOf(world, c), of = (job: string) => all.find((p) => p.job === job)!; assert.deepEqual(all.map((p) => p.job), [...JOBS]); assert.deepEqual(all, peopleOf(world, c));
    assert.equal(of('attack').quality, c.manager.teaches.Attack); assert.equal(teachingAt(world, c, 'balanced'), c.manager.teaches);
    for (const p of all) { assert.ok(p.ends > `${world.year}-07-01`); assert.ok(p.past.every((q) => q.club !== c.id)); assert.ok(peopleOf({ ...world, year: 2041 }, c).every((q) => q.ends > '2041-07-01')); }
  }
});
test('the better known of two is the better one about seven times in ten', () => {
  const rng = createRng('renown'), all = Array.from({ length: 3000 }, () => { const q = Math.max(0, Math.min(1, rng.normal(0.5, PEOPLE.spread))); return { q, r: renownOf(q, rng) }; }); let right = 0, n = 0;
  for (let i = 0; i + 1 < all.length; i++) { const a = all[i]!, b = all[i + 1]!; if (a.r === b.r) continue; n++; if (a.r > b.r === a.q > b.q) right++; }
  assert.ok(right / n > 0.65 && right / n < 0.8, `${right / n}`);
});
test('a coach teaches better with the football he believes in, and worse with its opposite', () => {
  const at = (style: 'possession' | 'low block' | 'balanced') => teachesOf({ attack: { quality: 0.5, style }, defence: { quality: 0.5, style: 'balanced' }, keepers: { quality: 0.5, style: 'balanced' } }, 'possession');
  assert.ok(at('possession').Attack > at('balanced').Attack && at('balanced').Attack > at('low block').Attack); assert.equal(at('possession').Defence, 0.5); assert.equal(at('possession').Midfield, 0.55);
});
test('the market always has somebody for each post, people come and go, and it is the same for the same league', () => {
  const run = () => { const m: Market = { month: '', next: 1, people: [] }, seen: string[] = []; let month = '2026-07'; for (let i = 0; i < 24; i++, month = monthAfter(month)) { stockMarket(m, world, month, new Set()); assert.ok(m.people.length >= 20 && m.people.length < 24); for (const j of JOBS) assert.ok(m.people.filter((p) => p.job === j).length >= 2); assert.equal(new Set(m.people.map((p) => p.name)).size, m.people.length); seen.push(m.people.map((p) => p.id).join()); } return { seen, m }; };
  const a = run(); assert.deepEqual(run(), a); assert.ok(new Set(a.seen).size > 15); assert.ok(a.m.next > 60, 'over two years many have been there');
});
test('what somebody asks and takes, and what sending him away costs', () => {
  const m: Market = { month: '', next: 1, people: [] }; stockMarket(m, world, '2026-07', new Set()); const p = { ...m.people.find((q) => q.job === 'attack')!, style: 'possession' as const, past: [{ club: 5, years: 3 }] };
  const at = (style: 'possession' | 'low block' | 'balanced', place?: number) => asks(p, { seat: 1, style, staff: [], ...(place !== undefined && { place }) }, 2).wage;
  assert.ok(at('possession') < at('balanced') && at('balanced') < at('low block')); assert.ok(at('balanced', 0) < at('balanced', 0.5) && at('balanced', 0.5) < at('balanced', 1));
  assert.deepEqual(asks(p, { seat: 1, style: 'balanced', staff: [{ name: 'X', job: 'youth', past: [{ club: 5, years: 1 }] }] }, 2).pulls, ['friend']);
  for (let i = 0; i < 50; i++) { const t = takes('s', `free/${i}`, 1, 200e3); assert.ok(t >= 175e3 && t <= 200e3); assert.equal(takes('s', `free/${i}`, 1, 200e3, true), 200e3); }
  assert.deepEqual(['2026-07-01', '2026-12-31', '2027-01-01', '2027-06-30'].map(monthsLeft), [12, 7, 6, 1]); assert.deepEqual([staffEnds('2026-07-01', 1), staffEnds('2027-06-30', 1), staffEnds('2027-01-05', 3)], ['2027-06-30', '2027-06-30', '2029-06-30']);
  assert.equal(payOff({ wage: 240e3, ends: '2029-06-30' }, '2026-08-01'), 240e3); assert.equal(payOff({ wage: 240e3, ends: '2027-06-30' }, '2027-04-10'), 60e3);
  assert.equal(nextStaffBudget(1, 1, 16, true), 3.02e6); assert.equal(nextStaffBudget(1, 12, 16, false), 2.22e6); assert.equal(carried(1.5e6, 2e6), 1e6); assert.equal(carried(-2e5, 2e6), -2e5);
});
