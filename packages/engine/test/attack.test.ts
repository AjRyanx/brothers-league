import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attackProblems, castIdeas, createMatch, finishingOf, IN_FRONT, lastRow, type Match, nearSpot, PATTERNS, PRESETS, slotsOf, type Tactics, tacticsFor, TUNED, whoDoes } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

const base = tacticsFor('balanced', '4-4-2'), told = (slot: number, far: 0 | 1 | 2 | 3) => { const v: (0 | 1 | 2 | 3 | null)[] = Array(11).fill(null); v[slot] = far; return v; };
/** plays one side with these tactics and hands over every moment with the ball near their goal */
function watch(tac: Partial<Tactics>, n: number, see: (m: Match, ball: number) => void) {
  for (let i = 0; i < n; i++) {
    const a = realTeam(createRng(`f/${i}/a`), 70, { ...base, ...tac }), b = realTeam(createRng(`f/${i}/b`), 70, { ...base }), m = createMatch({ home: a, away: b, seed: 31 * (i + 1), neutral: true }, TUNED);
    let held = 0;
    for (let k = 0; !m.over; k++) { m.step(); if (m.brk) { m.second(); held = 0; } const own = m.ball.own; if (m.stopped()) held = 0; else if (own >= 0) held = own < 11 ? held + 1 : 0; if (held > 24 && own >= 0 && k % 4 === 0 && m.ball.x > 74) see(m, m.ball.x); }
  }
}
test('who stays back stands on the line, where the picture shows him', () => {
  const back = (line: 0 | 1 | 2) => { let near = 0, n = 0, sum = 0; watch({ line, far: told(6, 0) }, 6, (m, ball) => { for (const s of [2, 3, 6]) { const p = m.player(s); if (p.off || m.ball.own === s) continue; const want = lastRow(line, ball) + (s === 6 ? IN_FRONT : 0); n++; if (Math.abs(p.x - want) < 8) near++; if (s < 4) sum += p.x; } }); return { share: near / n, height: sum / ((n * 2) / 3) }; };
  const [deep, normal, high] = [back(0), back(1), back(2)];
  for (const x of [deep, normal, high]) assert.ok(x.share > 0.9, `${(x.share * 100).toFixed(0)}% of the time`);
  assert.ok(high.height - deep.height > 6, `high ${high.height.toFixed(1)}, deep ${deep.height.toFixed(1)}`);
});
test('any man goes as far as he is told, also a centre-back, and to a spot of his own', () => {
  const at = (tac: Partial<Tactics>, slot: number) => { let x = 0, n = 0, near = 0; const spot = tac.near?.[slot]; watch(tac, tac.near ? 14 : 5, (m, ball) => { const p = m.player(slot); if (p.off || m.ball.own === slot || ball < 80) return; x += p.x; n++; if (spot && Math.hypot(p.x - nearSpot(spot)[0], p.y - nearSpot(spot)[1]) < 8) near++; }); return { x: x / n, near: near / n }; };
  const [stays, supports, joins, box] = ([0, 1, 2, 3] as const).map((f) => at({ far: told(3, f) }, 3).x) as [number, number, number, number];
  assert.ok(stays + 10 < supports && supports + 3 < joins && joins + 2 < box, [stays, supports, joins, box].map((v) => v.toFixed(0)).join(', '));
  const near = Array(11).fill(0) as number[]; near[6] = 42; const spot = at({ near }, 6); assert.ok(spot.near > 0.8, `${(spot.near * 100).toFixed(0)}% near his spot`);
});
test('the table: his role decides, then an idea, then the manager, and two always stay', () => {
  const x: Tactics = { ...base, formIn: '4-4-2' }, far = (t: Tactics) => whoDoes(t).map((j) => j.far);
  assert.deepEqual(far(x), [0, 1, 0, 0, 1, 2, 2, 2, 2, 3, 3]);
  const lap: Tactics = { ...x, ideas: [{ id: 'overlap', often: true, who: 1 }] }; assert.deepEqual([whoDoes(lap)[1]!.far, whoDoes(lap)[1]!.why], [2, 'overlap']);
  assert.deepEqual([whoDoes({ ...lap, far: told(1, 0) })[1]!.far, whoDoes({ ...lap, far: told(1, 0) })[1]!.why], [0, 'you']);
  const all = whoDoes({ ...x, far: Array(11).fill(3) }); assert.equal(all.slice(1).filter((j) => j.far === 0).length, 2); assert.equal(all.filter((j) => j.why === 'rule').length, 2);
  // a spot says how far he goes
  assert.equal(whoDoes({ ...x, near: [0, 0, 0, 0, 0, 0, 53] })[6]!.far, 3);
});
test('ideas find the man they suit, keep the one the manager chose, and hold their settings', () => {
  const team = realTeam(createRng('cast'), 70, { ...base }), slots = slotsOf('4-4-2'), out = castIdeas({ ...base, ideas: [{ id: 'overlap', often: true }, { id: 'underlap', often: true }, { id: 'target man', often: false, who: 9, mine: true }] }, team.xi);
  assert.equal(new Set(out.map((x) => x.who)).size, 3); for (const x of out) assert.ok(PATTERNS[x.id].positions.includes(slots[x.who!]!), x.id);
  assert.equal(castIdeas({ ...base, ideas: [{ id: 'overlap', often: true, who: 4, mine: true }] }, team.xi)[0]!.who, 4);
  // manager can pick any outfield player (e.g. CM on underlap) or "anyone", and castIdeas keeps it
  assert.equal(castIdeas({ ...base, ideas: [{ id: 'underlap', often: true, who: 6, mine: true }] }, team.xi)[0]!.who, 6);
  assert.equal(castIdeas({ ...base, ideas: [{ id: 'one-two', often: true, any: true, mine: true }] }, team.xi)[0]!.any, true);
  const end = finishingOf({ crossKind: 'high', ideas: [{ id: 'cut-back', often: true, who: 5 }] }); assert.deepEqual([end.crossKind, end.by.crossKind], ['cut', 'cut-back']);
});
test('nonsense is refused in plain words, and every style is fine', () => {
  for (const p of Object.values(PRESETS)) assert.deepEqual(attackProblems(p.plan), []);
  assert.equal(attackProblems({ patience: 7 as 0 }).length, 1); assert.equal(attackProblems({ ideas: [{ id: 'magic', often: true }] }).length, 1);
  // two players on the same idea is fine; the same player twice is refused; "anyone" is fine
  assert.deepEqual(attackProblems({ ideas: [{ id: 'overlap', often: true, who: 1, mine: true }, { id: 'overlap', often: true, who: 4, mine: true }] }), []);
  assert.deepEqual(attackProblems({ ideas: [{ id: 'one-two', often: true, any: true, mine: true }] }), []);
  assert.equal(attackProblems({ ideas: [{ id: 'overlap', often: true, any: true, mine: true }] }).length, 1);
  assert.equal(attackProblems({ ideas: [{ id: 'overlap', often: true }, { id: 'overlap', often: true }] }).length, 1);
  assert.equal(attackProblems({ ideas: [{ id: 'overlap', often: true, who: 1 }, { id: 'overlap', often: true, who: 1 }] }).length, 1);
  assert.equal(attackProblems({ far: [9] }).length, 1); assert.equal(attackProblems({ near: [0, 66] }).length, 1); assert.equal(attackProblems({ near: [0, 53, 53] }).length, 1);
});
test('simultaneous build and box ideas both fire in a match', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const a = realTeam(createRng(`sim/${i}/a`), 70, { ...base, formIn: '4-3-3', ideas: [{ id: 'overlap', often: true, who: 1, mine: true }, { id: 'overlap', often: true, who: 4, mine: true }, { id: 'late runners', often: true, who: 6, mine: true }] });
    const b = realTeam(createRng(`sim/${i}/b`), 70, base);
    const m = createMatch({ home: a, away: b, seed: 90 + i, neutral: true }, TUNED);
    while (!m.over) { m.step(); if (m.brk) m.second(); }
    for (const e of m.rec) if (e.team === 0 && e.action === 'idea' && e.outcome) seen.add(e.outcome);
  }
  assert.ok(seen.has('overlap') && seen.has('late runners'), [...seen].join(', '));
});
