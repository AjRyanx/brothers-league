/** From one season to the next. Plan: Transfers and Seasons (v2), section 12. The seasons here have made-up results: `npm run years` plays them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATTRIBUTES, createRng, type Player } from '@bl/shared';
import { movers, ageAt, aged, developWeek, makePlayer, makeWorld, type Season, type Seasons, startSeason, stops, tableOf, TURN, turnYear } from '../src/index.ts';

const world = makeWorld(createRng('turn'), 'turn'), people = [9, 10], begin = (): [Season, Season] => [startSeason(world, 1, people), startSeason(world, 2, people)], all = (s: readonly Season[]) => s.flatMap((x) => [...x.clubs.values()].flatMap((c) => c.squad));
/** Every club beats those with a higher number */
function finish(ss: readonly Season[]): void { for (const s of ss) { const ids = [...s.clubs.keys()].sort((a, b) => a - b); s.results = ids.flatMap((h, i) => ids.slice(i + 1).map((a) => ({ round: 1, home: h, away: a, score: [1, 0] }) as Season['results'][number])); for (const p of s.players.values()) p.apps = 20; } }
const plain = (x: unknown) => JSON.stringify(x, (_, v) => (v instanceof Map ? [...v] : v) as unknown);

test('a brother is never relegated: the next computer club goes down', () => {
  const one = Array.from({ length: 16 }, (_, i) => i + 1), two = one.map((i) => i + 16);
  assert.deepEqual(movers([one, two], []), { up: [17, 18], down: [15, 16] });
  assert.deepEqual(movers([one, two], [16]), { up: [17, 18], down: [14, 15] });
  assert.deepEqual(movers([one, two], [14, 16]).down, [13, 15]);
});
test('two go up, two go down, and every squad is whole, year after year', () => {
  let ss: Seasons = begin(), w = world; const used = new Set(all(ss).map((p) => p.id));
  for (let y = 0; y < 4; y++) {
    finish(ss); const before = plain(ss), order = ss.map((s) => tableOf(s).map((r) => r.club)), t = turnYear(w, ss, people);
    assert.equal(plain(ss), before, 'the season before is left as it was'); if (!y) assert.equal(plain(turnYear(w, ss, people)), plain(t), 'the same summer twice');
    assert.deepEqual(new Set(t.seasons[0].clubs.keys()), new Set([...order[0]!.slice(0, 14), ...order[1]!.slice(0, 2)])); assert.equal(t.seasons[1].clubs.size, 16); assert.deepEqual(t.champions, [order[0]![0], order[1]![0]]);
    const now = all(t.seasons), was = new Map(all(ss).map((p) => [p.id, p])); assert.equal(now.length, 800); assert.equal(new Set(now.map((p) => p.id)).size, 800);
    for (const c of t.world.clubs) { assert.equal(c.squad.length, 25); assert.ok(c.squad.filter((p) => p.position === 'GK').length >= 2); assert.equal(new Set(c.squad.map((p) => p.number)).size, 25); }
    for (const p of now) { const o = was.get(p.id), age = ageAt(p, t.year); assert.ok(age <= TURN.oldest); if (o) { assert.equal(age, ageAt(o, t.year - 1) + 1); assert.deepEqual({ ...p.limits, leadership: 0 }, { ...o.limits, leadership: 0 }); for (const k of ATTRIBUTES) if (k !== 'leadership') assert.ok(p.attributes[k] <= Math.max(o.attributes[k], p.limits[k]) + 1e-9, k); } else assert.ok(!used.has(p.id) && p.id < 1e6, 'a number is never given twice'); used.add(p.id); }
    // nobody comes to or leaves a club a person runs, but by age
    for (const l of t.left) if (people.includes(l.club)) assert.equal(l.why, 'retired'); for (const c of t.came) if (people.includes(c.club)) assert.ok(c.from === 'youth' && c.age >= 17 && c.age <= 19);
    for (const s of t.seasons) { assert.equal(s.round, 0); assert.equal(s.results.length, 0); for (const p of s.players.values()) assert.equal(p.apps + p.goals + p.memory.history.length, 0); }
    ss = t.seasons; w = t.world;
  }
});
test('the young grow, the old slow down, keepers last longer, and playing helps', () => {
  const rng = createRng('ages'), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length, step = (age: number, apps = 25, pos: Player['position'] = 'CM') => mean(Array.from({ length: 300 }, (_, i) => { const p = makePlayer(rng, i + 1, pos, 65, 2026, { age: age - 1, potential: age < 26 ? 78 : 66 }); return aged(p, age, apps, rng.stream(`${age}/${i}`)).ability - p.ability; }));
  // the same men from 17 to 25: most in the first years, and close to their best at the end
  let men = Array.from({ length: 300 }, (_, i) => makePlayer(rng, i + 1, 'CM', 60, 2026, { age: 17, potential: 74 })); const years: number[] = [], start = mean(men.map((p) => p.ability));
  for (let age = 18; age <= 25; age++) { const next = men.map((p, i) => aged(p, age, 25, rng.stream(`life/${age}/${i}`))); years.push(mean(next.map((p) => p.ability)) - mean(men.map((p) => p.ability))); men = next; }
  assert.ok(mean(years.slice(0, 3)) > mean(years.slice(5)) + 0.3, `fastest when youngest: ${years.map((y) => y.toFixed(1)).join(', ')}`); assert.ok(mean(men.map((p) => p.ability)) - start > 9);
  assert.ok(step(20) > step(20, 0), 'and faster if he plays'); assert.ok(Math.abs(step(27)) < 0.4);
  assert.ok(step(31) < -0.3 && step(34) < step(31) - 0.8); assert.ok(step(34, 25, 'GK') > step(34) + 0.8);
  const old = makePlayer(rng, 1, 'ST', 70, 2026, { age: 31, potential: 70 }), older = Array.from({ length: 200 }, (_, i) => aged(old, 32, 25, rng.stream(`legs/${i}`))); assert.ok(mean(older.map((p) => p.attributes.pace)) - old.attributes.pace < 1.5 * (mean(older.map((p) => p.attributes.passing)) - old.attributes.passing), 'legs go first');
  const share = (age: number, pos: Player['position'] = 'CM') => { const p = { ...old, position: pos }; return Array.from({ length: 400 }, (_, i) => stops(p, age, rng.stream(`stops/${age}/${i}`))).filter(Boolean).length / 400; };
  assert.equal(share(32), 0); assert.ok(share(33) > 0 && share(33) < share(35) && share(35) < share(37)); assert.equal(share(40), 1); assert.equal(share(35, 'GK'), 0);
});

