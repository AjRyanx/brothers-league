import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch, HARROW_BAY, type Own, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

/** plays matches in which only the four at the back of one side are different, and counts what that side does without the ball */
function play(n: number, change: Partial<Own>, K = TUNED) {
  const s = { tackles: 0, won: 0, fouls: 0, slides: 0, xg: 0, wide: 0, cover: 0, past: 0, stopped: 0 };
  for (let i = 0; i < n; i++) {
    const a = realTeam(createRng(`defend/${i}/a`), 70), b = realTeam(createRng(`defend/${i}/b`), 70);
    for (const p of a.xi) if (p.own && (p.pos === 'DC' || p.pos === 'FB')) for (const [k, v] of Object.entries(change)) p.own[k as keyof Own] += v;
    const t = (i % 2) as 0 | 1, m = createMatch({ home: t ? b : a, away: t ? a : b, seed: 911 * (i + 1), neutral: true }, K), back = new Set(a.xi.filter((p) => p.pos === 'DC' || p.pos === 'FB').map((p) => p.num));
    while (!m.over) {
      m.step(); if (m.brk) m.second();
      const c = m.ball.own >= 0 ? m.P[m.ball.own]! : undefined; if (!c || m.stopped()) continue;
      const X = (x: number) => (c.t ? 105 - x : x); if (X(c.x) < 70 || Math.abs(c.y - 34) < 18) continue;
      const foes = m.team((1 - c.t) as 0 | 1).filter((z) => !z.off && z.role !== 'GK').map((z) => ({ X: X(z.x), d: Math.hypot(z.x - c.x, z.y - c.y) })).sort((p, q) => p.d - q.d);
      if (foes[0]!.d < 3) { s.wide++; if (foes.slice(1).some((z) => z.d < 10 && z.X > X(c.x) - 1)) s.cover++; }
    }
    s.xg += m.st[1 - t]!.xg / n;
    for (const e of m.rec) if (e.team !== t && e.action === 'dribble' && back.has(e.second!)) { if (e.outcome === 'past') s.past++; else if (e.outcome === 'lost') s.stopped++; }
    for (const e of m.rec) if (e.team === t && back.has(e.who!)) { if (e.action === 'tackle') { s.tackles++; if (e.outcome === 'won') s.won++; if (e.factors?.slide) s.slides++; } if (e.action === 'foul') s.fouls++; }
  }
  return s;
}
test('somebody covers behind the man who goes to the ball, and men go to ground now and then', () => {
  const now = play(12, {}), old = play(12, {}, HARROW_BAY);
  assert.ok(now.cover / now.wide > 0.28, `${((100 * now.cover) / now.wide).toFixed(0)}% are covered`); assert.ok(now.slides > 0 && now.slides < now.tackles * 0.2, `${now.slides} slides in ${now.tackles} tackles`);
  assert.equal(old.slides, 0, 'the original game knows no slides');
});
test('a good tackler wins more of them', () => { const /* about six dribblers a match: sixteen matches are too few to tell */ bad = play(48, { tackle: -25 }), good = play(48, { tackle: 25 }); assert.ok(good.won / good.tackles > bad.won / bad.tackles + 0.04, `${good.won / good.tackles} against ${bad.won / bad.tackles}`);
  const holds = (s: typeof good) => s.stopped / (s.stopped + s.past); assert.ok(holds(good) > holds(bad) + 0.08, `${holds(good)} of the dribblers stopped against ${holds(bad)}`); });
test('an aggressive man goes in more often, and fouls more', () => { const calm = play(16, { bite: -35 }), wild = play(16, { bite: 35 }); assert.ok(wild.tackles > calm.tackles * 1.1, `${wild.tackles} against ${calm.tackles}`); assert.ok(wild.fouls > calm.fouls, `${wild.fouls} against ${calm.fouls}`); });
test('men who read the game keep chances away', () => { const bad = play(60, { read: -30 }), good = play(60, { read: 25 }); assert.ok(good.xg < bad.xg - 0.15, `${good.xg.toFixed(2)} against ${bad.xg.toFixed(2)}`); });
test('better players do not foul more, and a high press costs some fouls but not twice as many', () => {
  const fouls = (level: number, press: 1 | 2) => {
    let n = 0; for (let i = 0; i < 24; i++) {
      const m = createMatch({ home: realTeam(createRng(`temper/${i}/a`), level, { press }), away: realTeam(createRng(`temper/${i}/b`), level, { press }), seed: 41 * (i + 1), neutral: true }, TUNED);
      while (!m.over) { m.step(); if (m.brk) m.second(); } n += m.st[0].foul + m.st[1].foul;
    }
    return n / 24;
  };
  const low = fouls(55, 1), high = fouls(82, 1), pressing = fouls(70, 2);
  assert.ok(high / low < 1.3, `${low.toFixed(1)} at 55, ${high.toFixed(1)} at 82`); assert.ok(pressing < 36, `${pressing.toFixed(1)} with two pressing sides`);
});
