/**
 * Goals, crosses and assists of wide men over whole seasons, with real tables and AI managers. It only measures. Plan: Wing Play and Playstyles (v1), step 7.
 * npm run wide -- [seasons=8]    a season is one division; Division 1 and 2 take turns
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { COUNTED, type Counted, lastRound, makeWorld, playRound, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { usual } from './premier.ts';

type Sum = Record<Counted, number>;
interface Out { matches: number; by: Record<string, Sum>; /** each man's goals and assists in all positions, with where he played most */ men: { pos: string; goals: number; assists: number; crosses: number; minutes: number }[] }
const none = (): Sum => Object.fromEntries(COUNTED.map((k) => [k, 0])) as Sum;
function season(i: number): Out {
  const seed = `wide/${i >> 1}`, s = startSeason(makeWorld(createRng(seed), seed), i % 2 ? 2 : 1), by: Out['by'] = {}, men = new Map<number, { goals: number; assists: number; crosses: number; minutes: number; at: Record<string, number> }>(); let matches = 0;
  while (s.round < lastRound(s)) for (const g of playRound(s)) { matches++; for (const n of g.numbers) { const b = (by[n.position] ??= none()), m = men.get(n.id) ?? { goals: 0, assists: 0, crosses: 0, minutes: 0, at: {} }; for (const k of COUNTED) b[k] += n[k]; m.goals += n.goals; m.assists += n.assists; m.crosses += n.crosses; m.minutes += n.minutes; m.at[n.position] = (m.at[n.position] ?? 0) + n.minutes; men.set(n.id, m); } }
  return { matches, by, men: [...men.values()].map(({ at, ...m }) => ({ ...m, pos: Object.entries(at).sort((a, b) => b[1] - a[1])[0]![0] })) };
}
if (!isMainThread) parentPort!.on('message', (i: number) => parentPort!.postMessage(season(i)));
else {
  const n = Number(process.argv[2] ?? 8), out: Out[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, Math.max(1, availableParallelism() - 3)) }, () => new Promise<void>((done, fail) => { const w = new Worker(new URL(import.meta.url)), go = () => { if (next < n) w.postMessage(next++); else { void w.terminate(); done(); } }; w.on('message', (o: Out) => { out.push(o); go(); }); w.once('error', fail); go(); })));
  const matches = out.reduce((a, o) => a + o.matches, 0), KIND: Record<string, string[]> = { wingers: ['LW', 'RW', 'LM', 'RM'], 'full-backs': ['LB', 'RB', 'LWB', 'RWB'], strikers: ['ST', 'CF'], 'attacking midfield': ['AM', 'CAM'], midfield: ['CM', 'DM', 'CDM'], 'centre-backs': ['CB'] };
  const sum = (pos: string[], k: Counted) => out.reduce((a, o) => a + pos.reduce((b, p) => b + (o.by[p]?.[k] ?? 0), 0), 0), every = [...new Set(out.flatMap((o) => Object.keys(o.by)))], all = (k: Counted) => sum(every, k), pc = (a: number, b: number) => `${((100 * a) / b).toFixed(1)}%`;
  console.log(`${n} seasons, ${matches} matches. Positions seen: ${every.join(' ')}\ngoals a match ${(all('goals') / matches).toFixed(2)} (Premier League ${usual('goals').toFixed(2)}), assisted ${pc(all('assists'), all('goals'))} (${usual('assisted').toFixed(1)}%)\ncrosses a team and match ${(all('crosses') / matches / 2).toFixed(1)}, found a man ${pc(all('crosses_ok'), all('crosses'))}`);
  console.log(['', 'goals', 'assists', 'crosses', 'g/90', 'a/90', 'cross/90', 'found', 'shots/90', 'xG/90', 'past/90'].map((t, i) => (i ? t.padStart(9) : t.padEnd(20))).join(''));
  for (const [name, pos] of Object.entries(KIND)) { const min = sum(pos, 'minutes'), p90 = (k: Counted, d = 2) => ((90 * sum(pos, k)) / min).toFixed(d); if (min) console.log([name, pc(sum(pos, 'goals'), all('goals')), pc(sum(pos, 'assists'), all('assists')), pc(sum(pos, 'crosses'), all('crosses')), p90('goals'), p90('assists'), p90('crosses'), pc(sum(pos, 'crosses_ok'), sum(pos, 'crosses')), p90('shots'), p90('xg'), p90('past')].map((t, i) => (i ? t.padStart(9) : t.padEnd(20))).join('')); }
  const games = matches / out.length / 8, top = (k: 'goals' | 'assists') => out.map((o) => o.men.filter((m) => KIND.wingers!.includes(m.pos)).sort((a, b) => b[k] - a[k]).slice(0, 5).map((m) => m[k]).join(' ')).join(' | ');
  console.log(`a season has ${games.toFixed(0)} matches for a club, the Premier League 38\nfive wingers with most goals, by season: ${top('goals')}\nand assists: ${top('assists')}`);
}
