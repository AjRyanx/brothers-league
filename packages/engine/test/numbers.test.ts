/** What every man did in a match: nothing is lost, nothing is counted twice, and it goes to the right man */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { COUNTED, makeWorld, type Match, type MatchRecord, type Numbers, numbersOf, openRound, playReady, startSeason, usual, WORTH } from '../src/index.ts';

const s = startSeason(makeWorld(createRng('numbers'), 'numbers'), 1), games = openRound(s).slice(0, 4).map((r) => ({ r, m: playReady(r) })), sum = (v: Numbers[], k: (typeof COUNTED)[number]) => v.reduce((a, n) => a + n[k], 0);

test('the men of a team add up to what the match says of the team', () => {
  for (const { m } of games) for (const t of [0, 1] as const) {
    const n = numbersOf(m).filter((x) => x.side === t), st = m.st[t], them = numbersOf(m).filter((x) => x.side !== t);
    assert.equal(sum(n, 'passes'), m.rec.filter((e) => e.team === t && (e.action === 'pass' || e.action === 'cross')).length);
    assert.equal(sum(n, 'shots'), st.sh); assert.equal(sum(n, 'on_target'), st.on); assert.ok(Math.abs(sum(n, 'xg') - m.rec.filter((e) => e.team === t && e.action === 'shot').reduce((a, e) => a + e.q!, 0)) < 0.02);
    assert.equal(sum(n, 'tackles'), m.rec.filter((e) => e.team === t && e.action === 'tackle').length); assert.equal(sum(n, 'reds'), st.red);
    assert.equal(sum(n, 'goals'), m.score[t]); assert.equal(n.flatMap((x) => x.shot_list).length, st.sh); assert.equal(n.flatMap((x) => x.shot_list).filter((x) => x[3]).length, m.score[t]);
    // what one side loses the other one wins
    assert.equal(sum(n, 'faced'), sum(them, 'on_target')); assert.equal(sum(n, 'faced') - sum(n, 'saves'), m.score[1 - t]); assert.equal(sum(n, 'past'), sum(them, 'passed_by')); assert.equal(sum(n, 'fouls'), sum(them, 'fouled'));
    const cut = m.rec.filter((e) => e.team !== t && (e.action === 'pass' || e.action === 'cross') && e.outcome === 'intercepted'), nums = new Set([...m.P, ...m.gone].filter((a) => a.t === t).map((a) => a.num));
    assert.equal(sum(n, 'cut_out'), cut.filter((e) => nums.has(e.second!)).length); assert.ok(cut.length - sum(n, 'cut_out') <= 2);
    assert.equal(n.reduce((a, x) => a + x.won_at.reduce((b, v) => b + v, 0), 0), sum(n, 'tackles_won') + sum(n, 'cut_out')); assert.equal(n.reduce((a, x) => a + x.on_ball.reduce((b, v) => b + v, 0), 0), sum(n, 'passes') + sum(n, 'duels'));
    // eleven men play ninety minutes, if nobody is sent off
    if (!st.red) assert.equal(sum(n, 'minutes'), 990);
    for (const x of n) { assert.ok(x.passes_ok <= x.passes && x.rated_ok <= x.rated && x.past <= x.duels && x.tackles_won <= x.tackles && x.saves <= x.faced && x.minutes >= 0 && x.minutes <= 90); assert.ok(COUNTED.every((k) => Number.isFinite(x[k]) && x[k] >= 0)); }
  }
});
test('counting changes nothing in the match, and gives the same twice', () => {
  const { m } = games[0]!, before = JSON.stringify([m.rec, m.score, m.st]), a = numbersOf(m), b = numbersOf(m);
  assert.deepEqual(a, b); assert.equal(JSON.stringify([m.rec, m.score, m.st]), before);
});
test('every action goes to the man who did it, seen from his own goal', () => {
  const { m } = games[0]!, home = m.P[9]!, away = m.P[11 + 9]!, mate = m.P[11 + 7]!, at = (more: Partial<MatchRecord>): MatchRecord => ({ seq: 0, s: 60, half: 1, spell: 1, team: 0, action: 'pass', outcome: 'complete', tac: 0, ...more }), P = m.P.map((p) => ({ ...p, g: 0, a: 0 }));
  const count = (rec: MatchRecord[]) => { const all = numbersOf({ rec, P, gone: [], T: m.T } as unknown as Match); return (a: { q: { id?: number } }) => all.find((n) => n.id === a.q.id)!; };
  // the away side attacks to the left: from 40 to 10 metres is thirty metres forward and into the box
  let of = count([at({ team: 1, who: mate.num, second: away.num, from: [40, 34], to: [10, 34], factors: { distance: 30, pressure: 0.5, marked: 3, lane: 1, passing: 80 } }), at({ team: 1, action: 'shot', outcome: 'save', who: away.num, second: mate.num, from: [10, 34], to: [0, 34], q: 0.3 })]);
  assert.deepEqual([of(mate).forward, of(mate).into_box, of(mate).chances, of(mate).xa, of(mate).rated, of(mate).moves_xg], [1, 1, 1, 0.3, 1, 0.3]); assert.deepEqual(of(away).shot_list, [[95, 34, 0.3, 0]]);
  assert.deepEqual([of(m.P[0]!).faced, of(m.P[0]!).saves, of(m.P[0]!).faced_xg, of(m.P[11]!).faced], [1, 1, 0.3, 0]);
  assert.ok(of(mate).gain > 0 && of(mate).cost === 0);
  // the home side loses it in front of its own goal: that costs him what the other one gains
  of = count([at({ who: home.num, second: away.num, outcome: 'intercepted', from: [20, 34], to: [12, 34] })]);
  assert.equal(of(home).lost, 1); assert.equal(of(away).cut_out, 1); assert.equal(of(away).won_high, 1); assert.equal(of(home).cost, of(away).gain); assert.ok(of(away).gain > 0.1);
  // an opponent touched it, but a teammate of his took it: it arrived
  const lone = m.P.slice(0, 11).find((p) => p !== home && !m.P.slice(11).some((q) => q.num === p.num)); if (lone) { of = count([at({ who: home.num, second: lone.num, outcome: 'intercepted', from: [50, 34], to: [65, 34] })]); assert.deepEqual([of(home).passes_ok, of(home).lost, of(home).forward], [1, 0, 1]); }
  // the ball was still on its way at half-time: nobody lost it
  of = count([at({ who: home.num, second: away.num, outcome: 'open', from: [50, 34], to: [60, 34] })]); assert.deepEqual([of(home).passes, of(home).passes_ok, of(home).lost], [1, 0, 0]);
});
test('a place nearer to their goal is worth more, in the middle most of all', () => {
  assert.equal(WORTH.length, 12); assert.ok(WORTH[11]![2] > WORTH[10]![2] && WORTH[10]![2] > WORTH[8]![2] && WORTH[8]![2] > WORTH[0]![2]); assert.ok(WORTH[10]![2] > WORTH[10]![0]);
});
test('an ordinary man would do about as well as all of them together, and how good a man is does not count', () => {
  const all = games.flatMap(({ m }) => numbersOf(m)), rated = sum(all, 'rated'), got = sum(all, 'rated_ok') / rated, said = sum(all, 'expected') / rated;
  assert.ok(rated > 1500 && Math.abs(got - said) < 0.05, `${got} and ${said}`);
  const e = (more: Record<string, number>): MatchRecord => ({ seq: 0, s: 60, half: 1, spell: 1, team: 0, action: 'pass', outcome: 'complete', tac: 0, from: [50, 34], factors: { distance: 15, pressure: 0.3, marked: 6, lane: 1, passing: 50, ...more } }), p = usual(e({}))!;
  assert.equal(usual(e({ passing: 95, energy: 20 })), p); assert.ok(usual(e({ distance: 40 }))! < p && usual(e({ pressure: 1 }))! < p && usual(e({ marked: 1 }))! < p && usual(e({ through: 1 }))! < p);
  assert.equal(usual({ ...e({}), team: 1, from: [55, 34] }), p); assert.equal(usual({ ...e({}), factors: undefined }), undefined);
});
