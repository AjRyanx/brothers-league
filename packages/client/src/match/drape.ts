/**
 * Shirt and shorts as cloth. Each garment has a lighter mesh of points (the cage) that falls, swings and stretches on its own,
 * and the fine cloth that is seen hangs on it. Every point has the place his bones would give it, may leave that place only so far
 * (not at all at the neck, a hand's width at the hem), may not sink into him, and is pushed aside by thighs and upper arms.
 * Over the shoulders the place the bones give is smoothed first, so that a swung arm does not leave a ball of cloth behind.
 */
import { BufferAttribute, type BufferGeometry, Matrix4 } from 'three';
import type { Man } from './man.ts';

export interface Cage {
  /** which points of the garment the cage is made of */ ids: Uint16Array; tri: Uint16Array;
  /** pairs of points that keep their distance, and how firmly */ link: Uint16Array; firm: Float32Array;
  /** who is beside whom: from `first[i]` to `first[i + 1]` in `beside` */ first: Uint32Array; beside: Uint16Array;
  /** how far each may leave its place, how deep it may sink, and how much its place is smoothed (metres, metres, 0 to 1) */ far: Float32Array; deep: Float32Array; mush: Float32Array;
  /** those whose place is smoothed, and those around them */ soft: Uint16Array;
}
const cages = new WeakMap<object, Cage>();
export const cageOf = (g: BufferGeometry): Cage | undefined => cages.get(g.getAttribute('home'));

const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** how much each corner of a triangle counts for the point on it that is closest to p */
function closest(p: ArrayLike<number>, i: number, q: ArrayLike<number>, a: number, b: number, c: number, out: number[]): number {
  const px = p[i]!, py = p[i + 1]!, pz = p[i + 2]!, ax = q[a]!, ay = q[a + 1]!, az = q[a + 2]!, abx = q[b]! - ax, aby = q[b + 1]! - ay, abz = q[b + 2]! - az, acx = q[c]! - ax, acy = q[c + 1]! - ay, acz = q[c + 2]! - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let v = 0, w = 0;
  if (d1 > 0 || d2 > 0) {
    const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz, cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    const va = d3 * d6 - d5 * d4, vb = d5 * d2 - d1 * d6, vc = d1 * d4 - d3 * d2;
    if (d3 >= 0 && d4 <= d3) v = 1;
    else if (d6 >= 0 && d5 <= d6) w = 1;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3);
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6);
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6)); v = 1 - w; }
    else { const k = 1 / (va + vb + vc); v = vb * k; w = vc * k; }
  }
  out[0] = 1 - v - w; out[1] = v; out[2] = w;
  return (apx - abx * v - acx * w) ** 2 + (apy - aby * v - acy * w) ** 2 + (apz - abz * v - acz * w) ** 2;
}

/**
 * Makes the cage of one garment out of its coarser faces, and tells every fine point where it hangs: attributes `knot` (three points of
 * the cage) and `tie` (how much of each). `home`: the fine points as they lie on the base man.
 */
