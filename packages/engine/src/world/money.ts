/** What players cost and earn, how long their contracts run, and what a club may spend. Pure, and repeatable from the league's seed. Prices and wages are Harrow Bay's (`market.js`). Plan: Transfers and Seasons (v2), sections 6 and 9. */
import { priced } from './economy.ts';
import { createRng, type Player } from '@bl/shared';
import { SHIFT, showingAt } from '../players/conditions.ts';
import { rate } from '../players/ratings.ts';
import { ageAt, type Club, LEAGUE, REPUTATION, startersAt, type Where, WORLD, type World } from './generate.ts';
import { type Memory, ovrOf } from './memory.ts';
import { punished } from './cup.ts';
import { fills } from './works.ts';
import { movers, type PlayerSeason, type Season, type Seasons, tableOf } from './season.ts';

/** `wage` a month. `ends` is always a 30 June. */
export interface Contract { wage: number; ends: string; /** whoever pays this may talk to him */ clause?: number; /** he has agreed to join this club when it ends */ next?: { club: number; wage: number; ends: string; clause?: number }; /** he plays here on loan. `share`: of his wage, paid by the club he plays for. `buy`: an optional or mandatory fee at this price. */ loan?: { from: number; share: number; since: string; apps: number; round: number; buy?: { kind: 'option' | 'obligation'; fee: number; percent?: number } } }
/** What a club may spend: on players, and on all wages together in a month. `year`: the season it was given for. */
export interface Purse { money: number; wages: number; year: number }
export const MONEY = {
  /** at overall 40, and how fast it grows from there */
  price: 5000, priceUp: 0.21, wage: 100, wageUp: 0.18,
  /** share of his price by age, from 29 on. Keepers are three years behind. */ age: [1, 0.85, 0.65, 0.45, 0.3, 0.18, 0.1], /** share of uncertain potential premium by age, from 21 through 29 */ young: [1, 0.9, 0.75, 0.5, 0.25, 0.15, 0.08, 0.03, 0],
  /** transfer-market inflation each season, based on the long-run game simulation */ marketGrowth: 1.035, marketBaseYear: 2026,
  /** share of his price with 0, 1, 2, 3 and 4 years left. In the last half-year it stays at the first. */ left: [0.3, 0.6, 0.85, 0.95, 1],
  /** a club asks this much for one of its best, and for one it hardly needs */ key: 1.25, spare: 0.9,
  /** the last matches count for this many of the ones before */ recent: 6,
  /** a man over 30 takes less */ old: 0.9,
  /** a new league: what a brother may spend, and room for wages above what he pays */ start: 20e6, /** at real size a club starts with what its name is worth in its division: the biggest and the smallest. Empty: the same `start` for every manager */ ladder: undefined as Record<1 | 2, readonly [number, number]> | undefined, room: 1.15, /** and there is always this much */ least: 1.05,
  /** prize money each 1 June, in millions: first and last place in Division 1, the same in Division 2, and a club that went down. One that came up gets what the last place in Division 1 gets. */ june: { 1: [30, 14], 2: [5, 1.5], down: 8, /** the Giants, by their name in the world. They have no other income here. */ 3: [70, 45] }, /** the best of the lower group gets the prize of this place, so that the group has a race at its top */ bestOfRest: 6,
  /** a brother in the bottom two stays up, and loses this share of his transfer budget. He also has to sell one of his `stake` most valuable men. */ cut: 0.25, stake: 3,
};
priced(MONEY, { price: 26_000, priceUp: 0.185, wage: 5200, wageUp: 0.127, june: { 1: [50, 16], 2: [10, 3], down: 14, 3: [210, 135] }, ladder: { 1: [200e6, 30e6], 2: [30e6, 6e6] } });
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), M = 1e6;
/** Two figures, like a price somebody would name, and whole millions for the dearest */
export const nice = (v: number): number => { const k = Math.min(1e6, 10 ** Math.max(1, Math.floor(Math.log10(Math.max(v, 10))) - 1)); return Math.round(v / k) * k; };
/** What he has shown over this season, not only lately. A price follows this. */
export const shownOf = (p: Player, m: Memory): number => showingAt(p, SHIFT.ordinary + (m.history.reduce((a, h) => a + h.over, 0) + m.now * MONEY.recent) / (m.history.length + MONEY.recent));
/** Where the market goes wrong. How strong each mistake is differs from league to league, between these two. */
export const MARKET = {
  /** pulls everybody towards what his club's name promises */ club: [0.08, 0.2], /** points for a goal more in a match than is usual for his position */ goals: [3, 7], /** points for each point of rating above the usual in his last matches */ form: [0.6, 1.8], /** hope for young men, and giving up on old ones */ age: [0.5, 1.8],
  /** how far off it is about a man, whatever he does: at 18, and from 30 on */ off: [3.4, 1.3], /** never further off than this */ most: 7,
  /** pays less for what it is not sure of, or all prices together would be a sixth too high: dear men cost far more than cheap ones save */ careful: 0.1,
};
/** Goals a match that are usual for a position */
const GOALS: Partial<Record<Player['position'], number>> = { ST: 0.45, RW: 0.25, LW: 0.25, AM: 0.22, RM: 0.15, LM: 0.15, CM: 0.12, DM: 0.05, CB: 0.05 };
type Doing = Pick<PlayerSeason, 'apps' | 'goals' | 'recent' | 'memory' | 'buzz'>;
/** Goals a match above what is usual for his position. A few matches do not count in full. */
export const lucky = (p: Player, o: Doing): number => (o.goals - (GOALS[p.position] ?? 0.02) * o.apps) / (o.apps + 6);
/** Keepers are three years behind */
export const peakAge = (p: Pick<Player, 'position'>, age: number): number => (p.position === 'GK' && age > 25 ? age - 3 : age);
/** What everybody thinks he can do. Prices and wages follow this, never what is true. */
export function believed(seed: string, p: Player, o: Doing, age: number, club?: Club): number {
  const own = createRng(`market/${seed}`), pick = ([lo, hi]: readonly number[]) => lo! + (hi! - lo!) * own.next(), club_ = pick(MARKET.club), goals = pick(MARKET.goals), form = pick(MARKET.form), years = pick(MARKET.age), shown = shownOf(p, o.memory), at = peakAge(p, age), [young, old] = MARKET.off;
  const wide = old! + (young! - old!) * cl((30 - age) / 12, 0, 1), off = createRng(`market/${seed}/${p.id}`).normal(0, 1) * wide - MARKET.careful * wide * wide, last = o.recent.length ? (o.recent.reduce((a, b) => a + b, 0) / o.recent.length - 6.7) * (o.recent.length / 5) : 0;
  return shown + cl(off + (club ? (WORLD.starters[club.division](club.reputation) - 3 - shown) * club_ : 0) + lucky(p, o) * goals + last * form + (at <= 22 ? years : at >= 31 ? -years : 0) + (o.buzz ?? 0), -MARKET.most, MARKET.most);
}
/** A rough idea of the most he could become: off by a little, and narrower the better he is known (0 to 1). The real number never leaves the server, so a price may only use this one with `known` 0, which anybody can see. */
export function outlook(seed: string, p: Player, m: Memory, age: number, known = 0): [number, number] {
  // Keepers reach their decline and lose potential about three years later.
  const ovr = ovrOf(p, m), rng = createRng(`limit/${seed}/${p.id}`), old = peakAge(p, age) >= 30, wide = (7 - 3 * known) * (old ? 0.5 : 1), best = rate(p.limits, p.position), top = old ? Math.min(best, p.ability - SHIFT.ordinary) : best, middle = top + (rng.next() * 2 - 1) * wide * 0.6;
  return [Math.round(Math.max(ovr, middle - wide)), Math.round(Math.max(ovr + 1, Math.min(99, middle + wide)))];
}
/** Years until a contract ends */
export const yearsLeft = (ends: string, today: string): number => Math.max(0, (Date.parse(ends) - Date.parse(today)) / 86_400_000 / 365.25);
const contractShare = (years: number): number => { const t = MONEY.left, y = cl((Math.max(years, 0.5) - 0.5) * (years < 1 ? 2 : 1) + (years < 1 ? 0 : 0.5), 0, t.length - 1), i = Math.min(t.length - 2, Math.floor(y)); return t[i]! + (t[i + 1]! - t[i]!) * (y - i); };
/** What he is worth. `could`: the middle of what everybody thinks he could reach.
 * Performance, potential, contract control and age set the player curve. A
 * smooth premium around 27 values proven prime-age players alongside young
 * players' potential; it tapers into the existing age discount. The market
 * index adds nominal inflation so a stable ability pool does not get cheaper
 * as seasons pass. */
