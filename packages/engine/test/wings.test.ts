/** Wing play, step 1: which side his good foot is on decides what a wide man does, and coming inside leads somewhere. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { type Actor, assistantSheet, choiceOf, createMatch, HARROW_BAY, makeWorld, type MatchRecord, openRound, slotsOf, type SquadPlayer, startSeason, type TeamSheet, TUNED, type Tunables } from '../src/index.ts';

const world = startSeason(makeWorld(createRng('wings'), 'wings'), 1, [10]), ready = openRound(world, new Map([[10, choiceOf(world, 10, assistantSheet(world, 10))]]));
/** every wide man on the side of his good foot, or on the other one */
type Kick = { foot: number; good: number; curl: boolean; side: number };
function play(opposite: boolean, K: Tunables = TUNED, change: (q: SquadPlayer) => SquadPlayer = (q) => q, role?: string, times = 1): { mine: MatchRecord[]; kicks: Kick[]; past: number; tries: number } {
  const mine: MatchRecord[] = [], kicks: Kick[] = []; let past = 0, tries = 0;
  const focus = (l: TeamSheet['tac']['roles'], s: TeamSheet) => slotsOf(s.tac.form).map((q, i) => (/^[LR][WM]$/.test(q) ? role as 'winger' : l?.[i]));
  for (let again = 0; again < times; again++) for (const g of ready) {
    const feet = (s: TeamSheet): TeamSheet => ({ ...s, tac: { ...s.tac, ...(role && { roles: focus(s.tac.roles, s), rolesIn: focus(s.tac.rolesIn ?? s.tac.roles, s) }) }, xi: s.xi.map((q) => ({ ...q })) }), m = createMatch({ home: feet(g.sheets[0]), away: feet(g.sheets[1]), seed: g.seed + again * 977 }, K), wide = (p: Actor) => p.role === 'WG';
    for (const p of m.P) if (wide(p)) p.q = change({ ...p.q, foot: (p.hv > 0.5) === opposite ? 'left' : 'right' });
    let rec = 0, last: unknown;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; } const f = m.ball.f;
      if (f && f !== last && f.foot && (f.k === 'shot' || f.k === 'cross')) { const p = m.player(f.by); if (wide(p)) kicks.push({ foot: f.foot, good: p.q.foot === 'left' ? -1 : 1, curl: !!f.curl, side: (p.t ? 68 - f.y0 : f.y0) > 34 ? 1 : -1 }); }
      last = f;
      for (; rec < m.rec.length; rec++) { const e = m.rec[rec]!, p = m.team(e.team).find((q) => q.num === e.who); if (!p || !wide(p)) continue; mine.push(e); if (e.action === 'dribble' && e.factors?.move !== undefined) { tries++; if (e.outcome === 'past') past++; } }
    }
  }
  return { mine, kicks, past, tries };
}
const opposite = play(true), natural = play(false), forwards = play(true, TUNED, undefined, 'inside forward', 4);
test('a wide man on the side of his other foot comes inside, one on his own side hardly ever', () => {
  const inside = (l: MatchRecord[]) => l.filter((e) => e.action === 'dribble' && (e.factors?.inside === 1 || (e.factors?.move === 2 && e.outcome === 'past'))).length;
  assert.ok(inside(opposite.mine) > ready.length * 3, `${inside(opposite.mine)} in ${ready.length} matches`); assert.ok(inside(natural.mine) < inside(opposite.mine) * 0.5, `${inside(natural.mine)}`);
});
test('from there he shoots, crosses and passes', () => {
  const ends = { shot: 0, cross: 0, pass: 0 }, came = new Map<number, number>(); let half = 0, was = 0;
  for (const e of forwards.mine) { if (e.half !== half || e.s < was) { came.clear(); half = e.half; } was = e.s; const key = e.team * 100 + e.who!; if (e.factors?.inside && e.action === 'dribble') came.set(key, e.s); else if (e.action in ends && came.has(key)) { if (e.s - came.get(key)! < 6) ends[e.action as 'shot']++; came.delete(key); } }
  const all = ends.shot + ends.cross + ends.pass; assert.ok(all > ready.length * 3, `${all}`); for (const [k, v] of Object.entries(ends)) assert.ok(v / all > 0.1, `${k}: ${v} of ${all}`);
});
test('he bends it with his good foot, from the side where that takes it to the far post', () => {
  const bent = opposite.kicks.filter((k) => k.curl); assert.ok(bent.length > ready.length, `${bent.length}`);
  for (const k of bent) assert.equal(k.foot, k.good);
  // now and then he has changed wings, and bends it from there
  assert.ok(bent.filter((k) => k.foot === -k.side).length > bent.length * 0.9);
  // how often he uses the other one is a matter of a few crosses a match, so of more matches
  const many = play(true, TUNED, undefined, undefined, 4).kicks, crosses = many.length, weak = many.filter((k) => k.foot !== k.good).length; assert.ok(weak / crosses < 0.32, `${weak} of ${crosses} with the other foot`);
});
test('his dribbling counts by itself, not only what it blends to', () => {
  // the same blended number, made of a great dribbler or of a man with a great first touch
  const as = (dribble: number) => play(true, TUNED, (q) => ({ ...q, own: { ...q.own!, dribble, touch: -dribble } }), undefined, 6), good = as(14), bad = as(-14);
  assert.ok(good.past / good.tries > bad.past / bad.tries + 0.015, `${good.past / good.tries} and ${bad.past / bad.tries}`);
});
test('none of it with Harrow Bay settings', () => { const old = play(true, HARROW_BAY); assert.ok(!old.mine.some((e) => e.factors?.inside) && !old.kicks.some((k) => k.curl)); });
