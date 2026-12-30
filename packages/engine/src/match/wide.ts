/** What a wide man does without the ball. Pure sums: the match asks, and what happens is still decided on the pitch. Plan: Wing Play 4.3.
 *  Everything is seen from his own side: X runs from his goal (0) to theirs (105), Y across the pitch. His manager decides his place. He only leaves it for a few seconds, and only while his team has the ball. */
import type { Habits } from './roles.ts';

/** `wait`: his place. `feet`: comes for it on the touchline. `between`: between their midfield and their defence. `behind`: beside the shoulder of the full-back, ready to go. `far`: the ball is on the other wing, and he comes in to the far post. `edge`: just outside the box, for a ball pulled back. */
export type WideKind = 'wait' | 'feet' | 'between' | 'behind' | 'far' | 'edge';
export interface Offer { kind: WideKind; x: number; y: number; /** seconds it still counts */ left: number }
export interface WideSight {
  /** his place, by role and tactics */ x: number; y: number; bx: number; by: number;
  /** 1: he plays on the side where Y is high */ side: 1 | -1;
  /** where offside begins */ line: number;
  foes: readonly { x: number; y: number }[];
  habits: Pick<Habits, 'runs' | 'far' | 'short' | 'killer' | 'wide' | 'late'>;
  /** how well he reads the game, how quick he is, and what is left in his legs, each about 0 to 1 */ reads: number; quick: number; legs: number;
  /** the man on the ball has time to look up */ free: boolean;
  /** his team has just won it */ broke: boolean;
  aim: 'near' | 'far' | 'any';
  /** he may go into the box and behind them. A man whose job ends in front of it stays in front of it. */ box: boolean;
}
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** the ball is on the other wing */
export const across = (by: number, side: 1 | -1): boolean => (by - 34) * side < -8;
/** What he does next. `luck` (0 to 1) is asked once for each choice: a man who reads the game badly often picks a worse one. */
export function nextOffer(s: WideSight, luck: () => number): Offer {
  const h = s.habits, guess = 0.45 - 0.3 * s.reads, tired = cl(0.75 - s.legs, 0, 0.7), inner = h.wide < 0.7;
  let best = undefined as Offer | undefined, worth = -99;
  const add = (kind: WideKind, x: number, y: number, left: number, v: number) => { v += (luck() - 0.5) * 2 * guess; if (v > worth) { worth = v; best = { kind, x, y, left }; } };
  const room = (x: number, y: number) => s.foes.reduce((a, z) => Math.min(a, Math.hypot(z.x - x, z.y - y)), 12);
  if (across(s.by, s.side) && s.bx > 58) {
    const near = cl((s.bx - 60) / 12, 0, 1);
    add('wait', s.x, s.y, 1.5, 0.45 - 0.35 * near);
    // level with their last man, and in at the post once the ball is out wide there
    if (s.box) add('far', s.bx > 74 ? 97 : s.line - 0.5, 34 + s.side * (s.bx > 74 ? 6 : 9), 2, 0.32 + 0.5 * near + h.far + 0.15 * s.reads - tired * 0.8 + (s.aim === 'far' ? 0.25 : s.aim === 'near' ? -0.15 : 0));
    add('edge', cl(s.bx - 8, 70, 87), 34 + s.side * 11, 2, 0.12 + 0.2 * near + 0.45 * h.killer);
    return best!;
  }
  // who is to arrive in the box has his place there once the ball is up
  add('wait', s.x, s.y, 1.8, 0.42 + (s.bx > 78 && s.box ? 0.2 + 0.3 * h.late : 0));
  // somebody else has it at the touchline on his side: he is there for the ball pulled back
  if (s.bx > 76 && Math.abs(s.by - 34) > 18) add('edge', cl(s.bx - 9, 72, 89), 34 + s.side * 11, 1.8, 0.55);
  if (s.bx > 24 && s.bx < 84 && Math.abs(s.by - s.y) < 32) add('feet', cl(s.bx + 6, s.x - 10, s.line - 4), inner ? s.y : 34 + s.side * 30, 1.6, 0.12 + (s.free ? 0 : 0.3) + 0.4 * h.short);
  const bt = [cl(s.bx + 12, s.line - 14, s.line - 7), 34 + s.side * 13] as const;
  if (s.bx > 34 && s.bx < (s.box ? 84 : 66)) add('between', bt[0], bt[1], 1.8, -0.02 + cl(room(...bt) - 2.5, 0, 5) * 0.06 + 0.35 * h.killer + (inner ? 0.18 : 0));
  // the more grass there is behind them, and the quicker he is
  if (s.box && s.bx < s.line + 1) add('behind', s.line - 0.8, 34 + s.side * (inner ? 15 : 23), 2.4, 0.06 + 0.45 * cl((98 - s.line) / 40, 0, 1) * (0.4 + s.quick) + (h.runs - 1) * 0.35 + (s.broke ? 0.45 : 0) - tired);
  return best!;
}
/** where the run behind them ends: a winger goes down the side of the box, a man who plays inside goes for the goal */
export const behindTo = (side: 1 | -1, wide: number): number => 34 + side * (wide < 0.7 ? 10 : 18);
/** His full-back goes past him: he moves to where the full-back is not, and his man has to choose. */
export const roomFor = (way: 'round' | 'inside', side: 1 | -1): number => 34 + side * (way === 'round' ? 12 : 29);
/** How likely he goes back with their full-back, 0 to 1. Work rate and what is left in his legs decide, and first of all the job his manager gave him. */
export function goesBack(m: { /** -1 to 1 */ work: number; legs: number; /** metres up or back, by his job without the ball */ hold: number; duty: number; /** how much he likes to press */ press: number; /** the team is told to get behind the ball */ told: boolean }): number {
  return cl(0.62 + 0.33 * m.work + 0.45 * cl(m.legs - 0.75, -0.6, 0.15) - m.hold * 0.075 - m.duty * 0.08 + m.press * 0.05 + (m.told ? 0.15 : 0), 0.03, 0.98);
}
