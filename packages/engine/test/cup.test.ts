/** The Open Cup: the draw, who goes through, extra time, the shoot-out, and what winning it is worth */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, byDate, closeRound, createMatch, CUP, cupRound, cupSeason, cupStep, cupWinner, dateOf, drawCup, finalGround, isCup, kickoffs, LEAGUE, makeWorld, minutesBetween, openRound, punished, readyMatches, roundName, type Season, settingsOf, sheetProblems, standings, startSeason, tableOf, turnYear, winnerOf, LONGEST } from '../src/index.ts';

const world = makeWorld(createRng('cup'), 'cup'), pair = (): [Season, Season] => [startSeason(world, 1), startSeason(world, 2)];
function league(both: [Season, Season], to: number): void { for (const s of both) { const r = createRng(`l${s.division}`); for (const f of s.fixtures) if (f.round > s.round && f.round <= to) s.results.push({ round: f.round, home: f.home, away: f.away, score: [r.int(0, 3), r.int(0, 3)] }); s.round = to; } }
/** Everybody in a round wins or loses by a made-up score */
function ties(both: [Season, Season], round: number): void { const cup = both[0].cup!, r = createRng(`c${round}`); for (const f of cup.fixtures) if (f.round === round) { const level = r.next() < 0.3; cup.results.push({ ...f, score: level ? [1, 1] : [2, r.int(0, 1)], ...(level && { extra: true, pens: r.next() < 0.5 ? [4, 3] : [3, 4] }) }); } }