export function valueOf(shown: number, could: number, age: number, keeper: boolean, years: number, year = MONEY.marketBaseYear): number {
  const r = cl(shown, 25, 92), peak = peakAge({ position: keeper ? 'GK' : 'ST' }, age), growth = MONEY.young[cl(peak - 21, 0, MONEY.young.length - 1)]!, up = 1 + (cl(could - r, 0, 20) / 18) * growth, prime = 1 + 0.05 * Math.exp(-(((peak - 27) / 4) ** 2));
  return nice(MONEY.price * Math.exp((r - 40) * MONEY.priceUp) * up * prime * MONEY.age[cl(peak - 29, 0, MONEY.age.length - 1)]! * contractShare(years) * MONEY.marketGrowth ** Math.max(0, year - MONEY.marketBaseYear));
}
/** What he wants to earn in a month */
export const wageFor = (shown: number, age: number): number => nice(MONEY.wage * Math.exp((cl(shown, 30, 92) - 40) * MONEY.wageUp) * (age > 30 ? MONEY.old : 1));
export type Stance = 'key' | 'only' | 'rare' | 'spare' | undefined;
/** How much a club needs each of its men */
export function stancesOf(club: Club, x: Season): Map<number, Stance> {
  const men = club.squad.map((p) => ({ p, v: shownOf(p, x.players.get(p.id)!.memory), o: x.players.get(p.id)! })).sort((a, b) => b.v - a.v || a.p.id - b.p.id);
  return new Map(men.map(({ p, o }, i): [number, Stance] => {
    const same = men.filter((q) => q.p.position === p.position), stance = same.length === 1 ? 'only' : i < 3 ? 'key' : x.round >= 10 && !o.injured && o.apps < x.round / 4 ? 'rare' : same.findIndex((q) => q.p === p) >= startersAt(p.position) * 2 && ageAt(p, x.world.year) > 22 ? 'spare' : undefined;
    return [p.id, stance];
  }));
}
/** What his club asks. The same every time it is asked in a season. */
export const askedFor = (value: number, stance: Stance, seed: string, year: number, id: number): number => nice(value * (stance === 'key' || stance === 'only' ? MONEY.key : stance ? MONEY.spare : 1 + createRng(`asks/${seed}/${year}/${id}`).next() * 0.1));

