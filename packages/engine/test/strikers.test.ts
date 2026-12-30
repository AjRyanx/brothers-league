/** Strikers: where they go without the ball, how they strike it, and what kind of striker somebody is. `npm run strikers` measures it over more matches. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL_TRAITS, createRng, PLAYSTYLES, STRIKER_TRAITS } from '@bl/shared';
import { createMatch, forMatch, gapIn, habitsOf, HARROW_BAY, inConditions, makePlayer, NEUTRAL, nextRun, pickLineup, type RunKind, type Sight, skillAt, slotsOf, speedOf, type SquadPlayer, STRIKES, strikeFor, stylesFor, mannerOf, teamSheet, TRAITS, TUNED, type Tunables } from '../src/index.ts';

const even = () => 0.5, sight = (o: Partial<Sight> = {}): Sight => ({ x: 70, y: 34, bx: 55, by: 34, line: 72, foes: [{ x: 72, y: 30 }, { x: 72, y: 46 }, { x: 71, y: 14 }, { x: 71, y: 56 }], mates: [], habits: NEUTRAL, reads: 0.9, quick: 0.6, holds: 0.5, free: true, aim: 'any', ...o });
const often = (o: Partial<Sight>, kind: RunKind) => { const rng = createRng('runs'); let n = 0; for (let i = 0; i < 400; i++) if (nextRun(sight(o), () => rng.next()).kind === kind) n++; return n / 400; };
test('he stands between two defenders, not behind one', () => { const g = gapIn(sight()); assert.ok(g.wide >= 14 && [22, 38].includes(g.y), `${g.y}`); const run = nextRun(sight(), even); assert.equal(run.kind, 'line'); assert.ok(run.x < 72); });
test('he comes short when the man on the ball needs him, and turns behind the man who followed', () => {
  assert.ok(often({ free: false }, 'short') > often({ free: true }, 'short') + 0.05);
  assert.ok(often({ last: 'short', x: 63, foes: [{ x: 64, y: 34 }, { x: 72, y: 46 }] }, 'spin') > 0.4); assert.equal(often({}, 'spin'), 0);
});
test('for a cross he goes where nobody stands, and two strikers do not take the same post', () => {
  const box = { bx: 92, by: 10, x: 92, line: 97 }, near = [{ x: 99, y: 31 }, { x: 98, y: 30 }], far = [{ x: 98.5, y: 39 }, { x: 98, y: 40 }];
  assert.ok(often({ ...box, foes: near }, 'far') > often({ ...box, foes: far }, 'far') + 0.2);
  assert.ok(often({ ...box, foes: [], mates: [{ x: 98.5, y: 39.2 }] }, 'far') < often({ ...box, foes: [] }, 'far') - 0.2);
  assert.ok(often({ ...box, foes: near, aim: 'near' }, 'near') > often({ ...box, foes: near }, 'near') + 0.2);
});
test('how he strikes it follows from the moment', () => {
  const of = (o: Partial<Parameters<typeof strikeFor>[0]>) => { const rng = createRng('strikes'), l: Record<string, number> = {}; for (let i = 0; i < 400; i++) { const k = strikeFor({ d: 12, near: 3, wrong: false, bends: false, touch: 0.6, cool: 0.6, habits: NEUTRAL, ...o }, () => rng.next()); l[k] = (l[k] ?? 0) + 1 / 400; } return l; };
  assert.ok((of({ d: 8 }).placed ?? 0) > (of({ d: 24 }).placed ?? 0) + 0.2); assert.ok((of({ d: 24 }).driven ?? 0) > (of({ d: 8 }).driven ?? 0) + 0.2);
  assert.ok((of({ near: 0.5, d: 8 }).poke ?? 0) > 0.2); assert.equal(of({ near: 3 }).poke, undefined); assert.equal(of({}).curl, undefined); assert.equal(of({ wrong: true, touch: 0.2 }).outside, undefined);
});
test('the same man always gets the same playstyle, all six exist, and some have none', () => {
  const rng = createRng('kinds'), seen = new Map<string, number>(); for (let i = 0; i < 600; i++) { const p = makePlayer(rng, i, 'ST', 50 + (i % 30), 2026); seen.set(p.style ?? 'none', (seen.get(p.style ?? 'none') ?? 0) + 1); assert.ok(p.traits.length <= 3 && new Set(p.traits).size === p.traits.length); const old = { ...p, traits: p.traits.filter((t) => !([...STRIKER_TRAITS, ...BALL_TRAITS] as readonly string[]).includes(t)) }; assert.deepEqual(mannerOf(old), { traits: p.traits.filter((t) => !(BALL_TRAITS as readonly string[]).includes(t)), ...(p.style && { style: p.style }) }); }
  for (const s of stylesFor('ST')) assert.ok((seen.get(s) ?? 0) > 25, `${s}: ${seen.get(s)}`); assert.ok(seen.get('none')! > 100 && seen.get('none')! < 330, `${seen.get('none')}`);
  const back = makePlayer(rng, 9999, 'CB', 70, 2026); assert.equal(back.style, undefined); assert.ok(!back.traits.some((t) => (STRIKER_TRAITS as readonly string[]).includes(t)));
});
test('a playstyle and a trait reach the pitch, and never touch how good he is', () => {
  const p = { ...makePlayer(createRng('one'), 1, 'ST', 70, 2026), style: 'powerhouse' as const, traits: ['hits it hard' as const] }, q = inConditions(p, 0), plain = inConditions({ ...p, style: undefined, traits: [] } as never, 0);
  assert.equal(q.style, 'powerhouse'); assert.deepEqual(q.s, plain.s); assert.deepEqual(q.own, plain.own);
  const h = habitsOf('poacher', q.traits, q.style); assert.ok(h.keep > 0 && h.power >= TRAITS['hits it hard'].habits.power!);
});
function play(K: Tunables, n: number, change: (q: SquadPlayer) => SquadPlayer = (q) => q) {
  const strikes = new Set<string>(), runs = new Set<string>(); let shots = 0, bad = 0, seen = 0, held = 0, slid = 0;
  for (let i = 0; i < n; i++) {
    const team = (k: string) => { const rng = createRng(`${k}/${i}`), squad = slotsOf('4-4-2').map((pos, j) => ({ ...makePlayer(rng, j + 1, pos, 70, 2026), number: j + 1 })), s = teamSheet(k, pickLineup(squad, '4-4-2')!); return { ...s, xi: squad.map((p) => forMatch(p)).map((q) => (q.pos === 'ST' ? change(q) : q)), bench: [] }; };
    const m = createMatch({ home: team('a'), away: team('b'), seed: 31 * (i + 1), neutral: true }, K); let last: unknown;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; } for (const p of m.P) if (p.role === 'ST' && m.going[p.i]) runs.add(m.going[p.i]!); const f = m.ball.f;
      for (const p of m.P) if (p.role === 'ST') { seen++; if (!Number.isFinite(p.x + p.y) || p.x < -4 || p.x > 109 || p.y < -4 || p.y > 72) bad++; }
      if (f && f !== last && f.k === 'shot') { shots++; if (f.strike) { strikes.add(f.strike); if (f.strike === 'stretch' && Math.hypot(f.x0 - (m.P[f.by]!.t ? 0 : 105), f.y0 - 34) > 13) slid++; } } last = f;
    }
    held += m.rec.filter((e) => e.factors?.holds).length;
  }
  return { strikes, runs, shots, bad, seen, held, slid };
}
const now = play(TUNED, 14);
test('in real matches they use every run and most ways to shoot', () => { assert.equal(now.runs.size, 7, `${[...now.runs]}`); assert.ok(now.strikes.size >= STRIKES.length - 3, `${[...now.strikes]}`); assert.equal(now.bad, 0); assert.ok(now.held > 14); assert.equal(now.slid, 0); });
test('none of it with Harrow Bay settings', () => { const old = play(HARROW_BAY, 3); assert.equal(old.strikes.size + old.runs.size + old.held, 0); assert.ok(old.shots > 20); });
test('each kind of finish asks for its own attributes, and power for shooting and strength', () => {
  const usual = { touch: -6.5, calm: 0, leap: -7.5, hard: -3, head: -7.5 }, by = (how: Parameters<typeof skillAt>[0], o: Partial<typeof usual>) => skillAt(how, { ...usual, ...o });
  for (const k of [...STRIKES, 'header'] as const) assert.equal(by(k, {}) + 0, 0, k); // an ordinary striker gets nothing on top
  for (const [k, o] of [['curl', { touch: 5 }], ['outside', { touch: 5 }], ['first time', { touch: 5 }], ['placed', { calm: 10 }], ['chip', { calm: 10 }], ['driven', { hard: 8 }], ['overhead', { leap: 5 }], ['overhead', { touch: 5 }], ['header', { head: 5 }]] as const) assert.ok(by(k, o) > 3, k);
  assert.ok(by('overhead', { touch: -25, leap: -25 }) < -20); assert.equal(by('header', { touch: 9, calm: 9, hard: 9 }), by('header', {}));
  assert.ok(speedOf('driven', 85) > speedOf('driven', 50) + 3); assert.equal(speedOf('placed', 85), speedOf('placed', 50));
  assert.equal(HARROW_BAY.ownFinish, 0);
});
test('on the pitch a powerful man hits it harder than a weak one', () => {
  const fast = (add: number) => { let n = 0, sum = 0; for (let i = 0; i < 5; i++) { const team = (k: string) => { const rng = createRng(`${k}/${i}`), squad = slotsOf('4-4-2').map((pos, j) => ({ ...makePlayer(rng, j + 1, pos, 70, 2026), number: j + 1 })), s = teamSheet(k, pickLineup(squad, '4-4-2')!); return { ...s, xi: squad.map((p) => forMatch(p)).map((q) => ({ ...q, own: { ...q.own!, hard: (q.own!.hard ?? 0) + add } })), bench: [] }; };
    const m = createMatch({ home: team('a'), away: team('b'), seed: 77 * (i + 1), neutral: true }, TUNED); let last: unknown; while (!m.over) { m.step(); if (m.brk) { m.second(); continue; } const f = m.ball.f; if (f && f !== last && f.k === 'shot' && f.strike === 'driven' && !f.on) { n++; sum += Math.hypot(f.x - f.x0, f.y - f.y0) / f.T; } last = f; } } assert.ok(n > 5, `${n}`); return sum / n; };
  const a = fast(15), b = fast(-15); assert.ok(a > b + 2, `${a} against ${b}`);
});
