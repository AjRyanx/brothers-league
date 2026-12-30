import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LiveEvent, LiveNow, LivePlayer } from '@bl/server/protocol';
import { ask, chanceFact, goalFacts, goalsElsewhere, held, kindOf, LEAST, nothing, ordinal, type Showing, special, STAYS, step, WAITS } from '../src/match/queue.ts';

const ev = (kind: string, more: Partial<LiveEvent> = {}): LiveEvent => ({ minute: 30, side: 0, kind, text: '', big: false, player: 1, ...more }), who = { id: 1, name: 'Ruben Verhoeven', number: 9, look: {} as LivePlayer['look'], age: 25, apps: 12, goals: 3, assists: 2 } satisfies LivePlayer;
/** which kind is shown at each moment */
const at = (s: Showing, t: number): [Showing, string | undefined] => { const n = step(s, t); return [n, n.current?.kind]; };

test('graphics: a goal comes at once, others wait their turn, and nothing waits for more than ten seconds', () => {
  let s = step(ask(nothing, 'yel', ev('yel'), 0), 0), k: string | undefined;
  s = ask(s, 'red', ev('red', { side: 1 }), 100);
  [s, k] = at(s, LEAST - 1); assert.equal(k, 'yel', 'each stays long enough to be read');
  [s, k] = at(s, LEAST); assert.equal(k, 'red', 'then the more important one comes');
  s = ask(s, 'sub', ev('sub'), 2600); s = ask(s, 'goal', ev('goal'), 2700);
  [s, k] = at(s, 2700); assert.equal(k, 'goal');
  [s, k] = at(s, 2700 + STAYS.goal - 1); assert.equal(k, 'goal');
  [s, k] = at(s, 2700 + STAYS.goal); assert.equal(k, 'sub');
  s = ask(s, 'elsewhere', undefined, 7300, { home: 1, away: 2, score: [1, 0], name: 'X', minute: 3 }); [s, k] = at(s, 7300 + LEAST); assert.equal(k, 'sub', 'goals elsewhere never push one of ours away');
  const old = ask(step(ask(nothing, 'goal', ev('goal'), 0), 0), 'yel', ev('yel'), 0);
  assert.equal(step(old, WAITS + 1).current, undefined, 'old news is dropped');
  const after = step(held(old, 60_000), 60_000); assert.equal(after.current?.kind, 'yel', 'a stopped clock makes nothing old, and a goal from before the break does not come back'); assert.equal(after.waiting.length, 0);
});
test('graphics: two of a kind from one team are shown together', () => {
  let s = ask(ask(nothing, 'sub', ev('sub'), 0), 'sub', ev('sub', { player: 2 }), 0);
  s = step(ask(s, 'sub', ev('sub', { side: 1 }), 0), 0);
  assert.equal(s.current?.events.length, 2); assert.equal(s.waiting.length, 1);
  s = ask(s, 'sub', ev('sub', { player: 3 }), 2000); assert.equal(s.current?.events.length, 3); assert.equal(step(s, 2000 + STAYS.sub - 1).current?.events.length, 3);
});
test('graphics: what is said about a goal is true, and a late one is a lead and never a winner', () => {
  const goal = (more: Partial<LiveEvent>) => ev('goal', { score: [2, 0], nth: 1, metres: 12, chance: 0.4, ...more }), word = (more: Partial<LiveEvent>) => special(goal(more))?.value;
  assert.equal(word({}), undefined); assert.equal(word({ nth: 3 }), 'Hat-trick'); assert.equal(word({ nth: 4 }), '4'); assert.equal(word({ nth: 2 }), '2');
  assert.deepEqual(special(goal({ score: [2, 2] })), { value: 'Equaliser', label: 'it was 1 – 2' }); assert.deepEqual(special(goal({ side: 1, score: [2, 2] })), { value: 'Equaliser', label: 'it was 2 – 1' });
  assert.equal(word({ minute: 88, score: [2, 1] }), 'Late lead'); assert.equal(word({ minute: 88, score: [3, 1] }), undefined); assert.equal(word({ metres: 28 }), '28 m'); assert.equal(word({ chance: 0.08 }), '1 in 13');
  const facts = (more: Partial<LiveEvent>, p = who, second?: string) => goalFacts(goal(more), p, second).map((f) => `${f.value} ${f.label}`);
  assert.deepEqual(facts({ nth: 2 }, who, 'Gaskell'), ['2 goals today', '5 this season', 'Gaskell set it up']);
  assert.deepEqual(facts({}, { ...who, goals: 0 }), ['First this season', '12 m from goal']);
  assert.deepEqual(facts({ metres: 28 }), ['28 m from goal', '4 this season']);
  assert.deepEqual(facts({ how: 'penalty', metres: 11 }), ['4 this season', 'Penalty from 11 m']);
});
test('graphics: one fact about the man with a chance', () => {
  assert.equal(chanceFact(who, 1, 0), '4 goals this season, 1 today'); assert.equal(chanceFact({ ...who, goals: 0 }, 1, 0), '1 goal this season, 1 today');
  assert.equal(chanceFact({ ...who, goals: 0 }, 0, 1), '3 assists this season'); assert.equal(chanceFact({ ...who, goals: 0, assists: 0 }, 0, 0), '13th match this season'); assert.equal(chanceFact({ ...who, goals: 0, assists: 0, apps: 0 }, 0, 0), 'First match this season');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 90].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '90th']);
});
test('graphics: goals elsewhere come from our division only, once, and old events get none', () => {
  const f = [{ division: 1, home: 1, away: 2 }, { division: 2, home: 3, away: 4 }, { division: 1, home: 5, away: 6 }] as const, o = (h: number): LiveNow['others'][number] => ({ score: [h, 0], minute: 9, over: false, last: { minute: 9, side: 0, name: 'Bo' } });
  const was = [o(0), o(0), o(0)], now = [o(1), o(1), o(1)];
  assert.deepEqual(goalsElsewhere(was, now, f, 1, new Set([5])).map((x) => x.home), [1]); assert.deepEqual(goalsElsewhere(now, now, f, 1, new Set()), []); assert.deepEqual(goalsElsewhere(undefined, now, f, 1, new Set()), []);
  assert.equal(kindOf(ev('goal'), 31), 'goal'); assert.equal(kindOf(ev('goal'), 40), undefined); assert.equal(kindOf(ev('save'), 30), undefined); assert.equal(kindOf(ev('goal', { player: undefined }), 30), undefined);
});
