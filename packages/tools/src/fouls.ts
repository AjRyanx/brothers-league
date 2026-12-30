/** Does the referee get it right, and are there as many decisions as in the Premier League? npm run fouls -- [matches] [setting=value] [show=10] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { inBox, judge, type MatchRecord, playMatch, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { between } from './premier.ts';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

type Sums = Record<string, number>;
function run(from: number, to: number, K: Tunables): { sums: Sums; shown: string[] } {
  const sums: Sums = {}, shown: string[] = [], add = (k: string, v = 1) => { sums[k] = (sums[k] ?? 0) + v; };
  for (let i = from; i < to; i++) {
    const m = playMatch({ home: realTeam(createRng(`w/${i}/a`), 70), away: realTeam(createRng(`w/${i}/b`), 70), seed: 7919 * (i + 1), neutral: true }, K), limits = K;
    add('matches'); add('goals', m.score[0] + m.score[1]);
    const key = (e: MatchRecord) => `${e.team}/${e.who}`;
    for (const [n, e] of m.rec.entries()) {
      if (e.action === 'card') { add(e.outcome); add(`card: ${e.why}`); if (e.outcome === 'red') add(`red: ${e.why}`); }
      if (e.action === 'restart' && e.outcome === 'pen') add('penalties');
      if (e.action === 'call') add(e.outcome);
      if (e.action !== 'foul' && !(e.action === 'call' && e.outcome === 'play on')) continue;
      // the same facts through the rulebook once more: is that what was given?
      const f = e.factors!, X = e.team ? e.from![0] : 105 - e.from![0], y = e.from![1], him = m.rec.slice(n).find((r) => r.action === 'card' && key(r) === key(e) && r.second === e.second && r.s - e.s < 900), odd = (why: string) => { add('wrong'); shown.unshift(`WRONG ${i}, ${why}: ${JSON.stringify([e, him])}`); }, r = judge({ how: f.holds ? 'hold' : f.air ? 'air' : 'tackle', force: f.force!, X, y, chance: f.chance as 0, earlier: f.earlier! }, limits);
      /* places are kept to 10 cm: on the line itself nobody can tell afterwards */ const edge = Math.abs(X - 88.5) < 0.11 || Math.abs(Math.abs(y - 34) - 20.16) < 0.11; add('looked at'); if (r.foul !== (e.action === 'foul') || (r.foul && !edge && (e.outcome === 'penalty') !== inBox(X, y))) odd('foul or not, or where');
      if (r.foul && r.card && e.outcome !== 'advantage' && !him && !edge) odd('no card'); if (r.foul && !r.card && him && !edge && him.s - e.s < 1) odd('a card for nothing');
      if (e.action !== 'foul') continue;
      add('fouls'); add(X < 35 ? 'by the side with the ball deep' : X < 70 ? 'midfield' : 'near goal'); if (f.air) add('in the air'); if (f.holds) add('holding'); if (e.outcome === 'advantage') add('advantage'); if (e.outcome === 'penalty' && f.holds) add('penalty for holding'); if (f.chance === 1) add('stops an attack'); if (f.chance === 2) add('stops a chance');
    }
    add('most by one man', Math.max(0, ...[...new Set(m.rec.filter((e) => e.action === 'foul').map(key))].map((k) => m.rec.filter((e) => e.action === 'foul' && key(e) === k).length)));
    for (const e of m.ev) if (['yel', 'red', 'pen', 'adv'].includes(e.k)) shown.push(`${i}: ${e.m}’ ${e.x}`);
  }
  return { sums, shown };
}
if (!isMainThread) parentPort!.on('message', ({ from, to, K }: { from: number; to: number; K: Tunables }) => parentPort!.postMessage(run(from, to, K)));
else {
  const args = process.argv.slice(2), show = Number(args.find((a) => a.startsWith('show='))?.slice(5) ?? 0), n = Number(args.find((a) => /^\d+$/.test(a)) ?? 600), K = trial(args.filter((a) => !a.startsWith('show='))), sums: Sums = {}, shown: string[] = [], k = Math.max(1, availableParallelism() - 1);
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); w.on('error', fail);
    w.on('message', (r: ReturnType<typeof run>) => { for (const [a, v] of Object.entries(r.sums)) sums[a] = (sums[a] ?? 0) + v; shown.push(...r.shown); void w.terminate(); done(); });
    w.postMessage({ from: Math.floor((i * n) / k), to: Math.floor(((i + 1) * n) / k), K });
  })));
  let bad = 0; const per = (a: string) => (sums[a] ?? 0) / sums.matches!, check = (name: string, v: number, lo: number, hi: number) => { const ok = v >= lo && v <= hi; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${name.padEnd(44)}${v.toFixed(2).padStart(8)}   wanted ${lo} to ${hi}`); };
  check('decisions that do not follow from the facts', sums.wrong ?? 0, 0, 0);
  check('fouls a match', per('fouls'), ...between('fouls')); check('yellow cards a match', per('yellow') - per('second'), ...between('yellows')); check('sent off a match', per('red') + per('second'), ...between('reds')); check('penalties a match', per('penalties'), ...between('penalties'));
  check('advantages a match', per('advantage'), 1, 4); check('fair contact, play on, a match', per('play on'), 6, 22); check('in the air, % of fouls', (100 * per('in the air')) / per('fouls'), 10, 30); check('most fouls by one man', per('most by one man'), 2, 4.2); check('goals a match', per('goals'), ...between('goals'));
  console.log('\nEach a match:'); for (const [a, v] of Object.entries(sums).sort()) console.log(`  ${a.padEnd(36)}${(v / sums.matches!).toFixed(3)}`);
  if (sums.wrong) console.log(shown.filter((x) => x.startsWith('WRONG')).slice(0, 5).join('\n'));
  if (show) console.log(`\n${shown.slice(0, show).join('\n')}`);
  console.log(`\n${sums.matches} matches, ${bad} missed.`);
}
