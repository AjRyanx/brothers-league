/** League table. Ties: points, goal difference, goals scored, head to head, then club id so that the order is always the same. */
import { LEAGUE } from './generate.ts';

export interface Result { round: number; home: number; away: number; score: [number, number] }
export interface Since { played: number; won: number; drawn: number; lost: number; scored: number; conceded: number; /** wins against the club with the Crown, where there is one: each is worth one point more */ crowns?: number }
/** Matches and goals are those of the whole season. In the title group the points are not: they are `start` and what he won since the cut. */
export interface TableRow extends Since { club: number; points: number; /** title group only: the points he began the run-in with */ start?: number; /** title group only: his matches since the cut */ since?: Since; /** he wears the Crown now */ wears?: true; /** points taken away for debt */ docked?: number }
/** The Crown of Division 1. The leader wears it from matchday `from`; before that the champions of last season do. Beating the wearer is worth `win` points. */
export const CROWN = { from: 6, win: 4 };
/** Points taken from a club that owes too much. `round`: matchdays played by then. `late`: it was after the cut, so they count in the group. */
export interface Dock { club: number; points: number; round: number; late?: true }
/** By matchday: who wore the Crown */
type Worn = readonly (number | undefined)[];

const count = (clubs: readonly number[], results: readonly Result[], worn?: Worn, docks: readonly Dock[] = []): Map<number, TableRow> => {
  const rows = new Map(clubs.map((club): [number, TableRow] => [club, { club, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 0, ...(worn && { crowns: 0 }) }]));
  for (const r of results)
    for (const [club, us, them, other] of [[r.home, r.score[0], r.score[1], r.away], [r.away, r.score[1], r.score[0], r.home]] as const) {
      const x = rows.get(club);
      if (!x) continue;
      x.played++; x.scored += us; x.conceded += them;
      if (us > them) { x.won++; if (worn?.[r.round] === other) { x.points += CROWN.win; x.crowns!++; } else x.points += 3; } else if (us === them) { x.drawn++; x.points++; } else x.lost++;
    }
  for (const d of docks) { const x = rows.get(d.club); if (x) { x.points -= d.points; x.docked = (x.docked ?? 0) + d.points; } }
  return rows;
};
const byRecord = (a: TableRow, b: TableRow) => b.points - a.points || b.scored - b.conceded - (a.scored - a.conceded) || b.scored - a.scored;
export function makeTable(clubs: readonly number[], results: readonly Result[], worn?: Worn, docks?: readonly Dock[]): TableRow[] {
  const rows = [...count(clubs, results, worn, docks).values()].sort((a, b) => byRecord(a, b) || a.club - b.club), out: TableRow[] = [];
  for (let i = 0; i < rows.length; ) {
    let j = i + 1;
    while (j < rows.length && byRecord(rows[i]!, rows[j]!) === 0) j++;
    const tied = rows.slice(i, j);
    if (tied.length > 1) {
      const ids = tied.map((r) => r.club), between = count(ids, results.filter((r) => ids.includes(r.home) && ids.includes(r.away)));
      tied.sort((a, b) => byRecord(between.get(a.club)!, between.get(b.club)!) || a.club - b.club);
    }
    out.push(...tied);
    i = j;
  }
  return out;
}
/** All of the first half has been played, so the table can be cut */
export const isCut = (clubs: number, results: readonly Result[]): boolean => clubs === LEAGUE.clubs && results.filter((r) => r.round <= LEAGUE.cut).length === (clubs / 2) * LEAGUE.cut;
/**
 * The table of a division. Once everybody has played everybody it is cut in two groups, and nobody leaves his group again.
 * Title group: a head start of one point a place, and level on points the better first half counts. Lower group: everything is kept.
 * With `crown`, the league has a Crown: see `wearers`.
 */
export function leagueTable(clubs: readonly number[], results: readonly Result[], crown?: { champion?: number }, docks: readonly Dock[] = []): TableRow[] {
  const worn = crown && wearers(clubs, results, crown.champion, docks), now = worn?.at(-1);
  return standings(clubs, results, worn, docks).map((r) => (r.club === now ? { ...r, wears: true } : r));
}
function standings(clubs: readonly number[], results: readonly Result[], worn?: Worn, all_: readonly Dock[] = []): TableRow[] {
  const last = all_.length ? results.reduce((n, r) => Math.max(n, r.round), 0) : 0, docks = all_.filter((d) => d.round <= last);
  if (!isCut(clubs.length, results)) return makeTable(clubs, results, worn, docks);
  const early = docks.filter((d) => !d.late), after = docks.filter((d) => d.late), half = makeTable(clubs, results.filter((r) => r.round <= LEAGUE.cut), worn, early).map((r) => r.club), top = half.slice(0, LEAGUE.group), all = count(top, results, worn), late = count(top, results.filter((r) => r.round > LEAGUE.cut), worn, after);
  const title = top.map((club, i): TableRow => { const { points, club: _, ...since } = late.get(club)!, start = LEAGUE.group - i; return { ...all.get(club)!, points: start + points, start, since }; });
  return [...title.sort((a, b) => b.points - a.points || b.start! - a.start!), ...makeTable(half.slice(LEAGUE.group), results, worn, docks)];
}
/**
 * Who wears the Crown, by matchday, up to the one being played or the next one. It is settled before a matchday begins and stays so until the matchday is over, so the order of the kick-offs does not matter.
 * Another club takes it only by going above the wearer on points: level is not enough. After the last matchday the champions have it.
 */
export function wearers(clubs: readonly number[], results: readonly Result[], champion?: number, docks: readonly Dock[] = []): (number | undefined)[] {
  const last = results.reduce((n, r) => Math.max(n, r.round), 0), over = results.filter((r) => r.round === last).length === clubs.length / 2, rounds: Result[][] = Array.from({ length: last + 1 }, () => []), worn: (number | undefined)[] = [undefined];
  for (const r of results) rounds[r.round]!.push(r);
  let holder = champion !== undefined && clubs.includes(champion) ? champion : undefined, points = new Map(clubs.map((c) => [c, 0]));
  for (let n = 1; n <= last + (over ? 1 : 0) || n === 1; n++) {
    const before = () => standings(clubs, rounds.slice(0, n).flat(), worn, docks);
    if (n === LEAGUE.cut + 1 && clubs.length === LEAGUE.clubs) points = new Map(before().flatMap((r) => (r.start ? [[r.club, r.start] as const] : [])));
    for (const d of docks) if (d.round === n - 1 && points.has(d.club) && (d.late || n !== LEAGUE.cut + 1)) points.set(d.club, points.get(d.club)! - d.points);
    if (n > LEAGUE.rounds) holder = before()[0]!.club;
    else if (n >= CROWN.from) {
      const top = Math.max(...points.values());
      if (holder === undefined || top > (points.get(holder) ?? -1)) { const best = [...points].filter(([, v]) => v === top); holder = best.length === 1 ? best[0]![0] : before()[0]!.club; }
    }
    worn.push(holder);
    for (const { home, away, score: [a, b] } of rounds[n] ?? []) for (const [club, d, other] of [[home, a - b, away], [away, b - a, home]] as const) if (points.has(club)) points.set(club, points.get(club)! + (d > 0 ? (other === holder ? CROWN.win : 3) : d ? 0 : 1));
  }
  return worn;
}
