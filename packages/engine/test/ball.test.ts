/** The ball goes where the match says: out for a corner over the line, never through the goal without a goal, and off the right foot. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, choiceOf, createMatch, makeWorld, openRound, startSeason, TUNED } from '../src/index.ts';

const world = startSeason(makeWorld(createRng('ball'), 'ball'), 1, [10]), ready = openRound(world, new Map([[10, choiceOf(world, 10, assistantSheet(world, 10))]]));
test('corners cross the line, only goals go between the posts, feet and fouls are as they should be', () => {
  let corners = 0, across = 0, through = 0, matches = 0, good = 0, weak = 0, fouls = 0, back = 0;
  for (const g of ready) for (const n of [0, 1]) {
    const m = createMatch({ home: g.sheets[0], away: g.sheets[1], seed: g.seed + n * 7 }, TUNED); let rec = 0, goals = 0, last: unknown, was = { x: 52, y: 34 }; matches++;
    while (!m.over) {
      was = { x: m.ball.x, y: m.ball.y }; const before = m.ball.f; m.step(); if (m.brk) { m.second(); continue; }
      const f = m.ball.f, now = m.score[0] + m.score[1];
      // the way from here to where it is now, or to where its flight ended
      const to = before && !f ? { x: before.x, y: before.y } : m.ball, out = to.x < 0 ? 0 : to.x > 105 ? 105 : -1;
      if (out >= 0 && now === goals && before?.k !== 'shot' && was.x > 0 && was.x < 105 && to.x !== was.x) { const y = was.y + ((to.y - was.y) * (out - was.x)) / (to.x - was.x); if (Math.abs(y - 34) < 3.4) through++; }
      goals = now;
      if (f && f !== last && f.k === 'pass' && f.foot) { const foot = m.player(f.by).q.foot; if (foot === 'left' || foot === 'right') { if (f.weak) weak++; else good++; assert.equal(f.weak, f.foot !== (foot === 'left' ? -1 : 1), 'weak means the other foot'); } }
      last = f;
      for (; rec < m.rec.length; rec++) { const e = m.rec[rec]!; if (e.action === 'restart' && e.outcome === 'corner') { corners++; if (Math.min(was.x, 105 - was.x) < 4.5) across++; } if (e.action === 'foul' && e.from) { fouls++; if ((e.team === 0 ? e.from[0] : 105 - e.from[0]) < 35) back++; } }
    }
  }
  assert.ok(through / matches < 0.15, `${through} balls went through a goal in ${matches} matches`);
  assert.ok(across / corners > 0.9, `${across} of ${corners} corners from a ball at the line`);
  assert.ok(weak > 50 && weak < good * 0.5, `weak foot ${weak}, good foot ${good}`);
  assert.ok(back / fouls < 0.4, `${back} of ${fouls} fouls in front of his own goal`);
});
test('a shot the keeper cannot hold is there for everybody, and the text says what became of it', () => {
  let spills = 0, theirs = 0, shots = 0;
  for (const g of ready) for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const m = createMatch({ home: g.sheets[0], away: g.sheets[1], seed: g.seed + n * 7 }, TUNED); let rec = 0, ev = 0; while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; }
      const said = m.ev.slice(ev).find((e) => e.k === 'save')?.x; ev = m.ev.length;
      for (; rec < m.rec.length; rec++) if (m.rec[rec]!.action === 'spill') { spills++; const x = Math.min(m.ball.x, 105 - m.ball.x); assert.ok(m.ball.own < 0 && x > 0.3, `loose ${x.toFixed(2)} m from the line`); }
      if (said && /gathers/.test(said)) assert.equal(m.player(m.ball.own)?.role, 'GK', said);
      if (said && /behind/.test(said)) assert.ok(m.ball.f && (m.ball.f.x < 0 || m.ball.f.x > 105), said);
    }
    for (const [i, e] of m.rec.entries()) if (e.action === 'spill') { const next = m.rec.slice(i + 1).find((q) => ['pass', 'cross', 'clear', 'dribble', 'shot'].includes(q.action)); if (next && next.team !== e.team) { theirs++; if (next.action === 'shot') shots++; } }
  }
  assert.ok(spills > 50 && theirs / spills > 0.18 && theirs / spills < 0.6, `${theirs} of ${spills} loose balls went to the attackers`); assert.ok(shots > 0, 'and one of them shot again');
});
