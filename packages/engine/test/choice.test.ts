import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, choiceOf, closeRound, explain, makeWorld, openRound, pairUp, playReady, repair, type Season, SHAPES, type Sheet, sheetProblems, startSeason, settingsOf, tableOf, teamTonight, whoDoes, wholeSheet } from '../src/index.ts';

const world = () => makeWorld(createRng('choice'), 'choice');
const round = (s: Season, id: number, x: Sheet) => closeRound(s, openRound(s, new Map([[id, choiceOf(s, id, x)]])).map((ready) => ({ ready, match: playReady(ready) })));
test('a person plays a club: his eleven, his tactics, and a repeatable result', () => {
  const run = () => { const s = startSeason(world(), 1, [10]); for (let r = 0; r < 4; r++) round(s, 10, repair(s, 10, assistantSheet(s, 10, '4-3-3', 'possession')).sheet); return s; };
  const a = run(), b = run();
  assert.deepEqual(a.results, b.results);
  assert.equal(tableOf(a).find((r) => r.club === 10)!.played, 4);
  assert.equal(a.bosses.get(10)!.system.preset, 'possession');
  const s = startSeason(world(), 1, [10]), x = assistantSheet(s, 10, '3-5-2'), g = round(s, 10, x).find((q) => q.home === 10 || q.away === 10)!, t = g.home === 10 ? 0 : 1;
  assert.deepEqual(g.lineups[t].xi.map((p) => p.id), x.xi);
  assert.equal(g.tactics[t].form, '3-5-2');
});
test('the assistant always picks a legal team, in every pair of shapes', () => {
  const s = startSeason(world(), 1, [9]);
  for (const f of SHAPES) { const x = assistantSheet(s, 9, f); assert.deepEqual(sheetProblems(s, 9, x), []); for (const g of SHAPES) assert.deepEqual(sheetProblems(s, 9, assistantSheet(s, 9, { form: f, formIn: pairUp(f, g) })), [], `${f} to ${g}`); }
});
test('broken and hostile team sheets are refused with a reason', () => {
  const s = startSeason(world(), 1, [9]), x = assistantSheet(s, 9), bad = (change: Partial<Sheet>) => assert.ok(sheetProblems(s, 9, { ...x, ...change }).length > 0, JSON.stringify(change).slice(0, 80));
  bad({ xi: x.xi.slice(1) }); bad({ xi: [...x.xi.slice(0, 10), x.xi[0]!] }); bad({ xi: [...x.xi.slice(0, 10), 999999] }); bad({ xi: [...x.xi.slice(0, 10), s.clubs.get(10)!.squad[3]!.id] });
  for (const f of ['9-0-1', '', '11 12', '11 11 12 13 14 15 31 32 33 54', '11 12 14 15 31 32 34 35 52 56', '11 12 14 15 31 32 34 35 52 54 55', 7 as unknown as string, 'constructor']) { bad({ form: f }); bad({ formIn: f }); bad({ base: f }); } bad({ captain: 14 }); bad({ roles: x.roles.map(() => 'poacher' as const) }); bad({ plan: { ...x.plan, tempo: 7 as 0 } }); bad({ plan: { ...x.plan, ment: 5 } }); bad({ asks: [[3, ['hard', 'hard']]] }); bad({ asks: [[3, ['fly' as 'wide']]] });
  assert.ok(sheetProblems(s, 9, null as unknown as Sheet).length);
  s.players.get(x.xi[4]!)!.injured = 2;
  assert.match(sheetProblems(s, 9, x).join(), /injured/);
  const fixed = repair(s, 9, x);
  assert.deepEqual(sheetProblems(s, 9, fixed.sheet), []);
  assert.equal(fixed.changes.length, 1);
  assert.equal(fixed.sheet.xi.filter((p, i) => p !== x.xi[i]).length, 1);
});
test('the lineup screen shows what the match will use, and reacts to a change', () => {
  const s = startSeason(world(), 1, [9]);
  for (let r = 0; r < 6; r++) round(s, 9, repair(s, 9, assistantSheet(s, 9)).sheet);
  const x = repair(s, 9, assistantSheet(s, 9)).sheet, before = teamTonight(s, 9, x);
  assert.equal(before.players.length, 11);
  for (const p of before.players) { assert.ok(p.level > 20 && p.level < 100); assert.equal(p.reasons.length, 5); }
  const swapped = { ...x, xi: x.xi.map((p, i) => (i === 6 ? x.bench.find((b) => s.clubs.get(9)!.squad.find((q) => q.id === b)!.position !== 'GK')! : p)) }, after = teamTonight(s, 9, swapped);
  assert.ok(after.players.some((p, i) => i !== 6 && Math.abs(p.level - before.players[i]!.level) > 0.01), 'a new man changes what his neighbours show');
  const ready = openRound(s, new Map([[9, choiceOf(s, 9, x)]])).find((g) => g.home === 9 || g.away === 9)!, t = ready.home === 9 ? 0 : 1;
  // the match may only differ by how big it is: everything else is the same sum
  ready.conditions[t].forEach((c, i) => { const p = ready.lineups[t].xi[i]!; assert.ok(Math.abs(c.scores.people - 0.5) <= 0.5 && p.id === before.players[i]!.player); });
});

test('reasons never claim something that did not happen', () => {
  const s = startSeason(makeWorld(createRng('true'), 'true'), 1, [10]), c = s.clubs.get(10)!, low = { role: 0, style: 0, coach: 0, people: 0, confidence: 0 }, high = { role: 1, style: 1, coach: 1, people: 1, confidence: 1 };
  for (const p of c.squad) for (const x of [low, high]) for (const r of explain(s, p, x)) assert.doesNotMatch(r.text, /every week|left out|keeps picking|over the season|often|rarely|expected/, 'nobody has played yet');
  const backed = c.squad.find((p) => p.needs.main === 'backing' || p.needs.second === 'backing')!, m = s.players.get(backed.id)!.memory;
  m.seen = 3;
  const coach = () => explain(s, backed, low).find((r) => r.condition === 'coach')!.text;
  assert.match(coach(), /does not feel/);
  m.trust = 0.2;
  assert.match(coach(), /was left out/);
});
test('a save from before Who does what: Get forward and Hold back become places in it', () => {
  const s = startSeason(world(), 1, [9]), x = assistantSheet(s, 9, '4-4-2', 'balanced'), old = structuredClone(x) as Sheet; delete old.far; delete old.near; for (const k of ['ideas', 'patience', 'longShots', 'crossFrom', 'crossKind', 'crossAim'] as const) delete old.plan[k];
  old.asks = [[6, ['hold', 'risk']], [1, ['forward']]];
  const now = wholeSheet(old); assert.deepEqual(now.asks, [[6, ['risk']]]); assert.deepEqual(sheetProblems(s, 9, now), []);
  const was = whoDoes(settingsOf(old)), is = whoDoes(settingsOf(now)); assert.equal(is[6]!.far, Math.max(0, was[6]!.far - 1)); assert.equal(is[1]!.far, Math.min(3, was[1]!.far + 1));
});
