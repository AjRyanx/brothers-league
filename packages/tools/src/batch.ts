/** Plays many matches at once, one worker thread per processor core. Results never depend on the number of cores. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { playMatch, type Tactics, type TeamStats, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam, sampleTeam } from './teams.ts';

export interface Row { name: string; a: Partial<Tactics>; b: Partial<Tactics>; strengthA: number; strengthB: number; /** home: A is always at home. neutral: nobody is. */ venue: 'home' | 'neutral'; /** generated players instead of Harrow Bay's sample teams */ real?: boolean }
export interface Totals { n: number; w: number; d: number; l: number; goals: [number, number]; pens: number; cond: number; a: TeamStats; b: TeamStats; ms: number }
interface Job { id: number; row: Row; from: number; to: number; tunables: Tunables }

const blank = (): TeamStats => ({ sh: 0, on: 0, xg: 0, pas: 0, ok: 0, pos: 0, cor: 0, foul: 0, yel: 0, red: 0, off: 0, tack: 0 });
const empty = (): Totals => ({ n: 0, w: 0, d: 0, l: 0, goals: [0, 0], pens: 0, cond: 0, a: blank(), b: blank(), ms: 0 });
const addStats = (x: TeamStats, y: TeamStats) => { for (const k of Object.keys(x) as (keyof TeamStats)[]) x[k] += y[k]; };

function run({ row, from, to, tunables }: Job): Totals {
  const out = empty(), start = performance.now();
  for (let i = from; i < to; i++) {
    const rng = createRng(`calibrate/${i}`), make = row.real ? realTeam : sampleTeam, a = make(rng.stream('a'), row.strengthA, row.a), b = make(rng.stream('b'), row.strengthB, row.b);
    const swap = row.venue === 'neutral' && i % 2 === 1; // the side that kicks off should not matter
    const m = playMatch({ home: swap ? b : a, away: swap ? a : b, seed: rng.stream('match').int(1, 2 ** 31 - 1), neutral: row.venue === 'neutral', record: false }, tunables);
    const s = swap ? 1 : 0, gf = m.score[s], ga = m.score[1 - s]!;
    out.n++; out.goals[0] += gf; out.goals[1] += ga;
    if (gf > ga) out.w++; else if (gf < ga) out.l++; else out.d++;
    addStats(out.a, m.st[s]); addStats(out.b, m.st[1 - s]!);
    out.pens += m.ev.filter((e) => e.k === 'pen').length;
    const tired = m.P.filter((p) => p.role !== 'GK' && !p.came);
    out.cond += tired.reduce((t, p) => t + p.cond, 0) / tired.length;
  }
  out.ms = performance.now() - start;
  return out;
}

if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage({ id: job.id, totals: run(job) }));

export async function playRows(rows: Row[], matches: number, tunables: Tunables = TUNED): Promise<Totals[]> {
  const jobs: Job[] = [], size = 50, results = rows.map(empty), owner: number[] = [];
  rows.forEach((row, r) => { for (let i = 0; i < matches; i += size) { owner.push(r); jobs.push({ id: jobs.length, row, from: i, to: Math.min(matches, i + size), tunables }); } });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url));
    const send = () => { const job = jobs[next++]; if (job) w.postMessage(job); else { void w.terminate(); done(); } };
    w.on('error', fail);
    w.on('message', ({ id, totals }: { id: number; totals: Totals }) => {
      const r = results[owner[id]!]!;
      for (const k of ['n', 'w', 'd', 'l', 'pens', 'cond', 'ms'] as const) r[k] += totals[k];
      r.goals[0] += totals.goals[0]; r.goals[1] += totals.goals[1]; addStats(r.a, totals.a); addStats(r.b, totals.b);
      send();
    });
    send();
  })));
  return results;
}
