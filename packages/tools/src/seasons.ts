/**
 * Plays many separate league seasons and checks that they look like football. This is M1's automatic check.
 * npm run seasons          100 seasons (50 worlds, both divisions), about 6 minutes
 * npm run seasons -- 20    a quicker look
 */
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { lastRound, longestRun, makeWorld, pickLineup, playRound, rateTeam, startSeason, tableOf } from '@bl/engine';
import { createRng } from '@bl/shared';

interface Job { world: number; division: 1 | 2 }
interface Report extends Job { hash: string; goals: number; home: number; draw: number; away: number; points: number[]; bestPlace: number; error: number; injuries: number; suspensions: number; top: number; strikers: number; philosophies: number; systems: number; used: number; setGoals: number; styles: [string, number, number, number][]; biggest: number; yellows: number; reds: number; champion: string; problems: string[] }

function run({ world, division }: Job): Report {
  const problems: string[] = [], seed = `season-check/${world}`, s = startSeason(makeWorld(createRng(seed), seed), division), hash = createHash('sha256');
  let yellows = 0, reds = 0, setGoals = 0, open = 0;
  while (s.round < lastRound(s)) for (const m of playRound(s, undefined, true)) { // throws on an illegal team
    hash.update(JSON.stringify([m.home, m.away, m.score, m.match.st]));
    for (const e of m.match.rec) if (e.action === 'shot' && e.outcome === 'goal') { open++; if (e.factors!.set) setGoals++; }
    for (const t of m.match.st) { yellows += t.yel; reds += t.red; }
  }
  const met = new Set(s.results.map((r) => `${r.home}-${r.away}`)), n = s.clubs.size;
  if (s.results.length !== n * (n - 1) || met.size !== s.results.length) problems.push('a fixture is missing or was played twice');
  if (longestRun(s.fixtures) > 2) problems.push('three home or away games in a row');
  const table = tableOf(s), goals = s.results.reduce((a, r) => a + r.score[0] + r.score[1], 0);
  if (table.reduce((a, r) => a + r.scored - r.conceded, 0) !== 0 || table.some((r) => r.played !== 38)) problems.push('the table does not add up');
  const scored = [...s.players.values()].reduce((a, p) => a + p.goals, 0);
  if (scored !== goals) problems.push(`players scored ${scored}, the table says ${goals}`);
  const strength = new Map([...s.clubs.values()].map((c) => [c.id, rateTeam(pickLineup(c.squad, c.system)!).overall]));
  const expected = [...strength].sort((a, b) => b[1] - a[1]).map(([id]) => id), place = (id: number) => table.findIndex((r) => r.club === id) + 1;
  const count = (f: (d: number) => boolean) => s.results.filter((r) => f(r.score[0] - r.score[1])).length;
  return {
    world, division, problems, goals, yellows, reds, hash: hash.digest('hex'), home: count((d) => d > 0), draw: count((d) => d === 0), away: count((d) => d < 0), points: table.map((r) => r.points),
    bestPlace: place(expected[0]!), error: expected.reduce((a, id, i) => a + Math.abs(place(id) - i - 1), 0) / n, injuries: s.injuries, suspensions: s.suspensions,
    strikers: (100 * [...s.clubs.values()].flatMap((c) => c.squad).filter((p) => p.position === 'ST').reduce((a, p) => a + s.players.get(p.id)!.goals, 0)) / goals, philosophies: Math.max(...[...s.bosses.values()].map((b) => (b.switched ? 1 : 0))), systems: [...s.bosses.values()].reduce((a, b) => a + b.systems, 0) / n,
    used: [...s.clubs.values()].reduce((a, c) => a + c.squad.filter((p) => s.players.get(p.id)!.apps >= 5).length, 0) / n, setGoals: (100 * setGoals) / open,
    styles: [...s.clubs.values()].map((c) => [c.manager.philosophy, expected.indexOf(c.id) + 1 - place(c.id), 1, 0]),
    top: Math.max(...[...s.players.values()].map((p) => p.goals)), biggest: Math.max(...s.results.map((r) => Math.abs(r.score[0] - r.score[1]))), champion: s.clubs.get(table[0]!.club)!.name,
  };
}
if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage(run(job)));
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
    range('goals per match', mean(r, (x) => x.goals / 380), 2.4, 3, 2);
    range('home wins %', mean(r, (x) => x.home / 3.8), 41, 49); range('draws %', mean(r, (x) => x.draw / 3.8), 22, 29);
    range('champions, average points', mean(r, (x) => x.points[0]!), 75, 90);
    range('18th place, average points', mean(r, (x) => x.points[17]!), 30, 40);
    range('best squad wins the title, %', mean(r, (x) => (x.bestPlace === 1 ? 100 : 0)), 35, 50);
    range('places between squad strength and finish', mean(r, (x) => x.error), 1, 4.5);
    console.log(`     champions ${Math.min(...r.map((x) => x.points[0]!))} to ${Math.max(...r.map((x) => x.points[0]!))} points, last place ${mean(r, (x) => x.points[19]!).toFixed(0)}, worst finish by a best squad ${Math.max(...r.map((x) => x.bestPlace))}`);
    console.log(`     top scorer ${mean(r, (x) => x.top).toFixed(0)} goals, biggest win by ${Math.max(...r.map((x) => x.biggest))}, per match: ${mean(r, (x) => x.yellows / 380).toFixed(2)} yellows, ${mean(r, (x) => x.reds / 380).toFixed(2)} reds; per club: ${mean(r, (x) => x.injuries / 20).toFixed(1)} injuries, ${mean(r, (x) => x.suspensions / 20).toFixed(1)} bans`);
    range('top scorer, goals', mean(r, (x) => x.top), 18, 32); range('goals by strikers %', mean(r, (x) => x.strikers), 35, 60); range('goals from set pieces %', mean(r, (x) => x.setGoals), 20, 30); range('players used at least 5 times, per club', mean(r, (x) => x.used), 16, 23); range('system changes per club', mean(r, (x) => x.systems), 0, 2, 2);
    const styles = new Map<string, number[]>(); for (const [k, v] of r.flatMap((x) => x.styles)) styles.set(k, [...(styles.get(k) ?? []), v]);
    console.log(`     places won against squad strength: ${[...styles].map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} (${v.length})`).join(', ')}`);
  }
  console.log(`\n${n} seasons in ${((performance.now() - start) / 1000).toFixed(0)} s. ${bad} missed.`);
  if (bad) process.exitCode = 1;
}
