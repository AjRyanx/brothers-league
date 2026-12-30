/** Every Position, step 7: managers choose the man, his role and the one beside him together, and nobody is all one kind. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assignBoth, assistantSheet, type Club, edgeIn, himself, jobsOf, likely, lineOf, likesKind, makeWorld, partnerIn, pickLineup, PRESETS, type PresetId, rolesFor, ROTATION, type Season, slotsOf, startSeason, STYLES_OF, stylesFor, teamwork, together } from '../src/index.ts';
import { createRng, type Playstyle, PLAYSTYLES, POSITIONS, type Position } from '@bl/shared';

const seasons = ['one', 'two', 'three'].flatMap((seed) => { const w = makeWorld(createRng(seed), seed); return [startSeason(w, 1), startSeason(w, 2)]; });
const teams = seasons.flatMap((s) => [...s.clubs.values()].map((c): [Season, Club] => [s, c]));

test('AI teams use every playstyle, and no position is all one kind', () => {
  const by = new Map<string, Map<string, number>>();
  for (const [s, c] of teams) { const sys = s.bosses.get(c.id)!.system, slots = slotsOf(sys.formIn ?? sys.form); pickLineup(c.squad, sys, edgeIn(s, c))!.xi.forEach((p, i) => { if (!p.style) return; const line = lineOf(slots[i]!), m = by.get(line) ?? by.set(line, new Map()).get(line)!; m.set(p.style, (m.get(p.style) ?? 0) + 1); }); }
  const used = new Set([...by.values()].flatMap((m) => [...m.keys()]));
  assert.deepEqual(PLAYSTYLES.filter((p) => !used.has(p)), []);
  for (const [line, m] of by) { const all = [...m.values()].reduce((a, b) => a + b, 0), top = Math.max(...m.values()) / all; assert.ok(top < 0.6, `${line}: ${Math.round(top * 100)}% are the same kind`); assert.ok(m.size >= 3, line); }
});
test('every playstyle is itself in a role its position has', () => {
  for (const [style, list] of Object.entries(STYLES_OF) as [Playstyle, (typeof STYLES_OF)[Playstyle]][]) for (const m of list) for (const pos of m.positions) { /* a worker on the wing is the same in every role */ if (style === 'worker' && lineOf(pos) === 'wide') continue; assert.ok(m.role, `${style} at ${pos}`); assert.ok(rolesFor(pos, true).includes(m.role!), `${style} at ${pos}: ${m.role}`); }
});
test('every way of playing wants somebody in every line, and only kinds that exist there', () => {
  for (const id of Object.keys(PRESETS) as PresetId[]) for (const pos of POSITIONS) assert.ok(stylesFor(pos).some((s) => likesKind(id, { position: pos, style: s }) > 0), `${id} at ${pos}`);
  assert.equal(likesKind('possession', { position: 'CM', style: 'creator' }), 0);
});
test('who goes well with whom is the same from both sides, and a full-back looks at his own wing', () => {
  const at = (position: Position, style: Playstyle) => ({ position, style });
  assert.equal(together(at('CB', 'stopper'), at('CB', 'reader'))!.v, together(at('CB', 'reader'), at('CB', 'stopper'))!.v);
  assert.ok(together(at('CB', 'stopper'), at('CB', 'stopper'))!.v < 0);
  assert.ok(together(at('LB', 'runner'), at('LW', 'cutter'))!.v > 0);
  assert.equal(together(at('LB', 'runner'), at('RW', 'cutter')), undefined);
  assert.equal(partnerIn({ id: 1, ...at('AM', 'runner') }, [{ id: 2, ...at('ST', 'speedster') }, { id: 3, ...at('ST', 'link player') }])!.man.id, 3);
  // every man in the table is one his line can have
  for (const a of POSITIONS) for (const b of POSITIONS) for (const x of PLAYSTYLES) for (const y of PLAYSTYLES) if (together(at(a, x), at(b, y))) assert.ok(stylesFor(a).includes(x) && stylesFor(b).includes(y));
});
test('the assistant looks at the man beside him, and never gives much of the rating away for it', () => {
  const was = { pair: ROTATION.pair, himself: ROTATION.himself }, look = () => { let pairs = 0, own = 0, level = 0, styled = 0; for (const [s, c] of teams.slice(0, 80)) { const x = assistantSheet(s, c.id), men = x.xi.map((id) => c.squad.find((p) => p.id === id)!), slots = slotsOf(x.formIn); pairs += teamwork(men, slots); men.forEach((p, i) => { level += p.ability; if (p.style) { styled++; if (himself(slots[i]!, p.style, x.rolesIn[i])) own++; } }); } return { pairs: pairs / 80, own: own / styled, level: level / 880 }; };
  try {
    const now = look(); Object.assign(ROTATION, { pair: 0, himself: 0 }); const before = look();
    console.log(before, now);
    assert.ok(now.pairs > before.pairs, `${before.pairs} to ${now.pairs}`);
    assert.ok(before.level - now.level < 0.3, `${before.level} to ${now.level}`);
    assert.ok(now.own > 0.5, `${now.own}`);
  } finally { Object.assign(ROTATION, was); }
});
test('the likely eleven leaves out the man somebody would replace', () => { const [s, c] = teams[0]!, all = likely(c, s), one = all.find((p) => p.position === 'CB')!; assert.ok(!likely(c, s, one.id).some((p) => p.id === one.id)); void assignBoth; void jobsOf; });
