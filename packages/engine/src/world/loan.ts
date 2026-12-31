/** Loans and swaps: what a club asks to lend a man, whom it lends, and what it takes in exchange. Pure, except `lend` and `giveBack`, which change the league they are given. Plan: Transfers and Seasons (v2), section 8. */
import type { Player } from '@bl/shared';
import { daysBetween } from './weather.ts';
import { ageAt, type Club, type World } from './generate.ts';
import { type Free, moveMan, placeIn } from './deals.ts';
import { type Contract, nice, type Stance } from './money.ts';
import type { Season } from './season.ts';

export const LOAN = {
  /** at once, each way */ most: 3, /** a club keeps at least so many men of its own */ keeps: 21, /** the fee for a whole season, as a share of his worth */ fee: 0.08, /** the shares of his wage the borrower can pay */ shares: [1, 0.75, 0.5, 0.25],
  /** chance a day that somebody asks for a man on the loan list. The club pays between these shares of the usual fee. */ asks: 0.35, low: 0.8, high: 1.1,
  /** he hardly plays when he was in fewer than this share of the matches, after so many */ rare: 0.35, after: 5, /** chance that a club calls a man back in January whom it would now start */ recall: 0.5,
  /** in a swap a club counts a man a little below what it would pay */ swap: 0.95, /** so many men each way */ men: 2,
};
/** Loans end on 30 June */
export const loanEnds = (date: string): string => `${Number(date.slice(0, 4)) + (date.slice(5) >= '06-01' ? 1 : 0)}-06-30`;
/** What a club asks: more the longer it lasts, and the wages the borrower does not pay on top */
export const loanFee = (worth: number, wage: number, share: number, date: string): number => { const year = Math.min(1, daysBetween(date, loanEnds(date)) / 330); return nice(worth * LOAN.fee * year + wage * (1 - share) * 12 * year); };
/** A club lends whoever it does not need every week */
export function lends(club: Club, x: Season, p: Player, shown: number, stance: Stance): boolean { return club.squad.length > LOAN.keeps && stance !== 'key' && stance !== 'only' && (stance === 'spare' || stance === 'rare' || placeIn(club, x, p, shown).place > 0); }
/** He plays for another club until 30 June, but not against his own */
export function lend(world: World, seasons: readonly Season[], contracts: Map<number, Contract>, man: Free, from: number, to: number, share: number, date: string, buy?: { kind: 'option' | 'obligation'; fee: number; percent?: number }): Player {
  const x = seasons.find((s) => s.clubs.has(to))!, p = moveMan(world, seasons, { p: man.p, own: { ...man.own, lent: { from, at: to } } }, to, from);
  contracts.set(p.id, { ...contracts.get(p.id)!, loan: { from, share, since: date, apps: man.own.apps, round: x.round, ...(buy && { buy }) } });
  return p;
}
export function giveBack(world: World, seasons: readonly Season[], contracts: Map<number, Contract>, man: Free): Player {
  const { loan, ...rest } = contracts.get(man.p.id)!, { lent, ...own } = man.own;
  contracts.set(man.p.id, rest);
  return moveMan(world, seasons, { p: man.p, own }, loan!.from, lent!.at);
}
/** Young enough that matches make him grow faster in summer */
export const growsBy = (p: Player, year: number): boolean => ageAt(p, year) < 25;
