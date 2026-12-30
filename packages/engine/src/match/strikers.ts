/** What a striker does without the ball, and how he strikes it. Pure sums: the match asks, and what happens is still decided on the pitch.
 *  Everything is seen from his own side: X runs from his goal (0) to theirs (105), Y across the pitch. */
import type { Habits } from './roles.ts';

/** `line`: between two defenders, level with them. `channel`: into the gap beside a centre-back. `short`: comes to the ball. `spin`: turns behind the man who followed him.
 *  `near`, `far` and `spot`: the near post, the far post, and the penalty spot for a ball pulled back. */
export type RunKind = 'line' | 'channel' | 'short' | 'spin' | 'near' | 'far' | 'spot';
export interface Run { kind: RunKind; x: number; y: number; /** seconds it still counts */ left: number; /** seconds in which he goes the other way first, to lose his man */ fake: number }
interface Spot { x: number; y: number }
export interface Sight {
  x: number; y: number; bx: number; by: number;
  /** where offside begins */ line: number;
  foes: readonly Spot[];
  /** where the other strikers are heading */ mates: readonly Spot[];
  habits: Habits;
  /** how well he reads the game, how quick he is, and how good he is with his back to goal, 0 to 1 */ reads: number; quick: number; holds: number;
  /** the man on the ball has nobody near him and can play it */ free: boolean;
  /** what the manager wants from crosses */ aim: 'near' | 'far' | 'any';
  /** what he did last */ last?: RunKind | undefined;
}
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** metres to the nearest of them, at most 12 */
const room = (l: readonly Spot[], x: number, y: number): number => l.reduce((a, z) => Math.min(a, Math.hypot(z.x - x, z.y - y)), 12);
/** The widest gap in their last line that he can reach: its middle, and how wide it is */
export function gapIn(s: Pick<Sight, 'foes' | 'line' | 'y'>, from = 14, to = 54): { y: number; wide: number } {
  const ys = s.foes.filter((z) => z.x > s.line - 5 && z.y > from - 4 && z.y < to + 4).map((z) => z.y).sort((a, b) => a - b), edges = [from - 4, ...ys, to + 4];
  let best = { y: s.y, wide: 0 }, worth = -99;
  for (let i = 1; i < edges.length; i++) {
    const wide = edges[i]! - edges[i - 1]!, y = cl((edges[i]! + edges[i - 1]!) / 2, from, to), v = Math.min(wide, 14) - Math.abs(y - s.y) * 0.45 - Math.abs(y - 34) * 0.12;
    if (v > worth) { worth = v; best = { y, wide }; }
  }
  return best;
}
/** Where he goes next. `luck` (0 to 1) is asked once for each choice: a man who reads the game badly often picks a worse one. */
export function nextRun(s: Sight, luck: () => number): Run {
  const h = s.habits, side = s.by < 34 ? -1 : 1, wide = s.bx > 74 && Math.abs(s.by - 34) > 13, guess = 0.55 - 0.38 * s.reads;
  let best = undefined as Run | undefined, worth = -99;
  const add = (kind: RunKind, x: number, y: number, left: number, v: number) => {
    v += (luck() - 0.5) * 2 * guess - Math.max(0, 5 - room(s.mates, x, y)) * 0.16;
    if (v > worth) { worth = v; best = { kind, x, y, left, fake: 0 }; }
  };
  if (wide) {
    // a cross may come: where nobody stands, and where he likes to be
    const back = s.foes.filter((z) => z.x > 88), deep = back.length ? back.reduce((a, z) => a + z.x, 0) / back.length : 92, open = (x: number, y: number) => Math.min(4, room(s.foes, x, y)) * 0.11, told = (k: 'near' | 'far') => (s.aim === 'any' ? 0 : s.aim === k ? 0.6 : -0.4);
    add('near', 99.5, 34 + side * 3.6, 1.8, 0.42 + open(99.5, 34 + side * 3.6) + h.near + told('near') + 0.15 * s.quick);
    add('far', 98.5, 34 - side * 5.2, 1.8, 0.5 + open(98.5, 34 - side * 5.2) + h.far + told('far'));
    // they run back to their goal line, and the space is in front of them
    add('spot', 92.5, 34 + side * 0.8, 1.6, 0.18 + open(92.5, 34 + side * 0.8) + (s.bx > 95 ? 0.25 : 0) + cl((deep - 95) * 0.08, 0, 0.35) + h.spot);
  } else {
    const gap = gapIn(s), behind = cl((100 - s.line) / 40, 0, 1), tight = room(s.foes, s.x, s.y) < 3;
    add('line', s.line - 0.6, gap.y, 1.8, 0.45 + cl((gap.wide - 8) / 20, 0, 0.3) + h.shoulder);
    if (Math.abs(s.by - 34) > 8 && s.bx > 38) { const y = 34 + side * 15; add('channel', s.line - 0.4, y, 2, 0.18 + 0.4 * behind * s.quick + cl(room(s.foes, s.line + 3, y) - 3, 0, 5) * 0.05 + h.channel); }
    // to feet: the more the man on the ball needs him, and only as far as he can be found
    if (s.bx > 28 && s.bx < 88) add('short', cl(s.bx + 9, s.line - 12, s.line - 4), s.y + cl(s.by - s.y, -9, 9) * 0.6, 1.5, 0.12 + (s.free ? 0 : 0.28) + 0.25 * s.holds + h.keep - (s.last === 'short' ? 0.5 : 0));
    // his man came with him: now the space is behind that man
    if (s.last === 'short' && tight) add('spin', s.line + 1, cl(s.y + (gap.y > s.y ? 5 : -5), 12, 56), 1.8, 0.5 + 0.5 * s.reads * (0.4 + behind) + h.shoulder * 0.5);
  }
  const run = best!;
  // a clever one goes the wrong way for a moment when a man is on him
  if ((run.kind === 'near' || run.kind === 'far') && s.reads > 0.45 && room(s.foes, s.x, s.y) < 2.6 && luck() < s.reads * 0.8) run.fake = 0.5;
  return run;
}

