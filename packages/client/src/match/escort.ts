/**
 * Who goes with the teams before the kick-off: a child at every player's side, who holds his hand out of the tunnel and stands
 * in front of him for the handshakes, and the ball in the referee's hands. All of it follows from where the grown-ups are.
 */
import { makeLook } from '@bl/art';
import type { Kit } from '@bl/art';
import type { Dressed, Drawn, Reach } from './figures.ts';
import type { Recipe } from './people.ts';

/** `walk`: out of the tunnel, hand in hand. `line`: they stand for the handshakes. `cards`: behind the line-ups, where nobody is seen. */
export type Procession = 'walk' | 'line' | 'cards';
/** how big a child of nine or ten is beside a man, and how much bigger his head is for that */
export const CHILD = 0.68, HEAD = 1.2;
const GIRLS = ['pony', 'bun', 'bob', 'pony', 'braids'], BOYS = ['crop', 'short', 'curly', 'side', 'buzz'];
/** The child of the man in place `i`, in his club's shirt with no name and number. Boys and girls take turns. */
export function escort(i: number, kit: Kit, of: number): Dressed {
  const id = 900_100 + i, girl = i % 2 === 1, look = makeLook(`escort/${of}/${i}`, 'ENG', 12);
  return { id, name: '', number: 0, age: 9, clothes: kit, look: { ...look, hs: (girl ? GIRLS : BOYS)[(of + i) % 5]!, fh: 'none', build: -0.25, tall: 0.95 + ((of + i * 7) % 9) / 100, gl: '' } as Dressed['look'] };
}

/** The faces are made for athletes: a child has a small jaw and nose, round cheeks, big eyes, smooth skin and no shadow of a beard. */
export const young = (r: Recipe): Recipe => ({ ...r, relief: 0, roots: [r.roots[0], 0, 0, 0], mix: { ...r.mix, jaw: -0.35, chinWide: -0.25, chinTall: -0.25, cheekFull: 0.3, cheekBones: 0, eyeBig: 0.4, noseBig: -0.3, noseLong: -0.2, muscle: -0.5, slight: 0.6, heavy: 0, bulk: 0 } });

/** where a player and his child hold hands: beside him, on the side away from the other team */
export const sideOf = (i: number): 1 | -1 => (i < 11 ? -1 : 1);
const hand = (d: Drawn, s: 1 | -1, dx: number, y: number): Reach['at'] => [d.x + s * dx * d.size, y * d.size, d.z + 0.04 * d.size];
/** The arm a player gives his child. Walking +z, +x is on his left. */
export const gives = (d: Drawn, s: 1 | -1): { L?: Reach; R?: Reach } => ({ [s > 0 ? 'L' : 'R']: { at: hand(d, s, 0.3, 0.87), elbow: [s * 0.25, -0.2, -1] } });
/** The child beside the man `d`, or in front of him. `middle`: he is the captain, who walks to the middle while his child stays in the line. */
export function child(d: Drawn, i: number, how: 'walk' | 'line', captain: boolean): Drawn {
  const s = sideOf(i), walk = how === 'walk';
  return {
    ...d, size: CHILD * d.size, x: walk ? d.x + s * 0.6 * d.size : captain ? s * 1.3 : d.x, z: walk ? d.z + 0.04 : d.z + 0.5 * d.size,
    vx: walk ? d.vx : 0, vz: walk ? d.vz : 0, ax: 0, pose: walk && Math.hypot(d.vx, d.vz) > 0.5 ? 'walk' : 'stand',
    ...(walk && { reach: { [s > 0 ? 'R' : 'L']: { /* men.ts puts it where the man's hand really got to */ at: hand(d, s, 0.35, 0.85), elbow: [-s * 0.25, -0.8, -0.6] } as Reach } }),
  };
}

/** The referee carries the match ball in both hands before him. He looks along z. */
export const carries = (d: Drawn): { L: Reach; R: Reach } => {
  const of = (s: 1 | -1): Reach => ({ at: [d.x + s * 0.13 * d.size, 1.07 * d.size, d.z + 0.21 * d.size], elbow: [s, -0.6, -0.4], palm: [[-s * 0.2, 0.1, 1], [-s, 0.15, 0.1]] });
  return { L: of(1), R: of(-1) };
};
