/** What it costs to owe money. Pure. Nobody is ever sacked: the penalties hit the club. Plan: Transfers and Seasons (v2), section 15. */
import type { Club } from './generate.ts';
import { INCOME, monthOf, type Purse } from './money.ts';

/** 0: nothing owed. 1: interest. 2: no buying without selling. 3: no buying, and points off. 4: more points off, and the dearest man is sold. */
export type DebtStep = 0 | 1 | 2 | 3 | 4;
export const DEBT = {
  /** a year */ interest: 0.06, /** where steps 2, 3 and 4 begin, as a share of what comes in in a year without prize money */ from: [0.25, 0.5, 0.8] as const, /** the bank lends no more than this for a transfer */ most: 1,
  /** points off in a season, all together, at steps 3 and 4 */ points: { 3: 3, 4: 9 } as const, /** a club this small may still take men without a club */ small: 20,
};
/** What usually comes in in a year: tickets, TV and sponsors, without prizes */
export function yearIncome(club: Pick<Club, 'division' | 'capacity'>, purse: Purse, staff: number = INCOME.staff[club.division], seats = 0, sponsors?: number): number {
  const m = monthOf(club, purse, 0, 1, 8, staff, { seats, closed: 0 }, sponsors); return (m.tv + m.sponsors) * 12 + m.tickets * 14;
}
export const debtStep = (money: number, income: number): DebtStep => (money >= 0 ? 0 : ((1 + DEBT.from.filter((v) => -money >= v * income).length) as DebtStep));
/** One month's */
export const interestOn = (money: number): number => (money < 0 ? Math.round((-money * DEBT.interest) / 12) : 0);
/** What he can still offer. `aside`: promised already. `net`: brought in by sales in this window, less what was spent. */
export function canSpend(money: number, income: number, aside: number, net: number): number {
  const step = debtStep(money, income);
  return step >= 3 ? 0 : step === 2 ? Math.max(0, Math.min(net, money + income * DEBT.most) - aside) : Math.max(0, Math.round(money + income * DEBT.most) - aside);
}
