/** Selling and keeping: what other clubs offer for his men, his answers, new contracts, and who leaves in summer. Like buying.ts it changes the league it is given; saving, messages and days belong to game.ts. Plan: Transfers and Seasons (v2), sections 5, 6, 7 and 11. */
import { takeBoy } from './youth.ts';
import { coachOf, spends, taste, wantsHim,
  ageAt, ambitious, billOf, type Club, clubSees, clauseAt, daysBetween, dropMan, endsFrom, freshSeason, KEEP, lastHalf, LOAN, mindOf, MONEY, moveMan, nextWindow, nice, placeIn, releaseCost, ROUNDS, replacement, type Season, shownOf, spareAt, valueOf, wageFor, willPay, windowOn, yearsLeft, youngster,
  giantOf,
} from '@bl/engine';
import { createRng, type Player, type Position } from '@bl/shared';
import { arrive, asideOf, buyers, cash, dayName, face, justMoved, type Letter, type Man, manOf, openNow, priceOf, seasonOf, seatOf, type Strength, thought } from './buying.ts';
import { asBid, askedOf, cannot, staysHere } from './brothers.ts';
import { borrowers, loanText, noLending, sendOut } from './loans.ts';
import { viewOn } from './staff.ts';
import type { BidView, KeepForm } from './protocol.ts';
import type { Bid, Deal, Offer, Seat, State } from './store.ts';

