/** When each match of a matchday kicks off. Worked out from the seed, so it needs no place in the save. Plan: Transfers and Seasons (v1), section 3. */
import { priced } from './economy.ts';
import { createRng } from '@bl/shared';
import type { Half } from '../match/types.ts';
import { LEAGUE, type Where } from './generate.ts';

/** `day`: days after the matchday's Saturday. `at`: minutes since midnight. */
export interface Slot { day: number; at: number }
/** The weekend of each matchday, counted from the first Saturday in August. The first half ends in December and the run-in begins with the new year. Plan: The Crown (v2), section 7. */
const WEEKS = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14, 15, 16, 18, 22, 23, 24, 25, 26, 28, 29, 30, 31, 33, 34, 36, 37, 38];
/** Weekends without league matches, kept for the cups: three rounds of the Open Cup, then the Continental quarter-finals and semi-finals, the Open Cup semi-finals, and the two finals */
export const CUP_WEEKS = [7, 12, 17, 27, 32, 35, 39, 40];
/** The Open Cup. Its rounds count from 101, so that they never get mixed up with the matchdays of the league. `from`: the first draw comes after this matchday, `before`: and the last one before the first round. `prize`: for winning each round, in millions. */
export const CUP = { base: 100, rounds: 5, from: 4, before: 6, weeks: [7, 12, 17, 35, 39], names: ['Last 32', 'Last 16', 'Quarter-final', 'Semi-final', 'Final'], prize: [0.3, 0.6, 1, 1.4, 2.7] };
/** The Continental Cup: two home clubs and the six Giants. Its rounds count from 201. The draw comes after matchday `from`, and never later than after matchday `before`. */
priced(CUP, { prize: [1, 2, 3, 4, 8] });
export const EURO = { base: 200, rounds: 3, from: LEAGUE.cut, before: 19, weeks: [27, 32, 40], names: ['Quarter-final', 'Semi-final', 'Final'], prize: [2, 3, 5] };
priced(EURO, { prize: [6, 9, 15] });
/** A match of one of the two cups, not of the league */
export const isCup = (round: number): boolean => round > CUP.base;
export const isEuro = (round: number): boolean => round > EURO.base;
/** Which of the two cups a round belongs to */
export const cupOf = (round: number): typeof CUP | typeof EURO => (isEuro(round) ? EURO : CUP);
export const cupName = (round: number): string => (isEuro(round) ? 'Continental Cup' : 'Open Cup');
/** The how manieth round of its cup it is, from 1 on */
export const cupStep = (round: number): number => round - cupOf(round).base;
export const isFinal = (round: number): boolean => isCup(round) && cupStep(round) === cupOf(round).rounds;
/** What winning this round is worth, in pounds */
export const cupPrize = (round: number): number => cupOf(round).prize[cupStep(round) - 1]! * 1e6;
/** What a round is called, for example in a list of matches. `short` leaves the name of the cup away. */
export const roundName = (round: number, short = false): string => (isCup(round) ? `${short ? '' : `${cupName(round)}, `}${cupOf(round).names[cupStep(round) - 1]!}` : `Matchday ${round}`);
/** Saturdays since the first one in August */
const weekOf = (round: number): number => (isCup(round) ? cupOf(round).weeks[cupStep(round) - 1]! : (WEEKS[round] ?? round + 9));
/** How far into the season a round is, league and cup together, so that they can be put in order */
export const byDate = (a: { round: number }, b: { round: number }): number => weekOf(a.round) - weekOf(b.round);
/** The Saturday a round is played on. The first is in August. */
export const dateOf = (year: number, round: number, plus = 0): string => { const d = new Date(Date.UTC(year, 7, 1)); d.setUTCDate(1 + ((6 - d.getUTCDay() + 7) % 7) + 7 * weekOf(round) + plus); return d.toISOString().slice(0, 10); };
const slot = (day: number, h: number, m = 0): Slot => ({ day, at: h * 60 + m });
const FRI = -1, SAT = 0, SUN = 1;
/** ten matches a division. Division 1 is spread over the weekend for television, most of Division 2 plays on Saturday afternoon. */
const TIMES: Record<Where, readonly Slot[]> = {
  3: [],
  1: [slot(FRI, 20), slot(SAT, 12), slot(SAT, 14), slot(SAT, 15), slot(SAT, 15), slot(SAT, 17, 30), slot(SAT, 20), slot(SUN, 12), slot(SUN, 14), slot(SUN, 16, 30)],
  2: [slot(FRI, 19, 45), slot(SAT, 12), ...Array.from({ length: 7 }, () => slot(SAT, 15)), slot(SUN, 14)],
};
/** Cup ties start three hours apart, because one can go on for that long. By round, from the last 32 on. */
const TIES: readonly (readonly Slot[])[] = [
  [slot(FRI, 20), ...[12, 12, 15, 15, 15, 15, 15, 15, 18, 18].map((h) => slot(SAT, h)), ...[12, 12, 15, 15, 18].map((h) => slot(SUN, h))],
  [slot(FRI, 20), ...[12, 15, 15, 18].map((h) => slot(SAT, h)), ...[12, 15, 18].map((h) => slot(SUN, h))],
  [slot(SAT, 15), slot(SAT, 18), slot(SUN, 15), slot(SUN, 18)],
  [slot(SAT, 17), slot(SUN, 17)],
  [slot(SAT, 17)],
];
/** European nights: under the lights, by round */
const NIGHTS: readonly (readonly Slot[])[] = [[slot(FRI, 20), slot(SAT, 17), slot(SAT, 20), slot(SUN, 20)], [slot(SAT, 20), slot(SUN, 20)], [slot(SAT, 20)]];
/** on the last matchday, and on the one before the cut, everybody plays at once, so that nobody knows more than the others */
const LAST = slot(SUN, 16);
const key = (s: Slot) => s.day * 1440 + s.at;
/** from a to b in minutes */
export const minutesBetween = (a: Slot, b: Slot): number => key(b) - key(a);

