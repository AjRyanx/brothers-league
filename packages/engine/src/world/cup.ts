/** The two cups. Open Cup: all 32 clubs of both divisions, five rounds. Continental Cup: two of them against the six Giants, three rounds. One match each, and somebody always wins. Plan: The Crown (v2), sections 5 and 6. */
import { createRng, type Rng } from '@bl/shared';
import type { Fixture } from './fixtures.ts';
import { byDate, CUP, EURO, isCup, isEuro, isFinal } from './kickoffs.ts';
import type { Bossed, PlayerSeason, Season, Seasons } from './season.ts';
import { ABROAD, bottomTwo, RECOVERY, tableOf } from './season.ts';
import type { Result } from './table.ts';
import type { Club } from './generate.ts';

/** `score` is the one after extra time, if there was any. `pens`: the shoot-out. */
export interface Tie extends Result { extra?: true; pens?: [number, number] }
/** The rounds that are drawn, and what has been played. Both divisions of a season hold the same one. */
export interface Cup { fixtures: Fixture[]; results: Tie[] }
export const winnerOf = (r: Pick<Tie, 'home' | 'away' | 'score' | 'pens'>): number => ((r.pens ? r.pens[0] - r.pens[1] : r.score[0] - r.score[1]) > 0 ? r.home : r.away);
/** Who won it, once the final is over */
export const cupWinner = (cup: Cup | undefined): number | undefined => { const r = cup?.results.find((q) => isFinal(q.round)); return r && winnerOf(r); };
/** Who pays for ending in the bottom two of Division 1. Whoever won the Open Cup is forgiven. */
export const punished = (seasons: Readonly<Seasons>): number[] => { const won = cupWinner(seasons[0].cup); return bottomTwo(tableOf(seasons[0]).map((r) => r.club)).filter((c) => c !== won); };
/** Every club at home from strongest to weakest, as the tables stand: Division 1 first. The weaker of two plays at home. */
export const standings = (seasons: Readonly<Seasons>): number[] => seasons.slice(0, 2).flatMap((x) => tableOf(x).map((r) => r.club));
/** The round that is played next or being played: its number, or none before the first draw and after the final */
export const cupRound = (cup: Cup | undefined): number | undefined => cup?.fixtures.find((f) => !cup.results.some((r) => r.round === f.round && r.home === f.home))?.round;
/** The next round of either cup, whichever comes first */
export const nextTies = (s: Season): number | undefined => [cupRound(s.cup), cupRound(s.euro)].filter((r) => r !== undefined).map((round) => ({ round })).sort(byDate)[0]?.round;
/** The matchday that was begun last is over in both divisions, and it is between these two */
const between = (seasons: Readonly<Seasons>, from: number, to: number): boolean => seasons.slice(0, 2).every((x) => x.round >= from && x.round <= to && x.results.filter((r) => r.round === x.round).length === x.clubs.size / 2);
const shuffle = (ids: number[], rng: Rng): number[] => { for (let i = ids.length - 1; i > 0; i--) { const j = rng.int(0, i); [ids[i], ids[j]] = [ids[j]!, ids[i]!]; } return ids; };
/** The last round that has been drawn, or the base when there is none */
const lastOf = (cup: Cup, base: number): number => cup.fixtures.reduce((a, f) => Math.max(a, f.round), base);
/** Puts the pairs of a round into the cup, the weaker of two at home. Kick-off times go by this order, and it is the one they have in the save. */
function pairUp(cup: Cup, round: number, ids: readonly number[], order: readonly number[]): void {
  const pairs: Fixture[] = [];
  for (let i = 0; i < ids.length; i += 2) { const [a, b] = [ids[i]!, ids[i + 1]!], weaker = order.indexOf(a) > order.indexOf(b); pairs.push({ round, home: weaker ? a : b, away: weaker ? b : a }); }
  cup.fixtures.push(...pairs.sort((a, b) => a.home - b.home));
}
const through = (cup: Cup, round: number): number[] => cup.results.filter((r) => r.round === round).map(winnerOf).sort((a, b) => a - b);
/**
 * Draws the next round when its time has come: the first after a few matchdays of the league, every other one as soon as the round before is over.
 * An open draw: everybody can meet everybody. Always the same for the same season. Gives the round, if there was a draw.
 */
export function drawCup(seasons: Readonly<Seasons>): number | undefined {
  const { cup, world } = seasons[0];
  if (!cup || cupRound(cup) !== undefined) return undefined;
  const last = lastOf(cup, CUP.base), next = last + 1;
  if (last - CUP.base >= CUP.rounds) return undefined;
  // the first draw needs a table that says something. A league that is past the first cup weekend waits for next season.
  if (last === CUP.base && !between(seasons, CUP.from, CUP.before)) return undefined;
  const order = standings(seasons), left = last === CUP.base ? order.slice().sort((a, b) => a - b) : through(cup, last);
  pairUp(cup, next, shuffle(left, createRng(`${world.seed}/${world.year}/cup/${next - CUP.base}`)), order);
  return next;
}
/** Who goes to the Continental Cup next season: the champions and the winners of the Open Cup. If one club won both, or nobody won the cup, the runners-up. `table`: Division 1 at the end. */
export const qualified = (table: readonly number[], cup: number | undefined): [number, number] => [table[0]!, cup === undefined || cup === table[0] ? table[1]! : cup];
/**
 * The same for the Continental Cup. The two home clubs cannot meet in the quarter-finals, everything after that is open.
 * A Giant counts as stronger than any home club, so every home club that meets one plays in its own ground.
 */
