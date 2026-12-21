/** Seeded random numbers. Game logic must never use Math.random. */
export interface Rng {
  /** 0 (included) to 1 (excluded) */
  next(): number;
  /** whole number from min to max, both included */
  int(min: number, max: number): number;
  normal(mean: number, sd: number): number;
  pick<T>(items: readonly T[]): T;
  /** An independent stream. The same name always gives the same stream, however much this one has been used. */
  stream(name: string): Rng;
}

function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
const rotl = (x: number, k: number) => (x << k) | (x >>> (32 - k));

/** xoshiro128**, with its four state words filled by splitmix32 */
export function createRng(seed: number | string): Rng {
  const key = String(seed);
  let mix = hash32(key);
  const word = () => {
    mix = (mix + 0x9e3779b9) | 0;
    let t = mix ^ (mix >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    return (t ^ (t >>> 15)) | 0;
  };
  let a = word(), b = word(), c = word(), d = word();
  const next = () => {
    const out = Math.imul(rotl(Math.imul(b, 5), 7), 9) >>> 0;
    const t = b << 9;
    c ^= a; d ^= b; b ^= c; a ^= d; c ^= t; d = rotl(d, 11);
    return out / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    normal: (mean, sd) => mean + sd * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
    pick: (items) => {
      if (!items.length) throw new Error('pick from an empty list');
      return items[Math.floor(next() * items.length)]!;
    },
    stream: (name) => createRng(`${key}/${name}`),
  };
}
