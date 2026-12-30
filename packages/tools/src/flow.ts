/** Does a match look like football? Totals such as goals and passes can be right while the play is not. npm run flow -- [matches] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createMatch, type Dead, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { trial } from './trial.ts';
import { between } from './premier.ts';
import { realTeam } from './teams.ts';

type Sums = Record<string, number>;
/** `n:` counts, everything else is a sum to be divided by one of them */
function run(from: number, to: number, K: Tunables): { sums: Sums; lists: Record<string, number[]> } {
  const sums: Sums = {}, lists: Record<string, number[]> = {}, add = (k: string, v = 1) => { sums[k] = (sums[k] ?? 0) + v; }, put = (k: string, v: number) => (lists[k] ??= []).push(v);
  for (let i = from; i < to; i++) {
    const m = createMatch({ home: realTeam(createRng(`f/${i}/a`), 70), away: realTeam(createRng(`f/${i}/b`), 70), seed: 104729 * (i + 1), neutral: true }, K);
    let team = -1, men = 0, last = -1, rec = 0, spot: [number, number][] = [];
    const close = () => { if (team >= 0 && men) { add('spells'); if (men === 1) add('spells of one'); if (men >= 4) add('spells of four'); } team = -1; last = -1; };
    while (!m.over) {
      const dead: Dead | null = m.stopped(); spot = m.P.map((p) => [p.x, p.y]);
      m.step();
      if (m.brk) { close(); m.second(); continue; }
      if (dead && !m.stopped() && dead.k !== 'kick') {
        const X = dead.t ? 105 - dead.x : dead.x, g = m.P[dead.t ? 0 : 11]!, near = Math.hypot(105 - X, dead.y - 34);
        put('taker jumps', Math.max(...m.P.map((p, j) => Math.hypot(p.x - spot[j]![0], p.y - spot[j]![1]))));
        if (dead.k === 'corner' || (dead.k === 'free' && X > 72)) { add('set pieces'); if (Math.abs(g.y - 34) > 3.66) add('keeper outside his posts'); }
        if (dead.k === 'free' && near < 27) { add('free kicks near goal'); add('men in the wall', m.team((1 - dead.t) as 0 | 1).filter((p) => p.slot && Math.abs(Math.hypot(p.x - dead.x, p.y - dead.y) - 9.2) < 1.3 && Math.abs(p.x - dead.x) > 1).length); }
      }
      if (m.stopped()) { close(); }
      else if (m.ball.own >= 0 && m.ball.own !== last) { const t = m.P[m.ball.own]!.t; if (t !== team) { close(); team = t; men = 0; } men++; last = m.ball.own; }
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!;
        if (e.action === 'pass') { add('passes'); if (e.factors) put('nearest opponent at a pass', Math.min(...m.team((1 - e.team) as 0 | 1).filter((p) => !p.off).map((p) => Math.hypot(p.x - e.from![0], p.y - e.from![1])))); }
        if (e.action === 'shot') { add('shots'); const d = e.factors!.distance!; if (d < 11 && e.outcome === 'wide') { put('misses from close', Math.max(0, Math.abs(e.to![1] - 34) - 3.66)); } }
      }
    }
    add('matches'); add('goals', m.score[0] + m.score[1]); for (const t of [0, 1] as const) { add('completed', m.st[t].ok); add('on target', m.st[t].on); add('pas', m.st[t].pas); add('xg', m.st[t].xg); }
  }
  return { sums, lists };
}
if (!isMainThread) parentPort!.on('message', ({ from, to, K }: { from: number; to: number; K: Tunables }) => parentPort!.postMessage(run(from, to, K)));
else {
  const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 120), K = trial(process.argv.slice(2)), sums: Sums = {}, lists: Record<string, number[]> = {}, k = Math.min(6, availableParallelism() - 1);
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); w.on('error', fail);
    w.on('message', (r: ReturnType<typeof run>) => { for (const [a, v] of Object.entries(r.sums)) sums[a] = (sums[a] ?? 0) + v; for (const [a, v] of Object.entries(r.lists)) (lists[a] ??= []).push(...v); void w.terminate(); done(); });
    w.postMessage({ from: Math.floor((i * n) / k), to: Math.floor(((i + 1) * n) / k), K });
  })));
  let bad = 0;
  const s = (a: string) => sums[a] ?? 0, m = s('matches'), at = (a: string, q: number) => { const v = [...(lists[a] ?? [0])].sort((x, y) => x - y); return v[Math.floor(q * (v.length - 1))]!; };
  const check = (name: string, v: number, lo: number, hi: number) => { const ok = v >= lo && v <= hi; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${name.padEnd(48)}${v.toFixed(2).padStart(8)}   wanted ${lo} to ${hi}`); };
  check('the ball changes sides, times a match', s('spells') / m, 150, 330);
  check('moves of four men or more, %', (100 * s('spells of four')) / s('spells'), 35, 75);
  check('moves of one man, %', (100 * s('spells of one')) / s('spells'), 0, 27);
  check('passes a match', s('passes') / m, ...between('passes'));
  check('passes completed, %', (100 * s('completed')) / s('pas'), ...between('completed'));
  check('passes with nobody within 3 m, %', (100 * lists['nearest opponent at a pass']!.filter((v) => v > 3).length) / lists['nearest opponent at a pass']!.length, 25, 75);
  check('keeper outside his posts at set pieces, %', (100 * s('keeper outside his posts')) / s('set pieces'), 0, 1);
  check('men in the wall', s('men in the wall') / s('free kicks near goal'), 2.5, 5.5);
  // a sprinter covers 1.9 m in one step
  check('longest step at a set piece in 95%, metres', at('taker jumps', 0.95), 0, 1.9);
  check('misses from close: typical, metres wide', at('misses from close', 0.5), 0, 1.2);
  check('misses from close: worst in ten, metres wide', at('misses from close', 0.9), 0, 2.5);
  check('shots a match', s('shots') / m, ...between('shots')); check('shots on target a match', s('on target') / m, ...between('onTarget')); check('goals a match', s('goals') / m, ...between('goals'));
  console.log(`\n${m} matches, ${bad} missed.`);
}
