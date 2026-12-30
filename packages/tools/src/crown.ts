/**
 * Plays whole seasons of The Crown through the game itself, with cups, transfers and money, and checks them against the plan's aims (section 12).
 * npm run crown -- [leagues=8] [seasons=5] [first=0] [file]
 * Nobody manages: the one brother (club 10) is away all the time, so his assistant picks the team and nothing is bought for him.
 * With `file`, every season is added to it as one line of JSON as soon as it is over.
 */
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { LEAGUE } from '@bl/engine';
import { Crew, Game } from '@bl/server';
import type { Command, Commands, TableLine } from '../../server/src/protocol.ts';

export interface SeasonRow {
  league: number; season: number; champion: number; points: number; best: number; bestWon: boolean;
  /** could the second still catch the leader before the last matchday, and with three to go */ openLast?: boolean; openThree?: boolean;
  /** champion's strength and place in strength at the start */ rank: number; goals: number; cup?: number; euro?: number;
  /** of the two clubs that came up, how many stayed */ stayed?: number; brother: number; spread: number; seconds: number;
}

async function play(league: number, seasons: number, say: (r: SeasonRow) => void): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'bl-crown-')), crew = new Crew(1), g = new Game(dir, crew);
  const ask = <K extends Command>(c: K, a?: Commands[K][0]): Promise<Commands[K][1]> => g.run(c, a as never, 1);
  g.create('Crown', `crown-${league}`, [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const away = new Set([1]);
  let up: number[] = [];
  for (let n = 0; n < seasons; n++) {
    const begin = performance.now(), start = (await ask('table', { division: 1 })).table, was2 = (await ask('table', { division: 2 })).table.map((r) => r.club);
    const strength = [...start].sort((a, b) => b.ovr - a.ovr), had = (await ask('history')).length;
    up = start.map((r) => r.club).filter((c) => n > 0 && up.includes(c));
    let openLast: boolean | undefined, openThree: boolean | undefined, weekends = 0;
    for (;;) {
      const t0 = performance.now();
      await g.matchday(away);
      if (++weekends > 500) throw new Error('the season does not end');
      const home = await ask('home');
      if (process.env.CROWN_TRACE) console.error(`weekend ${weekends}: ${home.date}, round ${home.round}, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      if ((await ask('history')).length > had) break;
      const left = LEAGUE.rounds - home.round, t: TableLine[] = home.table;
      if (left === 1 && openLast === undefined) openLast = t[0]!.points - t[1]!.points <= 3;
      if (left === 3 && openThree === undefined) openThree = t[0]!.points - t[1]!.points <= 9;
    }
    const past = (await ask('history'))[0]!, t = past.tables[0], champion = t[0]!.club, rank = strength.findIndex((r) => r.club === champion) + 1;
    say({ league, season: n + 1, champion, points: t[0]!.points, best: strength[0]!.club, bestWon: rank === 1, openLast, openThree, rank,
      goals: t.reduce((a, r) => a + r.scored, 0) / (t.reduce((a, r) => a + r.played, 0) / 2), cup: cupWinner(past.cup), euro: cupWinner(past.euro),
      ...(up.length && { stayed: up.filter((c) => t.findIndex((r) => r.club === c) < LEAGUE.clubs - LEAGUE.move).length }),
      brother: t.findIndex((r) => r.club === 10) + 1, spread: strength[0]!.ovr - strength.at(-1)!.ovr, seconds: (performance.now() - begin) / 1000 });
    const now = (await ask('table', { division: 1 })).table.map((r) => r.club);
    up = now.filter((c) => was2.includes(c));
  }
  g.close();
  await crew.close();
  rmSync(dir, { recursive: true, force: true });
}

function cupWinner(f: { home: number; away: number; score: [number, number]; pens?: [number, number] } | undefined): number | undefined {
  if (!f) return undefined;
  const s = f.pens ?? f.score;
  return s[0] > s[1] ? f.home : f.away;
}

if (process.argv[2] === 'one') {
  await play(Number(process.argv[3]), Number(process.argv[4]), (r) => console.log(JSON.stringify(r)));
  process.exit(0);
} else {
  const [leagues = 8, seasons = 5, first = 0] = process.argv.slice(2, 5).map(Number), file = process.argv[5], rows: SeasonRow[] = [];
  let next = first;
  // every league is a program of its own: the game keeps its match threads to itself
  const one = (league: number) => new Promise<void>((done) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), 'one', String(league), String(seasons)], { stdio: ['ignore', 'pipe', 'inherit'] });
    createInterface(p.stdout).on('line', (line) => { if (!line.startsWith('{')) return; const r = JSON.parse(line) as SeasonRow; rows.push(r); if (file) appendFileSync(file, line + '\n'); console.log(`league ${r.league} season ${r.season}: club ${r.champion} (${r.rank}. strongest) ${r.points} points, goals ${r.goals.toFixed(2)}, ${r.seconds.toFixed(0)} s`); });
    p.on('close', (code) => { if (code) { console.error(`league ${league} stopped with ${code}`); process.exitCode = 1; } done(); });
  });
  await Promise.all(Array.from({ length: Math.min(leagues, Math.max(1, availableParallelism() - 2)) }, async () => { while (next < first + leagues) await one(next++); }));
  console.log(summary(rows));
}

export function summary(rows: readonly SeasonRow[]): string {
  const share = (v: (boolean | undefined)[]) => { const known = v.filter((x) => x !== undefined); return `${(100 * known.filter(Boolean).length / Math.max(1, known.length)).toFixed(0)}% of ${known.length}`; };
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
  const leagues = [...Map.groupBy(rows, (r) => r.league).values()], titles = leagues.map((l) => { const n = new Map<number, number>(); for (const r of l) n.set(r.champion, (n.get(r.champion) ?? 0) + 1); return { champions: n.size, most: Math.max(...n.values()), of: l.length }; });
  const stayed = rows.flatMap((r) => (r.stayed === undefined ? [] : [r.stayed]));
  return [
    `seasons ${rows.length} in ${leagues.length} leagues`,
    `second club still in it on the last day: ${share(rows.map((r) => r.openLast))} (want 40% or more)`,
    `the same with three matchdays left: ${share(rows.map((r) => r.openThree))}`,
    `strongest club wins the title: ${share(rows.map((r) => r.bestWon))} (want 35 to 50%), champion's strength rank ${mean(rows.map((r) => r.rank)).toFixed(1)} on average`,
    `champions per league: ${titles.map((t) => `${t.champions} in ${t.of}`).join(', ')}; most titles for one club: ${titles.map((t) => t.most).join(', ')}`,
    `home club wins the Continental Cup: ${share(rows.map((r) => (r.euro === undefined ? undefined : r.euro <= 32)))} (want about 20%)`,
    `at least one promoted club stays up: ${share(stayed.map((s) => s > 0))} (want most seasons)`,
    `goals a match ${mean(rows.map((r) => r.goals)).toFixed(2)}, champion's points ${mean(rows.map((r) => r.points)).toFixed(0)}`,
    `strength, best to worst at the start: season 1 ${mean(rows.filter((r) => r.season === 1).map((r) => r.spread)).toFixed(1)}, last season ${mean(rows.filter((r) => r.season === Math.max(...rows.map((q) => q.season))).map((r) => r.spread)).toFixed(1)}`,
    `the idle brother finishes ${mean(rows.map((r) => r.brother)).toFixed(1)} on average`,
  ].join('\n');
}