export function drawEuro(seasons: Readonly<Seasons>): number | undefined {
  const [{ euro, world, entrants }, , abroad] = seasons;
  if (!euro || !abroad || !entrants || cupRound(euro) !== undefined) return undefined;
  const last = lastOf(euro, EURO.base), next = last + 1;
  if (last - EURO.base >= EURO.rounds) return undefined;
  if (last === EURO.base && !between(seasons, EURO.from, EURO.before)) return undefined;
  const giants = [...abroad.clubs.values()].sort((a, b) => b.reputation - a.reputation || a.id - b.id).map((c) => c.id), order = [...giants, ...entrants], rng = createRng(`${world.seed}/${world.year}/euro/${next - EURO.base}`);
  if (last === EURO.base) { const [a, b, ...rest] = shuffle(giants.slice().sort((x, y) => x - y), rng); pairUp(euro, next, [entrants[0], a!, entrants[1], b!, ...rest], order); }
  else pairUp(euro, next, shuffle(through(euro, last), rng), order);
  return next;
}
/** Where a final is played: the biggest ground of a club that is not in it. That of the Open Cup stays at home. */
export const finalGround = (seasons: Readonly<Seasons>, f: Fixture): number => (isEuro(f.round) ? seasons : seasons.slice(0, 2)).flatMap((x) => [...x.clubs.values()]).filter((c) => c.id !== f.home && c.id !== f.away).reduce((a, b) => (b.capacity > a.capacity ? b : a)).id;

/** Two maps seen as one. A new entry goes where `of` says. */
class Both<V> extends Map<number, V> {
  readonly #of: (key: number) => Map<number, V>; readonly #all: () => Map<number, V>[];
  constructor(all: () => Map<number, V>[], of?: (key: number) => Map<number, V>) { super(); this.#all = all; this.#of = of ?? ((k) => all().find((m) => m.has(k)) ?? all()[0]!); }
  override get(k: number): V | undefined { return this.#of(k).get(k); }
  override has(k: number): boolean { return this.#of(k).has(k); }
  override set(k: number, v: V): this { this.#of(k).set(k, v); return this; }
  override delete(k: number): boolean { return this.#of(k).delete(k); }
  override get size(): number { return this.#all().reduce((n, m) => n + m.size, 0); }
  override *entries(): MapIterator<[number, V]> { for (const m of this.#all()) yield* m.entries(); }
  override *keys(): MapIterator<number> { for (const m of this.#all()) yield* m.keys(); }
  override *values(): MapIterator<V> { for (const m of this.#all()) yield* m.values(); }
  override [Symbol.iterator](): MapIterator<[number, V]> { return this.entries(); }
  override forEach(f: (v: V, k: number, m: Map<number, V>) => void): void { for (const [k, v] of this.entries()) f(v, k, this); }
}
/** Several seasons as one, with the ties of a cup as its fixtures, so that a tie is prepared and closed like any match. It always shows what they hold now, and what is changed in it is changed in them. */
function tieView(all: readonly [Season, ...Season[]], cup: Cup): Season {
  const [a] = all;
  // two men who know each other play for the same club
  const pairOf = (k: number) => (all.find((x) => x.players.has(Math.floor(k / 1e6))) ?? a).pairs;
  return {
    world: a.world, division: 1, tie: true, clubs: new Both<Club>(() => all.map((x) => x.clubs)), players: new Both<PlayerSeason>(() => all.map((x) => x.players)), bosses: new Both<Bossed>(() => all.map((x) => x.bosses)), pairs: new Both<number>(() => all.map((x) => x.pairs), pairOf),
    cup, fixtures: cup.fixtures, results: cup.results, injuries: 0, suspensions: 0, decisions: [], humans: all.flatMap((x) => x.humans),
    get round() { return a.round; }, set round(_: number) { /* the cup has no rounds of its own to begin */ },
  };
}
const views = new WeakMap<Season, Season>(), nights = new WeakMap<Season, Season>();
/** Both divisions as one season, for the Open Cup */
export function cupSeason([a, b]: Readonly<Seasons>): Season {
  const cup = (a.cup ??= b.cup ??= { fixtures: [], results: [] });
  let view = views.get(a); if (!view) views.set(a, (view = tieView([a, b], cup)));
  return view;
}
/** All clubs as one season, for the Continental Cup. None without clubs abroad. */
export function euroSeason([a, b, abroad]: Readonly<Seasons>): Season | undefined {
  if (!abroad) return undefined;
  a.euro = b.euro = abroad.euro = a.euro ?? { fixtures: [], results: [] };
  let view = nights.get(a); if (!view) nights.set(a, (view = tieView([a, b, abroad], a.euro)));
  return view;
}
/** The season a round of a cup is kept in */
export const tiesOf = (seasons: Readonly<Seasons>, round: number): Season => (isEuro(round) ? euroSeason(seasons)! : cupSeason(seasons));
/** The season a round belongs to, for a club */
export const seasonFor = (seasons: Readonly<Seasons>, round: number, club: number): Season | undefined => (isCup(round) ? tiesOf(seasons, round) : seasons.find((x) => x.clubs.has(club)));
/** A week goes by for the clubs abroad too: whoever is out is closer to coming back. Called when a matchday of the league begins. */
export function weekAbroad(seasons: Readonly<Seasons>): void { for (const x of seasons.slice(2)) for (const o of x.players.values()) { if (o.injured) o.injured--; if (o.banned) o.banned--; o.energy = Math.min(ABROAD.energy, 100 - (100 - o.energy) * (1 - RECOVERY)); } }
