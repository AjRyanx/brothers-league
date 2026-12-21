/** The clock everybody shares. Fast between chances, slow for key moments, and every half lasts two real minutes. Plan: Match Engine Model 6. */
export const PACE = { half: 120, moment: 7, slow: 1.7, /** never faster than this, so football stays readable */ fastest: 60, /** real seconds kept back for the end of the half */ spare: 3 };
export interface Playback { /** real seconds since the half began */ real: number; /** match seconds since the half began */ match: number; /** real seconds left of the key moment on screen */ moment: number }
export const startHalf = (): Playback => ({ real: 0, match: 0, moment: 0 });
/** Is there time to slow down for one more key moment? */
export function canSlow(p: Playback, length: number): boolean {
  const realLeft = PACE.half - p.real - PACE.moment, matchLeft = length - p.match - PACE.moment * PACE.slow;
  return p.moment <= 0 && realLeft > PACE.spare && matchLeft / realLeft <= PACE.fastest;
}
/** Match seconds to show per real second now */
export function speedNow(p: Playback, length: number): number {
  if (p.moment > 0) return PACE.slow;
  return Math.max(PACE.slow, (length - p.match) / Math.max(0.05, PACE.half - p.real));
}
/** Moves on by `dt` real seconds. `key` says that a key moment starts now. `length` is the half in match seconds, added time included. */
export function advance(p: Playback, dt: number, length: number, key = false): Playback {
  const moment = key && canSlow(p, length) ? PACE.moment : p.moment;
  return { real: p.real + dt, match: Math.min(length, p.match + speedNow({ ...p, moment }, length) * dt), moment: Math.max(0, moment - dt) };
}
