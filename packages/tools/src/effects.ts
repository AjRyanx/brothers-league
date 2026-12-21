/** Does each setting do what the plan says? Every instruction against its own measure. npm run effects -- [matches] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type Ask, type Measures, measure, measurePlayer, playMatch, PRESETS, type PresetId, tacticsFor, type RoleId, type Tactics, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from './teams.ts';

const base = tacticsFor('balanced', '4-4-2');
export interface Side_ { tac?: Partial<Tactics>; level?: number; ask?: [slot: number, Ask]; role?: [slot: number, RoleId, number?]; energy?: number; fam?: number; shift?: Record<string, number> }
export interface Case { a: Side_; b?: Side_ }
export type Mean = Measures & { win: number; draw: number; loss: number } & Record<`p${string}`, number>;
function sheet(name: string, x: Side_) {
  const s = realTeam(createRng(name), x.level ?? 70, { ...base, ...x.tac });
  if (x.role) { const roles: (RoleId | undefined)[] = [], duty: number[] = []; roles[x.role[0]] = x.role[1]; duty[x.role[0]] = x.role[2] ?? 0; s.tac.roles = roles; s.tac.duty = duty; }
  if (x.ask) s.xi[x.ask[0]]!.ask = [x.ask[1]];
  if (x.fam !== undefined) s.fam = x.fam;
  for (const p of s.xi) { if (x.energy) p.cond = x.energy; for (const [k, v] of Object.entries(x.shift ?? {})) p.s[k as 'pac'] = Math.max(5, Math.min(99, p.s[k as 'pac'] + v)); }
  return s;
}
/** `setting=value` arguments try other balance numbers without saving them */
export function trial(args = process.argv.slice(2)): Tunables {
  const K: Record<string, number | boolean> = { ...TUNED };
  for (const a of args) { const [k, v] = a.split('='); if (!v) continue; if (!(k! in K)) throw new Error(`There is no setting called ${k}`); K[k!] = v === 'true' ? true : v === 'false' ? false : Number(v); }
  return K as unknown as Tunables;
}
function run(c: Case, from: number, to: number, K: Tunables): Record<string, number> {
  const sum: Record<string, number> = {}, add = (k: string, v: number) => (sum[k] = (sum[k] ?? 0) + v);
  for (let i = from; i < to; i++) {
    const a = sheet(`e/${i}/a`, c.a), b = sheet(`e/${i}/b`, c.b ?? {}), swap = i % 2 === 1;
    const m = playMatch({ home: swap ? b : a, away: swap ? a : b, seed: 7919 * (i + 1), neutral: true }, K), t = swap ? 1 : 0, x = measure(m, t);
    for (const [k, v] of Object.entries(x)) add(k, v);
    add(x.goals > x.conceded ? 'win' : x.goals < x.conceded ? 'loss' : 'draw', 100);
    const slot = c.a.ask?.[0] ?? c.a.role?.[0];
    if (slot !== undefined) for (const [k, v] of Object.entries(measurePlayer(m, t, a.xi[slot]!.num))) add(`p${k}`, v);
  }
  return sum;
}
if (!isMainThread) parentPort!.on('message', ({ id, c, from, to, K }: { id: number; c: Case; from: number; to: number; K: Tunables }) => parentPort!.postMessage({ id, sum: run(c, from, to, K) }));
export async function playCases(cases: Case[], n: number, K: Tunables = trial()): Promise<Mean[]> {
  const jobs = cases.flatMap((c, id) => Array.from({ length: Math.ceil(n / 25) }, (_, k) => ({ id, c, K, from: k * 25, to: Math.min(n, (k + 1) * 25) }))), out: Record<string, number>[] = cases.map(() => ({}));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)), send = () => { const j = jobs[next++]; if (j) w.postMessage(j); else { void w.terminate(); done(); } };
    w.on('error', fail);
    w.on('message', ({ id, sum }: { id: number; sum: Record<string, number> }) => { for (const [k, v] of Object.entries(sum)) out[id]![k] = (out[id]![k] ?? 0) + v / n; send(); });
    send();
  })));
  return out.map((o) => ({ win: 0, draw: 0, loss: 0, ...o }) as unknown as Mean);
}
if (isMainThread && process.argv[1]?.endsWith('effects.ts')) {
  const n = Number(process.argv[2] ?? 200), start = performance.now();
  const T = (tac: Partial<Tactics>): Case => ({ a: { tac } }), ask = (slot: number, a: Ask): Case => ({ a: { ask: [slot, a] } });
  // [setting, low case, high case, what must rise from the first to the second]
  const pairs: [string, Case, Case, (m: Mean) => number, string][] = [
    ['mentality: more shots', T({ ment: -1 }), T({ ment: 1 }), (m) => m.shots, 'shots'], ['mentality: more conceded', T({ ment: -1 }), T({ ment: 1 }), (m) => m.conceded, 'conceded'],
    ['width: wide receptions', T({ width: 0 }), T({ width: 2 }), (m) => m.wideReceptions, '%'], ['width: metres', T({ width: 0 }), T({ width: 2 }), (m) => m.width, 'm'],
    ['tempo: passes a minute', T({ tempo: 0 }), T({ tempo: 2 }), (m) => m.passesPerMinute, '/min'], ['tempo: tires players', T({ tempo: 0 }), T({ tempo: 2 }), (m) => -m.energy, '-energy'], ['tempo: loses accuracy', T({ tempo: 0 }), T({ tempo: 2 }), (m) => -m.completion, '-%'],
    ['passing: length', T({ pass: 0 }), T({ pass: 2 }), (m) => m.passLength, 'm'], ['passing: accuracy cost', T({ pass: 0 }), T({ pass: 2 }), (m) => -m.completion, '-%'],
    ['pressing: high pressures', T({ press: 0 }), T({ press: 2 }), (m) => m.highPressures, ''], ['pressing: high regains', T({ press: 0 }), T({ press: 2 }), (m) => m.highRegains, ''], ['pressing: tires players', T({ press: 0 }), T({ press: 2 }), (m) => -m.energy, '-energy'],
    ['line: height', T({ line: 0 }), T({ line: 2 }), (m) => m.line, 'm'], ['compactness: shorter team', T({ compact: 0 }), T({ compact: 2 }), (m) => -m.length, '-m'], ['compactness: smaller gap', T({ compact: 0 }), T({ compact: 2 }), (m) => -m.gap, '-m'],
    ['on winning it: fast breaks', T({ win: 'keep' }), T({ win: 'counter' }), (m) => m.fastBreaks, ''], ['on losing it: quick regains', T({ lose: 'regroup' }), T({ lose: 'press' }), (m) => m.quickRegains, ''],
    ['corner to the edge: shots from', T({ cor: 'keeper' }), T({ cor: 'edge' }), (m) => m.setPieceRange, 'm'],
    ['shoot more: shots', ask(9, 'shoot less'), ask(9, 'shoot more'), (m) => m.pshots!, ''], ['take risks: forward passes', ask(6, 'simple'), ask(6, 'risk'), (m) => m.pforward!, ''], ['take risks: accuracy cost', ask(6, 'simple'), ask(6, 'risk'), (m) => -(m.pcompleted! / m.ppasses!) * 100, '-%'],
    ['stay wide: distance from the middle', ask(5, 'inside'), ask(5, 'wide'), (m) => m.pwide! / m.ptouches!, 'm'], ['get forward: height', ask(6, 'hold'), ask(6, 'forward'), (m) => m.pheight! / m.ptouches!, 'm'],
    ['tackle hard: share won', ask(2, 'feet'), ask(2, 'hard'), (m) => (100 * m.pwon!) / m.ptackles!, '%'], ['tackle hard: fouls', ask(2, 'feet'), ask(2, 'hard'), (m) => m.pfouls!, ''],
    ['weak build-up under a high press', { a: { tac: { press: 2 } }, b: { tac: { pass: 0 }, shift: { pas: 15, vis: 15, tec: 15 } } }, { a: { tac: { press: 2 } }, b: { tac: { pass: 0 }, shift: { pas: -15, vis: -15, tec: -15 } } }, (m) => m.highRegains, 'regains'],
    ['high line against fast forwards', { a: { tac: { line: 2 } }, b: { shift: { pac: -15 } } }, { a: { tac: { line: 2 } }, b: { shift: { pac: 15 } } }, (m) => m.conceded, 'conceded'],
    ['tired team pressing', { a: { tac: { press: 2 }, energy: 55 } }, { a: { tac: { press: 2 }, energy: 100 } }, (m) => m.highRegains, 'regains'], ['well-trained team', { a: { fam: 20 } }, { a: { fam: 95 } }, (m) => 3 + m.xg - m.xgAgainst, 'chances for less against, plus 3'],
  ];
  const out = await playCases(pairs.flatMap((p) => [p[1], p[2]]), n);
  let bad = 0;
  // pass completion must move a whole point, everything else by 2%
  pairs.forEach(([name, , , f, unit], i) => { const lo = f(out[2 * i]!), hi = f(out[2 * i + 1]!), ok = hi > lo + (unit === '-%' ? 1 : Math.abs(lo) * 0.02); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${name.padEnd(38)}${lo.toFixed(2).padStart(9)} -> ${hi.toFixed(2).padStart(8)} ${unit}`); });
  const ids = Object.keys(PRESETS) as PresetId[], duels = ids.flatMap((x) => ids.map((y): Case => ({ a: { tac: tacticsFor(x) }, b: { tac: tacticsFor(y) } }))), res = await playCases(duels, n);
  console.log(`\npoints per match, row against column\n${''.padEnd(16)}${ids.map((x) => x.slice(0, 9).padStart(10)).join('')}   average   goals  shots  pass%  poss%  offs  set goals`);
  ids.forEach((x, i) => { const r = ids.map((_, j) => res[i * 5 + j]!), pts = r.map((m) => (m.win * 3 + m.draw) / 100), avg = (f: (m: Mean) => number) => r.reduce((a, m) => a + f(m), 0) / 5; console.log(`${x.padEnd(16)}${pts.map((p) => p.toFixed(2).padStart(10)).join('')}${(pts.reduce((a, b) => a + b, 0) / 5).toFixed(2).padStart(10)}${avg((m) => m.goals).toFixed(2).padStart(8)}${avg((m) => m.shots).toFixed(1).padStart(7)}${avg((m) => m.completion).toFixed(0).padStart(7)}${avg((m) => m.possession).toFixed(0).padStart(7)}${avg((m) => m.offsides).toFixed(1).padStart(6)}${((100 * avg((m) => m.setPieceGoals)) / avg((m) => m.goals)).toFixed(0).padStart(9)}%`); });
  const averages = ids.map((_, i) => ids.reduce((a, _x, j) => a + (res[i * 5 + j]!.win * 3 + res[i * 5 + j]!.draw) / 500, 0)), spread = Math.min(...averages) >= 1 && Math.max(...averages) <= 1.8;
  if (!spread) bad++;
  console.log(`${spread ? 'ok  ' : 'MISS'} no preset is best or worst everywhere: averages ${Math.min(...averages).toFixed(2)} to ${Math.max(...averages).toFixed(2)}, wanted 1.00 to 1.80`);
  console.log(`\n${n} matches each, ${((performance.now() - start) / 1000).toFixed(0)} s, ${bad} settings without the promised effect.`);
  if (bad) process.exitCode = 1;
}
