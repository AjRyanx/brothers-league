import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { clubSays, DEAL, endsFrom, freeMen, isMonday, makeWorld, mindOf, moveMan, nextWindow, pairKey, replacement, startSeason, windowOn } from '../src/index.ts';

test('the windows open and close on the days of the plan', () => {
  for (const [day, name] of [['2026-05-31', undefined], ['2026-06-01', 'summer'], ['2026-08-15', 'summer'], ['2026-08-16', undefined], ['2026-12-31', undefined], ['2027-01-01', 'January'], ['2027-01-22', 'January'], ['2027-01-23', undefined]] as const) assert.equal(windowOn(day)?.name, name, day);
  assert.equal(nextWindow('2026-08-16').from, '2027-01-01'); assert.equal(nextWindow('2027-01-22').from, '2027-06-01'); assert.ok(isMonday('2026-07-06') && !isMonday('2026-07-07'));
  assert.equal(endsFrom('2026-07-01')[0], '2027-06-30'); assert.equal(endsFrom('2027-01-10')[0], '2027-06-30'); assert.deepEqual(endsFrom('2027-06-01').at(0), '2028-06-30');
});
test('a club answers the same offer the same way, and never takes much less than it asks', () => {
  let low = 0;
  for (let id = 0; id < 400; id++) { const say = (fee: number) => clubSays(fee, 1e6, 's', 2026, id); assert.equal(say(1e6), 'yes'); assert.equal(say(1e6 * (1 - DEAL.margin) - 1), 'price'); assert.equal(say(749_999), 'bad'); assert.equal(say(96e4), say(96e4)); if (say(96e4) === 'yes') low++; }
  assert.ok(low > 120 && low < 280, `${low}`);
});
test('a man wants more to sit out or to join a weaker club, and in the end he stays', () => {
  const mean = (x: Partial<Parameters<typeof mindOf>[0]>) => { const all = Array.from({ length: 300 }, (_, id) => mindOf({ place: 0, age: 26, usual: 50_000, mine: 75, his: 75, seed: 's', id, ...x })); return { wage: all.reduce((a, m) => a + m.wage, 0) / 300, comes: all.filter((m) => m.comes).length / 300 }; };
  const plain = mean({}), sits = mean({ place: 1 }), young = mean({ place: 1, age: 19 }), down = mean({ his: 85 }), both = mean({ place: 2, his: 85 });
  assert.equal(plain.comes, 1); assert.ok(plain.wage < 51_000 && sits.wage > plain.wage && young.wage < sits.wage && down.wage > plain.wage); assert.equal(both.comes, 0); assert.ok(mean({ place: 1, his: undefined }).wage < sits.wage);
});
test('a man moves with his season, his club gets one for him, and nobody is lost', () => {
  const w = makeWorld(createRng('move'), 'move'), s = [startSeason(w, 1), startSeason(w, 2)] as const, from = s[1].clubs.get([...s[1].clubs.keys()][0]!)!, to = s[0].clubs.get(10)!, p = from.squad[5]!, own = s[1].players.get(p.id)!, mate = from.squad[6]!; own.goals = 7;
  const inst = replacement(p, 2026, 800_001, createRng('x')), got = moveMan(w, s, { p, own }, 10, from.id, inst);
  assert.equal(from.squad.length, 25); assert.equal(to.squad.length, 26); assert.ok(from.squad.includes(inst) && !from.squad.some((q) => q.id === p.id)); assert.equal(inst.position, p.position); assert.ok(inst.ability <= p.ability + 0.6 && inst.ability >= p.ability - 5);
  assert.equal(new Set(to.squad.map((q) => q.number)).size, 26); assert.equal(s[0].players.get(p.id)!.goals, 7); assert.ok(!s[1].players.has(p.id) && s[1].players.has(800_001)); assert.ok(!s[1].pairs.has(pairKey(p.id, mate.id))); assert.equal(got.id, p.id);
  for (const x of s) assert.deepEqual([...x.players.keys()], [...x.clubs.values()].flatMap((c) => c.squad.map((q) => q.id)));
  assert.ok(w.clubs.find((c) => c.id === 10)!.squad.some((q) => q.id === p.id));
});
test('there are thirty men without a club, the same ones for the same league', () => {
  const a = freeMen('s', 2026); assert.equal(a.length, 30); assert.deepEqual(a, freeMen('s', 2026)); assert.equal(a.filter((f) => f.p.position === 'GK').length, 2); assert.ok(a.every((f) => f.p.ability < 77)); assert.ok(!freeMen('s', 2027).some((f) => a.some((q) => q.p.id === f.p.id)));
});
