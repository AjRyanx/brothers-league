/** Who a 3D player is: his saved look (packages/art/src/looks.ts) becomes a body, a face, hair and a beard. The same man always comes out the same. */
import { glovesOn } from './gloves.ts';
import { BufferAttribute, BufferGeometry, InstancedBufferGeometry } from 'three';
import { type Look, type Person, skinRow } from '@bl/art';
import { type Dress, dressOf, layersOf, shaped, skinPlaces } from './dress.ts';
import { INKS } from './ink.ts';
import type { Files, Parts } from './men-files.ts';

export type HairMesh = 'short01' | 'short02' | 'short04' | 'locs' | 'tail' | 'bun' | /* only in boss.json */ 'bob01' | 'bob02' | 'long01' | 'ponytail01';
/** Short hair and beards grow out of the skin, layer upon layer. Lengths in metres. */
export interface Fur { top: number; side: number; /** where the ends lean to: left, up, forward */ comb: [number, number, number]; /** 0 straight, 1 curls, 2 coils, 3 spikes, 4 plaits in rows */ kind: 0 | 1 | 2 | 3 | 4 }
export interface Recipe {
  /** how much of each change in men.json */ mix: Record<string, number>; skin: string; /** its row, 0 light to 10 dark */ row: number; hair: number; eyes: string; brows: string;
  meshes: HairMesh[]; /** how dark the roots colour the skin: scalp, beard, round the mouth, upper lip */ roots: [number, number, number, number]; fur: Fur | undefined; /** his hairline: how much lower it is, how far it goes back at the temples, the peak in the middle, and how short his sides are faded (0 to 1): see GROWTH in man.ts */ line?: [number, number, number, number]; /** metres */ beard: number; freckles: number; /** how he wears his kit */ dress?: Dress; /** how clearly muscles and veins show, 1 is usual */ relief?: number; /** which tattoos are on his arms, if any: see ink.ts */ ink?: number;
}
/** how many layers short hair and beards have, close up, normal and far away */
export const LAYERS = { scalp: [20, 7, 3], beard: [8, 3, 1] } as const;
export interface Body { heads: [number, number, number][]; tall: number; /** close up, normal, far away */ levels: [Parts, Parts, Parts]; end(): void }

