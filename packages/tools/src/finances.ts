/**
 * Plays 50 seasons (5 leagues x 10 seasons) through the game itself with real Premier League money
 * and active staff/transfers for Big (1), Mid (9), and Small (16) human clubs.
 * Plan: Club Finances (v1), step 4 (Balance).
 * npm run finances -- [leagues=5] [seasons=10] [first=0]
 */
import { spawn } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { MONEY_JOBS } from '@bl/engine';
import { Crew, Game } from '@bl/server';
import type { Command, Commands } from '../../server/src/protocol.ts';

interface ClubStat {
  club: number;
  place: number;
  strong: number;
  money: number;
  wages: number;
  income: number;
  tickets: number;
  tv: number;
  shirts: number;
  sponsors: number;
  prize: number;
  share: number;
  maxDebtStep: number;
  endDebtStep: number;
}

interface Row {
  league: number;
  season: number;
  price: [number, number, number];
  aiMoney: number;
  aiPoorest: number;
  aiWages: number;
  clubs: ClubStat[];
  seconds: number;
  wrong: string[];
}

const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const cash = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : `${Math.round(v / 1e3)}k`);
const me = fileURLToPath(import.meta.url);
const HUMANS = [1, 9, 16] as const;

async function play(league: number, seasons: number, say: (r: Row) => void): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'bl-fin-')), crew = new Crew(1), g = new Game(dir, crew), away = new Set([1, 2, 3]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0], seat = 1): Promise<Commands[K][1]> => g.run(c, a as never, seat);
  try {
    g.create('Finances', `fin-${league}`, HUMANS.map((club, i) => ({ name: ['Big', 'Mid', 'Small'][i]!, g: 'm' as const, face: i, club })));
    const { file } = (await ask('saves'))[0]!;
    const read = <T>(sql: string): T[] => {
      const db = new DatabaseSync(join(dir, file), { readOnly: true });
      try { return db.prepare(sql).all() as T[]; } finally { db.close(); }
    };

    // Hand over football + money jobs to staff so human clubs renew, sell, and buy realistically
    for (let seat = 1; seat <= HUMANS.length; seat++) {
      await ask('jobs.set', { all: true }, seat);
      for (const job of MONEY_JOBS) await ask('jobs.set', { job, to: 'he' }, seat);
    }

    const signOpen = async () => {
      for (let seat = 1; seat <= HUMANS.length; seat++) {
        const sp = await ask('sponsors', undefined, seat);
        if (!sp) continue;
        for (const sl of sp.slots) {
          if (sl.offers?.length) await ask('sponsor.sign', { slot: sl.slot, pick: 0 }, seat).catch(() => undefined);
        }
      }
    };

    const baseLook = async () => {
      const wrong: string[] = [];
      const clubs = read<{ id: number; division: number; abroad: number }>('SELECT id, division, abroad FROM clubs');
      const men = read<{ id: number; club: number | null; ability: number }>('SELECT p.id, k.club_id AS club, p.ability FROM players p LEFT JOIN contracts k ON k.player_id = p.id');
      const by = Map.groupBy(men.filter((m) => m.club !== null), (m) => m.club!);
      const rows = await ask('market');
      const prices = rows.filter((r) => r.club !== undefined && r.price > 0).map((r) => r.price).sort((a, b) => b - a);
      const budgets = read<{ club: number; money: number; wages: number }>('SELECT club_id AS club, money, wages FROM budgets').filter((b) => !HUMANS.includes(b.club as 1 | 9 | 16));
      const home = clubs.filter((c) => !c.abroad);
      if (new Set(rows.map((r) => r.id)).size !== rows.length) wrong.push('duplicate in market');
      if (budgets.some((b) => b.money < 0)) wrong.push('AI club below zero');
      const sizes = home.filter((c) => !HUMANS.includes(c.id as 1 | 9 | 16)).map((c) => by.get(c.id)?.length ?? 0);
      if (Math.min(...sizes) < 16) wrong.push(`AI squad of ${Math.min(...sizes)}`);
      const eleven = (id: number) => mean((by.get(id) ?? []).map((m) => m.ability).sort((a, b) => b - a).slice(0, 11));
      return {
        price: [prices[prices.length >> 1]!, mean(prices.slice(0, 50)), prices.reduce((a, b) => a + b, 0)] as [number, number, number],
        aiMoney: budgets.reduce((a, b) => a + b.money, 0),
        aiPoorest: Math.min(...budgets.map((b) => b.money)),
        aiWages: budgets.reduce((a, b) => a + b.wages, 0),
        eleven,
        wrong,
      };
    };

    await signOpen();
    {
      const b = await baseLook();
      const clubs: ClubStat[] = [];
      for (let seat = 1; seat <= HUMANS.length; seat++) {
        const m = await ask('money', undefined, seat), a = await ask('ahead', undefined, seat);
        const income = a ? a.come.tickets + a.come.tv + a.come.shirts + a.come.sponsors + a.prize[0] : 0;
        clubs.push({
          club: HUMANS[seat - 1]!,
          place: [1, 9, 16][seat - 1]!,
          strong: b.eleven(HUMANS[seat - 1]!),
          money: m.money,
          wages: m.bill * 12,
          income,
          tickets: a?.come.tickets ?? 0,
          tv: a?.come.tv ?? 0,
          shirts: a?.come.shirts ?? 0,
          sponsors: a?.come.sponsors ?? 0,
          prize: a?.prize[0] ?? 0,
          share: a?.share ?? 0,
          maxDebtStep: m.debt.step,
          endDebtStep: m.debt.step,
        });
      }
      say({ league, season: 0, price: b.price, aiMoney: b.aiMoney, aiPoorest: b.aiPoorest, aiWages: b.aiWages, clubs, seconds: 0, wrong: b.wrong });
    }

    for (let n = 1; n <= seasons; n++) {
      const begin = performance.now();
      const before = (await ask('history')).length;
      await signOpen();
      const maxSteps = [0, 0, 0];
      let lastMonth = '';
      for (let i = 0; (await ask('history')).length === before; i++) {
        if (i > 500) throw new Error('the season does not end');
        const h = await ask('home');
        if (h.date.slice(0, 7) !== lastMonth) {
          lastMonth = h.date.slice(0, 7);
          for (let seat = 1; seat <= HUMANS.length; seat++) {
            const m = await ask('money', undefined, seat);
            if (m.debt.step > maxSteps[seat - 1]!) maxSteps[seat - 1] = m.debt.step;
          }
          if (h.date.slice(5, 7) === '06' || h.date.slice(5, 7) === '07') await signOpen();
        }
        await g.matchday(away);
      }
      const hist = await ask('history');
      const latest = hist[0]!;
      const seasonPrefix = `${latest.year}-`;
      const nextPrefix = `${latest.year + 1}-`;
      const b = await baseLook();
      const clubs: ClubStat[] = [];
      for (let seat = 1; seat <= HUMANS.length; seat++) {
        const clubId = HUMANS[seat - 1]!;
        const m = await ask('money', undefined, seat);
        const books = await ask('books', undefined, seat);
        const rows = books.filter((r) => (r.month >= `${seasonPrefix}07` && r.month <= `${nextPrefix}06`));
        const sum = (k: 'tickets' | 'tv' | 'tvPlace' | 'tvLive' | 'shirts' | 'sponsors' | 'prize' | 'wages') => rows.reduce((acc, r) => acc + r[k], 0);
        const tickets = sum('tickets'), tv = sum('tv') + sum('tvPlace') + sum('tvLive'), shirts = sum('shirts'), sponsors = sum('sponsors'), prize = sum('prize');
        const income = tickets + tv + shirts + sponsors + prize;
        const wages = sum('wages');
        const div = latest.tables[0]!.findIndex((r) => r.club === clubId);
        const place = div >= 0 ? div + 1 : 17 + latest.tables[1]!.findIndex((r) => r.club === clubId);
        clubs.push({
          club: clubId,
          place,
          strong: b.eleven(clubId),
          money: m.money,
          wages,
          income,
          tickets,
          tv,
          shirts,
          sponsors,
          prize,
          share: income > 0 ? wages / income : 0,
          maxDebtStep: Math.max(maxSteps[seat - 1]!, m.debt.step),
          endDebtStep: m.debt.step,
        });
      }
      say({ league, season: n, price: b.price, aiMoney: b.aiMoney, aiPoorest: b.aiPoorest, aiWages: b.aiWages, clubs, seconds: (performance.now() - begin) / 1000, wrong: b.wrong });
    }
  } finally {
    g.close();
    await crew.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

export function summary(rows: readonly Row[]): string {
  const real = rows.filter((r) => r.season > 0);
  const years = [...new Set(rows.map((r) => r.season))].sort((a, b) => a - b);
  const at = (y: number, f: (r: Row) => number) => mean(rows.filter((r) => r.season === y).map(f));
  const clubAt = (y: number, idx: number, f: (c: ClubStat) => number) => mean(rows.filter((r) => r.season === y).map((r) => f(r.clubs[idx]!)));

  const lines: string[] = [
    `${real.length} seasons in ${new Set(rows.map((r) => r.league)).size} leagues`,
    '',
    '== Prices & AI Clubs ==',
    'year  mid price  top 50   all prices  AI money   AI poorest  AI wages',
    ...years.map((y) =>
      `${String(y).padStart(4)}  ${cash(at(y, (r) => r.price[0])).padStart(9)}  ${cash(at(y, (r) => r.price[1])).padStart(7)}  ${cash(at(y, (r) => r.price[2])).padStart(10)}  ${cash(at(y, (r) => r.aiMoney)).padStart(9)}  ${cash(at(y, (r) => r.aiPoorest)).padStart(10)}  ${cash(at(y, (r) => r.aiWages)).padStart(8)}`
    ),
    '',
    '== Big (1) vs Mid (9) vs Small (16) Human Clubs ==',
  ];

  for (const [idx, label] of [[0, 'Big (club 1)'], [1, 'Mid (club 9)'], [2, 'Small (club 16)']] as const) {
    lines.push(`\n-- ${label} --`);
    lines.push('year  place   XI   money    wages   income  wage%  tickets     tv  shirts  spons  prize  debt>=3');
    for (const y of years) {
      const deep = rows.filter((r) => r.season === y && r.clubs[idx]!.maxDebtStep >= 3).length;
      lines.push(
        `${String(y).padStart(4)}  ${clubAt(y, idx, (c) => c.place).toFixed(1).padStart(5)}  ${clubAt(y, idx, (c) => c.strong).toFixed(1).padStart(4)}  ${cash(clubAt(y, idx, (c) => c.money)).padStart(6)}  ${cash(clubAt(y, idx, (c) => c.wages)).padStart(7)}  ${cash(clubAt(y, idx, (c) => c.income)).padStart(7)}  ${(clubAt(y, idx, (c) => c.share) * 100).toFixed(1).padStart(5)}%  ${cash(clubAt(y, idx, (c) => c.tickets)).padStart(7)}  ${cash(clubAt(y, idx, (c) => c.tv)).padStart(6)}  ${cash(clubAt(y, idx, (c) => c.shirts)).padStart(6)}  ${cash(clubAt(y, idx, (c) => c.sponsors)).padStart(6)}  ${cash(clubAt(y, idx, (c) => c.prize)).padStart(5)}  ${String(deep).padStart(7)}`
      );
    }
  }

  const clubSeasons = real.flatMap((r) => r.clubs);
  const deepCount = clubSeasons.filter((c) => c.maxDebtStep >= 3).length;
  const deepPct = (100 * deepCount) / Math.max(1, clubSeasons.length);
  const p0 = at(0, (r) => r.price[0]), pLast = at(years.at(-1)!, (r) => r.price[0]);
  const t0 = at(0, (r) => r.price[1]), tLast = at(years.at(-1)!, (r) => r.price[1]);
  lines.push('');
  lines.push(`Price drift: mid ${cash(p0)} -> ${cash(pLast)} (${((pLast / p0 - 1) * 100).toFixed(1)}%), top 50 ${cash(t0)} -> ${cash(tLast)} (${((tLast / t0 - 1) * 100).toFixed(1)}%)`);
  lines.push(`Deep in debt (step >= 3): ${deepCount} of ${clubSeasons.length} club-seasons (${deepPct.toFixed(1)}%, wanted < 10%)`);
  lines.push(`Wrong: ${[...new Set(rows.flatMap((r) => r.wrong))].join('; ') || 'nothing'}`);
  return lines.join('\n');
}

const [mode, second, third, file] = process.argv.slice(2);
if (mode === 'one') {
  await play(Number(second), Number(third), (r) => console.log(JSON.stringify(r)));
  process.exit(0);
} else if (import.meta.main) {
  const leagues = Number(mode ?? 5), seasons = Number(second ?? 10), first = Number(third ?? 0), rows: Row[] = [];
  let next = first;
  const one = (league: number) =>
    new Promise<void>((done) => {
      const p = spawn(process.execPath, [me, 'one', String(league), String(seasons)], { stdio: ['ignore', 'pipe', 'inherit'] });
      createInterface(p.stdout).on('line', (line) => {
        if (!line.startsWith('{')) return;
        const r = JSON.parse(line) as Row;
        rows.push(r);
        if (file) appendFileSync(file, line + '\n');
        console.log(`league ${r.league} season ${r.season}: ${r.seconds.toFixed(0)}s${r.wrong.length ? ` WRONG ${r.wrong.join('; ')}` : ''}`);
      });
      p.on('close', (code) => {
        if (code) { console.error(`league ${league} stopped with ${code}`); process.exitCode = 1; }
        done();
      });
    });
  await Promise.all(Array.from({ length: Math.min(leagues, Math.max(1, availableParallelism() - 4)) }, async () => { while (next < first + leagues) await one(next++); }));
  console.log('\n' + summary(rows));
}
