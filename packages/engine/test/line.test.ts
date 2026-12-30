/** The back line holds the height the manager chose, comes up again when they play it back, and stays level */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { createMatch, teamShape, TUNED } from '../src/index.ts';
import { heightOf } from '../src/match/defend.ts';
import { realTeam } from '../../tools/src/teams.ts';

test('what the line agrees on: his choice first, then what any back four does', () => {
  const s = { ball: 55, line: 1, back: 0 };
  assert.ok(heightOf(35, { ...s, back: 6 }) > 36, 'up when it goes back'); assert.ok(heightOf(35, { ...s, room: 9 }) < 34, 'down when he can look up'); assert.ok(heightOf(35, { ...s, room: 1 }) > 35, 'up when he is pressed');
  assert.ok(heightOf(35, { ...s, lands: 25 }) <= 25, 'back for a ball over the top'); assert.equal(heightOf(20, { ...s, ball: 22, room: 9 }), 20, 'none of it close to goal');
});
test('a high line stays high, a deep one deep, and the four men stay together', () => {
  const at = (line: 0 | 1 | 2) => {
    let high = 0, plan = 0, apart = 0, back = 0, backs = 0, n = 0;
    for (let i = 0; i < 5; i++) {
      const a = realTeam(createRng(`h/${i}/a`), 74, { form: '4-4-2', line, start: line === 2 ? 'high' : 'mid' }), m = createMatch({ home: a, away: realTeam(createRng(`h/${i}/b`), 74), seed: 70 + i, neutral: true }, TUNED), was: number[] = []; let since = 0;
      while (!m.over) {
        m.step(); if (m.brk) m.second(); if (m.stopped()) { since = 0; was.length = 0; continue; } if (m.ball.own >= 0) since = m.ball.own < 11 ? 0 : since + 1;
        was.push(m.ball.x); if (was.length > 24) was.shift(); if (since < 24 || m.ball.x < 35 || m.ball.x > 65) continue; const x = m.team(0).slice(1, 5).filter((p) => !p.off).map((p) => p.x).sort((q, r) => q - r); if (x.length < 4) continue;
        const h = x.reduce((q, r) => q + r) / 4, w = teamShape(a.tac, m.ball.x, false).slice(1, 5).reduce((q, r) => q + r.x, 0) / 4; high += h; plan += w; apart += x[3]! - x[0]!; n++; if (m.ball.x - was[0]! > 8) { back += h - w; backs++; }
      }
    }
    return { high: high / n, plan: plan / n, apart: apart / n, back: back / backs };
  }, deep = at(0), high = at(2);
  assert.ok(high.high > deep.high + 1.5 * TUNED.lineStep, `${high.high} and ${deep.high}`); /* they step up when somebody runs behind them, so higher is all right, deeper is not */ assert.ok(high.high - high.plan > -2.5 && high.high - high.plan < 3.5, `${high.high}, wanted ${high.plan}`); assert.ok(high.apart < 5, `${high.apart} m apart`);
  // it was 9.5 m too deep after they had pushed it back
  assert.ok(high.back > -5.5, `${high.back} m after a ball back`);
});
