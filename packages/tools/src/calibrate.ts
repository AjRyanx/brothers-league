/**
 * Compares the match engine with the Premier League (`premier.ts`). The win rates of better teams are the plan's own (Match Engine Model, section 9).
 * npm run calibrate                          2,000 matches a row
 * npm run calibrate -- 500 skillSpread=0.2   500 a row, trying another value without saving it
 * Add `sample` for Harrow Bay's sample teams, `level=60` for another standard of football.
 */
import { HARROW_BAY, TUNED, type Tunables, type PresetId, PRESETS, tacticsFor } from '@bl/engine';
import { playRows, type Row } from './batch.ts';
import { usual } from './premier.ts';

const args = process.argv.slice(2), n = Number(args.find((a) => /^\d+$/.test(a)) ?? 2000), only = args.find((a) => a.startsWith('only='))?.slice(5);
const tunables: Record<string, number | boolean> = { ...(args.includes('original') ? HARROW_BAY : TUNED) };
for (const a of args) {
  const [k, v] = a.split('=');
  if (!v || k === 'only' || k === 'level') continue;
  if (!(k! in tunables)) throw new Error(`There is no setting called ${k}`);
  tunables[k!] = v === 'true' ? true : v === 'false' ? false : Number(v);
}
const real = !args.includes('sample'), level = Number(args.find((a) => a.startsWith('level='))?.slice(6) ?? (real ? 70 : 50));
const row = (name: string, x: Partial<Row> = {}): Row => ({ name, a: {}, b: {}, strengthA: level, strengthB: level, venue: 'neutral', real, ...x });
const main: Row[] = [row('equal, at home', { venue: 'home' }), ...[0, 5, 10, 20].map((g) => row(`better by ${g}`, { strengthA: level + g / 2, strengthB: level - g / 2 }))];
const styles: Row[] = (Object.keys(PRESETS) as PresetId[]).map((k) => row(`${k} v balanced`, { a: tacticsFor(k), b: tacticsFor('balanced') }));
const rows = only === 'main' ? main : only === 'styles' ? styles : [...main, ...styles];
const start = performance.now(), out = await playRows(rows, n, tunables as unknown as Tunables), sum = (r: number) => out[r]!;
const f = (v: number, d = 2) => v.toFixed(d).padStart(6), pc = (v: number, of: number) => `${((100 * v) / of).toFixed(1)}`.padStart(5);
let bad = 0;
const check = (name: string, value: number, target: number, slack: number, d = 2) => {
  const ok = Math.abs(value - target) <= slack; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'MISS'} ${name.padEnd(34)}${f(value, d)}   target ${target.toFixed(d)}`);
};
if (only !== 'styles') {
  const r = sum(0), t = 2 * r.n, s = (k: keyof typeof r.a) => (r.a[k] + r.b[k]) / t, tenth = (v: number) => v * 0.1;
  check('goals per team', (r.goals[0] + r.goals[1]) / t, usual('goals') / 2, usual('goals') / 20);
  for (const [k, name, v] of [['sh', 'shots per team', usual('shots') / 2], ['on', 'on target per team', usual('onTarget') / 2], ['foul', 'fouls per team', usual('fouls') / 2]] as const) check(name, s(k), v, tenth(v));
  check('pass completion', (100 * (r.a.ok + r.b.ok)) / (r.a.pas + r.b.pas), usual('completed'), 3, 1);
  for (const [k, name, v] of [['yel', 'yellow cards per match', usual('yellows')], ['red', 'red cards per match', usual('reds')], ['off', 'offsides per match', usual('offsides')], ['cor', 'corners per match', usual('corners')]] as const) check(name, 2 * s(k), v, Math.max(tenth(v), 0.03));
  check('penalties per match', r.pens / r.n, usual('penalties'), 0.03);
  for (const [name, v, target] of [['home win %', r.w, usual('homeWins')], ['draw %', r.d, usual('draws')], ['away win %', r.l, usual('awayWins')]] as const) check(name, (100 * v) / r.n, target, 3, 1);
  for (const [i, w, d] of [[1, 36, 28], [2, 47, 27], [3, 58, 24], [4, 76, 16]] as const) { check(`${rows[i]!.name}: win %`, (100 * sum(i).w) / sum(i).n, w, 3, 1); check(`${rows[i]!.name}: draw %`, (100 * sum(i).d) / sum(i).n, d, 3, 1); }
}
console.log('\nrow                     win  draw  loss |  goals        | shots        | offsides     | pass% |  poss | energy');
rows.forEach((x, i) => { const r = sum(i), k = r.n; console.log(`${x.name.padEnd(22)}${pc(r.w, k)} ${pc(r.d, k)} ${pc(r.l, k)} |${f(r.goals[0] / k)}${f(r.goals[1] / k)} |${f(r.a.sh / k, 1)}${f(r.b.sh / k, 1)} |${f(r.a.off / k, 1)}${f(r.b.off / k, 1)} | ${pc(r.a.ok, r.a.pas)} | ${pc(r.a.pos, r.a.pos + r.b.pos)} |${f(r.cond / k, 1)}`); });
console.log(`\n${n} matches a row (win rates are accurate to about ${(196 * Math.sqrt(0.25 / n)).toFixed(1)} points). ${(out.reduce((s, r) => s + r.ms, 0) / (n * rows.length)).toFixed(0)} ms a match, ${((performance.now() - start) / 1000).toFixed(0)} s in all. ${bad} missed.`);
