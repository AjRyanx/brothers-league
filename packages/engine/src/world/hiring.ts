/** The staff market: who is free, what he asks, what it costs to let somebody go, and the staff budget. Pure, and always the same from the league's seed, so loading a save again changes no answer. Plan: Staff (v1), sections 6 and 7. */
import { priced } from './economy.ts';
import { createRng } from '@bl/shared';
import type { PresetId } from '../tactics/presets.ts';
import type { World } from './generate.ts';
import { STAFF } from './opinion.ts';
import { before, believes, cast, homeClubs, isCoach, type StaffJob, JOBS, named, PEOPLE, type Person, renownOf, staffWage, WANTED } from './people.ts';

export const HIRING = {
  /** the staff budget of a year, and what the owner adds after a good season */ budget: 2.22e6, title: 500e3, half: 200e3, cup: 300e3,
  /** of a year's budget, the most that is carried into the next */ keeps: 0.5,
  /** what somebody asks, against what such people earn: by the length of the contract */ years: { 1: 1.1, 2: 1, 3: 0.95 } as Record<number, number>,
  /** the club plays his football, or the opposite; it stands high or low; somebody he knows works there */ mine: 0.92, against: 1.15, high: 0.95, low: 1.1, friend: 0.95,
  /** he may take this much less than he asks */ slack: 0.12,
  /** nobody can be paid less, or more */ least: 40e3, most: 2e6,
  /** the months somebody stays on the market before he finds work elsewhere */ stays: [2, 6] as const,
};
priced(HIRING, { budget: 11.1e6, title: 2.5e6, half: 1e6, cup: 1.5e6, least: 200e3, most: 10e6 });
/** Somebody without a club. `id` is his for as long as the league lasts. */
export interface Freed extends Omit<Person, 'firm'> { id: number; key: string; /** the last month he is there, as 2027-03 */ until: string; /** managers he has worked for: he does not go back */ was?: number[]; /** managers who offered too little: now he takes no less than he asks */ firm?: number[] }
export interface Market { month: string; next: number; people: Freed[] }

const round5 = (v: number): number => Math.round(v / 5000) * 5000;
export const monthAfter = (m: string, by = 1): string => { const [y, k] = m.split('-').map(Number) as [number, number], n = y * 12 + k - 1 + by; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`; };
/** The months of this budget year that are not in the books yet: this one and those until June */
export const monthsLeft = (date: string): number => ((18 - Number(date.slice(5, 7))) % 12) + 1;
/** The last day of a contract over so many seasons, the one that is running included */
export const staffEnds = (date: string, years: number): string => `${Number(date.slice(0, 4)) + (date.slice(5) >= '07-01' ? 1 : 0) + years - 1}-06-30`;
/** What he gets when he is sent away: the wages left in his contract, at most those of a year */
export function payOff(p: Pick<Person, 'wage' | 'ends'>, date: string): number {
  const left = (Number(p.ends.slice(0, 4)) - Number(date.slice(0, 4))) * 12 + Number(p.ends.slice(5, 7)) - Number(date.slice(5, 7)) + 1;
  return Math.round((p.wage * Math.max(0, Math.min(12, left))) / 12);
}
export function freePerson(world: Pick<World, 'seed' | 'year' | 'clubs'>, id: number, job: StaffJob, month: string, taken: Set<string>): Freed {
  const key = `${world.seed}/free/${id}`, { g, age, nationality } = cast(key), rng = createRng(`person/${key}`), quality = Math.max(0, Math.min(1, rng.normal(PEOPLE.ordinary, PEOPLE.spread))), renown = renownOf(quality, rng);
  return { id, key, job, name: named(rng, g, nationality, taken), g, nationality, born: world.year - age, quality, renown, style: rng.pick(WANTED), wage: staffWage(job, renown), ends: '', past: before(rng, 0, homeClubs(world), age), until: monthAfter(month, rng.int(...HIRING.stays)), ...((job === 'scout' || job === 'analyst') && { blind: rng.pick(STAFF.blind[job]) }) };
}
/** So many of each are free, 20 in all */
const FREE: Record<StaffJob, number> = { assistant: 2, attack: 3, defence: 3, keepers: 2, physio: 2, scout: 3, analyst: 3, youth: 2, head: 2 };
/** The market of a month: some have found work elsewhere, others are new. It changes `m`. */
export function stockMarket(m: Market, world: Pick<World, 'seed' | 'year' | 'clubs'>, month: string, taken: Set<string>): void {
  m.people = m.people.filter((p) => p.until >= month); m.month = month; for (const p of m.people) taken.add(p.name);
  for (const job of JOBS) for (let n = m.people.filter((p) => p.job === job).length; n < FREE[job]; n++) m.people.push(freePerson(world, m.next++, job, month, taken));
}
/** What a club looks like to somebody who could work there */
export interface Employer { seat: number; style: PresetId; /** 0 at the top of the table to 1 at the bottom. None before there is a table that says something. */ place?: number; staff: readonly Pick<Person, 'name' | 'past' | 'job'>[] }
export type Pull = 'style' | 'against' | 'high' | 'low' | 'friend';
/** What he asks in a year, for so many years, and why it is more or less than usual */
export function asks(p: Omit<Person, 'firm'>, at: Employer, years: number, had?: number): { wage: number; pulls: Pull[]; friend?: string } {
  const fits = isCoach(p.job) ? believes(p.style, at.style) : 0, friend = at.staff.find((q) => q.name !== p.name && q.job !== p.job && q.past.some((c) => p.past.some((d) => d.club === c.club)));
  const pulls: Pull[] = [...(fits === 1 ? ['style' as const] : fits === -1 ? ['against' as const] : []), ...(at.place === undefined ? [] : at.place < 0.25 ? ['high' as const] : at.place > 0.75 ? ['low' as const] : []), ...(friend && had === undefined ? ['friend' as const] : [])];
  const by: Record<Pull, number> = { style: HIRING.mine, against: HIRING.against, high: HIRING.high, low: HIRING.low, friend: HIRING.friend };
  // who works for you already never asks for less than he has
  return { wage: Math.max(had ?? 0, round5(staffWage(p.job, p.renown) * pulls.reduce((a, k) => a * by[k], 1) * (HIRING.years[years] ?? 1))), pulls, ...(friend && pulls.includes('friend') && { friend: friend.name }) };
}
/** The least he takes. He does not say so. */
export const takes = (seed: string, who: string, seat: number, wage: number, firm = false, had = 0): number => (firm ? wage : Math.max(had, round5(wage * (1 - createRng(`takes/${seed}/${who}/${seat}`).next() * HIRING.slack))));
/** The staff budget of the next season */
export const nextStaffBudget = (division: number, place: number, clubs: number, cup: boolean): number => HIRING.budget + (division !== 1 ? 0 : place === 1 ? HIRING.title : place <= clubs / 2 ? HIRING.half : 0) + (cup ? HIRING.cup : 0);
/** What is left goes on, up to half a year's budget. A debt goes on too. */
export const carried = (left: number, budget: number): number => Math.min(left, budget * HIRING.keeps);

