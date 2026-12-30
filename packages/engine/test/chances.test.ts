import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castIdeas, chances, KINDS, playMatch } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

test('what is said about a chance is in the record, and the arrows lead from man to man to the shot', () => {
  const kinds = new Set<string>(); let shots = 0, withBall = 0;
  for (let i = 0; i < 40; i++) {
    // the home side has ideas, so their runs must be told rightly too
    const home = realTeam(createRng(`w/${i}/a`), 70); home.tac.ideas = castIdeas({ ...home.tac, ideas: [{ id: 'overlap', often: true }, { id: 'late runners', often: true }] }, home.xi);
    const m = playMatch({ home, away: realTeam(createRng(`w/${i}/b`), 70), seed: 11 * (i + 1) }), list = chances(m.rec, (t, n) => `#${t}-${n}#`), fired = m.rec.filter((e) => e.action === 'shot');
    assert.equal(list.length, fired.length, 'every shot has its story');
    list.forEach((c, k) => {
      const s = fired[k]!, own = m.rec.filter((e) => e.team === s.team && e.seq < s.seq && e.half === s.half && s.s - e.s < 60), near = own.filter((e) => s.s - e.s < 14), told = `${i}/${s.seq}: ${c.how}`, X = (x: number) => (s.team ? 105 - x : x); shots++; kinds.add(c.kind);
      assert.deepEqual([c.team, c.who, c.result], [s.team, s.who, s.outcome]);
      // every man named did something in this attack, for this team
      for (const [, t, n] of c.how.matchAll(/#(\d)-(\d+)#/g)) { assert.equal(Number(t), s.team, told); assert.ok(own.some((e) => e.who === Number(n)), `${told}: he is not in the record`); }
      const says = (what: string) => c.how.toLowerCase().includes(what), did = (f: (e: (typeof own)[number]) => boolean) => near.some(f);
      if (says('cross')) assert.ok(did((e) => e.action === 'cross'), told);
      if (says('low cross')) assert.ok(did((e) => e.action === 'cross' && !!e.factors?.low), told);
      if (says('past his man')) assert.ok(did((e) => e.action === 'dribble' && e.outcome === 'past'), told);
      if (says('ball in behind')) assert.ok(did((e) => !!e.factors?.through), told);
      if (says('rebound')) assert.ok(did((e) => e.action === 'shot'), told);
      if (says('corner')) assert.ok(own.some((e) => e.action === 'restart' && e.outcome === 'corner'), told);
      if (says('throw-in')) assert.ok(own.some((e) => e.action === 'restart' && e.outcome === 'throw'), told);
      if (says('overlap') || says('underlap')) assert.ok(did((e) => e.action === 'idea' && (e.outcome === 'overlap' || e.outcome === 'underlap')), told);
      if (says('arriving late')) assert.ok(did((e) => e.action === 'idea' && e.outcome === 'late runners' && e.who === s.who), told);
      if (says('header')) assert.equal(s.factors!.kind, 1, told);
      if (says('won high up')) assert.ok(did((e) => e.action === 'spell' && X(e.from![0]) > 65 && s.s - e.s < 10), told);
      if (says('quick break')) assert.ok(did((e) => e.action === 'spell' && X(e.from![0]) < 48), told);
      for (const [, side] of c.how.matchAll(/from the (left|right)/g)) assert.ok(own.some((e) => e.from && (side === 'left') === (s.team ? 68 - e.from[1] : e.from[1]) < 34), told);
      assert.equal(c.path.at(-1)!.what, 'shot'); assert.deepEqual(c.path.at(-1)!.from, s.from);
      c.path.forEach((p, j) => {
        const next = c.path[j + 1]; if (p.what === 'pass' || p.what === 'cross') withBall++;
        for (const [x, y] of [p.from, p.to]) assert.ok(x >= -1.5 && x <= 106.5 && y >= -1.5 && y <= 69.5, `${told}: ${x}, ${y}`);
        if (next) { assert.ok(Math.hypot(p.to[0] - next.from[0], p.to[1] - next.from[1]) <= 3.01, `${told}: step ${j} does not lead on`); assert.ok(p.s <= next.s, `${told}: step ${j} is later than the next`); }
      });
    });
  }
  assert.ok(shots > 500 && withBall > shots, `${shots} shots, ${withBall} balls`); for (const k of [...KINDS, 'corner', 'free kick', 'throw-in', 'penalty']) assert.ok(kinds.has(k), `no ${k}`);
});
