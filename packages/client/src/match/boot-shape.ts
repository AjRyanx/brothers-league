/**
 * The shoe we have is a running shoe: a thick sole that rocks, and a tall round toe. Here it is made into a football boot when
 * the men are loaded: a thin flat plate, a lower and narrower toe, and studs under it. The foot of the sock inside it goes the
 * same way, so that it stays inside.
 */
import { BufferAttribute, type BufferGeometry } from 'three';
import type { Files } from './men-files.ts';

const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** his feet stand this far to each side */
const MID = 0.2035;
/** how high the underside of the shoe is, from heel to toe (z, y) */
const FLOOR = [[-0.05, 0.011], [-0.01, 0.006], [0.03, 0.004], [0.09, 0.002], [0.13, 0], [0.15, 0], [0.17, 0.003], [0.19, 0.007], [0.21, 0.012], [0.23, 0.017]] as const;
const floor = (z: number): number => { let i = 1; while (i < FLOOR.length - 1 && z > FLOOR[i]![0]) i++; const [a, b] = [FLOOR[i - 1]!, FLOOR[i]!], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
/** the underside of the plate: the studs go from here to the ground */
export const plate = (z: number): number => 0.0135 + 0.006 * smooth(0.16, 0.23, z);

function move(P: Float32Array, i: number, narrow: number): void {
  const x = P[i]!, y = P[i + 1]!, z = P[i + 2]!, w = 1 - smooth(0.075, 0.13, y); if (!w) return;
  const low = 1 - smooth(0.012, 0.05, y - floor(z)), front = smooth(0.06, 0.14, z), tip = smooth(0.15, 0.228, z);
  // flat under him, in place of the rocker
  let ny = y + (plate(z) - floor(z)) * low;
  // a low toe
  ny -= Math.max(0, ny - plate(z)) * (0.33 * front) * (1 - low * 0.5);
  // and narrower, most where the running shoe spreads out, and coming to a point
  const wide = narrow * (0.87 - 0.05 * low - 0.2 * tip * tip), side = Math.sign(x), dx = Math.abs(x) - MID;
  P[i] = x + (side * (MID + dx * wide) - x) * w; P[i + 1] = y + (ny - y) * w; P[i + 2] = z + (z > 0.16 ? (z - 0.16) * 0.16 : 0) * w;
}

/** where his studs are: how far along, and how far from the middle of the foot */
const STUDS: readonly (readonly [number, number])[] = [[-0.03, -0.02], [-0.03, 0.02], [0.012, -0.027], [0.012, 0.027], [0.092, -0.033], [0.092, 0.035], [0.138, -0.035], [0.138, 0.035], [0.182, -0.022], [0.182, 0.022], [0.204, 0]];
const SIDES = 7;

function normals(P: Float32Array, idx: ArrayLike<number>): Int8Array {
  const n = P.length / 3, spot = new Map<string, number>(), same = new Int32Array(n), sum = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3]! * 1e5)},${Math.round(P[i * 3 + 1]! * 1e5)},${Math.round(P[i * 3 + 2]! * 1e5)}`; if (!spot.has(k)) spot.set(k, i); same[i] = spot.get(k)!; }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]! * 3, b = idx[t + 1]! * 3, c = idx[t + 2]! * 3, ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!, vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!, f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let e = 0; e < 3; e++) { const o = same[idx[t + e]!]! * 3; for (let k = 0; k < 3; k++) sum[o + k] = sum[o + k]! + f[k]!; }
  }
  const out = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) { const o = same[i]! * 3, l = Math.hypot(sum[o]!, sum[o + 1]!, sum[o + 2]!) || 1; for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round((sum[o + k]! / l) * 127); }
  return out;
}

/** Called once, when the men are loaded. Nothing to do for bodies without boots. */
export function boot<F extends Pick<Files, 'parts' | 'axes'>>(files: F): F {
  const part = files.parts.boots, socks = files.parts.socks?.levels[0]; if (!part) return files;
  if (socks) { const at = socks.getAttribute('position'), P = at.array as Float32Array; for (let i = 0; i < P.length; i += 3) move(P, i, 0.945); at.needsUpdate = true; }
  const g = part.levels[0]!, old = g.getAttribute('position').array, n = old.length / 3, shod = Float32Array.from(old);
  for (let i = 0; i < n * 3; i += 3) move(shod, i, 1);

  // the foot of the sock bends exactly as the boot round it does, or it would come through
  if (socks) {
    const P = socks.getAttribute('position').array, si = socks.getAttribute('skinIndex') as BufferAttribute, sw = socks.getAttribute('skinWeight') as BufferAttribute, bi = g.getAttribute('skinIndex').array, bw = g.getAttribute('skinWeight').array;
    for (let v = 0; v < P.length / 3; v++) {
      if (P[v * 3 + 1]! > 0.085) continue;
      let near = 0, best = Infinity; for (let i = 0; i < n; i++) { const d = (shod[i * 3]! - P[v * 3]!) ** 2 + (shod[i * 3 + 1]! - P[v * 3 + 1]!) ** 2 + (shod[i * 3 + 2]! - P[v * 3 + 2]!) ** 2; if (d < best) { best = d; near = i; } }
      for (let k = 0; k < 4; k++) { (si.array as Uint8Array)[v * 4 + k] = bi[near * 4 + k]!; (sw.array as Uint8Array)[v * 4 + k] = bw[near * 4 + k]!; }
    }
    si.needsUpdate = sw.needsUpdate = true;
  }

  // the studs: each hangs on the point of the plate that is nearest to it, and goes wherever that goes
  const from: number[] = [], studs: number[] = [], faces: number[] = [];
  for (const s of [1, -1]) for (const [z, dx] of STUDS) {
    const x = s * (MID + dx), top = plate(z) + 0.004, start = n + from.length;
    let near = 0, best = Infinity; for (let i = 0; i < n; i++) { const d = (shod[i * 3]! - x) ** 2 + (shod[i * 3 + 2]! - z) ** 2 + 4 * (shod[i * 3 + 1]! - plate(z)) ** 2; if (d < best) { best = d; near = i; } }
    // two rings and the foot of the stud. A ring of its own for the foot keeps its edge sharp.
    for (const [r, y] of [[0.0082, top], [0.0052, 0.0004], [0.0052, 0.0004]] as const) for (let k = 0; k < SIDES; k++) { const a = (k / SIDES) * Math.PI * 2; studs.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); from.push(near); }
    studs.push(x, 0, z); from.push(near);
    for (let k = 0; k < SIDES; k++) { const a = start + k, b = start + ((k + 1) % SIDES); faces.push(a, b, a + SIDES, b, b + SIDES, a + SIDES, a + SIDES * 2, b + SIDES * 2, start + SIDES * 3); }
  }
  const m = n + from.length, position = new Float32Array(m * 3); position.set(shod); position.set(studs, n * 3);
  // boots.ts knows a stud by a place below the ground
  const home = Float32Array.from(position); for (let i = n; i < m; i++) home[i * 3 + 1] = -1;
  const grown = <A extends Float32Array | Uint8Array | Int8Array>(a: BufferAttribute): BufferAttribute => { const size = a.itemSize, out = new (a.array.constructor as new (l: number) => A)(m * size); out.set(a.array as A); for (let i = n; i < m; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.array[from[i - n]! * size + k]!; return new BufferAttribute(out, size, a.normalized); };
  const shared: Record<string, BufferAttribute> = { position: new BufferAttribute(position, 3), home: new BufferAttribute(home, 3) };
  for (const name of ['uv', 'skinIndex', 'skinWeight']) shared[name] = grown(g.getAttribute(name) as BufferAttribute);
  const index = part.levels.map((l, i) => l && [...l.index!.array, ...(i < 2 ? faces : [])]);
  shared.normal = new BufferAttribute(normals(position, index[0]!), 4, true);
  part.levels.forEach((l, i) => { if (!l) return; for (const [name, a] of Object.entries(shared)) (l as BufferGeometry).setAttribute(name, a); l.setIndex(new BufferAttribute(Uint16Array.from(index[i]!), 1)); });

  // and a change of his shape moves a stud as it moves the point it hangs on
  for (const axis of Object.values(files.axes)) {
    const d = axis.parts.boots; if (!d) continue;
    const at = new Map(Array.from(d.i, (v, q) => [v, q])), more = from.flatMap((v, j) => (at.has(v) ? [[n + j, at.get(v)!] as const] : [])), I = new (d.i.constructor as new (l: number) => typeof d.i)(d.i.length + more.length), D = new (d.d.constructor as new (l: number) => typeof d.d)(I.length * 3);
    I.set(d.i); D.set(d.d); more.forEach(([v, q], j) => { I[d.i.length + j] = v; for (let k = 0; k < 3; k++) D[(d.i.length + j) * 3 + k] = d.d[q * 3 + k]!; });
    axis.parts.boots = { ...d, i: I, d: D };
  }
  return files;
}
