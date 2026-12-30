/** Centre-backs: carrying it out, going with a striker or passing him on, the pair, and four kinds of them. Plan: Every Position, step 6. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Attribute, createRng, type Playstyle, type Trait } from '@bl/shared';
import { createMatch, habitsOf, HARROW_BAY, makePlayer, pickLineup, slotsOf, teamSheet, type Tunables, TUNED } from '../src/index.ts';
import { carries, dropsIn, goesWith, looksUp, shouldGo } from '../src/match/centre.ts';

const FOUR = ['stopper', 'reader', 'carrier', 'passer'] as const, NEW = ['stays on his feet', 'steps into passes', 'changes sides'] as const;
test('about half of all centre-backs have a playstyle, all four exist, and only they are Readers', () => {
  const rng = createRng('cb'), seen = new Map<string, number>(), traits = new Set<Trait>(); for (let i = 0; i < 800; i++) { const p = makePlayer(rng, i, 'CB', 50 + (i % 30), 2026); seen.set(p.style ?? 'none', (seen.get(p.style ?? 'none') ?? 0) + 1); p.traits.forEach((t) => traits.add(t)); }
  for (const s of FOUR) assert.ok(seen.get(s)! > 40, `${s}: ${seen.get(s)}`); assert.ok(seen.get('none')! > 260 && seen.get('none')! < 560, `${seen.get('none')}`); assert.equal(seen.size, 5); for (const t of NEW) assert.ok(traits.has(t), t);
  for (const pos of ['GK', 'LB', 'CM', 'ST'] as const) for (let i = 0; i < 80; i++) assert.ok(makePlayer(rng, i, pos, 65, 2026).style !== 'reader');
});
test('a playstyle never moves him: only his role does', () => { for (const s of FOUR) { const h = habitsOf('central defender', [], s, 'CB'), none = habitsOf('central defender', [], undefined, 'CB'); for (const k of ['push', 'hold', 'drop', 'wide', 'press'] as const) assert.equal(h[k], none[k], `${s} ${k}`); } });
test('what decides it', () => {
  const c = { likes: 0, cool: 60, feet: 60, ahead: 12, behind: 3, x: 30 }; assert.equal(carries(c), 0); assert.ok(carries({ ...c, cool: 80 }) > 0 && carries({ ...c, feet: 40 }) < 0); assert.ok(carries({ ...c, likes: 1 }) > carries({ ...c, cool: 90, feet: 90 })); assert.ok(carries({ ...c, likes: 1, ahead: 1 }) < 0, 'not into a man'); assert.equal(carries({ ...c, likes: 1, x: 55, behind: 1 }), 0, 'two stay back');
  assert.ok(looksUp(85, 70) > looksUp(55, 70) + 0.03);
  const s = { front: 7, alone: false, helped: false, reads: 0.9, likes: 0 }; assert.ok(shouldGo(s) && !shouldGo({ ...s, alone: true }) && !shouldGo({ ...s, helped: true }));
  const right = (reads: number, likes: number) => goesWith({ ...s, reads, likes }) - goesWith({ ...s, reads, likes, alone: true }); assert.ok(right(0.9, 0) > 3 * right(0.2, 0), 'one who reads the game knows when'); assert.ok(goesWith({ ...s, alone: true, reads: 0.4, likes: 1 }) > 0.5 && goesWith({ ...s, reads: 0.4, likes: -1 }) < 0.4);
  assert.ok(dropsIn(-1, 0.6) > dropsIn(0, 0.6) && dropsIn(0, 0.6) > 2 * dropsIn(1, 0.6) && dropsIn(0.7, 0.6) < 0.2 && dropsIn(0, 0.9) > dropsIn(0, 0.2));
});

interface Who { style?: Playstyle; trait?: Trait; more?: Partial<Record<Attribute, number>> }
/** the same two centre-backs in every match, ordinary but for what is said here */
function watch(pair: [Who, Who], n: number, K: Tunables = TUNED) {
  const c = { half: 0, out: 0, holes: 0, shots: 0, tackles: 0, slides: 0, far: 0, passes: 0 };
  for (let i = 0; i < n; i++) {
    const pos = slotsOf('4-4-2'), cbs = pos.flatMap((p, j) => (p === 'CB' ? [j] : [])), team = (k: string) => { const rng = createRng(`${k}/${i}`), squad = pos.map((p, j) => ({ ...makePlayer(rng, j + 1, p, 70, 2026), number: j + 1 })); for (const p of squad) { p.traits = []; delete p.style; }
      if (k === 'a') cbs.forEach((j, q) => { for (const a of Object.keys(squad[j]!.attributes) as Attribute[]) if (!['handling', 'reflexes', 'aerial', 'distribution'].includes(a)) squad[j]!.attributes[a] = 68 + (pair[q]!.more?.[a] ?? 0); });
      const s = teamSheet(k, { ...pickLineup(squad, '4-4-2')!, xi: squad }); if (k === 'a') cbs.forEach((j, q) => { const w = pair[q]!, g = s.xi[j]!; if (w.style) g.style = w.style; if (w.trait) g.traits = [w.trait]; }); return s; };
    const m = createMatch({ home: team('a'), away: team('b'), seed: 31 * (i + 1), neutral: true }, K); let own = -1, last = 0;
    while (!m.over) { m.step(); if (m.brk) { m.second(); continue; } const w = m.ball.own; if (cbs.includes(w)) { const x = m.P[w]!.x; if (own === w && last < 52.5 && x >= 52.5) c.half++; last = x; } own = w; }
    const mine = new Set(cbs.map((j) => m.P[j]!.num));
    for (const e of m.rec) { if (e.team !== 0 || !mine.has(e.who!)) continue; if (e.action === 'step out') { if (e.outcome === 'hole') { c.holes++; if (m.rec.some((z) => z.team === 1 && z.action === 'shot' && z.half === e.half && z.s >= e.s && z.s < e.s + 10)) c.shots++; } else c.out++; } if (e.action === 'tackle') { c.tackles++; if (e.factors?.slide) c.slides++; } if (e.action === 'pass') { c.passes++; if (e.to![0] - e.from![0] > 12) c.far++; } }
  }
  return c;
}
const two = (w: Who): [Who, Who] => [w, w];
test('a Carrier brings the ball over the halfway line at least twice as often', () => { const a = watch(two({ style: 'carrier' }), 16), b = watch(two({}), 16); assert.ok(a.half > 2 * b.half, `${a.half} ${b.half}`); });
test('two Stoppers leave holes, a Stopper and a Reader far fewer', () => { const a = watch(two({ style: 'stopper' }), 16), b = watch([{ style: 'stopper' }, { style: 'reader' }], 16), r = watch(two({ style: 'reader' }), 16); assert.ok(a.holes > 1.5 * b.holes && b.holes > 1.5 * r.holes, `${a.holes} ${b.holes} ${r.holes}`); assert.ok(a.shots > b.shots, `${a.shots} ${b.shots}`); assert.ok(a.tackles > 1.8 * r.tackles, `${a.tackles} ${r.tackles}`); });
test('positioning closes the holes', () => { const a = watch(two({ more: { positioning: 15 } }), 96), b = watch(two({ more: { positioning: -15 } }), 96); assert.ok(b.holes > 1.4 * a.holes, `${a.holes} ${b.holes}`); });
test('passing: a good foot plays past their midfield more often', () => { const a = watch(two({ more: { passing: 15 } }), 16), b = watch(two({ more: { passing: -15 } }), 16); assert.ok(a.far / a.passes > b.far / b.passes + 0.02, `${a.far / a.passes} ${b.far / b.passes}`); });
test('who stays on his feet slides far less', () => { const a = watch(two({ trait: 'stays on his feet' }), 16), b = watch(two({}), 16); assert.ok(a.slides < 0.6 * b.slides, `${a.slides} ${b.slides}`); });
test('Harrow Bay knows nothing of it', () => { const a = watch(two({ style: 'stopper' }), 1, HARROW_BAY); assert.equal(a.out + a.holes, 0); });
test('the short ball into a gap and the last man who drops exist only in the live settings', () => {
  assert.ok(TUNED.holeSeen > 0 && TUNED.lastMan > 0 && TUNED.coverIn > HARROW_BAY.coverIn); assert.equal(HARROW_BAY.holeSeen, 0); assert.equal(HARROW_BAY.lastMan, 0);
});
