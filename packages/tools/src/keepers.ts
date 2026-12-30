/** How much is a good keeper worth? Two equal teams, one side's keeper changed. npm run keepers -- [matches] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { forMatch, makePlayer, measure, playMatch, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

const KEEPERS = [66, 75, 85], LEVEL = 75;
interface Sum { conceded: number; points: number }
interface Job { keeper: number; from: number; to: number; K: Tunables }

function run({ keeper, from, to, K }: Job): Sum {
  const sum = { conceded: 0, points: 0 };
  for (let i = from; i < to; i++) {
    const a = realTeam(createRng(`e/${i}/a`), LEVEL), b = realTeam(createRng(`e/${i}/b`), LEVEL), p = makePlayer(createRng(`k/${i}`), 1, 'GK', LEVEL, 2026);
    Object.assign(p.attributes, { reflexes: keeper, handling: keeper, aerial: keeper });
    a.xi[0] = { ...forMatch(p), num: a.xi[0]!.num };
    const t = i % 2 ? 1 : 0, x = measure(playMatch({ home: t ? b : a, away: t ? a : b, seed: 7919 * (i + 1), neutral: true }, K), t);
    sum.conceded += x.conceded;
    sum.points += x.goals > x.conceded ? 3 : x.goals < x.conceded ? 0 : 1;
  }
  return sum;
}

if (!isMainThread) parentPort!.postMessage(run(workerData as Job));
else {
  const n = Number(process.argv.slice(2).find((a) => !a.includes('=')) ?? 800), K = trial(), cores = Math.max(1, availableParallelism() - 1), per = Math.ceil(cores / KEEPERS.length);
  const rows = await Promise.all(KEEPERS.map(async (keeper) => {
    const parts = await Promise.all(Array.from({ length: per }, (_, k) => new Promise<Sum>((done, fail) => {
      new Worker(new URL(import.meta.url), { workerData: { keeper, from: Math.floor((k * n) / per), to: Math.floor(((k + 1) * n) / per), K } satisfies Job }).on('message', done).on('error', fail);
    })));
    return { keeper, conceded: parts.reduce((a, p) => a + p.conceded, 0) / n, points: parts.reduce((a, p) => a + p.points, 0) / n };
  }));
  console.log(`keeperSpread ${K.keeperSpread}, keeperUnder ${K.keeperUnder}, ${n} matches each\n\nkeeper  conceded a match  points in 38`);
  for (const r of rows) console.log(`${String(r.keeper).padStart(6)}  ${r.conceded.toFixed(2).padStart(16)}  ${(38 * r.points).toFixed(0).padStart(12)}`);
  console.log(`\nFrom ${KEEPERS[0]} to ${KEEPERS.at(-1)}: ${(38 * (rows[0]!.conceded - rows.at(-1)!.conceded)).toFixed(1)} goals a season (Premier League, best to worst keeper: about 10)`);
}
