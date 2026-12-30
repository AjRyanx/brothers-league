import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Ask, assistantSheet, createMatch, makeWorld, type Match, naturalPairs, choiceOf, PRESETS, sheetProblems, startSeason, swapProblems, type Tactics, tacticsFor, teamShape, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

const base = tacticsFor('balanced', '4-3-3'), LEFT = 8, RIGHT = 9, STRIKER = 10, CM = 6;
/** plays the home side and hands over every quarter of a second it has the ball in the middle or in their half */
function watch(tac: Partial<Tactics>, n: number, see: (m: Match, i: number) => void, told?: [number, Ask]) {
  for (let i = 0; i < n; i++) {
    const home = realTeam(createRng(`f/${i}/a`), 70, { ...base, ...tac }); if (told) home.xi[told[0]]!.ask = [told[1]];
    const m = createMatch({ home, away: realTeam(createRng(`f/${i}/b`), 70, base), seed: 53 * (i + 1), neutral: true }, TUNED);
    while (!m.over) { m.step(); if (m.brk) m.second(); if (!m.stopped() && m.ball.lt === 0) see(m, i); }
  }
}
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
test('men who change places do it several times a match, the hole is soon filled, and each is back in his own place without the ball', () => {
  const secs: number[] = []; let changes = 0, given = 0, seen = 0, last = -1, open: { who: number; of: number; t: number } | undefined;
  watch({ swaps: [[LEFT, STRIKER]] }, 6, (m, i) => {
    if (i !== last) { last = i; seen = 0; open = undefined; }
    for (; seen < m.rec.length; seen++) { const e = m.rec[seen]!; if (e.action === 'spell') { if (open) given++; open = undefined; } if (e.team !== 0 || e.action !== 'change') continue; changes++; open = { of: m.P.findIndex((p) => p.t === 0 && p.num === e.who), who: m.P.findIndex((p) => p.t === 0 && p.num === e.second), t: m.t }; assert.deepEqual([open.of, open.who].sort((a, b) => a - b), [LEFT, STRIKER]); }
    if (!open) return;
    const p = m.P[open.who]!, his = m.P[open.of]!; if (Math.hypot(p.x - (his.hu * 105 * 0.55 + m.ball.x * 0.5 + 7), p.y - (34 + (his.hv - 0.5) * 60)) < 11) { secs.push(m.t - open.t); open = undefined; }
  });
  assert.ok(changes / 6 >= 5, `${changes / 6} a match`); assert.ok(secs.length > changes / 3 && mean(secs) < 6, `filled after ${mean(secs).toFixed(1)} s, ${secs.length} of ${changes}, ${given} given up`);
});
test('nobody changes places unless somebody asked for it', () => { let n = 0; watch({}, 2, (m) => { n += m.rec.at(-1)?.action === 'change' ? 1 : 0; }); assert.equal(n, 0); });
test('run behind, come short and roam free: each is seen on the pitch', () => {
  const of = (slot: number, a: Ask) => { const ahead: number[] = [], xs: number[] = [], ys: number[] = []; let runs = 0, on = false; watch({}, 5, (m) => { const p = m.P[slot]!; if (p.off || m.ball.own < 0 || m.ball.own === slot || m.ball.x < 32 || m.ball.x > 74) return; ahead.push(p.x - m.ball.x); xs.push(p.x - m.ball.x * 0.5); ys.push(p.y); if (p.run > 0 && !on) runs++; on = p.run > 0; }, [slot, a]); const x = mean(xs), y = mean(ys); return { ahead: mean(ahead), runs, out: mean(xs.map((v, i) => Number(Math.hypot(v - x, ys[i]! - y) > 12))) }; };
  const usual = of(RIGHT, 'hard'), behind = of(RIGHT, 'behind'), short = of(RIGHT, 'short'), stays = of(CM, 'hard'), roams = of(CM, 'roam'), said = JSON.stringify({ usual, behind, short, stays, roams });
  assert.ok(behind.runs > usual.runs * 1.5, said); assert.ok(short.ahead < usual.ahead - 4, said); assert.ok(roams.out > stays.out * 1.5, said);
});
test('the pitch on the Team page shows it too', () => {
  const x = (a?: string) => teamShape(base, 50, true, a ? new Map([[RIGHT, [a]]]) : undefined)[RIGHT]!.x; assert.ok(x('behind') > x() + 3); assert.ok(x('short') < x() - 3);
});
test('AI managers use it, a few each, and nothing wrong gets through', () => {
  const s = startSeason(makeWorld(createRng('free'), 'free'), 1, [9]), all = [...s.clubs.keys()].map((id) => { const l = choiceOf(s, id, assistantSheet(s, id, '4-3-3', 'high press')); return { pairs: naturalPairs(l.lineup, PRESETS['high press'].plan, s.clubs.get(id)!.manager), asks: [...l.asks.values()].flat() }; });
  const paired = all.filter((x) => x.pairs.length).length, moved = all.filter((x) => x.asks.some((a) => a === 'behind' || a === 'short' || a === 'roam')).length;
  assert.ok(all.every((x) => x.pairs.length <= 2 && x.asks.length <= 5 && !swapProblems(x.pairs).length)); assert.ok(paired >= all.length * 0.2 && moved >= all.length * 0.2, `${paired} change places, ${moved} move freely, of ${all.length}`);
  const x = assistantSheet(s, 9, '4-3-3', 'balanced'); assert.deepEqual(sheetProblems(s, 9, { ...x, plan: { ...x.plan, swaps: [[8, 10], [9, 10]] }, asks: [[9, ['behind']]] }), []);
  for (const swaps of [[[0, 9]], [[9, 9]], [[8, 9], [9, 8]], [[8, 11]], 'x', [[8]]]) assert.equal(sheetProblems(s, 9, { ...x, plan: { ...x.plan, swaps: swaps as [number, number][] } }).length, 1, JSON.stringify(swaps));
});
