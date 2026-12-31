/** What a brother offers for one of your men, and your answer. The offer stays the other one's: nothing is kept twice. Plan: Transfers and Seasons (v2), sections 4, 7 and 8. */
import { billOf, DEAL } from '@bl/engine';
import { allMen, cash, elsewhere, forced, judgeFor, type Letter, manOf, oneSided, openNow, outbid, type Strength, take } from './buying.ts';
import { noLending, paid, tooFew } from './loans.ts';
import type { Bid, Deal, Offer, Seat, State } from './store.ts';

/** Offers of the others that lie with him, the latest last */
export const askedOf = (s: State, me: Seat): { by: Seat; o: Offer }[] => s.seats.filter((h) => h !== me).flatMap((by) => by.offers.filter((o) => o.state === 'asked' && o.club === me.club).map((o) => ({ by, o }))).sort((a, b) => a.o.id - b.o.id);
/** The same as other clubs' offers, for everything that treats them alike */
export const asBid = ({ by, o }: { by: Seat; o: Offer }): Bid => ({ id: o.id, player: o.player, club: by.club, made: o.asked!, kind: o.pays ? 'clause' : o.summer ? 'free' : o.loan ? 'loan' : 'ask', ...(o.loan && { share: o.loan }), fee: o.fee, ...(o.buy && { buy: o.buy }), wage: o.wage, state: 'open', name: o.name });
/** Why he can't say yes, in his own words: what is in the other one's books is nobody's business */
export function cannot(s: State, me: Seat, by: Seat, o: Offer, strong: Strength): string | undefined {
  const man = manOf(s, o.player), give = (o.give ?? []).flatMap((id) => manOf(s, id) ?? []), purse = s.purses.get(me.club)!, extra = o.also && manOf(s, o.also.player), leave = [o.player, ...(o.also ? [o.also.player] : [])];
  if (!openNow(s)) return 'The window is closed.';
  if (man?.club?.id !== me.club || (o.also && extra?.club?.id !== me.club)) return 'He has left your club.';
  const fit = judgeFor(s, by, o, man, strong);
  if ('no' in fit) return o.give ? 'The exchange is not possible any more.' : 'He doesn’t want to go there any more.';
  if (o.loan) return noLending(s, me, man);
  const few = tooFew(s, me, leave, give), aside = me.offers.filter((q) => q.state === 'open' || q.state === 'asked');
  if (few) return few;
  if ((o.gets ?? 0) > purse.money - aside.reduce((n, q) => n + q.fee, 0)) return `You don’t have ${cash(o.gets!)} left for transfers.`;
  const comes = fit.values.reduce((n, v) => n + v.wage, 0), goes = leave.reduce((n, id) => n + s.contracts.get(id)!.wage, 0);
  if (give.length && comes > goes && billOf(man.club, s.contracts) + aside.reduce((n, q) => n + q.wage + (q.also?.wage ?? 0), 0) - goes + comes > purse.wages) return `They want ${cash(comes)} a month together. That is over your wage budget.`;
  return allMen(s, by.club) + leave.length - give.length > DEAL.squad ? `${by.name} would have more than ${DEAL.squad} men.` : oneSided(s, o.fee, o.gets ?? 0, o.give ?? [], leave);
}
/** Yes, no, or what he wants instead */
export function answerBrother(s: State, me: Seat, id: number, answer: 'yes' | 'no' | number, strong: Strength): string | { deals: Deal[]; offers: Offer[]; letters: Letter[]; text: string } {
  const all = askedOf(s, me), one = all.find((q) => q.o.id === id);
  if (!one) return 'That offer is not open any more';
  const { by, o } = one, end = (state: Offer['state'], text: string, subject: string) => { o.state = state; o.text = text; o.answered = s.today; return { deals: [], offers: [o], letters: [{ to: by.id, subject, body: text, link: 'deals' }] }; };
  if (forced(o)) return 'You can’t answer that one. You can only offer him a new contract.';
  if (answer === 'no') return { ...end('no', `${me.name} said no.`, `${me.name} keeps ${o.name}`), text: `You turned down ${by.name}.` };
  if (answer !== 'yes') {
    if (!Number.isSafeInteger(answer) || answer < 1 || answer > 1e9) return 'Name a whole amount of money';
    const with_ = o.give ? ` with ${o.give.map((q) => manOf(s, q)?.p.name).join(' and ')}` : '';
    o.named = answer;
    return { ...end('price', `${me.name} wants ${cash(answer)}${with_}${o.loan ? ' for the loan' : ''}.`, `${me.name} wants ${cash(answer)} for ${o.name}`), text: `${by.name} knows what you want.` };
  }
  const not = cannot(s, me, by, o, strong);
  if (not) return not;
  const man = manOf(s, o.player)!, others = all.filter((q) => q.o.player === o.player && q !== one).map((q) => ({ me: q.by, o: q.o })), what = `${paid(s, o)}${o.gets ? `, and you paid ${cash(o.gets)}` : ''}`, fit = judgeFor(s, by, o, man, strong);
  if ('no' in fit) return 'He doesn’t want to go there any more.';
  const third = others.length ? outbid(s, by, o, others, s.today).filter((l) => l.to !== me.id) : elsewhere(s, [me, by], o, by, me), got = take(s, by, o, man, fit, s.today, strong);
  return { deals: got.deals, offers: [o, ...others.map((q) => q.o)], letters: [{ to: by.id, subject: got.subject, body: got.text, link: `player/${o.player}` }, ...third], text: o.loan ? `${o.name} plays for ${by.name} until 30 June.` : `${o.name} joins ${by.name} for ${what}.` };
}
/** He has signed a new contract, so whoever paid his clause or wanted him for free gets nothing */
export function staysHere(s: State, me: Seat, id: number): { offers: Offer[]; letters: Letter[] } {
  const all = askedOf(s, me).filter((q) => q.o.player === id && forced(q.o));
  for (const { o } of all) { o.state = 'wage'; o.answered = s.today; o.text = `${me.name} offered him a new contract, and he stays.`; }
  return { offers: all.map((q) => q.o), letters: all.map(({ by, o }) => ({ to: by.id, subject: `${o.name} stays with ${me.name}`, body: o.text!, link: 'deals' })) };
}
