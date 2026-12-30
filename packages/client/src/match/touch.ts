/** Keeps the arms and hands of somebody who poses outside his clothes: they rest on his body and on each other. His body and sleeves are measured as he wears them, so it fits every outfit and every build. */
import { type BufferGeometry, Matrix4, SkinnedMesh, Vector3 } from 'three';
import type { Man } from './man.ts';
import type { Mover, Still } from './motion.ts';

type Side = 'L' | 'R';
type Three = readonly [number, number, number];
/** A hand that holds the other arm: how far down the upper arm (1 is the elbow), and where the wrist is from there */
export interface Grip { on: number; off: Three }
/** a ball around a piece of an arm. `on`: how far from the elbow (0) to the wrist (1) it is; 1 for all of the hand, below 0 on the upper arm */
interface Bead { at: Vector3; r: number; on: number; hand: boolean }
/** heights from the middle of his chest, in metres, how thick a slice of him is, and how many directions each slice is measured in */
const LOW = -0.66, HIGH = 0.14, SLICE = 0.02, ROWS = Math.round((HIGH - LOW) / SLICE) + 1, WAYS = 40, STEPS = 8, /** a sleeve gives way a little where two arms press on each other, and nothing lies closer to his body than this */ SOFT = 0.004, GAP = 0.006, KEEPS = 0.9;
const COS = Array.from({ length: WAYS }, (_, i) => Math.cos((i / WAYS) * Math.PI * 2)), SIN = Array.from({ length: WAYS }, (_, i) => Math.sin((i / WAYS) * Math.PI * 2));
/** the bones in a hand, and how thick it is around each of them */
const HAND: readonly (readonly [string, number])[] = [['finger2-1', 0.015], ['finger3-1', 0.016], ['finger4-1', 0.015], ['finger5-1', 0.013], ...[2, 3, 4, 5].flatMap((k) => [[`finger${k}-2`, 0.011], [`finger${k}-3`, 0.01]] as [string, number][]), ['finger1-2', 0.014], ['finger1-3', 0.011]];

