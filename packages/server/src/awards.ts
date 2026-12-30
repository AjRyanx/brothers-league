/** Who was the best of a season, from what happened in its matches and never from a level. Plan: Awards and Ceremonies (v1), section 2. */
import { ageAt, cupWinner, isFinal, LEAGUE, tableOf } from '@bl/engine';
import type { Position } from '@bl/shared';
import type { AwardId, AwardRow, CupPhoto } from './protocol.ts';
import { type Db, transaction } from './db.ts';
import { seasonId, type State } from './store.ts';

/** How many matches an award asks for */
export const ASKS = { ballon: 20, young: 12, glove: 20, team: 15, /** how old the young one may be on 1 August */ age: 21 };
/** what a goal and an assist add to his average rating, and what each trophy of his club adds */
const GOAL = 0.02, ASSIST = 0.012, TITLE = 0.25, EURO_CUP = 0.25, OPEN_CUP = 0.1;
/** the eleven of the season, from the goalkeeper to the left wing: a man stands where he played most */
const ELEVEN: Position[][] = [['GK'], ['RB', 'RWB'], ['CB'], ['CB'], ['LB', 'LWB'], ['DM', 'CM'], ['DM', 'CM'], ['CM', 'AM'], ['RW', 'RM'], ['ST'], ['LW', 'LM']];

interface Line { club: number; position: Position; matches: number; minutes: number; ratings: number; goals: number; assists: number; chances: number; faced: number; saves: number; faced_xg: number; clean: number }
interface Man extends Line { id: number; name: string; age: number; rating: number; /** his best position by minutes */ at: Position; score: number }

/** The last league match and both finals are over */
export function seasonOver(s: State): boolean {
  const [first] = s.seasons;
  return first.round >= LEAGUE.rounds && first.results.length === first.fixtures.length && ![first.cup, first.euro].some((c) => c?.fixtures.length && cupWinner(c) === undefined);
}
export const awarded = (db: Db, year: number): boolean => !!db.prepare('SELECT 1 FROM awards WHERE year = ? LIMIT 1').get(year);

/** Everybody who played in Division 1 or in a cup, with those matches added up */
function men(db: Db, s: State): Man[] {
  const year = s.world.year, id = seasonId(year, 1), squads = new Map(s.seasons[0].world.clubs.flatMap((c) => c.squad.map((p) => [p.id, { p, club: c.id }] as const))), ours = new Set(s.seasons[0].clubs.keys());
  const league = db.prepare(`SELECT n.player_id AS player, n.club_id AS club, n.position, count(*) AS matches, sum(n.minutes) AS minutes, sum(n.rating) AS ratings, sum(n.goals) AS goals, sum(n.assists) AS assists, sum(n.chances) AS chances, sum(n.faced) AS faced, sum(n.saves) AS saves, sum(n.faced_xg) AS faced_xg,
    sum(n.position = 'GK' AND n.minutes >= 60 AND (CASE n.home WHEN 1 THEN f.away_goals ELSE f.home_goals END) = 0) AS clean
    FROM match_numbers n LEFT JOIN fixtures f ON f.season_id = n.season_id AND f.round = n.round AND f.home_id = CASE n.home WHEN 1 THEN n.club_id ELSE n.against_id END WHERE n.season_id = ? GROUP BY n.player_id, n.club_id, n.position`).all(id) as unknown as (Line & { player: number })[];
  const cups = db.prepare('SELECT player_id AS player, club_id AS club, NULL AS position, matches, minutes, ratings, goals, assists, chances, faced, saves, faced_xg, clean FROM cup_numbers WHERE year = ?').all(year) as unknown as (Line & { player: number })[];
  const all = new Map<number, Man & { where: Map<Position, number> }>();
  // the league first: it says where he plays. Who only played in a cup stands where he belongs.
  for (const r of [...league, ...cups]) {
    const here = squads.get(r.player); if (!here) continue;
    let m = all.get(r.player);
    if (!m) { const position = r.position ?? here.p.position; all.set(r.player, (m = { id: r.player, name: here.p.name, age: ageAt(here.p, year), club: r.club, position, at: position, rating: 0, score: 0, matches: 0, minutes: 0, ratings: 0, goals: 0, assists: 0, chances: 0, faced: 0, saves: 0, faced_xg: 0, clean: 0, where: new Map() })); }
    for (const k of ['matches', 'minutes', 'ratings', 'goals', 'assists', 'chances', 'faced', 'saves', 'faced_xg', 'clean'] as const) m[k] += r[k];
    if (r.position) m.where.set(r.position, (m.where.get(r.position) ?? 0) + r.minutes);
    // the club he is at now, if he changed in January
    if (ours.has(here.club)) m.club = here.club;
  }
  const champion = tableOf(s.seasons[0])[0]!.club, open = cupWinner(s.seasons[0].cup), euro = cupWinner(s.seasons[0].euro);
  return [...all.values()].map((m) => {
    m.rating = m.ratings / m.matches;
    m.at = [...m.where].sort((a, b) => b[1] - a[1])[0]?.[0] ?? m.position;
    m.score = m.rating + GOAL * m.goals + ASSIST * m.assists + (m.club === champion ? TITLE : 0) + (m.club === euro ? EURO_CUP : 0) + (m.club === open ? OPEN_CUP : 0);
    return m;
  });
}
/** goals he kept out beyond what the shots were worth, and matches without a goal against, on top of his rating */
const keeping = (m: Man): number => m.rating + (0.8 * (m.faced_xg - (m.faced - m.saves)) + m.clean) / m.matches;
const best = (all: Man[], least: number, by: (a: Man, b: Man) => number): Man[] => all.filter((m) => m.matches >= least).sort((a, b) => by(a, b) || a.id - b.id);
const line = (year: number, award: AwardId, place: number, m: Man): AwardRow => ({ year, award, place, player: m.id, club: m.club, name: m.name, position: m.at, matches: m.matches, rating: Math.round(m.rating * 100) / 100, goals: m.goals, assists: m.assists, ...(m.at === 'GK' && { clean: m.clean }) });

