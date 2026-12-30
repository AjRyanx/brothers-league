import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantPlayers, assistantSheet, fixRoles, ideaChoices, makeWorld, type PresetId, PRESETS, settingsOf, SHAPES, sheetProblems, slotsOf, startSeason, whoDoes } from '@bl/engine';
import { createRng } from '@bl/shared';
import { setFar, setIdea, setIdeaAny, setSpot, setWho, toggleIdeaWho, warningsOf, setWatch } from '../src/ideas.ts';

const s = startSeason(makeWorld(createRng('ideas'), 'ideas'), 1, [9]), name = (i: number) => `Man ${i}`;
test('no ready-made style starts with a warning, in any formation', () => {
  for (const f of SHAPES) for (const style of Object.keys(PRESETS) as PresetId[]) { const x = assistantSheet(s, 9, f, style); assert.deepEqual(warningsOf(x, name).map((w) => w.text), [], `${style}, ${f}`); assert.deepEqual(sheetProblems(s, 9, x), []); }
});
test('every warning has a way out that ends it, and the team stays legal', () => {
  let x = assistantSheet(s, 9, '4-4-2', 'balanced'); const suits = ideaChoices(s, 9, x);
  x = setWho(setIdea(setIdea(setIdea(x, 'overlap', 'often', suits), 'underlap', 'often', suits), 'cut-back', 'often', suits), 'underlap', 1); x = setWho(x, 'overlap', 1);
  x = setFar(x, 1, 0); x = { ...x, plan: { ...x.plan, patience: 0, longShots: 2 } };
  for (let n = 0; ; n++) { const all = warningsOf(x, name); if (!all.length) break; assert.ok(n < 8, all[0]!.text); const next = warningsOf(all[0]!.to, name); assert.ok(!next.some((w) => w.text === all[0]!.text), all[0]!.text); x = all[0]!.to; assert.deepEqual(sheetProblems(s, 9, x), []); }
});
test('how far a man goes: his role again, a spot, and who had the spot before', () => {
  const x = assistantSheet(s, 9, '4-4-2', 'balanced'), far = (y: typeof x, i: number) => whoDoes(settingsOf(y))[i]!;
  const usual = far(x, 6).far, other = usual === 0 ? 1 : 0, up = setFar(x, 6, other); assert.deepEqual([far(up, 6).far, far(up, 6).why], [other, 'you']);
  assert.equal(far(setFar(up, 6, usual), 6).why, 'role');
  const a = setSpot(x, 6, 53), b = setSpot(a, 7, 53); assert.equal(far(a, 6).far, 3); assert.equal(b.near![6], null); assert.equal(b.near![7], 53); assert.deepEqual(sheetProblems(s, 9, b), []);
  const c = setSpot(setSpot(x, 6, 53), 7, 0); assert.equal(c.near![6], 53); assert.equal(c.near![7], null);
  assert.equal(setFar(b, 7, 1).near![7], null);
});
test('a man who changes his place hands the idea on, unless the manager chose him', () => {
  const x = assistantSheet(s, 9, '4-3-3', 'high press'), lap = fixRoles(s, 9, setIdea(x, 'overlap', 'often', ideaChoices(s, 9, x))), who = lap.plan.ideas!.find((i) => i.id === 'overlap')!.who!;
  const mine = setWho(lap, 'overlap', who === 1 ? 4 : 1), back = fixRoles(s, 9, mine).plan.ideas!.find((i) => i.id === 'overlap')!; assert.equal(back.who, who === 1 ? 4 : 1); assert.equal(back.mine, true);
});
test('the clashes in starting an attack and moving up are all said, and each way out ends one', () => {
  const x = assistantSheet(s, 9, '4-3-3', 'balanced'), full = (y: typeof x) => { for (let n = 0; ; n++) { const all = warningsOf(y, name); if (!all.length) return n; assert.ok(n < 9, all[0]!.text); y = all[0]!.to; assert.deepEqual(sheetProblems(s, 9, y), [], all[0]!.fix); } }, plan = (v: Partial<typeof x.plan>) => ({ ...x, plan: { ...x.plan, ...v } });
  assert.deepEqual(warningsOf(x, name), []);
  for (const v of [{ keeperBall: 'long', extra: 'mid' }, { keeperBall: 'long', pressed: 'through' }, { way: 'left', switches: 2 }, { width: 0, switches: 2 }, { pass: 0, pressed: 'over' }, { way: 'middle', crossFrom: 'line' }] as Partial<typeof x.plan>[]) assert.equal(full(plan(v)), 1, JSON.stringify(v));
  // nobody wide: a full-back and a winger who both come inside on the same side
  const left = slotsOf(x.formIn).flatMap((p, i) => (p[0] === 'L' ? [i] : [])), inside = { ...x, rolesIn: x.rolesIn.map((r, i) => (left.includes(i) ? (slotsOf(x.formIn)[i] === 'LB' ? 'inverted full-back' : 'wide playmaker') : r)) } as typeof x; assert.match(warningsOf(inside, name)[0]!.text, /wide on the left/); assert.ok(full(inside) >= 1);
  assert.match(sheetProblems(s, 9, plan({ way: 'up' as 'left' }))[0]!, /Unknown/); assert.match(sheetProblems(s, 9, plan({ leads: 0 }))[0]!, /Unknown/);
});
test('the clashes in defending are all said, each way out ends one, and no style has any of its own', () => {
  const x = assistantSheet(s, 9, '4-3-3', 'balanced'), plan = (v: Partial<typeof x.plan>) => ({ ...x, plan: { ...x.plan, ...v } });
  for (const style of ['possession', 'counter-attack', 'high press', 'balanced', 'low block'] as const) assert.deepEqual(warningsOf(plan({ ...PRESETS[style].plan, ideas: [] }), name), [], style);
  for (const v of [{ start: 'low', press: 2 }, { start: 'high', press: 0 }, { start: 'high', press: 2, lose: 'regroup' }, { trigger: 'slip', press: 0 }, { push: 'in', trigger: 'wide' }, { push: 'out', trigger: 'middle' }, { marking: 'men', compact: 2 }, { start: 'high', line: 0 }, { start: 'low', line: 2 }, { trap: true, line: 0 }, { trap: true, marking: 'men' }, { start: 'low', line: 0, lose: 'press' }] as Partial<typeof x.plan>[]) {
    const all = warningsOf(plan(v), name); assert.equal(all.length, 1, JSON.stringify(v)); assert.deepEqual(warningsOf(all[0]!.to, name), [], all[0]!.fix); assert.deepEqual(sheetProblems(s, 9, all[0]!.to), []);
  }
});
test('instructions against three of theirs: only one has two men on him, and men of the last opponent are forgotten', () => {
  const them = [1, 2, 3, 4].map((id) => ({ id, name: `${id}`, position: 'ST', foot: 'left', says: 'starter' })), x = assistantSheet(s, 9, '4-3-3', 'balanced');
  let y = setWatch({ ...x, plan: { ...x.plan, watch: [{ id: 99, how: 'two' }] } }, 1, 'two', them); assert.deepEqual(y.plan.watch, [{ id: 1, how: 'two' }]);
  y = setWatch(y, 2, 'two', them); assert.deepEqual(y.plan.watch, [{ id: 1, how: 'close' }, { id: 2, how: 'two' }]);
  y = setWatch(setWatch(y, 3, 'weak', them), 4, 'leave', them); assert.equal(y.plan.watch!.length, 3); assert.deepEqual(sheetProblems(s, 9, y), []); assert.equal(setWatch(y, 4, undefined, them).plan.watch!.length, 2);
});
test('multiple players per idea, contextual positions, and contextual anyone', () => {
  let x = assistantSheet(s, 9, '4-3-3', 'balanced'); const suits = ideaChoices(s, 9, x);
  // free the winger only allows wingers/wing-backs (LW, RW in 4-3-3)
  assert.deepEqual(suits['free the winger'].map((m) => slotsOf(x.formIn)[m.slot]), ['LW', 'RW']);
  // two overlapping full-backs (1 and 4)
  x = toggleIdeaWho(setWho(setIdea(x, 'overlap', 'often', suits), 'overlap', 1), 'overlap', 4);
  assert.deepEqual(x.plan.ideas!.filter((i) => i.id === 'overlap').map((i) => i.who), [1, 4]);
  assert.deepEqual(sheetProblems(s, 9, x), []);
  // two underlapping midfielders (6 and 7)
  x = toggleIdeaWho(setWho(setIdea(x, 'underlap', 'often', suits), 'underlap', 6), 'underlap', 7);
  assert.deepEqual(x.plan.ideas!.filter((i) => i.id === 'underlap').map((i) => i.who), [6, 7]);
  assert.deepEqual(sheetProblems(s, 9, x), []);
  // anyone for one-two (allowed), not for overlap (ignored)
  x = setIdeaAny(setIdea(x, 'one-two', 'often', suits), 'one-two');
  assert.equal(x.plan.ideas!.find((i) => i.id === 'one-two')!.any, true);
  assert.equal(setIdeaAny(x, 'overlap').plan.ideas!.some((i) => i.id === 'overlap' && i.any), false);
  assert.deepEqual(sheetProblems(s, 9, x), []);
  // removing the last specific player switches to anyone where allowed
  const single = toggleIdeaWho(setWho(setIdea(x, 'cut-back', 'often', suits), 'cut-back', 8), 'cut-back', 8);
  assert.equal(single.plan.ideas!.find((i) => i.id === 'cut-back')!.any, true);
});
test('assistantPlayers picks XI and bench without changing tactics, roles or instructions', () => {
  const x = assistantSheet(s, 9, '4-3-3', 'balanced');
  const custom = { ...x, plan: { ...x.plan, way: 'flanks' as const, ideas: [{ id: 'overlap' as const, often: true, who: 1, mine: true }, { id: 'overlap' as const, often: true, who: 4, mine: true }] }, rolesIn: x.rolesIn.map((r, i) => (i === 1 ? 'inverted full-back' as const : r)), far: [null, 2, null, null, 2, null, null, null, null, null, null] as typeof x.far };
  const picked = assistantPlayers(s, 9, custom);
  assert.deepEqual(picked.plan, custom.plan);
  assert.deepEqual(picked.rolesIn, custom.rolesIn);
  assert.deepEqual(picked.far, custom.far);
  assert.deepEqual(picked.set, custom.set);
  assert.equal(picked.xi.length, 11);
  assert.deepEqual(sheetProblems(s, 9, picked), []);
});
test('two centre-backs who both go to the ball: a warning, and a way out', () => {
  const x = assistantSheet(s, 9, '4-4-2', 'balanced'), cbs = slotsOf(x.form).flatMap((p, i) => (p === 'CB' ? [i] : [])), plain = { ...x, roles: x.roles.map((r, i) => (cbs.includes(i) ? 'hold shape' as const : r)) }, both = (i: number) => (cbs.includes(i) ? 'stopper' : undefined), one = (i: number) => (i === cbs[0] ? 'stopper' : i === cbs[1] ? 'reader' : undefined);
  assert.equal(warningsOf(plain, name, one).length, 0); const [w, ...rest] = warningsOf(plain, name, both); assert.match(w!.text, /both go to the ball/); assert.equal(rest.length, 0);
  assert.deepEqual(warningsOf(w!.to, name, both), []); assert.deepEqual(sheetProblems(s, 9, w!.to), sheetProblems(s, 9, plain));
});
