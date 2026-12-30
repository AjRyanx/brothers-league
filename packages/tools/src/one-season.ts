/** One season of one division, played to the end, and everything `seasons.ts` and `balance.ts` want to know about it */
import { createHash } from 'node:crypto';
import { LEAGUE, lastRound, longestRun, makeWorld, pickLineup, playRound, rateTeam, startSeason, tableOf, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';

export interface Job { world: number; division: 1 | 2; /** only the first so many rounds, to try something out */ rounds?: number }
/** `played`: matches. `play`: how it is played, a match: crosses, duels, tackles won or lost, shots from far and how far out they are */
export interface Report extends Job { played: number; play: Record<'crosses' | 'duels' | 'tackles' | 'far' | 'metres', number>; hash: string; goals: number; home: number; draw: number; away: number; points: number[]; bestPlace: number; error: number; injuries: number; suspensions: number; top: number; tens: number; assists: number; tenAssists: number; assisted: number; sheets: number; bestSheets: number; strikers: number; philosophies: number; systems: number; used: number; setGoals: number; styles: [string, number, number, number][]; biggest: number; yellows: number; reds: number; /** sums over the season */ st: Record<'sh' | 'on' | 'foul' | 'cor' | 'off' | 'pas' | 'ok', number>; pens: number; champion: string; problems: string[] }

/** One whole season, every match of it */
export function oneSeason({ world, division, rounds }: Job, K: Tunables = TUNED): Report {
  const problems: string[] = [], seed = `season-check/${world}`, s = startSeason(makeWorld(createRng(seed), seed), division), hash = createHash('sha256');
  const st = { sh: 0, on: 0, foul: 0, cor: 0, off: 0, pas: 0, ok: 0 }; let pens = 0, yellows = 0, reds = 0, setGoals = 0, open = 0;
  const play = { crosses: 0, duels: 0, tackles: 0, far: 0, metres: 0 }, last = Math.min(lastRound(s), rounds ?? Infinity);
  while (s.round < last) for (const m of playRound(s, K, true)) { // throws on an illegal team
    hash.update(JSON.stringify([m.home, m.away, m.score, m.match.st]));
    for (const e of m.match.rec) if (e.action === 'cross') play.crosses++; else if (e.action === 'dribble') play.duels++; else if (e.action === 'tackle') play.tackles++; else if (e.action === 'shot') { const d = e.factors?.distance ?? 0; play.metres += d; if (d > 17.5) play.far++; }
    for (const e of m.match.rec) if (e.action === 'shot' && e.outcome === 'goal') { open++; if (e.factors!.set) setGoals++; } else if (e.action === 'restart' && e.outcome === 'pen') pens++;
    for (const t of m.match.st) { yellows += t.yel; reds += t.red; for (const k of Object.keys(st) as (keyof typeof st)[]) st[k] += t[k]; }
  }
  const met = new Set(s.results.map((r) => `${r.home}-${r.away}`)), n = s.clubs.size;
  if (!rounds && s.results.length !== n * (n - 1) || met.size !== s.results.length) problems.push('a fixture is missing or was played twice');
  if (longestRun(s.fixtures) > 2) problems.push('three home or away games in a row');
  const table = tableOf(s), goals = s.results.reduce((a, r) => a + r.score[0] + r.score[1], 0);
  if (table.reduce((a, r) => a + r.scored - r.conceded, 0) !== 0 || (!rounds && table.some((r) => r.played !== LEAGUE.rounds))) problems.push('the table does not add up');
  const scored = [...s.players.values()].reduce((a, p) => a + p.goals, 0);
  if (scored !== goals) problems.push(`players scored ${scored}, the table says ${goals}`);
  const strength = new Map([...s.clubs.values()].map((c) => [c.id, rateTeam(pickLineup(c.squad, c.system)!).overall]));
  const expected = [...strength].sort((a, b) => b[1] - a[1]).map(([id]) => id), place = (id: number) => table.findIndex((r) => r.club === id) + 1;
  const men = [...s.players.values()], sheets = new Map<number, number>(); for (const m of s.results) for (const [c, against] of [[m.home, m.score[1]], [m.away, m.score[0]]] as const) if (!against) sheets.set(c, (sheets.get(c) ?? 0) + 1);
  const count = (f: (d: number) => boolean) => s.results.filter((r) => f(r.score[0] - r.score[1])).length;
  return {
    world, division, played: s.results.length, play, problems, goals, yellows, reds, st, pens, hash: hash.digest('hex'), home: count((d) => d > 0), draw: count((d) => d === 0), away: count((d) => d < 0), points: table.map((r) => r.points),
    bestPlace: place(expected[0]!), error: expected.reduce((a, id, i) => a + Math.abs(place(id) - i - 1), 0) / n, injuries: s.injuries, suspensions: s.suspensions,
    strikers: (100 * [...s.clubs.values()].flatMap((c) => c.squad).filter((p) => p.position === 'ST').reduce((a, p) => a + s.players.get(p.id)!.goals, 0)) / goals, philosophies: Math.max(...[...s.bosses.values()].map((b) => (b.switched ? 1 : 0))), systems: [...s.bosses.values()].reduce((a, b) => a + b.systems, 0) / n,
    used: [...s.clubs.values()].reduce((a, c) => a + c.squad.filter((p) => s.players.get(p.id)!.apps >= 5).length, 0) / n, setGoals: (100 * setGoals) / Math.max(1, open),
    styles: [...s.clubs.values()].map((c) => [c.manager.philosophy, expected.indexOf(c.id) + 1 - place(c.id), 1, 0]),
    top: Math.max(...men.map((p) => p.goals)), tens: men.filter((p) => p.goals >= 10).length, assists: Math.max(...men.map((p) => p.assists)), tenAssists: men.filter((p) => p.assists >= 10).length, assisted: (100 * men.reduce((a, p) => a + p.assists, 0)) / goals,
    sheets: [...sheets.values()].reduce((a, v) => a + v, 0), bestSheets: Math.max(0, ...sheets.values()), biggest: Math.max(...s.results.map((r) => Math.abs(r.score[0] - r.score[1]))), champion: s.clubs.get(table[0]!.club)!.name,
  };
}
