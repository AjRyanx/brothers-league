/** Men do not go through each other. The match lets two of them stand on one spot and run across one another; on screen they see each other coming and give way.
 *  Only for the eye. The man who has business with the ball holds his line and the others go round him, or his foot would miss the ball. */

/** One man in one picture. `gives`: how much of the stepping aside is his, 0 for a man who cannot (on the ground, at the ball). */
export interface Body { i: number; x: number; z: number; vx: number; vz: number; gives: number; /** he goes in on this man, or this man on him: they are meant to touch */ meets?: number; /** the ball is his: the other goes round him */ holds?: boolean; /** and only goes in for the ball: legs may reach in, the bodies stay apart */ challenge?: boolean }

/** middle to middle, in metres */
const ROOM = 0.62, /** two who are meant to touch */ TOUCH = 0.36, /** one who tackles and the man with the ball */ CHALLENGE = 0.52, /** and the most that legs may add */ WIDER = 0.34;
/** two middles are never seen nearer than ROOM, and up to this much more while limbs still cross. There one comes round the other no faster than SWING radians a second. */
const STRETCH = 0.2, SWING = 7;
/** how far the line between two men may turn at once: the cosine of 60 degrees */
const ROUND = 0.5;
/** how far ahead he looks (seconds), how far he steps aside at most, and how fast he does that and comes back (metres a second) */
const AHEAD = 0.5, MOST = 0.75, OUT = 3.2, BACK = 1.1;

/** how much of the stepping aside is `a`'s: the man with the ball holds his line */
const share = (a: Body, b: Body): number => (a.holds ? 0 : b.holds ? 1 : a.gives / (a.gives + b.gives));

