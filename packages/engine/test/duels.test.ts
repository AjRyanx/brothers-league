/** Wing play, step 2: one against one. He stands his man up, shields the ball or turns back, and the defender answers. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { type Actor, assistantSheet, choiceOf, createMatch, HARROW_BAY, makeWorld, type MatchRecord, openRound, startSeason, type TeamSheet, TUNED, type Tunables } from '../src/index.ts';

const world = startSeason(makeWorld(createRng('duels'), 'duels'), 1, [10]), ready = openRound(world, new Map([[10, choiceOf(world, 10, assistantSheet(world, 10))]]));
interface Seen { e: MatchRecord; /** what the same man did next with the ball, or who took it off him */ next?: MatchRecord }
function play(K: Tunables = TUNED, change: (p: Actor) => void = () => undefined, times = 1): { all: Seen[]; matches: number; men: number } {
  const all: Seen[] = []; let men = 0;
  for (let again = 0; again < times; again++) for (const g of ready) {
    const copy = (s: TeamSheet): TeamSheet => ({ ...s, xi: s.xi.map((q) => ({ ...q, s: { ...q.s } })) }), m = createMatch({ home: copy(g.sheets[0]), away: copy(g.sheets[1]), seed: g.seed + again * 977 }, K);
    for (const p of m.P) if (p.role === 'WG') { men++; change(p); }
    const wide = new Set(m.P.filter((p) => p.role === 'WG').map((p) => p.t * 100 + p.num)); while (!m.over) { m.step(); if (m.brk) m.second(); }
    m.rec.forEach((e, k) => { if (e.action !== 'dribble' || !wide.has(e.team * 100 + e.who!)) return; const next = m.rec.slice(k + 1, k + 14).find((z) => z.half === e.half && z.s - e.s < 6 && ((z.team === e.team && z.who === e.who) || (z.team !== e.team && z.second === e.who && z.action === 'tackle' && z.outcome === 'won'))); all.push({ e, ...(next && { next }) }); });
  }
  return { all, matches: ready.length * times, men };
}
const now = play(TUNED, undefined, 6), of = (l: Seen[], k: string) => l.filter((x) => x.e.factors?.[k]);
test('he stands his man up, shields it from two and turns back, each of them in every match', () => {
  for (const [k, least, most] of [['stand', 3.5, 20], ['shield', 2.5, 14], ['back', 0.8, 8]] as const) { const n = of(now.all, k).length / now.matches; assert.ok(n > least && n < most, `${k}: ${n.toFixed(1)} a match`); }
});
test('from standing he goes past him, and after shielding or turning back he finds somebody', () => {
  const stood = now.all.filter((x) => x.e.factors?.stood); assert.ok(stood.length > now.matches && stood.some((x) => x.e.outcome === 'past') && stood.some((x) => x.e.outcome === 'lost'), `${stood.length}`);
  for (const k of ['shield', 'back']) { const l = of(now.all, k), found = l.filter((x) => x.next?.action === 'pass' && x.next.outcome === 'complete').length; assert.ok(found / l.length > 0.35, `${k}: ${found} of ${l.length}`); }
});
test('wide men get past their man as often as in the Premier League, and an ordinary one does not try all the time', () => {
  const tries = now.all.filter((x) => x.e.factors?.move !== undefined), past = tries.filter((x) => x.e.outcome === 'past').length / tries.length;
  assert.ok(past > 0.31 && past < 0.45, `${past.toFixed(2)} of ${tries.length}`); assert.ok(tries.length / now.men < 8, `${(tries.length / now.men).toFixed(1)} a man`);
});
test('a strong man keeps it from two of them more often than a weak one', () => {
  const lost = (str: number) => { const l = of(play({ ...TUNED, shield: 0.03 }, (p) => { p.s.str = str; }, 4).all, 'shield'); return l.filter((x) => x.next?.action === 'tackle' && x.next.s - x.e.s < 2.2).length / l.length; }, weak = lost(35), strong = lost(92);
  assert.ok(weak > strong, `${weak.toFixed(3)} and ${strong.toFixed(3)}`);
});
test('none of it with Harrow Bay settings', () => { assert.ok(!play(HARROW_BAY).all.some((x) => ['stand', 'shield', 'back', 'stood', 'shown'].some((k) => x.e.factors?.[k]))); });
