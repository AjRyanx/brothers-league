/** The ball at full speed. A dozen passes a second cannot be seen, so the ball goes from one man who really had it to another who really has it now,
 *  slowly enough to follow, and each of them holds it at his feet and kicks it. */
import { facing, SWING, touchAt } from '@bl/art';

/** real seconds: how long he keeps it at least, how long his swing takes, and how fast the ball goes in metres a second */
export const RELAY = { keep: 0.38, swing: 0.13, follow: 0.24, pace: 62 };
export class Relay {
  /** who has it, or had it last; who gets it */
  from = -1; to = -1;
  /** seconds since he got it, or since his swing began */
  #t = 0; #fly = 0; #x = 0; #y = 0; angle = 0;
  /** steps of the swing, for the drawing. Below zero: nobody kicks. */
  swing = -1; kicker = -1;
  stop(): void { this.from = this.to = this.kicker = -1; this.swing = -1; }
  /** `man` says where a man is drawn, `owner` who has the ball in the match now, `size` how big men are drawn */
  update(dt: number, owner: number, man: (i: number) => readonly [number, number], way: (i: number) => 1 | -1, size: number, out: { x: number; y: number; z: number }): void {
    this.#t += dt;
    const foot = (i: number, angle: number): [number, number] => { const [x, y] = man(i), t = touchAt('foot', angle); return [x + t[0] * size, y + t[1] * size]; };
    if (this.swing >= 0) { this.swing += (dt * (this.swing < SWING.strike ? SWING.strike / RELAY.swing : (SWING.end - SWING.strike) / RELAY.follow)); if (this.swing >= SWING.end) { this.swing = -1; this.kicker = -1; } }
    if (this.from < 0) { if (owner < 0) return; this.from = owner; this.#t = 0; }
    if (this.to < 0 && owner >= 0 && owner !== this.from && this.#t > RELAY.keep) {
      const a = man(this.from), b = man(owner);
      this.to = owner; this.#fly = -1; this.angle = Math.atan2(b[1] - a[1], b[0] - a[0]); this.kicker = this.from; this.swing = 0;
    }
    if (this.to < 0) { const [x, y] = foot(this.from, way(this.from) > 0 ? 0 : Math.PI); out.x = x; out.y = y; out.z = 0; return; }
    const end = foot(this.to, facing(this.angle).side > 0 ? Math.PI : 0);
    if (this.#fly < 0) {
      [out.x, out.y] = foot(this.from, this.angle); out.z = 0;
      if (this.swing >= SWING.strike || this.swing < 0) { this.#fly = 0; this.#x = out.x; this.#y = out.y; }
      return;
    }
    const far = Math.hypot(end[0] - this.#x, end[1] - this.#y);
    this.#fly = Math.min(1, this.#fly + dt / Math.max(0.12, far / RELAY.pace));
    out.x = this.#x + (end[0] - this.#x) * this.#fly; out.y = this.#y + (end[1] - this.#y) * this.#fly; out.z = far > 25 ? Math.min(5, far * 0.12) * 4 * this.#fly * (1 - this.#fly) : 0;
    if (this.#fly >= 1) { this.from = this.to; this.to = -1; this.#t = 0; }
  }
}
