/**
 * Real boots (public/boots, made by design/boot-pack/convert.mjs). Each is fitted to the shoe the men were made with, as
 * boot-shape.ts left it: it takes its size, bends with its bones and changes with his build. The foot of the sock is tucked
 * inside it. A pair is fitted when the first man puts it on.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import type { Files } from './men-files.ts';

export interface Shoe { id: string; pos: Float32Array; uv: Float32Array; index: Uint16Array; picture?: HTMLImageElement }
type Where = [at: number, length: number];
export const shoesOf = (j: { id: string; pos: Where; uv: Where; index: Where }[], bin: ArrayBuffer): Shoe[] => j.map((s) => ({ id: s.id, pos: new Float32Array(bin, ...s.pos), uv: new Float32Array(bin, ...s.uv), index: new Uint16Array(bin, ...s.index) }));
/** which pair is his: the same in every match and on every computer. Below 0 (the referee): the first, which is plain black. */
export const shoeOf = (shoes: readonly Shoe[], id: number): number => (id < 0 ? 0 : (Math.imul(id + 7, 0x9e3779b1) >>> 8) % shoes.length);

/** how far round the ankle and the foot a point is looked for */
const CELL = 0.02;
/** above this a boot is round his ankle, and no longer round his foot */
const COLLAR = 0.058;
function nearest(P: ArrayLike<number>, use: (i: number) => boolean): (x: number, y: number, z: number, within: number) => number {
  const cells = new Map<number, number[]>(), key = (a: number, b: number, c: number) => (a + 64) * 16384 + (b + 64) * 128 + (c + 64), of = (v: number) => Math.floor(v / CELL);
  for (let i = 0; i < P.length / 3; i++) { if (!use(i)) continue; const k = key(of(P[i * 3]!), of(P[i * 3 + 1]!), of(P[i * 3 + 2]!)); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(i); }
  return (x, y, z, within) => {
    let best = within * within, at = -1; const cx = of(x), cy = of(y), cz = of(z), far = Math.ceil(within / CELL);
    for (let r = 0; r <= far; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== r) continue;
        for (const i of cells.get(key(cx + a, cy + b, cz + c)) ?? []) { const d = (P[i * 3]! - x) ** 2 + (P[i * 3 + 1]! - y) ** 2 + (P[i * 3 + 2]! - z) ** 2; if (d < best) { best = d; at = i; } }
      }
      if (at >= 0 && best <= (r * CELL) ** 2) break;
    }
    return at;
  };
}
/** Every point takes a share of its bones from its neighbours, a few times over: where one bends one way and the next another, the boot and its picture tear. */
function eased(pos: Float32Array, index: ArrayLike<number>, si: Uint8Array, sw: Uint8Array): void {
  const spots = new Map<string, number>(), id = new Int32Array(pos.length / 3), next: Set<number>[] = [];
  // points at the same place are one point
  for (let i = 0; i < id.length; i++) { const k = `${Math.round(pos[i * 3]! * 2e4)},${Math.round(pos[i * 3 + 1]! * 2e4)},${Math.round(pos[i * 3 + 2]! * 2e4)}`; let n = spots.get(k); if (n === undefined) { spots.set(k, (n = spots.size)); next.push(new Set()); } id[i] = n; }
  for (let i = 0; i < index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) { const m = id[index[i + a]!]!, n = id[index[i + b]!]!; if (m !== n) { next[m]!.add(n); next[n]!.add(m); } }
  // only a few bones have anything to do with a foot
  const bones: number[] = []; for (let i = 0; i < sw.length; i++) if (sw[i] && !bones.includes(si[i]!)) bones.push(si[i]!);
  const B = bones.length, spot = new Int32Array(256); bones.forEach((b, k) => { spot[b] = k; });
  let w = new Float32Array(next.length * B), o = new Float32Array(next.length * B); const done = new Uint8Array(next.length), near = next.map((s) => Int32Array.from(s));
  for (let i = 0; i < id.length; i++) { if (done[id[i]!]) continue; done[id[i]!] = 1; for (let c = 0; c < 4; c++) if (sw[i * 4 + c]) w[id[i]! * B + spot[si[i * 4 + c]!]!]! += sw[i * 4 + c]! / 255; }
  for (let k = 0; k < 8; k++) {
    for (let n = 0; n < near.length; n++) { const m = near[n]!, share = m.length ? 0.6 / m.length : 0; for (let b = 0; b < B; b++) { let v = 0; for (let j = 0; j < m.length; j++) v += w[m[j]! * B + b]!; o[n * B + b] = m.length ? w[n * B + b]! * 0.4 + v * share : w[n * B + b]!; } }
    [w, o] = [o, w];
  }
  const best = [0, 0, 0, 0], of = [0, 0, 0, 0];
  for (let i = 0; i < id.length; i++) {
    best.fill(0); of.fill(0);
    for (let b = 0; b < B; b++) { const v = w[id[i]! * B + b]!; for (let c = 0; c < 4; c++) if (v > best[c]!) { best.splice(c, 0, v); of.splice(c, 0, bones[b]!); best.length = of.length = 4; break; } }
    const all = best[0]! + best[1]! + best[2]! + best[3]!; if (!all) continue;
    let sum = 0; for (let c = 0; c < 4; c++) { const whole = Math.round((best[c]! / all) * 255); sw[i * 4 + c] = whole; si[i * 4 + c] = of[c]!; sum += whole; }
    sw[i * 4] = sw[i * 4]! + 255 - sum;
  }
}
/** length, width and middle of a pair, both feet laid on one side. Only what is at foot height. */
function measure(P: ArrayLike<number>, n: number): { x: [number, number]; y: number; z: [number, number] } {
  const out = { x: [Infinity, -Infinity] as [number, number], y: Infinity, z: [Infinity, -Infinity] as [number, number] };
  for (let i = 0; i < n; i++) { const x = Math.abs(P[i * 3]!), y = P[i * 3 + 1]!, z = P[i * 3 + 2]!; if (y > 0.075 || y < -0.5) continue; out.x = [Math.min(out.x[0], x), Math.max(out.x[1], x)]; out.y = Math.min(out.y, y); out.z = [Math.min(out.z[0], z), Math.max(out.z[1], z)]; }
  return out;
}