/** By home club. Nobody is treated differently: the brothers' matches get their own day and time like any other. */
export function kickoffs(seed: string, round: number, last: number, division: Where, matches: readonly { home: number }[]): Map<number, Slot> {
  if (isCup(round)) { const rng = createRng(`kickoffs/${seed}/${round}`), times = (isEuro(round) ? NIGHTS : TIES)[cupStep(round) - 1]!.slice(); for (let i = times.length - 1; i > 0; i--) { const j = rng.int(0, i); [times[i], times[j]] = [times[j]!, times[i]!]; } return new Map(matches.map((m, i) => [m.home, times[i]!])); }
  if (round === last || round === LEAGUE.cut) return new Map(matches.map((m) => [m.home, LAST]));
  const rng = createRng(`kickoffs/${seed}/${round}/${division}`), times = TIMES[division].slice();
  for (let i = times.length - 1; i > 0; i--) { const j = rng.int(0, i); [times[i], times[j]] = [times[j]!, times[i]!]; }
  return new Map(matches.map((m, i) => [m.home, times[i] ?? slot(SAT, 15)]));
}

/** The clock on the wall: minutes since kick-off, with added time and a quarter of an hour's break */
export const BREAK = 17, WHISTLE = 90 + BREAK + 3;
/** the short breaks before extra time, in the middle of it, and before the shoot-out */
const REST = [0, 0, BREAK, BREAK + 5, BREAK + 7, BREAK + 10];
/** a tie can take this long, with extra time and a shoot-out */
export const LONGEST = 120 + BREAK + 25;
/** `half`: 3 and 4 are extra time, 5 the shoot-out */
export const wallAt = (minute: number, half: Half): number => minute + REST[half]!;
/** What is played `wall` minutes after a kick-off. Undefined before it. */
export const minuteAt = (wall: number, extra = false): number | undefined => (wall < 0 ? undefined : wall <= 45 ? wall : wall < 45 + BREAK ? 45 : wall <= 90 + BREAK || !extra ? Math.min(90, wall - BREAK) : Math.max(90, Math.min(120, wall - REST[wall < 105 + REST[3]! ? 3 : 4]!)));