export class Room {
  #off = new Float32Array(23 * 2); #to = new Float32Array(23 * 2); /** what the legs of two men still asked for */ #wider = new Float32Array(23 * 23);
  /** where each was seen in the last picture, and whether he was in it */ #seen = new Float32Array(23 * 2); #was = new Uint8Array(23);
  cut(): void { this.#off.fill(0); this.#wider.fill(0); this.#was.fill(0); }
  /** how far man `i` is out of his place */
  off(i: number): [number, number] { return [this.#off[i * 2]!, this.#off[i * 2 + 1]!]; }
  /** Where everybody is seen in this picture. Changes `x` and `z` of the men. */
  step(men: readonly Body[], dt: number): void {
    const to = this.#to; to.fill(0);
    for (let turn = 0; turn < 4; turn++) for (let k = 0; k < men.length; k++) for (let l = k + 1; l < men.length; l++) {
      const a = men[k]!, b = men[l]!, gives = a.gives + b.gives, px = b.x + to[b.i * 2]! - a.x - to[a.i * 2]!, pz = b.z + to[b.i * 2 + 1]! - a.z - to[a.i * 2 + 1]!;
      if (!gives || px * px + pz * pz > 25) continue;
      const meant = a.meets === b.i || b.meets === a.i, pair = this.#pair(a.i, b.i), room = !meant ? ROOM + this.#wider[pair]! : a.challenge || b.challenge ? CHALLENGE + this.#wider[pair]! : TOUCH;
      const vx = b.vx - a.vx, vz = b.vz - a.vz, v2 = vx * vx + vz * vz, when = v2 > 0.25 ? Math.max(0, Math.min(AHEAD, -(px * vx + pz * vz) / v2)) : 0, qx = px + vx * when, qz = pz + vz * when, d = Math.hypot(qx, qz);
      // where the two are seen now, and whether that is on other sides of each other from where they are going
      const sx = b.x + this.#off[b.i * 2]! - a.x - this.#off[a.i * 2]!, sz = b.z + this.#off[b.i * 2 + 1]! - a.z - this.#off[a.i * 2 + 1]!, s = Math.hypot(sx, sz), across = s > 0.2 && s < room && qx * sx + qz * sz < ROUND * s * d;
      if (d >= room && !across) continue;
      // those who would meet head on pass each other on one side, always the same one
      let ux = d > 0.08 ? qx / d : 0, uz = d > 0.08 ? qz / d : 0;
      if (d <= 0.08) { const v = Math.sqrt(v2); if (v > 0.1) { ux = -vz / v; uz = vx / v; } else { uz = 1; } }
      // two whose ways cross are not pushed back through each other: the line between them turns, and they go round
      if (across) { const n = (sx * uz - sz * ux < 0 ? -1 : 1) * Math.sqrt(1 - ROUND * ROUND), x = sx / s, z = sz / s; ux = x * ROUND - z * n; uz = z * ROUND + x * n; }
      const need = (room - (qx * ux + qz * uz)) * (1 - when / (AHEAD * 1.6)), wa = share(a, b);
      to[a.i * 2] = to[a.i * 2]! - ux * need * wa; to[a.i * 2 + 1] = to[a.i * 2 + 1]! - uz * need * wa; to[b.i * 2] = to[b.i * 2]! + ux * need * (1 - wa); to[b.i * 2 + 1] = to[b.i * 2 + 1]! + uz * need * (1 - wa);
    }
    for (const m of men) {
      const i = m.i * 2, off = this.#off; let tx = to[i]!, tz = to[i + 1]!; const far = Math.hypot(tx, tz); if (far > MOST) { tx *= MOST / far; tz *= MOST / far; }
      // he never leaves where he is in a hurry, or legs would slide
      const dx = tx - off[i]!, dz = tz - off[i + 1]!, l = Math.hypot(dx, dz), most = (Math.hypot(tx, tz) > Math.hypot(off[i]!, off[i + 1]!) ? OUT : BACK) * dt, w = l > most ? most / l : 1;
      // a man who goes to ground stays where he is seen until he is up
      if (m.gives > 0) { off[i] = off[i]! + dx * w; off[i + 1] = off[i + 1]! + dz * w; }
      m.x += off[i]!; m.z += off[i + 1]!;
    }
    this.#apart(men, dt);
    for (let p = 0; p < this.#wider.length; p++) if (this.#wider[p]) this.#wider[p] = Math.max(0, this.#wider[p]! - 0.3 * dt);
  }
  /** However their ways cross, two are never seen on one spot: the line between them only swings round, from where it was in the last picture */
  #apart(men: readonly Body[], dt: number): void {
    const seen = this.#seen, was = this.#was;
    for (let turn = 0; turn < 2; turn++) for (let k = 0; k < men.length; k++) for (let l = k + 1; l < men.length; l++) {
      const a = men[k]!, b = men[l]!, gives = a.gives + b.gives;
      if (!gives || !was[a.i] || !was[b.i] || ((a.meets === b.i || b.meets === a.i) && !a.challenge && !b.challenge)) continue;
      const x = b.x - a.x, z = b.z - a.z; if (x * x + z * z > 1) continue;
      const px = seen[b.i * 2]! - seen[a.i * 2]!, pz = seen[b.i * 2 + 1]! - seen[a.i * 2 + 1]!, p = Math.hypot(px, pz); if (p < 0.2 || p > 1.5) continue;
      // how far round they would be since the last picture, and how far they may be
      const never = ROOM + Math.min(STRETCH, this.#wider[this.#pair(a.i, b.i)]!), d = Math.hypot(x, z), by = Math.atan2(px * z - pz * x, px * x + pz * z);
      if (d >= never && Math.abs(by) <= SWING * dt) continue;
      const turned = Math.max(-SWING * dt, Math.min(SWING * dt, by)), c = Math.cos(turned), n = Math.sin(turned), far = Math.max(never, d) / p;
      const dx = (px * c - pz * n) * far - x, dz = (px * n + pz * c) * far - z, wa = share(a, b);
      a.x -= dx * wa; a.z -= dz * wa; b.x += dx * (1 - wa); b.z += dz * (1 - wa);
      this.#off[a.i * 2] = this.#off[a.i * 2]! - dx * wa; this.#off[a.i * 2 + 1] = this.#off[a.i * 2 + 1]! - dz * wa; this.#off[b.i * 2] = this.#off[b.i * 2]! + dx * (1 - wa); this.#off[b.i * 2 + 1] = this.#off[b.i * 2 + 1]! + dz * (1 - wa);
    }
    was.fill(0); for (const m of men) { was[m.i] = 1; seen[m.i * 2] = m.x; seen[m.i * 2 + 1] = m.z; }
  }
  /** Seen with their arms and legs, two men still reach `deep` metres into each other: more room next time */
  still(i: number, j: number, deep: number, dt: number): void { const p = this.#pair(i, j); this.#wider[p] = Math.min(WIDER, this.#wider[p]! + deep * Math.min(1, dt * 18)); }
  #pair(i: number, j: number): number { return i < j ? i * 23 + j : j * 23 + i; }
}

type P = readonly [number, number, number];
/** the parts of a man that another one must not be inside: from one bone to another, and how thick */
export const PARTS: readonly (readonly [string, string, number])[] = [['root', 'spine01', 0.13], ['head', 'head', 0.09], ['upperleg01.L', 'lowerleg01.L', 0.07], ['upperleg01.R', 'lowerleg01.R', 0.07], ['lowerleg01.L', 'foot.L', 0.05], ['lowerleg01.R', 'foot.R', 0.05]];
/** how far apart two pieces of line are at their nearest */
export function between(p1: P, q1: P, p2: P, q2: P): number {
  const d1x = q1[0] - p1[0], d1y = q1[1] - p1[1], d1z = q1[2] - p1[2], d2x = q2[0] - p2[0], d2y = q2[1] - p2[1], d2z = q2[2] - p2[2], rx = p1[0] - p2[0], ry = p1[1] - p2[1], rz = p1[2] - p2[2];
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz, unit = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v); let s = 0, t = 0;
  if (a < 1e-9) t = e < 1e-9 ? 0 : unit(f / e);
  else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e < 1e-9) s = unit(-c / a);
    else { const b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b; s = den > 1e-9 ? unit((b * f - c * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = unit(-c / a); } else if (t > 1) { t = 1; s = unit((b - c) / a); } }
  }
  return Math.hypot(rx + d1x * s - d2x * t, ry + d1y * s - d2y * t, rz + d1z * s - d2z * t);
}
/** how far two men are inside each other, their parts as a list of ends and thickness */
export function inside(a: readonly (readonly [P, P, number])[], b: readonly (readonly [P, P, number])[]): number {
  let deep = 0;
  for (const x of a) for (const y of b) { const d = x[2] + y[2] - between(x[0], x[1], y[0], y[1]); if (d > deep) deep = d; }
  return deep;
}
