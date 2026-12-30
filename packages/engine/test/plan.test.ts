/** "Is it working?": what is said about a plan is in the record, and credit is given only when the choice really changed */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castIdeas, chances, creditAt, type MatchRecord, planRows, type PlanRow, planTip, playMatch, slotsOf, type Tactics, type Told, TUNED, verdict, whoDoes } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

const play = (i: number, more: Partial<Tactics> = {}, ideas: Tactics['ideas'] = [], K = TUNED) => {
  const home = realTeam(createRng(`p/${i}/a`), 70); home.tac = { ...home.tac, ...more, ideas: undefined }; if (ideas.length) home.tac.ideas = castIdeas({ ...home.tac, ideas }, home.xi);
  const m = playMatch({ home, away: realTeam(createRng(`p/${i}/b`), 70), seed: 31 * (i + 1) }, K), slots = new Map(m.P.filter((p) => p.t === 0).map((p) => [p.num, p.slot])), at = slotsOf(home.tac.form), back = (n: 'LB' | 'RB') => { const s = at.indexOf(n); return s < 0 ? undefined : s; };
  const told: Told = { side: 0, tac: [home.tac], slotOf: (n) => slots.get(n), far: [whoDoes(home.tac).map((j) => j.far)], backs: [[back('LB'), back('RB')]] }; return { m, told };
};
const yours = (rec: readonly MatchRecord[]) => rec.filter((e) => e.factors?.yours);
test('the second look never changes a match, and sees only choices the instructions changed', () => {
  let marked = 0, all = 0;
  for (let i = 0; i < 4; i++) {
    const more = { longShots: 2, crossKind: 'low', takeOn: 2 } as const, on = play(i, more).m, off = play(i, more, [], { ...TUNED, secondLook: 0 }).m, bare = on.rec.map((e) => { const { yours: _, ...factors } = e.factors ?? {}; return { ...e, factors }; });
    assert.deepEqual(bare, off.rec.map((e) => ({ ...e, factors: { ...e.factors } }))); marked += yours(on.rec).length; all += on.rec.filter((e) => e.action === 'pass' || e.action === 'cross').length;
    assert.equal(yours(off.rec).length, 0);
  }
  assert.ok(marked > 20 && marked < all / 2, `${marked} of ${all}`);
  // men nobody has told anything: nothing is anybody's idea
  const home = realTeam(createRng('none'), 70), away = realTeam(createRng('none/b'), 70); for (const t of [home, away]) { t.tac = { form: '4-4-2', ment: 0, pass: 1, press: 1, line: 1 }; for (const p of [...t.xi, ...(t.bench ?? [])]) delete p.ask; }
  assert.equal(yours(playMatch({ home, away, seed: 5 }, TUNED).rec).length, 0);
});
test('an idea counts as tried once somebody plays the ball, and a chance is credited to it only if his run was part of it', () => {
  let tries = 0, credited = 0, shots = 0;
  for (let i = 0; i < 36; i++) {
    const { m, told } = play(i, {}, [{ id: 'overlap', often: true }, { id: 'cut-back', often: true }]), rows = planRows(m.rec, told, 999), set = m.rec.filter((e) => e.action === 'idea' && e.team === 0);
    for (const r of rows) { assert.ok(r.came <= r.tries && r.goals <= r.shots && r.conceded <= r.against); assert.equal(r.list.length, r.tries); if (r.key === 'overlap' || r.key === 'cut-back') { tries += r.tries; assert.ok(r.tries <= set.filter((e) => e.outcome === r.key).length); } }
    // no shot is counted twice within a row
    for (const r of rows) assert.ok(r.shots <= m.st[0].sh && r.goals <= m.score[0]);
    m.rec.forEach((e, k) => { if (e.action !== 'shot') return; const c = creditAt(m.rec, k, told); shots++; if (!c.yours) return; credited++; assert.equal(e.team, 0); assert.ok(set.some((q) => q.outcome === c.yours && e.s - q.s >= 0 && e.s - q.s < 10) || c.yours !== 'overlap'); });
    assert.equal(chances(m.rec, () => 'x').length, m.rec.filter((e) => e.action === 'shot').length);
  }
  assert.ok(tries > 180 && credited > 15 && credited < shots / 2, `${tries} tries, ${credited} of ${shots}`);
});
const row = (tries: number, made: number, sq: number, cost = 0): PlanRow => ({ key: 'overlap', tries, came: tries, shots: 0, goals: 0, against: 0, conceded: 0, made, cost, sq, list: [] });
test('a verdict needs twenty tries and more than luck', () => {
  assert.equal(verdict([row(10, 5, 1), row(9, 5, 1)]), 'Too early to say'); assert.equal(verdict([row(20, 3, 0.8), row(20, 3, 0.8)]), 'Working'); assert.equal(verdict([row(20, 0, 0.4, 2), row(20, 0, 0.4, 2)]), 'Costing you'); assert.equal(verdict([row(20, 0.2, 0.3), row(20, 0.3, 0.3)]), 'Mixed');
});
test('one suggestion at most, and only from three chances or more', () => {
  const back = slotsOf('4-4-2').indexOf('LB'), far = Array.from({ length: 11 }, (_, i) => (i === back ? 2 : 0)), told: Told = { side: 0, tac: [{ form: '4-4-2', ment: 0, pass: 1, press: 1, line: 1 }], slotOf: () => undefined, far: [far], backs: [[back, undefined]] };
  // they attack towards x = 0, along the home side's left
  const attack = (n: number, y: number): MatchRecord[] => { const e = { half: 1 as const, spell: n, team: 1 as const, tac: 0 }; return [{ ...e, seq: n * 3, s: n * 100, action: 'restart', outcome: 'goalk' }, { ...e, seq: n * 3 + 1, s: n * 100 + 20, action: 'cross', outcome: 'complete', who: 7, second: 9, from: [12, y], to: [8, 34] }, { ...e, seq: n * 3 + 2, s: n * 100 + 21, action: 'shot', outcome: 'save', who: 9, second: 7, from: [8, 34], to: [0, 34], q: 0.2, factors: { distance: 8 } }]; };
  assert.equal(planTip([1, 2].flatMap((n) => attack(n, 6)), told), undefined);
  assert.deepEqual(planTip([1, 2, 3, 4].flatMap((n) => attack(n, n === 4 ? 62 : 6)), told), { what: 'full-back', side: 'left', n: 3, of: 4, who: back });
  assert.equal(planTip([1, 2, 3, 4].flatMap((n) => attack(n, 62)), told), undefined, 'nobody goes forward there');
});
