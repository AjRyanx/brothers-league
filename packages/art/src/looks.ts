/** A person's look: about 20 numbers and a few names, made once and kept for life. */
import { createRng } from '@bl/shared';
import { randomFace, SKIN_ROW, useRandom } from './harrow.js';

/** What a manager can wear, and the colours of each. A tracksuit has the colours of his club. `open` is a suit without a tie. */
export const WEAR_COLOURS = { suit: ['#232a36', '#3a3f4a', '#2c3a52', '#4a3f38'], open: ['#232a36', '#3a3f4a', '#2c3a52', '#4a3f38'], tracksuit: [], shirt: ['#e8edf2', '#bcd0e4', '#dfe5df', '#2b3038'], jumper: ['#3f5a4a', '#5a3344', '#33475c', '#6b5a3c', '#2a2d33'] } as const satisfies Record<string, readonly string[]>;
export type WearName = keyof typeof WEAR_COLOURS;
/** `c` is the number of the colour */
export interface Wear { is: WearName; c: number }
/** Whatever comes from another computer or an old save: a real outfit, or none */
export const wearOf = (x: unknown): Wear | undefined => { const w = x as Partial<Wear> | null | undefined; if (!w || typeof w.is !== 'string' || !Object.hasOwn(WEAR_COLOURS, w.is)) return undefined; const c = Number(w.c), n = WEAR_COLOURS[w.is].length; return { is: w.is, c: n && Number.isSafeInteger(c) && c > 0 ? c % n : 0 }; };
export interface Look { /** rows of the colour lists */ skin: number; hair: number; eye: number; /** hairstyle, and texture 0 straight to 3 coily */ hs: string; tx: number; /** beard: '' is none */ fh: string; /** the face: see FC in harrow.js */ fc: number[]; /** -1 lean to 1 heavy, and height against the average man */ build: number; tall: number; gl?: string; /** only managers: what he chose to wear */ wear?: Wear }
/** his place in the row of eleven skin colours, 0 light to 10 dark */
export const skinRow = (l: Look): number => SKIN_ROW.indexOf(l.skin);
/** where a country's players usually sit on the row of eleven skin colours, light to dark: [centre, spread, share] */
const TONES: Record<string, [number, number, number][]> = {
  ENG: [[1.6, 0.9, 0.68], [7.5, 1.5, 0.26], [4.6, 0.8, 0.06]], SCO: [[1.1, 0.8, 0.93], [7, 1.6, 0.07]], WAL: [[1.3, 0.9, 0.9], [7, 1.6, 0.1]], IRL: [[1, 0.8, 0.93], [7.5, 1.5, 0.07]],
  FRA: [[2, 1, 0.45], [8, 1.3, 0.4], [4.6, 0.9, 0.15]], ESP: [[3, 1, 0.92], [7.5, 1.4, 0.08]], POR: [[3.2, 1, 0.74], [7.8, 1.3, 0.26]], NED: [[1.4, 0.8, 0.6], [7.6, 1.4, 0.4]], GER: [[1.5, 0.9, 0.78], [5.5, 1.8, 0.22]], ITA: [[2.8, 1, 0.93], [7.5, 1.4, 0.07]],
  NGA: [[9, 0.8, 1]], GHA: [[9.1, 0.8, 1]], BRA: [[3.2, 1.2, 0.42], [6.6, 1.8, 0.58]], ARG: [[2.8, 1.1, 1]],
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function makeLook(key: string, nationality: string, age: number, g: 'm' | 'f' = 'm', strength = 60): Look {
  const rng = createRng(`look/${key}`), weigh = <T>(list: readonly (readonly [T, number])[]): T => { let roll = rng.next() * list.reduce((a, x) => a + x[1], 0); return (list.find((x) => (roll -= x[1]) < 0) ?? list[0]!)[0]; };
  const [middle, spread] = weigh((TONES[nationality] ?? TONES.ENG!).map((t) => [t, t[2]] as const)), row = clamp(Math.round(rng.normal(middle, spread)), 0, 10), skin = SKIN_ROW[row]!;
  const tx = row >= 7 ? 3 : row >= 5 ? weigh([[3, 5], [2, 3], [1, 2]]) : row >= 3 ? weigh([[0, 4], [1, 4], [2, 2]]) : weigh([[0, 6], [1, 3], [2, 1]]);
  const hair = row >= 6 ? weigh([[0, 8], [1, 2]]) : row >= 3 ? weigh([[0, 4], [1, 5], [2, 2]]) : weigh([[1, 5], [2, 6], [3, 3], [13, 2], [4, 3], [14, 1], [12, 1], [0, 1]]);
  const men: [string, number][] = tx === 3 ? [['crop', 4], ['buzz', 4], ['fro', 3], ['afro', 1], ['braids', 1.6], ['shaved', 1.4], ['undercut', 0.6], ['locs', 0.9]]
    : [['short', 5], ['side', 3.4], ['crop', 3], ['buzz', 1.6], ['undercut', 2.4], ['slick', 1.6], ['shaved', age > 30 ? 1.8 : 0.5], ...(age < 30 ? ([['spiky', 1.6], ['mullet', 0.6], ['bun', 0.5]] as [string, number][]) : []), ...(tx ? ([['curly', 3]] as [string, number][]) : [])];
  const women: [string, number][] = tx === 3 ? [['afro', 1], ['braids', 2], ['bun', 2], ['locs', 1]] : [['bob', 2], ['pony', 2], ['long', 2], ['bun', 1], ['wavy', 1], ['pixie', age > 50 ? 1.5 : 0.4]];
  const hs = weigh(g === 'm' ? men : women), fh = g === 'f' ? '' : weigh([['', age < 21 ? 12 : 4], ['stubble', 4], ['beard', age < 21 ? 0.5 : 2.6], ['goatee', 0.9], ['mous', 0.4]] as const);
  useRandom(() => rng.next());
  const fc = randomFace(g);
  // nobody on this side of 40 is greying at 28
  fc[19] = clamp(fc[19]!, 36, 64);
  return { skin, hair, eye: row >= 5 ? weigh([[0, 5], [1, 4]]) : weigh([[1, 5], [2, 4], [3, 2], [4, 1], [5, 3], [6, 2], [0, 1]]), hs, tx, fh, fc, build: Math.round(clamp((strength - 62) * 0.018 + rng.normal(0, 0.12), -0.6, 0.7) * 100) / 100, tall: Math.round(clamp(rng.normal(1, 0.028), 0.92, 1.08) * 1000) / 1000, ...(g === 'm' ? {} : { gl: weigh([['', 4], ['round', 1]] as const) }) };
}
