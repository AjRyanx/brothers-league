/** What a club builds: more seats, stand by stand, and a better academy. Pure. Plan: the main plan, "Youth Academy" and "Stadium Building", with prices that fit `INCOME`. */
import { priced } from './economy.ts';
import { createRng } from '@bl/shared';
import { LEAGUE, type Where } from './generate.ts';

export const SIDES = ['N', 'E', 'S', 'W'] as const;
export type StandSide = (typeof SIDES)[number];
export type Project = StandSide | 'academy';
export const SIDE_NAME: Record<StandSide, string> = { N: 'Main stand', E: 'East stand', S: 'South stand', W: 'West stand' };
export const WORKS = {
  /** seats a stand gains, by its level now, and the highest level and ground there is */ seats: { 1: 2500, 2: 4000, 3: 6000 } as Record<number, number>, top: 4, most: 60_000,
  /** for one more seat. With an ordinary season it comes back in about five years. */ seat: 800, months: 10, /** of the stand, while they build */ closed: 0.5,
  /** share of the new seats that are sold, in first place, and less for each place below. People come for success. */ sold: 0.96, less: 0.04,
  /** the academy: to levels 2, 3, 4 and 5, how long it takes (what is ordered in July is ready for next July), and what each level above the first costs in a year */ academy: [3e6, 4e6, 5.5e6, 7.5e6], opens: 11, upkeep: 150_000,
  /** what a level adds to the best each youngster can reach. The youth coach comes on top. */ lift: 1, /** and how likely a level makes one of them a rare talent, with so much more */ rare: 0.03, gem: 6,
  /** share of these prices in Division 2, where everything earns less */ second: 0.15,
};
priced(WORKS, { seat: 3500, academy: [9e6, 12e6, 16.5e6, 22.5e6], upkeep: 600_000 });
/** What it has built. `seats`: added to what the ground had. `built`: levels added to each stand. `now`: what is being built. */
export interface Works { academy: number; seats: number; built: Partial<Record<StandSide, number>>; now: { what: Project; began: string; ends: string; cost: number; seats?: number }[] }
export const noWorks = (): Works => ({ academy: 1, seats: 0, built: {}, now: [] });
const scale = (division: Where, v: number): number => (division === 2 ? Math.round((v * WORKS.second) / 10_000) * 10_000 : v);
export const academyCost = (division: Where, level: number): number | undefined => { const v = WORKS.academy[level - 1]; return v === undefined ? undefined : scale(division, v); };
export const academyUpkeep = (division: Where, level: number): number => scale(division, WORKS.upkeep * (level - 1));
export const standCost = (division: Where, seats: number): number => scale(division, seats * WORKS.seat);
/** The seats nobody can use now */
export const closedSeats = (w: Works, capacity: number): number => (w.now.some((n) => n.what !== 'academy') ? Math.round((capacity / 4) * WORKS.closed / 100) * 100 : 0);
/** Share of the added seats that are sold */
export const fills = (place: number): number => WORKS.sold - WORKS.less * (Math.min(LEAGUE.clubs, place) - 1);
export function monthsLater(date: string, months: number): string { const [y, m, d] = date.split('-').map(Number) as [number, number, number], n = m - 1 + months, year = y + Math.floor(n / 12), month = (n % 12) + 1, last = new Date(Date.UTC(year, month, 0)).getUTCDate(); return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`; }
/** Points an academy adds to the best this youngster can reach. Its own draw, so an academy of level 1 changes nothing. */
export const schooled = (seed: string, id: number, level: number): number => (level <= 1 ? 0 : (level - 1) * WORKS.lift + (createRng(`talent/${seed}/${id}`).next() < (level - 1) * WORKS.rare ? WORKS.gem : 0));