test('weekly development stores fractional attributes and ignores contextual memory', () => {
  const make = () => makeWorld(createRng('weekly-development'), 'weekly-development'), w1 = make(), w2 = make(), x1 = startSeason(w1, 1), x2 = startSeason(w2, 1),
    c1 = [...x1.clubs.values()][0]!, p1 = c1.squad.find((p) => ageAt(p, w1.year + 1) < 24)!, p2 = x2.clubs.get(c1.id)!.squad.find((p) => p.id === p1.id)!, o1 = x1.players.get(p1.id)!, o2 = x2.players.get(p2.id)!, age = ageAt(p1, w1.year + 1), before = { ...p1.attributes }, rng = createRng(`turn/${w1.seed}/${w1.year + 1}`).stream(`club/${c1.id}`).stream(`player/${p1.id}`);
  o1.memory.now = -10; o2.memory.now = 3;
  assert.equal(stops(p1, age, rng), false);
  aged(p1, age, o1.apps, rng);
  developWeek(w1, [x1, startSeason(w1, 2)]); developWeek(w2, [x2, startSeason(w2, 2)]);
  for (const k of ATTRIBUTES) {
    assert.equal(p1.attributes[k], p2.attributes[k], k);
  }
  assert.ok(ATTRIBUTES.some((k) => p1.attributes[k] > before[k]), 'weekly development changes stored attributes');
  assert.ok(ATTRIBUTES.some((k) => Math.abs(p1.attributes[k] * 10 - Math.round(p1.attributes[k] * 10)) > 1e-6), 'weekly changes keep fractions');
});
