/** Buying: what a man costs, whether an offer may be made, the answers next morning, and the scouts. It changes the league it is given. Saving, messages and days belong to game.ts. With several managers all their offers are opened at once, and a brother decides about his own men (brothers.ts). Plan: Transfers and Seasons (v2), sections 3, 4 and 10. */
import { makeLook } from '@bl/art';
import { partnerIn, clings, coachOf, isLoyal,
  ageAt, askedFor, believed, billOf, type Club, clubSays, conditionName, DEAL, endsFrom, fitAt, fixRoles, type Free, freeMen, freshSeason, isMonday, daysBetween, KEEP, lastHalf, LOAN, loanEnds, mainReason, type Mind, mindOf, moveMan, nextWindow, nice, outlook, peakAge, placeIn, type PlayerSeason, PROFILE, promise, replacement, ROUNDS, type Season, shownOf, slotsOf, type Stance, stancesOf, teamTonight, valueOf, wageFor, windowOn, yearsLeft,
  type Abroad, arrivals, clubSees, giantOf, KINDS_ABROAD, kindAbroad, remaining, WORLD_MARKET,
} from '@bl/engine';
import { createRng, type Player } from '@bl/shared';
import type { DealForm, DealsView, LoanBuy, OfferView, Price, SwapMan } from './protocol.ts';
import { askLoan, borrow, loanForm, loansOf, loanText, noLoan, paid, swapFor, swapMen, toLend, tooFew } from './loans.ts';
import { bidsOf, clauseTerms, listOf } from './selling.ts';
import { creditFor, debtFrom, embargo, stepOf, tooDear } from './debt.ts';
import { clubBuys, type Rival, rivalFor } from './clubs.ts';
import { eyesOf, scoutLevel, staffOn, viewOn } from './staff.ts';
import type { Deal, Offer, Seat, State, Tip } from './store.ts';