/** What a club pays in a month. For men on loan both clubs pay their part. */
export function billOf(club: Club, contracts: ReadonlyMap<number, Contract>): number {
  let sum = 0;
  for (const p of club.squad) { const c = contracts.get(p.id); if (c) sum += c.loan ? Math.round(c.wage * c.loan.share) : c.wage; }
  for (const c of contracts.values()) if (c.loan && c.loan.from === club.id) sum += c.wage - Math.round(c.wage * c.loan.share);
  return sum;
}
const until = (year: number, years: number): string => `${year + years}-06-30`, demand = (x: Season, p: Player, c: Club): number => { const age = ageAt(p, x.world.year); return wageFor(believed(x.world.seed, p, x.players.get(p.id)!, age, c), age); };
/** Contracts for everybody, as if they had been signed over the last years */
export function firstContracts(world: World, seasons: readonly Season[], humans: readonly number[]): Map<number, Contract> {
  const all = createRng(`contracts/${world.seed}`), out = new Map<number, Contract>();
  for (const c of world.clubs) {
    const x = seasons.find((s) => s.clubs.has(c.id))!, last: Player[] = [];
    for (const p of c.squad) {
      const rng = all.stream(`${p.id}`), age = ageAt(p, world.year), roll = rng.next(), n = age >= 32 ? (roll < 0.35 ? 1 : 2) : age <= 21 ? 3 + Math.floor(roll * 3) : roll < 0.1 ? 1 : roll < 0.36 ? 2 : roll < 0.66 ? 3 : roll < 0.88 ? 4 : 5;
      out.set(p.id, { wage: nice(demand(x, p, c) * (0.9 + rng.next() * 0.2)), ends: until(world.year, n) });
      if (n === 1) last.push(p);
    }
    // a brother starts with at most three men in their last year: the oldest
    if (humans.includes(c.id)) for (const p of last.sort((a, b) => (a.born < b.born ? -1 : a.born > b.born ? 1 : a.id - b.id)).slice(3)) out.get(p.id)!.ends = until(world.year, 2);
  }
  return out;
}
export interface Renewed { id: number; club: number; was: number; now: number; ends: string }
/** 1 July: contracts that ran out go on, at what the man asks by now. A brother's for a year, because the assistant decides nothing else for him. Whoever is new gets his first one. */
export function nextContracts(world: World, seasons: readonly Season[], before: ReadonlyMap<number, Contract>, humans: readonly number[], /** a manager's contracts end when they end, and whoever has agreed to move will */ over = false): { contracts: Map<number, Contract>; renewed: Renewed[] } {
  const all = createRng(`contracts/${world.seed}/${world.year}`), contracts = new Map<number, Contract>(), renewed: Renewed[] = [];
  for (const c of world.clubs) {
    const x = seasons.find((s) => s.clubs.has(c.id))!, own = humans.includes(c.id);
    for (const p of c.squad) {
      const old = before.get(p.id), rng = all.stream(`${p.id}`), age = ageAt(p, world.year);
      if (old && (old.ends > until(world.year, 0) || (over && (own || old.next)))) { contracts.set(p.id, old); continue; }
      const now: Contract = { wage: demand(x, p, c), ends: until(world.year, !old ? (age <= 19 ? 3 : rng.int(2, 4)) : own || age >= 33 ? 1 : age >= 31 ? 2 : rng.int(2, 4)) };
      contracts.set(p.id, now);
      if (old) renewed.push({ id: p.id, club: c.id, was: old.wage, now: now.wage, ends: now.ends });
    }
  }
  return { contracts, renewed };
}
const line = ([best, worst]: readonly number[], place: number, of: number) => (best! + ((worst! - best!) * (Math.min(place, of) - 1)) / (of - 1)) * M;
/** The prize for a place in the division it plays in from now on */
export const juneMoney = (division: Where, place: number, moved?: 'up' | 'down'): number => nice(moved === 'down' ? MONEY.june.down * M : moved === 'up' ? MONEY.june[1][1]! * M : line(MONEY.june[division], division === 1 && place === LEAGUE.group + 1 ? MONEY.bestOfRest : place, REPUTATION[division].length));
/** The money of a new league: the same for every brother. AI clubs get what their strength in the division is worth. */
/** How a club ranks by its name among those of its division, or of the Giants */
const rankOf = (world: World, c: Club) => world.clubs.filter((q) => q.division === c.division && (q.reputation > c.reputation || (q.reputation === c.reputation && q.id < c.id))).length + 1;
/** What a manager's club may spend in its first summer. The same online as alone. */
export function startMoney(world: World, c: Club): number {
  const l = MONEY.ladder; if (!l || c.division === 3) return MONEY.start;
  const [most, least] = l[c.division];
  return nice(most * (least / most) ** ((rankOf(world, c) - 1) / (REPUTATION[c.division].length - 1)));
}
export function firstPurses(world: World, contracts: ReadonlyMap<number, Contract>, humans: readonly number[]): Map<number, Purse> {
  return new Map(world.clubs.map((c) => [c.id, { money: MONEY.ladder && c.division !== 3 ? startMoney(world, c) : humans.includes(c.id) ? MONEY.start : juneMoney(c.division, rankOf(world, c)), wages: nice(billOf(c, contracts) * MONEY.room), year: world.year }]));
}
/** A month in the books of a manager's club, in whole pounds */
export interface Month { tickets: number; tv: number; sponsors: number; prize: number; wages: number; staff: number; ground: number; /** on what the club owes */ interest?: number; /** TV for his place and for matches shown live, where `tv` is the equal share, and shirts sold */ tvPlace?: number; tvLive?: number; shirts?: number; /** what the academy costs above the usual, and what was built */ academy?: number; building?: number }
export const INCOME = { /** a year that comes from the sponsor deals instead of the TV line, once there are deals: with it a middle club has something to bargain over */ fromTv: { 1: 3e6, 2: 0.25e6, 3: 3e6 }, /** a year, by division. The Giants, 3, have no books: only what is left counts for them. */ tv: { 1: 12e6, 2: 1e6, 3: 12e6 }, staff: { 1: 2e6, 2: 0.2e6, 3: 2e6 }, /** a year for each seat */ ground: { 1: 40, 2: 5, 3: 40 }, /** what a visitor leaves behind */ ticket: { 1: 20, 2: 3, 3: 20 }, /** sponsors pay at least this in a year */ least: { 1: 1e6, 2: 0.1e6, 3: 1e6 }, /** what a club that keeps to its wage budget has left in a year, before the prize money */ steady: { 1: 4.5e6, 2: 0.7e6, 3: 4.5e6 } };
priced(INCOME, { fromTv: { 1: 20e6, 2: 2.5e6, 3: 20e6 }, tv: { 1: 80e6, 2: 10e6, 3: 80e6 }, staff: { 1: 10e6, 2: 1e6, 3: 10e6 }, ground: { 1: 160, 2: 40, 3: 160 }, ticket: { 1: 70, 2: 18, 3: 70 }, least: { 1: 6e6, 2: 0.6e6, 3: 6e6 }, steady: { 1: 4e6, 2: 1.5e6, 3: 4e6 } });
/** One month. `homes`: league matches at home in it. `place`: a full ground needs a good season. Sponsors pay what such a club needs, so whoever pays less in wages than his budget keeps the rest, and whoever plays before more people too. */
export function monthOf(club: Pick<Club, 'division' | 'capacity'>, purse: Purse, bill: number, homes: number, place: number, /** the staff budget of a year. The owner pays it, whatever becomes of it. */ staff: number = INCOME.staff[club.division], /** seats built since the league began, which are part of the capacity, and seats that are closed. Sponsors pay as if there were neither. */ built: { seats: number; closed: number } = { seats: 0, closed: 0 }, /** what its sponsor deals pay in a year. Without deals, sponsors pay what a club on its wage budget needs. */ signed?: number): Month {
  const d = club.division, base = club.capacity - built.seats, seats = (share: number) => base * share * INCOME.ticket[d], tv = INCOME.tv[d] - (signed === undefined ? 0 : INCOME.fromTv[d]), ground = base * INCOME.ground[d], full = Math.min(1, 0.8 + 0.16 * (1 - place / LEAGUE.clubs));
  const sponsors = signed ?? Math.max(INCOME.least[d], (purse.wages / MONEY.room) * 12 + staff + ground + INCOME.steady[d] - tv - seats(0.88) * (LEAGUE.rounds / 2)), m = (v: number) => Math.round(v / 12);
  return { tickets: Math.round(homes * (seats(full) + (built.seats * fills(place) - built.closed * full) * INCOME.ticket[d])), tv: m(tv), sponsors: m(sponsors), prize: 0, wages: Math.round(bill), staff: m(staff), ground: m(club.capacity * INCOME.ground[d]) };
}
export const leftOf = (m: Month): number => m.tickets + m.tv + (m.tvPlace ?? 0) + (m.tvLive ?? 0) + (m.shirts ?? 0) + m.sponsors + m.prize - m.wages - m.staff - m.ground - (m.interest ?? 0) - (m.academy ?? 0) - (m.building ?? 0);
export interface Given { /** prize money, on top of what was left */ got: number; /** taken away again, for a brother in the bottom two */ cut?: number; purse: Purse }
/** 1 June, when the season is over: new budgets by where everybody finished. What a brother did not spend stays his. The computer clubs have no books, so what is left of their months comes with the prize. The wage budget goes half the way to what clubs at his place pay. */
export function junePurses(world: World, seasons: Readonly<Seasons>, contracts: ReadonlyMap<number, Contract>, before: ReadonlyMap<number, Purse>, humans: readonly number[]): Map<number, Given> {
  const order = seasons.slice(0, 2).map((x) => tableOf(x).map((r) => r.club)), bill = new Map(world.clubs.map((c) => [c.id, billOf(c, contracts)])), { up, down } = movers(order, humans);
  const next = [[...order[0]!.filter((id) => !down.includes(id)), ...up], [...down, ...order[1]!.filter((id) => !up.includes(id))]].map((ids) => ids.map((id) => bill.get(id)!).sort((a, b) => b - a));
  const guilty = punished(seasons);
  return new Map(world.clubs.map((c): [number, Given] => {
    // the Giants have no table: the world pays them for their name, and they pay what they always paid
    if (c.division === 3) { const got = juneMoney(3, rankOf(world, c)); return [c.id, { got, purse: { money: got + INCOME.steady[3], wages: nice(Math.max(bill.get(c.id)! * MONEY.room, before.get(c.id)!.wages)), year: world.year + 1 } }]; }
    const moved = up.includes(c.id) ? 'up' : down.includes(c.id) ? 'down' : undefined, human = humans.includes(c.id), division = moved === 'up' ? 1 : moved === 'down' ? 2 : c.division, place = moved === 'up' ? LEAGUE.clubs : moved === 'down' ? 1 : order[c.division - 1]!.indexOf(c.id) + 1;
    const near = next[division - 1]!.slice(Math.max(0, place - 3), place + 2), usual = (near.reduce((a, b) => a + b, 0) / near.length) * MONEY.room, old = before.get(c.id)!, got = juneMoney(division, place, moved), money = human ? old.money + got : got + INCOME.steady[division], cut = human && guilty.includes(c.id) ? Math.round(Math.max(0, money) * MONEY.cut) : 0;
    return [c.id, { got, ...(cut && { cut }), purse: { money: money - cut, wages: nice(Math.max(bill.get(c.id)! * MONEY.least, (old.wages + usual) / 2)), year: world.year + 1 } }];
  }));
}
/** A wage budget is never below what the men earn, as long as contracts go on by themselves */
export const atLeast = (p: Purse, bill: number): Purse => ({ ...p, wages: Math.max(p.wages, nice(bill * MONEY.least)) });
/** Moves funds between transfer budget and monthly wage budget (12 months = 1 year). Returns the updated purse or an error message. */
export function shiftPurse(p: Purse, nextWages: number, minMoney: number, minWages: number): Purse | string {
  if (!Number.isSafeInteger(nextWages) || nextWages < 0) return 'Choose a whole wage budget';
  if (nextWages < minWages) return `Your wage bill and open offers need at least ${minWages} a month`;
  const nextMoney = p.money - (nextWages - p.wages) * 12;
  if (nextWages > p.wages && nextMoney < minMoney) return 'Not enough transfer budget to move into wages';
  return { ...p, money: nextMoney, wages: nextWages };
}
