/** Scratch preview: node preview.tmp.ts <rounds|0=full> <worlds> [key=value ...] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { TUNED, type Tunables } from '@bl/engine';
import { type Job, oneSeason, type Report } from './one-season.ts';
import { between } from './premier.ts';

if (!isMainThread) parentPort!.on('message', ({ job, K }: { job: Job; K: Tunables }) => parentPort!.postMessage(oneSeason(job, K)));
else {
  const rounds = Number(process.argv[2] ?? 4), worlds = Number(process.argv[3] ?? 6);
  const K: Record<string, number | boolean> = { ...TUNED };
  for (const a of process.argv.slice(4)) { const [k, v] = a.split('='); if (!v || !(k! in K)) throw new Error(`no setting ${k}`); K[k!] = v === 'true' ? true : v === 'false' ? false : Number(v); }
  const jobs: Job[] = [];
  for (let w = 1; w <= worlds; w++) for (const d of [1, 2] as const) jobs.push({ world: w, division: d, ...(rounds ? { rounds } : {}) });
  const out: Report[] = [], start = performance.now(); let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url)), send = () => { const i = next++; if (i < jobs.length) { worker.once('message', (r: Report) => { out[i] = r; send(); }); worker.postMessage({ job: jobs[i], K: K as unknown as Tunables }); } else { void worker.terminate(); done(); } };
    worker.on('error', fail); send();
  })));
  const mean = (r: Report[], f: (x: Report) => number) => r.reduce((a, x) => a + f(x), 0) / r.length;
  for (const division of [1, 2]) {
    const r = out.filter((x) => x.division === division), matches = rounds ? r.length * 10 * rounds : 380;
    const st = (k: 'sh' | 'on' | 'foul' | 'cor' | 'off' | 'pas' | 'ok') => mean(r, (x) => x.st[k]) / matches;
    console.log(`\nDivision ${division}, ${r.length} ${rounds ? `partial (${rounds} rounds)` : 'full seasons'}, ${matches} matches each`);
    const one = (name: string, v: number, lo: number, hi: number, d = 1) => console.log(`${v >= lo && v <= hi ? 'ok  ' : 'MISS'} ${name.padEnd(34)}${v.toFixed(d).padStart(7)}   wanted ${lo} to ${hi}`);
    one('goals per match', mean(r, (x) => x.goals) / matches, ...between('goals'), 2);
    one('shots per match', st('sh'), ...between('shots'));
    one('shots on target per match', st('on'), ...between('onTarget'), 2);
    one('passes per match', st('pas'), ...between('passes'), 0);
    one('passes completed %', 100 * st('ok') / st('pas'), ...between('completed'));
    one('corners per match', st('cor'), ...between('corners'), 2);
    one('offsides per match', st('off'), ...between('offsides'), 2);
    one('fouls per match', st('foul'), ...between('fouls'));
    one('yellow cards per match', mean(r, (x) => x.yellows) / matches, ...between('yellows'), 2);
    one('red cards per match', mean(r, (x) => x.reds) / matches, ...between('reds'), 3);
    one('penalties per match', mean(r, (x) => x.pens) / matches, ...between('penalties'), 3);
    one('home wins %', mean(r, (x) => x.home) * 100 / matches, ...between('homeWins'));
    one('draws %', mean(r, (x) => x.draw) * 100 / matches, ...between('draws'));
    one('away wins %', mean(r, (x) => x.away) * 100 / matches, ...between('awayWins'));
    if (!rounds) {
      one('champions, average points', mean(r, (x) => x.points[0]!), ...between('champion'), 0);
      one('18th place, average points', mean(r, (x) => x.points[17]!), ...between('eighteenth'), 0);
      console.log(`     best squad wins title ${mean(r, (x) => (x.bestPlace === 1 ? 100 : 0)).toFixed(0)}% (35-50), places error ${mean(r, (x) => x.error).toFixed(2)} (1-4.5)`);
      one('top scorer, goals', mean(r, (x) => x.top), ...between('topScorer'));
      one('players with 10 goals or more', mean(r, (x) => x.tens), ...between('tenGoals'));
      one('most assists by a player', mean(r, (x) => x.assists), ...between('topAssists'));
      one('players with 10 assists or more', mean(r, (x) => x.tenAssists), ...between('tenAssists'));
      one('goals with an assist %', mean(r, (x) => x.assisted), ...between('assisted'));
      one('clean sheets per match', mean(r, (x) => x.sheets) / matches, ...between('cleanSheets'), 3);
      one('most clean sheets by a club', mean(r, (x) => x.bestSheets), ...between('bestDefence'));
      one('goals by strikers %', mean(r, (x) => x.strikers), 35, 60);
      one('goals from set pieces %', mean(r, (x) => x.setGoals), ...between('setGoals'));
      one('players used at least 5 times', mean(r, (x) => x.used), 16, 23);
      const styles = new Map<string, number[]>(); for (const [k, v] of r.flatMap((x) => x.styles)) styles.set(k, [...(styles.get(k) ?? []), v]);
      console.log(`     style places won: ${[...styles].map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} (${v.length})`).join(', ')}`);
      console.log(`     biggest win ${Math.max(...r.map((x) => x.biggest))}, injuries ${mean(r, (x) => x.injuries / 20).toFixed(1)}, bans ${mean(r, (x) => x.suspensions / 20).toFixed(1)}, system changes ${mean(r, (x) => x.systems).toFixed(2)}, problems ${r.flatMap((x) => x.problems).length}`);
    }
  }
  console.log(`\n${worlds} worlds x 2 divisions, ${rounds || 38} rounds, ${((performance.now() - start) / 1000).toFixed(0)} s`);
}
