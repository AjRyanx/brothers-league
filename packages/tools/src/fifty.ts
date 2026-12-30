/**
 * Seasons in a row through the game itself, with matches, transfers, money, staff and coaches. Plan: Transfers and Seasons (v2), sections 17 and 18, step 11. It only measures.
 * npm run fifty -- [leagues=5] [seasons=10] [first=0] [file]    leagues side by side, about as many as the computer can carry
 * npm run fifty -- spender [years=5] [seed]    one manager who buys on credit whatever the bank allows, with made-up results: does debt stop him?
 * Two managers sit in every league and do nothing (clubs 10 and 9). With `file`, every season is added to it as a line of JSON.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { Rung } from '@bl/engine';
import { Crew, Game } from '@bl/server';
import { playOut } from '../../server/test/playout.ts';
import type { Command, Commands } from '../../server/src/protocol.ts';

export interface Row { league: number; season: number; champion: number; /** promoted a year ago, and how many of them went down again */ up: number; down: number; /** the best eleven of each division on 1 July: average, worst and best club */ strong: [number, number, number][]; /** market price in the middle, of the 50 dearest, and of all together */ price: [number, number, number]; /** computer clubs: money together, and the poorest */ money: number; poorest: number; wages: number; /** men without a club, and squads */ free: number; squads: [number, number]; age: number; moves: number; coaches: number; seconds: number; wrong: string[] }
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), cash = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : `${Math.round(v / 1e3)}k`), me = fileURLToPath(import.meta.url), lv = (r: { ovr?: number; view: { step: Rung } }) => r.ovr ?? { star: 86, starter: 80, squad: 74, backup: 68, not: 60 }[r.view.step];

