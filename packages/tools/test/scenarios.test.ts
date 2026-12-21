/** The scenarios of plan 11.4: each tactic must do what it says, over many matches, and cost what it should. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch, type Match, tacticsFor } from '@bl/engine';
import { createRng } from '@bl/shared';
import { type Case, type Mean, playCases } from '../src/effects.ts';
import { realTeam } from '../src/teams.ts';

const weak = { pas: -15, vis: -15, tec: -15 }, good = { pas: 15, vis: 15, tec: 15 };
const CASES = {
  pressGood: { a: { tac: { press: 2 } }, b: { tac: { pass: 0 }, shift: good } }, pressWeak: { a: { tac: { press: 2 } }, b: { tac: { pass: 0 }, shift: weak } },
  highSlow: { a: { tac: { line: 2 } }, b: { shift: { pac: -15 } } }, highFast: { a: { tac: { line: 2 } }, b: { shift: { pac: 15 } } },
  pressFresh: { a: { tac: { press: 2 } } }, pressTired: { a: { tac: { press: 2 }, energy: 55 } },
  strange: { a: { fam: 15 } }, drilled: { a: { fam: 95 } }, strong: { a: { level: 80 }, b: { level: 65 } },
  keeper: { a: { tac: { cor: 'keeper' } } }, edge: { a: { tac: { cor: 'edge' } } },
  simple: { a: { ask: [6, 'simple'] } }, risk: { a: { ask: [6, 'risk'] } }, feet: { a: { ask: [2, 'feet'] } }, hard: { a: { ask: [2, 'hard'] } },
} satisfies Record<string, Case>;
const names = Object.keys(CASES) as (keyof typeof CASES)[], results = await playCases(Object.values(CASES), 120), out = Object.fromEntries(names.map((k, i) => [k, results[i]!])) as Record<keyof typeof CASES, Mean>;

test('a high press wins the ball high more often against weak build-up', () => assert.ok(out.pressWeak.highRegains > out.pressGood.highRegains * 1.08));
test('a high line is exposed by fast forwards', () => assert.ok(out.highFast.xgAgainst > out.highSlow.xgAgainst * 1.15));
test('a tired team presses worse', () => assert.ok(out.pressTired.highRegains < out.pressFresh.highRegains * 0.9));
test('a well-trained team creates more than it allows', () => assert.ok(out.drilled.xg - out.drilled.xgAgainst > out.strange.xg - out.strange.xgAgainst + 0.08));
test('a strong team usually wins, but not always', () => { assert.ok(out.strong.win > 52 && out.strong.win < 85, `${out.strong.win}% wins`); assert.ok(out.strong.loss > 3); });
test('a corner routine creates chances where it says', () => assert.ok(out.edge.setPieceRange > out.keeper.setPieceRange + 3, `${out.edge.setPieceRange} m against ${out.keeper.setPieceRange} m`));
test('personal instructions change that player, and cost something', () => {
  assert.ok(out.risk.pforward! > out.simple.pforward! * 1.08, 'more forward passes');
  assert.ok(out.risk.pcompleted! / out.risk.ppasses! < out.simple.pcompleted! / out.simple.ppasses! - 0.005, 'fewer completed');
  assert.ok(out.hard.pwon! / out.hard.ptackles! > out.feet.pwon! / out.feet.ptackles!, 'more tackles won');
  assert.ok(out.hard.pfouls! > out.feet.pfouls! * 1.5, 'more fouls');
});

const start = (seed: number): Match => createMatch({ home: realTeam(createRng(`live/${seed}`), 70, tacticsFor('balanced', '4-4-2')), away: realTeam(createRng(`live/${seed}/b`), 70, tacticsFor('balanced', '4-4-2')), seed });
/** Width with the ball between two match minutes, summed over a few matches */
function widths(change: boolean, spans: [number, number][]): number[] {
  const sums = spans.map(() => [0, 0]);
  for (let seed = 1; seed <= 12; seed++) {
    const m = start(seed), seen: { width: number; n: number }[] = [];
    for (let minute = 1; minute <= 40; minute++) {
      while (m.minute() < minute && !m.brk) m.step();
      if (change && minute === 20) m.tactics(0, { width: 0 });
      seen[minute] = { width: m.shape[0].width, n: m.shape[0].with };
    }
    spans.forEach(([a, b], i) => { sums[i]![0]! += seen[b]!.width - seen[a]!.width; sums[i]![1]! += seen[b]!.n - seen[a]!.n; });
  }
  return sums.map(([w, n]) => w! / n!);
}
test('a change during a match shows, and settles over about six minutes', () => {
  const spans: [number, number][] = [[20, 22], [28, 39]], [soonBefore, lateBefore] = widths(false, spans), [soon, late] = widths(true, spans);
  assert.ok(lateBefore! - late! > 2.5, `narrower by ${(lateBefore! - late!).toFixed(1)} m once settled`);
  assert.ok(soonBefore! - soon! < (lateBefore! - late!) * 0.7, 'not at once');
});
test('the same seed and the same decisions give the same match', () => {
  const play = () => { const m = start(5); while (!m.over) { m.step(); if (m.brk) { m.tactics(1, { form: '4-3-3', ment: 0.5 }); m.second(); } } return JSON.stringify([m.score, m.st, m.ev, m.shape]); };
  assert.equal(play(), play());
});
