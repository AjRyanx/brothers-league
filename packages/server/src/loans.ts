/** Loans and swaps: whom he can borrow, who comes for his men, how they do there, and what a club gives for a man in exchange. Like buying.ts it changes the league it is given. Plan: Transfers and Seasons (v2), section 8. */
import { ageAt, billOf, clubSees, DEAL, daysBetween, giveBack, growsBy, KEEP, lend, lends, LOAN, loanEnds, loanFee, mindOf, nice, placeIn, shownOf, stancesOf, wageFor, willPay } from '@bl/engine';
import { createRng } from '@bl/shared';
import { allMen, arrive, BROTHERS, cash, dayName, gotFrom, justMoved, type Letter, type Man, manOf, openNow, priceOf, seasonOf, seatOf, type Strength, thought, waits } from './buying.ts';
import { eyesOf, levelFor } from './staff.ts';
import type { LoanBuy, LoanView, SwapMan } from './protocol.ts';
import { going, needed } from './selling.ts';
import type { Bid, Deal, Offer, Seat, State } from './store.ts';

const nameOf = (s: State, id: number): string => s.world.clubs.find((c) => c.id === id)!.name;
/** Men on loan, by whose they are */
export const lentBy = (s: State, club: number): Man[] => [...s.contracts].filter(([, c]) => c.loan?.from === club).map(([id]) => manOf(s, id)!).sort((a, b) => a.p.id - b.p.id);
const borrowed = (s: State, club: number): Man[] => seasonOf(s, club).clubs.get(club)!.squad.filter((p) => s.contracts.get(p.id)!.loan).map((p) => manOf(s, p.id)!);
const until = (s: State): string => loanEnds(s.today);
/** What he did since the loan began */
function doing(s: State, man: Man): { apps: number; of: number } { const { loan } = s.contracts.get(man.p.id)!, x = man.x!, of = x.results.filter((r) => r.round > loan!.round && (r.home === man.club!.id || r.away === man.club!.id)).length; return { apps: man.own.apps - loan!.apps, of }; }
/** The club lends him out, as things are */
export function toLend(s: State, man: Man, stances?: Parameters<typeof priceOf>[3]): boolean {
  const { p, club, x, own } = man, c = s.contracts.get(p.id);
  return !!club && !!x && !!c && !c.loan && !c.next && c.ends > until(s) && !s.seats.some((h) => h.club === club.id) && lends(club, x, p, shownOf(p, own.memory), (stances ?? stancesOf(club, x)).get(p.id));
}
const worthOf = (s: State, man: Man): number => priceOf(s, man, true).price;
/** What the club asks for him, by the share of his wage you pay */
export const askLoan = (s: State, man: Man, share: number): number => { const c = s.contracts.get(man.p.id)!; return loanFee(man.club && s.seats.some((h) => h.club === man.club!.id) ? worthOf(s, man) : priceOf(s, man, false).price, c.wage, share, s.today); };
/** Why he can't be borrowed */
export function noLoan(s: State, me: Seat, man: Man, but?: number): string | undefined {
  if (!man.club) return 'He has no club.';
  if (!openNow(s)) return 'The window is closed.';
  if (borrowed(s, me.club).length + me.offers.filter((o) => waits(o) && o.loan && o.player !== but).length >= LOAN.most) return `You can borrow ${LOAN.most} men at most.`;
  const owner = seatOf(s, man.club.id), c = s.contracts.get(man.p.id)!;
  // a brother decides himself, but no two of them may lend each other a whole team
  if (owner) return c.loan || c.next ? 'He can’t be lent now.' : c.ends <= until(s) ? 'His contract ends in summer, so he can’t be lent.' : lentBy(s, owner.club).length >= LOAN.most ? `${owner.name} has ${LOAN.most} men out on loan. That is the most.` : !s.settings.free && between(s, me, owner) >= BROTHERS.loans ? `There is a loan between you and ${owner.name} already. Two brothers can have one at a time.` : undefined;
  if (!toLend(s, man)) return s.contracts.get(man.p.id)!.ends <= until(s) ? 'His contract ends in summer, so his club won’t lend him.' : `${man.club.name} need him themselves.`;
  return undefined;
}
/** Loans between two brothers now, either way */
export const between = (s: State, a: Seat, b: Seat): number => [...lentBy(s, a.club).filter((m) => m.club!.id === b.club), ...lentBy(s, b.club).filter((m) => m.club!.id === a.club)].length;
export function loanForm(s: State, me: Seat, man: Man): { closed?: string; ends: string; terms: { share: number; fee: number; wage: number }[] } {
  const wage = s.contracts.get(man.p.id)?.wage ?? 0, closed = noLoan(s, me, man, man.p.id);
  return { ...(closed && { closed }), ends: until(s), terms: closed ? [] : LOAN.shares.map((share) => ({ share, fee: askLoan(s, man, share), wage: Math.round(wage * share) })) };
}
/** The club has said yes: he comes until 30 June */
export function borrow(s: State, me: Seat, o: Offer, man: Man, date: string): Deal {
  const mine = s.purses.get(me.club)!, theirs = s.purses.get(man.club!.id)!, { own, x } = man, from = man.club!.id;
  s.purses.set(me.club, { ...mine, money: mine.money - o.fee }); s.purses.set(from, { ...theirs, money: theirs.money + o.fee });
  const p = lend(s.world, s.seasons, s.contracts, { p: man.p, own }, from, me.club, o.loan!, date, o.buy);
  return { p, from, x, own, to: me.club, fee: o.fee, date };
}
/** Complete a previously agreed loan purchase while the player is at the borrowing club. */
function purchaseLoan(s: State, man: Man, date: string, buy: LoanBuy): Deal {
  const contract = s.contracts.get(man.p.id)!, loan = contract.loan!, from = loan.from, at = man.club!.id, buyer = s.purses.get(at)!, seller = s.purses.get(from)!;
  s.purses.set(at, { ...buyer, money: buyer.money - buy.fee }); s.purses.set(from, { ...seller, money: seller.money + buy.fee });
  const { loan: _loan, ...permanent } = contract; s.contracts.set(man.p.id, permanent);
  return { p: man.p, from, x: seasonOf(s, from), own: man.own, to: at, fee: buy.fee, date };
}
/** Exercise the buyer's optional purchase clause. */
export function buyLoan(s: State, me: Seat, id: number): string | { deals: Deal[]; text: string } {
  const man = manOf(s, id), buy = s.contracts.get(id)?.loan?.buy;
  if (!man || man.club?.id !== me.club) return 'He is not on loan to your club';
  if (!buy || buy.kind !== 'option') return 'There is no optional purchase clause for him';
  const deal = purchaseLoan(s, man, s.today, buy);
  return { deals: [deal], text: `You have bought ${man.p.name} for ${cash(buy.fee)}.` };
}
/* ---- lending ---- */
/** Why he can't go on loan */
export function noLending(s: State, me: Seat, man: Man): string | undefined {
  const c = s.contracts.get(man.p.id)!;
  return going(s, man.p.id) ?? justMoved(s, man.p.id) ?? needed(s, me, man.p) ?? (c.ends <= until(s) ? 'His contract ends in summer. Sign a new one with him first.' : lentBy(s, me.club).length >= LOAN.most ? `You have ${LOAN.most} men out on loan. That is the most.` : undefined);
}
/** On the loan list, or off it */
export function lending(s: State, me: Seat, id: number, on: boolean): string | undefined {
  const man = manOf(s, id);
  if (man?.club?.id !== me.club) return 'He doesn’t play for you';
  if (!on) { me.lending.delete(id); return undefined; }
  const not = noLending(s, me, man);
  if (not) return not;
  me.lending = new Set([...me.lending, id].sort((a, b) => a - b));
  return undefined;
}
/** Who would borrow him and really use him, the club where he would play against the strongest first */
export function borrowers(s: State, me: Seat, man: Man, strong: Strength): { club: number; fee: number; share: number; wage: number }[] {
  const { p, own } = man, age = ageAt(p, s.world.year), wage = s.contracts.get(p.id)!.wage, out: { club: number; fee: number; share: number; wage: number }[] = [];
  for (const x of s.seasons) for (const club of x.clubs.values()) {
    if (seatOf(s, club.id) || placeIn(club, x, p, clubSees(s.world.seed, club.id, p, own, age, man.club)).place > 0) continue;
    if (!mindOf({ place: 0, age, usual: wage, mine: strong(club.id), his: strong(me.club), seed: s.world.seed, id: p.id }).comes) continue;
    const purse = s.purses.get(club.id)!, room = purse.wages - billOf(club, s.contracts), share = LOAN.shares.find((q) => wage * q <= room);
    if (share === undefined) continue;
    const fee = nice(loanFee(worthOf(s, man), 0, 1, s.today) * (LOAN.low + createRng(`borrows/${s.world.seed}/${s.world.year}/${club.id}/${p.id}`).next() * (LOAN.high - LOAN.low)));
    if (fee <= purse.money) out.push({ club: club.id, fee, share, wage: Math.round(wage * share) });
  }
  return out.sort((a, b) => strong(b.club) - strong(a.club) || a.club - b.club);
}
/** He goes to the club that asked */
export function sendOut(s: State, me: Seat, b: Bid, man: Man, date: string): Deal {
  const mine = s.purses.get(me.club)!, theirs = s.purses.get(b.club)!, { own, x } = man;
  s.purses.set(me.club, { ...mine, money: mine.money + b.fee }); s.purses.set(b.club, { ...theirs, money: theirs.money - b.fee });
  const p = lend(s.world, s.seasons, s.contracts, { p: man.p, own }, me.club, b.club, b.share!, date); arrive(s, b.player, date);
  me.lending.delete(b.player); me.listed.delete(b.player); b.state = 'done'; b.answered = date;
  return { p, from: me.club, x, own, to: b.club, fee: b.fee, date };
}
function home(s: State, man: Man, date: string): Deal { const { own, x } = man, from = man.club!.id, to = s.contracts.get(man.p.id)!.loan!.from; return { p: giveBack(s.world, s.seasons, s.contracts, { p: man.p, own }), from, x, own, to, fee: 0, date }; }
const january = (s: State): boolean => openNow(s) && s.today.slice(5, 7) === '01';
/** In January the owner can call him back */
export function recall(s: State, me: Seat, id: number): string | { deals: Deal[]; text: string; letters: Letter[] } {
  const man = manOf(s, id), loan = s.contracts.get(id)?.loan;
  if (!man || loan?.from !== me.club) return 'He is not out on loan';
  if (loan.buy?.kind === 'obligation') return 'He cannot be recalled: the loan includes an agreed purchase obligation';
  if (!january(s)) return 'You can call him back in the January window only';
  const at = seatOf(s, man.club!.id);
  return { deals: [home(s, man, s.today)], text: `${man.p.name} is back.`, letters: at ? [{ to: at.id, subject: `${me.name} calls ${man.p.name} back`, body: 'In January the owner of a man on loan can do that.', link: 'deals' }] : [] };
}
/** Something about loans can happen on this morning */
export const loansDue = (s: State, date: string): boolean => date.slice(8) === '01' && [...s.contracts.values()].some((c) => c.loan && (!!seatOf(s, c.loan.from) || date.slice(5) === '07-01' || date.slice(5) === '01-01'));
/** The first of a month: who hardly plays. January: a club may want its man back. July: everybody goes home. */
export function loansOn(s: State, date: string): { deals: Deal[]; letters: Letter[] } {
  const out: { deals: Deal[]; letters: Letter[] } = { deals: [], letters: [] }, day = date.slice(5);
  if (!loansDue(s, date)) return out;
  for (const id of [...s.contracts].filter(([, c]) => c.loan).map(([id]) => id).sort((a, b) => a - b)) {
    const man = manOf(s, id)!, { loan } = s.contracts.get(id)!, { p } = man, at = man.club!, owner = seatOf(s, loan!.from), here = seatOf(s, at.id), { apps, of } = doing(s, man), tell = (to: Seat | undefined, subject: string, body: string, link = 'deals') => { if (to) out.letters.push({ to: to.id, subject, body, link }); };
    if (day === '07-01') {
      if (loan!.buy?.kind === 'obligation') {
        const deal = purchaseLoan(s, man, date, loan!.buy); out.deals.push(deal);
        tell(owner, `${p.name} has been bought`, `${at.name} have completed the agreed purchase for ${cash(loan!.buy.fee)}.`, `player/${p.id}`);
        tell(here, `${p.name} has joined permanently`, `His loan purchase is complete. The fee was ${cash(loan!.buy.fee)}.`, `player/${p.id}`);
      } else {
        out.deals.push(home(s, man, date));
        tell(owner, `${p.name} is back`, `He played ${apps} of ${of} matches for ${at.name}.${growsBy(p, s.world.year) ? (man.own.apps >= 15 ? ' All that football helps him grow this summer.' : man.own.apps < 5 ? ' He has hardly played, so he grows less this summer.' : '') : ''}`, `player/${p.id}`);
        tell(here, `${p.name} has gone home`, `His loan is over, and he is back at ${nameOf(s, loan!.from)}.`);
      }
    } else if (!owner && day === '01-01') {
      if (loan!.buy?.kind === 'obligation') continue;
      const y = seasonOf(s, loan!.from), club = y.clubs.get(loan!.from)!;
      if (placeIn(club, y, p, shownOf(p, man.own.memory)).place > 0 || createRng(`recall/${s.world.seed}/${date}/${p.id}`).next() >= LOAN.recall) continue;
      out.deals.push(home(s, man, date)); tell(here, `${club.name} call ${p.name} back`, 'They need him themselves now. In January the owner of a man on loan can do that.');
    } else if (owner && of >= LOAN.after && apps < of * LOAN.rare) tell(owner, `${p.name} hardly plays`, `${apps ? `Only ${apps}` : 'None'} of ${of} matches for ${at.name}. ${date < `${s.world.year + 1}-01-02` && date > `${s.world.year}-08-15` ? 'You can call him back in January.' : 'He comes back on 1 July.'}`);
  }
  return out;
}
/** Who is out on loan, and who is here on loan */
export function loansOf(s: State, me: Seat): LoanView[] {
  return [...lentBy(s, me.club), ...borrowed(s, me.club)].map((man) => { const { p, own, club } = man, c = s.contracts.get(p.id)!, l = c.loan!, mine = l.from === me.club, { apps, of } = doing(s, man); return { id: p.id, name: p.name, look: s.looks.get(p.id)!, position: p.position, age: ageAt(p, s.world.year), ...levelFor(s, me, man), mine, club: mine ? club!.id : l.from, since: l.since, until: until(s), pays: mine ? c.wage - Math.round(c.wage * l.share) : Math.round(c.wage * l.share), apps, of, goals: own.goals, rating: own.apps ? Math.round((own.ratings / own.apps) * 100) / 100 : 0, ...(l.buy && { buy: l.buy }), back: mine && january(s) }; });
}
/* ---- swaps ---- */
/** What a club gives for one of his men, or why it does not take him. `without`: men who would leave that club in the same deal. */
export function swapFor(s: State, me: Seat, id: number, at: number, without: readonly number[], strong: Strength): { value: number; wage: number } | string {
  const man = manOf(s, id), x = seasonOf(s, at), club = x.clubs.get(at)!;
  if (!man || man.club?.id !== me.club) return 'He doesn’t play for you.';
  const not = going(s, id) ?? justMoved(s, id);
  if (not) return not;
  const { p, own } = man, age = ageAt(p, s.world.year), shown = seatOf(s, at) ? thought(s, man) : clubSees(s.world.seed, at, p, own, age, man.club), { place } = placeIn({ ...club, squad: club.squad.filter((q) => !without.includes(q.id)) }, x, p, shown);
  if (!seatOf(s, at) && (place === 2 || (place === 1 && age > 23))) return 'They don’t need him.';
  const mind = mindOf({ place, age, usual: wageFor(thought(s, man), age), mine: strong(at), his: strong(me.club), seed: s.world.seed, id });
  if (!mind.comes) return 'He doesn’t want to go there.';
  const brother = seatOf(s, at);
  if (brother && gotFrom(s, me, brother, id)) return `You have only just got him from ${brother.name}. Between brothers nobody goes back within a year.`;
  // a brother sees what he is worth, and decides
  if (seatOf(s, at)) return { value: worthOf(s, man), wage: mind.wage };
  // the same limit as for a sale: no quick profit
  const came = me.offers.findLast((o) => o.player === id && o.state === 'done' && !o.loan), most = came && daysBetween(came.answered!, s.today) < 365 ? came.fee * KEEP.resale : Infinity;
  return { value: nice(Math.min(most, willPay(worthOf(s, man), place, s.world.seed, s.world.year, at, id)) * LOAN.swap), wage: mind.wage };
}
/** His men and what this club gives for each */
export function swapMen(s: State, me: Seat, man: Man, strong: Strength): SwapMan[] {
  const eyes = eyesOf(s, me);
  return seasonOf(s, me.club).clubs.get(me.club)!.squad.map((p): SwapMan => { const got = swapFor(s, me, p.id, man.club!.id, [man.p.id], strong), taken = me.offers.some((o) => waits(o) && o.player !== man.p.id && o.give?.includes(p.id)); return { id: p.id, name: p.name, position: p.position, ...levelFor(s, me, manOf(s, p.id)!, eyes), ...(taken ? { not: 'He is part of another offer.' } : typeof got === 'string' ? { not: got } : { value: got.value, frees: s.contracts.get(p.id)!.wage }) }; }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.id - b.id);
}
/** Whether enough men are left after a swap */
export function tooFew(s: State, me: Seat, give: readonly number[], get: readonly Man[]): string | undefined {
  const squad = seasonOf(s, me.club).clubs.get(me.club)!.squad.filter((p) => !give.includes(p.id)), all = [...squad, ...get.map((m) => m.p)];
  return all.length < KEEP.men ? `You need at least ${KEEP.men} men.` : all.filter((p) => p.position === 'GK').length < KEEP.keepers ? `You need at least ${KEEP.keepers} goalkeepers.` : get.length > give.length && allMen(s, me.club) - give.length + get.length > DEAL.squad ? `You would have more than ${DEAL.squad} men.` : undefined;
}
/** For the letter: "3m and Tom Hill" */
export const paid = (s: State, o: Offer): string => [...(o.fee ? [cash(o.fee)] : []), ...(o.give ?? []).map((id) => manOf(s, id)?.p.name ?? '')].join(' and ') || 'nothing';
export const loanText = (s: State, id: number, mine: number): string | undefined => { const l = s.contracts.get(id)?.loan; return l && (l.from === mine ? `He is out on loan until ${dayName(until(s))}.` : `He is on loan from ${nameOf(s, l.from)} until ${dayName(until(s))}.`); };