/** How he strikes it, as the record and the screen number them */
export const STRIKES = ['laces', 'curl', 'placed', 'driven', 'chip', 'poke', 'outside', 'first time', 'stretch', 'overhead'] as const;
export type Strike = (typeof STRIKES)[number];
export interface Shot { /** metres from goal, and to the nearest opponent */ d: number; near: number; /** it lies on the side of his weaker foot */ wrong: boolean; /** the angle asks for a bent ball */ bends: boolean; /** touch and coolness, 0 to 1 */ touch: number; cool: number; habits: Habits }
/** What suits the moment. He does what he likes more often, and never what cannot be done. */
export function strikeFor(s: Shot, luck: () => number): Strike {
  const h = s.habits, hurry = cl(1.6 - s.near, 0, 1.6);
  let best: Strike = 'laces', worth = -99;
  const add = (k: Strike, v: number) => { v += (luck() - 0.5) * 0.7; if (v > worth) { worth = v; best = k; } };
  add('laces', 0.62);
  add('placed', 0.35 + cl((17 - s.d) / 16, -1, 0.5) + 0.2 * s.cool - hurry * 0.25 + h.place);
  add('driven', 0.62 + cl((s.d - 13) / 14, -0.3, 0.5) + h.power);
  if (s.near < 1.5 && s.d < 13) add('poke', 0.35 + hurry * 0.45);
  if (s.bends && !s.wrong) add('curl', 0.3 + 0.4 * s.touch + h.curl);
  if (s.wrong && s.d > 6 && s.touch > 0.45) add('outside', 0.1 + s.touch * 0.6 + h.curl);
  return best;
}
/** What each way costs and brings: how good the chance stays, how often a leg gets in the way, how much more often it is on target, and its speed in metres a second. None is simply better. */
export const STRUCK: Record<Strike, { good: number; block: number; target: number; speed: number }> = {
  laces: { good: 1, block: 1, target: 0, speed: 25 }, curl: { good: 0.98, block: 0.55, target: -0.02, speed: 23 }, placed: { good: 1.03, block: 1.12, target: 0.07, speed: 21 }, driven: { good: 1, block: 0.95, target: -0.06, speed: 28 },
  chip: { good: 1, block: 0.4, target: 0, speed: 13 }, poke: { good: 0.88, block: 0.5, target: 0.02, speed: 19 }, outside: { good: 0.93, block: 0.85, target: -0.02, speed: 23 },
  'first time': { good: 1, block: 0.7, target: 0, speed: 24 }, stretch: { good: 0.8, block: 0.5, target: -0.02, speed: 18 }, overhead: { good: 0.72, block: 0.6, target: -0.05, speed: 21 },
};
/** A man's attributes for a finish, each compared with his finishing and shooting together */
export interface Feel { /** dribbling and first touch */ touch: number; calm: number; leap: number; hard: number; head: number }
/** Points added to his finishing for this kind of strike. An ordinary striker, whose touch, leap and power are a little below his finishing, gets nothing. */
export function skillAt(how: Strike | 'header', f: Feel): number {
  const touch = f.touch + 6.5, power = f.hard + 3, leap = f.leap + 7.5;
  return cl(how === 'curl' || how === 'outside' ? touch * 0.9 : how === 'placed' ? f.calm * 0.7 : how === 'chip' ? f.calm * 0.5 : how === 'driven' ? power * 0.8 : how === 'first time' ? touch * 0.5 : how === 'stretch' ? (touch + leap) * 0.25
    : how === 'overhead' ? (touch + leap) * 0.7 : how === 'header' ? (f.head + 7.5) * 0.6 : 0, -30, 20);
}
const STRUCK_HARD: ReadonlySet<Strike> = new Set(['laces', 'driven', 'first time', 'curl', 'outside']);
/** How fast it goes, by what he can put behind it: `hard` is his shooting and strength. What is placed, poked or chipped goes as fast as it has to. */
export const speedOf = (how: Strike, hard: number): number => STRUCK[how].speed * (STRUCK_HARD.has(how) ? 1 + cl((hard - 68) / 200, -0.15, 0.13) : 1);
