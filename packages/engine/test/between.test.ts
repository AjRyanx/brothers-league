/** Between their lines: the gap, a man at his back, the four attacking midfielders, and the striker he plays with. Plan: Every Position 5 and 6, step 4. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng, type Playstyle } from '@bl/shared';
import { createMatch, habitsOf, HARROW_BAY, makePlayer, pickLineup, slotsOf, teamSheet, type Tunables, TUNED } from '../src/index.ts';
import { type AtBack, letsRun, pocketIn, turnChance, turnWish, way } from '../src/match/between.ts';

const FOUR = ['runner', 'creator', 'carrier', 'sharpshooter'] as const;
test('about four in ten attacking midfielders have a playstyle, and all four exist', () => {
  const rng = createRng('am'), seen = new Map<string, number>(); for (let i = 0; i < 600; i++) { const p = makePlayer(rng, i, 'AM', 50 + (i % 30), 2026); seen.set(p.style ?? 'none', (seen.get(p.style ?? 'none') ?? 0) + 1); }
  for (const s of FOUR) assert.ok(seen.get(s)! > 25, `${s}: ${seen.get(s)}`); assert.ok(seen.get('none')! > 250 && seen.get('none')! < 430, `${seen.get('none')}`); assert.equal(seen.size, 5);
});
test('a playstyle never moves him: only his role does', () => { for (const s of FOUR) { const h = habitsOf('attacking midfielder', [], s, 'AM'), none = habitsOf('attacking midfielder', [], undefined, 'AM'); for (const k of ['push', 'hold', 'drop', 'wide', 'late', 'across'] as const) assert.equal(h[k], none[k], `${s} ${k}`); } });
test('the gap: between their lines, away from them, and where the ball can get to', () => {
  const foes = [{ x: 74, y: 24 }, { x: 74, y: 44 }, { x: 60, y: 34 }, { x: 60, y: 20 }], s = { x: 66, y: 34, hx: 66, hy: 34, bx: 44, by: 34, mid: 60, def: 74, foes, mates: [], reads: 1, reach: 10 }, at = pocketIn(s, () => 0.5)!;
  assert.ok(at.x > 60 && at.x < 74); assert.ok(at.room > 4, `${at.room}`); assert.ok(way(44, 34, at.x, at.y, foes) > way(44, 34, 67, 34, foes), 'not in the shadow of the man in front of him');
  assert.equal(pocketIn({ ...s, def: 63 }, () => 0.5), null, 'no room between them'); assert.equal(pocketIn({ ...s, bx: 71 }, () => 0.5), null, 'the ball is already there');
  const more = { ...s, foes: [...foes, { x: 67, y: 28 }, { x: 65, y: 39 }] }, rng = createRng('gap'), mean = (reads: number) => { let a = 0; for (let i = 0; i < 200; i++) { const q = pocketIn({ ...more, reads }, () => rng.next())!; a += Math.min(q.room, 7) * way(44, 34, q.x, q.y, more.foes) / 200; } return a; }; assert.ok(mean(0.9) > 1.15 * mean(0.1), `${mean(0.9)} ${mean(0.1)}: who reads the game finds the better place`);
});
test('a man at his back: touch and the first metre decide, and the last defender lets hardly anybody round him', () => {
  const s: AtBack = { metres: 1.8, off: 0.8, knew: true, touch: 66, quick: 66, his: 66, next: 6, last: false, likes: 0, told: 0 }, p = turnChance(s);
  assert.ok(p > 0.5 && p < 0.7, `${p}`); assert.ok(turnChance({ ...s, touch: 85 }) > p + 0.1 && turnChance({ ...s, quick: 85 }) > p + 0.05 && turnChance({ ...s, his: 85 }) < p && turnChance({ ...s, last: true }) < p - 0.2 && turnChance({ ...s, knew: false }) < p - 0.1);
  assert.ok(turnWish({ ...s, likes: 1 }) > 0.7 && turnWish({ ...s, likes: -1 }) < 0.1); assert.equal(letsRun({ ...s, knew: false, off: 0.4 }, 90), 0); assert.equal(letsRun(s, 90), 0, 'only with a fine touch'); assert.ok(letsRun({ ...s, off: 0.4 }, 85) > letsRun({ ...s, off: 0.4 }, 60));
});

/** the same attacking midfielder in every match: only his playstyle is different */
function watch(style: Playstyle | undefined, n = 11, K: Tunables = TUNED) {
  const o = { rec: 0, back: 0, turned: 0, gives: 0, shots: 0, far: 0, through: 0, swaps: 0, went: 0, carried: 0 };
  for (let i = 0; i < n; i++) {
    const pos = slotsOf('4-2-3-1'), slot = pos.indexOf('AM'), team = (k: string) => { const rng = createRng(`${k}/${i}`), squad = pos.map((p, j) => ({ ...makePlayer(rng, j + 1, p, 70, 2026), number: j + 1 })), s = teamSheet(k, pickLineup(squad, '4-2-3-1')!); for (const p of s.xi) { p.traits = []; delete p.style; } return s; };
    const home = team('h'), away = team('a'); if (style) home.xi[slot]!.style = style; home.tac = { ...home.tac, roles: pos.map((_, k) => (k === slot ? 'attacking midfielder' : home.tac.roles?.[k])) as typeof home.tac.roles & object };
    const m = createMatch({ home, away, seed: 977 * (i + 1), neutral: true }, K), me = m.P[slot]!; let was = m.atBack, swap = m.swaps?.[0] ?? null, own = -1, from = 0;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; }
      if (m.atBack && m.atBack !== was) { was = m.atBack; if (was.i === slot) { o.back++; if (was.how === 'turns' || was.how === 'through') o.turned++; if (was.how === 'gives') o.gives++; } }
      if (m.swaps[0] !== swap) { swap = m.swaps[0]; if (swap) { o.swaps++; assert.equal(m.P[swap.short]!.role, 'ST'); assert.equal(swap.goes, slot); } } if (swap && swap.after <= 0 && me.run > 0) { o.went++; swap = null; }
      if (m.ball.own !== own) { if (own === slot && me.x - from > 8) o.carried++; own = m.ball.own; from = me.x; if (own === slot) o.rec++; }
    }
    for (const e of m.rec) if (e.team === 0 && e.who === me.num) { if (e.action === 'shot') { o.shots++; if (105 - e.from![0] > 17) o.far++; } if (e.action === 'pass' && e.factors?.through) o.through++; }
  }
  return o;
}
test('one role, four attacking midfielders', () => {
  const [runner, creator, carrier, shooter] = FOUR.map((s) => watch(s)) as [ReturnType<typeof watch>, ReturnType<typeof watch>, ReturnType<typeof watch>, ReturnType<typeof watch>], turns = (o: typeof runner) => (100 * o.turned) / o.back;
  assert.ok(turns(creator) > turns(runner) + 15, `turned with a man at his back: ${turns(creator)} ${turns(runner)}`); assert.ok(runner.gives > 1.8 * creator.gives, `first time ${runner.gives} ${creator.gives}`); assert.ok(creator.through > 1.7 * runner.through, `last pass ${creator.through} ${runner.through}`);
  assert.ok(shooter.far > 2 * creator.far + 3, `from outside the box ${shooter.far} ${creator.far}`); assert.ok(carrier.carried > 1.15 * runner.carried, `carried ${carrier.carried} ${runner.carried}`);
});
test('the striker comes short, and he goes behind for him', () => { const o = watch(undefined, 6); assert.ok(o.swaps > 12, `${o.swaps}`); assert.ok(o.went > 4, `${o.went}`); });
test('none of it with Harrow Bay settings', () => { const o = watch('creator', 1, HARROW_BAY); assert.equal(o.back + o.swaps, 0); });
