/** Selling and keeping: what another club pays for a man, when a contract can be talked about, release clauses, and men who leave. Pure, except `dropMan`, which changes the league it is given. Plan: Transfers and Seasons (v2), sections 5, 6, 7 and 11. */
import { createRng, type Player, type Position, type Rng } from '@bl/shared';
import { ageAt, type Club, makePlayer, type World } from './generate.ts';
import { forget, freshSeason, type Free, inOrder } from './deals.ts';
import { believed, type Contract, nice, outlook, shownOf, stancesOf, valueOf, wageFor, yearsLeft } from './money.ts';
import type { Season } from './season.ts';

export const KEEP = {
  /** talks begin so many years before the end, and after so many refusals he waits for the next window. He signs for this much less than he asks. */ talks: 1.5, tries: 3, margin: 0.06,
  /** every time a bigger club was turned down for him, twice at most in a year */ grudge: 0.08,
  /** nobody can be sold or released below so many men and keepers. In summer the youth team fills up to `fill`. */ men: 18, keepers: 2, fill: 20,
  /** an offer for a man stands so many days. Between two for men who are not on the list there are at least `gap`. */ stands: 3, gap: 4,
  /** chance a day: somebody on the list, somebody who is not, a clause that is worth paying, a man who is free in summer. In an hour of deadline day the first two count double. */ listed: 0.3, asks: 0.1, clause: 0.15, free: 0.008,
  /** what a club pays of his worth: as first choice, or behind others, and up to `more` on top */ first: 0.92, second: 0.82, more: 0.1, /** a man who came less than a year ago brings at most this much of what he cost */ resale: 1.25,
  /** the price of a clause, in times his worth */ from: 1.5, to: 3, /** share of men who want one, and what they want more without it. Others take less if they get one. */ want: 0.3, without: 1.1, with: 0.95, /** share of the best at other clubs who have one from the start */ have: 0.25,
  /** clubs that want to sell take this much less after every hour of deadline day */ hour: 0.04, /** share of needed men a club has not renewed by January */ late: 0.12, /** share of the wages left that it costs to let a man go */ release: 0.5,
};
/** The five rounds of deadline day, in minutes */
export const ROUNDS = [19, 20, 21, 22, 23].map((h) => h * 60);
/** From January on a man in his last half-year may agree to join another club in summer */
export const lastHalf = (ends: string, date: string): boolean => ends.slice(0, 4) === date.slice(0, 4) && date.slice(5) <= '06-30';
export const willPay = (worth: number, place: 0 | 1 | 2, seed: string, year: number, club: number, id: number): number => nice(worth * ((place === 0 ? KEEP.first : KEEP.second) + createRng(`pays/${seed}/${year}/${club}/${id}`).next() * KEEP.more));
/** The price his clause would have now, if he gets one */
export const clauseAt = (worth: number, seed: string, year: number, id: number): number => nice(Math.max(1e4, worth) * (KEEP.from + createRng(`clause/${seed}/${year}/${id}`).next() * (KEEP.to - KEEP.from)));
/** Whether he asks for a clause */
export const ambitious = (seed: string, id: number, age: number): boolean => age <= 30 && createRng(`ambition/${seed}/${id}`).next() < KEEP.want;
/** Some of the best men at other clubs have a clause */
export function firstClauses(world: World, seasons: readonly Season[], contracts: Map<number, Contract>, humans: readonly number[]): void {
  for (const x of seasons) for (const c of x.clubs.values()) {
    if (humans.includes(c.id)) continue;
    // called every summer: whoever has one keeps it
    for (const { p, v } of c.squad.map((p) => ({ p, v: shownOf(p, x.players.get(p.id)!.memory) })).sort((a, b) => b.v - a.v || a.p.id - b.p.id).slice(0, 5)) {
      if (contracts.get(p.id)!.clause || createRng(`has/${world.seed}/${p.id}`).next() >= KEEP.have) continue;
      const age = ageAt(p, world.year), [lo, hi] = outlook(world.seed, p, x.players.get(p.id)!.memory, age), worth = believed(world.seed, p, x.players.get(p.id)!, age, c);
      contracts.set(p.id, { ...contracts.get(p.id)!, clause: clauseAt(valueOf(worth, worth + Math.max(0, (lo + hi) / 2 - v), age, p.position === 'GK', 3, world.year), world.seed, world.year, p.id) });
    }
  }
}
/** January: the other clubs renew the men they need. Whoever is left in his last half-year can be talked to. */
export function renewNeeded(world: World, seasons: readonly Season[], contracts: Map<number, Contract>, humans: readonly number[], date: string): void {
  const all = createRng(`needed/${world.seed}/${date.slice(0, 4)}`);
  for (const x of seasons) for (const c of x.clubs.values()) {
    if (humans.includes(c.id)) continue;
    const stances = stancesOf(c, x);
    for (const p of c.squad) {
      const old = contracts.get(p.id)!, stance = stances.get(p.id), rng = all.stream(String(p.id)), age = ageAt(p, world.year);
      if (!lastHalf(old.ends, date) || old.next || stance === 'rare' || stance === 'spare' || rng.next() < KEEP.late) continue;
      contracts.set(p.id, { wage: wageFor(believed(world.seed, p, x.players.get(p.id)!, age, c), age), ends: `${Number(date.slice(0, 4)) + (age >= 32 ? 1 : rng.int(2, 4))}-06-30`, ...(old.clause && { clause: old.clause }) });
    }
  }
}
export const releaseCost = (c: Contract, today: string): number => nice(yearsLeft(c.ends, today) * 12 * c.wage * KEEP.release);
/** He leaves a club for no other one */
export function dropMan(seasons: readonly Season[], club: number, id: number): Free {
  const x = seasons.find((s) => s.clubs.has(club))!, c = x.clubs.get(club)!, p = c.squad.find((q) => q.id === id)!, own = x.players.get(id)!, fresh = freshSeason();
  forget(x, id); x.players.delete(id); c.squad = c.squad.filter((q) => q.id !== id); inOrder(x);
  // this season's numbers and his ban stay his
  return { p, own: { ...own, run: 0, memory: { ...own.memory, trust: fresh.memory.trust, partner: undefined } } };
}
/** The man a club that has just bought somebody can do without: the weakest in the same position */
export const spareAt = (club: Club, x: Season, pos: Position, not: number): Player | undefined => club.squad.filter((p) => p.position === pos && p.id !== not).sort((a, b) => shownOf(a, x.players.get(a.id)!.memory) - shownOf(b, x.players.get(b.id)!.memory) || b.id - a.id)[0];
/** Somebody from the youth team, when a club runs out of men */
export function youngster(club: Club, pos: Position, year: number, id: number, rng: Rng, /** points the youth coach adds or takes */ lift = 0): Player { const age = rng.int(17, 19), level = lift + club.squad.reduce((a, p) => a + p.ability, 0) / Math.max(1, club.squad.length) - rng.int(9, 15); return makePlayer(rng, id, pos, level, year, { age, potential: level + rng.int(6, 16) }); }
