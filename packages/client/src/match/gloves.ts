/**
 * Real keeper gloves (public/gloves, made by design/glove-pack/convert.mjs). A glove was made round a hand that is held
 * another way, so each of its parts is carried over from their joint to this man's joint: palm to palm, and every joint of
 * every finger to the same one of his. It is done for each keeper, so it has his size.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Files } from './men-files.ts';

export interface Hand { pos: Float32Array; uv: Float32Array; index: Uint16Array; bone: Uint8Array; weight: Uint8Array; joints: [number, number, number][] }
export interface Glove { id: string; L: Hand; R: Hand; picture?: HTMLImageElement }
type Where = [at: number, length: number];
type Stored = { pos: Where; uv: Where; index: Where; bone: Where; weight: Where; joints: [number, number, number][] };
export const glovesOf = (j: { id: string; L: Stored; R: Stored }[], bin: ArrayBuffer): Glove[] => {
  const hand = (h: Stored): Hand => ({ pos: new Float32Array(bin, ...h.pos), uv: new Float32Array(bin, ...h.uv), index: new Uint16Array(bin, ...h.index), bone: new Uint8Array(bin, ...h.bone), weight: new Uint8Array(bin, ...h.weight), joints: h.joints });
  return j.map((g) => ({ id: g.id, L: hand(g.L), R: hand(g.R) }));
};
/** which pair is his: the same in every match and on every computer */
export const gloveOf = (gloves: readonly Glove[], id: number): number => (Math.imul(id + 11, 0x9e3779b1) >>> 8) % gloves.length;
/** The files to grow this goalkeeper from, with his own gloves on. Without real gloves, the files as they are. */
export function gloved(files: Files, id: number): Files {
  const glove = files.gloves?.[gloveOf(files.gloves, id)]; return glove ? { ...files, glove } : files;
}

/** the order in which the converter counts the bones of a hand */
const HAND = ['lowerarm02', 'wrist', ...[1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((j) => `finger${f}-${j}`))];
/** how much wider than the hand it covers */
const ROOM = 1.12, /** and how much wider again round the wrist */ CUFF = 1.14;
interface Frame { at: Vector3; x: Vector3; y: Vector3; z: Vector3 }
const frame = (at: Vector3, to: Vector3, over: Vector3): Frame => { const x = to.clone().sub(at).normalize(), y = over.clone().addScaledVector(x, -over.dot(x)).normalize(); return { at, x, y, z: x.clone().cross(y) }; };
/** how far the furthest of these points is along a line */
function reach(P: ArrayLike<number>, mine: (i: number) => boolean, f: Frame): number {
  let far = 0; const p = new Vector3();
  for (let i = 0; i < P.length / 3; i++) if (mine(i)) far = Math.max(far, p.set(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!).sub(f.at).dot(f.x));
  return far;
}