const live = (b: Bid): boolean => b.state === 'open' || b.state === 'named';
/** Every offer for his men that waits: other clubs' and his brothers' */
const offersFor = (s: State, me: Seat): Bid[] => [...me.bids.filter(live), ...askedOf(s, me).map(asBid)];
const mine = (s: State, me: Seat, id: number): Man | undefined => { const m = manOf(s, id); return m?.club?.id === me.club ? m : undefined; };
const ageOf = (s: State, p: Player): number => ageAt(p, s.world.year);
/** What he is worth, as if he had `years` left, or with the contract he has */
function worthOf(s: State, man: Man, years?: number): number { if (years === undefined) return priceOf(s, man, true).price; const price = priceOf(s, man, true), left = Math.max(yearsLeft(price.ends || s.today, s.today), 0); const age = ageOf(s, man.p), v = (y: number) => valueOf(thought(s, man), thought(s, man), age, man.p.position === 'GK', y); return nice(price.price ? (price.price * v(years)) / v(left) : v(years)); }
/** A price for a clause, and what he wants with one and without. `wage`: what he wants from this club anyway. */
export function clauseTerms(s: State, man: Man, wage: number): { clause: number; asks: boolean; with: number; without: number } {
  const asks = ambitious(s.world.seed, man.p.id, ageOf(s, man.p));
  return { clause: clauseAt(worthOf(s, man, 3), s.world.seed, s.world.year, man.p.id), asks, with: asks ? wage : nice(wage * KEEP.with), without: asks ? nice(wage * KEEP.without) : wage };
}
/** Bigger clubs that were turned down for him within a year, two at most */
const grudges = (s: State, me: Seat, id: number): number => Math.min(2, me.bids.filter((b) => b.player === id && b.state === 'no' && b.hoped && daysBetween(b.answered ?? b.made, s.today) < 365).length);
/** What he wants for a new contract. He knows what others offer him. */
function wantsOf(s: State, me: Seat, man: Man, strong: Strength): number {
  const { p, own } = man, shown = shownOf(p, own.memory), age = ageOf(s, p), club = man.club!, usual = wageFor(thought(s, man), age), at = placeIn(club, man.x!, p, shown), here = strong(me.club), rival = offersFor(s, me).find((b) => b.player === p.id && (b.kind === 'clause' || b.kind === 'free'));
  const wage = mindOf({ place: at.place, age, usual, mine: here, his: here, seed: s.world.seed, id: p.id }).wage * (1 + KEEP.grudge * grudges(s, me, p.id));
  return nice(rival ? Math.max(wage, rival.wage * (1.02 + Math.max(0, strong(rival.club) - here) * 0.02)) : wage);
}
/** The day the last window opened: refusals before it are forgotten */
const since = (date: string): string => { const y = Number(date.slice(0, 4)), d = date.slice(5); return d >= '06-01' ? `${y}-06-01` : `${y}-01-01`; };
const refusals = (s: State, me: Seat, id: number): number => me.talks.filter((t) => t.player === id && !t.signed && t.date >= since(s.today)).length;
const bidView = (s: State, me: Seat, b: Bid): BidView => { const man = manOf(s, b.player); return { id: b.id, player: b.player, name: b.name, club: b.club, made: b.made, share: b.share, until: daysLeft(s, b), kind: b.kind, fee: b.fee, buy: b.buy, state: b.state, named: b.named, text: b.text, answered: b.answered, hoped: !!b.hoped, look: s.looks.get(b.player), position: man?.p.position, worth: man?.club?.id === me.club ? worthOf(s, man) : undefined }; };
const daysLeft = (s: State, b: Bid): string => { const w = windowOn(b.made), d = new Date(`${b.made}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + (b.kind === 'clause' || b.kind === 'free' ? 0 : KEEP.stands - 1)); const last = d.toISOString().slice(0, 10); return w && last > w.to ? w.to : last; };
export const bidsOf = (s: State, me: Seat, strong: Strength): BidView[] => [...askedOf(s, me).map(({ by, o }): BidView => { const man = (id: number) => { const m = manOf(s, id); return { id, name: m?.p.name ?? 'A player', position: m?.p.position, view: m && viewOn(s, me, m), worth: m && worthOf(s, m) }; }, w = windowOn(s.today); return { ...bidView(s, me, asBid({ by, o })), brother: by.name, ...(w && !o.pays && !o.summer && { until: w.to }), ...(o.give && { give: o.give.map(man) }), ...(o.also && { also: man(o.also.player) }), ...(o.gets && { gets: o.gets }), ...((q) => q && !o.pays && !o.summer && { cannot: q })(cannot(s, me, by, o, strong)) }; }), ...me.bids.map((b) => bidView(s, me, b))].reverse();
export const listOf = (s: State, me: Seat): { id: number; name: string; price: number; worth: number }[] => [...me.listed].flatMap(([id, price]) => { const man = mine(s, me, id); return man ? [{ id, name: man.p.name, price, worth: worthOf(s, man) }] : []; });
/** Why he can't leave: too few men would be left */
export function needed(s: State, me: Seat, p: Player): string | undefined {
  const squad = seasonOf(s, me.club).clubs.get(me.club)!.squad;
  if (squad.length <= KEEP.men) return `You need at least ${KEEP.men} men.`;
  if (p.position === 'GK' && squad.filter((q) => q.position === 'GK').length <= KEEP.keepers) return `You need at least ${KEEP.keepers} goalkeepers.`;
  return undefined;
}
export const going = (s: State, id: number): string | undefined => { const n = s.contracts.get(id)?.next; return loanText(s, id, -1) ?? (n && `He joins ${s.world.clubs.find((c) => c.id === n.club)!.name} on 1 July.`); };
export function keepForm(s: State, me: Seat, id: number, strong: Strength): KeepForm | string {
  const man = mine(s, me, id);
  if (!man) return 'He doesn’t play for you';
  const c = s.contracts.get(id)!, left = yearsLeft(c.ends, s.today), offer = ((all) => all.find((b) => b.kind === 'clause' || b.kind === 'free') ?? all[0])(offersFor(s, me).filter((b) => b.player === id)), terms = clauseTerms(s, man, wantsOf(s, me, man, strong)), purse = s.purses.get(me.club)!, tries = KEEP.tries - refusals(s, me, id), leaves = going(s, id), solo = !buyers(s).length ? 'This league was handed over.' : undefined, cost = releaseCost(c, s.today), aside = asideOf(me);
  const forced = offer && (offer.kind === 'clause' || offer.kind === 'free');
  return {
    id, name: man.p.name, position: man.p.position, wage: c.wage, ends: c.ends, ...(c.clause && { clause: c.clause }), last: lastYear(s, c.ends), worth: worthOf(s, man), wantsWith: terms.with, wantsWithout: terms.without, asksClause: terms.asks, clauseAt: terms.clause, grudge: grudges(s, me, id) > 0, tries,
    options: endsFrom(s.today).filter((e) => e > c.ends || (forced && e >= c.ends)).slice(0, 5), closed: solo ?? leaves ?? (left > KEEP.talks && !forced ? `You can talk about a new contract from ${dayName(monthsBefore(c.ends))} ${monthsBefore(c.ends).slice(0, 4)}, 18 months before this one ends.` : tries <= 0 ? `He has said no three times. He won’t talk again until the next window, on ${dayName(nextWindow(s.today).from)}.` : undefined),
    room: purse.wages - billOf(man.club!, s.contracts) - aside.wages + c.wage, ...(me.listed.has(id) && { listed: me.listed.get(id) }), sale: solo ?? leaves ?? justMoved(s, id) ?? needed(s, me, man.p), lending: me.lending.has(id), ...((q) => q && { noLending: q })(solo ?? noLending(s, me, man)), window: openNow(s), release: { cost, closed: solo ?? leaves ?? justMoved(s, id) ?? needed(s, me, man.p) ?? (cost > purse.money - aside.money ? 'You don’t have the money for that.' : undefined) }, ...(offer && { offer: { ...bidView(s, me, offer), ...((h) => h && { brother: h.name })(seatOf(s, offer.club)) } }),
  };
}
const monthsBefore = (ends: string): string => `${Number(ends.slice(0, 4)) - 1}-01-01`;
const lastYear = (s: State, ends: string): boolean => ends <= `${s.world.year + 1}-06-30`;
/** He answers at once. Gives what is wrong with the question, or what he says. */
export function renew(s: State, me: Seat, a: { player: number; wage: number; ends: string; clause: boolean }, strong: Strength): string | { signed: boolean; text: string; offers?: Offer[]; letters?: Letter[] } {
  const f = keepForm(s, me, a.player, strong);
  if (typeof f === 'string') return f;
  if (f.closed) return f.closed;
  if (!f.options.includes(a.ends)) return 'He can sign for one to five years, and for longer than now';
  if (!Number.isSafeInteger(a.wage) || a.wage < 0) return 'Offer whole amounts of money';
  const wants = a.clause ? f.wantsWith : f.wantsWithout, forced = offersFor(s, me).find((b) => b.player === a.player && (b.kind === 'clause' || b.kind === 'free')), least = forced ? wants : Math.floor(wants * (1 - createRng(`talk/${s.world.seed}/${s.world.year}/${a.player}`).next() * KEEP.margin)), signed = a.wage >= least;
  me.talks.push({ player: a.player, date: s.today, wage: a.wage, signed });
  if (!signed) { const left = KEEP.tries - refusals(s, me, a.player); return { signed, text: `${f.name} says no. He wants ${cash(wants)} a month.${left === 1 ? ' If you offer too little once more, he stops talking until the next window.' : left <= 0 ? ' He won’t talk again until the next window.' : ''}` }; }
  s.contracts.set(a.player, { wage: a.wage, ends: a.ends, ...(a.clause && { clause: f.clauseAt }) });
  for (const b of me.bids) if (b.player === a.player && live(b)) { b.state = 'stays'; b.answered = s.today; b.text = 'He has signed a new contract with you.'; }
  me.listed.delete(a.player);
  return { ...staysHere(s, me, a.player), signed, text: `${f.name} stays until June ${a.ends.slice(0, 4)} for ${cash(a.wage)} a month.` };
}
/** On the list at a price, or off it again */
export function list(s: State, me: Seat, id: number, price: number | null): string | undefined {
  const man = mine(s, me, id);
  if (!man) return 'He doesn’t play for you';
  if (price === null) { me.listed.delete(id); return undefined; }
  if (!Number.isSafeInteger(price) || price < 1 || price > 1e9) return 'Name a price for him';
  const not = !buyers(s).length ? 'This league was handed over' : going(s, id) ?? justMoved(s, id) ?? needed(s, me, man.p);
  if (not) return not;
  me.listed.set(id, price); me.listed = new Map([...me.listed].sort(([a], [b]) => a - b));
  return undefined;
}
/** Clubs that would use him, that he would join, and that can pay. The one that pays most comes first. */
function suitors(s: State, me: Seat, man: Man, strong: Strength, free = false): { club: Club; pays: number; wage: number }[] {
  const { p, own } = man, age = ageOf(s, p), usual = wageFor(thought(s, man), age), worth = worthOf(s, man, free ? 3 : undefined), here = strong(me.club), out: ReturnType<typeof suitors> = [];
  // whoever came less than a year ago can't be sold on for much more than he cost
  const came = me.offers.findLast((o) => o.player === p.id && (o.state === 'done' || o.state === 'summer')), most = came && daysBetween(came.answered!, s.today) < 365 ? came.fee * KEEP.resale : Infinity;
  for (const x of s.seasons) for (const club of x.clubs.values()) {
    if (seatOf(s, club.id)) continue;
    const { place } = placeIn(club, x, p, clubSees(s.world.seed, club.id, p, own, age, man.club)), purse = s.purses.get(club.id)!;
    if (place === 2 || (place === 1 && age > 23)) continue;
    const pays = Math.min(willPay(worth, place, s.world.seed, s.world.year, club.id, p.id), most, purse.money * spends(club.manager)), mind = mindOf({ place, age, usual, mine: strong(club.id), his: here, seed: s.world.seed, id: p.id });
    if (!mind.comes || mind.wage > purse.wages - billOf(club, s.contracts) || (!free && pays < Math.max(1000, Math.min(worth, most) * 0.6))) continue;
    out.push({ club, pays, wage: mind.wage });
  }
  // whose coach likes him more comes first, when they pay about the same
  const wish = (q: (typeof out)[number]) => q.pays * (1 + 0.03 * taste(q.club.manager, p, age));
  return out.sort((a, b) => wish(b) - wish(a) || a.club.id - b.club.id);
}
/** For whom somebody could ask on this day. It does not depend on what was played, so matches of days on which it is empty can be played together. */
export function rolls(s: State, me: Seat, date: string, round = 0): { listed: number[]; lend: number[]; ask: boolean; clause: number[]; free: number[] } {
  const squad = seasonOf(s, me.club).clubs.get(me.club)!.squad, more = round ? 2 : 1, w = windowOn(date), open = !!w && !(w.to === date && round >= ROUNDS.length), hit = (kind: string, id: number, chance: number) => createRng(`bid/${s.world.seed}/${date}/${round}/${kind}/${id}`).next() < chance;
  const busy = (id: number) => !!justMoved(s, id) || !!s.contracts.get(id)?.next || !!s.contracts.get(id)?.loan || me.bids.some((b) => b.player === id && live(b)), asks = me.bids.filter((b) => b.kind === 'ask').at(-1), ids = squad.map((p) => p.id).filter((id) => !busy(id));
  return {
    listed: open ? ids.filter((id) => me.listed.has(id) && hit('list', id, KEEP.listed * more)) : [], lend: open ? ids.filter((id) => me.lending.has(id) && hit('lend', id, LOAN.asks * more)) : [], ask: open && !s.settings.quietScouts && hit('ask', me.id - 1, KEEP.asks * more) && (!asks || daysBetween(asks.made, date) >= KEEP.gap),
    clause: open ? ids.filter((id) => s.contracts.get(id)!.clause && hit('clause', id, KEEP.clause)) : [], free: !round && lastHalf(`${date.slice(0, 4)}-06-30`, date) && date.slice(5) < '06-30' ? ids.filter((id) => lastHalf(s.contracts.get(id)!.ends, date) && hit('free', id, KEEP.free)) : [],
  };
}
/** Something may happen to his men on this morning */
export const mayMove = (s: State, me: Seat, date: string): boolean => { const q = rolls(s, me, date); return q.ask || q.listed.length + q.lend.length + q.clause.length + q.free.length > 0 || me.bids.some(live); };
const nextBid = (s: State): number => Math.max(0, ...s.seats.flatMap((h) => h.bids.map((o) => o.id))) + 1;
/** New offers for his men on this morning, or in this round of deadline day */
export function newBids(s: State, me: Seat, date: string, strong: Strength, round = 0, /** nobody takes a man from somebody who isn't there */ away = false): Bid[] {
  const rng = createRng(`bids/${s.world.seed}/${date}/${round}/${me.id}`), squad = seasonOf(s, me.club).clubs.get(me.club)!.squad, out: Bid[] = [], roll = rolls(s, me, date, round);
  if (away) roll.clause = roll.free = [];
  const busy = (id: number) => !!justMoved(s, id) || !!s.contracts.get(id)!.next || !!s.contracts.get(id)!.loan || me.bids.some((b) => b.player === id && live(b)) || out.some((b) => b.player === id), spoke = (id: number, club: number) => me.bids.some((b) => b.player === id && b.club === club && b.state !== 'done' && daysBetween(b.made, date) < 21);
  const put = (man: Man, kind: Bid['kind'], q: { club: Club; wage: number }, fee: number) => { const b: Bid = { id: nextBid(s), player: man.p.id, club: q.club.id, made: date, kind, fee, wage: q.wage, state: 'open', name: man.p.name, ...((kind === 'ask' || kind === 'list') && strong(q.club.id) > strong(me.club) + 2 && { hoped: true }) }; me.bids.push(b); out.push(b); };
  const manFor = (p: Player): Man => mine(s, me, p.id)!;
  {
    for (const id of roll.listed) {
      const price = me.listed.get(id)!, pick = rng.next(), low = 0.88 + rng.next() * 0.08, man = mine(s, me, id);
      if (!man || busy(id) || needed(s, me, man.p)) continue;
      const q = suitors(s, me, man, strong).filter((c) => !spoke(id, c.club.id)).slice(0, 4), one = q[Math.floor(pick * q.length)];
      if (one) put(man, 'list', one, one.pays >= price ? price : nice(one.pays * low));
    }
    if (roll.ask) {
      const order = squad.filter((p) => !me.listed.has(p.id) && !busy(p.id) && !needed(s, me, p)).map((p) => ({ p, v: shownOf(p, manFor(p).own.memory) + rng.normal(0, 5) })).sort((a, b) => b.v - a.v).slice(0, 5);
      for (const { p } of order) { const q = suitors(s, me, manFor(p), strong).filter((c) => !spoke(p.id, c.club.id))[0]; if (q) { put(manFor(p), 'ask', q, nice(q.pays * (0.9 + rng.next() * 0.06))); break; } }
    }
    for (const p of squad.filter((p) => roll.clause.includes(p.id))) {
      const clause = s.contracts.get(p.id)!.clause!;
      if (busy(p.id)) continue;
      const q = suitors(s, me, manFor(p), strong).filter((c) => c.pays * 1.1 >= clause && s.purses.get(c.club.id)!.money >= clause)[0];
      if (q) put(manFor(p), 'clause', q, clause);
    }
  }
  for (const p of squad.filter((p) => roll.lend.includes(p.id))) {
    if (busy(p.id) || noLending(s, me, manFor(p))) continue;
    const q = borrowers(s, me, manFor(p), strong).filter((c) => !spoke(p.id, c.club)).slice(0, 5), one = q[Math.floor(rng.next() * q.length)];
    if (one) { const b: Bid = { id: nextBid(s), player: p.id, club: one.club, made: date, kind: 'loan', share: one.share, fee: one.fee, wage: one.wage, state: 'open', name: p.name }; me.bids.push(b); out.push(b); }
  }
  for (const p of squad.filter((p) => roll.free.includes(p.id))) {
    if (busy(p.id)) continue;
    const q = suitors(s, me, manFor(p), strong, true), one = q[Math.floor(rng.next() * Math.min(5, q.length))];
    if (one) put(manFor(p), 'free', one, 0);
  }
  return out;
}
/** A club may have spent its money on somebody else since it asked */
const broke = (s: State, b: Bid): string | undefined => (s.purses.get(b.club)!.money < b.fee ? `${s.world.clubs.find((c) => c.id === b.club)!.name} have spent their money on somebody else.` : undefined);
/** He goes to the club that offered. If it has more men than it needs then, it lets the weakest go. */
function sell(s: State, me: Seat, b: Bid, date: string, fee: number): Deal[] {
  const man = mine(s, me, b.player)!, x = seasonOf(s, b.club), club = x.clubs.get(b.club)!, mineIs = s.purses.get(me.club)!, theirs = s.purses.get(b.club)!, own = man.own, deals: Deal[] = [];
  s.purses.set(me.club, { ...mineIs, money: mineIs.money + fee }); s.purses.set(b.club, { ...theirs, money: theirs.money - fee });
  const p = moveMan(s.world, s.seasons, { p: man.p, own }, b.club, me.club);
  s.contracts.set(b.player, { wage: b.wage, ends: endsFrom(date)[ageOf(s, p) >= 31 ? 1 : 3]! }); arrive(s, b.player, date);
  deals.push({ p, from: me.club, x: man.x, own, to: b.club, fee, date }); me.listed.delete(b.player); me.lending.delete(b.player);
  b.state = 'done'; b.answered = date; b.fee = fee;
  deals.push(...makeRoom(s, club, x, p, date));
  return deals;
}
/** A brother in the bottom two has to sell one of these: his most valuable men, the first the dearest. Nobody who leaves anyway or is only on loan, and he keeps two goalkeepers. */
export function atStake(s: State, me: Seat): (Man & { worth: number })[] {
  const { squad } = seasonOf(s, me.club).clubs.get(me.club)!, keepers = squad.filter((p) => p.position === 'GK').length;
  return squad.filter((p) => !going(s, p.id) && !justMoved(s, p.id) && (p.position !== 'GK' || keepers > KEEP.keepers)).map((p) => { const m = manOf(s, p.id)!; return { ...m, worth: worthOf(s, m) }; }).sort((a, b) => b.worth - a.worth || a.p.id - b.p.id).slice(0, MONEY.stake);
}
/** 1 June: the one he chose goes, or the least valuable of the three. To the club that pays most for him, and if nobody needs him, to the richest. */
export function mustSell(s: State, me: Seat, chosen: number | undefined, date: string, strong: Strength, why = 'He had to be sold, because you finished in the bottom two.'): { deals: Deal[]; name: string; club: number; fee: number } | undefined {
  const three = atStake(s, me), man = three.find((m) => m.p.id === chosen) ?? three.at(-1);
  if (!man) return undefined;
  const money = (c: Club) => s.purses.get(c.id)!.money, rich = () => s.seasons.flatMap((x) => [...x.clubs.values()]).filter((c) => !seatOf(s, c.id)).sort((a, b) => money(b) - money(a) || a.id - b.id)[0]!;
  const q = suitors(s, me, man, strong)[0] ?? ((c: Club) => ({ club: c, pays: nice(Math.min(man.worth * KEEP.second, money(c))), wage: s.contracts.get(man.p.id)!.wage }))(rich());
  for (const b of me.bids) if (b.player === man.p.id && live(b)) { b.state = 'gone'; b.answered = date; b.text = 'He had to be sold.'; }
  const b: Bid = { id: nextBid(s), player: man.p.id, club: q.club.id, made: date, kind: 'list', fee: q.pays, wage: q.wage, state: 'open', name: man.p.name, text: why };
  me.bids.push(b);
  return { deals: sell(s, me, b, date, q.pays), name: man.p.name, club: q.club.id, fee: q.pays };
}
function makeRoom(s: State, club: Club, x: Season, p: Player, date: string): Deal[] {
  const spare = club.squad.length > 25 ? spareAt({ ...club, squad: club.squad.filter((q) => !s.contracts.get(q.id)?.loan && !justMoved(s, q.id)) }, x, p.position, p.id) : undefined;
  return spare ? [letGo(s, club.id, spare.id, date)] : [];
}
export function letGo(s: State, club: number, id: number, date: string): Deal {
  const x = seasonOf(s, club), own = x.players.get(id)!, man = dropMan(s.seasons, club, id);
  s.contracts.delete(id); s.free.set(id, seatOf(s, club) ? { ...man, left: { club, date } } : man); s.free = new Map([...s.free].sort(([a], [b]) => a - b));
  return { p: man.p, from: club, x, own, fee: 0, date };
}
/** He says yes, no, or names a price */
export function answerBid(s: State, me: Seat, id: number, answer: 'yes' | 'no' | number): string | { deals: Deal[]; text: string } {
  const b = me.bids.find((q) => q.id === id), club = b && s.world.clubs.find((c) => c.id === b.club)!, man = b && mine(s, me, b.player);
  if (!b || !club || !man || b.state !== 'open') return 'That offer is not open any more';
  if (b.kind === 'clause' || b.kind === 'free') return 'You can’t answer that one. You can only offer him a new contract.';
  if (answer === 'no') { b.state = 'no'; b.answered = s.today; b.text = b.hoped ? 'You said no. He would have liked to go, and will want more for his next contract.' : 'You said no.'; return { deals: [], text: `You turned down ${club.name}.` }; }
  const not = justMoved(s, b.player) ?? needed(s, me, man.p);
  if (not) return not;
  if (!openNow(s)) return 'The window is closed';
  const spent = answer === 'yes' ? broke(s, b) : undefined;
  if (spent) { b.state = 'gone'; b.answered = s.today; b.text = spent; return { deals: [], text: spent }; }
  if (b.kind === 'loan') {
    if (answer !== 'yes') return 'For a loan you can only say yes or no';
    const no = noLending(s, me, man);
    if (no) return no;
    b.text = `He is there until 30 June. They paid ${cash(b.fee)}.`;
    return { deals: [sendOut(s, me, b, man, s.today)], text: `${b.name} plays for ${club.name} until 30 June.` };
  }
  if (answer === 'yes') { const deals = sell(s, me, b, s.today, b.fee); b.text = `He went for ${cash(b.fee)}.`; return { deals, text: `${b.name} joins ${club.name} for ${cash(b.fee)}.` }; }
  if (!Number.isSafeInteger(answer) || answer <= b.fee || answer > 1e9) return `Name a price above ${cash(b.fee)}`;
  b.state = 'named'; b.named = answer;
  return { deals: [], text: `${club.name} will answer ${s.clock >= 19 * 60 && windowOn(s.today)?.to === s.today ? 'in the next round' : 'tomorrow morning'}.` };
}
/** Pays half of the wages that are left */
export function release(s: State, me: Seat, id: number, strong: Strength): string | { deals: Deal[]; text: string } {
  const f = keepForm(s, me, id, strong);
  if (typeof f === 'string') return f;
  if (f.release.closed) return f.release.closed;
  const purse = s.purses.get(me.club)!;
  s.purses.set(me.club, { ...purse, money: purse.money - f.release.cost }); me.listed.delete(id); me.lending.delete(id);
  for (const b of me.bids) if (b.player === id && live(b)) { b.state = 'gone'; b.answered = s.today; b.text = 'You let him go.'; }
  return { deals: [letGo(s, me.club, id, s.today)], text: `${f.name} has left. It cost ${cash(f.release.cost)}.` };
}
/** What became of the offers that were there yesterday, or in the last round */
export function settleBids(s: State, me: Seat, date: string, now = false, /** then everything waits for him until the window closes */ away = false): { deals: Deal[]; letters: { subject: string; body: string; link: string }[]; changed: number } {
  const out: ReturnType<typeof settleBids> = { deals: [], letters: [], changed: 0 }, open = openNow(s);
  for (const b of me.bids) {
    if (!live(b) || (!now && b.made >= date && b.state !== 'named')) continue;
    const man = mine(s, me, b.player), club = s.world.clubs.find((c) => c.id === b.club)!, end = (state: Bid['state'], text: string) => { b.state = state; b.text = text; b.answered = date; out.changed++; };
    if (!man) { end('gone', 'He has left your club.'); continue; }
    const stays = b.kind !== 'free' && justMoved(s, b.player);
    if (stays) { end('gone', stays); continue; }
    if (away && (open || b.kind === 'free' || b.kind === 'clause') && b.state === 'open') continue;
    if (b.kind === 'free') {
      if (now) continue;
      const until = `${Number(date.slice(0, 4)) + (ageOf(s, man.p) >= 31 ? 2 : 3)}-06-30`;
      s.contracts.set(b.player, { ...s.contracts.get(b.player)!, next: { club: b.club, wage: b.wage, ends: until } }); me.listed.delete(b.player); me.lending.delete(b.player);
      end('done', `He joins ${club.name} on 1 July, for free.`); out.letters.push({ subject: `${b.name} leaves in summer`, body: `He has agreed with ${club.name}. He plays for you until 30 June, and there is no fee.`, link: 'deals' }); continue;
    }
    if (b.kind === 'clause') { if (now && b.made === date && s.clock < 23 * 60) continue; const spent = broke(s, b); if (spent) { end('gone', spent); out.letters.push({ subject: `${b.name} stays`, body: `${spent} They can’t pay his release clause any more.`, link: 'deals' }); continue; } out.deals.push(...sell(s, me, b, date, b.fee)); b.text = `${club.name} paid his clause of ${cash(b.fee)}.`; out.changed++; out.letters.push({ subject: `${b.name} has left`, body: `${club.name} paid his release clause of ${cash(b.fee)}, and he chose to go.`, link: 'deals' }); continue; }
    if (b.state === 'named') {
      const most = Math.min(nice(b.fee * (1.03 + createRng(`most/${s.world.seed}/${b.id}/${b.player}`).next() * 0.12)), s.purses.get(b.club)!.money), came = me.offers.findLast((o) => o.player === b.player && o.state === 'done'), cap = came && daysBetween(came.answered!, date) < 365 ? came.fee * KEEP.resale : Infinity;
      if (b.named! <= Math.min(most, cap) && !needed(s, me, man.p)) { const named = b.named!; out.deals.push(...sell(s, me, b, date, named)); b.text = `They paid ${cash(named)}.`; out.changed++; out.letters.push({ subject: `${b.name} is sold`, body: `${club.name} pay the ${cash(named)} you named. The money is in your transfer budget.`, link: 'deals' }); }
      else { end('gone', `${club.name} didn’t want to pay ${cash(b.named!)}.`); out.letters.push({ subject: `${club.name} walk away`, body: `${cash(b.named!)} for ${b.name} is too much for them.`, link: 'deals' }); }
      continue;
    }
    if (!open || date > daysLeft(s, b)) end('gone', open ? 'They waited three days and looked elsewhere.' : 'The window closed.');
  }
  return out;
}
const KIND: Record<Bid['kind'], (club: string, b: Bid) => string> = {
  list: (c, b) => `${c} offer ${cash(b.fee)} for him.`, ask: (c, b) => `${c} ask about him and offer ${cash(b.fee)}.`,
  loan: (c, b) => `${c} want to borrow him until 30 June for ${cash(b.fee)}. He would start there.`,
  clause: (c, b) => `${c} pay his release clause of ${cash(b.fee)}. You can’t say no. If you offer him a better contract today, he may stay.`, free: (c) => `${c} want him in summer, when his contract ends, for free. If you offer him a new contract today, he may stay.`,
};
/** What their coach sees in him */
function coachSays(s: State, b: Bid): string {
  const club = s.world.clubs.find((c) => c.id === b.club)!, p = manOf(s, b.player)?.p, why = p && wantsHim(seasonOf(s, club.id).clubs.get(club.id)!.manager, p, ageOf(s, p));
  return why ? ` Their head coach, ${coachOf(s.world, club.id).name}, ${why}.` : '';
}
export function bidLetter(s: State, bids: readonly Bid[]): { subject: string; body: string; link: string } | undefined {
  const name = (b: Bid) => s.world.clubs.find((c) => c.id === b.club)!.name, one = bids[0];
  if (!one) return undefined;
  return { subject: bids.length > 1 ? `Offers for ${bids.length} of your men` : one.kind === 'free' || one.kind === 'clause' ? `${one.name} may leave` : `An offer for ${one.name}`, body: bids.map((b) => (bids.length > 1 ? `${b.name}: ` : '') + KIND[b.kind](name(b), b) + coachSays(s, b)).join(' '), link: 'deals' };
}
/** His men whose contract ends this summer and who have agreed nothing */
export const running = (s: State, me: Seat): Player[] => seasonOf(s, me.club).clubs.get(me.club)!.squad.filter((p) => { const c = s.contracts.get(p.id)!; return !c.next && !c.loan && lastYear(s, c.ends); });
/** 1 July, after the ageing: men who had agreed to move do so, and managers' men whose contract is over leave. Nobody is left with too few. */
export function summerMoves(s: State, seats: readonly Seat[], away: ReadonlySet<number>, strong: Strength, /** by club: points its youth coach adds to youngsters */ lift: ReadonlyMap<number, number> = new Map()): { freed: Player[]; to: Map<number, number>; young: number[]; letters: Letter[] } {
  const date = s.today, year = s.world.year, freed: Player[] = [], to = new Map<number, number>(), young: number[] = [], letters: Letter[] = [], rng = createRng(`leaves/${s.world.seed}/${year}`), base = 900_000 + (year - 2026) * 100;
  let n = 0;
  const born = (club: Club, pos: Position, like?: Player): Player => { const id = base + n++, names = new Set(club.squad.map((q) => q.name)); let p: Player; do p = like ? replacement(like, year, id, rng, giantOf(club.id)?.from) : youngster(club, pos, year, id, rng, lift.get(club.id)); while (names.has(p.name)); face(s, p); young.push(id); return p; };
  const drop = (club: number, id: number) => { freed.push(dropMan(s.seasons, club, id).p); s.contracts.delete(id); };
  // for somebody who isn't there, a contract that would run out goes on for a year at what the man asks
  for (const me of seats) if (away.has(me.id)) {
    const kept: string[] = [];
    for (const p of seasonOf(s, me.club).clubs.get(me.club)!.squad) { const c = s.contracts.get(p.id); if (!c || c.next || c.ends >= date) continue; const terms = clauseTerms(s, manOf(s, p.id)!, wantsOf(s, me, manOf(s, p.id)!, strong)); s.contracts.set(p.id, { wage: terms.without, ends: `${year + 1}-06-30`, ...(c.clause && { clause: c.clause }) }); kept.push(p.name); }
    if (kept.length) letters.push({ to: me.id, subject: `${kept.length > 1 ? `${kept.length} contracts go` : 'A contract goes'} on for a year`, body: `You were away, so ${kept.join(', ').replace(/, ([^,]*)$/, ' and $1')} got one more year, at what ${kept.length > 1 ? 'they' : 'he'} asked.`, link: 'contracts' });
  }
  for (const [id, c] of [...s.contracts].sort(([a], [b]) => a - b)) {
    if (!c.next) continue;
    const { next } = c, man = manOf(s, id), from = man?.club?.id, mine = seatOf(s, next.club), offered = mine?.offers.find((o) => o.player === id && o.state === 'summer');
    if (!man || from === undefined) continue;
    moveMan(s.world, s.seasons, { p: man.p, own: man.own }, next.club, from, seatOf(s, from) ? undefined : born(man.club!, man.p.position, man.p));
    s.contracts.set(id, { wage: next.wage, ends: next.ends, ...(next.clause && { clause: next.clause }) }); to.set(id, next.club); arrive(s, id, date);
    if (mine && offered) { offered.state = 'done'; offered.answered = date; offered.text = 'He came for free when his contract ended.'; }
    else if (!mine) { const x = seasonOf(s, next.club), club = x.clubs.get(next.club)!, spare = club.squad.length > 25 ? spareAt({ ...club, squad: club.squad.filter((q) => !justMoved(s, q.id)) }, x, man.p.position, id) : undefined; if (spare) drop(club.id, spare.id); }
  }
  for (const me of seats) {
    // whoever stopped playing has no contract any more
    for (const o of me.offers) if (o.state === 'summer') { o.state = 'wage'; o.answered = date; o.text = 'He stopped playing in summer.'; letters.push({ to: me.id, subject: `${o.name} isn’t coming`, body: 'He has stopped playing.', link: 'deals' }); }
    const x = seasonOf(s, me.club), club = x.clubs.get(me.club)!;
    for (const p of [...club.squad]) { const c = s.contracts.get(p.id); if (c && c.ends < date) drop(me.club, p.id); }
    const fill = (pos: Position) => { const own = takeBoy(s, me.id, pos), p = own ?? born(club, pos); if (own) { face(s, own); young.push(own.id); } let k = 12; while (club.squad.some((q) => q.number === k)) k++; p.number = k; moveMan(s.world, s.seasons, { p, own: freshSeason() }, me.club); };
    while (club.squad.filter((p) => p.position === 'GK').length < KEEP.keepers) fill('GK');
    const wanted: Position[] = ['CB', 'CM', 'ST', 'LB', 'RB', 'DM', 'CB', 'CM', 'LW', 'RW'];
    while (club.squad.length < KEEP.fill) fill(wanted.sort((a, b) => club.squad.filter((p) => p.position === a).length - club.squad.filter((p) => p.position === b).length)[0]!);
  }
  return { freed, to, young, letters };
}
