/** Men who look at the one beside them: the full-back and his winger, and the midfielder who fills the hole behind a full-back who has gone. The match asks this file. It never moves a man whose manager keeps him back. Plan: Every Position 5 and 6. */
import type { Habits } from './roles.ts';

/** outside his winger, or between him and the middle */
export type PastWay = 'round' | 'inside';
/** A full-back on his way past his winger. `by` and `with` are places in `Match.P`. */
export interface Join { by: number; with: number; way: PastWay; side: 1 | -1; left: number; /** he has been level with the ball or beyond it */ past: boolean }
/** Who stands in for a full-back who has gone forward: `by` for `gone`. `after`: seconds until he has noticed. */
export interface Cover { by: number; gone: number; after: number; left: number }
/** Two midfielders side by side with the same instructions. `next`: whose turn it is. `out`: who has gone, or -1. `after`: seconds until the other has noticed. */
export interface InTurn { a: number; b: number; next: number; out: number; after: number; left: number }
/** A striker has come short, and the attacking midfielder goes behind for him. `after`: seconds until he has seen it. */
export interface Swap { short: number; goes: number; after: number; left: number }
/** how long it takes the other to notice that he has gone, in seconds. `reads` from 0 to 1, `bond` from -0.5 to 0.5. */
export const noticing = (reads: number, bond: number): number => cl(1.7 - 1.5 * reads - 1.2 * bond, 0.2, 2.6);
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The winger decides which way: he stays on his line, so the room is inside him, or he has come in, so it is outside. A man who likes to play it inside goes there in between, and one whose role keeps him inside always does. */
export const wayPast = (wingerY: number, likes: Pick<Habits, 'back' | 'wide'>): PastWay => (likes.wide < 0.6 || Math.abs(wingerY - 34) > 25 - likes.back * 6 ? 'inside' : 'round');
/** How good this moment is, 1 is ordinary. Everybody goes when the winger has the ball under control. A man who picks his moment waits until an opponent has been drawn to the winger, and then goes at once. */
export function momentToGo(likes: Pick<Habits, 'draws'>, s: { /** metres from the winger to the nearest opponent */ on: number; /** seconds he has had it */ held: number; /** 0 to 1 */ reads: number }): number {
  const drawn = s.on < 4.5 && s.held > 0.4 ? 1 : 0;
  return (1 - likes.draws) * (0.7 + 0.6 * s.reads * drawn) + likes.draws * (drawn ? 2.4 : 0.12);
}
/** how much of his running is left in him, 0 to 1 */
export const legs = (cond: number, stamina: number): number => cl((cond - 48 + (stamina - 65) * 0.55) / 40, 0.08, 1.15);
/** where he runs, in metres from his own goal line and from the left touchline */
export const runPast = (j: Pick<Join, 'way' | 'side'>, ballX: number, wingerX: number): [number, number] => { const x = Math.max(ballX + 10, wingerX + 6); return j.way === 'round' ? [Math.min(x, 100), 34 + j.side * 30.5] : [Math.min(x, 98), 34 + j.side * 15]; };
/** and where the winger waits meanwhile, at most: behind the ball and behind him, for the pass back and for the ball lost */
export const waitsAt = (ballX: number, hisX: number): number => Math.max(48, Math.min(ballX + 1, hisX + 2));
/** The hole he leaves: beside the last row, on his side. Whoever fills it never goes forward for it. */
export const holeAt = (own: [number, number], row: number, side: 1 | -1): [number, number] => [Math.min(own[0], row + 5), 34 + side * 18];
/** How much a man is the one to fill it: near, and by his job. Below zero: not him. */
export function coverWorth(d: number, m: { anchor: boolean; goesFar: number }): number { return d > 34 ? -1 : 40 - d + (m.anchor ? 14 : 0) - m.goesFar * 5; }