function fit(files: Files, shoe: Shoe): Files {
  const ours = files.parts.boots!.levels[0], P = ours.getAttribute('position').array, SI = ours.getAttribute('skinIndex').array, SW = ours.getAttribute('skinWeight').array;
  const n = shoe.pos.length / 3, mine = measure(P, P.length / 3), theirs = measure(shoe.pos, n);
  const sz = (mine.z[1] - mine.z[0]) / (theirs.z[1] - theirs.z[0]), sx = Math.min(sz * 1.06, Math.max(sz * 0.94, (mine.x[1] - mine.x[0]) / (theirs.x[1] - theirs.x[0]))), mid = (mine.x[0] + mine.x[1]) / 2, from = (theirs.x[0] + theirs.x[1]) / 2;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const x = shoe.pos[i * 3]!; pos[i * 3] = (x < 0 ? -1 : 1) * (mid + (Math.abs(x) - from) * sx); pos[i * 3 + 1] = (shoe.pos[i * 3 + 1]! - theirs.y) * sz; pos[i * 3 + 2] = mine.z[0] + (shoe.pos[i * 3 + 2]! - theirs.z[0]) * sz; }

  // the pack winds some of its triangles the other way round: whichever way most of it faces out is the outside
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(shoe.index.slice(), 1));
  /** how far a point's normal looks away from the inside of its foot */
  const out = (N: ArrayLike<number>, i: number): number => N[i * 3]! * (pos[i * 3]! - Math.sign(pos[i * 3]!) * mid) + N[i * 3 + 1]! * (pos[i * 3 + 1]! - 0.04);
  g.computeVertexNormals();
  let way = 0; for (let i = 0; i < n; i++) way += out(g.getAttribute('normal').array, i);
  if (way < 0) { const ix = g.index!.array; for (let t = 0; t < ix.length; t += 3) { const b = ix[t + 1]!; ix[t + 1] = ix[t + 2]!; ix[t + 2] = b; } g.computeVertexNormals(); }
  const F = Float32Array.from(g.getAttribute('normal').array), outer = Array.from({ length: n }, (_, i) => out(F, i) > 0);
  // a little over the sock, or its knit flickers through
  for (let i = 0; i < n; i++) if (outer[i] && pos[i * 3 + 1]! > 0.02) for (let k = 0; k < 3; k++) pos[i * 3 + k]! += F[i * 3 + k]! * 0.002;

  const shod = nearest(P, (i) => P[i * 3 + 1]! > -0.5), near = new Int32Array(n), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), N = new Int8Array(n * 4);
  // the collar bends exactly as the sock inside it does, or the two cut into each other when his ankle bends
  const was = files.parts.socks?.levels[0], leg = was?.getAttribute('position').array, li = was?.getAttribute('skinIndex').array, lw = was?.getAttribute('skinWeight').array, round = leg && nearest(leg, () => true);
  for (let i = 0; i < n; i++) { const at = Math.max(0, shod(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, 0.12)); near[i] = at; const up = was && pos[i * 3 + 1]! > COLLAR ? round!(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, 0.035) : -1, [I, W, from] = up < 0 ? [SI, SW, at] : [li!, lw!, up]; for (let k = 0; k < 4; k++) { si[i * 4 + k] = I[from * 4 + k]!; sw[i * 4 + k] = W[from * 4 + k]!; } for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(F[i * 3 + k]! * 127); }
  eased(pos, shoe.index, si, sw);
  g.setAttribute('normal', new BufferAttribute(N, 4, true)); g.setAttribute('uv', new BufferAttribute(shoe.uv, 2)); g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4, true));

  // the sock: what would come through goes under the outside of the boot (never its lining), and bends as that does
  let socks = files.parts.socks;
  if (socks) {
    const sg = socks.levels[0].clone(), Q = sg.getAttribute('position').array, qi = sg.getAttribute('skinIndex').array, qw = sg.getAttribute('skinWeight').array, skin = nearest(pos, (i) => outer[i]!);
    for (let v = 0; v < Q.length / 3; v++) {
      if (Q[v * 3 + 1]! > 0.115) continue;
      for (let pass = 0; pass < 3; pass++) {
        const at = skin(Q[v * 3]!, Q[v * 3 + 1]!, Q[v * 3 + 2]!, 0.03); if (at < 0) break;
        let d = 0; for (let k = 0; k < 3; k++) d += (Q[v * 3 + k]! - pos[at * 3 + k]!) * F[at * 3 + k]!;
        if (d > -0.006) for (let k = 0; k < 3; k++) Q[v * 3 + k] = Q[v * 3 + k]! - F[at * 3 + k]! * (d + 0.006);
        for (let k = 0; k < 4; k++) { qi[v * 4 + k] = si[at * 4 + k]!; qw[v * 4 + k] = sw[at * 4 + k]!; }
      }
    }
    socks = { levels: [sg, sg, sg] };
  }

  // and a change of his shape moves the new boot as it moved the old one there
  const axes = Object.fromEntries(Object.entries(files.axes).map(([name, a]) => {
    const d = a.parts.boots; if (!d) return [name, a];
    const at = new Map(Array.from(d.i, (v, q) => [v, q])), I: number[] = [], D: number[] = [];
    near.forEach((v, i) => { const q = at.get(v); if (q !== undefined) { I.push(i); D.push(d.d[q * 3]!, d.d[q * 3 + 1]!, d.d[q * 3 + 2]!); } });
    return [name, { ...a, parts: { ...a.parts, boots: { s: d.s, i: Uint16Array.from(I), d: Int16Array.from(D) } } }];
  }));
  return { ...files, axes, parts: { ...files.parts, ...(socks && { socks }), boots: { levels: [g, g, g] } } };
}

const fitted = new WeakMap<Shoe, WeakMap<Files, Files>>();
/** The files to grow this man from, with his own boots on. Without real boots, the files as they are. */
export function shod(files: Files, id: number): Files {
  const shoe = files.shoes?.[shoeOf(files.shoes, id)]; if (!shoe || !files.parts.boots) return files;
  let of = fitted.get(shoe); if (!of) fitted.set(shoe, (of = new WeakMap()));
  let f = of.get(files); if (!f) of.set(files, (f = fit(files, shoe)));
  return f;
}