test('all 32 clubs are drawn after matchday 4, the weaker one at home, and five rounds leave one winner', () => {
  const both = pair(); cupSeason(both); assert.equal(drawCup(both), undefined, 'nobody has played'); league(both, 3); assert.equal(drawCup(both), undefined); league(both, 4);
  assert.equal(drawCup(both), CUP.base + 1); const { cup } = both[0]; assert.equal(both[1].cup, cup, 'one cup for both'); assert.equal(cup!.fixtures.length, 16); assert.equal(new Set(cup!.fixtures.flatMap((f) => [f.home, f.away])).size, 32);
  const order = standings(both); for (const f of cup!.fixtures) assert.ok(order.indexOf(f.home) > order.indexOf(f.away), 'the weaker club plays at home');
  const again = pair(); cupSeason(again); league(again, 3); league(again, 4); drawCup(again); assert.deepEqual(again[0].cup!.fixtures, cup!.fixtures, 'always the same draw');
  for (let n = 1; n <= 5; n++) { assert.equal(cupRound(cup), CUP.base + n); assert.equal(drawCup(both), undefined, 'no draw before the round is over'); const before = cup!.fixtures.filter((f) => cupStep(f.round) === n); assert.equal(before.length, 32 / 2 ** n); ties(both, CUP.base + n); assert.equal(drawCup(both), n < 5 ? CUP.base + n + 1 : undefined); const next = cup!.fixtures.filter((f) => cupStep(f.round) === n + 1).flatMap((f) => [f.home, f.away]).sort(), won = cup!.results.filter((r) => cupStep(r.round) === n).map(winnerOf).sort(); if (n < 5) assert.deepEqual(next, won); }
  const final = cup!.fixtures.at(-1)!, ground = finalGround(both, final); assert.ok([final.home, final.away].includes(cupWinner(cup)!)); assert.ok(![final.home, final.away].includes(ground)); assert.equal(cupRound(cup), undefined);
});
test('a season that is past the first cup weekend has no cup, and the next one has', () => {
  const both = pair(); cupSeason(both); league(both, 8); assert.equal(drawCup(both), undefined); assert.equal(both[0].cup!.fixtures.length, 0);
});
test('whoever wins the cup is not punished for the bottom two', () => {
  const both = pair(); cupSeason(both); league(both, 15); const [a, b] = tableOf(both[0]).slice(-2).map((r) => r.club) as [number, number]; assert.deepEqual(punished(both), [a, b]);
  both[0].cup!.results.push({ round: CUP.base + 5, home: 99, away: a, score: [1, 1], extra: true, pens: [2, 4] }); assert.equal(cupWinner(both[0].cup), a); assert.deepEqual(punished(both), [b]);
});
test('cup weekends lie between those of the league, and two ties never overlap', () => {
  const all = [...Array.from({ length: LEAGUE.rounds }, (_, i) => i + 1), ...CUP.weeks.map((_, i) => CUP.base + i + 1)], dates = all.map((r) => dateOf(2026, r)); assert.equal(new Set(dates).size, all.length);
  const order = all.map((round) => ({ round })).sort(byDate).map((x) => dateOf(2026, x.round)); assert.deepEqual(order, [...dates].sort());
  assert.ok(dateOf(2026, 103) < '2027-01-01' && dateOf(2026, 104) >= '2027-04-01' && dateOf(2026, 105) < '2027-06-01'); assert.equal(CUP.prize.reduce((a, b) => a + b, 0).toFixed(3), '6.000'); assert.equal(roundName(103), 'Open Cup, Quarter-final'); assert.equal(roundName(3), 'Matchday 3');
  const times = [...kickoffs('x', 101, 29, 1, Array.from({ length: 16 }, (_, i) => ({ home: i }))).values()]; for (const a of times) for (const b of times) { const d = Math.abs(minutesBetween(a, b)); assert.ok(d === 0 || d > LONGEST, 'a shoot-out is over before the next one starts'); }
});
test('a tie counts for energy, bans and form, and not for the league', () => {
  const both = pair(); cupSeason(both); league(both, 4); drawCup(both); const x = cupSeason(both), f = x.fixtures.find((q) => both[1].clubs.has(q.home) && both[0].clubs.has(q.away)) ?? x.fixtures[0]!, table = JSON.stringify(both.map(tableOf)), ready = readyMatches(x, [f])[0]!; assert.ok(ready.knockout && !ready.neutral);
  const m = createMatch({ home: ready.sheets[0], away: ready.sheets[1], seed: ready.seed, weather: ready.weather, knockout: true }); while (!m.over) { m.step(); if (m.brk) m.second(); }
  const [p] = closeRound(x, [{ ready, match: m }]); assert.equal(JSON.stringify(both.map(tableOf)), table); assert.equal(both[0].cup!.results.length, 1); assert.deepEqual(p!.score, m.score);
  const man = both.find((s) => s.clubs.has(f.home))!.players.get(ready.lineups[0].xi[3]!.id)!; assert.equal(man.apps, 0); assert.equal(man.cup!.apps, 1); assert.ok(man.energy < 100); assert.equal(man.recent.length, 1);
});
/** straight to the last seconds of extra time */
function late(seed: number, order?: number[], off = 0) {
  const s = startSeason(world, 1), r = openRound(s)[0]!, m = createMatch({ home: { ...r.sheets[0], tac: { ...r.sheets[0].tac, ...(order && { shootout: order }) } }, away: r.sheets[1], seed, weather: r.weather, knockout: true });
  m.half = 4; m.t = 7560; for (let i = 0; i < off; i++) m.P[21 - i]!.off = 1; for (let n = 0; !m.brk && !m.over && n < 900; n++) m.step(); return m;
}
test('level after extra time: a shoot-out by the rules, which touches neither the score nor the numbers', () => {
  let went = 0, sudden = 0;
  for (let seed = 1; seed <= 36; seed++) {
    const m = late(seed); if (m.over) continue; const shots = m.st.map((q) => q.sh), score = [...m.score]; m.second(); assert.equal(m.half, 5); for (let n = 0; !m.over && n < 6000; n++) m.step(); assert.ok(m.over); went++;
    const { kicks, score: pens, first } = m.pens!; assert.deepEqual(m.score, score); assert.deepEqual(m.st.map((q) => q.sh), shots); assert.notEqual(pens[0], pens[1]);
    kicks.forEach((k, i) => assert.equal(k.t, i % 2 ? 1 - first : first, 'they take turns')); assert.deepEqual([0, 1].map((t) => kicks.filter((k) => k.t === t && k.res === 'goal').length), pens);
    for (const t of [0, 1]) { const his = kicks.filter((k) => k.t === t).map((k) => k.id); assert.equal(new Set(his.slice(0, 11)).size, Math.min(11, his.length), 'nobody twice before everybody has'); }
    if (kicks.length > 10) { sudden++; assert.equal(kicks.length % 2, 0); assert.equal(Math.abs(pens[0] - pens[1]), 1); } assert.ok(kicks.at(-1)!.last); assert.ok(!kicks.slice(0, -1).some((k) => k.last)); assert.equal(m.canSub(0), false);
  }
  assert.ok(went > 18 && sudden > 1, `${went} shoot-outs, ${sudden} with sudden death`);
});
test('the men he chose take them in his order, and the others after them', () => {
  const s = startSeason(world, 1), xi = openRound(s)[0]!.lineups[0].xi.map((p) => p.id), order = [xi[9]!, xi[2]!, 123456, xi[5]!]; let m = late(2, order); for (let i = 3; m.over; i++) m = late(i, order);
  m.second(); assert.deepEqual(m.pens!.order[0].slice(0, 3).map((i) => m.P[i]!.q.id), [xi[9], xi[2], xi[5]]); assert.equal(m.pens!.order[0].length, 11);
});
test('ten men against eleven: both sides have ten takers', () => { let m = late(4, undefined, 1); for (let i = 5; m.over; i++) m = late(i, undefined, 1); m.second(); assert.deepEqual(m.pens!.order.map((o) => o.length), [10, 10]); });
test('a team sheet keeps the order, and a wrong one is refused', () => {
  const s = startSeason(world, 1, [10]), x = assistantSheet(s, 10); assert.equal(settingsOf(x).shootout, undefined); const mine = { ...x, shootout: [x.xi[4]!, x.xi[1]!] }; assert.deepEqual(sheetProblems(s, 10, mine), sheetProblems(s, 10, x)); assert.deepEqual(settingsOf(mine).shootout, mine.shootout);
  for (const bad of [[x.xi[4]!, x.xi[4]!], [1.5], 'no']) assert.ok(sheetProblems(s, 10, { ...x, shootout: bad as number[] }).includes('Unknown order for the penalties'));
});
test('a new season has a new cup', () => { const both = pair(); cupSeason(both); league(both, 4); drawCup(both); void isCup; void turnYear; const next = pair(); assert.equal(next[0].cup, undefined); assert.equal(cupSeason(next).fixtures.length, 0); });
