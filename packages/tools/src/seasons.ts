/**
 * Plays many separate league seasons and checks that they look like the Premier League (`premier.ts`), in both divisions. This is M1's automatic check.
 * npm run seasons          100 seasons (50 worlds, both divisions), about 6 minutes
 * npm run seasons -- 20    a quicker look
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type Job, oneSeason, type Report } from './one-season.ts';
import { between, type Measure } from './premier.ts';

if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage(oneSeason(job)));
else {
  const n = Number(process.argv[2] ?? 100), jobs: Job[] = Array.from({ length: n }, (_, i) => ({ world: Math.floor(i / 2) + 1, division: i % 2 ? 2 : 1 }));
  jobs.push({ ...jobs[0]! }); // the first season again, to prove that it repeats
  const out: Report[] = [], start = performance.now();
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url)), send = () => { const i = next++; if (i < jobs.length) { worker.once('message', (r: Report) => { out[i] = r; send(); }); worker.postMessage(jobs[i]); } else { void worker.terminate(); done(); } };
    worker.on('error', fail);
    send();
  })));
  const again = out.pop()!;
  let bad = 0;
  const say = (ok: boolean, text: string) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${text}`); };
  const mean = (r: Report[], f: (x: Report) => number) => r.reduce((a, x) => a + f(x), 0) / r.length;
  say(again.hash === out[0]!.hash, 'the same seed gives the same season');
  const problems = out.flatMap((r) => r.problems);
  say(!problems.length, `no crashes, illegal teams or broken tables${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`);
  for (const division of [1, 2]) {
    const r = out.filter((x) => x.division === division);
    if (!r.length) continue;
    const range = (name: string, v: number, lo: number, hi: number, d = 1) => say(v >= lo && v <= hi, `${name.padEnd(44)}${v.toFixed(d).padStart(6)}   wanted ${lo} to ${hi}`);
    console.log(`\nDivision ${division}, ${r.length} seasons`);
    const real = (name: string, k: Measure, f: (x: Report) => number, d = 1) => { const [lo, hi] = between(k); range(name, mean(r, f), lo, hi, d); };
    real('goals per match', 'goals', (x) => x.goals / 240, 2); real('shots per match', 'shots', (x) => x.st.sh / 240); real('shots on target per match', 'onTarget', (x) => x.st.on / 240, 2);
    real('passes per match', 'passes', (x) => x.st.pas / 240, 0); real('passes completed %', 'completed', (x) => (100 * x.st.ok) / x.st.pas); real('corners per match', 'corners', (x) => x.st.cor / 240, 2); real('offsides per match', 'offsides', (x) => x.st.off / 240, 2);
    real('fouls per match', 'fouls', (x) => x.st.foul / 240); real('yellow cards per match', 'yellows', (x) => x.yellows / 240, 2); real('red cards per match', 'reds', (x) => x.reds / 240, 3); real('penalties per match', 'penalties', (x) => x.pens / 240, 3);
    real('home wins %', 'homeWins', (x) => x.home / 3.8); real('draws %', 'draws', (x) => x.draw / 3.8); real('away wins %', 'awayWins', (x) => x.away / 3.8);
    real('champions, average points', 'champion', (x) => x.points[0]!);
    real('18th place, average points', 'eighteenth', (x) => x.points[17]!);
    range('best squad wins the title, %', mean(r, (x) => (x.bestPlace === 1 ? 100 : 0)), 35, 50);
    range('places between squad strength and finish', mean(r, (x) => x.error), 1, 4.5);
    console.log(`     champions ${Math.min(...r.map((x) => x.points[0]!))} to ${Math.max(...r.map((x) => x.points[0]!))} points, last place ${mean(r, (x) => x.points[19]!).toFixed(0)}, worst finish by a best squad ${Math.max(...r.map((x) => x.bestPlace))}`);
    console.log(`     biggest win by ${Math.max(...r.map((x) => x.biggest))}, per club: ${mean(r, (x) => x.injuries / 16).toFixed(1)} injuries, ${mean(r, (x) => x.suspensions / 16).toFixed(1)} bans`);
    real('top scorer, goals', 'topScorer', (x) => x.top); real('players with 10 goals or more', 'tenGoals', (x) => x.tens); real('most assists by a player', 'topAssists', (x) => x.assists); real('players with 10 assists or more', 'tenAssists', (x) => x.tenAssists); real('goals with an assist %', 'assisted', (x) => x.assisted);
    real('clean sheets per match', 'cleanSheets', (x) => x.sheets / 240, 3); real('most clean sheets by a club', 'bestDefence', (x) => x.bestSheets);
    range('goals by strikers %', mean(r, (x) => x.strikers), 35, 60); real('goals from set pieces %', 'setGoals', (x) => x.setGoals); range('players used at least 5 times, per club', mean(r, (x) => x.used), 16, 23); range('system changes per club', mean(r, (x) => x.systems), 0, 2, 2);
    const styles = new Map<string, number[]>(); for (const [k, v] of r.flatMap((x) => x.styles)) styles.set(k, [...(styles.get(k) ?? []), v]);
    console.log(`     places won against squad strength: ${[...styles].map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} (${v.length})`).join(', ')}`);
  }
  console.log(`\n${n} seasons in ${((performance.now() - start) / 1000).toFixed(0)} s. ${bad} missed.`);
  if (bad) process.exitCode = 1;
}