async function play(league: number, seasons: number, say: (r: Row) => void): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'bl-fifty-')), crew = new Crew(1), g = new Game(dir, crew), humans = [10, 9], away = new Set([1, 2]), ask = <K extends Command>(c: K, a?: Commands[K][0]): Promise<Commands[K][1]> => g.run(c, a as never, 1);
  try {
    g.create('Fifty', `fifty-${league}`, humans.map((club, i) => ({ name: ['Leo', 'Dan'][i]!, g: 'm' as const, face: i, club }))); const { file } = (await ask('saves'))[0]!;
    const read = <T>(sql: string): T[] => { const db = new DatabaseSync(join(dir, file), { readOnly: true }); try { return db.prepare(sql).all() as T[]; } finally { db.close(); } };
    const look = async (): Promise<Omit<Row, 'league' | 'season' | 'champion' | 'up' | 'down' | 'coaches' | 'seconds' | 'moves'>> => {
      const wrong: string[] = [], clubs = read<{ id: number; division: number; abroad: number }>('SELECT id, division, abroad FROM clubs'), men = read<{ id: number; club: number | null; ability: number; born: string }>('SELECT p.id, k.club_id AS club, p.ability, p.born FROM players p LEFT JOIN contracts k ON k.player_id = p.id'), by = Map.groupBy(men.filter((m) => m.club !== null), (m) => m.club!), rows = await ask('market'), prices = rows.filter((r) => r.club !== undefined && r.price > 0).map((r) => r.price).sort((a, b) => b - a), budgets = read<{ club: number; money: number; wages: number }>('SELECT club_id AS club, money, wages FROM budgets').filter((b) => !humans.includes(b.club)), year = (await ask('home')).year, home = clubs.filter((c) => !c.abroad);
      if (new Set(rows.map((r) => r.id)).size !== rows.length) wrong.push('somebody is in the market twice'); if (budgets.some((b) => b.money < 0)) wrong.push('a computer club is below zero');
      const eleven = (id: number) => mean((by.get(id) ?? []).map((m) => m.ability).sort((a, b) => b - a).slice(0, 11)), sizes = home.filter((c) => !humans.includes(c.id)).map((c) => by.get(c.id)?.length ?? 0); if (Math.min(...sizes) < 16) wrong.push(`a squad of ${Math.min(...sizes)}`);
      return { strong: [1, 2].map((d) => { const v = home.filter((c) => c.division === d && !humans.includes(c.id)).map((c) => eleven(c.id)); return [mean(v), Math.min(...v), Math.max(...v)]; }), price: [prices[prices.length >> 1]!, mean(prices.slice(0, 50)), prices.reduce((a, b) => a + b, 0)], money: budgets.reduce((a, b) => a + b.money, 0), poorest: Math.min(...budgets.map((b) => b.money)), wages: budgets.reduce((a, b) => a + b.wages, 0), free: rows.filter((r) => r.club === undefined && !r.abroad).length, squads: [Math.min(...sizes), Math.max(...sizes)], age: mean([...by.values()].flat().map((m) => year - Number(m.born.slice(0, 4)))), wrong };
    };
    const names = async () => new Map((await ask('world')).filter((c) => c.coach).map((c) => [c.id, c.coach!.name])), of = () => new Set(read<{ id: number }>('SELECT id FROM clubs WHERE division = 1 AND abroad = 0').map((c) => c.id));
    let up: number[] = [], was = of(), had = await names(), clubOf = new Map(read<{ p: number; c: number }>('SELECT player_id AS p, club_id AS c FROM contracts').map((r) => [r.p, r.c])); { const l = await look(); say({ league, season: 0, champion: 0, up: 0, down: 0, moves: 0, coaches: 0, seconds: 0, ...l }); }
    for (let n = 1; n <= seasons; n++) {
      const begin = performance.now(), before = (await ask('history')).length; for (let i = 0; (await ask('history')).length === before; i++) { if (i > 500) throw new Error('the season does not end'); await g.matchday(away); }
      const t = (await ask('history'))[0]!.tables[0], now = of(), coach = await names(), at = new Map(read<{ p: number; c: number }>('SELECT player_id AS p, club_id AS c FROM contracts').map((r) => [r.p, r.c])), l = await look();
      say({ league, season: n, champion: t[0]!.club, up: up.length, down: up.filter((c) => !now.has(c)).length, moves: [...at].filter(([p, c]) => clubOf.has(p) && clubOf.get(p) !== c).length, coaches: [...coach].filter(([c, name]) => had.has(c) && had.get(c) !== name).length, seconds: (performance.now() - begin) / 1000, ...l });
      up = [...now].filter((c) => !was.has(c)); was = now; had = coach; clubOf = at;
    }
  } finally { g.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
}
/** Buys the dearest men he can get on credit in every window, turns money into wages, sells only his cheapest men, and never looks at the bank */
async function spender(years: number, seed: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'bl-spender-')), crew = new Crew(2), g = new Game(dir, crew), ask = <K extends Command>(c: K, a?: Commands[K][0]): Promise<Commands[K][1]> => g.run(c, a as never, 1);
  try {
    g.create('Spender', seed, [{ name: 'Leo', g: 'm', face: 1, club: 10 }], true); let last = '', bought = 0; const letters = new Set<string>();
    for (let h = await ask('home'); h.year < 2026 + years; h = await ask('home')) {
      if (h.date.slice(0, 7) !== last) { last = h.date.slice(0, 7); const m = await ask('money'), d = m.debt; console.log(`${h.date}  money ${cash(m.money).padStart(7)}  step ${d.step}  interest ${cash(d.interest)}  points off ${d.points}  men ${m.men.length}  bought ${bought}  place ${h.table.findIndex((r) => r.club === 10) + 1}`); bought = 0; }
      for (const q of h.inbox) if (/bank|points|is sold|debt/i.test(q.subject)) letters.add(`${q.date} ${q.subject}`);
      if (h.window) {
        let n = 0; const m = await ask('money'), mine = m.men.length; for (const p of [...m.men].sort((a, b) => a.worth - b.worth).slice(0, Math.max(0, mine - 21))) if (p.listed === undefined) await ask('list', { player: p.id, price: Math.max(1000, Math.round(p.worth * 0.6)) }).catch(() => undefined);
        for (const b of (await ask('deals')).bids.filter((q) => q.state === 'open' && q.kind === 'list')) await ask('bid', { id: b.id, answer: 'yes' }).catch(() => undefined);
        if (m.money > 6e6 && m.wages - m.bill < 3e5) await ask('budget', { wages: m.wages + 3e5 }).catch(() => undefined);
        for (const r of (await ask('market')).filter((q) => q.club !== undefined && q.club !== 10).sort((a, b) => b.price - a.price).slice(0, 150)) { if (n >= 2 || mine + n >= 28) break; const f = await ask('deal', { player: r.id }).catch(() => undefined); if (!f || f.closed || !f.comes || f.open || f.asks > f.bank.spend || f.wants > f.wages) continue; if (await ask('offer', { player: r.id, fee: f.asks, wage: f.wants, ends: f.ends.at(-1)! }).catch(() => undefined)) n++; } bought += n; }
      else if (h.date.slice(5) >= '08-16' && !h.over) { const { file } = (await ask('saves'))[0]!; await ask('close'); playOut(join(dir, file), `${h.date.slice(5) < '12-31' ? h.year : h.year + 1}-${h.date.slice(5) > '08-15' ? '12-31' : '05-31'}`, '', true); await ask('open', { file }); }
      await g.matchday(new Set());
    }
    console.log([...letters].join('\n'));
  } finally { g.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
}
export function summary(rows: readonly Row[]): string {
  const real = rows.filter((r) => r.season), leagues = [...Map.groupBy(rows, (r) => r.league).values()], years = [...new Set(rows.map((r) => r.season))].sort((a, b) => a - b), at = (y: number, f: (r: Row) => number) => mean(rows.filter((r) => r.season === y).map(f));
  const up = real.reduce((a, r) => a + r.up, 0), down = real.reduce((a, r) => a + r.down, 0), most = leagues.map((l) => { const n = new Map<number, number>(); for (const r of l) if (r.season) n.set(r.champion, (n.get(r.champion) ?? 0) + 1); return `${Math.max(0, ...n.values())} of ${l.length - 1} (${n.size} champions)`; });
  return [`${real.length} seasons in ${leagues.length} leagues`, 'year  div 1 (worst-best)   div 2 (worst-best)   middle price  top 50  all prices  clubs’ money  poorest  wages  free  squads  age  moves  new coaches',
    ...years.map((y) => `${String(y).padStart(4)}  ${[0, 1].map((d) => `${at(y, (r) => r.strong[d]![0]).toFixed(1)} (${at(y, (r) => r.strong[d]![1]).toFixed(1)}-${at(y, (r) => r.strong[d]![2]).toFixed(1)})`).join('   ')}   ${cash(at(y, (r) => r.price[0])).padStart(9)}  ${cash(at(y, (r) => r.price[1])).padStart(7)}  ${cash(at(y, (r) => r.price[2])).padStart(8)}  ${cash(at(y, (r) => r.money)).padStart(9)}  ${cash(at(y, (r) => r.poorest)).padStart(7)}  ${cash(at(y, (r) => r.wages)).padStart(6)}  ${at(y, (r) => r.free).toFixed(0).padStart(4)}  ${at(y, (r) => r.squads[0]).toFixed(0)}-${at(y, (r) => r.squads[1]).toFixed(0)}  ${at(y, (r) => r.age).toFixed(1)}  ${at(y, (r) => r.moves).toFixed(0)}  ${at(y, (r) => r.coaches).toFixed(1)}`),
    `most titles for one club: ${most.join(', ')} (wanted at most half)`, `promoted clubs that went straight down: ${down} of ${up}, ${((100 * down) / Math.max(1, up)).toFixed(0)}% (wanted 35 to 65)`, `wrong: ${[...new Set(rows.flatMap((r) => r.wrong))].join('; ') || 'nothing'}`].join('\n');
}
const [mode, second, third, file] = process.argv.slice(2);
if (mode === 'one') { await play(Number(second), Number(third), (r) => console.log(JSON.stringify(r))); process.exit(0); }
else if (mode === 'spender') { await spender(Number(second ?? 5), third ?? 'spender'); process.exit(0); }
else if (import.meta.main) {
  const leagues = Number(mode ?? 5), seasons = Number(second ?? 10), first = Number(third ?? 0), rows: Row[] = []; let next = first;
  // every league is a program of its own, each with one thread for matches
  const one = (league: number) => new Promise<void>((done) => { const p = spawn(process.execPath, [me, 'one', String(league), String(seasons)], { stdio: ['ignore', 'pipe', 'inherit'] }); createInterface(p.stdout).on('line', (line) => { if (!line.startsWith('{')) return; const r = JSON.parse(line) as Row; rows.push(r); if (file) appendFileSync(file, line + '\n'); console.log(`league ${r.league} season ${r.season}: ${r.seconds.toFixed(0)} s${r.wrong.length ? ` WRONG ${r.wrong.join('; ')}` : ''}`); }); p.on('close', (code) => { if (code) { console.error(`league ${league} stopped with ${code}`); process.exitCode = 1; } done(); }); });
  await Promise.all(Array.from({ length: Math.min(leagues, Math.max(1, availableParallelism() - 4)) }, async () => { while (next < first + leagues) await one(next++); })); console.log(summary(rows));
}
