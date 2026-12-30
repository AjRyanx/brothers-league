/** The referee: the Laws of the Game 2026/27 as a table, and then whole matches in which every decision has to be carried out. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { afterAdvantage, assistantSheet, type Challenge, choiceOf, createMatch, inBox, judge, makeWorld, mayPlayOn, openRound, startSeason, TUNED } from '../src/index.ts';

const at = { fair: 0.3, reckless: 0.8, excess: 1.2, persist: 4 }, of = (c: Partial<Challenge> = {}) => judge({ how: 'tackle', force: 0.5, X: 60, y: 34, chance: 0, earlier: 0, ...c }, at);
test('the Laws: what is a foul, what is a penalty and what is a card', () => {
  assert.equal(of({ force: 0.2 }).foul, false, 'normal contact'); assert.equal(of({ force: 0.2, X: 100, chance: 2 }).foul, false, 'also in the box');
  assert.deepEqual([of().foul, of().card, of().penalty], [true, 0, false], 'careless: no card');
  assert.equal(of({ force: 0.9 }).card, 1, 'reckless'); assert.equal(of({ force: 1.3 }).card, 2, 'serious foul play');
  assert.ok(of({ X: 89 }).penalty && !of({ X: 88 }).penalty && !of({ X: 95, y: 10 }).penalty && inBox(95, 15));
  // an obvious chance: red, but yellow for an honest try that gives a penalty
  assert.equal(of({ chance: 2 }).card, 2); assert.equal(of({ chance: 2, X: 95 }).card, 1); assert.equal(of({ chance: 2, X: 95, how: 'hold' }).card, 2); assert.equal(of({ chance: 2, X: 95, how: 'keeper' }).card, 1);
  // a promising attack: yellow, but nothing for an honest try that gives a penalty
  assert.equal(of({ chance: 1 }).card, 1); assert.equal(of({ chance: 1, X: 95 }).card, 0); assert.equal(of({ chance: 1, X: 95, how: 'hold' }).card, 1);
  assert.equal(of({ earlier: 2 }).card, 0); assert.equal(of({ earlier: 3 }).why, 'persistent');
});
test('advantage: who is still booked, and when he does not wait', () => {
  const chance = of({ chance: 2 }), hard = of({ chance: 2, force: 0.9 });
  assert.equal(afterAdvantage(chance, true).card, 0, 'new in 2026/27: the goal was scored, so no card'); assert.equal(afterAdvantage(chance, false).card, 1);
  assert.equal(afterAdvantage(hard, true).card, 1, 'reckless is reckless'); assert.equal(afterAdvantage(of({ force: 0.9 }), true).card, 1); assert.equal(afterAdvantage(of({ chance: 1 }), false).card, 0, 'the attack was not stopped');
  const may = (c: Partial<Challenge>, off = false) => mayPlayOn(of(c), { how: 'tackle', force: 0.5, X: 60, y: 34, chance: 0, earlier: 0, ...c }, off);
  assert.ok(may({ chance: 1 }) && may({ X: 70 }) && !may({ X: 30 }), 'only with an attack to go on with'); assert.ok(!may({ X: 95, chance: 1 }), 'the penalty is worth more');
  assert.ok(!may({ force: 1.3, chance: 1 })); assert.ok(!may({ chance: 1 }, true) && may({ chance: 2 }, true), 'he must go: only a clear chance is worth waiting for');
});
test('in a match every decision is carried out', () => {
  const world = startSeason(makeWorld(createRng('ref'), 'ref'), 1, [10]), ready = openRound(world, new Map([[10, choiceOf(world, 10, assistantSheet(world, 10))]]));
  let fouls = 0, back = 0, on = 0, cards = 0, late = 0;
  for (const g of ready) for (const n of [0, 1, 2]) {
    const m = createMatch({ home: g.sheets[0], away: g.sheets[1], seed: g.seed + n * 13 }, TUNED); let rec = 0;
    while (!m.over) {
      m.step(); const D = m.stopped();
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!, his = (1 - e.team) as 0 | 1;
        if (e.action === 'foul') { fouls++; if (e.outcome === 'advantage') { on++; assert.equal(D, null, 'play goes on'); assert.notEqual(e.why, 'dangerous'); } else { assert.equal(D!.t, his); assert.equal(D!.k, e.outcome === 'penalty' ? 'pen' : 'free'); if (D!.k === 'free') assert.ok(Math.hypot(D!.x - e.from![0], D!.y - e.from![1]) < 0.2, 'taken where it happened'); } }
        if (e.action === 'call' && e.outcome === 'brought back') {
          back++; const f = m.rec.slice(0, rec).findLast((x) => x.action === 'foul')!; assert.ok(e.s - f.s < 40, `after ${e.s - f.s} s`);
          assert.equal(D!.k, 'free'); assert.equal(D!.t, his); assert.ok(Math.hypot(D!.x - f.from![0], D!.y - f.from![1]) < 0.2, 'back to the foul'); assert.equal(f.outcome, 'free kick');
        }
        if (e.action === 'card') { cards++; assert.ok(e.why && e.second !== undefined); assert.ok(D || m.brk || m.over || m.rec[rec + 1]?.action === 'sub' || m.rec.slice(rec).some((x) => x.action === 'sub'), 'never while the ball is in play'); const f = m.rec.slice(0, rec).findLast((x) => x.action === 'foul' && x.who === e.who && x.team === e.team)!; assert.ok(f); if (e.s - f.s > 1) late++; }
      }
      if (m.brk) m.second();
    }
    for (const p of [...m.P, ...m.gone]) assert.equal(p.off > 0, p.yel >= 2, 'two yellows or a red, and he is off');
  }
  assert.ok(fouls > 300 && on > 10 && back > 3 && cards > 30, `${fouls} fouls, ${on} advantages, ${back} brought back, ${cards} cards, ${late} of them later`);
});
