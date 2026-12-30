/** The other clubs trade: with each other, most of all near the end of a window, and in secret against the managers. They use the same prices, budgets and wishes as everybody, and never look at what a manager offers. Plan: Transfers and Seasons (v2), section 10, part two. */
import { ageAt, FASHION, billOf, kindAbroad, outlook, oldestFor, likely, partnerIn, spends, taste, type Club, clubSays, clubSees, endsFrom, KEEP, mindOf, moveMan, nice, placeIn, type Season, shownOf, spareAt, stancesOf, turnDay, wageFor, windowOn, daysBetween } from '@bl/engine';
import { createRng, type Position, type Rng } from '@bl/shared';
import { arrive, hisClub, justMoved, type Man, manOf, priceOf, replaces, seasonOf, seatOf, type Strength, thought, waits } from './buying.ts';
import { numberClubs } from './fashion.ts';
import { letGo } from './selling.ts';
import type { Deal, State } from './store.ts';

export const CLUBS = {
  /** deals between clubs on an ordinary day of a window, in its last week, on the morning of the last day and in each of its rounds. Together about three a club and year, counting both sides. */ summer: { day: 0.25, week: 1.4, last: 3, round: 2.6 }, January: { day: 0.12, week: 0.7, last: 1.5, round: 1.1 },
  /** chance that another club wants the same man as a manager on this morning, or in this round: near the end of a window, before, and for a man without a club when none is open */ late: 0.45, early: 0.15, never: 0.05,
  /** so much better than the man he replaces */ gain: 1, /** somebody in the team with whom he goes well counts this much */ pair: 2, /** one deal in so many is for a talent from abroad who does not start yet */ talents: 0.15, /** he has to be this much better at his best than the team is now */ hope: 1, /** a coach's taste counts this much when he picks among men who would help */ taste: 0.8,
};
const wages = (s: State, club: Club): number => s.purses.get(club.id)!.wages - billOf(club, s.contracts), chance = (rng: Rng, n: number): number => Math.floor(n) + (rng.next() < n % 1 ? 1 : 0);
/** 0 to 1: how much a club that buys by numbers wants him for his score */
const drawn = (man: Man): number => (man.own.score ? Math.min(1, (man.own.score - FASHION.draws + 5) / 25) : 0);
/** How many deals the clubs make on this morning, or in this round. It depends on the day alone, so matches on both sides of a quiet night can be played together. */
export function busy(s: State, date: string, round = 0): number {
  const w = windowOn(date);
  if (!w || date === turnDay(s.world.year) || s.handed) return 0;
  const n = CLUBS[w.name], left = daysBetween(date, w.to);
  return chance(createRng(`clubs/${s.world.seed}/${date}/${round}`), round ? n.round : !left ? n.last : left <= 7 ? n.week : n.day);
}
/** What this man would mean to a club: whether he starts, how much better he is, and what he wants */
function fits(s: State, club: Club, x: Season, man: Man, strong: Strength, /** it buys by numbers */ counts = false): { gain: number; wage: number; rival?: number } | undefined {
  const { p } = man, age = ageAt(p, s.world.year), shown = clubSees(s.world.seed, club.id, p, man.own, age, man.club, counts ? FASHION.eyes : undefined);
  if (age > oldestFor(club.manager) || club.squad.some((q) => q.name === p.name)) return undefined;
  const { place, rival } = placeIn(club, x, p, shown), gain = rival ? shown - shownOf(rival, x.players.get(rival.id)!.memory) : 0;
  if (place || gain < CLUBS.gain) return undefined;
  const mind = mindOf({ place, age, usual: wageFor(thought(s, man), age), mine: strong(club.id), ...((his) => his !== undefined && { his })(hisClub(s, man, strong)), seed: s.world.seed, id: p.id });
  return mind.comes && mind.wage <= wages(s, club) ? { gain, wage: mind.wage, rival: rival?.id } : undefined;
}
/** What a talent from abroad could become there, as well as the club can guess it */
function hopes(s: State, club: Club, x: Season, man: Man, strong: Strength): { gain: number; wage: number } | undefined {
  const { p, own } = man, age = ageAt(p, s.world.year); if (kindAbroad(age) !== 'talent' || club.squad.some((q) => q.name === p.name)) return undefined;
  const shown = clubSees(s.world.seed, club.id, p, own, age), [lo, hi] = outlook(s.world.seed, p, own.memory, age), gain = shown + Math.max(0, (lo + hi) / 2 - shownOf(p, own.memory)) - strong(club.id); if (gain < CLUBS.hope) return undefined;
  const mind = mindOf({ place: placeIn(club, x, p, shown).place, age, usual: wageFor(thought(s, man), age), mine: strong(club.id), his: hisClub(s, man, strong)!, seed: s.world.seed, id: p.id });
  return mind.comes && mind.wage <= wages(s, club) ? { gain, wage: mind.wage } : undefined;
}
/** Nobody has a say in his future yet: not on loan, not promised, and no manager waits for an answer about him */
const free = (s: State, id: number): boolean => { const c = s.contracts.get(id); return !c?.loan && !c?.next && !justMoved(s, id) && !s.seats.some((h) => h.offers.some((o) => waits(o) && (o.player === id || o.also?.player === id))); };
/** He goes to another club. The weakest man there in his position goes the other way, if he wants to and the money allows. Otherwise the seller looks for somebody else and the weakest man is let go. */
export function clubBuys(s: State, man: Man, to: number, fee: number, wage: number, date: string, strong: Strength): Deal[] {
  const x = seasonOf(s, to), club = x.clubs.get(to)!, { club: from, own } = man, deals: Deal[] = [], year = s.world.year, pay = (id: number, v: number) => { const q = s.purses.get(id)!; s.purses.set(id, { ...q, money: q.money + v }); }, length = (age: number) => endsFrom(date)[age >= 31 ? 1 : 3]!;
  const spare = club.squad.length >= 25 ? spareAt({ ...club, squad: club.squad.filter((q) => free(s, q.id) && !s.contracts.get(q.id)?.loan) }, x, man.p.position, man.p.id) : undefined, other = spare && manOf(s, spare.id)!;
  let back: { worth: number; wage: number } | undefined;
  if (from && other) {
    const age = ageAt(other.p, year), shown = clubSees(s.world.seed, from.id, other.p, other.own, age, club), { place } = placeIn({ ...from, squad: from.squad.filter((q) => q.id !== man.p.id) }, man.x!, other.p, shown), mind = mindOf({ place, age, usual: wageFor(thought(s, other), age), mine: strong(from.id), his: strong(to), seed: s.world.seed, id: other.p.id }), worth = priceOf(s, other, true).price;
    if (place < 2 && mind.comes && worth <= fee && mind.wage <= wages(s, from) + s.contracts.get(man.p.id)!.wage) back = { worth, wage: mind.wage };
  }
  pay(to, -fee);
  if (from) pay(from.id, fee);
  const p = moveMan(s.world, s.seasons, { p: man.p, own }, to, from?.id);
  s.free.delete(p.id); s.contracts.set(p.id, { wage, ends: length(ageAt(p, year)) }); arrive(s, p.id, date);
  deals.push({ p, ...(from && { from: from.id, x: man.x! }), own, to, fee, date });
  if (other && back && from) {
    const q = moveMan(s.world, s.seasons, { p: other.p, own: other.own }, from.id, to); pay(from.id, -back.worth); pay(to, back.worth);
    s.contracts.set(q.id, { wage: back.wage, ends: length(ageAt(q, year)) }); arrive(s, q.id, date); deals.push({ p: q, from: to, x, own: other.own, to: from.id, fee: back.worth, date });
  } else if (spare) deals.push(letGo(s, to, spare.id, date));
  if (from && !back) deals.push(...replaces(s, man, fee, date, strong));
  return deals;
}
/** The position in which a club is weakest, compared with the rest of its team */
function wish(s: State, club: Club, x: Season, strong: Strength, rng: Rng): Position | undefined {
  const by = Map.groupBy(club.squad, (p) => p.position); let best: Position | undefined, most = -Infinity;
  for (const [pos, men] of by) { const top = Math.max(...men.map((p) => shownOf(p, x.players.get(p.id)!.memory))), v = strong(club.id) - top + rng.normal(0, 2); if (v > most) { most = v; best = pos; } }
  return best;
}
/** The deals of the other clubs among themselves on this morning, or in this round. Managers' men are not touched: for them they bid openly (selling.ts). */
export function clubsTrade(s: State, date: string, strong: Strength, round = 0): Deal[] {
  const out: Deal[] = [], n = busy(s, date, round), rng = createRng(`trade/${s.world.seed}/${date}/${round}`), clubs = s.seasons.flatMap((x) => [...x.clubs.keys()]).filter((id) => !seatOf(s, id)).sort((a, b) => a - b), moved = new Set<number>(), numbers = new Set(numberClubs(s));
  for (let done = 0, tries = 0; done < n && tries < n * 6; tries++) {
    const id = rng.pick(clubs), x = seasonOf(s, id), club = x.clubs.get(id)!, money = s.purses.get(id)!.money * spends(club.manager), pos = wish(s, club, x, strong, rng);
    if (!pos || moved.has(-id)) continue;
    let best: { man: Man; fee: number; wage: number } | undefined, most = -Infinity;
    const weigh = (man: Man, fit: { gain: number; wage: number; rival?: number } | undefined, stances?: ReturnType<typeof stancesOf>) => {
      if (!fit) return;
      const { p } = man, ask = priceOf(s, man, false, stances).price, v = Math.min(5, fit.gain) - (ask / Math.max(1, money)) * 3 + taste(club.manager, p, ageAt(p, s.world.year)) * CLUBS.taste + (partnerIn(p, likely(club, x, fit.rival))?.v ?? 0) * CLUBS.pair + (numbers.has(id) ? drawn(man) * FASHION.score : 0) + rng.normal(0, 1);
      if (ask <= money && v > most) { most = v; best = { man, fee: ask, wage: fit.wage }; }
    };
    // now and then a club looks for tomorrow, and that means abroad
    const later = rng.next() < CLUBS.talents;
    for (const f of s.free.values()) if (f.abroad && f.p.position === pos && !moved.has(f.p.id) && free(s, f.p.id)) weigh(f, later ? hopes(s, club, x, f, strong) : fits(s, club, x, f, strong));
    if (!later) for (const y of s.seasons) for (const c of y.clubs.values()) {
      if (c.id === id || seatOf(s, c.id) || moved.has(-c.id) || c.squad.length < KEEP.men + 2) continue;
      const stances = stancesOf(c, y);
      for (const p of c.squad) {
        if (p.position !== pos || moved.has(p.id) || !free(s, p.id) || stances.get(p.id) === 'only') continue;
        const man: Man = { p, club: c, x: y, own: y.players.get(p.id)! }; weigh(man, fits(s, club, x, man, strong, numbers.has(id)), stances);
      }
    }
    if (!best) continue;
    const deals = clubBuys(s, best.man, id, best.fee, best.wage, date, strong);
    for (const d of deals) { moved.add(d.p.id); if (d.from !== undefined) moved.add(-d.from); } moved.add(-id); out.push(...deals); done++;
  }
  return out;
}
export interface Rival { club: Club; fee: number; wage: number; place: 0; sum: number }
/** Another club that has bid for the same man, by the same rules. Whether there is one, and what it bids, is decided without the managers' offers. */
export function rivalFor(s: State, man: Man, date: string, strong: Strength, round: boolean): Rival | undefined {
  const w = windowOn(date), rng = createRng(`rival/${s.world.seed}/${date}/${round ? s.clock : 0}/${man.p.id}`);
  if (justMoved(s, man.p.id) || ((man.club && seatOf(s, man.club.id)) || ((man.club || man.abroad) && !w)) || rng.next() >= (!w ? CLUBS.never : round || daysBetween(date, w.to) <= 7 ? CLUBS.late : CLUBS.early) + (man.club && w ? drawn(man) * FASHION.bids : 0)) return undefined;
  const ask = priceOf(s, man, false).price, bid = 0.97 + rng.next() * 0.15, more = 1 + rng.next() * 0.1, at: { club: Club; wage: number }[] = [], numbers = new Set(numberClubs(s));
  for (const x of s.seasons) for (const club of x.clubs.values()) { if (seatOf(s, club.id) || club.id === man.club?.id || s.purses.get(club.id)!.money * spends(club.manager) < ask) continue; const f = fits(s, club, x, man, strong, numbers.has(club.id)); if (f) at.push({ club, wage: Math.min(nice(f.wage * more), wages(s, club)) }); }
  const age = ageAt(man.p, s.world.year), wish = (c: Club) => strong(c.id) + taste(c.manager, man.p, age) * 2 + (numbers.has(c.id) ? drawn(man) * 12 : 0), one = at.sort((a, b) => wish(b.club) - wish(a.club) || a.club.id - b.club.id)[rng.int(0, 4)];
  if (!one) return undefined;
  const fee = ask ? Math.min(nice(ask * (bid + one.club.manager.risk * 0.05)), s.purses.get(one.club.id)!.money) : 0;
  return ask && clubSays(fee, ask, s.world.seed, s.world.year, man.p.id) !== 'yes' ? undefined : { ...one, fee, place: 0, sum: fee + 12 * one.wage };
}
