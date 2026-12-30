import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildProblems, createMatch, extraMan, extraMen, extraPair, gather, type Match, type RoleId, startAt, startersOf, finishingOf, type Tactics, tacticsFor, teamShape, towards, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

const base = tacticsFor('balanced', '4-3-3');
/** plays the home side with these tactics and hands over every calm moment it has the ball */
function watch(tac: Partial<Tactics>, n: number, see: (m: Match, ball: number, secs: number) => void, them: Partial<Tactics> = {}) {
  for (let i = 0; i < n; i++) {
    const m = createMatch({ home: realTeam(createRng(`b/${i}/a`), 70, { ...base, ...tac }), away: realTeam(createRng(`b/${i}/b`), 70, { ...base, ...them }), seed: 37 * (i + 1), neutral: true }, TUNED); let from = 0;
    while (!m.over) { m.step(); if (m.brk) { m.second(); from = m.t; } if (m.stopped() || m.ball.lt !== 0) from = m.t; else if (m.ball.own >= 0) see(m, m.ball.x, m.t - from); }
  }
}
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
test('the extra man stands in the back row while the team starts, and is up the pitch again later', () => {
  for (const kind of ['mid', 'back'] as const) {
    const who = extraMan({ ...base, extra: kind })!, of = (tac: Partial<Tactics>) => { const low: number[] = [], high: number[] = []; let near = 0; watch(tac, 4, (m, ball, secs) => { const p = m.player(who); if (p.off || m.ball.own === who || secs < 6) return; const row = mean([2, 3].map((i) => m.player(i).x)); if (ball < 38) { low.push(p.x - row); const x = teamShape({ ...base, ...tac }, ball, true)[who]!; if (Math.hypot(p.x - x.x, p.y - x.y) < 9) near++; } else if (ball > 62) high.push(p.x - row); }); return { low: mean(low), high: mean(high), near: near / low.length }; };
    const without = of({}), helps = of({ extra: kind });
    assert.ok(Math.abs(helps.low) < 4 && without.low > helps.low + 3, `${kind}: ${helps.low.toFixed(1)} m from the row, ${without.low.toFixed(1)} without`); assert.ok(helps.near > 0.8, `${kind}: ${(helps.near * 100).toFixed(0)}% where the picture shows him`); /* over 24 matches he is 4 m deeper than without the task, because he has to come back up: that is its price */ assert.ok(helps.high > without.high - 7 && helps.high > 12, `${kind} later: ${helps.high.toFixed(1)}, ${without.high.toFixed(1)}`);
  }
});
test('short from the keeper: the centre-backs split. Long: everybody is up', () => {
  const of = (keeperBall: 'short' | 'mixed' | 'long') => { const apart: number[] = [], up: number[] = []; watch({ keeperBall }, 12, (m, _, secs) => { if (m.ball.own !== 0 || secs < 2.5) return; apart.push(Math.abs(m.player(2).y - m.player(3).y)); up.push(mean([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => m.player(i).x))); }); return { apart: mean(apart), up: mean(up) }; };
  const [short, mixed, long] = [of('short'), of('mixed'), of('long')], said = JSON.stringify({ short, mixed, long }); assert.ok(short.apart > mixed.apart + 6, said); assert.ok(long.up > mixed.up + 3, said);
});
test('the two new roles come inside, and the inverted full-back stands in front of the row', () => {
  const y = (slot: number, role: RoleId) => { const roles: RoleId[] = []; roles[slot] = role; const v: number[] = []; watch({ rolesIn: roles }, 4, (m, ball, secs) => { const p = m.player(slot); if (!p.off && m.ball.own !== slot && ball > 55 && secs > 6) v.push(Math.min(p.y, 68 - p.y)); }); return mean(v); };
  const back = [y(1, 'full-back'), y(1, 'inverted full-back')], wing = [y(8, 'winger'), y(8, 'wide playmaker')]; assert.ok(back[1]! > back[0]! + 12, back.map((v) => v.toFixed(1)).join(' -> ')); assert.ok(wing[1]! > wing[0]! + 6, wing.map((v) => v.toFixed(1)).join(' -> '));
});
test('who helps at the back: the best one, or the man the manager picked while he stands there', () => {
  const x: Tactics = { ...base, extra: 'mid' }, men = extraMen(x, 'mid'); assert.equal(extraMan(x), men[0]); assert.equal(extraMan({ ...x, extraWho: men[1]! }), men[1]); assert.equal(extraMan({ ...x, extraWho: 9 }), men[0]); assert.equal(extraMan(base), undefined);
  const s = startersOf(x, finishingOf(x)); assert.equal(s.row[1], men[0]); const row = s.row.map((i) => startAt(s, i, 20, 1, false, 30, 34)); assert.ok(row[0]![1] < 20 && Math.abs(row[1]![1] - 34) < 0.1 && row[2]![1] > 48); assert.deepEqual(startAt(s, men[0]!, 70, 1, false, 50, 30), [50, 30]);
});
test('both flanks: players spread to both sides and prefer the wings', () => {
  assert.deepEqual(buildProblems({ way: 'flanks' }), []);
  assert.ok(towards('flanks', 6) > 0.8 && towards('flanks', 62) > 0.8 && towards('flanks', 34) < 0);
  assert.ok(gather('flanks', 0.5, 60, 20) < 20 && gather('flanks', 0.5, 60, 48) > 48);
});
test('two players at the back: both join the build-up row while starting an attack', () => {
  const x: Tactics = { ...base, extra: 'two' }, pair = extraPair(x);
  assert.equal(pair.length, 2); assert.notEqual(pair[0], pair[1]);
  assert.deepEqual(buildProblems({ extra: 'two', extraWho: pair[0], extraWho2: pair[1] }), []);
  const s = startersOf(x, finishingOf(x));
  assert.equal(s.row.length, 4);
  for (const p of pair) assert.ok(s.row.includes(p));
});
