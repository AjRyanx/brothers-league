/** What a man has seen, and when. He watches the ball, and what is behind him he only knows if he has turned his head. He plays the ball to somebody he has seen: see `knows`. No bonus: one who looks around more has more to choose from. Plan: Every Position 5 and 12. */
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export interface Spot { x: number; y: number; off?: unknown }
export const SIGHT = {
  /** cosine of half of what he sees without turning his head, and of what one glance over his shoulder adds */ front: -0.1, glance: 0.35,
  /** metres he takes in without looking up: with the ball at his feet, and without it */ down: 19, up: 34,
  /** and with the ball in their half, where everything is in front of him */ ahead: 40,
  /** seconds he remembers where somebody was */ memory: 3.5,
  /** metres: so near he hears him */ near: 7,
  /** he looks over his shoulder this far round from the ball, and with the ball he lifts his head and looks this far to one side */ round: 2, lifts: 0.6,
  /** seconds a glance takes */ lasts: 0.5,
};
/** Glances a second. An ordinary man (66) looks about every three seconds, a very good one more than once every two, a poor one hardly at all. */
export const glances = (vision: number): number => cl(0.32 + (vision - 66) * 0.0115, 0.06, 0.85);
/** how far away he still takes a man in while glancing, in metres */
export const reaches = (vision: number): number => cl(33 + (vision - 66) * 0.5, 14, 60);
/** the seconds he needs to turn round with the ball when he took it with his back to where he wants to go */
export const turning = (touch: number): number => cl(0.95 - (touch - 66) * 0.009, 0.55, 1.4);

export class Sight {
  /** when each of 22 men last saw each other one, in seconds of the match */
  seen = new Float64Array(22 * 22).fill(-99);
  /** where he looks over his shoulder, as an angle on the pitch, and until when */
  at = new Float64Array(22); until = new Float64Array(22).fill(-99);
  /** which shoulder comes next, and how often he has looked in all */
  side = new Int8Array(22).fill(1); count = new Int32Array(22);
  /** he has looked round at all, and when */
  last = new Float64Array(22).fill(-99);
  /** everything he can see from here, looking that way (a unit vector), within `far` metres */
  sees(i: number, P: readonly Spot[], fx: number, fy: number, wide: number, far: number, now: number): void {
    const p = P[i]!, k = i * 22;
    for (let j = 0; j < 22; j++) {
      const q = P[j]!; if (j === i || q.off) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < SIGHT.near || (d < far && dx * fx + dy * fy > d * wide)) this.seen[k + j] = now;
    }
  }
  /** he turns his head away from what he watches: over one shoulder now, over the other the next time */
  glance(i: number, P: readonly Spot[], fx: number, fy: number, far: number, now: number, turn: number = SIGHT.round): void {
    const a = Math.atan2(fy, fx) + this.side[i]! * turn;
    this.at[i] = a; this.until[i] = now + SIGHT.lasts; this.side[i] = -this.side[i]!; this.count[i]!++; this.last[i] = now;
    this.sees(i, P, Math.cos(a), Math.sin(a), SIGHT.glance, far, now);
  }
  knows(i: number, j: number, now: number): boolean { return now - this.seen[i * 22 + j]! <= SIGHT.memory; }
  /** another man has taken this place */
  forget(i: number): void { this.seen.fill(-99, i * 22, i * 22 + 22); for (let k = 0; k < 22; k++) this.seen[k * 22 + i] = -99; this.last[i] = -99; }
}
