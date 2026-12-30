/** Wing Play, step 4: what kind of wide man somebody is. `npm run people -- 32 RM` shows all of them side by side. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng, type Player, type Playstyle, PLAYSTYLES, type Position } from '@bl/shared';
import { assignRoles, habitsOf, inConditions, makePlayer, mannerIn, mannerOf, pickLineup, PRESETS, repeats, slotsOf, STYLES_OF, stylesFor } from '../src/index.ts';

const SEVEN: Playstyle[] = ['speedster', 'worker', 'runner', 'crosser', 'creator', 'trickster', 'cutter'], WIDE: Position[] = ['RM', 'LM', 'RW', 'LW'], rng = createRng('wide men');
const men: Player[] = Array.from({ length: 1200 }, (_, i) => makePlayer(rng, i, WIDE[i % 4]!, 48 + (i % 35), 2026));
test('all seven exist, none is everywhere, and about every third man is none of them', () => {
  for (const pos of WIDE) assert.deepEqual([...stylesFor(pos)].sort(), [...SEVEN].sort());
  const share = (s?: Playstyle) => men.filter((p) => p.style === s).length / men.length; for (const s of SEVEN) assert.ok(share(s) > 0.04 && share(s) < 0.2, `${s} ${share(s)}`); assert.ok(share() > 0.2 && share() < 0.42, `${share()}`);
});
test('it fits what he is good at, his foot and what he likes, and the same man always gets the same', () => {
  const mean = (l: Player[], k: keyof Player['attributes']) => l.reduce((a, p) => a + p.attributes[k] - p.ability, 0) / l.length, of = (s: Playstyle) => men.filter((p) => p.style === s);
  for (const [s, k] of [['speedster', 'pace'], ['worker', 'workRate'], ['runner', 'finishing'], ['crosser', 'crossing'], ['creator', 'vision'], ['trickster', 'dribbling'], ['cutter', 'shooting']] as const) assert.ok(mean(of(s), k) > mean(men, k) + 1.5, `${s} ${k}`);
  for (const p of men) if (p.style) { if (p.style === 'cutter') assert.notEqual(p.foot, p.position.startsWith('L') ? 'left' : 'right'); for (const t of p.traits) assert.ok(!repeats(p.style, t, p.position) && !mannerIn(p.style, p.position).never?.includes(t), `${p.style} ${t}`); }
  const p = men[5]!; assert.deepEqual(mannerOf(p), mannerOf(p));
});
test('one word, one man in every line: each does it in his own way, and where it means nothing he stays himself', () => {
  for (const s of PLAYSTYLES) for (const k of STYLES_OF[s]) for (const pos of k.positions) assert.equal(mannerIn(s, pos), k);
  assert.equal(habitsOf('winger', [], 'speedster').knock, 1); assert.equal(habitsOf('poacher', [], 'speedster').knock, 0); assert.equal(habitsOf('hold shape', [], 'speedster', 'RW').knock, 1); assert.equal(habitsOf('winger', [], 'powerhouse').keep, STYLES_OF.powerhouse[0].habits.keep);
});
test('it says nothing about how good he is', () => { const p = men.find((m) => m.style === 'trickster')!; assert.deepEqual(inConditions(p, 0).s, inConditions({ ...p, style: undefined } as never, 0).s); });
test('the assistant gives him the role in which he is himself, when he is about as good in it', () => {
  const squad = slotsOf('4-3-3').map((pos, i) => ({ ...makePlayer(createRng(`xi/${i}`), i + 1, pos, 70, 2026), number: i + 1 })), even = squad.map((p) => ({ ...p, style: undefined, attributes: { ...p.attributes, ...(/W$/.test(p.position) && Object.fromEntries(Object.keys(p.attributes).map((k) => [k, 70]))) } })) as Player[];
  const at = slotsOf('4-3-3').indexOf('RW'), role = (style: Playstyle) => { const xi = pickLineup(even.map((p) => (p.position === 'RW' ? { ...p, style } : p)), '4-3-3')!.xi; assert.equal(xi[at]!.position, 'RW'); return assignRoles(xi, '4-3-3', PRESETS.balanced.plan).roles[at]; };
  assert.equal(role('cutter'), 'inside forward'); assert.equal(role('crosser'), 'winger');
});
