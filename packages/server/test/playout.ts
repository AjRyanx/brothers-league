/** For the tests: a save jumps to the end of its season. Every match gets a made-up score, and the run-in is drawn at the cut as in the game. */
import { DatabaseSync } from 'node:sqlite';
import { drawRunIn, LEAGUE } from '@bl/engine';
import { dateOf, loadState, seasonId, todayOf } from '../src/store.ts';

/** `more`: SQL that is run at the end. `keep`: results that are there stay. */
export function playOut(path: string, date: string, more = '', keep = false): void {
  const db = new DatabaseSync(path), score = (where: string) => db.exec(`UPDATE fixtures SET home_goals = (id * 7) % 4, away_goals = (id * 5) % 3 WHERE ${where}`);
  score(keep ? 'home_goals IS NULL' : '1');
  for (const x of loadState(db).seasons) {
    const id = seasonId(x.world.year, x.division), had = x.fixtures.length, add = db.prepare('INSERT INTO fixtures (id, season_id, round, date, home_id, away_id, seed) VALUES (?,?,?,?,?,?,0)');
    drawRunIn(x);
    x.fixtures.slice(had).forEach((f, i) => add.run(id * 1000 + had + i, id, f.round, dateOf(x.world.year, f.round), f.home, f.away));
  }
  score('home_goals IS NULL');
  db.exec(`UPDATE season_state SET round = ${LEAGUE.rounds}; UPDATE humans SET seen = ${LEAGUE.rounds}; UPDATE save_meta SET game_date = '${date}'; ${more}`);
  db.close();
}
/** A save just after matchday `round`, on the Monday, with the scores that `of` gives. `champion`: who won Division 1 the year before. */
export function playTo(path: string, round: number, of: (f: { round: number; home: number; away: number }, division: 1 | 2) => readonly [number, number], champion?: number): void {
  const db = new DatabaseSync(path);
  for (const x of loadState(db).seasons) {
    const id = seasonId(x.world.year, x.division), had = x.fixtures.length, add = db.prepare('INSERT INTO fixtures (id, season_id, round, date, home_id, away_id, seed) VALUES (?,?,?,?,?,?,0)'), put = db.prepare('UPDATE fixtures SET home_goals = ?, away_goals = ? WHERE season_id = ? AND round = ? AND home_id = ?');
    const play = (from: number, to: number) => { for (const f of x.fixtures) if (f.round >= from && f.round <= to) { const s = of(f, x.division as 1 | 2); x.results.push({ ...f, score: [s[0], s[1]] }); } };
    play(1, Math.min(round, LEAGUE.cut)); drawRunIn(x); play(LEAGUE.cut + 1, round);
    x.fixtures.slice(had).forEach((f, i) => add.run(id * 1000 + had + i, id, f.round, dateOf(x.world.year, f.round), f.home, f.away));
    for (const r of x.results) put.run(r.score[0], r.score[1], id, r.round, r.home);
    if (champion !== undefined && x.division === 1) { const was = seasonId(x.world.year - 1, 1); db.prepare("INSERT INTO seasons (id, competition_id, year, state) VALUES (?, 1, ?, 'over')").run(was, x.world.year - 1); db.prepare('INSERT INTO final_tables VALUES (?, 1, ?, ?)').run(was, champion, '{}'); }
  }
  const year = db.prepare('SELECT max(year) AS y FROM seasons').get()!.y as number;
  db.exec(`UPDATE season_state SET round = ${round}; UPDATE humans SET seen = ${round}; UPDATE save_meta SET game_date = '${todayOf(year, round)}'`);
  db.close();
}
/** Takes the Giants out of a new league, as it was before version 27. Older files lack some of the tables. Whoever has moved from a Giant to a home club stays there under another number, because the Giants that come later bring their own men. */
export function withoutGiants(db: DatabaseSync): void {
  const cols = (table: string) => (db.prepare('SELECT name FROM pragma_table_info(?)').all(table) as { name: string }[]).map((c) => c.name), tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((t) => t.name), has = (table: string) => tables.includes(table);
  db.exec('PRAGMA foreign_keys = OFF');
  const theirs = 'SELECT player_id FROM contracts WHERE club_id > 32', men = (table: string) => cols(table).filter((c) => (table === 'players' ? c === 'id' : /^player(_id|_a|_b)$/.test(c)));
  db.exec(`CREATE TEMP TABLE gone AS ${theirs}`);
  for (const t of tables) for (const c of men(t)) { db.exec(`DELETE FROM ${t} WHERE ${c} IN (SELECT player_id FROM gone)`); db.exec(`UPDATE ${t} SET ${c} = ${c} + 60000 WHERE ${c} BETWEEN 33000 AND 38999`); }
  for (const [table, where] of [['club_seasons', 'season_id >= 9000'], ['season_state', 'season_id >= 9000'], ['player_seasons', 'season_id >= 9000'], ['seasons', 'id >= 9000'], ['competitions', 'id = 3'], ['budgets', 'club_id > 32'], ['clubs', 'id > 32'], ['stands', 'stadium_id > 32'], ['stadiums', 'id > 32']] as const) if (has(table)) db.exec(`DELETE FROM ${table} WHERE ${where}`);
  if (cols('clubs').includes('abroad')) db.exec('ALTER TABLE clubs DROP COLUMN abroad');
}
