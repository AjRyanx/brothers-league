import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantSheet, choiceOf, createMatch, HARROW_BAY, makeWorld, openRound, startSeason, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';

// What makes a match look like football. `npm run flow` measures more of it, over many more matches.
const s = startSeason(makeWorld(createRng('football'), 'football'), 1, [10]), ready = openRound(s, new Map([[10, choiceOf(s, 10, assistantSheet(s, 10))]]));
function look(K: Tunables, matches: number) {
  let pieces = 0, outside = 0, frees = 0, wall = 0, jumps = 0, restarts = 0; const misses: number[] = [];
  for (const r of ready.slice(0, matches)) {
    const m = createMatch({ home: r.sheets[0], away: r.sheets[1], seed: r.seed }, K);
    while (!m.over) {
      const dead = m.stopped(), was = m.P.map((p) => [p.x, p.y] as const);
      m.step(); if (m.brk) { m.second(); continue; }
      if (!dead || m.stopped() || dead.k === 'kick') continue;
      const X = dead.t ? 105 - dead.x : dead.x, keeper = m.P[dead.t ? 0 : 11]!;
      restarts++; if (Math.max(...m.P.map((p, i) => Math.hypot(p.x - was[i]![0], p.y - was[i]![1]))) > 3) jumps++;
      if (dead.k === 'corner' || (dead.k === 'free' && X > 72)) { pieces++; if (Math.abs(keeper.y - 34) > 3.66) outside++; }
      if (dead.k === 'free' && Math.hypot(105 - X, dead.y - 34) < 27) { frees++; wall += m.team((1 - dead.t) as 0 | 1).filter((p) => p.slot && Math.abs(p.x - dead.x) > 1 && Math.abs(Math.hypot(p.x - dead.x, p.y - dead.y) - 9.2) < 1.3).length; }
    }
    for (const e of m.rec) if (e.action === 'shot' && e.outcome === 'wide' && e.factors!.distance! < 11) misses.push(Math.max(0, Math.abs(e.to![1] - 34) - 3.66));
  }
  misses.sort((a, b) => a - b);
  return { pieces, outside, frees, wall: wall / Math.max(1, frees), jumps: jumps / restarts, miss: misses[misses.length >> 1]! };
}
const now = look(TUNED, 10), old = look(HARROW_BAY, 10);
test('the keeper stands between his posts at a corner or a free kick near his goal', () => { assert.ok(now.pieces > 60, `${now.pieces}`); assert.equal(now.outside, 0); });
test('a free kick near goal has a wall in front of it', () => { assert.ok(now.frees > 3, `${now.frees}`); assert.ok(now.wall > 2, `${now.wall}`); });
test('whoever takes a set piece walks to the ball', () => assert.ok(now.jumps < 0.05, `${now.jumps}`));
test('a miss from close goes just past the post', () => assert.ok(now.miss < 1.2, `${now.miss} m`));
test('Harrow Bay settings turn all of it off', () => { assert.ok(old.outside / old.pieces > 0.5, `${old.outside} of ${old.pieces}`); assert.ok(old.jumps > now.jumps * 3, `${old.jumps}`); assert.ok(old.miss > now.miss * 1.5, `${old.miss} m`); });
