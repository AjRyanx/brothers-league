/** How the ball turns. It has a spin of its own: a kick gives it one, the air hardly takes it away, the grass turns it into rolling, and hands stop it. */
import { type Quaternion as Turn, Quaternion, Vector3 } from 'three';

const A = new Vector3(), B = new Vector3(), Q = new Quaternion();
/** Hands that hold it: how firmly (0 to 1), and which way the man's chest is turned */
export interface Grip { w: number; turn: Quaternion }
/** the fastest it is drawn, in radians a picture: beyond that the pattern seems to turn back */
const MOST = 0.55;
export class Spin {
  /** radians a second, about the axes of the pitch */
  readonly w = new Vector3();
  #at = new Vector3(NaN); #v = new Vector3(); #by: Quaternion | undefined; #rel = new Quaternion();
  /** `radius`: of the ball. `dt`: seconds since the last picture. */
  step(at: Vector3, turn: Turn, radius: number, dt: number, grip?: Grip): void {
    if (dt <= 0) return;
    const v = A.copy(at).sub(this.#at).divideScalar(dt), jumped = !(this.#at.distanceTo(at) < 8); this.#at.copy(at);
    if (jumped) { this.w.set(0, 0, 0); this.#v.set(0, 0, 0); this.#by = undefined; return; }
    if (grip && grip.w > 0.5) {
      // it turns with the man who holds it, and not by itself
      if (this.#by !== grip.turn) { this.#by = grip.turn; this.#rel.copy(grip.turn).invert().multiply(turn as Quaternion); }
      turn.copy(grip.turn).multiply(this.#rel); this.w.set(0, 0, 0); this.#v.copy(v); return;
    }
    this.#by = undefined;
    const s = Math.hypot(v.x, v.z), change = B.copy(v).sub(this.#v).length(), low = at.y < radius + 0.07;
    if (change > 5 && s > 4) {
      // struck: under a high ball the foot sends it spinning backwards, and a low one soon rolls
      const k = v.y > 2.5 ? -Math.min(34, s * 1.4) : (s / radius) * 0.3; this.w.set((v.z / s) * k, 0, (-v.x / s) * k);
    } else if (s > 3 && !low) {
      // a ball that bends spins the way it bends
      const bends = (this.#v.z * v.x - this.#v.x * v.z) / (s * s * dt); this.w.y += (Math.max(-30, Math.min(30, bends * 60)) - this.w.y) * Math.min(1, dt * 5);
    }
    // the bounce and the grass turn the spin into rolling
    if (low) { const e = 1 - Math.exp(-dt * 14); this.w.x += (v.z / radius - this.w.x) * e; this.w.z += (-v.x / radius - this.w.z) * e; this.w.y *= 1 - e * 0.3; } else this.w.multiplyScalar(Math.exp(-dt * 0.2));
    this.#v.lerp(v, change > 5 ? 1 : 0.4);
    const by = this.w.length() * dt; if (by > 1e-4) turn.premultiply(Q.setFromAxisAngle(B.copy(this.w).normalize(), Math.min(MOST, by)));
  }
}