/** Every winner of the season. The manager's name is filled in by whoever knows who runs which club. */
export function awardsFor(db: Db, s: State, nameOf: (club: number) => string): AwardRow[] {
  // the awards are for Division 1; a medal is for whoever won, also a club of Division 2
  const year = s.world.year, everybody = men(db, s), all = everybody.filter((m) => s.seasons[0].clubs.has(m.club)), out: AwardRow[] = [], top = (award: AwardId, list: Man[], many: number) => out.push(...list.slice(0, many).map((m, i) => line(year, award, i + 1, m)));
  const overall = (a: Man, b: Man) => b.score - a.score;
  top('ballon', best(all, ASKS.ballon, overall), 3);
  top('young', best(all.filter((m) => m.age <= ASKS.age), ASKS.young, overall), 3);
  top('glove', best(all.filter((m) => m.at === 'GK'), ASKS.glove, (a, b) => keeping(b) - keeping(a)), 3);
  top('boot', best(all.filter((m) => m.goals), 1, (a, b) => b.goals - a.goals || b.assists - a.assists || a.minutes - b.minutes), 3);
  top('maker', best(all.filter((m) => m.assists), 1, (a, b) => b.assists - a.assists || b.chances - a.chances || a.minutes - b.minutes), 3);
  const taken = new Set<number>(), ranked = best(all, ASKS.team, overall);
  ELEVEN.forEach((places, i) => { const m = ranked.find((q) => !taken.has(q.id) && places.includes(q.at)); if (!m) return; taken.add(m.id); out.push(line(year, 'team', i + 1, m)); });

  // the manager who did most with what he had: how far above the place his club's name stands for, and the trophies
  const table = tableOf(s.seasons[0]).map((r) => r.club), expected = [...table].sort((a, b) => s.seasons[0].clubs.get(b)!.reputation - s.seasons[0].clubs.get(a)!.reputation || a - b);
  const open = cupWinner(s.seasons[0].cup), euro = cupWinner(s.seasons[0].euro);
  const managers = table.map((club, i) => ({ club, place: i + 1, score: expected.indexOf(club) - i + (i === 0 ? 4 : 0) + (club === open ? 2 : 0) + (club === euro ? 3 : 0) })).sort((a, b) => b.score - a.score || a.place - b.place);
  out.push(...managers.slice(0, 3).map((m, i): AwardRow => ({ year, award: 'manager', place: i + 1, club: m.club, name: nameOf(m.club), finished: m.place })));

  // medals: everybody who played for the club that won it
  for (const [award, winner] of [['champion', table[0]], ['cup', open], ['euro', euro]] as const) if (winner !== undefined) out.push(...everybody.filter((m) => m.club === winner).sort((a, b) => b.matches - a.matches || a.id - b.id).map((m, i) => line(year, award, i + 1, m)));
  return out;
}
/** The photo a screen took of the winners of a cup. The first one is kept, and only for a final that has been played. */
export function savePhoto(db: Db, s: State, round: number, image: string): string | undefined {
  const cup = [s.seasons[0].cup, s.seasons[0].euro].find((c) => c?.results.some((r) => r.round === round && isFinal(r.round)));
  // the league's photo has the number of its last matchday
  const league = round === LEAGUE.rounds && s.seasons[0].results.some((r) => r.round === round);
  if (!league && (!cup || cupWinner(cup) === undefined)) return 'That final has not been played';
  if (typeof image !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image) || image.length > PHOTO) return 'That is not a photo';
  db.prepare('INSERT OR IGNORE INTO cup_photos (year, round, image) VALUES (?,?,?)').run(s.world.year, round, image);
}
/** characters: well under what one message may carry */
const PHOTO = 200_000;
export const allPhotos = (db: Db): CupPhoto[] => db.prepare('SELECT year, round, image FROM cup_photos ORDER BY year DESC, round').all() as unknown as CupPhoto[];
export function saveAwards(db: Db, rows: readonly AwardRow[]): void {
  const put = db.prepare('INSERT OR REPLACE INTO awards (year, award, place, player_id, club_id, line_json) VALUES (?,?,?,?,?,?)');
  transaction(db, () => { for (const r of rows) put.run(r.year, r.award, r.place, r.player ?? null, r.club, JSON.stringify(r)); });
}
const read = (rows: unknown[]): AwardRow[] => (rows as { line_json: string }[]).map((r) => JSON.parse(r.line_json) as AwardRow);
/** The awards, the latest season first. Medals are only on the man's own card. */
export const allAwards = (db: Db): AwardRow[] => read(db.prepare("SELECT line_json FROM awards WHERE award NOT IN ('champion','cup','euro') ORDER BY year DESC, award, place").all());
export const awardsOf = (db: Db, player: number): AwardRow[] => read(db.prepare('SELECT line_json FROM awards WHERE player_id = ? ORDER BY year DESC, award, place').all(player));
