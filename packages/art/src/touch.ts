/** Where the ball is on a man's body when he touches it. The server puts the ball there, and the screen draws the foot, head or hands there. */
export type Touch = 'foot' | 'head' | 'hands';
/** Which way a flat man is turned for a kick at this angle (radians, 0 towards the right-hand goal) */
export const facing = (angle: number): { side: 1 | -1; back: boolean } => { const back = Math.sin(angle) < -0.8; return { side: back || Math.cos(angle) >= 0 ? 1 : -1, back }; };
/** From his feet to the ball: along the pitch, across it, and up, in metres */
export function touchAt(how: Touch, angle: number): [number, number, number] {
  const { side } = facing(angle);
  if (how === 'head') return [side * 0.34, 0.05, 1.95];
  if (how === 'hands') return [side * 0.1, 0.04, 1.6];
  return [side * Math.max(0.3, Math.abs(Math.cos(angle)) * 0.36), Math.sin(angle) * 0.16 + 0.06, 0];
}
/** Steps of the engine from the start of a swing to the strike, and to its end */
export const SWING = { strike: 2, end: 5 };
/** the part of each movement in which foot, head or hands are at the ball */
const MEETS: Record<string, readonly [number, number]> = { kick: [0.25, 0.5], shoot: [0.2, 0.4], header: [0.34, 0.66], throw: [0.3, 0.5] };
/** How far through his movement a man is `s` steps after it began. He is at the ball just before the strike, and through it straight after. */
export function swingAt(pose: string, s: number): number {
  const [from, to] = MEETS[pose] ?? MEETS.kick!, a = SWING.strike - 0.3, b = SWING.strike + 0.2;
  return s < a ? (from * s) / a : s < b ? from + 0.001 + ((to - from) * (s - a)) / (b - a) : Math.min(0.999, to + ((1 - to) * (s - b)) / (SWING.end - b));
}
