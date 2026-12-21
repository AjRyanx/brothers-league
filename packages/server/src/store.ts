/** Turns a running game into rows and back. Loading a save gives exactly the game that was saved. */
import type { Badge, Kits, Look } from '@bl/art';
import { type Bossed, type Club, type PlayerSeason, type Season, type Sheet, wholeSheet, type World } from '@bl/engine';
import type { Player, Position } from '@bl/shared';
import { type Db, transaction } from './db.ts';
import type { MatchReport } from './protocol.ts';

/** One person in the league, with everything that is his alone. A brother's seat never travels to another brother's screen. */
export interface Seat { /** matches he wants to watch when their time comes, see `markOf` */ marks: Set<string>; /** the last matchday he was there for, or has caught up with */ seen: number; id: number; name: string; club: number; look: Look; g: 'm' | 'f'; /** the team sheet in use, and saved ones by name */ sheet: Sheet; presets: Map<string, Sheet>; inbox: Mail[]; /** by round, written from his side */ reports: Map<number, MatchReport>; /** scrambled. None for a club kept for somebody who has not come yet */ pin?: string }
export interface Mail { id: number; round: number; sender: string; subject: string; body: string; link?: string; read: boolean }
export interface State { /** the day it is in the league */ today: string; /** and the hour, in minutes */ clock: number; /** whose computer the league is played on */ host: number; /** the league itself, and which copy of it (handover.ts) */ league: string; copy: number; /** this copy was handed to him, and can only be looked at */ handed?: number; name: string; /** played with others over the network */ online: boolean; world: World; seasons: [Season, Season]; /** single player is a league with one seat */ seats: Seat[]; looks: Map<number, Look>; badges: Map<number, Badge>; kits: Map<number, Kits>; settings: Settings }
export interface Settings { /** the picture detail of the match view */ detail: 'low' | 'high'; /** playing together: seconds to get ready once the first one is */ timer?: number }
const J = JSON.stringify;
/** The name the team sheet in use is saved under */
export const CURRENT = '(current)';
/** The Saturday a round is played on. The first is in August. */
export const dateOf = (year: number, round: number, plus = 0): string => { const d = new Date(Date.UTC(year, 7, 1)); d.setUTCDate(1 + ((6 - d.getUTCDay() + 7) % 7) + 7 * round + plus); return d.toISOString().slice(0, 10); };
/** The day it is once a matchday is over: the Monday after it, when the last results are in */
export const todayOf = (year: number, round: number): string => dateOf(year, round, round ? 2 : 0);
/** 17:30 */
export const hourOf = (at: number): string => `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;

export function createSave(db: Db, s: State): void {
  transaction(db, () => {
    const run = (sql: string) => { const q = db.prepare(sql); return (...v: (string | number | null)[]) => q.run(...v); };
    run('INSERT INTO save_meta (id, name, seed, game_date, settings_json, online, host, league, copy) VALUES (1,?,?,?,?,?,?,?,?)')(s.name, s.world.seed, s.today, J(s.settings), s.online ? 1 : 0, s.host, s.league, s.copy);
    const stadium = run('INSERT INTO stadiums (id, name) VALUES (?,?)'), stand = run('INSERT INTO stands (stadium_id, side, level) VALUES (?,?,?)');
    const club = run('INSERT INTO clubs (id, name, short_name, colour_1, colour_2, reputation, stadium_id, division, capacity, form, system_json, manager_json, badge_json, kits_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    const player = run('INSERT INTO players (id, name, born, nationality, foot, attributes_json, ability, potential, look_json, number, limits_json, needs_json, traits_json, position) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    const learned = run('INSERT INTO player_positions (player_id, position, fit) VALUES (?,?,?)'), contract = run('INSERT INTO contracts (player_id, club_id, wage, ends) VALUES (?,?,?,?)');
    for (const c of s.world.clubs) {
      stadium(c.id, c.ground);
      for (const side of ['N', 'E', 'S', 'W']) stand(c.id, side, standLevel(c.capacity, side));
      club(c.id, c.name, c.short, c.colours[0], c.colours[1], c.reputation, c.id, c.division, c.capacity, c.form, J(c.system), J(c.manager), J(s.badges.get(c.id)), J(s.kits.get(c.id)));
      for (const p of c.squad) {
        player(p.id, p.name, p.born, p.nationality, p.foot, J(p.attributes), p.ability, p.potential, J(s.looks.get(p.id)), p.number, J(p.limits), J(p.needs), J(p.traits), p.position);
        for (const [pos, fit] of Object.entries(p.learned)) learned(p.id, pos, fit);
        contract(p.id, c.id, 0, `${s.world.year + 1}-06-30`);
      }
    }
    const human = run('INSERT INTO humans (id, display_name, club_id, look_json, pin) VALUES (?,?,?,?,?)');
    for (const h of s.seats) human(h.id, h.name, h.club, J({ look: h.look, g: h.g }), h.pin ?? null);
    const fixture = run('INSERT INTO fixtures (id, season_id, round, date, home_id, away_id, seed) VALUES (?,?,?,?,?,?,0)');
    for (const x of s.seasons) {
      run('INSERT INTO competitions (id, name, type, tier) VALUES (?,?,?,?)')(x.division, `Division ${x.division}`, 'league', x.division);
      run('INSERT INTO seasons (id, competition_id, year) VALUES (?,?,?)')(x.division, x.division, s.world.year);
      x.fixtures.forEach((f, i) => fixture(x.division * 1000 + i, x.division, f.round, dateOf(s.world.year, f.round), f.home, f.away));
    }
    write(db, s, new Map());
  });
}
/** Bigger grounds have bigger stands. The main stand is always the biggest. */
export const standLevel = (capacity: number, side: string): number => Math.max(1, Math.min(4, Math.round(Math.log2(capacity / 6000) * 1.05 + (side === 'N' ? 1.4 : side === 'S' ? 0.6 : 0.8))));
/** Everything a matchday changes, in one go: either all of it is saved or none of it */
export const saveMatchday = (db: Db, s: State, seeds: ReadonlyMap<string, number>): void => transaction(db, () => write(db, s, seeds));
export const matchKey = (division: number, round: number, home: number): string => `${division}/${round}/${home}`;
function write(db: Db, s: State, seeds: ReadonlyMap<string, number>): void {
  const state = db.prepare('INSERT OR REPLACE INTO season_state VALUES (?,?,?,?)'), player = db.prepare('INSERT OR REPLACE INTO player_seasons VALUES (?,?,?)'), club = db.prepare('INSERT OR REPLACE INTO club_seasons VALUES (?,?,?)'), pair = db.prepare('INSERT INTO pairs VALUES (?,?,?) ON CONFLICT DO UPDATE SET value = excluded.value WHERE value <> excluded.value');
  const decision = db.prepare('INSERT OR IGNORE INTO decisions VALUES (?,?,?,?,?,?)'), result = db.prepare('UPDATE fixtures SET home_goals = ?, away_goals = ?, seed = ? WHERE season_id = ? AND round = ? AND home_id = ?');
  for (const x of s.seasons) {
    state.run(x.division, x.round, x.injuries, x.suspensions);
    for (const [id, p] of x.players) player.run(x.division, id, J(p));
    for (const [id, b] of x.bosses) club.run(x.division, id, J(b));
    for (const [k, v] of x.pairs) pair.run(Math.floor(k / 1e6), k % 1e6, v);
    x.decisions.forEach((d, i) => decision.run(x.division, i, d.round, d.club, d.what, d.why));
    for (const r of x.results.filter((q) => seeds.has(matchKey(x.division, q.round, q.home)))) result.run(r.score[0], r.score[1], seeds.get(matchKey(x.division, r.round, r.home))!, x.division, r.round, r.home);
  }
  const round = s.seasons[0].round;
  db.prepare('UPDATE save_meta SET game_date = ?, game_clock = ?, settings_json = ? WHERE id = 1').run(s.today, s.clock, J(s.settings));
  const mail = db.prepare('INSERT OR REPLACE INTO inbox VALUES (?,?,?,?,?,?,?,?)');
  // a report never changes once written
  const report = db.prepare('INSERT OR IGNORE INTO reports VALUES (?,?,?)');
  for (const h of s.seats) {
    saveSheets(db, h);
    saveSeen(db, h);
    for (const m of h.inbox) mail.run(m.id, h.club, m.round, m.sender, m.subject, m.body, m.link ?? null, m.read ? 1 : 0);
    for (const [n, r] of h.reports) report.run(h.id, n, J(r));
  }
}
export function saveSheets(db: Db, h: Seat): void {
  db.prepare('DELETE FROM sheets WHERE club_id = ?').run(h.club);
  const put = db.prepare('INSERT INTO sheets VALUES (?,?,?)');
  put.run(h.club, CURRENT, J(h.sheet));
  for (const [name, x] of h.presets) put.run(h.club, name, J(x));
}
export const markOf = (round: number, home: number): string => `${round}/${home}`;
export const saveMark = (db: Db, h: Seat, round: number, home: number, on: boolean): void => { db.prepare(on ? 'INSERT OR IGNORE INTO marks VALUES (?,?,?)' : 'DELETE FROM marks WHERE human_id = ? AND round = ? AND home_id = ?').run(h.id, round, home); };
export const saveSeen = (db: Db, h: Seat): void => { db.prepare('UPDATE humans SET seen = ? WHERE id = ?').run(h.seen, h.id); };
export const savePin = (db: Db, h: Seat): void => { db.prepare('UPDATE humans SET pin = ? WHERE id = ?').run(h.pin ?? null, h.id); };
export const saveDevice = (db: Db, key: string, seat: number): void => transaction(db, () => { db.prepare('INSERT OR REPLACE INTO devices VALUES (?,?)').run(key, seat); });
export const deviceSeat = (db: Db, key: string): number | undefined => (db.prepare('SELECT human_id FROM devices WHERE key = ?').get(key) as { human_id: number } | undefined)?.human_id;
export const saveSettings = (db: Db, s: State): void => { db.prepare('UPDATE save_meta SET settings_json = ? WHERE id = 1').run(J(s.settings)); };
export const markRead = (db: Db, id: number): void => { db.prepare('UPDATE inbox SET read = 1 WHERE id = ?').run(id); };

type Row = Record<string, string | number | null>;
export function loadState(db: Db): State {
  const all = (sql: string, ...v: (string | number)[]) => db.prepare(sql).all(...v) as Row[], P = <T>(v: unknown): T => JSON.parse(v as string) as T, meta = all('SELECT * FROM save_meta')[0], people = all('SELECT * FROM humans ORDER BY id');
  if (!meta || !people.length) throw new Error('This save is empty');
  const looks = new Map<number, Look>(), badges = new Map<number, Badge>(), kits = new Map<number, Kits>(), learned = new Map<number, Player['learned']>(), squads = new Map<number, Player[]>();
  for (const r of all('SELECT * FROM player_positions')) learned.set(r.player_id as number, { ...learned.get(r.player_id as number), [r.position as Position]: r.fit as number });
  for (const r of all('SELECT p.*, c.club_id FROM players p JOIN contracts c ON c.player_id = p.id ORDER BY p.id')) {
    const id = r.id as number, p: Player = { id, name: r.name as string, born: r.born as string, nationality: r.nationality as string, foot: r.foot as Player['foot'], number: r.number as number, position: r.position as Position, learned: learned.get(id) ?? {}, attributes: P(r.attributes_json), limits: P(r.limits_json), needs: P(r.needs_json), traits: P(r.traits_json), ability: r.ability as number, potential: r.potential as number };
    looks.set(id, P(r.look_json));
    (squads.get(r.club_id as number) ?? squads.set(r.club_id as number, []).get(r.club_id as number)!).push(p);
  }
  const clubs = all('SELECT c.*, s.name AS ground FROM clubs c JOIN stadiums s ON s.id = c.stadium_id ORDER BY c.id').map((r): Club => {
    const id = r.id as number;
    badges.set(id, P(r.badge_json)); kits.set(id, P(r.kits_json));
    return { id, name: r.name as string, short: r.short_name as string, colours: [r.colour_1 as string, r.colour_2 as string], ground: r.ground as string, reputation: r.reputation as number, capacity: r.capacity as number, division: r.division as 1 | 2, form: r.form as Club['form'], system: P(r.system_json), manager: P(r.manager_json), squad: squads.get(id) ?? [] };
  });
  const year = all('SELECT year FROM seasons ORDER BY id LIMIT 1')[0]!.year as number, world: World = { seed: meta.seed as string, year, clubs }, managed = new Set(people.map((h) => h.club_id as number));
  const seasons = ([1, 2] as const).map((division): Season => {
    const st = all('SELECT * FROM season_state WHERE season_id = ?', division)[0]!, own = clubs.filter((c) => c.division === division), rows = all('SELECT * FROM fixtures WHERE season_id = ? ORDER BY id', division);
    const byId = <T>(sql: string, key: string) => new Map(all(sql, division).map((r): [number, T] => [r[key] as number, P(r.state_json)])), players = byId<PlayerSeason>('SELECT * FROM player_seasons WHERE season_id = ?', 'player_id'), bosses = byId<Bossed>('SELECT * FROM club_seasons WHERE season_id = ?', 'club_id'), ids = new Set(own.flatMap((c) => c.squad).map((p) => p.id));
    return {
      world, division, clubs: new Map(own.map((c) => [c.id, c])), fixtures: rows.map((r) => ({ round: r.round as number, home: r.home_id as number, away: r.away_id as number })), results: rows.filter((r) => r.home_goals !== null).map((r) => ({ round: r.round as number, home: r.home_id as number, away: r.away_id as number, score: [r.home_goals as number, r.away_goals as number] })),
      // in squad order, as when the season began
      players: new Map([...ids].map((id) => [id, players.get(id)!])), bosses: new Map(own.map((c) => [c.id, bosses.get(c.id)!])), round: st.round as number, injuries: st.injuries as number, suspensions: st.suspensions as number,
      decisions: all('SELECT * FROM decisions WHERE season_id = ? ORDER BY seq', division).map((r) => ({ round: r.round as number, club: r.club_id as number, what: r.what as string, why: r.why as string })),
      pairs: new Map(all('SELECT * FROM pairs').filter((r) => ids.has(r.player_a as number)).map((r) => [(r.player_a as number) * 1e6 + (r.player_b as number), r.value as number])), humans: own.map((c) => c.id).filter((id) => managed.has(id)),
    };
  }) as [Season, Season];
  const seats = people.map((h): Seat => {
    const club = h.club_id as number, sheets = all('SELECT * FROM sheets WHERE club_id = ? ORDER BY name', club), me = P<{ look: Look; g: 'm' | 'f' }>(h.look_json);
    return {
      marks: new Set(all('SELECT * FROM marks WHERE human_id = ?', h.id as number).map((r) => markOf(r.round as number, r.home_id as number))), seen: h.seen as number, id: h.id as number, name: h.display_name as string, club, look: me.look, g: me.g, pin: (h.pin as string | null) ?? undefined, sheet: wholeSheet(P(sheets.find((r) => r.name === CURRENT)!.sheet_json)), presets: new Map(sheets.filter((r) => r.name !== CURRENT).map((r) => [r.name as string, wholeSheet(P(r.sheet_json))])),
      inbox: all('SELECT * FROM inbox WHERE club_id = ? ORDER BY id', club).map((r) => ({ id: r.id as number, round: r.round as number, sender: r.sender as string, subject: r.subject as string, body: r.body as string, link: (r.link as string | null) ?? undefined, read: r.read === 1 })),
      reports: new Map(all('SELECT * FROM reports WHERE human_id = ? ORDER BY round', h.id as number).map((r) => [r.round as number, P<MatchReport>(r.report_json)])),
    };
  });
  return {
    today: meta.game_date as string, clock: meta.game_clock as number, host: meta.host as number, league: meta.league as string, copy: meta.copy as number, handed: (meta.handed as number | null) ?? undefined, name: meta.name as string, online: meta.online === 1, world, seasons, seats, looks, badges, kits, settings: P(meta.settings_json),
  };
}
export const saveToday = (db: Db, s: State): void => { db.prepare('UPDATE save_meta SET game_date = ?, game_clock = ? WHERE id = 1').run(s.today, s.clock); };
