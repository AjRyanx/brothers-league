/**
 * Plays leagues for many years, with every match, and checks that they stay a league: strength, ages, who wins, who goes back down. Plan: Transfers and Seasons (v2), section 17.
 * npm run years                 4 leagues of 20 years
 * npm run years -- 6 5 40       6 leagues of 5 years, starting with league 40
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { ageAt, lastRound, makeWorld, pickLineup, playRound, rateTeam, type Season, startSeason, tableOf, turnYear, understanding } from '@bl/engine';
import { createRng } from '@bl/shared';
import { between, STRAIGHT_DOWN } from './premier.ts';

interface Year { year: number; division: 1 | 2; overall: number; best: number; worst: number; age: number; old: number; young: number; stars: number; goals: number; champion: number; bond: number; now: number; /** places of the clubs that had just come up */ risen: number[]; problems: string[] }
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
function look(s: Season, year: number, up: readonly number[]): Year {
  const xis = [...s.clubs.values()].map((c) => pickLineup(c.squad, s.bosses.get(c.id)!.system)!), strong = xis.map((l) => rateTeam(l).overall), men = [...s.clubs.values()].flatMap((c) => c.squad), ages = men.map((p) => ageAt(p, year)), problems: string[] = [];
  for (const c of s.clubs.values()) { if (c.squad.length !== 25 || c.squad.filter((p) => p.position === 'GK').length < 2) problems.push('a squad is not whole'); if (new Set(c.squad.map((p) => p.number)).size !== c.squad.length) problems.push('two men wear one number'); }
  if (new Set(men.map((p) => p.id)).size !== men.length || men.some((p) => !s.players.has(p.id))) problems.push('a player is there twice, or missing');
  if (s.clubs.size !== 20) problems.push('a division does not have twenty clubs');
  if (men.some((p) => Object.entries(p.attributes).some(([k, v]) => !(v >= 1 && v <= 99) || !(p.limits[k as keyof typeof p.limits] >= 1)))) problems.push('an attribute is out of range');
  while (s.round < lastRound(s)) playRound(s);
  const table = tableOf(s), bonds = xis.flatMap((l) => l.xi.flatMap((p, i) => l.xi.slice(i + 1).map((q) => understanding(s.pairs, p.id, q.id))));
  return { year, division: s.division as 1 | 2, overall: mean(strong), best: Math.max(...strong), worst: Math.min(...strong), age: mean(ages), old: ages.filter((a) => a >= 33).length / 16, young: ages.filter((a) => a <= 20).length / 16, stars: men.filter((p) => p.ability >= 85).length, goals: s.results.reduce((a, r) => a + r.score[0] + r.score[1], 0) / 380, champion: table[0]!.club, bond: mean(bonds), now: mean([...s.players.values()].filter((p) => p.apps >= 15).map((p) => p.memory.now)), risen: up.map((id) => table.findIndex((r) => r.club === id) + 1), problems };
}
/** The second division is played in a thread of its own */
const beside = (season: Season, year: number) => new Promise<{ season: Season; row: Year }>((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { season, year } }); w.once('message', done); w.once('error', fail); });
async function play(world: number, years: number): Promise<{ rows: Year[] }> {
  const seed = `years/${world}`, first = makeWorld(createRng(seed), seed), rows: Year[] = [];
  let ss: [Season, Season] = [startSeason(first, 1), startSeason(first, 2)], up: number[] = [];
  for (let y = 0; y < years; y++) {
    const { world: w } = ss[0];
    const other = beside(ss[1], w.year), row = look(ss[0], w.year, up), two = await other;
    ss = [ss[0], two.season]; rows.push(row, two.row);
    const t = turnYear(w, ss);
    up = t.moved.filter((m) => m.to === 1).map((m) => m.club); ss = [t.seasons[0], t.seasons[1]];
  }
  return { rows };
}
if (!isMainThread) {
  const x = workerData as { world: number; years: number; season?: Season; year: number };
  if (x.season) { const row = look(x.season, x.year, []); parentPort!.postMessage({ season: x.season, row }); } else parentPort!.postMessage(await play(x.world, x.years));
}
else {
  const [leagues = 4, years = 20, from = 1] = process.argv.slice(2).map(Number), begin = performance.now(), jobs = Array.from({ length: leagues }, (_, i) => ({ world: from + i, years }));
  const run = (job: { world: number; years: number }) => new Promise<Awaited<ReturnType<typeof play>>>((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: job }); w.once('message', done); w.once('error', fail); });
  const out: Awaited<ReturnType<typeof play>>[] = [], most = Math.max(1, Math.floor((availableParallelism() - 2) / 2));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(leagues, most) }, async () => { while (next < jobs.length) { const i = next++; out[i] = await run(jobs[i]!); } }));
  // the first league once more, for two years, to prove that it repeats
  const again = await run({ world: from, years: Math.min(2, years) });
  let bad = 0;
  const say = (ok: boolean, text: string) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${text}`); }, all = out.flatMap((o) => o.rows), problems = [...new Set(all.flatMap((r) => r.problems))], results = (o: { rows: Year[] }) => JSON.stringify(o.rows.slice(0, again.rows.length));
  say(results(again) === results(out[0]!), 'the same league gives the same years'); say(!problems.length, `nothing broken${problems.length ? `: ${problems.join('; ')}` : ''}`);
  const first = all[0]!.year;
  for (const d of [1, 2]) {
    console.log(`\nDivision ${d}`);
    for (let y = 0; y < years; y++) { const r = all.filter((x) => x.division === d && x.year === first + y), m = (f: (x: Year) => number, n = 1) => mean(r.map(f)).toFixed(n).padStart(5); console.log(`     ${first + y}  starters ${m((x) => x.overall)} (${m((x) => x.worst)} to ${m((x) => x.best)})  goals ${m((x) => x.goals, 2)}  age ${m((x) => x.age)}  33 and over ${m((x) => x.old)}  20 and under ${m((x) => x.young)}  85 and over ${m((x) => x.stars)}  understanding ${m((x) => x.bond)}  level ${m((x) => x.now, 2)}`); }
    const at = (y: number) => mean(all.filter((x) => x.division === d && x.year === first + y).map((x) => x.overall)), far = Math.max(...Array.from({ length: years }, (_, y) => Math.abs(at(y) - at(0))));
    say(far < 2, `the average starter moves by at most ${far.toFixed(2)} (wanted under 2)`);
    const goals = mean(all.filter((x) => x.division === d).map((x) => x.goals)); const [lo, hi] = between('goals'); say(goals >= lo && goals <= hi, `goals a match ${goals.toFixed(2)} (wanted ${lo} to ${hi})`);
    const most = out.map((o) => { const n = new Map<number, number>(); for (const r of o.rows) if (r.division === d) n.set(r.champion, (n.get(r.champion) ?? 0) + 1); return [Math.max(...n.values()), n.size]; });
    if (years >= 10) say(most.every(([m]) => m! <= years / 2) || d === 2, `most titles for one club: ${most.map(([m, n]) => `${m} of ${years} (${n} champions)`).join(', ')} (wanted at most half)`);
  }
  const risen = all.flatMap((r) => r.risen), down = risen.filter((p) => p >= 18).length / Math.max(1, risen.length);
  if (risen.length) say(Math.abs(down - STRAIGHT_DOWN) <= 0.15, `${(100 * down).toFixed(0)}% of ${risen.length} promoted clubs go straight back down (wanted ${(100 * STRAIGHT_DOWN - 15).toFixed(0)} to ${(100 * STRAIGHT_DOWN + 15).toFixed(0)}). They finish ${mean(risen).toFixed(1)} on average, the best ${Math.min(...risen)}`);
  console.log(`\n${leagues} leagues of ${years} years in ${((performance.now() - begin) / 1000).toFixed(0)} s. ${bad} missed.`);
  if (bad) process.exitCode = 1;
}
