/** Real sizes, and how a diving keeper's body moves. The server uses it to put the ball in his hands, the screen to draw him. */
export const SIZES = { /** a man's height in metres */ man: 1.88, /** the ball is a touch bigger than life, 15 cm across the middle instead of 11, so that it can be followed */ ball: 0.15 };
/** how high the middle of the ball is drawn when the ball is `z` metres off the grass */
export const ballHeight = (z: number): number => SIZES.ball + z * 0.95;
/** hips to gloves at full stretch, in metres */
export const REACH = 1.2;
const STAND = 0.7, soft = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** `q` runs from 0 (he sets himself) to 1 (at full stretch), 2 (he has landed) and 3 (he is up again). `aim` is the height his gloves go for. Gives the height of his hips and how far his body points up, from a quarter turn to 0. */
export function diveAt(q: number, aim: number): { hip: number; up: number } {
  const slope = soft(0.35, 1.9, aim) * 0.9, high = Math.max(0.24, aim - REACH * Math.sin(slope)), full = Math.PI / 2, land = 0.2;
  if (q <= 1) { const u = soft(0.2, 1, q), low = STAND - 0.2 * soft(0, 0.3, q); return { hip: low + (high - low) * u, up: full + (slope - full) * u }; }
  // he falls slowly at first, like anything that is dropped
  if (q <= 2) { const u = (q - 1) ** 2; return { hip: high + (land - high) * u, up: slope * (1 - u) + 0.04 * u }; }
  const u = soft(2, 3, q);
  return { hip: land + (STAND - land) * u, up: 0.04 + (full - 0.04) * u };
}
/** Where his gloves are: how far along the goal from his hips, and how high */
export const glovesAt = (q: number, aim: number): { out: number; high: number } => { const d = diveAt(q, aim); return { out: REACH * Math.cos(d.up), high: d.hip + REACH * Math.sin(d.up) }; };
