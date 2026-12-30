/** Wing play, step 3: what a man likes to do with the ball at his feet, and how good his other foot is. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL_TRAITS, createRng, type Position, type Trait } from '@bl/shared';
import { feetOf, forMatch, habitsOf, inConditions, makePlayer, makeWorld, mannerIn, NEUTRAL, ownSkills, repeats, SHIFT, TRAITS } from '../src/index.ts';

const men = makeWorld(createRng('feet'), 'feet').clubs.flatMap((c) => c.squad), wide = (p: { position: Position }) => /^[LR][WM]$/.test(p.position), side = (p: { position: Position }) => (p.position.startsWith('L') ? 'left' : 'right');
test('everybody has a weaker foot from one to five, and all five exist', () => {
  for (const p of men) assert.ok(p.weak! >= 1 && p.weak! <= 5 && Number.isInteger(p.weak)); const n = [1, 2, 3, 4, 5].map((w) => men.filter((p) => p.weak === w && p.foot !== 'both').length);
  assert.ok(n.every((x) => x > 5) && n[2]! > n[4]! && n[1]! > n[0]!, `${n}`); for (const p of men) if (p.foot === 'both') assert.equal(p.weak, 5);
});
test('about every third wide man plays on the side of his other foot, and hardly any full-back', () => {
  const share = (l: typeof men) => l.filter((p) => p.foot !== 'both' && p.foot !== side(p)).length / l.length; const w = share(men.filter(wide)), b = share(men.filter((p) => /^[LR]B$/.test(p.position))); assert.ok(w > 0.27 && w < 0.52, `${w}`); assert.ok(b < 0.22, `${b}`);
});
test('traits fit the man: his position, his foot, no opposites, nothing twice and three at most', () => {
  const both = (p: { traits: Trait[] }, a: Trait, b: Trait) => p.traits.includes(a) && p.traits.includes(b);
  for (const p of men) {
    assert.ok(p.traits.length <= 3 && new Set(p.traits).size === p.traits.length); for (const t of p.traits) { assert.ok(TRAITS[t].positions.includes(p.position), `${p.position} ${t}`); if (p.style) assert.ok(!repeats(p.style, t, p.position) && !mannerIn(p.style, p.position).never?.includes(t), `${p.style} ${t}`); }
    if (p.traits.includes('cuts inside')) assert.notEqual(p.foot, side(p)); if (p.traits.includes('avoids his weaker foot')) assert.ok(p.weak! < 3);
    assert.ok(!both(p, 'cuts inside', 'goes outside') && !both(p, 'crosses early', 'goes outside') && (p.position === 'ST' || !both(p, 'curls it', 'hits it hard')) && !both(p, 'plays short passes', 'looks for the killer pass'));
  }
  assert.ok(men.filter(wide).every((p) => p.traits.length > 0 || p.style)); for (const t of BALL_TRAITS) assert.ok(men.some((p) => p.traits.includes(t)), t);
});
test('the same man always gets the same ones, and they say nothing about how good he is', () => {
  const p = makePlayer(createRng('one'), 7, 'RW', 70, 2026), { weak, ...rest } = p, bare = { ...rest, traits: p.traits.filter((t) => !(BALL_TRAITS as readonly string[]).includes(t) && !['curls it', 'hits it hard'].includes(t)) };
  assert.deepEqual(feetOf(bare), { weak, traits: p.traits }); const q = inConditions(p, SHIFT.ordinary); assert.equal(q.weak, weak); assert.deepEqual(q.s, forMatch({ ...p, traits: [], weak: 1 }).s); assert.deepEqual(q.own, ownSkills(p.attributes));
  // and never where he stands
  for (const t of BALL_TRAITS) { const h = habitsOf(undefined, [t]); for (const k of ['push', 'hold', 'drop', 'wide', 'late', 'across'] as const) assert.equal(h[k], NEUTRAL[k]); }
});
