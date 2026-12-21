/** When each match of a matchday kicks off. Worked out from the seed, so it needs no place in the save. Plan: Transfers and Seasons (v1), section 3. */
import { createRng } from '@bl/shared';

/** `day`: days after the matchday's Saturday. `at`: minutes since midnight. */
export interface Slot { day: number; at: number }
const slot = (day: number, h: number, m = 0): Slot => ({ day, at: h * 60 + m });
const FRI = -1, SAT = 0, SUN = 1;
/** ten matches a division. Division 1 is spread over the weekend for television, most of Division 2 plays on Saturday afternoon. */
const TIMES: Record<1 | 2, readonly Slot[]> = {
  1: [slot(FRI, 20), slot(SAT, 12), slot(SAT, 14), slot(SAT, 15), slot(SAT, 15), slot(SAT, 17, 30), slot(SAT, 20), slot(SUN, 12), slot(SUN, 14), slot(SUN, 16, 30)],
  2: [slot(FRI, 19, 45), slot(SAT, 12), ...Array.from({ length: 7 }, () => slot(SAT, 15)), slot(SUN, 14)],
};
/** on the last matchday everybody plays at once, so that nobody knows more than the others */
const LAST = slot(SUN, 16);
const key = (s: Slot) => s.day * 1440 + s.at;
/** from a to b in minutes */
export const minutesBetween = (a: Slot, b: Slot): number => key(b) - key(a);

/** By home club. Nobody is treated differently: the brothers' matches get their own day and time like any other. */
export function kickoffs(seed: string, round: number, last: number, division: 1 | 2, matches: readonly { home: number }[]): Map<number, Slot> {
  if (round === last) return new Map(matches.map((m) => [m.home, LAST]));
  const rng = createRng(`kickoffs/${seed}/${round}/${division}`), times = TIMES[division].slice();
  for (let i = times.length - 1; i > 0; i--) { const j = rng.int(0, i); [times[i], times[j]] = [times[j]!, times[i]!]; }
  return new Map(matches.map((m, i) => [m.home, times[i] ?? slot(SAT, 15)]));
}

/** The clock on the wall: minutes since kick-off, with added time and a quarter of an hour's break */
export const BREAK = 17, WHISTLE = 90 + BREAK + 3;
export const wallAt = (minute: number, half: 1 | 2): number => minute + (half === 2 ? BREAK : 0);
/** What is played `wall` minutes after a kick-off. Undefined before it. */
export const minuteAt = (wall: number): number | undefined => (wall < 0 ? undefined : wall <= 45 ? wall : wall < 45 + BREAK ? 45 : Math.min(90, wall - BREAK));
