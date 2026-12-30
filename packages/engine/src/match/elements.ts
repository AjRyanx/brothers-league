/** What the weather does to a match. The match engine reads only this. Plan: Calendar and Weather (v1), section 5, "On the pitch". */
import type { MatchElements } from './types.ts';
import type { Tunables } from './tunables.ts';

const share = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** How much of each there is, 0 to 1. A dry, calm, mild day has none. Fog, cold and clouds change nothing. */
export interface Pitch { /** water that a ball skids on */ wet: number; heavy: number; snow: number; wind: number; hot: number }
export function pitchOf(w: MatchElements | undefined): Pitch {
  if (!w) return { wet: 0, heavy: 0, snow: 0, wind: 0, hot: 0 };
  const snow = w.sky === 'snow' ? 1 : 0, heavy = share(Math.max(w.mud, snow * 0.75));
  // dew is not a wet pitch, and nothing skids on a heavy one. An ordinary breeze moves no ball.
  return { wet: share((w.wet - 0.3) / 0.7) * (1 - heavy), heavy, snow, wind: share((w.wind - 7) / 13), hot: share((w.deg - 24) / 8) };
}
/** The same, as the numbers a match needs */
export function forces(w: MatchElements | undefined, K: Tunables) {
  const p = pitchOf(w), a = w?.blows ?? 0;
  return {
    /** speed of a pass along the grass, how much of its way it loses in the mud, and what a loose ball keeps every step */
    pace: 1 + K.skid * p.wet, short: K.bog * p.heavy, /** how much further away an opponent goes for such a ball, in metres */ steal: K.steal * p.heavy, roll: 0.86 + 0.3 * K.skid * p.wet - 0.35 * K.bog * p.heavy,
    /** a ball that skids leaves the foot less exactly */ stray: 1 + K.wetPass * p.wet,
    touch: K.wetTouch * p.wet, slip: K.slip * p.wet, spill: K.spill * p.wet,
    /** speed over the grass, and how fast energy goes */
    legs: 1 - K.heavyLegs * p.heavy, tire: (1 + K.heavyTire * p.heavy) * (1 + K.heatTire * p.hot),
    /** metres a high ball drifts in its first second, and which way. The teams change ends, so it turns at half-time. */
    drift: K.drift * p.wind, x: Math.cos(a), y: Math.sin(a),
    /** metres by which players misjudge a high ball */
    blur: K.blur * p.snow,
  };
}
/** In words: what this pitch does tonight. Empty when it does nothing. */
export function pitchWords(w: MatchElements | undefined): string[] {
  const p = pitchOf(w), out: string[] = [];
  if (p.heavy > 0.25) out.push('Heavy pitch: the ball stops sooner and legs tire faster.');
  else if (p.wet > 0.25) out.push('Wet pitch: passes skid on, first touches and saves are harder.');
  if (p.snow) out.push('Snow: long balls are hard to judge.');
  if (p.wind > 0.2) out.push('Strong wind: high balls drift.');
  if (p.hot > 0.2) out.push('Heat: legs tire faster.');
  return out;
}
