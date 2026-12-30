/** One through-game academy run. Uses actual academy books and sales; replacement value is printed separately.
 * npm run academy -- game [level=3] [careful|neglected] [classes=5] [seed=academy-game] [followYears=4]
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { APPROACH, PEOPLE, valueOf, wageFor } from '@bl/engine';
import { Crew, Game } from '@bl/server';
import type { Command, Commands } from '../../server/src/protocol.ts';

const [, , , levelArg, handlingArg, classesArg, seedArg, followArg] = process.argv;
const target = Math.max(1, Math.min(5, Number(levelArg ?? 3)));
const handling = handlingArg === 'neglected' ? 'neglected' : 'careful';
const classes = Math.max(1, Number(classesArg ?? 5));
const seed = seedArg ?? 'academy-game';
const followYears = Math.max(0, Number(followArg ?? 4));
const dir = mkdtempSync(join(tmpdir(), 'bl-academy-game-'));
const crew = new Crew(1), game = new Game(dir, crew);
game.walk = 0; game.waits = false;
const ask = <K extends Command>(command: K, arg?: Commands[K][0]): Promise<Commands[K][1]> => game.run(command, arg as never, 1);
type Book = { academy: number; building: number };
type Transfer = { player_id: number; from_id: number | null; to_id: number; fee: number; date: string };
type Player = { id: number; ability: number; born: string; position: string };
try {
  const seedClubs = game.preview(seed).filter((c) => c.division === 1), club = seedClubs[Math.floor(seedClubs.length / 2)]!;
  game.create('Academy measurement', seed, [{ name: 'Academy test', g: 'm', face: 0, club: club.id }]);
  const save = (await ask('saves'))[0]!;
  const file = save.file;
  const dbRead = <T>(sql: string, args: (string | number | null)[] = []): T[] => {
    const db = new DatabaseSync(join(dir, file), { readOnly: true });
    try { return db.prepare(sql).all(...args) as T[]; } finally { db.close(); }
  };
  const books = (): Book => dbRead<Book>('SELECT coalesce(sum(academy),0) AS academy, coalesce(sum(building),0) AS building FROM ledger WHERE club_id = ?', [club.id])[0]!;
  const firstTeamBaseline = await ask('home'), initialYear = firstTeamBaseline.year;
  let baseAcademy = 0, sampled = new Set<number>(), cohorts = new Map<number, number>(), lastClass: number | undefined;
  let rounds = 0, lastLoggedYear = firstTeamBaseline.year;
  console.log(`Through-game run: level ${target}, ${handling}, club ${club.id} (${club.name}), seed ${seed}.`);

  while (rounds < 1000) {
    const work = await ask('works');
    if (work.academy.level < target && !work.now.some((n) => n.what === 'academy')) {
      try { await ask('build', { what: 'academy' }); }
      catch (e) { console.log(`Could not start academy level ${work.academy.level + 1}: ${e instanceof Error ? e.message : String(e)}`); }
    }

    await game.matchday(new Set([1]));
    rounds++;
    const home = await ask('home'), youth = await ask('youth');
    if (youth.level === target) {
      const fresh = youth.boys.filter((b) => b.fresh);
      if (home.year > initialYear && sampled.size < classes && fresh.length && !sampled.has(home.year)) {
        sampled.add(home.year); lastClass = home.year;
        for (const boy of fresh) cohorts.set(boy.id, home.year);
        if (sampled.size === 1) baseAcademy = books().academy;
        console.log(`Class ${sampled.size}/${classes}: ${home.year}, ${fresh.length} boys at level ${youth.level}.`);
      }
    }

    if (handling === 'careful' && youth.level === target) {
      for (const boy of youth.boys) {
        if (!cohorts.has(boy.id)) continue;
        const confidence = (boy.could[0] + boy.could[1] + boy.second[0] + boy.second[1]) / 4;
        if (boy.up && confidence >= 3.2) {
          await ask('youth.act', { player: boy.id, what: 'up' }).catch(() => undefined);
        } else if (boy.sign && !boy.pro) {
          if (confidence >= 2.8) await ask('youth.act', { player: boy.id, what: 'sign' }).catch(() => undefined);
          else await ask('youth.act', { player: boy.id, what: 'release' }).catch(() => undefined);
        } else if (boy.due === 'place' && confidence < 3.2) {
          await ask('youth.act', { player: boy.id, what: 'release' }).catch(() => undefined);
        }
      }
    }

    if (home.year !== lastLoggedYear) {
      lastLoggedYear = home.year;
      console.log(`Season ${home.year}; ${sampled.size}/${classes} classes collected, ${cohorts.size} boys tracked.`);
    } else if (rounds % 5 === 0) console.log(`Date ${home.date}; ${sampled.size}/${classes} classes collected.`);
    if (sampled.size >= classes && lastClass !== undefined && home.year >= lastClass + followYears) break;
  }

  if (!sampled.size) throw new Error('No full academy intake arrived.');
  const ids = [...cohorts.keys()], params = ids.map(() => '?').join(',');
  const finalBooks = books(), academyCost = finalBooks.academy - baseAcademy, buildingCost = finalBooks.building;
  const transfers = ids.length ? dbRead<Transfer>(`SELECT player_id, from_id, to_id, fee, date FROM transfers WHERE player_id IN (${params})`, ids) : [];
  const players = ids.length ? dbRead<Player>(`SELECT p.id, p.ability, p.born, (SELECT position FROM player_positions q WHERE q.player_id=p.id ORDER BY fit DESC LIMIT 1) AS position FROM players p WHERE p.id IN (${params})`, ids) : [];
  const careers = ids.length ? dbRead<{ player_id: number; ovr: number }>(`SELECT player_id, max(ovr) AS ovr FROM careers WHERE club_id = ? AND player_id IN (${params}) GROUP BY player_id`, [club.id, ...ids]) : [];
  const current = ids.length ? dbRead<{ player_id: number }>(`SELECT player_id FROM contracts WHERE club_id = ? AND player_id IN (${params})`, [club.id, ...ids]) : [];
  const reached = new Set([...careers.map((r) => r.player_id), ...current.map((r) => r.player_id)]);
  const useful = players.filter((p) => reached.has(p.id) && Math.max(careers.find((r) => r.player_id === p.id)?.ovr ?? 0, p.ability) >= club.ovr - 3);
  const yearById = new Map(cohorts), byId = new Map(players.map((p) => [p.id, p]));
  const compensation = transfers.filter((t) => t.from_id === club.id).reduce((n, t) => {
    const p = byId.get(t.player_id), came = yearById.get(t.player_id); if (!p || came === undefined || !t.fee) return n;
    const year = Number(t.date.slice(0, 4)), age = year - Number(p.born.slice(0, 4)), years = Math.max(1, year - came + 1);
    const expected = Math.round((APPROACH.base + (age - 15) * APPROACH.byAge + (years - 1) * APPROACH.byYear) / 1000) * 1000;
    return n + (expected === t.fee ? t.fee : 0);
  }, 0);
  const grossFees = transfers.filter((t) => t.from_id === club.id).reduce((n, t) => n + t.fee, 0), sold = grossFees - compensation;
  const firstClass = Math.min(...sampled), headShare = Math.round(PEOPLE.wage.head * 0.25 * Math.max(1, (lastClass ?? 0) - firstClass + followYears));
  const totalCost = academyCost + buildingCost + headShare;
  const endYear = (await ask('home')).year;
  const replacement = useful.reduce((n, p) => { const age = Math.max(17, endYear - Number(p.born.slice(0, 4))); return n + valueOf(p.ability, p.ability, age, p.position === 'GK', 3) + wageFor(p.ability, age) * 24; }, 0);
  console.log(`Actual academy ledger: ${Math.round(academyCost).toLocaleString()} net (includes upkeep, youth wages, scouting and compensation); academy construction: ${Math.round(buildingCost).toLocaleString()}; Head share: ${headShare.toLocaleString()}.`);
  const actualReceipts = grossFees;
  const classesOut = [...sampled].sort((a, b) => a - b).map((year) => {
    const classIds = ids.filter((id) => cohorts.get(id) === year), classReached = classIds.filter((id) => reached.has(id));
    const classUseful = classIds.filter((id) => useful.some((p) => p.id === id));
    const fees = transfers.filter((t) => t.from_id === club.id && classIds.includes(t.player_id));
    const comp = fees.reduce((n, t) => {
      const p = byId.get(t.player_id); if (!p || !t.fee) return n;
      const age = Number(t.date.slice(0, 4)) - Number(p.born.slice(0, 4)), years = Math.max(1, Number(t.date.slice(0, 4)) - year + 1);
      const expected = Math.round((APPROACH.base + (age - 15) * APPROACH.byAge + (years - 1) * APPROACH.byYear) / 1000) * 1000;
      return n + (expected === t.fee ? t.fee : 0);
    }, 0);
    const all = fees.reduce((n, t) => n + t.fee, 0);
    return `${year}: ${classIds.length} boys, ${classReached.length} reached, ${classUseful.length} useful, ${(all - comp).toLocaleString()} sales, ${comp.toLocaleString()} compensation`;
  });
  console.log(`Tracked graduates: ${cohorts.size}; reached first team: ${reached.size}; useful by career OVR >= ${Math.round(club.ovr - 3)}: ${useful.length}; sales: ${sold.toLocaleString()}; compensation: ${compensation.toLocaleString()}.`);
  for (const line of classesOut) console.log(`  ${line}`);
  console.log(`Cash receipts ${actualReceipts.toLocaleString()} against costs ${Math.round(totalCost).toLocaleString()}; cash break even: ${actualReceipts >= totalCost ? 'yes' : 'no'}. Replacement fee and two-year wage proxy for useful graduates: ${Math.round(replacement).toLocaleString()} (estimate, not cash).`);
  if (sampled.size < classes) console.log(`Incomplete run: reached ${sampled.size} of ${classes} requested classes.`);
} finally {
  game.close(); await crew.close(); rmSync(dir, { recursive: true, force: true });
}