/** a number from 0 to 1 that belongs to this man and this question */
const chance = (id: number, n: number): number => { let a = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(n + 7, 0x85ebca6b); a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d); a = Math.imul(a ^ (a >>> 12), 0x297a2d39); return ((a ^ (a >>> 15)) >>> 0) / 4294967296; };
/** mostly near 0, seldom beyond 2 */
const bell = (id: number, n: number): number => (chance(id, n) + chance(id, n + 500) + chance(id, n + 1000) - 1.5) * 2;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const FACE = ['headAngle', 'headBack', 'headWide', 'headTall', 'headDeep', 'nubian', 'brow', 'temple', 'foreOut', 'browAngle', 'browUp', 'browOut', 'noseCurve', 'flare', 'greek', 'hump', 'nostrilAngle', 'nostrilWide', 'noseTip', 'tipWide', 'noseDeep', 'noseWide', 'noseLong', 'septum', 'noseUp', 'noseBig', 'bridge', 'noseMid', 'noseLow', 'noseBase', 'corners', 'bow', 'laugh', 'lowTall', 'lowFull', 'upTall', 'upFull', 'mouthWide', 'mouthTall', 'mouthOut', 'mouthUp', 'philtrum', 'jaw', 'chinTall', 'jawDrop', 'chinForward', 'chinOut', 'chinWide', 'cheekBones', 'cheekIn', 'cheekUp', 'cheekFull', 'bags', 'eyeIn', 'eyeOut', 'fold', 'lidAngle', 'lid', 'eyeH1', 'eyeH2', 'eyeH3', 'eyeW1', 'eyeW2', 'eyeBig', 'eyeGap', 'eyeUp', 'earFlap', 'lobe', 'earTurn', 'earBig', 'earOut', 'neckWide', 'neckDeep', 'neckBack'];
/** big changes to the skull, which hair and hands must follow, stay small */
const CALM: Record<string, number> = { headAngle: 0.5, headBack: 0.4, headTall: 0.45, headDeep: 0.5, headWide: 0.6, nubian: 0.3, brow: 0.35, foreOut: 0.6, browUp: 0.7, chinTall: 0.6, chinForward: 0.6, eyeUp: 0.6, eyeGap: 0.8, fold: 0.6, earOut: 0.7, mouthUp: 0.6, chinOut: 0.7, corners: 0.7 };
type Mix = Record<string, number>;
/** the words of the drawn face, said with the shapes of the 3D one. In the order of FACES in harrow.js. */
const SHAPES = ['oval', 'round', 'square', 'invertedtriangular', 'rectangular', 'diamond'];
const EYES: Mix[] = [{ eyeH2: 0.6, eyeH1: 0.3 }, { eyeOut: 0.4, eyeIn: -0.3 }, { lid: 0.9, eyeH2: -0.2 }, { eyeH1: -0.6, eyeH2: -0.6, eyeH3: -0.5 }, { eyeOut: 0.9 }, { eyeOut: -0.8, lidAngle: -0.4 }, { eyeBig: 0.6, eyeH2: 0.3 }];
const NOSES: Mix[] = [{ noseLong: -0.6, tipWide: 0.5, noseTip: 0.4, noseDeep: -0.3 }, { greek: 0.6, bridge: -0.2 }, { noseWide: 0.8, nostrilWide: 0.8, noseLow: 0.5, bridge: 0.5 }, { hump: 0.9, noseCurve: 0.6, noseDeep: 0.3 }, { noseTip: 0.8, noseBase: 0.5, noseCurve: -0.6 }, { noseLong: 0.8, noseDeep: 0.5, noseTip: -0.4 }];
const MOUTHS: Mix[] = [{}, { upFull: 0.8, lowFull: 0.8, upTall: 0.5, lowTall: 0.5 }, { upFull: -0.8, lowFull: -0.8, upTall: -0.6, lowTall: -0.5 }, { bow: 1, upTall: 0.3 }, { corners: -0.7 }];
/** eyebrows by their word: soft, straight, arched, angled, rounded */
const BROWS = [['001', '010'], ['003', '006', '012'], ['002', '008'], ['004', '009'], ['005', '011', '007']];
const EYE = ['brown', 'brown', 'blue', 'green', 'grey', 'brownlight', 'green'];
const NONE: Fur['comb'] = [0, 0, 0];
type Cut = { meshes?: HairMesh[]; root: number; fur?: Fur };
function cut(l: Look, id: number): Cut {
  const c = chance(id, 90), curl = l.tx >= 3 ? 2 : l.tx === 2 ? 1 : 0;
  switch (l.hs) {
    case 'shaved': return { root: 0.34 + c * 0.24 };
    case 'buzz': return { root: 0.8, fur: { top: 0.004, side: 0.003, comb: NONE, kind: curl === 2 ? 2 : 0 } };
    case 'crop': return curl === 2 ? { root: 0.92, fur: { top: 0.013 + c * 0.006, side: 0.004, comb: NONE, kind: 2 } } : { root: 0.88, fur: { top: 0.017 + c * 0.006, side: 0.006, comb: [0.15, -0.2, 0.8], kind: curl } };
    case 'undercut': return { root: 0.85, fur: { top: 0.034, side: 0.003, comb: curl === 2 ? NONE : [c < 0.5 ? 0.5 : -0.5, 0, -0.9], kind: curl } };
    case 'slick': return { root: 0.95, meshes: ['short04'] };
    case 'spiky': return { root: 0.9, fur: { top: 0.036, side: 0.009, comb: [0, 0.3, 0.25], kind: 3 } };
    case 'curly': return { root: 0.92, fur: { top: 0.036 + c * 0.012, side: 0.016, comb: [0, -0.1, 0.2], kind: 1 } };
    case 'fro': return { root: 0.95, fur: { top: 0.03 + c * 0.01, side: 0.02, comb: NONE, kind: 2 } };
    case 'afro': return { root: 0.97, fur: { top: 0.055 + c * 0.015, side: 0.044, comb: NONE, kind: 2 } };
    case 'braids': return { root: 0.75, fur: { top: 0.009, side: 0.008, comb: NONE, kind: 4 } };
    case 'locs': return { root: 0.9, meshes: ['locs'], fur: { top: 0.008, side: 0.006, comb: NONE, kind: 2 } };
    case 'bun': return { root: 0.95, meshes: ['bun'], fur: { top: 0.011, side: 0.007, comb: [0, 0.1, -1], kind: 0 } };
    case 'mullet': return { root: 0.95, meshes: ['short02', 'tail'] };
    case 'bob': return { root: 0.95, meshes: ['bob01'] };
    case 'wavy': return { root: 0.95, meshes: ['bob02'] };
    case 'long': return { root: 0.95, meshes: ['long01'] };
    case 'pony': return { root: 0.95, meshes: ['ponytail01'] };
    case 'pixie': return { root: 0.95, meshes: ['short02'] };
    case 'side': return { root: 0.95, fur: { top: 0.042, side: 0.011, comb: [c < 0.5 ? 1 : -1, 0.1, 0.25], kind: curl } };
    default: return { root: 0.95, meshes: [c < 0.5 ? 'short02' : 'short01'] };
  }
}
/** Which painted skin he has: fits his colour and his years (`old`: with some luck in it). Freckles and a face that is rough from shaving go with his look, a scar is rare. */
function complexion(row: number, old: number, rough: boolean, freckles: boolean, c: number, rare: number): string {
  const one = (l: string[]) => l[Math.floor(c * l.length)]!;
  if (row >= 7) return one(old > 35 ? ['darkOld', 'darkWarm', 'darkMid'] : ['dark', 'darkSoft', 'darkDeep', 'darkWarm', 'darkMid']);
  if (row >= 5) return one(old > 38 ? ['darkOld', 'older', 'brown'] : ['brown', 'brown', 'olive', 'darkWarm', 'bronze', 'darkMid']);
  if (rare < 0.025) return 'scar';
  if (rough && rare > 0.8) return 'rough';
  if (freckles && row < 3) return one(['freckled', 'ginger']);
  if (old > 41) return one(['lined', 'older', 'asianOld']);
  if (old > 34) return one(['older', 'asianOld', 'calm']);
  return one(row >= 3 ? ['bronze', 'olive', 'fair', 'asian', 'calm'] : ['light', 'fair', 'asian', 'calm', 'freckled', 'asianOld']);
}
/** No two hairlines are the same: high or low, back at the temples (more so with the years), with or without a peak. Barbers fade the sides of short hair. */
function hairline(id: number, age: number, l: Look, woman: boolean): [number, number, number, number] {
  // combed hair is a mesh of its own: the roots stay under it
  const under = ['short', 'slick', 'mullet', 'pony', 'long', 'bob', 'wavy', 'pixie'].includes(l.hs) ? 0.016 : 0;
  if (woman) return [0.004 - under, 0.004, 0, 0];
  const old = clamp((age - 24) / 14, 0, 1), sharp = l.tx === 3, fade = { shaved: 0.3, buzz: 0.75, crop: 0.95, undercut: 1, fro: 0.85, spiky: 0.6, short: 0.3, side: 0.65, curly: 0.6, braids: 0.7 }[l.hs] ?? 0.2;
  return [clamp(bell(id, 220) * 0.006, -0.012, 0.012) - old * 0.008 - under, sharp ? 0.002 + chance(id, 221) * 0.012 + old * 0.012 : 0.008 + chance(id, 221) * 0.022 + old * 0.024, chance(id, 222) < 0.35 ? 0.004 + chance(id, 223) * 0.008 : 0, fade * (0.6 + 0.4 * chance(id, 224))];
}
export function recipe(p: Pick<Person, 'id' | 'look' | 'age' | 'g'>, keeper: boolean, files: Pick<Files, 'axes' | 'tall'>): Recipe {
  const { id, look: l, age } = p, woman = p.g === 'f', f = l.fc, row = Math.max(0, skinRow(l)), m: Mix = {}, add = (o: Mix, k = 1) => { for (const [n, v] of Object.entries(o)) m[n] = (m[n] ?? 0) + v * k; };
  /** a slider of the drawn face, -1 to 1 */
  const s = (k: number) => clamp((f[k] ?? 0) / 3, -1, 1);
  for (const [k, n] of FACE.entries()) m[n] = bell(id, k + 10) * 0.4 * (CALM[n] ?? 1);
  add({ [SHAPES[f[0]!] ?? 'oval']: 0.35 + chance(id, 1) * 0.3 }); add(EYES[f[4]!] ?? {}, 0.8); add(NOSES[f[9]!] ?? {}, 0.8); add(MOUTHS[f[11]!] ?? {}, 0.8);
  add({ corners: 0.3, eyeH2: 0.12, browAngle: 0.1, headWide: s(1) * 0.3, jaw: s(2) * 0.6, chinWide: s(2) * 0.35, chinTall: s(3) * 0.35, chinOut: s(3) * 0.3, eyeBig: s(5) * 0.5, eyeGap: s(6) * 0.45, noseWide: s(10) * 0.4, noseDeep: s(10) * 0.35, noseLow: s(10) * 0.3, upFull: s(12) * 0.5, lowFull: s(12) * 0.5, mouthWide: s(13) * 0.55, earOut: s(14) * 0.45, earBig: s(14) * 0.35, dimples: f[17] ? 1 : 0, cleft: f[17] && chance(id, 2) < 0.4 ? 1 : 0, age: (age - 25) / 22 + bell(id, 3) * 0.15, fat: l.build * 0.45 + bell(id, 4) * 0.25 });
  // an athlete's face: lean cheeks, a firm jaw and open eyes
  if (!woman) add({ cheekFull: -0.3, cheekBones: 0.15, jaw: 0.2, eyeBig: 0.3, eyeH2: 0.3, fat: -0.3 });
  // many words stack on the same shapes, and at full strength they are no longer a face: each feature gives way towards its limit
  for (const n of Object.keys(m)) { const most = n === 'fat' || n === 'age' ? 1 : /^(nose|nostril|bridge|hump|greek|tipWide|flare|septum|ear|lobe)/.test(n) ? 0.3 : /^(eye|lid|fold|bags|brow|corners|bow|laugh|dimples|cleft|lowTall|upTall|lowFull|upFull|mouth|philtrum)/.test(n) ? 0.36 : 0.55; m[n] = most === 1 ? clamp(m[n]!, -1, 1) : most * Math.tanh((m[n]! * 0.75) / most); }
  // at rest a face is calm: most of these shapes pull the brows together and the mouth down
  if (!woman) add({ corners: 0.36, browAngle: 0.16, browUp: 0.16 });
  // the shapes were made for men: on a woman's face they would be far too strong
  if (woman) { for (const n of Object.keys(m)) m[n]! *= 0.3; add({ corners: 0.25, browAngle: 0.3, browUp: 0.35, eyeBig: 0.35, upFull: 0.2, lowFull: 0.2, noseBig: -0.25, noseWide: -0.2, jaw: -0.35, chinWide: -0.3 }); }
  // where his family comes from shows in the whole head and body, and goes with his skin only loosely
  const h = chance(id, 5); add({ african: row >= 7 ? 0.7 + 0.3 * h : row >= 5 ? 0.3 + 0.35 * h : row >= 3 ? 0.05 + 0.2 * h : 0.08 * h, asian: row >= 1 && row <= 5 && chance(id, 6) < 0.16 ? 0.35 + 0.4 * h : 0.12 * chance(id, 7) });
  const b = l.build; add({ muscle: clamp(0.15 + b + bell(id, 8) * 0.3, -0.5, 1), thin: clamp(0.05 - b + bell(id, 9) * 0.25, -0.5, 1), heavy: Math.max(0, b - 0.1) * 0.45, bulk: Math.max(0, b - 0.05) * 0.5, slight: Math.max(0, -b - 0.1), frame: clamp(bell(id, 200) * 0.3, -0.5, 0.5) });
  add({ neckWide: b * 0.3, neckDeep: b * 0.25 });
  // only managers are women. Her body and her softer face are one change of the base man, see bosses.mjs.
  if (woman) { for (const n of ['muscle', 'heavy', 'bulk', 'frame', 'neckWide', 'neckDeep']) m[n] = Math.min(m[n] ?? 0, 0.1) * 0.4; m.african! *= 0.55; m.asian! *= 0.6; m.woman = 1; }
  // his height, whatever else changed it. Goalkeepers are taller men.
  const now = files.tall + Object.entries(m).reduce((n, [k, v]) => n + v * (files.axes[k]?.tall ?? 0), 0), want = woman ? clamp(1.69 * l.tall, 1.55, 1.85) : clamp(1.815 * l.tall + (keeper ? 0.055 : 0), 1.66, 2.0), off = want - now; add(off > 0 ? { tall: off / files.axes.tall!.tall } : { short: off / files.axes.short!.tall });
  const c = cut(l, id), full = l.fh === 'beard', words = BROWS[f[7]!] ?? BROWS[0]!;
  return {
    // the referee and the managers have no habits with a kit, and no tattoos. About half the grown players have some.
    ...(!woman && id < 900000 && { dress: dressOf(id, keeper) }), ...(!woman && id < 900000 && age >= 20 && chance(id, 300) < 0.5 && { ink: Math.floor(chance(id, 301) * INKS) }), mix: m, row, relief: woman ? 0 : clamp(0.9 + l.build * 0.5 + bell(id, 210) * 0.25 - Math.max(0, age - 32) * 0.02, 0.3, 1.5), hair: l.hair, eyes: EYE[l.eye] ?? 'brown', brows: `brows${words[Math.floor(chance(id, 91) * words.length)]!}`, skin: woman ? (row >= 7 ? 'darkSoft' : row >= 5 ? 'brown' : row >= 3 ? 'olive' : 'calm') : complexion(row, age + chance(id, 92) * 12, full || l.fh === 'stubble', (f[15] ?? 0) > 0, chance(id, 93), chance(id, 96)),
    meshes: c.meshes ?? [], fur: c.fur, line: hairline(id, age, l, !!woman), freckles: row < 4 ? (f[15] ?? 0) / 2 : 0,
    // everybody shaves, but it still shows a little on grown men
    roots: [c.root, full ? 0.9 : l.fh === 'stubble' ? 0.42 + chance(id, 94) * 0.2 : age > 20 && !woman ? 0.05 + chance(id, 94) * 0.1 : 0, full || l.fh === 'goatee' ? 0.9 : 0, l.fh === 'mous' ? 0.9 : 0], beard: full ? 0.003 + chance(id, 95) * 0.0055 : l.fh === 'goatee' || l.fh === 'mous' ? 0.0035 : l.fh === 'stubble' ? 0.0012 : 0,
  };
}