export function cage(kind: 'shirt' | 'shorts', home: BufferAttribute, normal: ArrayLike<number>, faces: readonly number[], armed: ArrayLike<number> | undefined, edge: ArrayLike<number>, shoulder: ArrayLike<number>): { knot: BufferAttribute; tie: BufferAttribute } {
  const p = home.array, ids = Uint16Array.from(new Set(faces)), at = new Map(Array.from(ids, (v, i) => [v, i])), tri = Uint16Array.from(faces, (v) => at.get(v)!), n = ids.length;
  const near = Array.from({ length: n }, () => new Set<number>()), sides = new Map<number, number[]>();
  for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e]!, b = tri[t + ((e + 1) % 3)]!, c = tri[t + ((e + 2) % 3)]!, k = Math.min(a, b) * 65536 + Math.max(a, b); near[a]!.add(b); near[b]!.add(a); (sides.get(k) ?? sides.set(k, []).get(k)!).push(c); }
  const link: number[] = [], firm: number[] = [];
  for (const [k, across] of sides) { link.push(Math.floor(k / 65536), k % 65536); firm.push(0.8); /* and over the edge, so that it does not fold up like paper */ if (across.length === 2) { link.push(across[0]!, across[1]!); firm.push(0.22); } }
  const first = new Uint32Array(n + 1), beside: number[] = []; near.forEach((s, i) => { first[i] = beside.length; beside.push(...s); }); first[n] = beside.length;
  const far = new Float32Array(n), deep = new Float32Array(n), mush = new Float32Array(n);
  ids.forEach((v, i) => {
    const x = Math.abs(p[v * 3]!), y = p[v * 3 + 1]!, z = p[v * 3 + 2]!;
    if (kind === 'shorts') { far[i] = 0.055 * smooth(0.96, 0.72, y); deep[i] = 0.004; return; }
    const sleeve = smooth(0.3, 0.7, armed![v]!), body = 0.022 * smooth(1.4, 1.24, y) + 0.028 * smooth(1.24, 1.1, y) + 0.055 * smooth(1.12, 0.95, y), arm = 0.045 * smooth(0.14, 0.015, edge[v * 3 + 1]!);
    far[i] = body * (1 - sleeve) + arm * sleeve; deep[i] = 0.003 + 0.009 * smooth(1.12, 0.96, y) * (1 - sleeve);
    mush[i] = smooth(0.17, 0.07, Math.hypot(x - shoulder[0]!, y - shoulder[1]!, z - shoulder[2]!)) * smooth(0.0, 0.05, edge[v * 3 + 1]!) * smooth(0.0, 0.04, edge[v * 3]!);
  });
  const soft = new Set<number>(); mush.forEach((m, i) => { if (m > 0) { soft.add(i); for (const j of near[i]!) { soft.add(j); for (const k of near[j]!) soft.add(k); } } });
  cages.set(home, { ids, tri, link: Uint16Array.from(link), firm: Float32Array.from(firm), first, beside: Uint16Array.from(beside), far, deep, mush, soft: Uint16Array.from(soft) });

  // every fine point hangs on the closest face of the cage that looks the same way
  const flat = new Float32Array(n * 3); ids.forEach((v, i) => flat.set([p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!], i * 3));
  const of: number[][] = Array.from({ length: n }, () => []), looks: number[] = [];
  for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t]! * 3, tri[t + 1]! * 3, tri[t + 2]! * 3], u = [flat[b]! - flat[a]!, flat[b + 1]! - flat[a + 1]!, flat[b + 2]! - flat[a + 2]!], w = [flat[c]! - flat[a]!, flat[c + 1]! - flat[a + 1]!, flat[c + 2]! - flat[a + 2]!], f = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], l = Math.hypot(f[0]!, f[1]!, f[2]!) || 1; looks.push(f[0]! / l, f[1]! / l, f[2]! / l); for (let e = 0; e < 3; e++) of[tri[t + e]!]!.push(t); }
  const CELL = 0.05, grid = new Map<string, number[]>(), cell = (x: number, y: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
  for (let i = 0; i < n; i++) { const k = cell(flat[i * 3]!, flat[i * 3 + 1]!, flat[i * 3 + 2]!); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); }
  const m = p.length / 3, knot = new Float32Array(m * 3), tie = new Float32Array(m * 3), bar = [0, 0, 0];
  for (let v = 0; v < m; v++) {
    const x = p[v * 3]!, y = p[v * 3 + 1]!, z = p[v * 3 + 2]!; let found: number[] = [];
    for (let r = 1; found.length < 6 && r < 8; r++) { found = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) found.push(...(grid.get(cell(x + a * CELL, y + b * CELL, z + c * CELL)) ?? [])); }
    found.sort((a, b) => (flat[a * 3]! - x) ** 2 + (flat[a * 3 + 1]! - y) ** 2 + (flat[a * 3 + 2]! - z) ** 2 - (flat[b * 3]! - x) ** 2 - (flat[b * 3 + 1]! - y) ** 2 - (flat[b * 3 + 2]! - z) ** 2);
    let best = Infinity;
    for (const i of found.slice(0, 8)) for (const t of of[i]!) {
      const other = looks[t]! * normal[v * 4]! + looks[t + 1]! * normal[v * 4 + 1]! + looks[t + 2]! * normal[v * 4 + 2]! < 0.25 * 127, d = closest(p, v * 3, flat, tri[t]! * 3, tri[t + 1]! * 3, tri[t + 2]! * 3, bar) * (other ? 9 : 1);
      if (d < best) { best = d; for (let e = 0; e < 3; e++) { knot[v * 3 + e] = tri[t + e]!; tie[v * 3 + e] = bar[e]!; } }
    }
  }
  return { knot: new BufferAttribute(knot, 3), tie: new BufferAttribute(tie, 3) };
}

