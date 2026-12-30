/** The Crown: who wears it, what beating him is worth, and how computer managers prepare for him */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { adapt, CROWN, drawRunIn, edgeIn, LEAGUE, leagueTable, makeWorld, openRound, PRESETS, type Result, type Season, startSeason, tableOf, turnYear, wearers, wearersIn } from '../src/index.ts';

const world = makeWorld(createRng('crown'), 'crown'), begin = (division: 1 | 2 = 1, champion?: number) => startSeason(world, division, [], champion);
function results(s: Season, from: number, to: number, seed: string): void { const r = createRng(seed); for (const f of s.fixtures) if (f.round >= from && f.round <= to) s.results.push({ ...f, score: [r.int(0, 3), r.int(0, 3)] }); }
const whole = (i: number, champion?: number) => { const s = begin(1, champion); results(s, 1, 15, `a${i}`); drawRunIn(s); results(s, 16, 29, `b${i}`); return s; };
/** Four clubs: 1 beats 2 and so on, one line a matchday */
const g = (round: number, home: number, away: number, a: number, b: number): Result => ({ round, home, away, score: [a, b] });

test('in a new league nobody wears the Crown before matchday 6, and then the leader does', () => {
  const s = begin(); assert.deepEqual(wearersIn(s).slice(1), [undefined]);
  for (let n = 1; n < CROWN.from; n++) { const lead = tableOf(s); assert.ok(lead.every((r) => !r.wears)); results(s, n, n, `n${n}`); }
  const t = tableOf(s); assert.equal(wearersIn(s)[6], t[0]!.club); assert.deepEqual(t.filter((r) => r.wears).map((r) => r.club), [t[0]!.club]);
});
test('until then the champions of last season wear it, and lose it to the leader', () => {
  const id = [...begin().clubs.keys()][4]!, s = begin(1, id); assert.equal(tableOf(s).find((r) => r.wears)!.club, id);
  results(s, 1, 5, 'champion'); assert.deepEqual(wearersIn(s).slice(1, 6), [id, id, id, id, id]);
  const t = tableOf(s), mine = t.find((r) => r.club === id)!; assert.equal(wearersIn(s)[6], t[0]!.points > mine.points ? t[0]!.club : id);
});
test('level on points is not enough to take it', () => {
  // four clubs. After five matchdays 1 leads with 15 points and 2 has 12.
  const ids = [1, 2, 3, 4], first = [1, 2, 3, 4, 5].flatMap((n) => [g(n, 1, 3, 1, 0), g(n, 2, 4, n === 1 ? 0 : 9, n === 1 ? 1 : 0)]);
  assert.equal(wearers(ids, first)[6], 1);
  const level = [...first, g(6, 3, 1, 1, 0), g(6, 2, 4, 9, 0)], t = leagueTable(ids, level, {});
  // 3 beat the wearer: 4 points. 2 is level with 1 on 15 and has far more goals, so he is first in the table. 1 keeps the Crown.
  assert.deepEqual(t.map((r) => [r.club, r.points, r.crowns]), [[2, 15, 0], [1, 15, 0], [3, 4, 1], [4, 3, 0]]); assert.equal(t.find((r) => r.wears)!.club, 1);
  const above = [...level, g(7, 1, 3, 0, 0), g(7, 2, 4, 1, 0)]; assert.deepEqual(wearers(ids, above).slice(6), [1, 1, 2]);
});
test('a draw with him is one point, and he keeps his own three for a win', () => {
  const ids = [1, 2, 3, 4], t = leagueTable(ids, [g(1, 1, 2, 1, 1), g(1, 3, 4, 0, 0), g(2, 1, 3, 2, 0), g(2, 2, 4, 1, 0), g(3, 4, 1, 1, 0)], { champion: 1 });
  assert.deepEqual(Object.fromEntries(t.map((r) => [r.club, r.points])), { 1: 4, 2: 4, 3: 1, 4: 5 });
});
test('whole seasons: the points add up, he is settled before the matchday, and the lower group never has it', () => {
  for (let i = 0; i < 12; i++) {
    const s = whole(i, i % 2 ? [...begin().clubs.keys()][i]! : undefined), worn = wearersIn(s), end = tableOf(s), top = end.slice(0, 8).map((r) => r.club); assert.equal(worn.length, LEAGUE.rounds + 2); assert.equal(worn.at(-1), end[0]!.club, 'the champions end the season with it');
    for (const r of end) { const t = r.since ?? r; assert.equal(r.points, (r.start ?? 0) + 3 * t.won + t.drawn + t.crowns!); }
    for (let n = 1; n <= LEAGUE.rounds; n++) {
      const before = { ...s, results: s.results.filter((r) => r.round < n) }, part = { ...s, results: s.results.filter((r) => r.round < n || (r.round === n && r.home % 2 === 0)) }, t = tableOf(before), w = t.find((r) => r.wears);
      assert.equal(w?.club, worn[n]); assert.equal(wearersIn(part)[n], worn[n], 'results of the same matchday change nothing');
      if (n >= CROWN.from) assert.equal(w!.points, Math.max(...t.slice(0, n > LEAGUE.cut ? 8 : 16).map((r) => r.points)), 'nobody has more points than the wearer');
      if (n > LEAGUE.cut) assert.ok(top.includes(w!.club));
    }
    const mixed = s.results.toSorted((a, b) => ((a.home * 31 + a.round * 17) % 23) - ((b.home * 31 + b.round * 17) % 23)); assert.deepEqual(leagueTable([...s.clubs.keys()], mixed, { champion: s.champion }), end, 'the order the results came in does not matter');
  }
});
test('Division 2 has no Crown', () => { const s = begin(2, 3); results(s, 1, 9, 'two'); assert.equal(s.champion, undefined); assert.deepEqual(wearersIn(s), []); assert.ok(tableOf(s).every((r) => !r.wears && r.crowns === undefined && r.points === 3 * r.won + r.drawn)); });
test('the champions start the next season with it', () => {
  const one = whole(1), two = begin(2); results(two, 1, 15, 'x'); drawRunIn(two); results(two, 16, 29, 'y');
  const t = turnYear(world, [one, two]); assert.equal(t.seasons[0].champion, tableOf(one)[0]!.club); assert.equal(t.seasons[1].champion, undefined); assert.equal(tableOf(t.seasons[0]).find((r) => r.wears)!.club, t.champions[0]);
});
test('against the wearer a computer manager picks his best men and may change more, and only then', () => {
  const s = begin(1, [...begin().clubs.keys()][0]!), c = [...s.clubs.values()][1]!, p = c.squad.find((q) => q.position !== 'GK')!; s.players.get(p.id)!.run = 12;
  assert.equal(edgeIn(s, c, undefined, true)(p).edge! - edgeIn({ ...s }, { ...c, manager: { ...c.manager, youth: 0 } })(p).edge!, 4, 'no rest for this one');
  const r = openRound(s), own = c.squad.slice(0, 11), them = { overall: 90, last: { press: 2, line: 2, compact: 1, win: 'counter' } as never, danger: undefined }, plan = { ...PRESETS.balanced.plan, ment: 0.5 };
  assert.equal(r.length, 8);
  const profile = { ...c.manager, risk: 0.5, patience: 0.5 }, two = adapt(plan, own, '4-4-2', 60, them, profile, true).changes, three = adapt(plan, own, '4-4-2', 60, them, profile, true, undefined, 3).changes; assert.ok(two.length <= 2 && three.length <= 3 && three.length >= two.length); assert.deepEqual(three.slice(0, two.length), two);
});
