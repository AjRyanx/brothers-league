/** What the market, the analyst and the scout believe. Plan: Moneyball (v1), step 3. `npm run veil` measures it over whole leagues. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageAt, agreed, believed, levelsOf, makeWorld, MARKET, sees, shownOf, STAFF, staffOf, startSeason, stepIn, levelAt, tierName, tierOf } from '@bl/engine';
import { createRng } from '@bl/shared';

const world = makeWorld(createRng('opinion'), 'opinion'), x = startSeason(world, 1, []), men = [...x.clubs.values()].flatMap((club) => club.squad.map((p) => ({ p, club, o: x.players.get(p.id)!, age: ageAt(p, world.year) }))), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

test('the market is wrong about single men, not about all of them together, and always in the same way', () => {
  const off = men.map(({ p, o, age, club }) => believed(world.seed, p, o, age, club) - shownOf(p, o.memory));
  assert.deepEqual(men.map(({ p, o, age, club }) => believed(world.seed, p, o, age, club) - shownOf(p, o.memory)), off);
  assert.ok(Math.abs(mean(off)) < 0.8, `${mean(off)}`); assert.ok(off.every((v) => Math.abs(v) <= MARKET.most)); const spread = Math.sqrt(mean(off.map((v) => v * v))); assert.ok(spread > 1.5 && spread < 3.5, `${spread}`);
  // luck in front of goal makes a man dear
  const { p, o, age, club } = men.find((m) => m.p.position === 'ST')!; assert.ok(believed(world.seed, p, { ...o, apps: 10, goals: 12 }, age, club) > believed(world.seed, p, { ...o, apps: 10, goals: 1 }, age, club) + 1);
});
test('more matches and better staff are wrong less often, and everybody starts with ordinary ones', () => {
  const team = levelsOf(world.clubs.find((c) => c.id === 10)!, x), share = (post: 'analyst' | 'scout', quality: number, n: number) => mean(men.map(({ p, o, age, club }) => (stepIn(team, p, sees({ post, quality, blind: STAFF.blind[post][0]! } as never, 'a/1', p, o, age, n, club)!.level) === stepIn(team, p, shownOf(p, o.memory)) ? 1 : 0)));
  for (const [post, few, many] of [['analyst', 3, 30], ['scout', 0, 5]] as const) { assert.ok(share(post, 1, many) > 0.75); assert.ok(share(post, 1, many) > share(post, 0, many) + 0.1); assert.ok(share(post, 0.5, many) > share(post, 0.5, few)); assert.ok(share(post, 0, few) < 0.6); }
  for (const post of ['analyst', 'scout'] as const) assert.equal(new Set([1, 2, 3].map((seat) => staffOf(world.seed, seat, post).quality)).size, 1);
  const { p, o, age, club } = men[5]!; assert.equal(sees(staffOf(world.seed, 1, 'analyst'), 'a/1', p, o, age, 0, club), undefined, 'no numbers, no opinion');
  const a = sees(staffOf(world.seed, 1, 'analyst'), 'a/1', p, o, age, 12, club)!, b = sees(staffOf(world.seed, 1, 'scout'), 'a/1', p, o, age, 2, club)!, both = agreed([a, b])!; assert.ok(both.level >= Math.min(a.level, b.level) && both.level <= Math.max(a.level, b.level));
});

test('the league scale rises in halves, and a new league fills all of it', () => {
  const all = Array.from({ length: 100 }, (_, i) => tierOf(i + 1)); assert.ok(all.every((t, i) => t >= 0.5 && t <= 5 && Number.isInteger(t * 2) && t >= (all[i - 1] ?? 0.5)));
  for (let t = 0.5; t <= 5; t += 0.5) assert.equal(tierOf(levelAt(t)), t);
  assert.deepEqual([60, 69, 72, 75, 79, 85].map((v) => tierName(tierOf(v))), ['Division 2', 'Division 2', 'Lower table', 'Mid-table', 'Top six', 'Title']);
  assert.equal(new Set(men.map(({ p, o }) => tierOf(shownOf(p, o.memory)))).size, 10);
});