/** 12.4m, 907k */
export const cash = (v: number): string => (v < 0 ? `−${cash(-v)}` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.0', '')}m` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : v >= 1e3 ? `${(v / 1e3).toFixed(1).replace('.0', '')}k` : String(Math.round(v)));
export const dayName = (date: string): string => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export interface Man { p: Player; own: PlayerSeason; /** none: he has no club, or plays abroad */ club?: Club; x?: Season; /** where he plays, if it is abroad and at none of the Giants */ abroad?: Abroad }
export function manOf(s: State, id: number): Man | undefined {
  const f = s.free.get(id);
  if (f) return f;
  for (const x of s.seasons) if (x.players.has(id)) for (const club of x.clubs.values()) { const p = club.squad.find((q) => q.id === id); if (p) return { p, club, x, own: x.players.get(id)! }; }
  return undefined;
}
/** Who can buy and sell: everybody, unless this copy of the league was handed over */
export const buyers = (s: State): readonly Seat[] => (s.handed ? [] : s.seats);
/** Whose club this is, if a manager has it */
export const seatOf = (s: State, club: number): Seat | undefined => s.seats.find((h) => h.club === club);
/** It has no answer yet: `asked` lies with a brother */
export const waits = (o: Offer): boolean => o.state === 'open' || o.state === 'asked';
export interface Letter { /** the seat */ to: number; subject: string; body: string; link: string }
/** Between brothers. `close`: bids this near each other count as the same. `fair`: nobody gets less than this share of what he gives. */
export const BROTHERS = { close: 0.05, fair: 0.6, loans: 1 };
/** What everybody thinks he can do. Prices, wages and his own idea of himself follow it, never what is true. */
export const thought = (s: State, man: Man): number => believed(s.world.seed, man.p, man.own, ageAt(man.p, s.world.year), man.club);
/** What a man abroad costs. His club is no part of the game, so it asks what he is worth. */
function foreign(s: State, man: Man, shown: number, wants: number): Price {
  const { p, own } = man, { ends } = man.abroad!, year = s.world.year, age = ageAt(p, year), [lo, hi] = outlook(s.world.seed, p, own.memory, age), could = shown + Math.max(0, (lo + hi) / 2 - shownOf(p, own.memory)), left = yearsLeft(ends, s.today), kind = kindAbroad(age), why: string[] = [];
  if (kind === 'talent') why.push('Nobody can say for sure how good he becomes.');
  if (kind === 'old') why.push(`At ${age} he is good at once, but not for long, and he wants a lot.`);
  if (left < 2) why.push(`His contract ends in ${ends.slice(0, 4)}, which makes him cheaper.`);
  why.push('He plays abroad, so your staff know him less than men from here.');
  return { price: askedFor(valueOf(shown, could, age, p.position === 'GK', left, year), undefined, s.world.seed, year, p.id), asked: true, wants, ends, why };
}
/** How strong his club is in his eyes, when he compares it with yours. Undefined: he has none. */
export const hisClub = (s: State, man: Man, strong: Strength): number | undefined => (man.club ? strong(man.club.id) : man.abroad ? thought(s, man) - WORLD_MARKET.below : undefined);
/** What he costs, and why. The most he could become counts only as everybody can guess it. */
export function priceOf(s: State, man: Man, own: boolean, stances?: ReadonlyMap<number, Stance>): Price {
  const { p, club, x } = man, m = man.own.memory, year = s.world.year, age = ageAt(p, year), shown = thought(s, man), wants = wageFor(shown, age);
  if (man.abroad) return foreign(s, man, shown, wants);
  if (!club || !x) return { price: 0, asked: true, wants, ends: '', why: ['He has no club, so there is no fee.'] };
  const c = s.contracts.get(p.id)!, [lo, hi] = outlook(s.world.seed, p, m, age), could = shown + Math.max(0, (lo + hi) / 2 - shownOf(p, m)), left = yearsLeft(c.ends, s.today), keeper = p.position === 'GK', worth = valueOf(shown, could, age, keeper, left, year);
  const asked = !s.seats.some((h) => h.club === club.id), stance = asked ? (stances ?? stancesOf(club, x)).get(p.id) : undefined, why: string[] = [];
  if (stance === 'only') why.push(`He is their only ${p.position}, so they ask more.`);
  if (stance === 'key') why.push('He is one of their three best, so they ask more.');
  if (stance === 'rare') why.push('He rarely plays there, so they ask less.');
  if (stance === 'spare') why.push('They have better men in his position, so they ask less.');
  if ((man.own.buzz ?? 0) >= 0.4) why.push('His numbers show what clubs are looking for now, and that makes him dearer.');
  if ((man.own.buzz ?? 0) <= -0.4) why.push('Clubs are looking for men with other numbers now, and that makes him cheaper.');
  if (left < 2) why.push(`His contract ends in ${c.ends.slice(0, 4)}, which makes him cheaper.`);
  const marketAge = peakAge(p, age);
  if (marketAge >= 30) why.push(`At ${age} he is worth less every year.`);
  if (marketAge >= 25 && marketAge <= 29) why.push('He is in his prime, and that makes him more valuable.');
  if (marketAge <= 28 && could - shown >= 4) why.push('He could still become better, and that costs extra.');
  let price = asked ? askedFor(worth, stance, s.world.seed, year, p.id) : worth;
  if (asked && stance !== 'rare' && stance !== 'spare') { price = nice(price * clings(club.manager)); if (isLoyal(club.manager)) why.push(`Their head coach, ${coachOf(s.world, club.id).name}, hates to sell ${club.manager.who?.g === 'f' ? 'her' : 'his'} men, so they ask more.`); }
  // on the evening of the last day, clubs that can do without him get cheaper every hour
  const late = windowOn(s.today)?.to === s.today ? ROUNDS.filter((r) => s.clock >= r).length : 0;
  if (late && (stance === 'rare' || stance === 'spare')) { price = nice(price * (1 - late * KEEP.hour)); why.push('The window closes tonight, and they want to sell.'); }
  if (asked && c.clause) { why.push(`He has a release clause. For ${cash(c.clause)} they can’t say no.`); price = Math.min(price, c.clause); }
  const owner = own ? undefined : seatOf(s, club.id), on = owner?.listed.get(p.id);
  if (on) { why.unshift(`${owner!.name} wants to sell him for this.`); price = on; }
  return { price, asked, ...(c.clause && { clause: c.clause }), wants, ...(own && { wage: c.wage }), ends: c.ends, why };
}
/** A window is open, and its last round has not been played */
export const openNow = (s: State): boolean => { const w = windowOn(s.today); return !!w && !(w.to === s.today && s.clock >= ROUNDS.at(-1)!); };
/** How strong a club is, as everybody sees it */
export type Strength = (club: number) => number;
export const seasonOf = (s: State, club: number): Season => s.seasons.find((x) => x.clubs.has(club))!;
export function mindAt(s: State, me: Seat, man: Man, strong: Strength, /** promised a place in the team */ promised = !!s.settings.places?.[me.id]?.[man.p.id]): Mind & { place: 0 | 1 | 2; rival?: Player } {
  const x = seasonOf(s, me.club), age = ageAt(man.p, s.world.year), shown = thought(s, man), at = placeIn(x.clubs.get(me.club)!, x, man.p, shown);
  return { ...mindOf({ place: promised ? 0 : at.place, age, usual: wageFor(shown, age), mine: strong(me.club), ...((his) => his !== undefined && { his })(hisClub(s, man, strong)), seed: s.world.seed, id: man.p.id }), ...at };
}
const AGAINST = { bench: 'He thinks he would not be first choice.', spare: 'He thinks you have two better men in his position.', size: 'His club is stronger than yours.' };
/** Money in open offers is set aside, so nobody can promise the same million twice */
export const asideOf = (me: Seat, but?: number): { money: number; wages: number; men: number } => { const o = me.offers.filter((q) => waits(q) && q.player !== but); return { money: o.reduce((a, q) => a + q.fee, 0), wages: o.reduce((a, q) => a + q.wage + (q.also?.wage ?? 0), 0), men: o.reduce((a, q) => a + 1 + (q.also ? 1 : 0) - (q.give?.length ?? 0), 0) }; };
/** Everybody he has, with those who are out on loan and come home again */
export const allMen = (s: State, club: number): number => seasonOf(s, club).clubs.get(club)!.squad.length + [...s.contracts.values()].filter((c) => c.loan?.from === club).length;
const roomOf = (s: State, me: Seat, but?: number) => { const club = seasonOf(s, me.club).clubs.get(me.club)!, purse = s.purses.get(me.club)!, aside = asideOf(me, but); return { money: purse.money - aside.money - (s.settings.academyReserve?.[me.id] ?? 0), wages: purse.wages - billOf(club, s.contracts) - aside.wages, squad: allMen(s, me.club) + aside.men }; };
/** A club that got too many bad offers says nothing more until the next window */
const badOnes = (s: State, me: Seat, club: number): number => { const w = windowOn(s.today); return w && !seatOf(s, club) ? me.offers.filter((o) => o.club === club && o.state === 'no' && o.made >= w.from).length : 0; }, silent = (s: State, me: Seat, club: number): boolean => badOnes(s, me, club) >= DEAL.patience;
/** His contract ends in summer, and he may agree to come then, for free */
const summerFree = (s: State, man: Man): boolean => !!man.club && lastHalf(s.contracts.get(man.p.id)!.ends, s.today) && s.today.slice(5) < '06-30';
/** What is left for wages and men after the summer: those who leave are not counted, those who come are */
function summerRoom(s: State, me: Seat, but?: number) { const club = seasonOf(s, me.club).clubs.get(me.club)!, stay = club.squad.filter((p) => { const c = s.contracts.get(p.id)!; return !c.next && !c.loan && c.ends > `${s.today.slice(0, 4)}-06-30`; }), come = [...s.contracts.values()].filter((c) => c.next?.club === me.club), aside = asideOf(me, but); return { money: 0, wages: s.purses.get(me.club)!.wages - stay.reduce((a, p) => a + s.contracts.get(p.id)!.wage, 0) - come.reduce((a, c) => a + c.next!.wage, 0) - [...s.contracts.values()].reduce((a, c) => a + (c.loan?.from === me.club ? c.wage : 0), 0) - aside.wages, squad: stay.length + come.length + [...s.contracts.values()].filter((c) => c.loan?.from === me.club).length + aside.men }; }
/** `me` got him from this brother less than a year ago. If he went straight back, the two could move money with him, 40% each time. */
export const gotFrom = (s: State, me: Seat, from: Seat, id: number): boolean => !s.settings.free && [...me.offers.filter((o) => o.club === from.club && (o.player === id || o.also?.player === id)), ...from.offers.filter((o) => o.club === me.club && o.give?.includes(id))].some((o) => o.state === 'done' && !o.loan && daysBetween(o.answered!, s.today) < 365);
/** Why no offer can be made for him now, if it can't */
/** He has joined a club: by buying, in exchange, on loan or without a fee */
export const arrive = (s: State, id: number, date: string): void => { (s.settings.arrived ??= {})[id] = date; };
/** Why he stays where he is: he has changed clubs in the window that is open now */
export function justMoved(s: State, id: number): string | undefined {
  const w = windowOn(s.today), d = s.settings.arrived?.[id];
  return w && openNow(s) && d && d >= w.from && d <= w.to ? 'He has only just changed clubs. He can’t move again until the window closes.' : undefined;
}
export function closedFor(s: State, me: Seat, man: Man): string | undefined {
  if (!buyers(s).length) return 'This league was handed over.';
  const loan = loanText(s, man.p.id, me.club);
  if (loan) return loan;
  if (man.club?.id === me.club) return 'He already plays for you.';
  const owes = embargo(s, me, !!man.club || !!man.abroad, allMen(s, me.club));
  if (owes) return owes;
  const owner = man.club && seatOf(s, man.club.id), left = s.free.get(man.p.id)?.left, by = left && seatOf(s, left.club);
  if (owner && gotFrom(s, owner, me, man.p.id)) return `${owner.name} has only just got him from you. Between brothers nobody goes back within a year.`;
  if (by && by !== me && !s.settings.free && daysBetween(left.date, s.today) < 365) return `${by.name} let him go. For a year no brother can sign him, or he would be a present.`;
  const stays = justMoved(s, man.p.id);
  if (stays) return stays;
  const next = s.contracts.get(man.p.id)?.next;
  if (next) return `He has agreed to join ${next.club === me.club ? 'you' : s.world.clubs.find((c) => c.id === next.club)!.name} on 1 July.`;
  if (man.club && me.bids.some((b) => b.player === man.p.id && b.state === 'done' && daysBetween(b.answered!, s.today) < 365)) return `${man.club.name} have only just got him from you.`;
  if (summerFree(s, man)) return undefined;
  if ((man.club || man.abroad) && !openNow(s)) { const w = nextWindow(s.today); return `The window is closed. The next one opens on ${dayName(w.from)}.`; }
  if (man.club && silent(s, me, man.club.id)) return `${man.club.name} don’t want to talk to you until the next window.`;
  if (roomOf(s, me, man.p.id).squad >= DEAL.squad) return `You have ${DEAL.squad} men, counting your open offers and those out on loan. That is the most a club can have.`;
  return undefined;
}
const viewOf = (s: State, o: Offer): OfferView => ({ ...(o.club !== undefined && ((h) => h && { brother: h.name })(seatOf(s, o.club))), pays: o.pays, id: o.id, player: o.player, name: o.name, ...(o.club !== undefined && { club: o.club }), made: o.made, fee: o.fee, wage: o.wage, ends: o.ends, clause: o.clause, summer: o.summer, loan: o.loan, buy: o.buy, gets: o.gets, ...(o.give && { give: o.give.map((id) => ({ id, name: manOf(s, id)?.p.name ?? 'A player' })) }), ...(o.also && { also: { id: o.also.player, name: manOf(s, o.also.player)?.p.name ?? 'A player' } }), state: o.state, text: o.text, answered: o.answered, look: s.looks.get(o.player), position: manOf(s, o.player)?.p.position });
export function formFor(s: State, me: Seat, man: Man, strong: Strength, promised = !!s.settings.places?.[me.id]?.[man.p.id]): DealForm {
  const { p, own, club } = man, price = priceOf(s, man, false), mind = mindAt(s, me, man, strong, promised), room = roomOf(s, me, p.id), age = ageAt(p, s.world.year), shown = shownOf(p, own.memory), [lo, hi] = outlook(s.world.seed, p, own.memory, age), mine = me.offers.filter((o) => o.player === p.id), owner = club && club.id !== me.club ? seatOf(s, club.id) : undefined;
  const guess = estimate(s, me, man), open = mine.find(waits), last = mine.findLast((o) => !waits(o) && o.state !== 'back'), named = owner && last?.state === 'price' && !last.loan && !last.give && !last.also ? last.named : undefined;
  const sat = mindAt(s, me, man, strong, false), first = mindAt(s, me, man, strong, true), helps = sat.place > 0 && (first.comes && !sat.comes || first.wage < sat.wage);
  return {
    ...((helps || promised) && club?.id !== me.club && { place: { made: promised, ...(s.settings.brokenWord?.[me.id] === s.world.year && { barred: true }) } }),
    id: p.id, ...(club?.id !== me.club && { view: viewOn(s, me, man) }), name: p.name, position: p.position, ...(club && { club: club.id }), ...(man.abroad && { abroad: man.abroad.country }), asks: named ?? price.price, ...(owner && { brother: owner.name, worth: priceOf(s, man, true).price }), ...(price.clause && { pays: price.clause }), comes: mind.comes, against: mind.against.map((k) => AGAINST[k]), staff: staffOn(s, me, man), ...guess, promise: promise(shown, (lo + hi) / 2, age),
    ...((t) => ({ clauseAt: t.clause, asksClause: t.asks, wantsWith: t.with, wants: t.without }))(clauseTerms(s, man, mind.wage)), ...(summerFree(s, man) && { summer: { ...summerRoom(s, me, p.id), ends: endsFrom(`${s.today.slice(0, 4)}-07-01`), only: !openNow(s) || silent(s, me, club!.id) } }), ends: endsFrom(s.today), bank: { spend: creditFor(s, me, p.id), from: debtFrom(s, me), step: stepOf(s, me) }, money: room.money, wages: room.wages, squad: room.squad, most: DEAL.squad, ...(club && club.id !== me.club && !s.contracts.get(p.id)!.loan && openNow(s) && { loan: loanForm(s, me, man), swap: { mine: swapMen(s, me, man, strong), also: alsoMen(s, me, man, strong) } }), closed: closedFor(s, me, man), ...(open && { open: viewOf(s, open) }), ...(last && { last: viewOf(s, last) }),
  };
}
/** Others at his club who could come in the same deal */
function alsoMen(s: State, me: Seat, man: Man, strong: Strength): SwapMan[] {
  const { club, x } = man, stances = stancesOf(club!, x!), eyes = eyesOf(s, me);
  return club!.squad.flatMap((p): SwapMan[] => { const him: Man = { p, club: club!, x: x!, own: x!.players.get(p.id)! }; if (p.id === man.p.id || closedFor(s, me, him) || me.offers.some((o) => waits(o) && o.player === p.id)) return []; const mind = mindAt(s, me, him, strong); return mind.comes ? [{ id: p.id, name: p.name, position: p.position, view: viewOn(s, me, him, eyes), value: priceOf(s, him, false, stances).price, wants: clauseTerms(s, him, mind.wage).without }] : []; }).sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || a.id - b.id);
}
/** What could go wrong with him in your team: the eleven you have saved, with him in it */
function estimate(s: State, me: Seat, { p, own }: Man): { risk?: string } {
  const x = seasonOf(s, me.club), club = x.clubs.get(me.club)!, slots = slotsOf(me.sheet.base), level = (i: number) => { const id = me.sheet.xi[i]!, q = club.squad.find((z) => z.id === id); return q ? shownOf(q, x.players.get(id)!.memory) : 0; };
  const at = slots.map((pos, i) => ({ i, fit: pos === p.position ? 2 : fitAt(p, pos), level: level(i) })).sort((a, b) => b.fit - a.fit || a.level - b.level)[0]!.i, xi = me.sheet.xi.slice();
  xi[at] = p.id;
  const y: Season = { ...x, clubs: new Map(x.clubs).set(club.id, { ...club, squad: [...club.squad, p] }), players: new Map(x.players).set(p.id, { ...own, energy: 100, banned: 0, injured: 0 }) }, t = teamTonight(y, club.id, fixRoles(y, club.id, { ...me.sheet, xi })).players[at]!;
  const /* that he does not know the others yet, or has not played, is true of every new man */ r = mainReason(t.reasons.filter((q) => q.condition !== 'people' && q.condition !== 'coach' && (own.memory.seen > 0 || q.condition !== 'confidence'))).against;
  return { ...(r && { risk: `${conditionName[r.condition]}: ${r.text}` }) };
}
/** Puts an offer down. Gives what is wrong with it, or the offer, and the one it replaces. */
export function offer(s: State, me: Seat, a: { player: number; fee: number; wage: number; ends: string; clause?: boolean; summer?: boolean; loan?: number; buy?: { kind: 'option' | 'obligation'; fee?: number; percent?: number }; give?: number[]; also?: number }, strong: Strength): string | { made: Offer; old?: Offer } {
  const man = manOf(s, a.player);
  if (!man) return 'That player is not here any more';
  const owner = man.club && seatOf(s, man.club.id), give = a.give ?? [], extra = a.also === undefined ? undefined : manOf(s, a.also);
  if (a.loan !== undefined) return askFor(s, me, man, a.loan, a.fee, a.buy, strong);
  if (a.buy) return 'A purchase clause can only be part of a loan';
  if (give.length || a.also !== undefined) {
    if (a.summer || !man.club) return 'Players can only be exchanged with a club, now';
    if (give.length > LOAN.men || new Set(give).size < give.length) return `At most ${LOAN.men} of your men`;
    if (a.also !== undefined && (!extra || extra.club?.id !== man.club.id || extra.p.id === man.p.id || closedFor(s, me, extra))) return 'The second man can’t come';
  }
  const closed = closedFor(s, me, man), room = a.summer ? summerRoom(s, me, man.p.id) : roomOf(s, me, man.p.id), whole = (v: number) => Number.isSafeInteger(v) && v >= 0;
  if (closed) return closed;
  const gets = give.length && Number.isSafeInteger(a.fee) && a.fee < 0 ? -a.fee : 0;
  if (!whole(gets ? 0 : a.fee) || !whole(a.wage)) return 'Offer whole amounts of money';
  if (a.summer ? !summerFree(s, man) : man.club && (!openNow(s) || silent(s, me, man.club.id))) return a.summer ? 'His contract does not end this summer' : 'You can’t buy him now. You can only agree with him for the summer.';
  if (a.summer && a.fee) return 'He comes for free in summer';
  if (room.squad + (extra ? 1 : 0) - give.length >= DEAL.squad) return `You would have more than ${DEAL.squad} men`;
  if (!endsFrom(a.summer ? `${s.today.slice(0, 4)}-07-01` : s.today).includes(a.ends)) return 'A contract lasts one to five years';
  if (!man.club && !man.abroad && a.fee) return 'He has no club, so there is no fee';
  if (a.fee > creditFor(s, me, man.p.id)) return tooDear(s, me, man.p.id);
  const values = give.map((id) => swapFor(s, me, id, man.club!.id, [man.p.id, ...(extra ? [extra.p.id] : [])], strong)), refused = values.findIndex((v) => typeof v === 'string'), alsoWage = extra ? clauseTerms(s, extra, mindAt(s, me, extra, strong).wage).without : 0;
  if (refused >= 0) return `${manOf(s, give[refused]!)?.p.name ?? 'He'} can’t be part of it. ${values[refused] as string}`;
  if (give.some((id) => me.offers.some((o) => waits(o) && o.player !== a.player && o.give?.includes(id)))) return 'One of your men is part of another offer';
  // what a brother has is his secret: he sees himself whether he can pay
  if (!owner && gets > s.purses.get(man.club?.id ?? me.club)!.money) return `${man.club!.name} don’t have that much money`;
  const few = give.length ? tooFew(s, me, give, [man, ...(extra ? [extra] : [])]) : undefined;
  if (few) return few;
  if (extra && !mindAt(s, me, extra, strong).comes) return `${extra.p.name} doesn’t want to join you`;
  // those who leave make room
  if (a.wage + alsoWage > room.wages + give.reduce((n, id) => n + s.contracts.get(id)!.wage, 0)) return `You only have ${cash(Math.max(0, room.wages))} a month left for wages`;
  const mind = mindAt(s, me, man, strong), old = me.offers.find((o) => o.player === man.p.id && waits(o)), clause = man.club && s.contracts.get(man.p.id)!.clause, pays = !!owner && !a.summer && !give.length && !extra && !!clause && a.fee >= clause;
  if (!mind.comes) return `${man.p.name} doesn’t want to join you. ${mind.against.map((k) => AGAINST[k]).join(' ')}`.trim();
  const unfair = owner && !a.summer && !pays ? oneSided(s, a.fee > 0 ? a.fee : 0, gets, give, [man.p.id, ...(extra ? [extra.p.id] : [])]) : undefined;
  if (unfair) return unfair;
  if (old) old.state = 'back';
  const terms = clauseTerms(s, man, mind.wage);
  const made: Offer = { id: nextOffer(s), player: man.p.id, ...(man.club && { club: man.club.id }), made: s.today, fee: gets ? 0 : a.fee, wage: a.wage, ends: a.ends, state: 'open', ask: priceOf(s, man, false).price + (extra ? priceOf(s, extra, false).price : 0), wants: a.clause ? terms.with : terms.without, name: man.p.name, ...(a.clause && { clause: terms.clause }), ...(a.summer && { summer: true }), ...(pays && { pays: true }), ...(give.length && { give: [...give] }), ...(gets && { gets }), ...(extra && { also: { player: extra.p.id, wage: alsoWage } }) };
  me.offers.push(made);
  return { made, old };
}
const nextOffer = (s: State): number => Math.max(0, ...s.seats.flatMap((h) => h.offers.map((o) => o.id))) + 1;
/** Between brothers nobody may get less than 60% of what he gives, unless the host has turned that off */
export function oneSided(s: State, fee: number, gets: number, give: readonly number[], get: readonly number[]): string | undefined {
  if (s.settings.free) return undefined;
  const worth = (ids: readonly number[]) => ids.reduce((n, id) => n + priceOf(s, manOf(s, id)!, true).price, 0), mine = fee + worth(give), his = gets + worth(get);
  return Math.min(mine, his) < Math.max(mine, his) * BROTHERS.fair ? `That would be one-sided: worth ${cash(mine)} against ${cash(his)}. Between brothers neither side may get less than 60% of what it gives. The host can turn this rule off.` : undefined;
}
/** Asks to borrow him, paying a share of his wage */
function askFor(s: State, me: Seat, man: Man, share: number, fee: number, purchase: { kind: 'option' | 'obligation'; fee?: number; percent?: number } | undefined, strong: Strength): string | { made: Offer; old?: Offer } {
  const closed = closedFor(s, me, man) ?? noLoan(s, me, man, man.p.id), room = roomOf(s, me, man.p.id), c = s.contracts.get(man.p.id)!, wage = Math.round(c.wage * share), mind = mindAt(s, me, man, strong);
  if (closed) return closed;
  if (!LOAN.shares.includes(share)) return 'Choose 25%, 50%, 75% or all of his wage';
  if (!Number.isSafeInteger(fee) || fee < 0) return 'Offer whole amounts of money';
  let buy: LoanBuy | undefined;
  if (purchase) {
    if (!['option', 'obligation'].includes(purchase.kind)) return 'Choose a buy option or a buy obligation';
    const percent = purchase.percent;
    if (percent !== undefined && (!Number.isSafeInteger(percent) || percent < 1 || percent > 100)) return 'Use a purchase price between 1% and 100% of his asking price';
    const price = purchase.fee ?? (percent === undefined ? undefined : Math.round(priceOf(s, man, false).price * percent / 100));
    if (price === undefined || !Number.isSafeInteger(price) || price <= 0) return 'Write a whole purchase price';
    if (price > creditFor(s, me, man.p.id)) return tooDear(s, me, man.p.id);
    buy = { kind: purchase.kind, fee: price, ...(percent !== undefined && { percent }) };
  }
  if (fee > creditFor(s, me, man.p.id)) return tooDear(s, me, man.p.id);
  if (wage > room.wages) return `You only have ${cash(Math.max(0, room.wages))} a month left for wages`;
  if (!mind.comes) return `${man.p.name} doesn’t want to join you. ${mind.against.map((k) => AGAINST[k]).join(' ')}`.trim();
  const usual = askLoan(s, man, share);
  if (seatOf(s, man.club!.id) && !s.settings.free && Math.min(fee, usual) < Math.max(fee, usual) * BROTHERS.fair) return `That would be one-sided. For this loan about ${cash(usual)} is usual, and neither side may get less than 60% of what it gives. The host can turn this rule off.`;
  const old = me.offers.find((o) => o.player === man.p.id && waits(o));
  if (old) old.state = 'back';
  const made: Offer = { id: nextOffer(s), player: man.p.id, club: man.club!.id, made: s.today, fee, wage, ends: loanEnds(s.today), state: 'open', ask: askLoan(s, man, share), wants: wage, name: man.p.name, loan: share, ...(buy && { buy }) };
  me.offers.push(made);
  return { made, old };
}
/** A look for somebody new */
export const face = (s: State, p: Player): void => { s.looks.set(p.id, makeLook(`${s.world.seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, s.world.year), 'm', p.attributes.strength)); };
/** The men without a club for this season: new ones, and those an AI club let go this summer */
export function fillFree(s: State, freed: readonly Player[] = []): void {
  for (const f of s.free.values()) if (!f.abroad) s.looks.delete(f.p.id);
  const abroad = [...s.free.values()].filter((f) => f.abroad), all: Free[] = [...abroad, ...freeMen(s.world.seed, s.world.year), ...freed.map((p) => ({ p, own: freshSeason() }))].sort((x, y) => x.p.id - y.p.id);
  s.free = new Map(all.map((f) => [f.p.id, f]));
  for (const f of all) if (!s.looks.has(f.p.id)) face(s, f.p);
}
/** New men on the world market: on 1 July (`older`: a year has gone by), on 1 January, and when a league has none yet. Many of the others are gone. Whoever a manager wants or follows stays. Gives how many are new. */
export function fillAbroad(s: State, date: string, older = false): number {
  const { seed, year } = s.world, was = [...s.free.values()].filter((f) => f.abroad), after = new Set(s.seats.flatMap((h) => [...h.offers.filter(waits).map((o) => o.player), ...(s.settings.follows?.[h.id] ?? []).map((f) => f.player)]));
  const stay = remaining(seed, date, year, was, older, (id) => after.has(id)), here = new Set(stay.map((f) => f.p.id)), base = 500_000 + (year - 2026) * 1000 + (date.slice(5) < '07-01' ? 500 : 0), come = arrivals(seed, date, year, stay, base);
  for (const f of was) if (!here.has(f.p.id)) s.looks.delete(f.p.id);
  for (const f of come) face(s, f.p);
  s.free = new Map([...[...s.free.values()].filter((f) => !f.abroad), ...stay, ...come].sort((x, y) => x.p.id - y.p.id).map((f) => [f.p.id, f]));
  return come.length;
}
/** What is right with an offer, or how it ends */
interface Fit { values: { value: number; wage: number }[]; extra?: Man }
type Verdict = Fit | { no: [Offer['state'], string, string?] };
/** Would this offer go through now? A brother decides about the money himself, so for his men only the players are asked. */
export function judgeFor(s: State, me: Seat, o: Offer, man: Man, strong: Strength): Verdict {
  const year = s.world.year, club = man.club, owner = club && seatOf(s, club.id);
  if (o.loan && club) {
    const not = noLoan(s, me, man, o.player);
    if (not) return { no: ['wage', `${club.name} have changed their minds. ${not}`] };
    if (owner) return mindAt(s, me, man, strong).comes ? { values: [] } : { no: ['wage', 'He doesn’t want to come any more.'] };
    const ask = Math.min(o.ask, askLoan(s, man, o.loan));
    return clubSays(o.fee, ask, s.world.seed, year, o.player) === 'yes' ? { values: [] } : { no: ['price', `${club.name} turned down ${cash(o.fee)}. They want ${cash(ask)} for the loan.`, `${club.name} want ${cash(ask)}`] };
  }
  // men in exchange must still be his, wanted, and willing
  const give = o.give ?? [], extra = o.also && manOf(s, o.also.player), values = give.map((id) => swapFor(s, me, id, club!.id, [o.player, ...(o.also ? [o.also.player] : [])], strong)), bad = values.findIndex((v) => typeof v === 'string'), few = give.length ? tooFew(s, me, give, [man, ...(extra ? [extra] : [])]) : undefined;
  if (bad >= 0) return { no: ['wage', `The exchange fell through. ${manOf(s, give[bad]!)?.p.name ?? 'One of the men'}: ${values[bad] as string}`] };
  if (o.also && (extra?.club?.id !== o.club || !!s.contracts.get(o.also.player)?.loan || !mindAt(s, me, extra!, strong).comes)) return { no: ['wage', 'The second man can’t come any more.'] };
  if (few || (!owner && (o.gets ?? 0) > (club ? s.purses.get(club.id)!.money : 0))) return { no: ['wage', few ?? `${club!.name} no longer have the money.`] };
  const swapped = (values as Fit['values']).reduce((n, v) => n + v.value, 0), worth = o.fee - (o.gets ?? 0) + swapped;
  if (club && !o.summer && !owner) {
    const ask = Math.min(o.ask, priceOf(s, man, false).price + (extra ? priceOf(s, extra, false).price : 0)), money = ask - swapped, want = money > 0 ? cash(money) : `to pay ${cash(-money)} at most`, clause = s.contracts.get(o.player)!.clause, says = clause && !extra && o.fee >= clause ? 'yes' : clubSays(worth, ask, s.world.seed, year, o.player);
    if (says === 'price') return { no: ['price', give.length ? `${club.name} turned the exchange down. With your ${give.length > 1 ? 'men' : 'man'} in it they want ${want}.` : `${club.name} turned down ${cash(o.fee)}. They want ${cash(ask)}.`, `${club.name} want ${want}`] };
    if (says === 'bad') return { no: ['no', `${club.name} turned down ${give.length ? 'the exchange' : cash(o.fee)}, which is far too little. ${badOnes(s, me, club.id) + 1 >= DEAL.patience ? 'They don’t want to talk to you until the next window.' : 'One more offer like that and they stop talking to you.'}`, `${club.name} say no`] };
  }
  if (man.abroad) {
    const ask = Math.min(o.ask, priceOf(s, man, false).price), says = clubSays(o.fee, ask, s.world.seed, year, o.player);
    if (says !== 'yes') return { no: [says === 'bad' ? 'no' : 'price', `His club turned down ${cash(o.fee)}${says === 'bad' ? ', which is far too little' : ''}. They want ${cash(ask)}.`, `${man.p.name}’s club wants ${cash(ask)}`] };
  }
  const mind = mindAt(s, me, man, strong), terms = clauseTerms(s, man, mind.wage), wants = Math.min(o.wants, o.clause ? terms.with : terms.without), agreed = man.abroad ? 'His club agreed, but he' : club && !o.summer ? `${club.name} agreed, but he` : 'He';
  if (!mind.comes && o.wage < o.wants) return { no: ['wage', `${agreed} doesn’t want to come. ${mind.against.map((k) => AGAINST[k]).join(' ')}`.trim()] };
  if (o.wage < wants) return { no: ['wage', `${agreed} wants ${cash(wants)} a month, and you offered ${cash(o.wage)}.${mind.against.length ? ` ${AGAINST[mind.against[0]!]}` : ''}`] };
  return { values: values as Fit['values'], ...(extra && { extra }) };
}
/** How a club looks for somebody in place of a man it has sold: this much worse or better than him, and on top of the fee this share of what it has */
const REPLACE = { worse: 6, better: 3, own: 0.4, /** a man of Division 2 has to be this much better than the best one who is to be had elsewhere, because his club has to look too */ below: 1 };
/** A club that has sold a man buys another one with the money: from abroad, one without a club, or from Division 2, and then that club looks too. Only when there is nobody does somebody come who was on no list. He costs what he is worth, or whatever the club has. */
export function replaces(s: State, sold: Man, fee: number, date: string, strong: Strength, chain = true): Deal[] {
  const from = sold.club!, x = seasonOf(s, from.id), club = x.clubs.get(from.id)!, year = s.world.year, was = clubSees(s.world.seed, club.id, sold.p, sold.own, ageAt(sold.p, year)), purse = s.purses.get(club.id)!, money = fee + Math.max(0, purse.money - fee) * REPLACE.own, room = purse.wages - billOf(club, s.contracts), after = new Set(s.seats.flatMap((h) => h.offers.filter(waits).map((o) => o.player)));
  let best: { man: Man; price: number; wage: number } | undefined, most = -Infinity;
  const look = (man: Man, less: number, stances?: ReadonlyMap<number, Stance>) => {
    const { p } = man, age = ageAt(p, year); if (p.position !== sold.p.position || p.id === sold.p.id || justMoved(s, p.id) || after.has(p.id) || age >= 33 || club.squad.some((q) => q.name === p.name)) return;
    const shown = clubSees(s.world.seed, club.id, p, man.own, age, man.club), gain = shown - was; if (gain < -REPLACE.worse || gain > REPLACE.better) return;
    const price = priceOf(s, man, false, stances).price; if (price > money) return;
    const v = gain - (price / Math.max(1, money)) * 1.5 - less; if (v <= most) return;
    const mind = mindOf({ place: placeIn(club, x, p, shown).place, age, usual: wageFor(thought(s, man), age), mine: strong(club.id), ...((his) => his !== undefined && { his })(hisClub(s, man, strong)), seed: s.world.seed, id: p.id });
    if (mind.comes && mind.wage <= room) { most = v; best = { man, price, wage: mind.wage }; }
  };
  for (const f of s.free.values()) if (!f.left) look(f, 0);
  if (chain && club.division !== 2) for (const c of s.seasons[1]!.clubs.values()) { if (seatOf(s, c.id) || c.squad.length < KEEP.men + 2) continue; const y = s.seasons[1]!, stances = stancesOf(c, y); for (const p of c.squad) { const k = s.contracts.get(p.id)!; if (p.position === sold.p.position && !k.loan && !k.next && stances.get(p.id) !== 'only') look({ p, club: c, x: y, own: y.players.get(p.id)! }, REPLACE.below, stances); } }
  if (!best) {
    const base = 800_000 + (year - 2026) * 1000, id = Math.max(base, /* also those who have lost their club again: they are still in the save */ ...[...s.contracts.keys(), ...s.free.keys()].filter((k) => k >= base && k < base + 1000)) + 1, rng = createRng(`instead/${s.world.seed}/${year}/${sold.p.id}`), names = new Set(club.squad.map((q) => q.name));
    let p: Player; do p = replacement(sold.p, year, id, rng, giantOf(club.id)?.from); while (names.has(p.name));
    face(s, p); const age = ageAt(p, year);
    best = { man: { p, own: freshSeason() }, price: Math.min(purse.money, valueOf(p.ability, p.potential, age, p.position === 'GK', 3, s.world.year)), wage: wageFor(p.ability, age) };
  }
  const { man, price, wage } = best, seller = man.club, p = moveMan(s.world, s.seasons, { p: man.p, own: man.own }, club.id, seller?.id), pay = (id: number, v: number) => { const q = s.purses.get(id)!; s.purses.set(id, { ...q, money: q.money + v }); };
  pay(club.id, -price); if (seller) pay(seller.id, price);
  s.free.delete(p.id); s.contracts.set(p.id, { wage, ends: endsFrom(date)[ageAt(p, year) >= 31 ? 1 : 2]! }); arrive(s, p.id, date);
  const deal: Deal = { p, ...(seller && { from: seller.id, x: man.x }), own: man.own, to: club.id, fee: price, date };
  return seller ? [deal, ...replaces(s, man, price, date, strong, false)] : [deal];
}
/** The deal is done: money, men and contracts move. Gives who moved, and what he is told. */
export function take(s: State, me: Seat, o: Offer, man: Man, fit: Fit, date: string, strong: Strength): { deals: Deal[]; text: string; subject: string } {
  const deals: Deal[] = [], year = s.world.year, club = man.club, owner = club && seatOf(s, club.id), give = o.give ?? [], { values, extra } = fit, end = (state: Offer['state'], text: string, subject: string) => { o.state = state; o.text = text; o.answered = date; return { deals, text, subject }; };
  if (owner) for (const id of [o.player, ...(extra ? [extra.p.id] : [])]) { if (!o.summer) owner.listed.delete(id); owner.lending.delete(id); }
  if (o.loan && club) { deals.push(borrow(s, me, o, man, date)); arrive(s, o.player, date); return end('done', `He is on loan from ${club.name} until 30 June, for ${cash(o.fee)}. You pay ${cash(o.wage)} of his wage a month. He can’t play against his own club.`, `${o.name} joins us on loan`); }
  if (o.summer) { owner?.listed.delete(o.player); s.contracts.set(o.player, { ...s.contracts.get(o.player)!, next: { club: me.club, wage: o.wage, ends: o.ends, ...(o.clause && { clause: o.clause }) } }); return end('summer', `He plays for ${club!.name} until 30 June and joins you on 1 July, for ${cash(o.wage)} a month.`, `${o.name} joins us in summer`); }
  const purse = s.purses.get(me.club)!, cost = paid(s, o);
  s.purses.set(me.club, { ...purse, money: purse.money - o.fee + (o.gets ?? 0) });
  if (o.gets) { const theirs = s.purses.get(club!.id)!; s.purses.set(club!.id, { ...theirs, money: theirs.money - o.gets }); }
  give.forEach((id, i) => {
    const his = manOf(s, id)!, { own } = his, q = moveMan(s.world, s.seasons, { p: his.p, own }, club!.id, me.club);
    s.contracts.set(id, { wage: values[i]!.wage, ends: endsFrom(date)[ageAt(q, year) >= 31 ? 1 : 3]! }); me.listed.delete(id); me.lending.delete(id); arrive(s, id, date);
    deals.push({ p: q, from: me.club, x: his.x, own, to: club!.id, fee: 0, date });
  });
  // a club that gets a man needs nobody new for the one who leaves, and a brother finds his men himself
  if (club && o.fee) { const theirs = s.purses.get(club.id)!; s.purses.set(club.id, { ...theirs, money: theirs.money + o.fee }); }
  if (extra) { const { own } = extra, q = moveMan(s.world, s.seasons, { p: extra.p, own }, me.club, club!.id); s.contracts.set(q.id, { wage: o.also!.wage, ends: o.ends }); arrive(s, q.id, date); deals.push({ p: q, from: club!.id, x: extra.x, own, to: me.club, fee: 0, date }); }
  s.contracts.set(o.player, { wage: o.wage, ends: o.ends, ...(o.clause && { clause: o.clause }) });
  const own = man.own, p = moveMan(s.world, s.seasons, { p: man.p, own }, me.club, club?.id);
  s.free.delete(o.player); arrive(s, o.player, date);
  deals.push({ p, ...(club && { from: club.id, x: man.x }), own, to: me.club, fee: o.fee, date });
  if (club && !owner) { if (!give.length) deals.push(...replaces(s, man, o.fee, date, strong)); if (extra && give.length < 2) deals.push(...replaces(s, extra, 0, date, strong)); }
  return end('done', `${o.gets ? `${club!.name} pay us ${cash(o.gets)} on top. ` : ''}${club || man.abroad ? `He cost ${cost} and earns` : 'He earns'} ${cash(o.wage)} a month until June ${o.ends.slice(0, 4)}. He wears number ${p.number} and can play in the next match.`, `${o.name}${extra ? ` and ${extra.p.name} join` : ' joins'} us`);
}
/** The fee, the value of men in exchange, and one year's wages */
const packageOf = (o: Offer, fit: Fit): number => o.fee - (o.gets ?? 0) + fit.values.reduce((n, v) => n + v.value, 0) + 12 * o.wage;
/** "Anton 12.4m and 60k a month, you 11.9m and 65k" */
function bidsText(s: State, all: readonly { me: Seat; o: Offer }[], to: number): string {
  return all.map(({ me, o }) => `${me.id === to ? 'you' : me.name} ${[...(o.fee ? [cash(o.fee)] : []), ...(o.gets ? [`${cash(o.gets)} back`] : []), ...(o.give ?? []).map((id) => manOf(s, id)?.p.name ?? 'a man'), `${cash(o.wage)} a month`].join(' and ')}${o.loan ? ' for a loan' : o.summer ? ' for the summer' : ''}`).join(', ').replace(/^you/, 'You');
}
const rivalText = (r: Rival): string => `${r.club.name} ${r.fee ? `${cash(r.fee)} and ` : ''}${cash(r.wage)} a month`;
/** Nobody can say no: his clause is paid, or he comes for free in summer. His club has a day to offer him something better. */
export const forced = (o: Offer): boolean => !!o.pays || !!o.summer;
/** He is sold to somebody else: whoever bid too hears it, and then everybody sees every bid */
export function outbid(s: State, won: Seat, o: Offer, others: readonly { me: Seat; o: Offer }[], date: string, /** and what another club bid */ also = ''): Letter[] {
  if (!others.length) return [];
  const all = [{ me: won, o }, ...others];
  for (const q of others) { q.o.state = 'lost'; q.o.answered = date; q.o.text = `He chose ${won.name}. ${bidsText(s, all, q.me.id)}${also}.`; }
  return s.seats.filter((h) => h !== won).map((h) => ({ to: h.id, subject: `${o.name} joins ${won.name}`, body: `${others.length > 1 ? 'All of you' : 'Two of you'} wanted him. ${bidsText(s, all, h.id)}${also}.`, link: 'deals' }));
}
/** Everything a morning brings: answers to yesterday's offers, all managers' at once, so that nobody is first. What changed must be saved. */
export function answers(s: State, seats: readonly Seat[], date: string, strong: Strength, /** a round of deadline day: today's offers too */ now = false, away: ReadonlySet<number> = new Set()): { answered: Offer[]; deals: Deal[]; letters: Letter[] } {
  const out: ReturnType<typeof answers> = { answered: [], deals: [], letters: [] }, groups = new Map<number, { me: Seat; o: Offer; man: Man }[]>();
  const tell = (me: Seat, o: Offer, state: Offer['state'], text: string, subject = `${o.name} isn’t coming yet`) => { o.state = state; o.text = text; o.answered = date; out.answered.push(o); out.letters.push({ to: me.id, subject, body: text, link: 'deals' }); };
  const due = seats.flatMap((me) => me.offers.filter((o) => o.state === 'asked' || (o.state === 'open' && (now || o.made < date))).map((o) => ({ me, o })));
  // an offer for two men waits until it is clear that nobody else gets the second one
  if (seats.length > 1) due.sort((a, b) => Number(!!a.o.also) - Number(!!b.o.also) || a.o.player - b.o.player);
  for (const { me, o } of due) {
    const man = manOf(s, o.player), owner = o.club === undefined ? undefined : seatOf(s, o.club);
    if (!man || man.club?.id !== o.club) { tell(me, o, 'wage', 'He has found another club.', `${o.name} isn’t coming`); continue; }
    const stays = !o.summer && justMoved(s, o.player);
    if (stays) { tell(me, o, 'wage', stays, `${o.name} isn’t coming`); continue; }
    if (owner) {
      if (s.contracts.get(o.player)!.next || s.contracts.get(o.player)!.loan) { tell(me, o, 'wage', closedFor(s, me, man) ?? 'He can’t come now.'); continue; }
      if (!forced(o) && !openNow(s)) { tell(me, o, 'gone', `The window closed, and ${owner.name} had not answered.`, `No answer for ${o.name}`); continue; }
      if (o.state === 'open') {
        // nobody takes a man from somebody who isn't there to keep him
        if (forced(o) && away.has(owner.id)) { if (!o.summer && !openNow(s)) tell(me, o, 'gone', `${owner.name} was away until the window closed.`); continue; }
        o.state = 'asked'; o.asked = date; out.answered.push(o);
        out.letters.push({ to: owner.id, subject: forced(o) ? `${o.name} may leave` : `${me.name} wants ${o.name}`, body: o.pays ? `${me.name} pays his release clause of ${cash(o.fee)}. You can’t say no. If you offer him a better contract today, he may stay.` : o.summer ? `${me.name} wants him in summer, when his contract ends, for free. If you offer him a new contract today, he may stay.` : `${me.name} offers ${paid(s, o)}${o.gets ? `, and wants ${cash(o.gets)} from you` : ''}${o.loan ? ' to borrow him until 30 June' : o.also ? ` for him and ${manOf(s, o.also.player)?.p.name ?? 'another man'}` : ''}.`, link: 'deals' });
        continue;
      }
      if (!forced(o) || away.has(owner.id) || (o.asked! >= date && !(now && s.clock >= ROUNDS.at(-1)!))) continue;
    }
    (groups.get(o.player) ?? groups.set(o.player, []).get(o.player)!).push({ me, o, man });
  }
  for (const all of groups.values()) {
    // somebody in this very round may have taken him, or a man in the exchange
    const man = manOf(s, all[0]!.o.player);
    if (!man || man.club?.id !== all[0]!.o.club) { for (const { me, o } of all) tell(me, o, 'wage', 'He has found another club.', `${o.name} isn’t coming`); continue; }
    const seen = all.map((q) => ({ ...q, man, fit: judgeFor(s, q.me, q.o, man, strong) })), fits = seen.flatMap((q) => ('no' in q.fit ? [] : [{ ...q, fit: q.fit, sum: packageOf(q.o, q.fit), kind: q.o.summer ? 2 : q.o.loan ? 1 : 0 }]));
    // another club may have bid too. If its package is clearly the best, or nobody else's is good enough, he goes there.
    const owned = man.club && seatOf(s, man.club.id), buys = fits.filter((q) => !q.kind), top = Math.max(0, ...buys.map((q) => q.sum)), rival = !owned && all.some((q) => !q.o.loan && !q.o.summer) ? rivalFor(s, man, date, strong, now) : undefined, also = rival ? `, ${rivalText(rival)}` : '';
    if (rival && (!buys.length || rival.sum * (1 - BROTHERS.close) > top || (rival.sum >= top * (1 - BROTHERS.close) && buys.filter((q) => q.sum >= Math.max(top, rival.sum) * (1 - BROTHERS.close)).every((q) => mindAt(s, q.me, man, strong).place > 0 || strong(q.me.club) < strong(rival.club.id))))) {
      const text = (me: Seat) => `He chose ${rival.club.name}. ${rivalText(rival)}, ${bidsText(s, [...all.filter((q) => q.me === me), ...all.filter((q) => q.me !== me)], me.id).replace(/^You/, 'you')}.`, was = all.map((q) => ({ q, text: text(q.me) }));
      out.deals.push(...clubBuys(s, man, rival.club.id, rival.fee, rival.wage, date, strong)); for (const { q, text } of was) tell(q.me, q.o, 'lost', text, `${q.o.name} joins ${rival.club.name}`); continue;
    }
    if (!fits.length) { for (const { me, o, fit } of seen) if ('no' in fit) tell(me, o, ...fit.no); continue; }
    // whoever buys him comes before whoever borrows him. When it is close, he goes where he plays more, then to the bigger club.
    const kind = Math.min(...fits.map((q) => q.kind)), same = fits.filter((q) => q.kind === kind), best = Math.max(...same.map((q) => q.sum)), place = (q: Seat) => mindAt(s, q, man, strong).place;
    const won = same.filter((q) => q.sum >= best * (1 - BROTHERS.close)).sort((a, b) => place(a.me) - place(b.me) || strong(b.me.club) - strong(a.me.club) || b.sum - a.sum || a.me.id - b.me.id)[0]!, others = seen.filter((q) => q.me !== won.me), owner = man.club && seatOf(s, man.club.id);
    const bids = others.length || rival ? ` You were not alone. ${bidsText(s, [won, ...others], won.me.id)}${also}.` : '', news = outbid(s, won.me, won.o, others, date, also), got = take(s, won.me, won.o, man, won.fit, date, strong);
    out.deals.push(...got.deals); out.answered.push(won.o, ...others.map((q) => q.o));
    out.letters.push({ to: won.me.id, subject: got.subject, body: got.text + bids, link: won.o.state === 'done' ? `player/${won.o.player}` : 'deals' }, ...news);
    if (owner) out.letters.push({ to: owner.id, subject: won.o.summer ? `${won.o.name} leaves in summer` : `${won.o.name} has left`, body: won.o.summer ? `He has agreed with ${won.me.name}. He plays for you until 30 June, and there is no fee.` : `${won.me.name} paid his release clause of ${cash(won.o.fee)}, and he chose to go.`, link: 'deals' }, ...(others.length ? [] : elsewhere(s, [owner, won.me], won.o, won.me, owner)));
  }
  return out;
}
/** What the others hear of a deal between two brothers, once it is done */
export const elsewhere = (s: State, two: readonly Seat[], o: Offer, to: Seat, from: Seat): Letter[] => s.seats.filter((h) => !two.includes(h)).map((h) => ({ to: h.id, subject: `${o.name} joins ${to.name}`, body: o.summer ? `He leaves ${from.name} for free on 1 July.` : `${to.name} ${o.loan ? 'borrows him from' : 'got him from'} ${from.name} for ${o.state === 'done' ? paid(s, o) : cash(o.fee)}${o.gets ? `, and ${from.name} paid ${cash(o.gets)}` : ''}.`, link: 'deals' }));
/** Three names on a Monday: men he can pay, who would come, and who help, the weakest places first or what the manager asked for. Nobody is named twice within two months. `cost` counts those who would help but are too dear. */
export function scouted(s: State, me: Seat, date: string, strong: Strength, cost = { fee: 0, wage: 0 }, /** how well men fit the profile he goes by */ by?: { name: string; of: ReadonlyMap<number, number> }): Tip[] {
  const task = s.settings.scout?.[me.id] ?? {}, mean = strong(me.club);
  const x = seasonOf(s, me.club), club = x.clubs.get(me.club)!, room = roomOf(s, me), named = new Set(me.tips.filter((t) => daysBetween(t.date, date) < 60).map((t) => t.player)), rng = createRng(`tips/${s.world.seed}/${date}/${me.id}`), found: { tip: Tip; pos: string; v: number }[] = [], used = new Set([me.sheet.base, me.sheet.form, me.sheet.formIn].flatMap((f) => slotsOf(f)));
  // how far the last man who starts in a place is behind the team
  const gaps = new Map([...used].map((pos) => { const at = club.squad.filter((q) => q.position === pos).map((q) => shownOf(q, x.players.get(q.id)!.memory)).sort((a, b) => b - a)[pos === 'CB' || pos === 'CM' ? 1 : 0]; return [pos as string, at === undefined ? 12 : mean - at] as const; })), worst = [...gaps].sort((a, b) => b[1] - a[1])[0];
  // the men you play, where you play them
  const into = slotsOf(me.sheet.formIn), mates = me.sheet.xi.flatMap((id, i) => { const q = club.squad.find((z) => z.id === id); return q ? [{ ...q, position: into[i]! }] : []; });
  const eyes = eyesOf(s, me), look = (man: Man, stances?: ReadonlyMap<number, Stance>) => {
    const { p } = man, shown = scoutLevel(s, me, man, eyes), age = ageAt(p, s.world.year), rival = placeIn(club, x, p, shown).rival, gain = shown - (rival ? shownOf(rival, x.players.get(rival.id)!.memory) : strong(me.club) - 2), luck = rng.normal(0, 1), mate = partnerIn(p, mates.filter((q) => q.id !== rival?.id));
    const fit = by?.of.get(p.id); if (by && (fit === undefined || fit < PROFILE.good)) return;
    if ((task.pos ? p.position !== task.pos : !by && !used.has(p.position)) || (task.where && (task.where === 'abroad') !== !!man.abroad) || (task.age && age > task.age) || named.has(p.id) || me.offers.some((o) => o.player === p.id && waits(o)) || !!s.contracts.get(p.id)?.loan || gain < (age <= 21 ? -5 : 0.5)) return;
    const price = priceOf(s, man, false, stances), [lo, hi] = outlook(s.world.seed, p, man.own.memory, age), more = age <= 23 ? Math.max(0, (lo + hi) / 2 - shownOf(p, man.own.memory)) : 0;
    if (gain + more < 1) return;
    if (price.price > room.money) { cost.fee++; return; }
    const mind = mindAt(s, me, man, strong);
    if (!mind.comes) return;
    if (mind.wage > room.wages) { cost.wage++; return; }
    const why = `${by ? `${fit} of 100 for “${by.name}”. ` : ''}${man.abroad ? 'He plays abroad, so I am less sure. ' : !man.club ? 'No club, so no fee. ' : ''}${gain >= 0.5 ? (rival ? `Better than ${rival.name}, I think.` : `You have no ${p.position} yet.`) : `${rival ? `Behind ${rival.name}` : 'Not good enough'} for now. ${promise(shown, shown + more, age)}`}${worst && worst[0] === p.position && worst[1] > 0 ? ' It is your weakest position.' : ''}${mate && mate.v >= 0.5 ? ` He goes well with ${mate.man.name}: ${mate.why}.` : ''}`;
    found.push({ tip: { date, player: p.id, why }, pos: p.position, v: Math.min(6, gain) + more * 0.35 + Math.max(0, Math.min(4, (gaps.get(p.position) ?? 0) * 0.5)) + (mate?.v ?? 0) * 1.5 - (price.price / Math.max(1, room.money)) * 1.5 + (fit === undefined ? 0 : (fit - PROFILE.good) / 6) + luck });
  };
  for (const y of s.seasons) for (const c of y.clubs.values()) { if (seatOf(s, c.id)) continue; const stances = stancesOf(c, y); for (const p of c.squad) look({ p, club: c, x: y, own: y.players.get(p.id)! }, stances); }
  for (const f of s.free.values()) look(f);
  const out: Tip[] = [], taken = new Set<string>();
  for (const f of found.sort((a, b) => b.v - a.v || a.tip.player - b.tip.player)) if (out.length < 3 && (task.pos || by || !taken.has(f.pos))) { taken.add(f.pos); out.push(f.tip); }
  // in the order a save gives them back
  return out.sort((a, b) => a.player - b.player);
}
/** Why he has no names, in his words */
export function noNames(s: State, me: Seat, cost: { fee: number; wage: number }): string {
  const room = roomOf(s, me), task = s.settings.scout?.[me.id], like = task?.pos || task?.age || task?.profile || task?.where ? ' of the kind you asked for' : '';
  if (cost.fee > 0 && cost.fee >= cost.wage) return `${plural_(cost.fee)} would help us${like}, ${room.money > 0 ? `but each costs more than the ${cash(room.money)} we have` : 'but we have nothing left to spend'}. Sell somebody, and I can bring names again.`;
  if (cost.wage > 0) return `${plural_(cost.wage)} would help us${like}, but they want more than the ${cash(Math.max(0, room.wages))} a month we have left for wages.`;
  return `I found nobody${like} who would help us and wants to come.`;
}
const plural_ = (n: number): string => (n === 1 ? 'One man' : `${n} men`);
export function dealsOf(s: State, me: Seat, strong: Strength): DealsView {
  const w = openNow(s) ? windowOn(s.today) : undefined, next = nextWindow(s.today), latest = me.tips.at(-1)?.date;
  return {
    ...(w && { window: { name: w.name, to: w.to, days: daysBetween(s.today, w.to) } }), next: { name: next.name, from: next.from }, buys: buyers(s).length > 0, protects: !s.settings.free, stops: !s.settings.quietScouts, offers: me.offers.filter((o) => o.state !== 'back').map((o) => viewOf(s, o)).reverse(),
    tips: me.tips.filter((t) => t.date === latest && daysBetween(t.date, s.today) < 7).flatMap((t) => { const man = manOf(s, t.player); if (!man || man.club?.id === me.club) return []; const price = priceOf(s, man, false); return [{ id: t.player, name: man.p.name, position: man.p.position, age: ageAt(man.p, s.world.year), view: viewOn(s, me, man), look: s.looks.get(t.player)!, ...(man.club && { club: man.club.id }), ...(man.abroad && { abroad: man.abroad.country }), price: price.price, wants: mindAt(s, me, man, strong).wage, why: t.why }]; }), scouted: latest, task: s.settings.scout?.[me.id] ?? {}, profiles: (s.settings.profiles?.[me.id] ?? []).map(({ id, name }) => ({ id, name })), loans: loansOf(s, me), lending: [...me.lending].flatMap((id) => { const m = manOf(s, id); return m ? [{ id, name: m.p.name }] : []; }), bids: bidsOf(s, me, strong), listed: listOf(s, me),
  };
}
/** Whether something stops time on this day besides answers: the window opens, the scouts come, or it is the last day */
export const dayOf = (date: string): 'opens' | 'last' | 'scouts' | undefined => { const w = windowOn(date); return !w ? undefined : date === w.from ? 'opens' : date === w.to ? 'last' : isMonday(date) ? 'scouts' : undefined; };
