/** How do attacks end? Every shot from open play, by the move that made it. npm run attacks -- [matches] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { KINDS, kindOf, type MatchRecord, playMatch, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { trial } from './trial.ts';
import { realTeam } from './teams.ts';

export { KINDS, kindOf };
/** Metres towards the goal this team attacks */
const up = (e: MatchRecord, x: number) => (e.team ? 105 - x : x);
type Sums = Record<string, number>;
export function run(from: number, to: number, K: Tunables): Sums {
  const sums: Sums = {}, add = (k: string, v = 1) => { sums[k] = (sums[k] ?? 0) + v; };
  for (let i = from; i < to; i++) {
    const t0 = performance.now(), m = playMatch({ home: realTeam(createRng(`f/${i}/a`), 70), away: realTeam(createRng(`f/${i}/b`), 70), seed: 104729 * (i + 1), neutral: true }, K);
    add('ms', performance.now() - t0); add('matches'); add('goals', m.score[0] + m.score[1]); let team = -1, men = 0;
    m.rec.forEach((e, k) => {
      if (e.action === 'pass' || e.action === 'cross') {
        const X = up(e, e.from![0]), ok = e.outcome === 'complete' || (e.action === 'cross' && e.outcome === 'won'); add(e.action); if (ok) add(`${e.action} ok`);
        if (e.action === 'pass') { if (e.factors?.through) { add('through tried'); if (ok) add('through ok'); } if (e.to && Math.abs(e.to[1] - e.from![1]) > 28) { add('switches'); if (ok) add('switches ok'); } if (e.team !== team) { team = e.team; men = 0; add('moves'); } men++; add('move passes'); }
        else { const n = e.factors?.cut ? 'cut' : e.factors?.low ? 'low' : 'high'; add(`${n} tried`); if (ok) add(`${n} ok`); if (X > 97) add('from the line'); }
      }
      if (e.action === 'shot') { const n = kindOf(m.rec, k); if (e.factors?.kind !== 2) add('shots'); if (n) { add('open'); add(`s ${n}`); add(`x ${n}`, e.q ?? 0); add(`x open`, e.q ?? 0); if (e.outcome === 'goal') { add(`g ${n}`); add('g open'); } } }
    });
    }
  return sums;
}
if (!isMainThread) parentPort!.on('message', ({ from, to, K }: { from: number; to: number; K: Tunables }) => parentPort!.postMessage(run(from, to, K)));
else if (process.argv[1]?.endsWith('attacks.ts')) {
  const args = process.argv.slice(2), n = Number(args.find((a) => /^\d+$/.test(a)) ?? 200), K = trial(args), sums: Sums = {}, k = Math.min(5, availableParallelism() - 1);
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); w.on('error', fail);
    w.on('message', (r: Sums) => { for (const [a, v] of Object.entries(r)) sums[a] = (sums[a] ?? 0) + v; void w.terminate(); done(); });
    w.postMessage({ from: Math.floor((i * n) / k), to: Math.floor(((i + 1) * n) / k), K });
  })));
  const s = (a: string) => sums[a] ?? 0, m = s('matches'), pc = (a: number, b: number) => ((100 * a) / Math.max(1, b)).toFixed(1).padStart(6);
  console.log('open play            shots a match   % of shots   % of chances (xG)   % of goals');
  for (const a of KINDS) console.log(`${a.padEnd(20)}${(s(`s ${a}`) / m).toFixed(2).padStart(10)}${pc(s(`s ${a}`), s('open')).padStart(15)}${pc(s(`x ${a}`), s('x open')).padStart(17)}${pc(s(`g ${a}`), s('g open')).padStart(17)}`);
  const per = (a: string) => (s(a) / m).toFixed(1);
  console.log(`\na match, both sides: goals ${(s('goals') / m).toFixed(2)}, shots ${per('shots')}, crosses ${per('cross')} (high ${per('high tried')}, low ${per('low tried')}, cut back ${per('cut tried')}; ${per('from the line')} from the goal line), arrive ${pc(s('cross ok'), s('cross'))}%`);
  console.log(`through balls ${per('through tried')} (${pc(s('through ok'), s('through tried'))}% arrive), switches ${per('switches')} (${pc(s('switches ok'), s('switches'))}%), passes ${per('pass')} (${pc(s('pass ok'), s('pass'))}%), passes a move ${(s('move passes') / s('moves')).toFixed(2)}`);
  const good = KINDS.filter((a) => !['ordinary pass', 'on his own', 'rebound'].includes(a) && s(`s ${a}`) / s('open') >= 0.05);
  console.log(`${good.length >= 4 ? 'ok  ' : 'MISS'} kinds of attack with 5% or more: ${good.join(', ') || 'none'} (wanted 4)\n${m} matches, ${(s('ms') / m).toFixed(0)} ms each.`);
}
