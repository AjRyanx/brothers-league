/** The goalkeeper: each of his attributes has its own job, and three kinds of him. Plan: Every Position, step 5. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Attribute, createRng, type Playstyle, type Trait } from '@bl/shared';
import { createMatch, habitsOf, HARROW_BAY, makePlayer, pickLineup, slotsOf, teamSheet, type Tunables, TUNED } from '../src/index.ts';
import { claimed, gloves, leaves, misreads, overlooks, scuffs, spare, wants, worthPass } from '../src/match/keeper.ts';

const THREE = ['shot-stopper', 'commander', 'passer'] as const, TRAITS_ = ['throws it quickly', 'punches it', 'stays standing'] as const;
test('about half of all goalkeepers have a playstyle, all three exist, and nobody else is one', () => {
  const rng = createRng('gk'), seen = new Map<string, number>(), traits = new Set<Trait>(); for (let i = 0; i < 600; i++) { const p = makePlayer(rng, i, 'GK', 50 + (i % 30), 2026); seen.set(p.style ?? 'none', (seen.get(p.style ?? 'none') ?? 0) + 1); for (const t of p.traits) traits.add(t); assert.ok(p.traits.length <= 3); }
  for (const s of THREE) assert.ok(seen.get(s)! > 40, `${s}: ${seen.get(s)}`); assert.ok(seen.get('none')! > 200 && seen.get('none')! < 420, `${seen.get('none')}`); assert.equal(seen.size, 4); for (const t of TRAITS_) assert.ok(traits.has(t), t); assert.equal(traits.size, 3);
  for (const pos of ['CB', 'CM', 'ST'] as const) for (let i = 0; i < 80; i++) { const p = makePlayer(rng, i, pos, 65, 2026); assert.ok(p.style !== 'commander' && p.style !== 'shot-stopper' && !p.traits.some((t) => (TRAITS_ as readonly Trait[]).includes(t))); }
});
test('a playstyle never moves him: only his role does', () => { for (const s of THREE) { const h = habitsOf('sweeper keeper', [], s, 'GK'), none = habitsOf('sweeper keeper', [], undefined, 'GK'); for (const k of ['push', 'hold', 'drop', 'wide', 'late', 'across'] as const) assert.equal(h[k], none[k]); } });
test('what each attribute decides', () => {
  const g = [-15, 0, 15].map((h) => gloves(h, 0.3, 0.008)); assert.ok(g[0]!.hold < g[1]!.hold && g[1]!.hold < g[2]!.hold); const loose = g.map((x) => 1 - x.hold - x.aside); assert.ok(loose[0]! > 2 * loose[2]!, 'poor hands drop it in front of the striker'); assert.ok(gloves(0, 1, 0.008).hold < gloves(0, 0, 0.008).hold);
  const b = { far: 5, time: 1.4, speed: 5, out: 6, crowd: 3 }; assert.ok(spare(b, 15, 0) > spare(b, 0, 0) && spare(b, 0, 1) > spare(b, 0, 0) && spare(b, 0, -1) < spare(b, 0, 0) && spare({ ...b, far: 8 }, 0, 0) < spare(b, 0, 0));
  assert.ok(claimed(-15, 2, 0).punch > claimed(15, 2, 0).punch && claimed(-15, 2, 0).drop > claimed(15, 2, 0).drop && claimed(0, 0, 1).punch > 0.5);
  assert.ok(misreads(15) < misreads(0) && misreads(0) < misreads(-15)); assert.ok(leaves(15, 0, 0, 0) > leaves(0, 0, 0, 0) + 4 && leaves(0, 0, 0, -1) < leaves(0, 0, 0, 0)); assert.ok(wants(true, 15, 0) < wants(true, -15, 0));
  assert.ok(scuffs(-15, 0, true, 0) > 5 * scuffs(15, 0, true, 0)); assert.ok(overlooks(-15, 0, 0) > overlooks(15, 0, 0) * 5 && overlooks(0, -15, 1) > overlooks(0, 15, 1));
  const m = { far: 40, on: 38, room: 6, lane: 1, high: true, air: 0 }; assert.ok(worthPass(m, 15, 0) > worthPass(m, -15, 0)); assert.ok(worthPass({ ...m, room: 1 }, 0, 0) < worthPass(m, 0, 0));
});

/** the same goalkeeper in every match, ordinary but for what is said here */
function watch(o: { style?: Playstyle; trait?: Trait; more?: Partial<Record<Attribute, number>> }, n: number, K: Tunables = TUNED) {
  const c = { caught: 0, punched: 0, dropped: 0, missed: 0, spill: 0, saves: 0, goals: 0, out: 0, quick: 0, passes: 0, meant: 0, up: 0 };
  for (let i = 0; i < n; i++) {
    const pos = slotsOf('4-4-2'), team = (k: string) => { const rng = createRng(`${k}/${i}`), squad = pos.map((p, j) => ({ ...makePlayer(rng, j + 1, p, 70, 2026), number: j + 1 })); for (const p of squad) { p.traits = []; delete p.style; } if (k === 'a') { const g = squad[0]!; for (const a of ['reflexes', 'handling', 'aerial', 'distribution', 'composure', 'positioning', 'vision'] as const) g.attributes[a] = 70 + (o.more?.[a] ?? 0); } const s = teamSheet(k, pickLineup(squad, '4-4-2')!); if (k === 'a') { const g = s.xi[0]!; if (o.style) g.style = o.style; if (o.trait) g.traits = [o.trait]; } return s; };
    const m = createMatch({ home: team('a'), away: team('b'), seed: 31 * (i + 1), neutral: true }, K), g = m.P[0]!; let r = 0, to = -1;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; }
      if (to >= 0 && m.ball.own >= 0 && m.ball.own !== g.i) { if (m.ball.own === to) c.meant++; to = -1; } if (m.stopped()) to = -1;
      for (; r < m.rec.length; r++) {
        const e = m.rec[r]!; if (e.action === 'shot' && e.team === 1) { if (e.outcome === 'goal') c.goals++; if (e.outcome === 'save') c.saves++; }
        if (e.team !== 0) continue; if (e.action === 'spill') c.spill++; if (e.action === 'claim') c[e.outcome as 'caught']++; if (e.action === 'sweep') c.out++; if (e.action === 'throw') c.quick++;
        if (e.action === 'pass' && e.who === g.num) { c.passes++; to = m.P.findIndex((p) => p.t === 0 && p.num === e.second); if (Math.hypot(e.to![0] - e.from![0], e.to![1] - e.from![1]) > 25) c.up++; }
      }
    }
  }
  return c;
}
test('a Commander comes for more, takes more and misses more than a Shot-stopper', () => { const a = watch({ style: 'commander' }, 14), b = watch({ style: 'shot-stopper' }, 14); assert.ok(a.caught + a.punched > 1.8 * (b.caught + b.punched), `${a.caught + a.punched} ${b.caught + b.punched}`); assert.ok(a.missed + a.dropped > 1.4 * (b.missed + b.dropped), `${a.missed + a.dropped} ${b.missed + b.dropped}`); assert.ok(a.out > b.out, `${a.out} ${b.out}`); });
test('hands: a poor pair drops far more', () => { const a = watch({ more: { handling: 15 } }, 40), b = watch({ more: { handling: -15 } }, 40); assert.ok(b.spill + b.dropped > 1.3 * (a.spill + a.dropped), `${b.spill + b.dropped} ${a.spill + a.dropped}`); });
test('in the air: a strong one takes far more', () => { const a = watch({ more: { aerial: 15 } }, 10), b = watch({ more: { aerial: -15 } }, 10); assert.ok(a.caught + a.punched > 1.5 * (b.caught + b.punched), `${a.caught + a.punched} ${b.caught + b.punched}`); });
test('feet: a good foot finds the man it is meant for', () => { const a = watch({ more: { distribution: 15 } }, 40), b = watch({ more: { distribution: -15 } }, 40); assert.ok(a.meant / a.passes > b.meant / b.passes + 0.02, `${a.meant / a.passes} ${b.meant / b.passes}`); });
test('the traits show', () => { const a = watch({ trait: 'throws it quickly' }, 8), b = watch({ trait: 'punches it' }, 8), n = watch({}, 8); assert.ok(a.quick > 1.5 * n.quick, `${a.quick} ${n.quick}`); assert.ok(b.punched > b.caught && n.caught > n.punched, `${b.punched} ${b.caught}`); });
test('none of it with Harrow Bay settings', () => { const o = watch({ style: 'commander' }, 1, HARROW_BAY); assert.equal(o.caught + o.punched + o.missed + o.out + o.quick, 0); });
