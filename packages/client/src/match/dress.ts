/** How each man wears his kit: socks, tape, undershirt, sleeves, shirt and shorts. It is his own habit, so it is the same in every match and every picture. */
import { BufferAttribute, BufferGeometry, DoubleSide, type Material, MeshStandardMaterial, Vector3 } from 'three';
import type { Kit } from '@bl/art';
import type { Files } from './men-files.ts';

export interface Dress {
  /** where the top of his socks is: below the knee, over it, or rolled down to the shin */ socks: 'up' | 'high' | 'low';
  /** white grip socks showing at the ankle */ grip: boolean; tape: boolean; arms: 'bare' | 'under' | 'rolled'; tucked: boolean; shorts: 'short' | 'usual' | 'baggy';
}
const chance = (id: number, n: number): number => { let a = Math.imul(id + 11, 0x9e3779b1) ^ Math.imul(n + 3, 0x85ebca6b); a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d); a = Math.imul(a ^ (a >>> 12), 0x297a2d39); return ((a ^ (a >>> 15)) >>> 0) / 4294967296; };
/** A goalkeeper has gloves and his own sleeves, so only his legs and his shirt differ */
export function dressOf(id: number, keeper: boolean): Dress {
  const s = chance(id, 1), a = chance(id, 2), h = chance(id, 3), socks = s < 0.1 ? 'high' : s < 0.18 ? 'low' : 'up';
  return {
    // nobody rolls his socks down without grip socks under them
    socks, grip: socks === 'low' || chance(id, 4) < 0.25, tape: !keeper && chance(id, 5) < 0.25,
    arms: keeper ? 'bare' : a < 0.15 ? 'under' : a < 0.27 ? 'rolled' : 'bare', tucked: chance(id, 6) < 0.35, shorts: h < 0.28 ? 'short' : h < 0.38 ? 'baggy' : 'usual',
  };
}

/** The parts that are laid over him, or cut out of what he wears, and what they are made of. The names are those of Man's clothes. */
export function extrasOf(k: Kit): Record<'under' | 'tape' | 'grip' | 'highsock' | 'hightrim', Material> {
  const cloth = (c: string, roughness = 0.82) => new MeshStandardMaterial({ color: c, roughness, side: DoubleSide });
  return { under: cloth(k.sleeve), tape: cloth('#e9e7e0', 0.7), grip: cloth('#efeee8'), highsock: cloth(k.sock, 0.85), hightrim: cloth(k.shirt === k.sock ? k.second : k.shirt, 0.85) };
}

/** which triangles of a piece of the base man are wanted. The same for everybody, so it is worked out once. */
const cuts = new WeakMap<BufferAttribute, Map<string, BufferAttribute>>();
function cut(g: BufferGeometry, key: string, want: (i: number) => boolean): BufferAttribute {
  const index = g.index!; let of = cuts.get(index); if (!of) cuts.set(index, (of = new Map()));
  let o = of.get(key);
  if (!o) { const ix = index.array, keep: number[] = [], ok = Array.from({ length: g.getAttribute('position').count }, (_, i) => want(i)); for (let t = 0; t < ix.length; t += 3) if (ok[ix[t]!] && ok[ix[t + 1]!] && ok[ix[t + 2]!]) keep.push(ix[t]!, ix[t + 1]!, ix[t + 2]!); of.set(key, (o = new BufferAttribute(Uint16Array.from(keep), 1))); }
  return o;
}

