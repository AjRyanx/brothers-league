/** Midfielders: what they have seen, how they take the ball, their five playstyles, and two who take turns. Plan: Every Position 5, 6 and 8, step 3. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng, type Playstyle } from '@bl/shared';
import { createMatch, habitsOf, HARROW_BAY, makePlayer, mannerIn, pickLineup, slotsOf, teamSheet, type Tunables, TUNED } from '../src/index.ts';
import { firstTouch, nerves } from '../src/match/execute.ts';
import { noticing } from '../src/match/pairs.ts';
import { glances, reaches, Sight, SIGHT } from '../src/match/sight.ts';

const FIVE = ['runner', 'carrier', 'passer', 'metronome', 'hunter'] as const;
test('about six in ten midfielders have a playstyle, and all five exist', () => {
  const rng = createRng('middle'), seen = new Map<string, number>(); for (let i = 0; i < 600; i++) { const p = makePlayer(rng, i, i % 2 ? 'CM' : 'DM', 50 + (i % 30), 2026); seen.set(p.style ?? 'none', (seen.get(p.style ?? 'none') ?? 0) + 1); }
  for (const s of FIVE) assert.ok(seen.get(s)! > 30, `${s}: ${seen.get(s)}`); assert.ok(seen.get('none')! > 170 && seen.get('none')! < 330, `${seen.get('none')}`); assert.equal(seen.size, 6);
});
test('a playstyle never moves a man: only his role does', () => { for (const s of FIVE) { const h = habitsOf('central midfielder', [], s, 'CM'), none = habitsOf('central midfielder'); for (const k of ['push', 'hold', 'drop', 'wide', 'late', 'across'] as const) assert.equal(h[k], none[k], `${s} ${k}`); assert.ok(mannerIn(s, 'CM').positions.includes('CM')); } });
test('he knows who is in front of him, and who is behind him only after a look over his shoulder', () => {
  const s = new Sight(), P = Array.from({ length: 22 }, (_, i) => ({ x: 50, y: 5 + i * 0.01, off: i > 3 })); Object.assign(P[0]!, { x: 50, y: 34 }); Object.assign(P[1]!, { x: 65, y: 34 }); Object.assign(P[2]!, { x: 38, y: 40 }); Object.assign(P[3]!, { x: 47, y: 35 });
  s.sees(0, P, 1, 0, SIGHT.front, 60, 10); assert.ok(s.knows(0, 1, 10) && s.knows(0, 3, 10), 'in front, and so near that he hears him'); assert.ok(!s.knows(0, 2, 10));
  s.glance(0, P, 1, 0, 30, 10.5); s.glance(0, P, 1, 0, 30, 11.5); assert.ok(s.knows(0, 2, 11.5)); assert.ok(!s.knows(0, 2, 11.5 + SIGHT.memory + 1.1), 'and he forgets it');
});
test('good vision looks more often and further, and never less than the one below him', () => { for (let v = 30; v < 95; v += 5) { assert.ok(glances(v + 5) >= glances(v)); assert.ok(reaches(v + 5) >= reaches(v)); } assert.ok(glances(85) > 2 * glances(55)); });
test('the first touch: the numbers of the plan, and composure only counts with a man on him', () => {
  for (const [skill, off, ready] of [[90, 0.4, 0.3], [70, 0.8, 0.6], [50, 1.4, 1]] as const) { const t = firstTouch(skill, 0); assert.ok(Math.abs(t.off - off) < 0.12, `${skill}: ${t.off}`); assert.ok(Math.abs(t.ready - ready) < 0.15, `${skill}: ${t.ready}`); assert.ok(!t.runs); }
  assert.ok(firstTouch(50, 1.6).runs && !firstTouch(85, 1.6).runs); assert.equal(nerves(40, 0), 0); assert.ok(nerves(50, 1) > nerves(66, 1) && nerves(90, 1) === 0);
});
test('who reads the game and knows him sees sooner that the other has gone', () => { assert.ok(noticing(1, 0.5) < noticing(0.6, 0) && noticing(0.6, 0) < noticing(0.2, -0.4)); });

/** the same midfielder in every match: only his playstyle is different */
function watch(style: Playstyle | undefined, n = 8, K: Tunables = TUNED) {
  const o = { pass: 0, fwd: 0, sides: 0, touches: 0, won: 0, ahead: 0, seen: 0, both: 0, high: 0, turns: 0 };
  for (let i = 0; i < n; i++) {
    const pos = slotsOf('4-4-2'), at = pos.flatMap((p, k) => (p === 'CM' || p === 'DM' ? [k] : [])), slot = at.at(-1)!, team = (k: string) => { const rng = createRng(`${k}/${i}`), squad = pos.map((p, j) => ({ ...makePlayer(rng, j + 1, p, 70, 2026), number: j + 1 })), s = teamSheet(k, pickLineup(squad, '4-4-2')!); for (const q of s.xi) { q.traits = []; delete q.style; } return s; };
    const home = team('h'), away = team('a'); if (style) home.xi[slot]!.style = style; home.tac = { ...home.tac, roles: pos.map((_, k) => (at.includes(k) ? 'central midfielder' : home.tac.roles?.[k])) as typeof home.tac.roles & object, duty: pos.map(() => 0) as typeof home.tac.duty & object };
    const m = createMatch({ home, away, seed: 977 * (i + 1), neutral: true }, K); let own = -1, f = m.ball.f, out = -1; const me = m.P[slot]!, two = at.map((k) => m.P[k]!);
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; }
      if (f && !m.ball.f && f.k === 'pass' && f.by > 10 && m.ball.own === slot) o.won++; f = m.ball.f;
      if (m.ball.own !== own) { own = m.ball.own; if (own === slot) o.touches++; } const t = m.turns[0]; if (t && t.out >= 0 && t.out !== out) o.turns++; out = t?.out ?? -1;
      if (!m.stopped() && own >= 0 && own < 11 && own !== slot && m.ball.x > 50) { o.seen++; if (me.x > m.ball.x + 4) o.ahead++; if (m.ball.x > 74) { o.high++; if (two.every((p) => p.x > m.ball.x - 4)) o.both++; } }
    }
    for (const e of m.rec) if (e.team === 0 && e.who === me.num && e.action === 'pass') { o.pass++; if (e.to![0] > e.from![0] + 5) o.fwd++; if (Math.abs(e.to![1] - e.from![1]) > 26) o.sides++; }
  }
  return { ...o, forward: (100 * o.fwd) / o.pass };
}
test('one role, five midfielders', () => {
  // how often he plays forward varies most from match to match, so those two play four times as many
  const [runner, carrier, passer, metronome, hunter] = FIVE.map((s) => watch(s, s === 'passer' || s === 'hunter' ? 32 : 8)) as [ReturnType<typeof watch>, ReturnType<typeof watch>, ReturnType<typeof watch>, ReturnType<typeof watch>, ReturnType<typeof watch>];
  assert.ok(passer.forward - hunter.forward > 5, `forward ${passer.forward} ${hunter.forward}`); assert.ok(passer.sides > 1.7 * hunter.sides, `sides ${passer.sides} ${hunter.sides}`); assert.ok(metronome.touches > 1.15 * (passer.touches / 4), `touches ${metronome.touches} ${passer.touches}`);
  assert.ok(runner.ahead / runner.seen > 1.2 * (carrier.ahead / carrier.seen), `ahead ${runner.ahead / runner.seen} ${carrier.ahead / carrier.seen}`); assert.ok(hunter.won > 1.1 * passer.won, `won ${hunter.won} ${passer.won}`);
});
test('two midfielders who are told the same take turns, and hardly ever go together', () => { const o = watch(undefined, 6), before = watch(undefined, 6, { ...TUNED, turns: 0 }); assert.ok(o.turns > 60, `${o.turns}`); assert.equal(before.turns, 0); assert.ok(o.both / o.high < 0.7 * (before.both / before.high), `${o.both} of ${o.high}, without ${before.both} of ${before.high}`); });
test('none of it with Harrow Bay settings', () => { const o = watch('metronome', 1, HARROW_BAY); assert.equal(o.turns, 0); });
