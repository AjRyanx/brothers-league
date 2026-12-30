/** A manager who owes money: what he may still spend, what his club loses each month it goes on, and the sale he can't stop. The rules are in engine/src/world/debt.ts. What he owes goes to nobody else; points off and who was sold, everybody sees. Plan: Transfers and Seasons (v2), section 15. */
import { sponsorsOf } from './sponsors.ts';
import { canSpend, DEBT, debtStep, type DebtStep, interestOn, LEAGUE, windowOn, yearIncome } from '@bl/engine';
import { asideOf, cash, dayName, type Letter, seasonOf, type Strength, waits } from './buying.ts';
import { roomOf } from './people.ts';
import { worksOf } from './works.ts';
import type { DebtView } from './protocol.ts';
import { atStake, mustSell } from './selling.ts';
import { dockSeasons, type Deal, type Offer, type Seat, type State } from './store.ts';

const purseOf = (s: State, me: Seat) => s.purses.get(me.club)!;
export const incomeOf = (s: State, me: Seat): number => yearIncome(seasonOf(s, me.club).clubs.get(me.club)!, purseOf(s, me), roomOf(s, me).money?.budget, worksOf(s, me.id).seats, sponsorsOf(s, me));
export const stepOf = (s: State, me: Seat): DebtStep => { const { money } = purseOf(s, me); return money >= 0 ? 0 : debtStep(money, incomeOf(s, me)); };
/** What sales brought in this window, less what was spent */
function netOf(s: State, me: Seat): number {
  const w = windowOn(s.today); if (!w) return 0;
  const now = (o: Offer) => o.state === 'done' && o.answered! >= w.from;
  return me.bids.reduce((n, b) => n + (b.state === 'done' && b.answered! >= w.from ? b.fee : 0), 0) - me.offers.reduce((n, o) => n + (now(o) ? o.fee - (o.gets ?? 0) : 0), 0)
    + s.seats.filter((h) => h !== me).reduce((n, h) => n + h.offers.reduce((k, o) => k + (now(o) && o.club === me.club ? o.fee - (o.gets ?? 0) : 0), 0), 0);
}
/** The highest fee he can offer now, with what the bank lends */
export const creditFor = (s: State, me: Seat, but?: number): number => canSpend(purseOf(s, me).money, incomeOf(s, me), asideOf(me, but).money, netOf(s, me));
/** Why nobody can come at all */
export const embargo = (s: State, me: Seat, fee: boolean, men: number): string | undefined => (purseOf(s, me).money < 0 && stepOf(s, me) >= 3 && (fee || men >= DEBT.small) ? `You owe ${cash(-purseOf(s, me).money)}, so you can’t bring anybody in. Sell somebody first.` : undefined);
export const tooDear = (s: State, me: Seat, but?: number): string => { const top = creditFor(s, me, but); return stepOf(s, me) === 2 ? `You owe too much to buy without selling. Sales in this window leave ${cash(top)} for it` : top ? `You can spend ${cash(top)} at most, and that is with everything the bank lends` : 'You have nothing left for transfers, and the bank lends no more'; };

