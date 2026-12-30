/** Who sits in the stands. Sixteen people were photographed once in eight poses and from four sides (`npm run crowd`, crowd-photos.ts), and crowd.ts fills the seats with these photos. */
export type Pose = 'sits' | 'watches' | 'stands' | 'together' | 'apart' | 'roars' | 'head' | 'holds';
/** `together` and `apart` are the two halves of a clap */
export const POSES: readonly Pose[] = ['sits', 'watches', 'stands', 'together', 'apart', 'roars', 'head', 'holds'];
/** how far somebody has turned away from the camera, in degrees. The other side is the same photo the other way round. */
export const SIDES = [0, 48, 100, 170] as const;
/** the photos lie in rows, one for each person: all poses, and in each all sides. In metres, what one photo shows. */
export const SHEET = { across: POSES.length * SIDES.length, down: 16, wide: 1.2, tall: 2.4, /** what is under his feet */ under: 0.1, /** pixels of one photo */ w: 128, h: 256, /** how far from above they were taken, in radians */ above: 0.21 } as const;
export interface Fan {
  look: string; from: string; age: number; g: 'm' | 'f';
  /** `shirt`: this season's shirt over trousers. `top`: a tracksuit or a rain jacket. `cotton`: his own shirt. */ wears: 'shirt' | 'top' | 'cotton';
  scarf?: true; hat?: 'wool' | 'cap'; hood?: true;
}
export const FANS: readonly Fan[] = [
  { look: 'fan-a', from: 'ENG', age: 34, g: 'm', wears: 'shirt' }, { look: 'fan-b', from: 'ENG', age: 27, g: 'f', wears: 'top', scarf: true },
  { look: 'fan-c', from: 'NGA', age: 30, g: 'm', wears: 'shirt', scarf: true }, { look: 'fan-d', from: 'SCO', age: 58, g: 'm', wears: 'top', hat: 'wool' },
  { look: 'fan-e', from: 'ESP', age: 41, g: 'f', wears: 'cotton' }, { look: 'fan-s', from: 'ENG', age: 24, g: 'm', wears: 'shirt' },
  { look: 'fan-g', from: 'GHA', age: 25, g: 'f', wears: 'top' }, { look: 'fan-h', from: 'BRA', age: 38, g: 'm', wears: 'shirt', hat: 'cap' },
  { look: 'fan-i', from: 'ENG', age: 63, g: 'm', wears: 'cotton', scarf: true }, { look: 'fan-c', from: 'ENG', age: 33, g: 'm', wears: 'top', scarf: true, hat: 'wool' },
  { look: 'fan-k', from: 'WAL', age: 19, g: 'f', wears: 'top', hat: 'wool' }, { look: 'fan-m', from: 'ENG', age: 45, g: 'm', wears: 'shirt' },
  { look: 'fan-m', from: 'NGA', age: 47, g: 'm', wears: 'shirt', hat: 'cap' }, { look: 'fan-y', from: 'ENG', age: 29, g: 'm', wears: 'shirt', scarf: true },
  { look: 'fan-o', from: 'ENG', age: 36, g: 'm', wears: 'top', hood: true }, { look: 'fan-p', from: 'ENG', age: 33, g: 'f', wears: 'top', hood: true },
];
