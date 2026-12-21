/** Links two formations: the same ten men, each with the shortest and most natural way from one to the other */
import type { Position } from '@bl/shared';
import { formOf, placesOf, positionAt, slotsOf, spotsOf } from '../match/formations.ts';
import type { Formation } from '../match/types.ts';
import { basicFit } from '../players/ratings.ts';

/** metres that a position a man does not know is worth: a longer run is better than a strange job */
const STRANGE = 90;
const known = new Map<string, Formation>();
/** `to` with its spots given to the slots of `from` */
export function pairUp(from: Formation, to: Formation): Formation {
  const key = `${from}>${to}`, had = known.get(key);
  if (had) return had;
  const here = placesOf(from), jobs = slotsOf(from), there = placesOf(to), spots = spotsOf(to), at = slotsOf(to);
  const cost = (i: number, j: number) => Math.hypot((here[i + 1]![1] - there[j + 1]![1]) * 105, (here[i + 1]![2] - there[j + 1]![2]) * 68) + STRANGE * (1 - basicFit(jobs[i + 1]!, at[j + 1]!, 'both'));
  // every way of giving out the ten spots, one man at a time: the best cost for each set of spots already given
  const best = new Float64Array(1024).fill(Infinity), last = new Int8Array(1024);
  best[0] = 0;
  for (let set = 0; set < 1023; set++) {
    if (best[set] === Infinity) continue;
    let i = 0;
    for (let b = set; b; b &= b - 1) i++;
    for (let j = 0; j < 10; j++) if (!(set & (1 << j))) { const next = set | (1 << j), c = best[set]! + cost(i, j); if (c < best[next]! - 1e-9) { best[next] = c; last[next] = j; } }
  }
  const out: number[] = [];
  for (let set = 1023, i = 9; i >= 0; i--) { out[i] = spots[last[set]!]!; set &= ~(1 << last[set]!); }
  const form = formOf(out);
  if (known.size > 2000) known.clear();
  known.set(key, form);
  return form;
}
/** How far each man travels between the two formations, in metres on the grid */
export const journeys = (form: Formation, formIn: Formation): number[] => { const a = placesOf(form), b = placesOf(formIn); return a.map((p, i) => Math.hypot((b[i]![1] - p[1]) * 105, (b[i]![2] - p[2]) * 68)); };
/** Moves one man to another spot. If somebody stands there, they change places. */
export function moveTo(form: Formation, slot: number, spot: number): Formation {
  const spots = spotsOf(form).slice(), other = spots.indexOf(spot);
  if (slot < 1 || slot > 10) return form;
  if (other >= 0) spots[other] = spots[slot - 1]!;
  spots[slot - 1] = spot;
  return formOf(spots);
}
export const spotPosition = (form: Formation, spot: number): Position => positionAt(spot, spotsOf(form));
