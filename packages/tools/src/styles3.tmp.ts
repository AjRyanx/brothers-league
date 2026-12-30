/* scratch: test preset plan variants against baseline field: node styles3.tmp.ts [n] '<json array of {name, preset, over}>' */
import { PRESETS, tacticsFor, type PresetId, type Tactics } from '@bl/engine';
import { playCases, type Case } from './effects.ts';
const n = Number(process.argv[2] ?? 20), cands = JSON.parse(process.argv[3] ?? '[]') as { name: string; preset: PresetId; over: Partial<Tactics> }[];
const ids = Object.keys(PRESETS) as PresetId[];
const BASE: Record<string, number> = { possession: 1.58, 'counter-attack': 1.41, 'high press': 1.29, balanced: 1.50, 'low block': 1.31, gegenpress: 1.22 };
const cases: Case[] = [];
for (const c of cands) for (const y of ids) {
  const cand = { ...tacticsFor(c.preset), ...c.over };
  cases.push({ a: { tac: cand }, b: { tac: tacticsFor(y) as Tactics } });
  cases.push({ a: { tac: tacticsFor(y) as Tactics }, b: { tac: cand } });
}
const start = performance.now(), res = await playCases(cases, n);
let k = 0;
for (const c of cands) {
  let pts = 0, gf = 0, ga = 0, pos = 0;
  for (const y of ids) {
    const x = res[k++]!, z = res[k++]!;
    pts += 3 * x.win + x.draw + 3 * z.loss + z.draw;
    gf += x.goals + z.conceded; ga += x.conceded + z.goals; pos += x.possession + 100 - z.possession;
  }
  const avg = pts / (ids.length * 200);
  console.log(`${c.name.padEnd(14)} avg vs baseline field ${avg.toFixed(3)} (baseline ${BASE[c.preset]!.toFixed(2)}, change ${(avg - BASE[c.preset]!).toFixed(3)}) GF ${(gf / (ids.length * 2)).toFixed(2)} GA ${(ga / (ids.length * 2)).toFixed(2)} poss ${(pos / (ids.length * 2)).toFixed(0)}`);
}
console.log(`${((performance.now() - start) / 1000).toFixed(0)} s, n=${n}`);
