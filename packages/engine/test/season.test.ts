import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATTRIBUTES, createRng, type Player } from '@bl/shared';
import { ageAt, basicFit, type Condition, drawRunIn, firstHalf, fitAt, isCut, LEAGUE, leagueTable, tableOf, type Season, type Lineup, lineupProblems, longestRun, makeFixtures, makeTable, makeWorld, pickLineup, playMatch, playRound, rate, startSeason, statsFrom, teamSheet } from '../src/index.ts';

const world = makeWorld(createRng('test'), 'test'), club = world.clubs[0]!;

test('a world has 32 legal squads, and the same seed makes the same world', () => {
  assert.deepEqual(makeWorld(createRng('test'), 'test'), world);
  assert.equal(world.clubs.length, 32);
  assert.equal(new Set(world.clubs.map((c) => c.name)).size, 32);
  const players = world.clubs.flatMap((c) => c.squad);
  assert.equal(new Set(players.map((p) => p.id)).size, players.length);
  for (const c of world.clubs) {
    assert.ok(c.squad.length >= 22 && c.squad.length <= 30);
    assert.ok(c.squad.filter((p) => p.position === 'GK').length >= 2);
    assert.equal(new Set(c.squad.map((p) => p.number)).size, c.squad.length, 'shirt numbers');
  }
  for (const p of players) {
    assert.ok(ATTRIBUTES.every((a) => p.attributes[a] >= 1 && p.attributes[a] <= 100));
    assert.ok(p.potential >= p.ability && Math.abs(rate(p.attributes, p.position) - p.ability) < 0.1);
    assert.ok(ageAt(p, world.year) >= 16 && ageAt(p, world.year) <= 38);
  }
});
test('position fits follow the plan', () => {
  assert.equal(basicFit('RB', 'RB', 'right'), 1);
  assert.equal(basicFit('RB', 'RWB', 'right'), 0.9);
  assert.equal(basicFit('CB', 'DM', 'right'), 0.82);
  assert.equal(basicFit('ST', 'RB', 'right'), 0.72);
  assert.equal(basicFit('ST', 'GK', 'right'), 0.45);
  assert.ok(Math.abs(basicFit('RB', 'LB', 'right') - 0.86) < 1e-9);
  assert.equal(basicFit('RB', 'LB', 'both'), 0.9);
});
test('the lineup picker leaves out injured, banned and tired players', () => {
  const first = pickLineup(club.squad, '4-4-2')!, [gk, , cb] = first.xi as [Player, Player, Player], st = first.xi[9]!;
  assert.deepEqual(lineupProblems(first, club.squad), []);
  const of = (p: Player): Condition => ({ injured: p === gk, suspended: p === cb, energy: p === st ? 40 : 100 });
  const l = pickLineup(club.squad, '4-4-2', of)!;
  assert.ok(![...l.xi, ...l.bench].includes(gk) && ![...l.xi, ...l.bench].includes(cb));
  assert.equal(l.xi[0]!.position, 'GK');
  assert.deepEqual(lineupProblems(l, club.squad, of), []);
  assert.equal(pickLineup(club.squad.slice(0, 10), '4-4-2'), undefined);
  assert.equal(lineupProblems({ ...l, xi: [...l.xi.slice(0, 10), l.xi[1]!] } as Lineup, club.squad, of).length, 1);
});
test('fixtures: everybody twice, one game a round, never three in a row, brothers spread out', () => {
  for (let i = 0; i < 25; i++) {
    const ids = Array.from({ length: 20 }, (_, k) => k + 1), f = makeFixtures(ids, createRng(i), [3, 7, 12]);
    assert.equal(f.length, 380);
    assert.equal(new Set(f.map((x) => `${x.home}-${x.away}`)).size, 380);
    for (let r = 1; r <= 38; r++) assert.equal(new Set(f.filter((x) => x.round === r).flatMap((x) => [x.home, x.away])).size, 20);
    assert.ok(longestRun(f) <= 2);
    const brothers = f.filter((x) => [3, 7, 12].includes(x.home) && [3, 7, 12].includes(x.away)).map((x) => x.round);
    assert.ok(brothers.slice(1).every((r, k) => r - brothers[k]! >= 4), `brothers meet in rounds ${brothers}`);
  }
});
test('table ties: goal difference, goals, then head to head', () => {
  const g = (round: number, home: number, away: number, a: number, b: number) => ({ round, home, away, score: [a, b] as [number, number] });
  assert.deepEqual(makeTable([1, 2, 3], [g(1, 1, 3, 1, 0), g(2, 2, 3, 3, 0)]).map((r) => r.club), [2, 1, 3]);
  // 1 and 2 finish level on everything, and 2 won when they met
  assert.deepEqual(makeTable([1, 2, 3, 4], [g(1, 2, 1, 1, 0), g(2, 1, 3, 1, 0), g(2, 4, 2, 1, 0)]).map((r) => r.club).filter((c) => c < 3), [2, 1]);
});
/** Made-up results for some matchdays */
function results(s: Season, from: number, to: number, seed: string): void { const r = createRng(seed); for (const f of s.fixtures) if (f.round >= from && f.round <= to) s.results.push({ ...f, score: [r.int(0, 3), r.int(0, 3)] }); }
test('a season has two halves: everybody once, then twice within the group', () => {
  for (let i = 0; i < 12; i++) {
    const humans = [7, 8, 9], s = startSeason(world, i % 2 ? 2 : 1, humans), first = firstHalf([...s.clubs.keys()], createRng(`first/${i}`), humans);
    s.fixtures = first; drawRunIn(s); assert.equal(s.fixtures.length, 120, 'nothing is drawn before the cut');
    assert.equal(new Set(first.map((f) => [f.home, f.away].sort().join())).size, 120);
    results(s, 1, 15, `a${i}`); assert.ok(isCut(16, s.results)); drawRunIn(s); drawRunIn(s); assert.equal(s.fixtures.length, 232);
    const top = tableOf(s).slice(0, 8).map((r) => r.club), late = s.fixtures.filter((f) => f.round > 15);
    assert.ok(late.every((f) => top.includes(f.home) === top.includes(f.away))); assert.equal(new Set(late.map((f) => `${f.home}-${f.away}`)).size, 112);
    for (let r = 1; r <= LEAGUE.rounds; r++) assert.equal(new Set(s.fixtures.filter((f) => f.round === r).flatMap((f) => [f.home, f.away])).size, 16);
    assert.ok(longestRun(s.fixtures) <= 2); for (const c of s.clubs.keys()) assert.ok([14, 15].includes(s.fixtures.filter((f) => f.home === c).length));
    const ours = s.fixtures.filter((f) => humans.includes(f.home) && humans.includes(f.away)).map((f) => f.round); assert.ok(ours.slice(1).every((r, k) => r > ours[k]! + 1), `brothers meet in rounds ${ours}`);
    results(s, 16, 29, `b${i}`); assert.deepEqual(new Set(tableOf(s).slice(0, 8).map((r) => r.club)), new Set(top), 'nobody leaves his group');
  }
});
test('the cut: a head start of one a place, the first half settles ties, the lower group keeps everything', () => {
  const s = startSeason(world, 2); results(s, 1, 14, 'cut'); assert.ok(tableOf(s).every((r) => r.start === undefined)); results(s, 15, 15, 'last');
  const whole = makeTable([...s.clubs.keys()], s.results), at = tableOf(s); drawRunIn(s);
  assert.deepEqual(at.map((r) => r.club), whole.map((r) => r.club)); assert.deepEqual(at.slice(0, 8).map((r) => r.points), [8, 7, 6, 5, 4, 3, 2, 1]); assert.deepEqual(at.slice(8), whole.slice(8)); assert.equal(at[0]!.won, whole[0]!.won, 'matches are those of the season');
  // the second wins once and the first draws twice: 10 points each, and the first was better before
  const [a, b, c, d] = at.map((r) => r.club) as [number, number, number, number], more = [{ round: 16, home: b, away: d, score: [5, 0] as [number, number] }, { round: 16, home: a, away: c, score: [0, 0] as [number, number] }, { round: 17, home: c, away: a, score: [0, 0] as [number, number] }], end = leagueTable([...s.clubs.keys()], [...s.results, ...more]);
  assert.deepEqual(end.slice(0, 2).map((r) => [r.club, r.points, r.since!.played]), [[a, 10, 2], [b, 10, 1]]); assert.equal(end[0]!.played, 17);
});
test('statistics rebuilt from the event record match the engine, and recording changes nothing', () => {
  const l = [0, 1].map((i) => pickLineup(world.clubs[i]!.squad, '4-4-2')!) as [Lineup, Lineup];
  for (let seed = 1; seed <= 12; seed++) {
    const setup = { home: teamSheet('A', l[0]), away: teamSheet('B', l[1]), seed }, m = playMatch(setup), quiet = playMatch({ ...setup, record: false });
    for (const t of [0, 1] as const) for (const [k, v] of Object.entries(statsFrom(m.rec)[t])) assert.ok(Math.abs(v - m.st[t][k as 'sh']) < 1e-9, `${k} of match ${seed}`);
    assert.equal(m.rec.filter((e) => e.outcome === 'open').length <= 1, true);
    assert.deepEqual(m.rec.filter((e) => e.action === 'shot' && e.outcome === 'goal').length, m.score[0] + m.score[1]);
    assert.deepEqual([quiet.score, quiet.st, quiet.rec.length], [m.score, m.st, 0]);
  }
});
test('bans and injuries keep players out for exactly their length', () => {
  const s = startSeason(world, 2);
  const c = [...s.clubs.values()][0]!, [a, b] = pickLineup(c.squad, c.form)!.xi.slice(2, 4) as [Player, Player];
  s.players.get(a.id)!.banned = 1;
  s.players.get(b.id)!.injured = 2;
  const played = [0, 1, 2].map(() => { const g = playRound(s).find((x) => x.home === c.id || x.away === c.id)!; return g.lineups[g.home === c.id ? 0 : 1]; });
  const has = (p: Player) => played.map((l) => l.xi.includes(p) || l.bench.includes(p));
  assert.equal(has(a)[0], false); assert.equal(has(a)[1], true);
  assert.deepEqual(has(b).slice(0, 2), [false, false]); assert.equal(has(b)[2], true);
  assert.ok(fitAt(a, a.position) === 1);
});
