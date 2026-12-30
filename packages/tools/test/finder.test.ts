import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { type Job, NotLegal, type One, ours, playOne, STYLES } from '../src/finder-match.ts';
import { find } from '../src/finder-run.ts';
import { changed, fileOf, type Found, type Genes, mean, plain, Search } from '../src/finder-search.ts';
import { plainly } from '../src/finder-words.ts';

/** Football with a known answer: a match is worth `truth` goals, and as much luck as a real one. Time is counted in matches. */
function pretend(truth: (g: Genes) => number, total: number, seed: string): { found: Found; search: Search } {
  const luck = createRng(`luck ${seed}`), search = new Search({ seconds: 1, seed: 0, rng: createRng(seed) });
  const play = (j: Job): One[] => Array.from({ length: j.n }, (_, i) => { const v = j.tactic ? truth(JSON.parse(j.tactic)) : j.gap * 0.1, x = v + luck.normal(0, 1.35), g = Math.round(x + luck.normal(0, 1.5)); return { xf: 1.5 + x / 2, xa: 1.5 - x / 2, gf: Math.max(0, g), ga: Math.max(0, -g), energy: 65, style: (j.from + i) % STYLES.length }; });
  // eight matches at a time, as on a real computer, so that results come back late
  const under: { id: number; job: Job }[] = [];
  for (;;) { const t = search.next(search.matches / total); if (t) under.push(t); if (!t && !under.length) break; if (!t || under.length >= 8) { const o = under.shift()!; search.done(o.id, play(o.job)); } }
  return { found: search.result(1), search };
}
const told = (g: Genes) => g.instructions as Record<string, unknown>;

test('every tactic it makes up is one the game accepts', () => {
  const rng = createRng('legal'), s = new Search({ seconds: 1, seed: 0, rng });
  for (let i = 0; i < 250; i++) ours(createRng(`team ${i % 5}`), s.next(0)!.job.tactic!, 70);
  let g = plain('4-3-3'); for (let i = 0; i < 250; i++) { g = changed(g, rng, 2); ours(createRng(`team ${i % 5}`), fileOf(g), 70); }
  assert.throws(() => ours(rng, fileOf(g).replace('"tempo":', '"speed":'), 70), NotLegal);
  assert.throws(() => ours(rng, '{"format":"x"}', 70), /This is not a tactic file/); assert.throws(() => ours(rng, 'hello', 70), /not valid JSON/);
});
test('it finds a hidden trick that needs two settings together, and names it', () => {
  // each alone is a little bad; together they win
  const truth = (g: Genes) => { const x = told(g), a = x.press === 0, b = x.line === 2; return (a && b ? 0.9 : a || b ? -0.1 : 0) + (x.crossKind === 'low' ? 0.25 : 0) - (x.tempo === 2 ? 0.2 : 0); };
  let hit = 0; const runs = ['a', 'b', 'c', 'd'].map((s) => pretend(truth, 5000, s).found);
  for (const f of runs) { const best = f.winners[0]!; if (truth(best.file) >= 0.9) hit++; }
  assert.ok(hit >= 3, `${hit} of 4`);
  const f = runs.find((r) => truth(r.winners[0]!.file) >= 0.9)!;
  assert.match(f.winners[0]!.verdict, /Broken|Overpowered/);
  assert.ok(f.parts.slice(0, 3).some((p) => p.what === 'press=0' || p.what === 'line=2'), JSON.stringify(f.parts));
});
test('where no tactic is better, it calls nothing overpowered', () => {
  for (const s of ['a', 'b', 'c', 'd', 'e']) for (const w of pretend(() => 0, 2500, s).found.winners) { assert.doesNotMatch(w.verdict, /Broken|Overpowered|Strong/); assert.ok(Math.abs(mean(w.proof)) < 0.5); }
});
test('a slow computer still gets a real proof', () => {
  const { found } = pretend(() => 0, 200, 'slow');
  assert.equal(found.winners.length, 1); assert.ok(found.winners[0]!.proof.n >= 96); assert.ok(found.better.n >= 72);
});
test('the same match number is the same match, and a real search runs through', async () => {
  const text = readFileSync(new URL('../../../tactics/ancelotti-2024-a.tactic.json', import.meta.url), 'utf8');
  assert.deepEqual(playOne(text, 7, 0), playOne(text, 7, 0));
  const f = await find([async (j) => Array.from({ length: j.n }, (_, i) => ({ xf: 1, xa: 1, gf: 1, ga: 1, energy: 60, style: i }))], { seconds: 0.5, seed: 0, rng: createRng('x') });
  assert.ok(f.matches > 0 && f.winners.length);
});
test('it speaks the words of the game', () => {
  assert.equal(plainly('press=2'), 'How hard you press: Hunt'); assert.equal(plainly('set cor=near'), 'Your corners: Near post'); assert.match(plainly('idea: overlap'), /Overlap/);
});
