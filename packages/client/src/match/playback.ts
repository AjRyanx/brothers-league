/** Keeps the frames the server has sent and says where the picture is now, a moment behind the server so that it never stutters. */
import { FRAME } from '@bl/server/protocol';

const DELAY = 180;
/** How far the way may bend at a point and still be one way: metres, and a part of how far it goes between two points. More than that is a touch, a post or a bounce, and has a corner. */
const BEND = 0.05, TURN = 0.3;
/** how much of the evening-out a man near the ball gets, see #even */
const ONBALL = 0.5;
/** Where the ball is between two frames: there are three more points on the way. It goes through them in one curve, so that nobody sees the points, and only has a corner where something hit it. `after`: the frame after these two. */
export function ballAt(a: Int16Array, b: Int16Array, u: number, to: { x: number; y: number; z: number }, after?: Int16Array): void {
  const t = Math.max(0, Math.min(3.9999, u * 4)), i = Math.floor(t), last = after ? 5 : 4;
  // from the last point before `a` to the first one after `b`
  const at = (k: number, c: number) => (k < 0 ? a[FRAME.path + 6 + c]! : k === 0 ? a[44 + c]! : k === 4 ? b[44 + c]! : k > 4 ? after![FRAME.path + c]! : b[FRAME.path + (k - 1) * 3 + c]!) / 100, go = (k: number, c: number) => at(k + 1, c) - at(k, c), far = (k: number) => Math.hypot(go(k, 0), go(k, 1));
  // placed anew for a restart, it is there at once: it does not fly to its spot, perhaps through the goal
  const all = far(i), w = all > 3 ? 0 : t - i, v = w * w, q = v * w;
  /** is the way before point `k` and the way after it one way? */
  const one = (k: number) => { if (k - 1 < -1 || k + 1 > last) return false; const p = far(k - 1), n = far(k); return p <= 3 && n <= 3 && Math.hypot(go(k, 0) - go(k - 1, 0), go(k, 1) - go(k - 1, 1)) < BEND + TURN * Math.min(p, n) && Math.abs(go(k, 2) - go(k - 1, 2)) < BEND + TURN * Math.min(p, n); };
  const from = one(i), till = one(i + 1), mix = (c: number) => { const d = go(i, c), m1 = from ? (go(i - 1, c) + d) / 2 : d, m2 = till ? (d + go(i + 1, c)) / 2 : d; return at(i, c) + (q - 2 * v + w) * m1 + (3 * v - 2 * q) * d + (q - v) * m2; };
  to.x = mix(0); to.y = mix(1); to.z = Math.max(0, mix(2));
}
/** A goal being shown again: from which side, and the frames of the strike and the goal */
export interface Again { angle: number; strike: Int16Array; goal: Int16Array; /** steps since the ball went in, below zero before that */ since: number }
export interface Touch { steps: number; foot: 'L' | 'R'; x: number; y: number }
interface Picture { a: Int16Array; b: Int16Array; /** the frames before and after these */ before: Int16Array; after: Int16Array; /** and two steps after that, if it is known */ later?: Int16Array | undefined; /** the man on the ball touches it: in how many steps, below zero when he has just done it, and with which foot */ taps?: { steps: number; foot: 'L' | 'R' } | undefined; /** all his touches that are known already, and where on the pitch the ball is then */ touches?: Touch[]; u: number; pace: number; again?: Again; /** changes when the clock has jumped */ cuts: number }
interface Mark { at: number; head: number; again: number; angle: number; strike: number; goal: number; /** extra pictures of a celebration: how far they are, below zero for none, and the frame they follow */ party: number; after: number; cuts: number }
class Playback {
  #frames: Int16Array[] = []; #first = -1; /** the same with even runs, see #even */ #runs: (Int16Array | undefined)[] = [];
  #marks: Mark[] = [];
  #extra: { after: number; frames: Int16Array[] } | undefined;
  moment = false; #moments: { at: number; on: boolean }[] = [];
  #head = 0; /** what the server's clock says against this one, with the quickest way here */ #lag = Infinity; /** how many messages in a row came much later than that */ #late = 0;
  /** The moment the picture is for. Everything in one picture asks for the same one. */ #time = 0;
  /** Playing together: a goal is shown again beside the match, and the match goes on */
  beside = false;
  start(beside = false): void { this.beside = beside; this.#frames = []; this.#runs = []; this.#first = -1; this.#marks = []; this.#extra = undefined; this.#moments = []; this.#head = 0; this.#lag = Infinity; this.#late = 0; this.moment = false; }
  push(b: ArrayBuffer): void {
    const h = new Float64Array(b, 0, FRAME.header), from = h[0]!, data = new Int16Array(b, FRAME.header * 8), more = h[10]!, n = data.length / FRAME.size - more, now = performance.now();
    if (more) this.#extra = { after: h[9]!, frames: Array.from({ length: more }, (_, i) => data.subarray((n + i) * FRAME.size, (n + i + 1) * FRAME.size)) };
    if (this.#first < 0) { this.#first = from; this.#head = from; }
    for (let i = 0; i < n; i++) this.#frames[from - this.#first + i] = data.subarray(i * FRAME.size, (i + 1) * FRAME.size);
    // a message that was late on its way still counts from when it was sent: the clock on the screen runs evenly
    // the quickest way here is found little by little, or everybody would jump each time one message is a bit quicker. If all of them take longer now, that is the new way.
    const took = h[3]! ? now - h[3]! : 0; this.#late = took - this.#lag > 100 ? this.#late + 1 : 0;
    if (!h[3]! || this.#lag === Infinity || this.#late > 20 || this.#lag - took > 100) this.#lag = took; else this.#lag += took < this.#lag ? Math.max(-1, (took - this.#lag) * 0.2) : 0.02;
    const at = h[3]! ? h[3]! + this.#lag : now;
    this.#marks.push({ at, head: h[1]!, again: h[4]!, angle: h[5]!, strike: h[6]!, goal: h[7]!, party: h[8]!, after: h[9]!, cuts: h[11]! });
    if (this.#marks.length > 60) this.#marks.shift();
    this.#moments.push({ at, on: h[2] === 1 });
    if (this.#moments.length > 60) this.#moments.shift();
  }
  /** The match decides four times a second how fast a man runs, and may change it at once. A man of flesh cannot: he is seen to speed up and slow down over half a second. With the ball or near it only by half as much, which is a hand's breadth, so that his foot still finds it. Whoever does anything but run is exactly where the match has him. */
  #even(i: number): Int16Array | undefined {
    const f = this.#frames[i], done = this.#runs[i]; if (!f || done) return done ?? f;
    const near = [-2, -1, 0, 1, 2].map((k) => this.#frames[i + k]); if (near.some((x) => !x)) return f;
    const o = f.slice(), [a, b, , d, e] = near as Int16Array[], acts = (g: Int16Array, m: number) => ((g[49 + (m >> 1)]! >> (m % 2 ? 8 : 0)) & 255) > 0;
    for (let m = 0; m < 22; m++) {
      let w = 1; const x = m * 2;
      for (const [j, g] of near.entries()) { const far = Math.hypot(g![x]! - g![44]!, g![x + 1]! - g![45]!) / 100; w = Math.min(w, Math.max(ONBALL, (far - 1.6) / 2.5 + Math.abs(j - 2) * 0.2), acts(g!, m) ? Math.abs(j - 2) / 3 : 1); if (j && Math.hypot(g![x]! - near[j - 1]![x]!, g![x + 1]! - near[j - 1]![x + 1]!) > 350) w = 0; }
      if (w > 0) for (const c of [x, x + 1]) o[c] = Math.round(f[c]! * (1 - w) + ((a![c]! + 2 * b![c]! + 3 * f[c]! + 2 * d![c]! + e![c]!) / 9) * w);
    }
    return (this.#runs[i] = o);
  }
  /** Two frames and how far between them the picture is, plus steps per second. `time`: the moment of the picture, which is the same distance from the last one as they are on the screen. When the work on it begins is not. */
  now(time = performance.now()): Picture | undefined {
    this.#time = time;
    const s = this.#spot();
    if (!s) return undefined;
    const { x, prev, t, span, next } = s, y = s.y?.cuts === x.cuts ? s.y : undefined;
    const coast = !s.y && prev && prev.cuts === x.cuts && x.party < 0 && x.again < 0 && x.at > prev.at ? (x.head - prev.head) / (x.at - prev.at) : 0;
    // the server moves the clock twenty times a second. Its pace goes over from one of these to the next, or a change of pace would be seen as steps.
    const pair = y ? (y.head - x.head) / Math.max(1, span) : 0, runs = (p: Mark | undefined, q: Mark | undefined) => (p && q && p.cuts === q.cuts && p.party < 0 && q.party < 0 && q.at > p.at ? (q.head - p.head) / (q.at - p.at) : undefined), join = (other: number | undefined) => (other === undefined ? pair : other <= 0 || pair <= 0 ? 0 : (2 * other * pair) / (other + pair));
    const w = y ? Math.max(0, Math.min(1, (t - x.at) / span)) : 0, m1 = join(runs(prev, x)), m2 = join(runs(y, next)), long = Math.max(1, span), rate = pair * 6 * w * (1 - w) + m1 * (3 * w * w - 4 * w + 1) + m2 * (3 * w * w - 2 * w);
    const head = y ? x.head + (y.head - x.head) * w * w * (3 - 2 * w) + long * (m1 * w * (1 - w) ** 2 - m2 * w * w * (1 - w)) : x.head + coast * Math.max(0, Math.min(150, t - x.at)), was = this.#head;
    this.#head = Math.max(was, Math.min(head, this.#first + this.#frames.length - 1));
    for (const q of this.#moments) if (q.at <= t) this.moment = q.on;
    const again = this.beside ? undefined : this.again();
    if (again) return again;
    const e = this.#extra;
    if (x.party >= 0 && e && e.after === x.after && x.after >= this.#first) {
      const same = y && y.party >= 0, p = Math.max(0, Math.min(e.frames.length, x.party + (same ? (y.party - x.party) * Math.max(0, Math.min(1, (t - x.at) / span)) : 0))), k = Math.floor(p), at = (j: number) => (j <= 0 ? this.#frames[e.after - this.#first + j] : e.frames[Math.min(j, e.frames.length) - 1]) ?? e.frames[0]!;
      return { a: at(k), b: at(k + 1), before: at(k - 1), after: at(k + 2), u: p - k, pace: 6.8, cuts: x.cuts };
    }
    const at = this.#head - this.#first, k = Math.floor(at), a = this.#even(k) ?? this.#frames.at(-1)!, b = this.#even(k + 1) ?? a;
    return { a, b, before: this.#even(k - 1) ?? a, after: this.#even(k + 2) ?? b, later: this.#even(k + 4), taps: this.#taps(k, at - k), touches: this.#touches(k, at - k), u: at - k, pace: y ? rate * 1000 : coast * 1000, cuts: x.cuts };
  }
  /** The touch of a dribbler that is nearest now, or comes next: known up to five steps ahead, so that he can time his run to it */
  #taps(k: number, u: number): Picture['taps'] {
    const own = this.#frames[k]?.[48] ?? -1; if (own < 0) return undefined; let last: Picture['taps'];
    for (let j = k; j <= k + 6; j++) {
      const f = this.#frames[j], p = f?.[FRAME.push]; if (!f || f[48] !== own) break; if (!p) continue;
      const steps = j - (4 - Math.abs(p)) / 4 - k - u, tap = { steps, foot: p > 0 ? 'R' as const : 'L' as const };
      if (steps < 0) { if (steps > -0.5) last = tap; } else return last && -last.steps < steps ? last : tap;
    }
    return last;
  }
  #touches(k: number, u: number): Touch[] {
    const own = this.#frames[k]?.[48] ?? -1, o: Touch[] = []; if (own < 0) return o;
    for (let j = k; j <= k + 8; j++) { const f = this.#frames[j], p = f?.[FRAME.push]; if (!f || f[48] !== own) break; if (!p) continue; const i = Math.abs(p) - 1, at = i === 3 ? 44 : FRAME.path + i * 3; o.push({ steps: j - (3 - i) / 4 - k - u, foot: p > 0 ? 'R' : 'L', x: f[at]! / 100, y: f[at + 1]! / 100 }); }
    return o;
  }
  #mean = new Float32Array(46);
  /** Where everybody and the ball were on average over the last `n` steps, in metres */
  mean(n: number): Float32Array {
    const o = this.#mean.fill(0), end = this.#head - this.#first, far = Math.min(n, end), k = Math.max(1, Math.min(48, Math.ceil(far)));
    for (let j = 0; j <= k; j++) { const at = end - (far * j) / k, i = Math.floor(at), u = at - i, /* after a long jump some steps were never sent */ a = this.#frames[i] ?? this.#frames.at(-1)!, b = this.#frames[i + 1] ?? a; for (let c = 0; c < 46; c++) o[c]! += (a[c]! + (b[c]! - a[c]!) * u) / 100 / (k + 1); }
    return o;
  }
  /** What the server said last before this moment, and what it said next */
  #spot() {
    if (!this.#frames.length) return undefined;
    const t = this.#time - DELAY, m = this.#marks;
    let i = m.length - 1;
    while (i > 0 && m[i]!.at > t) i--;
    const x = m[i]!, y = m[i + 1], prev = i > 0 ? m[i - 1] : undefined;
    return { x, y, prev, next: m[i + 2], t, span: y ? y.at - x.at : 1 };
  }
  /** The goal that is being shown again, if any */
  again(): (Picture & { again: Again }) | undefined {
    const s = this.#spot();
    if (!s) return undefined;
    const { x, y, t, span } = s, f = this.#first, strike = this.#frames[x.strike - f], goal = this.#frames[x.goal - f];
    if (x.again < f || !strike || !goal) return undefined;
    const same = y && y.again >= 0 && y.angle === x.angle && y.goal === x.goal, w = y ? Math.max(0, Math.min(1, (t - x.at) / span)) : 0, at = Math.max(0, x.again + (same ? (y.again - x.again) * w : 0) - f), k = Math.floor(at), a = this.#even(k) ?? goal, b = this.#even(k + 1) ?? a;
    return { a, b, before: this.#even(k - 1) ?? a, after: this.#even(k + 2) ?? b, taps: this.#taps(k, at - k), touches: this.#touches(k, at - k), u: at - k, pace: same ? ((y.again - x.again) / Math.max(1, span)) * 1000 : 2, cuts: x.cuts, again: { angle: x.angle, strike, goal, since: at - (x.goal - f) } };
  }
}
export const playback = new Playback();


