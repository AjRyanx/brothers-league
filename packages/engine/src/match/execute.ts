/** How well something came off: clean, ordinary or poor. It only names what has already happened on the pitch, so it is never a bonus: a better man is clean more often because his ball goes nearer to where he wanted it.
 *  The screen picks the movement by it. Plan: Every Position 9 and 10. */
export const GRADES = ['poor', 'ordinary', 'clean'] as const;
export type Grade = (typeof GRADES)[number];
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** A ball played to somebody: how many metres beside the spot he meant, over how many. `usual` is what half of all passes come closer than, measured over 12 matches. */
export function passGrade(off: number, d: number): Grade { const usual = 0.1 + d * 0.175; return off < usual * 0.75 ? 'clean' : off > usual * 1.75 ? 'poor' : 'ordinary'; }
/** A shot: `wide` metres outside the post (below zero inside it), or over the bar. `d` is how far out he was. */
export function shotGrade(res: 'goal' | 'save' | 'block' | 'post' | 'wide', wide: number, over: boolean, d: number): Grade {
  if (res === 'block') return 'ordinary';
  if (res === 'wide') return over || wide > 1.2 + d * 0.03 ? 'poor' : 'ordinary';
  // into the corner, or against the post: that is where he meant it
  return wide > -1.3 ? 'clean' : 'ordinary';
}
/** A first touch: `chance` that he controls it at all, and what came of it (0 to 1, below `chance` when it worked). What he only just controls goes further from his foot. */
export const touchGrade = (chance: number, came: number): Grade => (came >= chance ? 'poor' : came < cl(chance - 0.45, 0.1, 0.6) ? 'clean' : came > chance - 0.14 ? 'poor' : 'ordinary');
/** A tackle: he comes away with the ball, he only gets it away from the other, or he misses */
export const tackleGrade = (won: boolean, keeps: boolean): Grade => (won ? (keeps ? 'clean' : 'ordinary') : 'poor');

/** The first touch: how many metres from his foot the ball ends up, and how long he needs before he can play it. `skill` is his first touch, less what pressure takes from him. `luck` is an ordinary draw (0 on average, 1 its spread), and `hard` how fast the ball came against normal.
 *  Beyond `HEAVY` it is not his any more: it rolls on, and whoever gets there first has it. */
export const HEAVY = 2.1;
/** One with a poor touch knows it, and is ready to go after it: so it gets away from him more often, but not as much more often as it is longer. 0: only the metres count. */
const HANDLES = 0.6;
export function firstTouch(skill: number, luck: number, hard = 1): { off: number; ready: number; runs: boolean } {
  // 90: 0.4 m, 70: 0.8 m, 50: 1.4 m on an ordinary day
  const usual = 0.86 * Math.exp((66 - skill) * 0.0285), off = usual * Math.exp(luck * 0.62) * hard;
  return { off, ready: cl(0.12 + off * 0.62, 0.2, 1.5), runs: off > HEAVY * (usual / 0.86) ** HANDLES };
}
/** how much of his skill pressure takes away, in points. An ordinary man loses 5 with somebody right on him, a cool one next to nothing. `press` from 0 to 1. */
export const nerves = (cool: number, press: number): number => press * cl(5 - (cool - 66) * 0.3, 0, 16);
export const touchName = (off: number): Grade => (off < 0.66 ? 'clean' : off > 1.45 ? 'poor' : 'ordinary');
