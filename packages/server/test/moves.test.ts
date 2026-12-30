import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch } from '../src/live.ts';
import { chancesOf } from '../src/moves.ts';

const world = startSeason(makeWorld(createRng('moves'), 'moves'), 1, [10]), sheet = assistantSheet(world, 10), readies = openRound(world, new Map([[10, choiceOf(world, 10, sheet)]])) as Ready[];
test('every shot is told with the move behind it, once, and the same to both managers and to whoever watches', () => {
  for (const ready of readies.slice(0, 5)) {
    const g = new LiveMatch(ready, 0); g.finish();
    const [a, b, c] = ([0, 1, null] as const).map((side) => g.now(0, side).events), told = a!.filter((e) => e.move), all = chancesOf(g.m);
    assert.equal(told.length, all.length); assert.ok(all.length > 8);
    told.forEach((e, i) => { const x = all[i]!; assert.deepEqual([e.side, e.kind, e.move], [x.side, x.result, x.move]); });
    assert.deepEqual(b, a); assert.deepEqual(c, a);
    for (const e of a!) if (e.kind === 'goal' || e.kind === 'wide' || e.kind === 'block' || e.kind === 'post') assert.ok(e.move, e.text); else if (e.kind !== 'save') assert.equal(e.move, undefined);
    // it says what happened, and nothing about anybody's instructions
    for (const x of all) assert.deepEqual(Object.keys(x.move).toSorted(), ['from', 'how', 'kind', 'path', 'q']);
  }
});
