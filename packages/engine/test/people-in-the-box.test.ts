/** Strikers differ in front of goal, long shots can go in, and a back line plays for offside without being told to. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch, HARROW_BAY, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

/** One side's men are better or worse in front of goal; nothing else about them changes. */
function play(n: number, eye: number, trap: boolean, K: Tunables = TUNED) {
  const s = { near: 0, nearGoals: 0, far: 0, farGoals: 0, off: 0, shots: 0, rounds: 0, alone: 0 };
  for (let i = 0; i < n; i++) {
    const a = realTeam(createRng(`eye/${i}/a`), 70), b = realTeam(createRng(`eye/${i}/b`), 70), t = (i % 2) as 0 | 1;
    for (const p of a.xi) if (p.own && p.pos !== 'GK') for (const k of ['finish', 'shot', 'calm'] as const) p.own[k] = (p.own[k] ?? 0) + eye;
    if (trap) a.tac.trap = b.tac.trap = true;
    const m = createMatch({ home: t ? b : a, away: t ? a : b, seed: 7307 * (i + 1), neutral: true }, K);
    while (!m.over) { m.step(); if (m.brk) m.second(); }
    s.off += m.st[0]!.off + m.st[1]!.off;
    for (const e of m.rec) {
      if (e.action === 'round') s.rounds++;
      if (e.team !== t || e.action !== 'shot' || e.factors?.kind) continue;
      const far = e.factors!.distance! > 17, goal = e.outcome === 'goal' ? 1 : 0;
      if (e.factors!.alone) s.alone++;
      if (far) { s.far++; s.farGoals += goal; } else { s.near++; s.nearGoals += goal; }
    }
  }
  return s;
}
const good = play(120, 22, false), poor = play(120, -22, false);
test('a good finisher scores more of the same chances than a poor one', () => { const g = good.nearGoals / good.near, p = poor.nearGoals / poor.near; assert.ok(g > p + 0.04, `${g} against ${p}`); });
test('who can shoot from distance does it more often, and sometimes scores', () => { assert.ok(good.far > poor.far * 1.3, `${good.far} against ${poor.far}`); assert.ok(good.far / 120 < 8, `${good.far / 120} a match`); assert.ok(good.farGoals > 0 && good.farGoals / good.far < 0.08, `${good.farGoals} of ${good.far}`); });
test('defenders hold their line without the trap, and catch more with it', () => {
  const plain = (good.off + poor.off) / 240, told = play(30, 0, true).off / 30, before = play(30, 0, false, { ...TUNED, steady: 0 }).off / 30;
  assert.ok(plain > before * 1.2, `${plain} against ${before}`); assert.ok(plain > 2 && plain < 4.2, `${plain}`); assert.ok(told > plain, `${told} with the trap, ${plain} without`);
});
test('going round the keeper is one way of many', () => assert.ok(good.rounds + poor.rounds < (good.alone + poor.alone) * 0.9, `${good.rounds + poor.rounds} against ${good.alone + poor.alone} finishes`));
test('the original game knows none of it', () => { for (const k of ['steady', 'finishes', 'farShots', 'marksFree', 'noDelay', 'finishSkill'] as const) assert.equal(HARROW_BAY[k], 0); });