const taken = (s: State, me: Seat): number => (s.settings.docks ?? []).filter((d) => d.club === me.club && d.year === s.world.year).reduce((n, d) => n + d.points, 0);
export const debtFrom = (s: State, me: Seat): number[] => amounts(s, me);
const amounts = (s: State, me: Seat): number[] => { const y = incomeOf(s, me); return DEBT.from.map((v) => Math.round(v * y)); };
export function debtView(s: State, me: Seat): DebtView {
  const { money } = purseOf(s, me), step = stepOf(s, me), own = s.settings.debt?.[me.id];
  return { owed: Math.max(0, -money), step, from: amounts(s, me), interest: interestOn(money), points: taken(s, me), ...(own?.warned && step >= 3 && { warned: true as const }), ...(step >= 2 && { spend: creditFor(s, me) }) };
}
const RULES = ['', `Until then you pay ${Math.round(DEBT.interest * 100)}% interest a year.`, 'You can only spend on players what you earn by selling in the same window.', 'You can’t bring anybody in until you owe less.', 'You can’t bring anybody in until you owe less.'];
/** The books of a month are closed: what follows if he owes too much. First he is warned, and a month later the points go. Offers he can no longer pay are taken back. */
export function debtMonth(s: State, me: Seat): { letters: Letter[]; offers: Offer[] } {
  const all = (s.settings.debt ??= {}), had = all[me.id] ?? { step: 0 as DebtStep }, { money } = purseOf(s, me), step = stepOf(s, me), at = amounts(s, me), letters: Letter[] = [], offers: Offer[] = [], owed = cash(-money), tell = (subject: string, body: string, to = me.id, link = 'books') => letters.push({ to, subject, body, link });
  if (step === 0) { if (had.step) tell('We owe nobody anything', 'The debt is paid, and you can spend again what you have.'); delete all[me.id]; return { letters, offers }; }
  let warned = had.warned, due = had.due;
  if (step < 4) due = undefined;
  if (step >= 3) {
    if (warned && step === 4) due = true;
    for (const o of me.offers) if (waits(o)) { o.state = 'gone'; o.answered = s.today; o.text = 'We owe too much, so the offer was taken back.'; offers.push(o); }
    const most = DEBT.points[step as 3 | 4], x = seasonOf(s, me.club), round = x.results.reduce((n, r) => Math.max(n, r.round), 0), over = x.results.length >= (x.clubs.size / 2) * LEAGUE.rounds, year = s.world.year + (over ? 1 : 0), already = (s.settings.docks ?? []).filter((d) => d.club === me.club && d.year === year).reduce((n, d) => n + d.points, 0), off = most - already;
    if (warned && off > 0) {
      (s.settings.docks ??= []).push({ club: me.club, year, points: off, round: over ? 0 : round, ...(!over && x.fixtures.some((f) => f.round > LEAGUE.cut) && { late: true as const }) }); dockSeasons(s);
      const name = x.clubs.get(me.club)!.name;
      tell(`${off} points taken from us`, `We still owe ${owed}, a month after the warning. ${off} points are gone${over ? ' at the start of next season' : ''}${already ? `, ${most} in all this season` : ''}. ${step === 4 ? 'And our dearest man will be sold as soon as a window is open.' : `If it reaches ${cash(at[2]!)}, it is ${DEBT.points[4]} points in all and our dearest man is sold.`} I won’t sack you, but this has to stop.`);
      for (const h of s.seats) if (h !== me) tell(`${off} points off for ${name}`, `${me.name} owes too much. ${name} ${over ? `begin next season with ${off} points less` : `lose ${off} points`}.`, h.id, 'table');
    } else if (!warned || step > had.step) tell(step === 4 ? 'The bank has lost patience' : 'The bank is worried', `We owe ${owed}. ${RULES[step]} ${warned ? '' : `If it is still ${cash(at[1]!)} or more when the next month is over, we lose ${most} points${step === 4 ? ' and our dearest man is sold' : ''}. Sell somebody, or wait for the prize money if it comes in time.`}`.trim());
    warned = true;
  } else {
    warned = undefined;
    if (step !== had.step) tell(step < had.step ? 'We owe less than before' : step === 2 ? 'We owe a lot of money' : 'We are in debt', `We owe ${owed}. ${RULES[step]} ${step === 1 ? `From ${cash(at[0]!)} on you can only buy with money from sales.` : `From ${cash(at[1]!)} on nobody can come at all, and a month later we lose ${DEBT.points[3]} points.`}`);
  }
  all[me.id] = { step, ...(warned && { warned }), ...(due && { due }), ...(had.sold && { sold: had.sold }) };
  return { letters, offers };
}
/** Whoever owes nothing any more starts afresh: a new debt has a new warning. Says whether something changed. Looked at every morning, because prize money and sales come between two month ends. */
export function paidUp(s: State): boolean {
  let any = false; for (const me of s.seats) { const own = s.settings.debt?.[me.id]; if (own && (own.warned || own.due) && purseOf(s, me).money >= 0) { delete own.warned; delete own.due; any = true; } } return any;
}
/** Owing this much, he loses his dearest man, once in every window, until he owes less */
export function forcedSale(s: State, me: Seat, strong: Strength): { deals: Deal[]; letters: Letter[] } | undefined {
  const own = s.settings.debt?.[me.id], w = windowOn(s.today); if (!own?.due || !w || own.sold === w.from || purseOf(s, me).money >= 0 || stepOf(s, me) < 4) return undefined;
  const first = atStake(s, me)[0]; own.sold = w.from; if (!first) return undefined;
  const got = mustSell(s, me, first.p.id, s.today, strong, 'He had to be sold, because you owed too much.'); if (!got) return undefined;
  const club = s.world.clubs.find((c) => c.id === got.club)!.name, left = purseOf(s, me).money;
  return { deals: got.deals, letters: [{ to: me.id, subject: `${got.name} is sold`, link: 'deals', body: `We owed too much, so our dearest man had to go. ${club} paid ${cash(got.fee)}. ${left < 0 ? `We still owe ${cash(-left)}. ${stepOf(s, me) === 4 ? `That is still too much: when the next window opens after ${dayName(w.to)}, another one goes.` : ''}` : 'The debt is paid.'}`.trim() }] };
}
