/** The colours of a team in the graphics of a match: those of the shirt it wears today, not those of its badge */
import type { CSSProperties } from 'react';
import { contrast, type Kit, mix, textOn } from '@bl/art';
import type { LiveStart } from '@bl/server/protocol';
import { deepOf } from '../state.ts';

/** A shirt this close to white is hard to see on the white boards and behind white shirts */
const pale = (k: Kit) => contrast(k.shirt, '#ffffff') < 1.35;
/** `--c` the shirt, `--c2` its other colour, `--on` words on the shirt's colour. Both are always shown, the shirt's own the wider: a white shirt with green
 * trim is not a green one, and a teal one with black on it is not only teal. The frame of the edge (styles.css) shows white on the white boards. */
export const colourOf = (k: Kit): Record<'--c' | '--c2' | '--on', string> => ({ '--c': k.shirt, '--c2': k.second, '--on': textOn(k.shirt) });
export const worn = (live: Pick<LiveStart, 'kits'>, side: 0 | 1): CSSProperties => colourOf(live.kits[side]) as CSSProperties;
/** The line-up cards of a team: the shirt behind the men, from `--hi` down to `--m` and `--lo`. Behind white shirts it is silver, or nobody would stand out from it.
 * `--c` is for words on the pale side, `--n` the big numbers, `--sub` the ones on the bench, `--cap` the captain's sign and `--on` its letter. */
export function cardOf(k: Kit): Record<'--c' | '--m' | '--hi' | '--lo' | '--n' | '--sub' | '--cap' | '--on', string> {
  const own = [k.shirt, k.second] as const, main = pale(k) ? mix(k.shirt, '#7d8796', 0.62) : k.shirt, light = mix(main, '#ffffff', 0.32), dark = mix(pale(k) ? k.second : main, '#0b0d14', 0.72);
  const reads = (on: string[], most: number) => own.find((c) => on.every((x) => contrast(c, x) >= most)), number = reads([main, light], 2.6) ?? (contrast('#ffffff', light) >= 2.4 ? '#ffffff' : '#1d2430');
  return { '--c': deepOf(own), '--m': main, '--hi': light, '--lo': dark, '--n': number, '--sub': reads([mix(main, '#0b0d14', 0.4), dark], 4.5) ?? '#ffffff', '--cap': contrast(number, dark) >= 4.5 ? number : '#ffffff', '--on': dark };
}