/** Every point of what he wears, where it is now, with the bone that moves it most */
export function points(man: Man, see: (x: number, y: number, z: number, bone: string, mesh: SkinnedMesh) => void): void {
  const m = man.posed(); man.group.traverse((o) => {
    if (!(o instanceof SkinnedMesh) || !o.visible) return;
    const g = o.geometry as BufferGeometry, p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let X = 0, Y = 0, Z = 0, W = 0, top = 0, bone = 0;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const b = si.getComponent(i, k), e = b * 16; if (w > top) { top = w; bone = b; } W += w; X += w * (m[e]! * x + m[e + 4]! * y + m[e + 8]! * z + m[e + 12]!); Y += w * (m[e + 1]! * x + m[e + 5]! * y + m[e + 9]! * z + m[e + 13]!); Z += w * (m[e + 2]! * x + m[e + 6]! * y + m[e + 10]! * z + m[e + 14]!); }
      if (W) see(X / W, Y / W, Z / W, man.bones[bone]!.name, o);
    }
  });
}
export class Touch {
  /** how far his body reaches in each direction, slice by slice */
  readonly hull = new Float32Array(ROWS * WAYS).fill(-1); #man: Man; #fore: Record<Side, number[]> = { L: [], R: [] }; #upper: Record<Side, number[]> = { L: [], R: [] }; #mid = new Vector3(); /** from where his hips are now to where they were when he was measured */ #hips = new Matrix4(); #then = new Matrix4(); #low = new Vector3(); #cos = 1; #sin = 0; #loose: number; #gloves: number; /** how far he had to give way a moment ago: he goes on from there, so nothing jumps */ #gave = { L: { hand: new Vector3(), bend: new Vector3() }, R: { hand: new Vector3(), bend: new Vector3() } };
  /** He has to stand with his arms hanging down, his chest turned by `yaw` */
  constructor(man: Man, yaw: number, /** a loose shirt hangs further out than it was cut, and gloves are thicker than hands: metres */ loose = 0, gloves = 0) {
    this.#man = man; this.#loose = loose; this.#gloves = gloves; this.#from(yaw); this.#root(this.#then); const all: Record<string, number[][]> = {}, a = { L: this.#arm('L'), R: this.#arm('R') }, v = new Vector3();
    points(man, (x, y, z, bone) => {
      this.#in(v.set(x, y, z)); const limb = /^(upperarm|lowerarm)0\d\.([LR])$/.exec(bone);
      if (limb) {
        const s = limb[2] as Side, up = limb[1] === 'upperarm', from = up ? a[s][0] : a[s][1], to = up ? a[s][1] : a[s][2], d = to.clone().sub(from), l = d.length(), t = v.clone().sub(from).dot(d) / l / l, bin = Math.min(STEPS - 1, Math.max(0, Math.floor(t * STEPS))), far = v.distanceTo(from.clone().addScaledVector(d, t));
        if (t > -0.05 && t < 1.05) (((all[`${limb[1]}${s}`] ??= Array.from({ length: STEPS }, () => []))[bin]!).push(far)); return;
      }
      if (!/^(spine|root|pelvis|upperleg)/.test(bone) || v.y < LOW - SLICE || v.y > HIGH + SLICE) return;
      const row = Math.round((v.y - LOW) / SLICE); for (let k = 0; k < WAYS; k++) { const d = v.x * COS[k]! + v.z * SIN[k]!; for (const r of [row - 1, row, row + 1]) if (r >= 0 && r < ROWS && d > this.hull[r * WAYS + k]!) this.hull[r * WAYS + k] = d; }
    });
    const thick = (l?: number[][]) => { const o = (l ?? []).map((b) => { b.sort((x, y) => x - y); return b.length ? b[Math.floor(b.length * 0.8)]! : 0; }); return Array.from({ length: STEPS }, (_, i) => o[i] || o[i - 1] || o[i + 1] || 0.045); };
    for (const s of ['L', 'R'] as const) { this.#fore[s] = thick(all[`lowerarm${s}`]); this.#upper[s] = thick(all[`upperarm${s}`]); }
  }
  #from(yaw: number): void { this.#mid.setFromMatrixPosition(this.#man.bone('spine01').matrixWorld); this.#cos = Math.cos(yaw); this.#sin = Math.sin(yaw); }
  /** from the studio to: metres to his left, up and to the front of the middle of his chest */
  #in(v: Vector3): Vector3 { v.sub(this.#mid); return v.set(v.x * this.#cos - v.z * this.#sin, v.y, v.x * this.#sin + v.z * this.#cos); }
  /** his hips, seen from the middle of his chest */
  #root(o: Matrix4): Matrix4 { return o.makeRotationY(-Math.atan2(this.#sin, this.#cos)).multiply(new Matrix4().makeTranslation(-this.#mid.x, -this.#mid.y, -this.#mid.z)).multiply(this.#man.bone('root').matrixWorld); }
  #at(bone: string): Vector3 { return this.#in(new Vector3().setFromMatrixPosition(this.#man.bone(bone).matrixWorld)); }
  #arm(s: Side): [Vector3, Vector3, Vector3] { return [this.#at(`upperarm01.${s}`), this.#at(`lowerarm01.${s}`), this.#at(`wrist.${s}`)]; }
  /** How deep a ball is in his body, and the shortest way out. `front`: only to the front, for arms that are crossed there. */
  body(p: Vector3, r: number, out: Vector3, front = false): number {
    // below his ribs what counts is how his hips are turned, not his chest
    const at = this.#low.copy(p).applyMatrix4(this.#hips); at.lerp(p, Math.min(1, Math.max(0, (p.y + 0.3) / 0.2)));
    const y = (at.y - LOW) / SLICE; if (y < 0 || y > ROWS - 1) return 0;
    const a = Math.floor(y), b = Math.min(ROWS - 1, a + 1), u = y - a; let least = Infinity, way = 0;
    for (let k = 0; k < WAYS; k++) { if (front && SIN[k]! < 0.8) continue; const h = this.hull[a * WAYS + k]! * (1 - u) + this.hull[b * WAYS + k]! * u, d = h - (at.x * COS[k]! + at.z * SIN[k]!); if (d < least) { least = d; way = k; } }
    if (least + r <= 0) return 0; out.set(COS[way]!, 0, SIN[way]!); return least + r;
  }
  beads(s: Side): Bead[] {
    const [a, b, c] = this.#arm(s), out: Bead[] = [];
    for (let i = 0; i < STEPS; i++) { const t = (i + 0.5) / STEPS; out.push({ at: a.clone().lerp(b, t), r: this.#upper[s][i]!, on: t - 2, hand: false }, { at: b.clone().lerp(c, t), r: this.#fore[s][i]!, on: t, hand: false }); }
    const k = this.#at(`finger3-1.${s}`); for (const t of [0.05, 0.4, 0.7]) out.push({ at: c.clone().lerp(k, t), r: 0.022 + this.#gloves, on: 1, hand: true });
    for (const [n, r] of HAND) out.push({ at: this.#at(`${n}.${s}`), r: r + this.#gloves, on: 1, hand: true });
    return out;
  }
  /** He stands in another way now */
  anew(): void { for (const s of ['L', 'R'] as const) { this.#gave[s].hand.set(0, 0, 0); this.#gave[s].bend.set(0, 0, 0); } }
  /** Poses him like this, with his arms where there is room for them. `over`: the forearm that lies in front of the other. */
  still(mover: Mover, k: Still, over?: Side, grips: Partial<Record<Side, Grip>> = {}): void {
    const man = this.#man, own = k.hands!, to = { L: new Vector3(...own.L!.at), R: new Vector3(...own.R!.at) }, bends = { L: new Vector3(...own.L!.elbow).normalize(), R: new Vector3(...own.R!.elbow).normalize() }, start = { L: to.L.clone(), R: to.R.clone() }, three = (v: Vector3): Three => [v.x, v.y, v.z], n = new Vector3(), ways = { L: bends.L.clone(), R: bends.R.clone() };
    for (const s of ['L', 'R'] as const) { to[s].addScaledVector(this.#gave[s].hand, KEEPS); bends[s].addScaledVector(this.#gave[s].bend, KEEPS); }
    const done = () => { for (const s of ['L', 'R'] as const) { this.#gave[s].hand.copy(to[s]).sub(start[s]); this.#gave[s].bend.copy(bends[s]).sub(ways[s]); } };
    for (let turn = 0; ; turn++) {
      const hand = (s: Side) => ({ ...own[s]!, at: three(to[s]), elbow: three(bends[s]) });
      mover.still(man, { ...k, hands: { L: hand('L'), R: hand('R') } }); if (turn === 7) return done();
      this.#from(k.yaw ?? 0); this.#hips.multiplyMatrices(this.#then, this.#root(new Matrix4()).invert());
      if (!turn && (grips.L || grips.R)) { for (const s of ['L', 'R'] as const) { const g = grips[s]; if (!g) continue; const [a, b] = this.#arm(s === 'L' ? 'R' : 'L'); start[s].copy(a.lerp(b, g.on).add(n.set(...g.off))); to[s].copy(start[s]).addScaledVector(this.#gave[s].hand, KEEPS); } continue; }
      const all = { L: this.beads('L'), R: this.beads('R') }, push = { L: { hand: new Vector3(), elbow: new Vector3() }, R: { hand: new Vector3(), elbow: new Vector3() } };
      // the farthest of all pushes in every direction counts, not their sum
      const add = (s: Side, on: number, by: number, bend = false) => { for (const [v, w] of [[push[s].hand, bend ? 0 : Math.max(0, on)], [push[s].elbow, on < 0 ? 0.5 * (on + 2) : 1 - on]] as const) { if (w <= 0) continue; const x = by * w, have = v.dot(n); if (have < x) v.addScaledVector(n, x - Math.max(0, have)); } };
      let worst = 0;
      for (const s of ['L', 'R'] as const) for (const b of all[s]) { if (b.on < 0) continue; const d = this.body(b.at, b.r + GAP + this.#loose, n, !!over && b.on > 0.3); if (d > 0) { worst = Math.max(worst, d); add(s, b.on, d, !!over && b.on <= 0.3); } }
      for (const a of all.L) for (const b of all.R) {
        if (a.on < 0 && b.on < 0) continue; const room = a.r + b.r - SOFT; let d = room - a.at.distanceTo(b.at);
        // crossed arms make room to the front and to the back, and never slide over each other
        const cross = !!over && a.on >= 0 && b.on >= 0, flat = Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
        if (cross) { if (flat >= room) continue; d = Math.sqrt(room * room - flat * flat) - (a.at.z - b.at.z) * (over === 'L' ? 1 : -1); } if (d <= 0) continue; worst = Math.max(worst, d);
        // the arm that hangs from the shoulder does not make room for a hand, and of two crossed arms only the front one does
        const l = over ? (over === 'L' ? 1 : 0) : a.on < 0 ? 0 : b.on < 0 ? 1 : 0.5; if (cross) n.set(0, 0, over === 'L' ? 1 : -1); else n.copy(a.at).sub(b.at).normalize(); add('L', a.on, d * l); n.negate(); add('R', b.on, d * (1 - l));
      }
      if (worst < 0.0015) return done();
      for (const s of ['L', 'R'] as const) { to[s].addScaledVector(push[s].hand, 0.8); bends[s].addScaledVector(push[s].elbow, 4); if (bends[s].distanceTo(ways[s]) > 1) bends[s].sub(ways[s]).setLength(1).add(ways[s]); }
    }
  }
}
