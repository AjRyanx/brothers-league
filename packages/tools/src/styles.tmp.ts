/* scratch: style round robin with plan overrides: node styles.tmp.ts [n] [json overrides] */
import { PRESETS, tacticsFor, type PresetId, type Tactics } from '@bl/engine';
import { playCases, type Case } from './effects.ts';
const n = Number(process.argv[2] ?? 40), over = JSON.parse(process.argv[3] ?? '{}') as Partial<Record<PresetId, Partial<Tactics>>>;
const ids = Object.keys(PRESETS) as PresetId[], tac = (p: PresetId): Partial<Tactics> => ({ ...tacticsFor(p), ...over[p] });
const cases = ids.flatMap((x) => ids.map((y): Case => ({ a: { tac: tac(x) }, b: { tac: tac(y) } })));
const start = performance.now(), res = await playCases(cases, n), N = ids.length, at = (i: number, j: number) => res[i * N + j]!;
const P = (i: number, j: number) => (at(i, j).win * 3 + at(i, j).draw + at(j, i).loss * 3 + at(j, i).draw) / 200;
const avg = ids.map((_, i) => ids.reduce((a, _x, j) => a + P(i, j), 0) / N), overall = avg.reduce((a, b) => a + b, 0) / N;
console.log(`n=${n}, overrides ${JSON.stringify(over)}, ${((performance.now() - start) / 1000).toFixed(0)} s`);
console.log(`${''.padEnd(16)}${ids.map((x) => x.slice(0, 9).padStart(10)).join('')}   average`);
ids.forEach((x, i) => console.log(`${x.padEnd(16)}${ids.map((_, j) => P(i, j).toFixed(2).padStart(10)).join('')}${avg[i]!.toFixed(2).padStart(10)}`));
console.log(`overall ${overall.toFixed(3)}, range ${Math.min(...avg).toFixed(2)} to ${Math.max(...avg).toFixed(2)} (spread ${(Math.max(...avg) - Math.min(...avg)).toFixed(2)})`);
// goals for/against and draws per style
const gf = ids.map((_, i) => ids.reduce((a, _x, j) => a + (at(i, j).goals + at(j, i).conceded) / 2, 0) / N), ga = ids.map((_, i) => ids.reduce((a, _x, j) => a + (at(i, j).conceded + at(j, i).goals) / 2, 0) / N), poss = ids.map((_, i) => ids.reduce((a, _x, j) => a + (at(i, j).possession + 100 - at(j, i).possession) / 2, 0) / N);
console.log(ids.map((x, i) => `${x}: GF ${gf[i]!.toFixed(2)} GA ${ga[i]!.toFixed(2)} poss ${poss[i]!.toFixed(0)}`).join(' | '));
