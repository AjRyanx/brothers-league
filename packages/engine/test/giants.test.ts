/** The Giants and the Continental Cup: who they are, how they live from year to year, who meets them, and what it is worth */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { byDate, type Club, closeRound, coachOf, createMatch, CUP, cupRound, cupSeason, cupWinner, dateOf, drawCup, drawEuro, EURO, euroSeason, finalGround, firstContracts, firstPurses, GIANTS, giantOf, isEuro, isFinal, junePurses, kickoffs, LEAGUE, LONGEST, makeWorld, minutesBetween, moveMan, nextTies, pickLineup, PRESETS, qualified, rateTeam, readyMatches, roundName, type Seasons, startSeason, tableOf, turnYear, weekAbroad, winnerOf, withGiants, type World } from '../src/index.ts';

const home = makeWorld(createRng('giants'), 'giants'), world = withGiants(home), begin = (w: World = world): Seasons => { const s: Seasons = [startSeason(w, 1), startSeason(w, 2), startSeason(w, 3)]; cupSeason(s); euroSeason(s); return s; }, plain = (x: unknown) => JSON.stringify(x, (_, v) => (v instanceof Map ? [...v] : v) as unknown), strong = (c: Club) => rateTeam(pickLineup(c.squad, c.system)!).overall, mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
/** Made-up results up to a matchday. Clubs with lower numbers win. */
function league(s: Seasons, to: number): void { for (const x of s.slice(0, 2)) { x.results = Array.from({ length: to }, (_, i) => x.fixtures.filter((f) => f.round === i + 1)).flatMap((q) => q.map((f) => ({ ...f, score: (f.home < f.away ? [1, 0] : [0, 1]) as [number, number] }))); x.round = to; } }
function ties(s: Seasons, round: number): void { const c = isEuro(round) ? s[0].euro! : s[0].cup!; for (const f of c.fixtures) if (f.round === round) c.results.push({ ...f, score: [1, 1], extra: true, pens: f.home < f.away ? [4, 2] : [2, 4] }); }