/** Both gloves on the man whose joints are `heads`, over the hands `skin` (`P`: where its points are on him). */
export function glovesOn(files: Pick<Files, 'order'>, glove: Glove, heads: readonly (readonly number[])[], skin: BufferGeometry, P: ArrayLike<number>): BufferGeometry {
  const si = skin.getAttribute('skinIndex').array, sw = skin.getAttribute('skinWeight').array;
  const both = (['L', 'R'] as const).map((side) => {
    const h = glove[side], n = h.pos.length / 3, bones = HAND.map((b) => files.order.indexOf(`${b}.${side}`));
    const theirs = h.joints.map((j) => new Vector3(...j)), his = bones.map((b) => new Vector3(...(heads[b] as [number, number, number])));
    const [W, index, middle, pinky] = [1, HAND.indexOf('finger2-1'), HAND.indexOf('finger3-1'), HAND.indexOf('finger5-1')];
    const flat = (j: Vector3[]) => j[index!]!.clone().sub(j[W!]!).cross(j[pinky!]!.clone().sub(j[W!]!)).normalize();
    const nt = flat(theirs), nh = flat(his), wide = his[index!]!.distanceTo(his[pinky!]!) / theirs[index!]!.distanceTo(theirs[pinky!]!);
    const to = HAND.map((name, k) => {
      // the palm, and the cuff with it
      if (k < 2) { const a = frame(theirs[W!]!, theirs[middle!]!, nt), b = frame(his[W!]!, his[middle!]!, nh); return { a, b, long: his[W!]!.distanceTo(his[middle!]!) / theirs[W!]!.distanceTo(theirs[middle!]!), wide }; }
      const tip = name.endsWith('-3'), a = frame(theirs[k]!, tip ? theirs[k]!.clone().multiplyScalar(2).sub(theirs[k - 1]!) : theirs[k + 1]!, nt), b = frame(his[k]!, tip ? his[k]!.clone().multiplyScalar(2).sub(his[k - 1]!) : his[k + 1]!, nh);
      let long = his[k]!.distanceTo(tip ? his[k - 1]! : his[k + 1]!) / theirs[k]!.distanceTo(tip ? theirs[k - 1]! : theirs[k + 1]!);
      // the last joint has nothing after it: from there to the end of the glove, and to the end of his finger
      if (tip) { const end = reach(h.pos, (i) => h.bone[i * 4] === k && h.weight[i * 4]! > 127, a), skinEnd = reach(P, (i) => [0, 1, 2, 3].some((c) => si[i * 4 + c] === bones[k] && sw[i * 4 + c]! > 127), b); if (end > 0.005 && skinEnd > 0.005) long = (skinEnd + 0.007) / end; }
      return { a, b, long, wide: wide * ROOM };
    });
    const pos = new Float32Array(n * 3), idx = new Uint8Array(n * 4), w = new Uint8Array(n * 4), p = new Vector3(), d = new Vector3(), out = new Vector3();
    for (let v = 0; v < n; v++) {
      p.set(h.pos[v * 3]!, h.pos[v * 3 + 1]!, h.pos[v * 3 + 2]!); out.set(0, 0, 0); let all = 0;
      for (let c = 0; c < 4; c++) {
        const x = h.weight[v * 4 + c]!; if (!x) continue; const k = h.bone[v * 4 + c]!, t = to[k]!; d.copy(p).sub(t.a.at);
        // behind the wrist the cuff goes round his arm, which is thicker than the one it was made for
        const along = d.dot(t.a.x), round = k < 2 ? 1 + (CUFF - 1) * Math.min(1, Math.max(0, (0.03 - along) / 0.03)) : 1;
        out.addScaledVector(d.clone().set(0, 0, 0).add(t.b.at).addScaledVector(t.b.x, along * t.long).addScaledVector(t.b.y, d.dot(t.a.y) * t.wide * round).addScaledVector(t.b.z, d.dot(t.a.z) * t.wide * round), x); all += x;
        idx[v * 4 + c] = bones[k]!; w[v * 4 + c] = x;
      }
      out.divideScalar(all || 1); pos.set([out.x, out.y, out.z], v * 3);
    }
    return { h, n, pos, idx, w, middle: his[middle!]!.clone().add(his[W!]!).multiplyScalar(0.5) };
  });

  const [L, R] = [both[0]!, both[1]!], n = L.n + R.n, join = <A extends Float32Array | Uint8Array>(a: A, b: ArrayLike<number>): A => { const o = new (a.constructor as new (l: number) => A)(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  const pos = join(L.pos, R.pos), g = new BufferGeometry(), ix = join(Float32Array.from(L.h.index), Float32Array.from(R.h.index, (i) => i + L.n));
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(Uint16Array.from(ix), 1)); g.computeVertexNormals();
  // whichever way most of a glove faces out from the middle of its hand is its outside
  const N = g.getAttribute('normal').array, t = g.index!.array;
  for (const [hand, first, last] of [[L, 0, L.h.index.length], [R, L.h.index.length, t.length]] as const) {
    let way = 0; const base = hand === L ? 0 : L.n;
    for (let v = base; v < base + hand.n; v++) way += N[v * 3]! * (pos[v * 3]! - hand.middle.x) + N[v * 3 + 1]! * (pos[v * 3 + 1]! - hand.middle.y) + N[v * 3 + 2]! * (pos[v * 3 + 2]! - hand.middle.z);
    if (way < 0) for (let i = first; i < last; i += 3) { const b = t[i + 1]!; t[i + 1] = t[i + 2]!; t[i + 2] = b; }
  }
  g.computeVertexNormals();
  g.setAttribute('normal', new BufferAttribute(Int8Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? 0 : Math.round(g.getAttribute('normal').array[Math.floor(i / 4) * 3 + (i % 4)]! * 127))), 4, true));
  g.setAttribute('uv', new BufferAttribute(join(Float32Array.from(L.h.uv), R.h.uv), 2)); g.setAttribute('skinIndex', new BufferAttribute(join(L.idx, R.idx), 4)); g.setAttribute('skinWeight', new BufferAttribute(join(L.w, R.w), 4, true));
  return g;
}
