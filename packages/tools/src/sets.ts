/** What do set pieces lead to? Corners, free kicks, throw-ins and penalties, by the ball they start with. npm run sets -- [matches] [setting=value], or `league=8` for whole seasons with the saved settings */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { lastRound, makeWorld, type Match, playMatch, playRound, startSeason, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

type Sums = Record<string, number>;
/** seconds after the ball is played in that a goal still belongs to it */
const AFTER = 15;
function* even(from: number, to: number, K: Tunables): Generator<Match> { for (let i = from; i < to; i++) yield playMatch({ home: realTeam(createRng(`w/${i}/a`), 70), away: realTeam(createRng(`w/${i}/b`), 70), seed: 7919 * (i + 1), neutral: true }, K); }
function* season(n: number): Generator<Match> { const seed = `season-check/${1 + (n >> 1)}`, s = startSeason(makeWorld(createRng(seed), seed), n % 2 ? 2 : 1); while (s.round < lastRound(s)) for (const x of playRound(s, undefined, true)) yield x.match; }
export function run(from: number, to: number, K: Tunables, league = false): Sums {
  const sums: Sums = {}, add = (k: string, v = 1) => { sums[k] = (sums[k] ?? 0) + v; };
  for (const m of league ? season(from) : even(from, to, K)) {
    add('matches'); add('goals', m.score[0] + m.score[1]);
    let last: { k: string; t: number; s: number; shot: boolean; taken?: boolean } | undefined;
    for (const e of m.rec) {
      if (e.action === 'restart') {
        const X = e.from ? (e.team ? 105 - e.from[0] : e.from[0]) : 0, k = e.outcome === 'corner' ? 'corner' : e.outcome === 'pen' ? 'penalty' : e.outcome === 'free' ? (X > 72 ? 'free kick near' : X > 50 ? 'free kick far' : '') : e.outcome === 'throw' && X > 72 ? 'throw-in near' : '';
        last = k ? { k, t: e.team, s: e.s, shot: false } : undefined; if (k) add(`n ${k}`);
      }
      // the clock starts when the ball is played in, not at the whistle
      else if (last && !last.taken && e.team === last.t && ['set piece', 'pass', 'cross', 'shot'].includes(e.action)) { last.s = e.s; last.taken = true; }
      if (e.action !== 'shot') continue;
      add('shots'); const kind = e.factors!.kind, set = !!last && last.t === e.team && !!last.taken && e.s - last.s < AFTER, k = kind === 3 ? 'free kick shot' : kind === 2 ? 'penalty' : set ? last!.k : 'open';
      add(`shot ${k}`); add(`xg ${k}`, e.q ?? 0); if (kind === 1) add(`head ${k}`); if (e.outcome === 'goal') add(`goal ${k}`);
      if (e.factors!.set) { add('counted shots'); if (e.outcome === 'goal') add('counted'); }
      if (set && !last!.shot) { last!.shot = true; add(`led ${k}`); }
    }
    for (const e of m.rec) if (e.action === 'set piece') add(`play ${e.outcome}`);
  }
  return sums;
}
if (!isMainThread) parentPort!.on('message', ({ from, to, K, league }: { from: number; to: number; K: Tunables; league: boolean }) => parentPort!.postMessage(run(from, to, K, league)));
else if (import.meta.url === `file://${process.argv[1]!.split('/').map(encodeURIComponent).join('/')}`) {
  const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 300), args = process.argv.slice(2), seasons = Number(args.find((a) => a.startsWith('league='))?.slice(7) ?? 0), league = seasons > 0, K = trial(args.filter((a) => !a.startsWith('league='))), all: Sums = {}, jobs = league ? seasons : n, each = league ? 1 : 10; let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)), send = () => { if (next >= jobs) { void w.terminate(); done(); return; } const from = next; next = Math.min(jobs, next + each); w.postMessage({ from, to: next, K, league }); };
    w.on('message', (s: Sums) => { for (const [k, v] of Object.entries(s)) all[k] = (all[k] ?? 0) + v; send(); }); w.on('error', fail); send();
  })));
  const s = (k: string) => (all[k] ?? 0) / all.matches!;
  console.log('a match, both sides         number   lead to a shot   shots  headers    xG   goals   one goal in');
  for (const k of ['corner', 'free kick near', 'free kick far', 'throw-in near', 'free kick shot', 'penalty', 'open']) console.log(`${k.padEnd(26)}${s(`n ${k}`).toFixed(2).padStart(8)}${(s(`n ${k}`) ? ((100 * s(`led ${k}`)) / s(`n ${k}`)).toFixed(1) + '%' : '').padStart(17)}${s(`shot ${k}`).toFixed(2).padStart(8)}${s(`head ${k}`).toFixed(2).padStart(9)}${s(`xg ${k}`).toFixed(2).padStart(6)}${s(`goal ${k}`).toFixed(3).padStart(8)}${(s(`goal ${k}`) ? (s(`n ${k}`) / s(`goal ${k}`)).toFixed(0) : '').padStart(14)}`);
  console.log(`\ngoals ${s('goals').toFixed(2)}, shots ${s('shots').toFixed(1)}. Counted as from a set piece: ${((100 * s('counted')) / s('goals')).toFixed(1)}% of goals, ${((100 * s('counted shots')) / s('shots')).toFixed(1)}% of shots.`);
  console.log(Object.keys(all).filter((k) => k.startsWith('play ')).map((k) => `${k.slice(5)} ${s(k).toFixed(2)}`).join(', '));
}