/** how quickly it forgets its own swing (per second), how hard the air holds it, and how strongly it remembers its shape */
const CALM = 3.5, AIR = 4, SHAPE = 28, STEP = 1 / 70, /* most of its weight is already in its cut */ WEIGHT = 1.4;
const M = new Matrix4(), BACK = new Matrix4();
/** a thigh or an upper arm, as a round bar from one joint to the next */
interface Bar { a: string; b: string; round: number; /** only cloth on this side of him: 1 his left, -1 his right */ side: 1 | -1; torso: boolean }
const BARS: Bar[] = [
  { a: 'upperleg01.L', b: 'lowerleg01.L', round: 0.088, side: 1, torso: false }, { a: 'upperleg01.R', b: 'lowerleg01.R', round: 0.088, side: -1, torso: false },
  { a: 'upperarm01.L', b: 'lowerarm01.L', round: 0.047, side: 1, torso: true }, { a: 'upperarm01.R', b: 'lowerarm01.R', round: 0.047, side: -1, torso: true },
];

/** one garment on one man */
class Sheet {
  readonly cage: Cage; readonly n: number;
  /** where the bones put each point, smoothed over the shoulders, and before that */ to: Float32Array; raw: Float32Array; was: Float32Array;
  x: Float32Array; v: Float32Array; before: Float32Array; face: Float32Array; lies: Float32Array; off: Float32Array;
  #rest: Float32Array; #detail: Float32Array; #restFace: Float32Array; #bone: Uint8Array; #weight: Float32Array; #turn: Float32Array; #clear: Float32Array; #a: Float32Array; #b: Float32Array;
  constructor(cage: Cage, g: BufferGeometry, man: Man) {
    this.cage = cage; const n = (this.n = cage.ids.length), pos = g.getAttribute('position').array, nor = g.getAttribute('normal').array, si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array;
    const f = () => new Float32Array(n * 3);
    this.to = f(); this.raw = f(); this.was = f(); this.x = f(); this.v = f(); this.before = f(); this.face = f(); this.lies = f(); this.off = f(); this.#rest = f(); this.#detail = f(); this.#restFace = f(); this.#a = f(); this.#b = f();
    this.#bone = new Uint8Array(n * 4); this.#weight = new Float32Array(n * 4); this.#turn = new Float32Array(n * 9);
    cage.ids.forEach((v, i) => { for (let k = 0; k < 3; k++) { this.#rest[i * 3 + k] = pos[v * 3 + k]!; this.#restFace[i * 3 + k] = nor[v * 4 + k]! / 127; } for (let c = 0; c < 4; c++) { this.#bone[i * 4 + c] = si[v * 4 + c]!; this.#weight[i * 4 + c] = sw[v * 4 + c]! / 255; } });
    // how each smoothed point differs from a smooth surface, to be put back afterwards
    this.#a.set(this.#rest); const calm = this.#evened(this.#a); for (const i of cage.soft) for (let k = 0; k < 3; k++) this.#detail[i * 3 + k] = this.#rest[i * 3 + k]! - calm[i * 3 + k]!;
    // how close each may come to each bar without being pushed: as close as it is when he stands
    this.#clear = new Float32Array(n * BARS.length);
    const head = (name: string) => man.body.heads[man.boneAt(name)]!;
    BARS.forEach((bar, b) => { const A = head(bar.a), B = head(bar.b); for (let i = 0; i < n; i++) this.#clear[i * BARS.length + b] = Math.min(bar.round, off(this.#rest, i * 3, A, B)); });
  }
  /** a few rounds of taking the middle of the neighbours, over the shoulders */
  #evened(from: Float32Array): Float32Array {
    const { soft, first, beside } = this.cage; let a = from, b = this.#b;
    b.set(a);
    for (let k = 0; k < 4; k++) {
      for (const i of soft) { const l = first[i]!, h = first[i + 1]!; if (h === l) continue; let x = 0, y = 0, z = 0; for (let j = l; j < h; j++) { const o = beside[j]! * 3; x += a[o]!; y += a[o + 1]!; z += a[o + 2]!; } const s = 0.65 / (h - l); b[i * 3] = a[i * 3]! * 0.35 + x * s; b[i * 3 + 1] = a[i * 3 + 1]! * 0.35 + y * s; b[i * 3 + 2] = a[i * 3 + 2]! * 0.35 + z * s; }
      const t = a; a = b; b = t;
    }
    return a;
  }
  /** where the bones put it now */
  place(bones: Float32Array): void {
    this.was.set(this.to);
    const n = this.n, B = this.#bone, W = this.#weight, R = this.#rest, T = this.#turn;
    for (let i = 0; i < n; i++) {
      let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, k = 0, x = 0, y = 0, z = 0;
      for (let j = 0; j < 4; j++) { const w = W[i * 4 + j]!; if (!w) continue; const m = B[i * 4 + j]! * 16; a += bones[m]! * w; b += bones[m + 1]! * w; c += bones[m + 2]! * w; d += bones[m + 4]! * w; e += bones[m + 5]! * w; f += bones[m + 6]! * w; g += bones[m + 8]! * w; h += bones[m + 9]! * w; k += bones[m + 10]! * w; x += bones[m + 12]! * w; y += bones[m + 13]! * w; z += bones[m + 14]! * w; }
      const p = R[i * 3]!, q = R[i * 3 + 1]!, r = R[i * 3 + 2]!;
      this.raw[i * 3] = a * p + d * q + g * r + x; this.raw[i * 3 + 1] = b * p + e * q + h * r + y; this.raw[i * 3 + 2] = c * p + f * q + k * r + z;
      T[i * 9] = a; T[i * 9 + 1] = b; T[i * 9 + 2] = c; T[i * 9 + 3] = d; T[i * 9 + 4] = e; T[i * 9 + 5] = f; T[i * 9 + 6] = g; T[i * 9 + 7] = h; T[i * 9 + 8] = k;
    }
    this.to.set(this.raw); this.#a.set(this.raw); const calm = this.#evened(this.#a), D = this.#detail, mush = this.cage.mush;
    for (const i of this.cage.soft) { const s = mush[i]!; if (!s) continue; const p = D[i * 3]!, q = D[i * 3 + 1]!, r = D[i * 3 + 2]!; for (let j = 0; j < 3; j++) { const want = calm[i * 3 + j]! + T[i * 9 + j]! * p + T[i * 9 + 3 + j]! * q + T[i * 9 + 6 + j]! * r; this.to[i * 3 + j] = this.raw[i * 3 + j]! + (want - this.raw[i * 3 + j]!) * s; } }
    // which way out is, at each point
    const out = this.face, F = this.#restFace;
    for (let i = 0; i < n; i++) { const p = F[i * 3]!, q = F[i * 3 + 1]!, r = F[i * 3 + 2]!; let x = T[i * 9]! * p + T[i * 9 + 3]! * q + T[i * 9 + 6]! * r, y = T[i * 9 + 1]! * p + T[i * 9 + 4]! * q + T[i * 9 + 7]! * r, z = T[i * 9 + 2]! * p + T[i * 9 + 5]! * q + T[i * 9 + 8]! * r; const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; }
  }
  rest(): void { this.x.set(this.to); this.was.set(this.to); this.v.fill(0); }
  carry(): void { const { x, to, was } = this; for (let i = 0; i < x.length; i++) x[i] = x[i]! + to[i]! - was[i]!; }
  /** one short while, `u` of the way from the last picture to this one */
  step(h: number, u: number, whole: number, size: number, bars: Float32Array, side: (i: number) => number): void {
    const { n, x, v, before, was, to, face } = this, { link, firm, far, deep } = this.cage, keep = Math.exp(-CALM * h), air = 1 - Math.exp(-AIR * h);
    before.set(x);
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      if (!far[i]) { for (let k = 0; k < 3; k++) x[o + k] = was[o + k]! + (to[o + k]! - was[o + k]!) * u; continue; }
      // it wants to go where he goes; its own swing dies away, and the still air holds back what faces it
      const mx = to[o]! - was[o]!, my = to[o + 1]! - was[o + 1]!, mz = to[o + 2]! - was[o + 2]!;
      const gx = mx / whole, gy = my / whole, gz = mz / whole;
      let vx = gx + (v[o]! - gx) * keep, vy = gy + (v[o + 1]! - gy) * keep - WEIGHT * size * h, vz = gz + (v[o + 2]! - gz) * keep;
      const nx = face[o]!, ny = face[o + 1]!, nz = face[o + 2]!, into = (vx * nx + vy * ny + vz * nz) * air; vx -= nx * into; vy -= ny * into; vz -= nz * into;
      // and it remembers its cut
      const s = SHAPE * h; vx += (was[o]! + mx * u - x[o]!) * s; vy += (was[o + 1]! + my * u - x[o + 1]!) * s; vz += (was[o + 2]! + mz * u - x[o + 2]!) * s;
      x[o] = x[o]! + vx * h; x[o + 1] = x[o + 1]! + vy * h; x[o + 2] = x[o + 2]! + vz * h;
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let l = 0; l < firm.length; l++) {
        const a = link[l * 2]! * 3, b = link[l * 2 + 1]! * 3, fa = far[a / 3]! ? 1 : 0, fb = far[b / 3]! ? 1 : 0; if (!(fa + fb)) continue;
        const dx = x[b]! - x[a]!, dy = x[b + 1]! - x[a + 1]!, dz = x[b + 2]! - x[a + 2]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 1e-6) continue;
        const rx = was[b]! - was[a]! + (to[b]! - to[a]! - was[b]! + was[a]!) * u, ry = was[b + 1]! - was[a + 1]! + (to[b + 1]! - to[a + 1]! - was[b + 1]! + was[a + 1]!) * u, rz = was[b + 2]! - was[a + 2]! + (to[b + 2]! - to[a + 2]! - was[b + 2]! + was[a + 2]!) * u;
        let k = ((d - Math.sqrt(rx * rx + ry * ry + rz * rz)) / d) * firm[l]!;
        // cloth holds when it is pulled, and gives when it is pushed together
        if (k < 0) k *= 0.3;
        k /= fa + fb;
        x[a] = x[a]! + dx * k * fa; x[a + 1] = x[a + 1]! + dy * k * fa; x[a + 2] = x[a + 2]! + dz * k * fa; x[b] = x[b]! - dx * k * fb; x[b + 1] = x[b + 1]! - dy * k * fb; x[b + 2] = x[b + 2]! - dz * k * fb;
      }
      for (let i = 0; i < n; i++) {
        const o = i * 3, most = far[i]! * size; if (!most) continue;
        const tx = was[o]! + (to[o]! - was[o]!) * u, ty = was[o + 1]! + (to[o + 1]! - was[o + 1]!) * u, tz = was[o + 2]! + (to[o + 2]! - was[o + 2]!) * u;
        // thighs and upper arms push it aside
        const s = side(i);
        for (let b = 0; b < BARS.length; b++) {
          const bar = BARS[b]!; if (bar.side !== s && s !== 0) continue;
          const c = this.#clear[i * BARS.length + b]! * size; if (bar.torso && c < bar.round * size * 0.999) continue;
          const at = b * 6, ax = bars[at]!, ay = bars[at + 1]!, az = bars[at + 2]!, ux = bars[at + 3]! - ax, uy = bars[at + 4]! - ay, uz = bars[at + 5]! - az, t = Math.max(0, Math.min(1, ((x[o]! - ax) * ux + (x[o + 1]! - ay) * uy + (x[o + 2]! - az) * uz) / (ux * ux + uy * uy + uz * uz || 1))), px = x[o]! - ax - ux * t, py = x[o + 1]! - ay - uy * t, pz = x[o + 2]! - az - uz * t, d = Math.sqrt(px * px + py * py + pz * pz);
          if (d < c && d > 1e-6) { const k = (c - d) / d; x[o] = x[o]! + px * k; x[o + 1] = x[o + 1]! + py * k; x[o + 2] = x[o + 2]! + pz * k; }
        }
        let dx = x[o]! - tx, dy = x[o + 1]! - ty, dz = x[o + 2]! - tz;
        const nx = face[o]!, ny = face[o + 1]!, nz = face[o + 2]!, in_ = dx * nx + dy * ny + dz * nz, low = -deep[i]! * size;
        if (in_ < low) { const k = low - in_; dx += nx * k; dy += ny * k; dz += nz * k; }
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > most) { const k = most / d; dx *= k; dy *= k; dz *= k; }
        x[o] = tx + dx; x[o + 1] = ty + dy; x[o + 2] = tz + dz;
      }
    }
    const k = 1 / h; for (let o = 0; o < n * 3; o++) v[o] = (x[o]! - before[o]!) * k;
  }
  /** what the card is told: how far each point is from where the bones alone would put it, and how its surface has turned */
  write(out: Float32Array, at: number, inverse: Matrix4): void {
    const { n, x, raw, off } = this, { first, beside, tri } = this.cage, a = this.#a;
    for (let o = 0; o < n * 3; o++) a[o] = x[o]! - raw[o]!;
    // a little of the neighbours in each, so that no single point stands out
    for (let i = 0; i < n; i++) { const l = first[i]!, h = first[i + 1]!; for (let k = 0; k < 3; k++) { let s = 0; for (let j = l; j < h; j++) s += a[beside[j]! * 3 + k]!; off[i * 3 + k] = h > l ? a[i * 3 + k]! * 0.6 + (s / (h - l)) * 0.4 : a[i * 3 + k]!; } }
    const turned = this.#faces(x, tri), still = this.lies; this.#normals(this.raw, tri, still);
    const e = inverse.elements;
    for (let i = 0; i < n; i++) {
      const o = i * 3, p = at + i * 8, ox = off[o]!, oy = off[o + 1]!, oz = off[o + 2]!, nx = turned[o]! - still[o]!, ny = turned[o + 1]! - still[o + 1]!, nz = turned[o + 2]! - still[o + 2]!;
      out[p] = e[0]! * ox + e[4]! * oy + e[8]! * oz; out[p + 1] = e[1]! * ox + e[5]! * oy + e[9]! * oz; out[p + 2] = e[2]! * ox + e[6]! * oy + e[10]! * oz;
      // the inverse stretches by one over his size, and a turn of the surface has no size
      const s = 1 / (Math.hypot(e[0]!, e[1]!, e[2]!) || 1);
      out[p + 4] = (e[0]! * nx + e[4]! * ny + e[8]! * nz) * s; out[p + 5] = (e[1]! * nx + e[5]! * ny + e[9]! * nz) * s; out[p + 6] = (e[2]! * nx + e[6]! * ny + e[10]! * nz) * s;
    }
  }
  #turned: Float32Array | undefined;
  #faces(p: Float32Array, tri: Uint16Array): Float32Array { const out = (this.#turned ??= new Float32Array(this.n * 3)); this.#normals(p, tri, out); return out; }
  #normals(p: Float32Array, tri: Uint16Array, out: Float32Array): void {
    out.fill(0);
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t]! * 3, b = tri[t + 1]! * 3, c = tri[t + 2]! * 3, ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      out[a] = out[a]! + x; out[a + 1] = out[a + 1]! + y; out[a + 2] = out[a + 2]! + z; out[b] = out[b]! + x; out[b + 1] = out[b + 1]! + y; out[b + 2] = out[b + 2]! + z; out[c] = out[c]! + x; out[c + 1] = out[c + 1]! + y; out[c + 2] = out[c + 2]! + z;
    }
    for (let i = 0; i < this.n; i++) { const o = i * 3, l = Math.hypot(out[o]!, out[o + 1]!, out[o + 2]!) || 1; out[o] = out[o]! / l; out[o + 1] = out[o + 1]! / l; out[o + 2] = out[o + 2]! / l; }
  }
  /** which side of him a point is on */
  sides(): Int8Array { return Int8Array.from({ length: this.n }, (_, i) => (this.#rest[i * 3]! > 0.03 ? 1 : this.#rest[i * 3]! < -0.03 ? -1 : 0)); }
}
/** how far a point is from a bar */
function off(p: ArrayLike<number>, i: number, a: readonly number[], b: readonly number[]): number {
  const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, px = p[i]! - a[0]!, py = p[i + 1]! - a[1]!, pz = p[i + 2]! - a[2]!, t = Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz || 1)));
  return Math.hypot(px - ux * t, py - uy * t, pz - uz * t);
}