test('six Giants are in every league, and nobody at home changes because of them', () => {
  assert.equal(world.clubs.length, 38); assert.equal(plain(world.clubs.slice(0, 32)), plain(home.clubs)); assert.equal(plain(withGiants(home)), plain(world), 'always the same'); assert.equal(withGiants(world), world);
  const six = world.clubs.slice(32); assert.deepEqual(six.map((c) => c.id), GIANTS.map((g) => g.id)); assert.equal(new Set(world.clubs.map((c) => c.name)).size, 38); assert.equal(new Set(world.clubs.map((c) => c.short)).size, 38);
  for (const c of six) { const g = giantOf(c.id)!; assert.equal(c.division, 3); assert.ok(pickLineup(c.squad, c.system)); assert.equal(c.system.preset, g.philosophy); assert.ok(PRESETS[g.philosophy].forms.includes(c.system.form)); assert.equal(new Set(c.squad.map((p) => p.number)).size, c.squad.length); const own = c.squad.filter((p) => p.nationality === g.from).length; assert.ok(own >= 6, `${g.name}: ${own} from ${g.from}`); assert.equal(coachOf(world, c.id).nationality, g.from); }
  for (let i = 1; i <= 32; i++) assert.deepEqual(coachOf(world, i), coachOf(home, i)); assert.equal(new Set(six.map((c) => giantOf(c.id)!.problem)).size, 6);
  const best = Math.max(...world.clubs.slice(0, 4).map(strong)), theirs = mean(six.map(strong)); assert.ok(theirs > best - 1 && theirs < best + 4, `Giants ${theirs}, best at home ${best}`);
  // each is a problem of its own: the great striker, and the wings
  const top = (id: number, pos: string) => Math.max(...world.clubs.find((c) => c.id === id)!.squad.filter((p) => p.position === pos).map((p) => p.ability)); assert.ok(top(38, 'ST') > theirs + 2); assert.ok(top(37, 'RW') + top(37, 'LW') > 2 * theirs);
});
test('the champions and the cup winners go there, or the runners-up', () => {
  assert.deepEqual(qualified([4, 7, 9], 20), [4, 20]); assert.deepEqual(qualified([4, 7, 9], 4), [4, 7]); assert.deepEqual(qualified([4, 7, 9], undefined), [4, 7]); assert.deepEqual(qualified([4, 7, 9], 7), [4, 7]);
});
test('no Continental Cup in a first season. In the next one two home clubs meet Giants at home, and one of eight wins', () => {
  const first = begin(); league(first, 15); assert.equal(drawEuro(first), undefined);
  let met = 0;
  for (let n = 0; n < 12; n++) {
    const w = { ...world, year: 2027 + n }, s = begin(w); s[0].entrants = [3, 20]; league(s, 14); assert.equal(drawEuro(s), undefined); league(s, 15); assert.equal(drawEuro(s), 201); const e = s[0].euro!; assert.equal(s[1].euro, e); assert.equal(s[2]!.euro, e); assert.equal(e.fixtures.length, 4);
    assert.deepEqual(new Set(e.fixtures.flatMap((f) => [f.home, f.away])), new Set([3, 20, ...GIANTS.map((g) => g.id)])); const ours = e.fixtures.filter((f) => f.home === 3 || f.home === 20); assert.equal(ours.length, 2, 'both at home, and not against each other'); for (const f of ours) assert.ok(giantOf(f.away));
    const again = begin(w); again[0].entrants = [3, 20]; league(again, 15); drawEuro(again); assert.deepEqual(again[0].euro!.fixtures, e.fixtures);
    for (const [k, left] of [[1, 4], [2, 2], [3, 1]] as const) { assert.equal(cupRound(e), 200 + k); assert.equal(e.fixtures.filter((f) => f.round === 200 + k).length, left); ties(s, 200 + k); assert.equal(drawEuro(s), k < 3 ? 201 + k : undefined); }
    const final = e.fixtures.at(-1)!; assert.ok(isFinal(final.round)); assert.ok([final.home, final.away].includes(cupWinner(e)!)); assert.ok(![final.home, final.away].includes(finalGround(s, final))); if (e.fixtures.some((f) => f.round > 201 && f.home === 3 && f.away === 20 || f.home === 20 && f.away === 3)) met++;
    assert.ok(finalGround(s, { round: 105, home: 1, away: 2 }) <= 32, 'the Open Cup stays at home');
  }
  assert.ok(met > 0, 'later the two can meet');
});
test('a league that is too far on waits for next year', () => { const s = begin(); s[0].entrants = [1, 2]; league(s, 20); assert.equal(drawEuro(s), undefined); });
test('its nights lie between everything else, and are worth ten million in all', () => {
  const all = [...Array.from({ length: LEAGUE.rounds }, (_, i) => i + 1), ...CUP.names.map((_, i) => 101 + i), ...EURO.names.map((_, i) => 201 + i)]; assert.equal(new Set(all.map((r) => dateOf(2027, r))).size, all.length); assert.deepEqual(all.map((round) => ({ round })).sort(byDate).map((x) => dateOf(2027, x.round)), all.map((r) => dateOf(2027, r)).sort());
  assert.ok(dateOf(2027, 201) >= '2028-02-01' && dateOf(2027, 201) < '2028-03-31'); assert.ok(dateOf(2027, 202) >= '2028-03-01' && dateOf(2027, 203) < '2028-06-01'); assert.equal(EURO.prize.reduce((a, b) => a + b, 0), 10); assert.equal(roundName(202), 'Continental Cup, Semi-final');
  const at = [...kickoffs('x', 201, 29, 1, [1, 2, 3, 4].map((home) => ({ home }))).values()]; at.forEach((a, i) => at.slice(i + 1).forEach((b) => assert.ok(Math.abs(minutesBetween(a, b)) > LONGEST)));
});
test('of the two cups the one that comes first is next', () => { const s = begin(); s[0].entrants = [1, 2]; league(s, 6); drawCup(s); for (const r of [101, 102, 103]) { ties(s, r); drawCup(s); } assert.equal(nextTies(s[0]), 104); league(s, 15); drawEuro(s); assert.equal(nextTies(s[0]), 201); ties(s, 201); drawEuro(s); assert.equal(nextTies(s[0]), 202); ties(s, 202); drawEuro(s); assert.equal(nextTies(s[0]), 104); ties(s, 104); drawCup(s); assert.equal(nextTies(s[0]), 105); ties(s, 105); assert.equal(nextTies(s[0]), 203); });
test('a night against a Giant: he plays his own football, it counts for both clubs and for no table', () => {
  const s = begin({ ...world, year: 2027 }); s[0].entrants = [3, 20]; league(s, 15); drawEuro(s); const x = euroSeason(s)!, f = x.fixtures.find((q) => q.home === 3)!, table = plain(s.slice(0, 2).map(tableOf)), r = readyMatches(x, [f])[0]!; assert.ok(r.knockout && !r.neutral); assert.equal(s[2]!.bosses.get(f.away)!.system.preset, giantOf(f.away)!.philosophy);
  const m = createMatch({ home: r.sheets[0], away: r.sheets[1], seed: r.seed, weather: r.weather, knockout: true }); while (!m.over) { m.step(); if (m.brk) m.second(); } const [p] = closeRound(x, [{ ready: r, match: m }]); assert.equal(plain(s.slice(0, 2).map(tableOf)), table); assert.ok([f.home, f.away].includes(winnerOf(p!)));
  for (const [t, y] of [[0, s[0]], [1, s[2]!]] as const) { const o = y.players.get(r.lineups[t].xi[4]!.id)!; assert.equal(o.apps, 0); assert.equal(o.euro!.apps, 1); assert.equal(o.cup, undefined); }
  // time goes by for them too
  const hurt = s[2]!.players.get(r.lineups[1].xi[5]!.id)!; hurt.injured = 2; hurt.energy = 60; weekAbroad(s); assert.equal(hurt.injured, 1); assert.ok(hurt.energy > 90 && hurt.energy <= 96); weekAbroad(s); weekAbroad(s); assert.equal(hurt.injured, 0);
});
test('they age, renew and trade like everyone, keep their football, and have money from abroad', () => {
  let s = begin(), w = world; const all = firstContracts(w, s, []), purses = firstPurses(w, all, []); for (const c of w.clubs) for (const p of c.squad) assert.ok(all.get(p.id)); const rich = Math.max(...w.clubs.filter((c) => c.division < 3).map((c) => purses.get(c.id)!.money)); for (const g of GIANTS) assert.ok(purses.get(g.id)!.money > rich);
  league(s, 15); assert.equal(junePurses(w, s, all, purses, []).size, 38);
  // your best man goes there, and one of theirs comes
  const star = s[0].clubs.get(1)!.squad.find((p) => p.position === 'CM')!; moveMan(w, s, { p: star, own: s[0].players.get(star.id)! }, 34, 1); assert.ok(s[2]!.clubs.get(34)!.squad.some((p) => p.id === star.id)); assert.ok(s[2]!.players.has(star.id) && !s[0].players.has(star.id)); const old = s[2]!.clubs.get(33)!.squad.find((p) => p.position === 'CM')!; moveMan(w, s, { p: old, own: s[2]!.players.get(old.id)! }, 1, 33);
  for (let y = 0; y < 6; y++) {
    const before = plain(s), t = turnYear(w, s); assert.equal(plain(s), before); assert.equal(t.seasons.length, 3); assert.ok(!t.moved.some((m) => m.club > 32)); const table = tableOf(s[0]).map((r) => r.club); assert.deepEqual(t.entrants, [table[0], table[1]]); assert.deepEqual(t.seasons[0].entrants, t.entrants);
    const six = t.world.clubs.filter((c) => c.division === 3); assert.equal(six.length, 6); for (const c of six) { assert.equal(t.seasons[2]!.bosses.get(c.id)!.system.preset, giantOf(c.id)!.philosophy); assert.ok(pickLineup(c.squad, c.system)); assert.deepEqual(c.manager.creed, giantOf(c.id)!.creed); }
    const at = mean(six.map(strong)); assert.ok(at > 80 && at < 88, `after ${y + 1} years they are at ${at}`); assert.ok(t.came.some((c) => c.club > 32) && t.left.some((l) => l.club > 32));
    w = t.world; s = t.seasons; cupSeason(s); euroSeason(s); league(s, 29);
  }
});
