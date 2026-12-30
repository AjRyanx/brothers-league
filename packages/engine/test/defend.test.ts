import assert from 'node:assert/strict';
import { test } from 'node:test';
import { careFor, defendProblems, HARROW_BAY, momentOf, playMatch, PRESETS, startOf, teamShape, type Tactics, TUNED } from '../src/index.ts';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

const plain: Tactics = { form: '4-4-2', ment: 0, pass: 1, press: 1, line: 1 };
const back = (tac: Tactics, ball = 55) => { const men = teamShape(tac, ball, false).filter((s) => s.unit === 'Defence'); return men.reduce((a, s) => a + s.x, 0) / men.length; };
const wide = (tac: Tactics) => { const ys = teamShape(tac, 50, false).filter((s) => s.slot).map((s) => s.y); return Math.max(...ys) - Math.min(...ys); };

test('a team saved before starts where its pressing did', () => {
  assert.deepEqual(([0, 1, 2] as const).map((press) => startOf({ press })), ['low', 'mid', 'high']);
  assert.equal(startOf({ press: 2, start: 'low' }), 'low');
});
test('only the defensive line moves the men at the back', () => {
  const usual = back(plain);
  for (const x of [{ ment: 1 }, { ment: -1 }, { press: 0, start: 'low' }, { press: 2, start: 'high' }, { compact: 2 }] as Partial<Tactics>[]) assert.ok(Math.abs(back({ ...plain, ...x }) - usual) < 0.5, JSON.stringify(x));
  assert.ok(back({ ...plain, line: 2 }) - back({ ...plain, line: 0 }) > 1.5 * TUNED.lineStep, `${back({ ...plain, line: 2 }) - back({ ...plain, line: 0 })} m for two steps of ${TUNED.lineStep}`);
});
test('tight and loose are about the width alone', () => {
  assert.ok(wide({ ...plain, compact: 0 }) - wide({ ...plain, compact: 2 }) > 6);
});
test('another place near either goal counts only while the ball is there', () => {
  const tac = { ...plain, high: '4-3-3', deep: '5-3-2' };
  assert.deepEqual([90, 50, 15].map((x) => momentOf(tac, x)), [{ form: '4-3-3', u: 1 }, { u: 0 }, { form: '5-3-2', u: 1 }]);
  assert.deepEqual(teamShape(tac, 50, false), teamShape(plain, 50, false));
  assert.notDeepEqual(teamShape(tac, 80, false), teamShape(plain, 80, false));
  assert.notDeepEqual(teamShape(tac, 20, false), teamShape(plain, 20, false));
});
test('every style is legal, and nonsense is refused', () => {
  for (const p of Object.values(PRESETS)) assert.deepEqual(defendProblems(p.plan), []);
  const bad = [{ start: 'nowhere' }, { push: 3 }, { trap: 'yes' }, { high: '9-9-9' }, { deep: 7 }, { watch: {} }, { watch: [{ id: 1, how: 'kick' }] }, { watch: [1, 2, 3, 4].map((id) => ({ id, how: 'close' })) }, { watch: [1, 2].map((id) => ({ id, how: 'two' })) }, { watch: [{ id: 1, how: 'close' }, { id: 1, how: 'weak' }] }];
  for (const x of bad) assert.ok(defendProblems(x as never).length, JSON.stringify(x));
});
test('an instruction finds its man by who he is', () => {
  const w = [{ id: 7, how: 'two' as const }];
  assert.equal(careFor(w, { id: 7, num: 1 }), 'two'); assert.equal(careFor(w, { id: 1, num: 7 }), undefined); assert.equal(careFor(undefined, { id: 7, num: 7 }), undefined);
});
test('two men on somebody take him out of the match, and leaving him lets him play', () => {
  const touches = (watch: Tactics['watch']) => { let n = 0; for (let i = 0; i < 10; i++) { const a = realTeam(createRng(`d/${i}/a`), 70, { ...plain, watch }), b = realTeam(createRng(`d/${i}/b`), 70, plain); n += playMatch({ home: a, away: b, seed: 100 + i, neutral: true }, TUNED).rec.filter((e) => e.team === 1 && e.who === 10 && ['pass', 'cross', 'shot', 'dribble'].includes(e.action)).length; } return n; };
  const free = touches(undefined);
  assert.ok(touches([{ id: 10, how: 'two' }]) < free * 0.85); assert.ok(touches([{ id: 10, how: 'leave' }]) > free);
});
test('the old game knows nothing of all this', () => {
  const go = (more: Partial<Tactics>) => playMatch({ home: realTeam(createRng('h/a'), 70, { ...plain, ...more }), away: realTeam(createRng('h/b'), 70, plain), seed: 5 }, HARROW_BAY).score;
  assert.deepEqual(go({ start: 'low', push: 'in', marking: 'men', trap: true, theirs: 'stop', trigger: 'wide' }), go({}));
});
test('one-sided push and central pressing trigger are valid and work in matches', () => {
  for (const push of ['left', 'right'] as const) assert.deepEqual(defendProblems({ push }), []);
  assert.deepEqual(defendProblems({ trigger: 'middle' }), []);
  const a = realTeam(createRng('trap/a'), 70, { ...plain, push: 'left', trigger: 'middle' }), b = realTeam(createRng('trap/b'), 70, plain);
  const m = playMatch({ home: a, away: b, seed: 42, neutral: true }, TUNED);
  assert.ok(m.over && m.rec.length > 0);
});