/** shirt and shorts of one man */
export class Drape {
  #sheets: Sheet[] | undefined; #sides: Int8Array[] = []; #man: Man | undefined; #bars = new Float32Array(BARS.length * 6);
  cut(): void { this.#man = undefined; }
  /** `t`: how long since the last picture, in his own time (s). 0 lays the cloth as it hangs on him. */
  step(man: Man, t: number): void {
    if (!man.garments.length) return;
    let fresh = false;
    if (this.#man !== man) { fresh = true; this.#man = man; this.#sheets = man.garments.map((g) => new Sheet(g.cage, g.geometry, man)); this.#sides = this.#sheets.map((s) => s.sides()); }
    const sheets = this.#sheets!, bones = man.posed();
    for (const s of sheets) s.place(bones);
    const size = Math.hypot(...(man.group.matrixWorld.elements.slice(0, 3) as [number, number, number]));
    // he is somewhere else all of a sudden: nothing swings across that
    if (!fresh) for (const s of sheets) if (Math.hypot(s.to[0]! - s.was[0]!, s.to[1]! - s.was[1]!, s.to[2]! - s.was[2]!) > 0.6 * size) fresh = true;
    if (fresh) for (const s of sheets) s.rest();
    // no time has passed: if he has been moved all the same, the cloth goes with him
    else if (!t) for (const s of sheets) s.carry();
    else {
      BARS.forEach((bar, b) => { const a = man.bone(bar.a).matrixWorld.elements, c = man.bone(bar.b).matrixWorld.elements; for (let k = 0; k < 3; k++) { this.#bars[b * 6 + k] = a[12 + k]!; this.#bars[b * 6 + 3 + k] = c[12 + k]!; } });
      const n = Math.max(1, Math.min(6, Math.ceil(t / STEP))), h = t / n;
      for (let k = 1; k <= n; k++) sheets.forEach((s, i) => { const side = this.#sides[i]!; s.step(h, k / n, t, size, this.#bars, (j) => side[j]!); });
    }
    BACK.copy(M.copy(man.group.matrixWorld)).invert();
    sheets.forEach((s, i) => s.write(man.worn, man.garments[i]!.at, BACK));
  }
  /** nothing hangs differently from how the bones put it */
  still(man: Man): void { if (this.#man === undefined && !man.worn.some((v) => v !== 0)) return; man.worn.fill(0); this.#man = undefined; }
  sheetsOf(): Sheet[] { return this.#sheets ?? []; }
  /** for tests: how far the points of one garment are from where the bones put them, in metres */
  off(i: number): Float32Array | undefined { return this.#sheets?.[i]?.off; }
}
