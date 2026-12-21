import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, choiceOf, createMatch, makeWorld, openRound, settingsOf, shapeFacts, startSeason, teamShape, TUNED } from '../src/index.ts';

test('the tactics board shows where the engine really puts players', () => {
  let off = 0, n = 0; const board: number[] = [], real: number[] = [];
  for (const [form, style] of [['4-3-3', 'high press'], ['5-3-2', 'low block'], ['4-4-2', 'balanced']] as const) {
    const s = startSeason(makeWorld(createRng('shape'), 'shape'), 1, [10]), x = assistantSheet(s, 10, form, style), r = openRound(s, new Map([[10, choiceOf(s, 10, x)]])).find((g) => g.home === 10 || g.away === 10)!, t = r.home === 10 ? 0 : 1, m = createMatch({ home: r.sheets[0], away: r.sheets[1], seed: r.seed }, TUNED);
    const sum = Array.from({ length: 11 }, () => ({ x: 0, shown: 0, n: 0 }));
    for (let i = 0; i < 9000 && !m.brk; i++) {
      m.step();
      const own = m.ball.own, bx = t ? 105 - m.ball.x : m.ball.x;
      if (i % 4 || m.stopped() || own < 0 || bx < 20 || bx > 85) continue;
      const mine = Math.floor(own / 11) === t, spots = teamShape(settingsOf(x), bx, mine);
      m.team(t).forEach((p, k) => { if (k && p.i !== own) { const q = sum[k]!; q.x += t ? 105 - p.x : p.x; q.shown += spots[k]!.x; q.n++; } });
    }
    for (const q of sum.slice(1)) { board.push(q.shown / q.n); real.push(q.x / q.n); off += Math.abs(q.shown - q.x) / q.n; n++; }
  }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length, [a, b] = [mean(board), mean(real)], r = board.reduce((q, v, i) => q + (v - a) * (real[i]! - b), 0) / Math.sqrt(board.reduce((q, v) => q + (v - a) ** 2, 0) * real.reduce((q, v) => q + (v - b) ** 2, 0));
  assert.ok(off / n < 5, `the average player stands ${(off / n).toFixed(1)} metres from where the board shows him`);
  assert.ok(r > 0.9, `correlation ${r.toFixed(2)}`);
});
test('the board warns about real gaps', () => {
  const warn = (withBall: boolean, form = '4-4-2') => shapeFacts({ form, ment: 0, pass: 1, press: 1, line: 1, duty: [0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0] }, 50, withBall).warnings.join(' ');
  assert.match(warn(true), /full-backs attack/); assert.match(warn(false), /Nobody is told to hold/); assert.doesNotMatch(warn(false), /full-backs attack/);
  assert.match(warn(false, '31 32 33 34 35 42 44 52 53 54'), /No centre-back/);
});