const LIMIT = 0.12, /** how far a glove reaches up his arm, and how thick it is, in metres */ CUFF = 0.055, PADDING = 0.011, /** how far up the arm a real glove covers the skin */ HIDDEN = 0.038;
/** how far a point is up the arm from the wrist. Below 0 it is on the hand, and it is 9 anywhere else on the body. */
function upArm(p: ArrayLike<number>, i: number, heads: readonly (readonly number[])[], order: string[]): { t: number; to: number[] } {
  const s = p[i * 3]! > 0 ? 'L' : 'R', w = heads[order.indexOf(`wrist.${s}`)]!, e = heads[order.indexOf(`lowerarm02.${s}`)]!, d = [0, 1, 2].map((k) => e[k]! - w[k]!), l = Math.hypot(...d), to = d.map((v) => v / l), t = to.reduce((n, v, k) => n + v * (p[i * 3 + k]! - w[k]!), 0);
  return { t: Math.abs(p[i * 3]!) > Math.abs(e[0]!) * 0.85 ? t : 9, to };
}
/** which triangles are his hands, or have hair on them. The same for everybody. */
interface Extras { gloves: BufferAttribute; /** how far each point is up his arm: where the strap of a glove is */ cuff: BufferAttribute; scalp: BufferAttribute; beard: BufferAttribute }
const shared = new WeakMap<BufferGeometry, Extras>();
function extras(skin: BufferGeometry, { order, heads }: Pick<Files, 'order' | 'heads'>): Extras {
  let o = shared.get(skin);
  if (!o) {
    const at = skin.getAttribute('position').array, mask = skin.getAttribute('mask'), uv = skin.getAttribute('uv'), old = skin.index!.array, hand: number[] = [], scalp: number[] = [], beard: number[] = [], list = (l: number[]) => new BufferAttribute(Uint16Array.from(l), 1);
    const cuff = Float32Array.from({ length: at.length / 3 }, (_, v) => upArm(at, v, heads, order).t);
    for (let i = 0; i < old.length; i += 3) { const t = [old[i]!, old[i + 1]!, old[i + 2]!]; if (t.some((v) => cuff[v]! < CUFF)) hand.push(...t); if (t.some((v) => mask.getX(v) > LIMIT || (uv.getX(v) < 0.31 && Math.abs(uv.getY(v) - 0.5) < 0.2))) scalp.push(...t); if (t.some((v) => mask.getY(v) > LIMIT || (uv.getX(v) > 0.485 && uv.getX(v) < 0.68 && Math.abs(uv.getY(v) - 0.5) < 0.095))) beard.push(...t); }
    shared.set(skin, (o = { gloves: list(hand), cuff: new BufferAttribute(cuff, 1), scalp: list(scalp), beard: list(beard) }));
  }
  return o;
}
/** which points lie on the same spot, so that light runs smoothly over a seam in the picture */
const seams = new WeakMap<BufferGeometry, Uint16Array>();
const seam = (g: BufferGeometry): Uint16Array => {
  let o = seams.get(g);
  if (!o) { const p = g.getAttribute('position').array, at = new Map<string, number>(); o = new Uint16Array(p.length / 3); for (let i = 0; i < o.length; i++) { const k = `${Math.round(p[i * 3]! * 1e5)},${Math.round(p[i * 3 + 1]! * 1e5)},${Math.round(p[i * 3 + 2]! * 1e5)}`; if (!at.has(k)) at.set(k, i); o[i] = at.get(k)!; } seams.set(g, o); }
  return o;
};
function smooth(g: BufferGeometry, p: ArrayLike<number>): Float32Array {
  const same = seam(g), idx = g.index!.array, n = new Float32Array(same.length * 3);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i]! * 3, b = idx[i + 1]! * 3, c = idx[i + 2]! * 3, ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const v of [idx[i]!, idx[i + 1]!, idx[i + 2]!]) { const k = same[v]! * 3; n[k]! += x; n[k + 1]! += y; n[k + 2]! += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1; n[i]! /= l; n[i + 1]! /= l; n[i + 2]! /= l; }
  for (let i = same.length - 1; i >= 0; i--) { const k = same[i]! * 3; n[i * 3] = n[k]!; n[i * 3 + 1] = n[k + 1]!; n[i * 3 + 2] = n[k + 2]!; }
  return n;
}
const plain = new WeakMap<BufferGeometry, Float32Array>();
/** His body in three levels of detail. Bones move with it, so every movement fits him. */
export function grow(files: Files, r: Pick<Recipe, 'mix' | 'brows' | 'meshes' | 'dress'>, keeper = false, clothes = ['shirt', 'shorts', 'socks', 'boots']): Body {
  const mix = Object.entries(r.mix).filter(([k, v]) => files.axes[k] && Math.abs(v) > 0.004), heads = files.heads.map((h) => [...h] as [number, number, number]), move = new Float32Array(heads.length * 3); let tall = files.tall;
  for (const [k, v] of mix) { const a = files.axes[k]!; tall += a.tall * v; if (a.heads) for (let i = 0; i < move.length; i++) move[i]! += a.heads[i]! * v; }
  heads.forEach((h, i) => { for (let k = 0; k < 3; k++) h[k]! += move[i * 3 + k]!; });
  const own: BufferAttribute[] = [], levels: [Parts, Parts, Parts] = [{}, {}, {}], worn = clothes.includes('shirt') ? r.dress : undefined, layers = worn ? layersOf(worn, files) : [], wear = ['skin', ...clothes, 'eyes', 'lashes', r.brows, ...r.meshes];
  for (const name of wear) {
    const base = files.parts[name]!, g = base.levels[0]!, P = Float32Array.from(g.getAttribute('position').array), si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array;
    // first every point goes with its bones, then come the changes of the shape itself
    for (let i = 0, n = P.length / 3; i < n; i++) for (let c = 0; c < 4; c++) { const w = sw[i * 4 + c]! / 255; if (!w) continue; const b = si[i * 4 + c]! * 3; P[i * 3]! += move[b]! * w; P[i * 3 + 1]! += move[b + 1]! * w; P[i * 3 + 2]! += move[b + 2]! * w; }
    for (const [k, v] of mix) { const d = files.axes[k]!.parts[name]; if (!d) continue; const s = (d.s * v) / 32767; for (let q = 0; q < d.i.length; q++) { const i = d.i[q]! * 3; P[i]! += d.d[q * 3]! * s; P[i + 1]! += d.d[q * 3 + 1]! * s; P[i + 2]! += d.d[q * 3 + 2]! * s; } }
    if (worn) shaped(name, P, g, worn, files);
    // light: as it was made, changed by as much as the shape has changed
    let was = plain.get(g); if (!was) plain.set(g, (was = smooth(g, g.getAttribute('position').array)));
    const now = smooth(g, P), made = g.getAttribute('normal').array, N = new Int8Array(made.length);
    for (let i = 0; i < P.length / 3; i++) { const x = made[i * 4]! / 127 + now[i * 3]! - was[i * 3]!, y = made[i * 4 + 1]! / 127 + now[i * 3 + 1]! - was[i * 3 + 1]!, z = made[i * 4 + 2]! / 127 + now[i * 3 + 2]! - was[i * 3 + 2]!, l = Math.hypot(x, y, z) || 1; N[i * 4] = Math.round((x / l) * 127); N[i * 4 + 1] = Math.round((y / l) * 127); N[i * 4 + 2] = Math.round((z / l) * 127); }
    const position = new BufferAttribute(P, 3), normal = new BufferAttribute(N, 4, true), like = (index: BufferAttribute, p = position, o = new BufferGeometry()) => { for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, a); o.setAttribute('position', p); o.setAttribute('normal', normal); return o.setIndex(index); }, as = name.startsWith('brows') ? 'brows' : name;
    own.push(position, normal);
    base.levels.forEach((l, i) => { if (l) levels[i]![as] = like(l.index!); });
    for (const x of layers) {
      if (x.of !== name) continue;
      const Q = P.slice(); for (let i = 0; i < Q.length / 3; i++) for (let k = 0; k < 3; k++) Q[i * 3 + k]! += (N[i * 4 + k]! / 127) * x.out;
      x.trim(Q, g); const at = new BufferAttribute(Q, 3); own.push(at);
      base.levels.forEach((l, i) => { if (l) levels[i]![x.name] = like(x.index(l), at); if (l && x.name === 'shin') levels[i]!.shin!.setAttribute('uv', skinPlaces(g, files)); });
    }
    if (name === 'skin') {
      if (keeper && files.glove) {
        // the gloves take the place of his hands: the skin that would be inside them is left out
        const worn = glovesOn(files, files.glove, heads, g, P); for (const a of Object.values(worn.attributes)) own.push(a as BufferAttribute);
        const bare = Array.from({ length: P.length / 3 }, (_, i) => upArm(P, i, heads, files.order).t >= HIDDEN);
        base.levels.forEach((l, i) => { if (!l) return; const old = l.index!.array, keep: number[] = []; for (let k = 0; k < old.length; k += 3) if (bare[old[k]!] || bare[old[k + 1]!] || bare[old[k + 2]!]) keep.push(old[k]!, old[k + 1]!, old[k + 2]!); levels[i]!.skin!.setIndex(keep); const one = new BufferGeometry(); for (const [n, a] of Object.entries(worn.attributes)) one.setAttribute(n, a); levels[i]!.gloves = one.setIndex(worn.index!.clone()); });
      } else if (keeper) {
        const G = P.slice(); for (let i = 0; i < G.length; i++) G[i]! += (N[Math.floor(i / 3) * 4 + (i % 3)]! / 127) * PADDING;
        // the points past the end come back to it, or the end would be as ragged as the triangles are
        for (let i = 0; i < G.length / 3; i++) { const { t, to } = upArm(G, i, heads, files.order); if (t > CUFF && t < 9) for (let k = 0; k < 3; k++) G[i * 3 + k]! -= to[k]! * (t - CUFF); }
        const at = new BufferAttribute(G, 3); own.push(at); base.levels.forEach((l, i) => { const x = extras(l!, files); levels[i]!.gloves = like(x.gloves, at).setAttribute('cuff', x.cuff); });
      }
      base.levels.forEach((l, i) => { const x = extras(l!, files); for (const k of ['scalp', 'beard'] as const) { const o = new InstancedBufferGeometry(); o.instanceCount = LAYERS[k][i]!; levels[i]![k] = like(x[k], position, o); } });
    }
  }
  // what everybody shares must stay on the graphics card when one man goes
  return { heads, tall, levels, end: () => { for (const l of levels) for (const g of Object.values(l)) { for (const [k, a] of Object.entries(g.attributes)) if (!own.includes(a as BufferAttribute)) g.deleteAttribute(k); g.dispose(); } } };
}
