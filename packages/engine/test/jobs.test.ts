/** Football jobs in other hands. Plan: Staff (v1), step 4. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { against, assistantSheet, beginRound, makeWorld, otherShape, picks, rested, sheetProblems, startSeason, takers, teamTonight } from '../src/index.ts';

const world = makeWorld(createRng('jobs'), 'jobs'), s = startSeason(world, 1), ids = [...s.clubs.keys()], avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length; beginRound(s);
const sheets = new Map(ids.map((id) => [id, assistantSheet(s, id)])), show = (id: number, x: Parameters<typeof teamTonight>[2]) => teamTonight(s, id, x).overall;
test('a good assistant picks nearly the best eleven, an ordinary one is at most half a point off, and every eleven is legal', () => {
  const by = (q: number) => avg(ids.flatMap((id) => [0, 1, 2, 3].map((n) => { const x = picks(s, id, sheets.get(id)!, q, `${id}/${n}`); assert.deepEqual(sheetProblems(s, id, x), []); return show(id, x) - show(id, picks(s, id, sheets.get(id)!, 1, 'best')); }))); const v = [0, 0.5, 1].map(by); console.log('eleven', v);
  assert.ok(v[2] === 0 && v[1]! <= 0 && v[1]! > -0.5 && v[0]! < v[1]!);
});
test('tired men are rested when somebody nearly as good is there, and a good physio sees more of them', () => {
  const was = new Map(ids.flatMap((id) => sheets.get(id)!.xi.slice(3, 7).map((p) => { const o = s.players.get(p)!, e = o.energy; o.energy = 60; return [p, e] as const; })));
  const by = (q: number) => ids.reduce((n, id) => { const r = rested(s, id, sheets.get(id)!, q, `${id}`); assert.deepEqual(sheetProblems(s, id, r.sheet), []); for (const [on, off] of r.swaps) assert.ok(was.has(off) && !was.has(on) && r.sheet.xi.includes(on) && !r.sheet.xi.includes(off)); return n + r.swaps.length; }, 0); const v = [by(0), by(1)]; console.log('rested', v); assert.ok(v[0]! > 0 && v[1]! > v[0]!);
  for (const [p, e] of was) s.players.get(p)!.energy = e;
});
test('an analyst changes a few settings for one opponent, and a better one sees more', () => {
  const them = { overall: 90, last: { form: '4-4-2', press: 2, line: 2, win: 'counter' } } as never, by = (q: number) => avg(ids.map((id) => { const a = against(s, id, sheets.get(id)!, them, false, q, `${id}`), x = sheets.get(id)!; assert.deepEqual(sheetProblems(s, id, { ...x, plan: { ...x.plan, ...a.plan } }), []); assert.ok(a.changes.length <= 2 && (a.changes.length > 0) === (Object.keys(a.plan).length > 0)); return a.changes.length; })); const v = [by(0), by(1)]; console.log('seen', v); assert.ok(v[1]! > v[0]!);
});
test('takers and shapes: always legal, a good coach finds the best man, and a team is not turned round for nothing', () => {
  let moved = 0; for (const id of ids) {
    const squad = s.clubs.get(id)!.squad, x = { ...sheets.get(id)!, penalties: 1, corners: 1 }, t = takers(s, id, x, 1, 'k'), man = (i: number) => squad.find((p) => p.id === t.sheet.xi[i])!, best = Math.max(...t.sheet.xi.slice(1).map((p) => squad.find((q) => q.id === p)!.attributes.crossing)); assert.deepEqual(sheetProblems(s, id, t.sheet), []); assert.ok(man(t.sheet.corners).attributes.crossing >= best - 0.6);
    const o = otherShape(s, id, sheets.get(id)!, 1, `${id}`); if (o) { moved++; assert.deepEqual(sheetProblems(s, id, o.sheet), []); assert.ok(o.says.length > 3); }
  } console.log('other shape', moved, 'of', ids.length); assert.ok(moved < ids.length / 2);
  // men in a shape and style that somebody else wanted
  const forced = ids.map((id) => { const b = s.bosses.get(id)!, was = { ...b }; b.system = { preset: b.system.preset === 'possession' ? 'low block' : 'possession', form: '3-4-3' as never }; b.tenure = 0; delete b.tenureIn; const x = assistantSheet(s, id), o = otherShape(s, id, x, 1, `f${id}`); Object.assign(b, was); return o ? 1 : 0; }); console.log('forced', avg(forced)); assert.ok(avg(forced) > 0.2);
});
