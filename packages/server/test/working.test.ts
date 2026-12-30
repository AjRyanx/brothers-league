/** "Is it working?" is for the manager himself: nothing of it reaches the other side or the stands */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, type Sheet, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch } from '../src/live.ts';
import { chancesOf } from '../src/moves.ts';

const world = startSeason(makeWorld(createRng('working'), 'working'), 1, [10]), first = assistantSheet(world, 10), sheet: Sheet = { ...first, plan: { ...first.plan, takeOn: 2, longShots: 2, lose: 'press', line: 2 } }, ready = (openRound(world, new Map([[10, choiceOf(world, 10, sheet)]])) as Ready[]).find((r) => r.home === 10 || r.away === 10)!, side = ready.home === 10 ? 0 : 1, other = side ? 0 : 1;
test('marks and rows go to the manager alone, and never run ahead of the picture', () => {
  let marks = 0;
  for (let i = 0; i < 4; i++) {
    const g = new LiveMatch({ ...ready, seed: ready.seed + i }, side, sheet), at: number[] = [];
    while (g.phase !== 'half-time' && !g.over) { g.advance(5); if (at.length < 40) { const w = g.working(side, []), n = g.now(0, side), goals = n.score[side]; for (const r of w.rows) assert.ok(r.goals <= goals, 'a goal nobody has seen yet'); at.push(w.done.tries); } if (g.phase === 'play' && g.replay) g.resume(); }
    assert.ok(at.every((v, k) => k === 0 || v >= at[k - 1]! - 1)); g.finish();
    const mine = g.now(0, side).events, theirs = g.now(0, other).events, stands = g.now(0, null).events; marks += mine.filter((e) => e.mine).length;
    for (const list of [theirs, stands]) { assert.equal(list.some((e) => 'mine' in e), false); assert.equal(/Your idea|You lost it|your high line|your offside/.test(JSON.stringify(list)), false); assert.deepEqual(list, mine.map(({ mine: _, ...e }) => e)); }
    // the report says the same as the match did
    assert.deepEqual(chancesOf(g.m, g.told(side)).map((c) => c.mine), mine.filter((e) => e.move).map((e) => e.mine)); assert.equal(JSON.stringify(chancesOf(g.m)).includes('mine'), false);
    const w = g.working(side, []); assert.ok(w.rows.length && w.done.came <= w.done.tries); assert.ok(w.rows.every((r) => r.verdict === 'Too early to say'), 'never from one match');
  }
  assert.ok(marks > 2, `${marks} marks`);
});
