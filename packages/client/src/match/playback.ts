/** Keeps the frames the server has sent and says where the picture is now, a moment behind the server so that it never stutters. */
import { FRAME } from '@bl/server/protocol';

const DELAY = 180;
/** Where the ball is between two frames: there are three more points on the way */
export function ballAt(a: Int16Array, b: Int16Array, u: number, to: { x: number; y: number; z: number }): void {
  const t = Math.max(0, Math.min(3.9999, u * 4)), i = Math.floor(t), w = t - i, at = (k: number, c: number) => (k === 0 ? a[44 + c]! : k === 4 ? b[44 + c]! : b[FRAME.path + (k - 1) * 3 + c]!) / 100, mix = (c: number) => at(i, c) + (at(i + 1, c) - at(i, c)) * w;
  to.x = mix(0); to.y = mix(1); to.z = mix(2);
}
/** A goal being shown again: from which side, and the frames of the strike and the goal */
export interface Again { angle: number; strike: Int16Array; goal: Int16Array; /** steps since the ball went in, below zero before that */ since: number }
interface Picture { a: Int16Array; b: Int16Array; /** the frames before and after these */ before: Int16Array; after: Int16Array; u: number; pace: number; again?: Again }
class Playback {
  #frames: Int16Array[] = []; #first = -1;
  #marks: { at: number; head: number; again: number; angle: number; strike: number; goal: number }[] = [];
  moment = false; #moments: { at: number; on: boolean }[] = [];
  #head = 0;
  /** Playing together: a goal is shown again beside the match, and the match goes on */
  beside = false;
  start(beside = false): void { this.beside = beside; this.#frames = []; this.#first = -1; this.#marks = []; this.#moments = []; this.#head = 0; this.moment = false; }
  push(b: ArrayBuffer): void {
    const h = new Float64Array(b, 0, FRAME.header), from = h[0]!, data = new Int16Array(b, FRAME.header * 8), n = data.length / FRAME.size, now = performance.now();
    if (this.#first < 0) { this.#first = from; this.#head = from; }
    for (let i = 0; i < n; i++) this.#frames[from - this.#first + i] = data.subarray(i * FRAME.size, (i + 1) * FRAME.size);
    this.#marks.push({ at: now, head: h[1]!, again: h[4]!, angle: h[5]!, strike: h[6]!, goal: h[7]! });
    if (this.#marks.length > 60) this.#marks.shift();
    this.#moments.push({ at: now, on: h[2] === 1 });
    if (this.#moments.length > 60) this.#moments.shift();
  }
  /** Two frames and how far between them the picture is, plus steps per second */
  now(): Picture | undefined {
    const s = this.#spot();
    if (!s) return undefined;
    const { x, y, t, span } = s, head = y ? x.head + (y.head - x.head) * Math.max(0, Math.min(1, (t - x.at) / span)) : x.head, was = this.#head;
    this.#head = Math.max(was, Math.min(head, this.#first + this.#frames.length - 1));
    for (const q of this.#moments) if (q.at <= t) this.moment = q.on;
    const again = this.beside ? undefined : this.again();
    if (again) return again;
    const at = this.#head - this.#first, k = Math.floor(at), a = this.#frames[k] ?? this.#frames.at(-1)!, b = this.#frames[k + 1] ?? a;
    return { a, b, before: this.#frames[k - 1] ?? a, after: this.#frames[k + 2] ?? b, u: at - k, pace: y ? ((y.head - x.head) / Math.max(1, span)) * 1000 : 0 };
  }
  /** What the server said last before this moment, and what it said next */
  #spot() {
    if (!this.#frames.length) return undefined;
    const t = performance.now() - DELAY, m = this.#marks;
    let i = m.length - 1;
    while (i > 0 && m[i]!.at > t) i--;
    const x = m[i]!, y = m[i + 1];
    return { x, y, t, span: y ? y.at - x.at : 1 };
  }
  /** The goal that is being shown again, if any */
  again(): (Picture & { again: Again }) | undefined {
    const s = this.#spot();
    if (!s) return undefined;
    const { x, y, t, span } = s, f = this.#first, strike = this.#frames[x.strike - f], goal = this.#frames[x.goal - f];
    if (x.again < f || !strike || !goal) return undefined;
    const same = y && y.again >= 0 && y.angle === x.angle && y.goal === x.goal, w = y ? Math.max(0, Math.min(1, (t - x.at) / span)) : 0, at = Math.max(0, x.again + (same ? (y.again - x.again) * w : 0) - f), k = Math.floor(at), a = this.#frames[k] ?? goal, b = this.#frames[k + 1] ?? a;
    return { a, b, before: this.#frames[k - 1] ?? a, after: this.#frames[k + 2] ?? b, u: at - k, pace: same ? ((y.again - x.again) / Math.max(1, span)) * 1000 : 2, again: { angle: x.angle, strike, goal, since: at - (x.goal - f) } };
  }
}
export const playback = new Playback();
