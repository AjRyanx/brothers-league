/** Every Position, step 2: the full-back and his winger, four ways to play one role, and somebody in the hole behind him. `npm run people` measures it over many matches. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng, type Playstyle } from '@bl/shared';
import { coverWorth, createMatch, forMatch, habitsOf, HARROW_BAY, makePlayer, momentToGo, pickLineup, slotsOf, tackleGrade, teamSheet, TUNED, type Tunables, wayPast } from '../src/index.ts';

test('about half of all full-backs have a playstyle, all four exist, and none of them has a striker’s', () => {
  const rng = createRng('backs'), seen = new Map<string, number>(), four = ['runner', 'crosser', 'creator', 'stopper']; for (let i = 0; i < 600; i++) { const p = makePlayer(rng, i, (['RB', 'LB', 'RWB', 'LWB'] as const)[i % 4]!, 50 + (i % 30), 2026), k = p.style ?? 'none'; assert.ok(k === 'none' || four.includes(k), k); seen.set(k, (seen.get(k) ?? 0) + 1); }
  for (const s of four) assert.ok(seen.get(s)! > 40, `${s}: ${seen.get(s)}`); assert.ok(seen.get('none')! > 180 && seen.get('none')! < 360, `${seen.get('none')}`); for (let i = 0; i < 60; i++) assert.ok(!['runner', 'crosser', 'creator'].includes(makePlayer(rng, 9000 + i, 'CB', 70, 2026).style ?? ''));
});
test('the winger decides which way he goes', () => {
  const usual = habitsOf('full-back'); assert.equal(wayPast(65, usual), 'inside'); assert.equal(wayPast(3, usual), 'inside'); assert.equal(wayPast(50, usual), 'round'); assert.equal(wayPast(50, habitsOf('inverted full-back')), 'inside');
});
test('a Runner waits until the winger has drawn a man, another one just goes', () => {
  const runner = habitsOf('full-back', [], 'runner'), usual = habitsOf('full-back'), alone = { on: 9, held: 1, reads: 0.6 }, drawn = { ...alone, on: 3 };
  assert.ok(momentToGo(runner, drawn) > 10 * momentToGo(runner, alone)); assert.ok(momentToGo(usual, drawn) < 2 * momentToGo(usual, alone));
});
test('an anchor fills the hole before a man who goes forward, and nobody runs across the pitch for it', () => { assert.ok(coverWorth(20, { anchor: true, goesFar: 0 }) > coverWorth(12, { anchor: false, goesFar: 2 })); assert.ok(coverWorth(36, { anchor: true, goesFar: 0 }) < 0); });
test('the grade of a tackle names what happened', () => { assert.equal(tackleGrade(true, true), 'clean'); assert.equal(tackleGrade(true, false), 'ordinary'); assert.equal(tackleGrade(false, false), 'poor'); });

/** the same right-back in every match: only what his manager asks of him and his playstyle are different */
function watch(style: Playstyle | undefined, duty: number, K: Tunables = TUNED, n = 5) {
  const o = { seen: 0, past: 0, went: 0, tackles: 0, crosses: 0, two: 0, covered: 0, both: 0 };
  for (let i = 0; i < n; i++) {
    const pos = slotsOf('4-3-3'), slot = pos.indexOf('RB'), team = (k: string) => { const rng = createRng(`${k}/${i}`), squad = pos.map((p, j) => ({ ...makePlayer(rng, j + 1, p, 70, 2026), number: j + 1 })), s = teamSheet(k, pickLineup(squad, '4-3-3')!); return { ...s, xi: squad.map((q) => ({ ...forMatch(q), traits: [], style: undefined as Playstyle | undefined })), bench: [] }; }, home = team('a');
    home.xi[slot]!.style = style; home.tac = { ...home.tac, roles: pos.map((_, k) => (k === slot ? 'full-back' : home.tac.roles?.[k])) as typeof home.tac.roles & object, duty: pos.map((_, k) => (k === slot ? duty : 0)) as typeof home.tac.duty & object };
    const m = createMatch({ home: home as never, away: team('b') as never, seed: 53 * (i + 1), neutral: true }, K), me = m.P[slot]!, wing = m.P.find((p) => p.t === 0 && p.role === 'WG' && Math.abs(p.hv - me.hv) < 0.4)!; let c: unknown;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; } if (!m.stopped() && m.ball.own >= 0 && m.ball.own < 11 && m.ball.x > 60) { o.seen++; if (me.x > wing.x + 1) o.past++; }
      const j = m.joins[0], v = m.covers[0]; if (j) { assert.notEqual(j.by, j.with); if (v) assert.ok(v.by !== j.with && v.by !== j.by && m.P[v.by]!.role === 'CM'); } if (v && v !== c) o.covered++; c = v;
    }
    const mine = m.rec.filter((e) => e.team === 0 && e.who === me.num); o.went += mine.filter((e) => e.action === 'run').length; o.tackles += mine.filter((e) => e.action === 'tackle').length; o.crosses += mine.filter((e) => e.action === 'cross').length;
  }
  return { ...o, share: o.past / o.seen };
}
test('a Runner who joins in is past his winger a tenth of the time, one who supports never', () => { const r = watch('runner', 1, TUNED, 8), s = watch('runner', 0); assert.ok(r.share > 0.09, `${r.share}`); assert.ok(s.share < 0.01 && s.went === 0, `${s.share} ${s.went}`); assert.ok(r.covered > r.went * 0.4, `${r.covered} of ${r.went}`); });
test('one role, four full-backs', () => {
  const runner = watch('runner', 1, TUNED, 28), crosser = watch('crosser', 1, TUNED, 28), stopper = watch('stopper', 1, TUNED, 28);
  assert.ok(runner.went > 2 * crosser.went, `${runner.went} ${crosser.went}`); assert.ok(crosser.crosses > 1.4 * runner.crosses, `${crosser.crosses} ${runner.crosses}`); assert.ok(stopper.tackles > 1.3 * runner.tackles, `${stopper.tackles} ${runner.tackles}`);
});
test('none of it happens with Harrow Bay settings', () => { const o = watch('runner', 1, HARROW_BAY, 1); assert.deepEqual([o.went, o.covered], [0, 0]); });