/** how much of a point goes with bones whose names fit */
const goes = (g: BufferGeometry, order: readonly string[], re: RegExp) => { const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'); return (i: number): number => { let s = 0; for (let c = 0; c < 4; c++) if (re.test(order[si.getComponent(i, c)]!)) s += sw.getComponent(i, c); return s; }; };
/** metres along an arm of the base man, from the joint `a` towards `b` */
function along(files: Pick<Files, 'order' | 'heads'>, a: string, b: string): (x: number, y: number, z: number) => { t: number; dir: Vector3 } {
  const H = (n: string) => new Vector3(...files.heads[files.order.indexOf(n)]!), at = ['L', 'R'].map((s) => { const from = H(`${a}.${s}`); return { from, dir: H(`${b}.${s}`).sub(from).normalize() }; });
  return (x, y, z) => { const { from, dir } = at[x > 0 ? 0 : 1]!; return { t: (x - from.x) * dir.x + (y - from.y) * dir.y + (z - from.z) * dir.z, dir }; };
}

/** where a rolled sleeve ends, down his arm from the shoulder. The captain's band is above it. */
const ROLLED = 0.135;
/**
 * What his habits do to one of his clothes: the shirt that is tucked in or rolled up, the shorts that are short or loose.
 * `P`: its points on this man, which are changed. `g`: the same on the base man, by which a place is known.
 */
export function shaped(name: string, P: Float32Array, g: BufferGeometry, d: Dress, files: Pick<Files, 'order' | 'heads'>): void {
  const base = g.getAttribute('position');
  if (name === 'shirt' && d.tucked) for (let i = 0; i < base.count; i++) { const y = base.getY(i); if (y >= 1.01) continue; const k = Math.min(1, (1.01 - y) / 0.04); P[i * 3 + 1]! += (1.01 - y) * 0.8; P[i * 3]! *= 1 - 0.045 * k; P[i * 3 + 2] = 0.022 + (P[i * 3 + 2]! - 0.022) * (1 - 0.045 * k); }
  if (name === 'shirt' && d.arms === 'rolled') {
    const arm = goes(g, files.order, /^(upperarm|lowerarm)/), far = along(files, 'upperarm01', 'lowerarm01');
    // the end of the sleeve is pushed up the arm, which leaves a clean edge
    for (let i = 0; i < base.count; i++) { if (arm(i) < 0.5) continue; const { t, dir } = far(base.getX(i), base.getY(i), base.getZ(i)), over = t - ROLLED; if (over > 0) { P[i * 3]! -= dir.x * over; P[i * 3 + 1]! -= dir.y * over; P[i * 3 + 2]! -= dir.z * over; } }
  }
  if (name === 'shorts' && d.shorts !== 'usual') for (let i = 0; i < base.count; i++) {
    const y = base.getY(i), x = base.getX(i), down = Math.max(0, Math.min(1, (0.86 - y) / 0.14)); if (!down) continue;
    if (d.shorts === 'short') P[i * 3 + 1]! += Math.max(0, 0.8 - y) * 0.45;
    else { const top = files.heads[files.order.indexOf(`upperleg01.${x > 0 ? 'L' : 'R'}`)]!, wide = 1 + 0.11 * down; P[i * 3] = top[0] + (P[i * 3]! - top[0]) * wide; P[i * 3 + 2] = top[2] + (P[i * 3 + 2]! - top[2]) * wide; P[i * 3 + 1]! -= 0.012 * down; }
  }
}

/** Bare leg below where his skin ends has no place in the picture of his skin: it borrows the one as far above the end */
const borrowed = new WeakMap<BufferGeometry, BufferAttribute>();
export function skinPlaces(socks: BufferGeometry, files: Pick<Files, 'order' | 'parts'>): BufferAttribute {
  let o = borrowed.get(socks);
  if (!o) {
    const skin = files.parts.skin!.levels[0]!, P = skin.getAttribute('position'), U = skin.getAttribute('uv'), p = socks.getAttribute('position'), leg = goes(skin, files.order, /^(upperleg|lowerleg)/), low = skinFrom(files);
    const near = [...new Set(skin.index!.array)].filter((i) => leg(i) > 0.5 && P.getY(i) < low + 0.3), out = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = low + Math.abs(p.getY(i) - low), z = p.getZ(i); let best = near[0]!, far = Infinity;
      for (const k of near) { const d = (P.getX(k) - x) ** 2 + (P.getY(k) - y) ** 2 + (P.getZ(k) - z) ** 2; if (d < far) { far = d; best = k; } }
      out[i * 2] = U.getX(best); out[i * 2 + 1] = U.getY(best);
    }
    borrowed.set(socks, (o = new BufferAttribute(out, 2)));
  }
  return o;
}
/** A second layer just over him, or a part of what he wears: of which piece, which triangles, how far out (metres), and where its edges are */
export interface Layer {
  name: keyof ReturnType<typeof extrasOf> | 'shin' | 'socks'; of: 'skin' | 'socks'; index: (g: BufferGeometry) => BufferAttribute; out: number;
  /** its points that lie past an end come back to it, or the edge would be as ragged as the triangles are. `P`: its points on this man. */
  trim: (P: Float32Array, g: BufferGeometry) => void;
}
export function layersOf(d: Dress, files: Pick<Files, 'order' | 'heads' | 'parts'>): Layer[] {
  const out: Layer[] = [];
  /** between `lo` and `hi`, both measured by `at`; `back` moves a point of him by so many metres of that */
  const put = (name: Layer['name'], of: Layer['of'], far: number, key: string, lo: number, hi: number, part: (g: BufferGeometry) => (i: number) => boolean, at: (g: BufferGeometry) => (i: number) => { t: number; dir: { x: number; y: number; z: number } }) =>
    out.push({
      name, of, out: far,
      index: (g) => { const is = part(g), t = at(g); return cut(g, key, (i) => is(i) && t(i).t > lo - REACH && t(i).t < hi + REACH); },
      trim: (P, g) => { const is = part(g), t = at(g); for (let i = 0; i < P.length / 3; i++) { if (!is(i)) continue; const { t: v, dir } = t(i), over = v > hi ? v - hi : v < lo ? v - lo : 0; if (over && Math.abs(over) <= REACH) { P[i * 3]! -= dir.x * over; P[i * 3 + 1]! -= dir.y * over; P[i * 3 + 2]! -= dir.z * over; } } },
    });
  const up = { x: 0, y: 1, z: 0 }, height = (g: BufferGeometry) => { const p = g.getAttribute('position'); return (i: number) => ({ t: p.getY(i), dir: up }); };
  const all = () => () => true, leg = (g: BufferGeometry) => { const l = goes(g, files.order, /^(upperleg|lowerleg)/); return (i: number) => l(i) > 0.5; };
  const arm = (g: BufferGeometry) => { const a = goes(g, files.order, /^(upperarm|lowerarm|wrist)/); return (i: number) => a(i) > 0.5; };
  /** metres up his arm from the wrist */
  const wrist = (g: BufferGeometry) => { const p = g.getAttribute('position'), t = along(files, 'wrist', 'lowerarm02'); return (i: number) => t(p.getX(i), p.getY(i), p.getZ(i)); };
  if (d.socks === 'high') { put('highsock', 'skin', 0.0045, 'high', 0.3, 0.655, leg, height); put('hightrim', 'skin', 0.0055, 'trim', 0.617, 0.645, leg, height); }
  // bare leg only up to where his own skin begins again, or its edge would show over it
  if (d.socks === 'low') { put('shin', 'socks', -0.005, 'shin', 0.29, skinFrom(files) + 0.07, all, height); put('socks', 'socks', 0, 'low', -1, 0.34, all, height); }
  if (d.grip) put('grip', 'socks', 0.003, 'grip', -1, 0.21, all, height);
  if (d.tape) put('tape', 'skin', 0.0038, 'tape', -0.004, 0.064, arm, wrist);
  if (d.arms === 'under') put('under', 'skin', 0.0028, 'under', 0.012, 9, arm, wrist);
  return out;
}
/** how far past an end a triangle may reach and still be part of it */
const REACH = 0.035;
/** the height at which the skin of his legs begins: below it the socks hide it, and it is not there */
function skinFrom({ parts, order }: Pick<Files, 'order' | 'parts'>): number {
  const g = parts.skin!.levels[0]!, p = g.getAttribute('position'), leg = goes(g, order, /^(upperleg|lowerleg)/);
  let low = 9; for (const i of g.index!.array) if (leg(i) > 0.5 && p.getY(i) < low) low = p.getY(i);
  return low + 0.012;
}
