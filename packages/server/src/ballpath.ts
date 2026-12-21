/** Where the ball is on screen between the engine's four steps a second: flight, curl, bounce, posts and nets.
 *  It only fills in what the engine has decided. Kicks start and end at a foot, a head or hands, close to where the engine says, and nothing here can change a match. */
import type { Flight, Match } from '@bl/engine';
import { ballHeight, glovesAt, SIZES, type Touch, touchAt } from '@bl/art';
import { GOAL } from './protocol.ts';

/** points inside one engine step, and how finely the physics runs between them */
export const POINTS = 4;
const STEP = 0.25, FINE = 4, H = STEP / POINTS / FINE, G = 9.8, LONG = 105, WIDE = 68, MID = WIDE / 2;
/** seconds a ball that left play may roll on before it is placed for the restart */
const AFTER = { goal: 3.3, out: 1.5 };
type V = [number, number, number];
interface Shape { /** where it is seen to start */ x0: number; y0: number; z0: number; z1: number; bump: number; curl: number; nx: number; ny: number; /** where it is seen to end */ x: number; y: number }
/** The same kick always looks the same */
const chance = (f: Flight, n: number): number => { const v = Math.sin(f.x0 * 12.9898 + f.y0 * 78.233 + f.by * 37.719 + n * 4.1414) * 43758.5453; return v - Math.floor(v); };
export function shapeOf(f: Flight, from: number, x0 = f.x0, y0 = f.y0): Shape {
  const d = Math.hypot(f.x - f.x0, f.y - f.y0) || 1, fall = (G * f.T * f.T) / 8, r = chance(f, 1), side = chance(f, 2) * 2 - 1;
  let z1 = 0, bump = 0, curl = side * 0.012 * d;
  if (f.k === 'shot') {
    bump = f.res === 'block' ? 0.1 : fall;
    curl = side * Math.min(f.kind === 3 ? 2 : 1.1, d * (f.kind === 3 ? 0.08 : 0.04));
    z1 = f.res === 'goal' ? 0.25 + r * 1.85 : f.res === 'save' ? 0.3 + r * 1.7 : f.res === 'post' ? 0.4 + r * 1.7 : f.res === 'block' ? 0.4 + r * 0.6 : f.hi ? 2.8 + r * 1.8 : 0.2 + r * 1.6;
  } else if (f.hi) { bump = Math.max(0.8, fall); z1 = f.k === 'cross' ? 1.9 : f.k === 'pass' ? 1.4 : 0.6; curl = side * d * (f.k === 'cross' ? 0.045 : 0.02); }
  else if (from > 1) bump = 0.2;
  // a saved ball meets the keeper just in front of his line, where he stands
  return { x0, y0, z0: from, z1, bump, curl, nx: -(f.y - f.y0) / d, ny: (f.x - f.x0) / d, x: f.k === 'shot' && f.res === 'save' ? f.x + (f.x > f.x0 ? -1.2 : 1.2) : f.x, y: f.y };
}
export function along(f: Flight, s: Shape, t: number): V {
  const u = Math.min(1, t / f.T), arc = 4 * u * (1 - u);
  return [s.x0 + (s.x - s.x0) * u + s.nx * s.curl * arc, s.y0 + (s.y - s.y0) * u + s.ny * s.curl * arc, Math.max(0, s.z0 + (s.z1 - s.z0) * u + s.bump * arc)];
}
/** One fine step of a ball nobody has: gravity, bounce, the goal's net, the boards */
export function roll(p: V, v: V, inGoal: boolean): void {
  const side = p[0] > LONG / 2 ? 1 : -1, line = side > 0 ? LONG : 0;
  v[2] -= G * H;
  for (const k of [0, 1, 2] as const) v[k] *= 1 - 0.1 * H;
  if (inGoal) {
    // the net gives, then lets go of most of what it took
    const deep = (p[0] - line) * side, back = GOAL.foot - (GOAL.foot - GOAL.top) * Math.min(1, p[2] / GOAL.high) - 0.15, push = (over: number, speed: number) => (over > 0 ? Math.max(0, 900 * over + 54 * speed) * H : 0);
    const a = push(deep - back, v[0] * side), across = p[1] - MID, w = across < 0 ? -1 : 1, b = push(Math.abs(across) - (GOAL.half - 0.15), v[1] * w), c = push(p[2] - (GOAL.high - 0.15), v[2]);
    v[0] -= a * side; v[1] -= b * w; v[2] -= c;
    if (a || b || c) for (const k of [0, 1, 2] as const) v[k] *= 0.97;
    // a net is slack: it takes the speed out and lets the ball drop, and never throws it back
    if (a) v[0] = side * Math.max(-0.4, v[0] * side);
    if (b) v[1] = w * Math.max(-0.4, v[1] * w);
    if (deep < 0.15 && v[0] * side < 0) v[0] = 0;
  } else if ((p[0] - line) * side > 4.6 && p[2] < 1 && v[0] * side > 0) v[0] *= -0.3;
  else if (p[1] < -3.2 && p[2] < 1 && v[1] < 0) v[1] *= -0.3;
  if ((p[0] - line) * side > 7.2 && v[0] * side > 0) v[0] = 0;
  if (Math.abs(p[1] - MID) > 41 && v[1] * (p[1] - MID) > 0) v[1] = 0;
  for (const k of [0, 1, 2] as const) p[k] += v[k] * H;
  if (p[2] <= 0) {
    p[2] = 0;
    v[2] = v[2] < -1 ? -v[2] * 0.55 : 0;
    const slow = v[2] ? 0.9 : 1 - (inGoal ? 2.5 : 0.9) * H;
    v[0] *= slow; v[1] *= slow;
  }
}
/** What the keeper does about one shot. He is moved for show only, and goes back to the engine's place afterwards. */
interface Keeping { i: number; dive: boolean; side: 1 | -1; aim: number; from: [number, number]; to: [number, number]; begin: number; meet: number; step: number; q: number; x: number; y: number }
export type Seen = Pick<Keeping, 'i' | 'dive' | 'side' | 'aim' | 'q' | 'x' | 'y'> & { busy: boolean };
/** steps on the way down, on the ground, and up again */
const FALL = 2.2, LIE = 6, RISE = 2.5, BACK = 9;
export class BallPath {
  #keeps: Keeping | undefined;
  /** the keeper who faces a shot, as he should be seen now */
  get keeper(): Seen | undefined { const k = this.#keeps; return k && { i: k.i, dive: k.dive, side: k.side, aim: k.aim, q: k.q, x: k.x, y: k.y, busy: k.step > k.begin && k.step < k.meet + (k.dive ? FALL + LIE + RISE : LIE) }; }
  /** Reads the shot and decides where he goes. A save meets the gloves. A goal beats him: out of reach, too late, or the wrong way. */
  #plan(f: Flight, m: Match, shape: Shape): void {
    const by = m.player(f.by), k = m.player(by.t ? 0 : 11);
    if (k.off || k.role !== 'GK' || f.res === 'block' || f.res === 'wide') return;
    const was = this.#keeps?.i === k.i ? this.#keeps : undefined, x0 = was?.x ?? k.x, y0 = was?.y ?? k.y, right = f.x > f.x0, off = Math.max(1.2, Math.min(Math.abs((right ? LONG : 0) - x0) - 1.5, Math.abs(f.x - f.x0) * 0.6)), x = right ? LONG - off : off;
    // a keeper who has come off his line meets the ball out there
    if (f.res === 'save') shape.x = x;
    // where the ball is when it passes him
    const u = Math.min(1, Math.abs((x - f.x0) / ((shape.x - f.x0) || 1))), y = f.y0 + (f.y - f.y0) * u, aim = ballHeight(shape.z1), gap = y - y0, near = Math.abs(gap), meet = Math.max(1, (f.T * u - f.t) / STEP), stretch = glovesAt(1, aim).out;
    let side: 1 | -1 = gap < 0 ? -1 : 1, dive = true, to = y - side * stretch, late = 0;
    if (f.res === 'save') { dive = near > 0.75 || aim < 0.7; if (!dive) to = y; }
    else if (near < 1.75) { if (near < 1 || chance(f, 5) < 0.3) { side = side > 0 ? -1 : 1; to = y0 + side * 0.5; } else { to = y0 + side * 0.1; late = 1.6; } }
    else to = y - side * (stretch + 0.5 + chance(f, 6) * 0.5);
    // a man standing on the spot is pulled no further than legs can carry him
    const most = Math.min(2.4, 0.6 + 3.2 * (f.T - f.t));
    to = Math.max(y0 - most, Math.min(y0 + most, to));
    // a saved shot is seen to come where his gloves can be
    if (f.res === 'save') shape.y = dive ? to + side * stretch : to;
    this.#keeps = { i: k.i, dive, side, aim: Math.min(f.res === 'save' ? 9 : 1.7, aim), from: [x0, y0], to: [x, to], begin: Math.max(0, meet - 2.4) + late, meet: meet + late, step: 0, q: 0, x: x0, y: y0 };
  }
  #keep(m: Match): void {
    const k = this.#keeps;
    if (!k) return;
    k.step++;
    const p = m.player(k.i), end = k.meet + (k.dive ? FALL + LIE : LIE), s = k.step;
    if (p.off || (s > end + RISE && Math.hypot(p.x - k.x, p.y - k.y) < 0.4) || s > end + BACK * 3) { this.#keeps = undefined; return; }
    k.q = !k.dive || s <= k.begin ? 0 : s < k.meet ? (s - k.begin) / (k.meet - k.begin) : s < end ? 1 + Math.min(1, (s - k.meet) / FALL) : Math.min(3, 2 + (s - end) / RISE);
    if (s <= end) { const u = Math.min(1, s / k.meet), w = u * u * (3 - 2 * u); k.x = k.from[0] + (k.to[0] - k.from[0]) * w; k.y = k.from[1] + (k.to[1] - k.from[1]) * w; }
    else if (s > end + RISE - 1) { const d = Math.hypot(p.x - k.x, p.y - k.y) || 1, w = Math.min(1, Math.max(d / BACK, 1.4) / d); k.x += (p.x - k.x) * w; k.y += (p.y - k.y) * w; }
  }
  /** the ball in the hands of a keeper who has just saved it */
  #held(own: number): V | undefined {
    const k = this.#keeps;
    if (!k || k.i !== own || k.step > k.meet + LIE + (k.dive ? FALL : 0)) return undefined;
    const g = glovesAt(k.q, k.aim), out = k.x > LONG / 2 ? -1 : 1;
    return k.dive ? [k.x + out * 0.12, k.y + k.side * g.out, Math.max(0, (g.high - SIZES.ball) / 0.95)] : [k.x + out * 0.3, k.y, 0.95];
  }
  #p: V = [LONG / 2, MID, 0]; #v: V = [0, 0, 0];
  #f: Flight | null = null; #t = 0; #shape: Shape | undefined;
  /** the ball has left play, and rolls until the restart */
  #free: { goal: boolean; until: number } | undefined;
  #hands = 0; #count = 0;
  /** where every man was, the way he goes, and how far he has gone since he last touched the ball */
  #men = Array.from({ length: 22 }, (_, i) => ({ x: 0, y: 0, way: i < 11 ? 0 : Math.PI, run: 0, speed: 0, dx: 0, dy: 0, left: 0, of: 1 }));
  /** Set by the last step. `bend`: the points of the flight that has just ended, counting the one where it arrived, must lead here. */
  bend: { points: number; after: number; d: V } | undefined;
  /** who has just struck the ball, and how. `at`: he must come to this place for it. */
  kick: { i: number; how: Touch; shot: boolean; angle: number; at?: [number, number] } | undefined;
  /** a man who wins the ball from another steps in to it */
  lunge: { i: number; dx: number; dy: number } | undefined;
  /** Where a man is seen */
  man(m: Match, i: number): [number, number] {
    const k = this.keeper;
    if (k?.i === i) return [k.x, k.y];
    const p = m.player(i), q = this.#men[i]!, w = q.left / q.of;
    return [p.x + q.dx * w, p.y + q.dy * w];
  }
  get moved(): number[] { return this.#men.flatMap((q, i) => (q.left > 0 ? [i] : [])); }
  #push(i: number, dx: number, dy: number, steps: number): void { Object.assign(this.#men[i]!, { dx, dy, left: steps, of: steps }); }
  #track(m: Match): void {
    for (const [i, q] of this.#men.entries()) {
      const p = m.player(i), dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
      q.speed = d > 4 ? 0 : d / STEP; q.x = p.x; q.y = p.y;
      if (q.speed > 0.8) { const by = Math.atan2(Math.sin(Math.atan2(dy, dx) - q.way), Math.cos(Math.atan2(dy, dx) - q.way)); q.way += by * 0.6; q.run += d; }
      if (q.left > 0) q.left--;
    }
  }
  /** The ball at a dribbler's feet: he pushes it a little ahead, runs on to it, and pushes it again */
  #feet(m: Match, i: number, back = 0): V {
    const q = this.#men[i]!, [x, y] = this.man(m, i), at = (((q.run - back * q.speed * STEP) / 2.3) % 1 + 1) % 1, far = 0.34 + Math.min(0.55, q.speed * 0.08) * 4 * at * (1 - at);
    return [x + Math.cos(q.way) * far, y + Math.sin(q.way) * far * 0.85 + 0.05, 0];
  }
  /** Call once after every engine step. Gives four points, evenly spread: the last is where the ball is now. */
  step(m: Match): V[] {
    this.bend = this.kick = this.lunge = undefined;
    const before = this.#owner >= 0 ? this.man(m, this.#owner) : undefined;
    this.#track(m); this.#keep(m);
    const out: V[] = [], ball = m.ball, dead = m.stopped(), wasDead = this.#dead, f = this.#f, own = ball.own >= 0 ? m.player(ball.own) : undefined, next = ball.f, put = () => { out.push([this.#p[0], this.#p[1], Math.max(0, this.#p[2])]); };
    this.#dead = dead?.k;
    // who touches the ball now, and where on his body
    const hit = next && next !== f ? this.#strike(next, m, f, wasDead) : undefined, hold = own ? this.#held(ball.own) : undefined;
    if (f && this.#shape) {
      const part = STEP / POINTS, end = Math.min(f.T, f.t);
      while (out.length < POINTS && this.#t + part <= end + 1e-6) { this.#t += part; const q = along(f, this.#shape, this.#t); this.#v = [0, 1, 2].map((k) => (q[k]! - this.#p[k]!) / part) as V; this.#p = q; put(); this.#count++; }
      if (next === f) { while (out.length < POINTS) put(); return out; }
      // the very spot where it arrives is always shown: a post, a glove, a boot
      if (end - this.#t > 0.005) { this.#p = along(f, this.#shape, end); if (out.length === POINTS) out.pop(); else this.#count++; put(); }
      this.#ended(f, m); this.#f = null; this.#shape = undefined;
      const to = hold ?? hit ?? (own && !dead ? this.#taken(m, own.i, f) : undefined);
      if (to) {
        const d = [0, 1, 2].map((k) => to[k]! - this.#p[k]!) as V, n = Math.max(1, this.#count);
        for (let i = out.length - 1, w = n; i >= 0 && w > 0; i--, w--) { const q = out[i]!; for (const k of [0, 1, 2] as const) q[k] += (d[k] * w) / n; q[2] = Math.max(0, q[2]); }
        this.bend = { points: n, after: out.length, d };
        this.#p = [...to];
      }
    } else if (!dead) this.#free = undefined;
    else if (!this.#free && Math.hypot(ball.x - this.#p[0], ball.y - this.#p[1]) > 3) this.#free = { goal: false, until: AFTER.out };
    if (this.#free && (!dead || dead.n >= this.#free.until)) { this.#free = undefined; this.#v = [0, 0, 0]; this.#p[2] = 0; if (dead) { while (out.length < POINTS - 1) put(); this.#p = [ball.x, ball.y, 0]; } }
    if (this.#free) while (out.length < POINTS) { for (let i = 0; i < FINE; i++) roll(this.#p, this.#v, this.#free.goal); put(); }
    // somebody has won it from another man: he steps in to where it is
    if (own && this.#owner >= 0 && this.#owner !== own.i && !f && before && own.role !== 'GK') {
      const [x, y] = this.man(m, own.i), dx = this.#p[0] - x, dy = this.#p[1] - y, d = Math.hypot(dx, dy);
      if (d > 0.5 && d < 3) { const w = (d - 0.45) / d; this.#push(own.i, dx * w, dy * w, 5); this.lunge = { i: own.i, dx: dx * w, dy: dy * w }; }
    }
    this.#hands = own?.role === 'GK' ? this.#hands : 0;
    const left = POINTS - out.length, from: V = [...this.#p];
    for (let i = 1; i <= left; i++) {
      const u = i / left;
      let to: V;
      if (hold) to = hold;
      else if (hit) to = hit;
      else if (own && this.#hands > 0) { const [x, y] = this.man(m, own.i); to = [x + (own.t ? -0.25 : 0.25), y + 0.05, 1.05]; }
      else if (own) to = this.#feet(m, own.i);
      else to = [ball.x, ball.y, dead ? 0 : -1];
      this.#p[0] = from[0] + (to[0] - from[0]) * u; this.#p[1] = from[1] + (to[1] - from[1]) * u;
      if (hold || hit || (own && this.#hands > 0)) this.#p[2] = from[2] + (to[2] - from[2]) * u;
      else if (own || dead) this.#p[2] = Math.max(0, from[2] - 5 * i * (STEP / POINTS));
      else for (let k = 0; k < FINE; k++) { this.#v[2] -= G * H; this.#p[2] += this.#v[2] * H; if (this.#p[2] <= 0) { this.#p[2] = 0; this.#v[2] = this.#v[2] < -1 ? -this.#v[2] * 0.55 : 0; } }
      put();
    }
    if (own && this.#hands > 0) this.#hands--;
    if (next) { this.#f = next; this.#t = next.t; this.#count = 0; if (hit) this.#p = [...hit]; this.#shape = shapeOf(next, this.#p[2], this.#p[0], this.#p[1]); this.#hands = 0; this.#men[next.by]!.run = 0; if (next.k === 'shot') this.#plan(next, m, this.#shape); }
    this.#owner = ball.own;
    return out;
  }
  #owner = -1; #dead: string | undefined;
  /** A kick begins: finds the foot, head or hands that send the ball on its way */
  #strike(next: Flight, m: Match, f: Flight | null, wasDead: string | undefined): V {
    const how: Touch = wasDead === 'throw' ? 'hands' : next.kind === 1 || (f?.hi && next.k !== 'pass') ? 'head' : 'foot', [x, y] = this.man(m, next.by), angle = Math.atan2(next.y - next.y0, next.x - next.x0), t = touchAt(how, angle);
    this.kick = { i: next.by, how, shot: next.k === 'shot', angle };
    this.#men[next.by]!.way = angle;
    if (!wasDead) return [x + t[0], y + t[1], t[2]];
    // a dead ball lies still, so he comes to it. A thrower stands on the line and holds it over his head.
    const at: [number, number] = how === 'hands' ? [next.x0, next.y0] : [next.x0 - t[0], next.y0 - t[1]], p = m.player(next.by);
    this.kick.at = at; this.#push(next.by, at[0] - p.x, at[1] - p.y, 5);
    return [at[0] + t[0], at[1] + t[1], t[2]];
  }
  /** A pass arrives: he takes it on the foot nearer to it, or a high one on his chest */
  #taken(m: Match, i: number, f: Flight): V {
    const p = m.player(i), [x, y] = this.man(m, i), d = Math.hypot(f.x - f.x0, f.y - f.y0) || 1, ux = (f.x0 - f.x) / d, uy = (f.y0 - f.y) / d, far = f.hi ? 0.3 : 0.36;
    if (p.role === 'GK') return [x + (p.t ? -0.25 : 0.25), y + 0.05, f.hi ? 1.7 : 0];
    this.#men[i]!.run = 0;
    return [x + ux * far, y + uy * far * 0.6 + 0.05, f.hi ? 1.15 : 0];
  }
  /** What becomes of the ball when a kick has arrived */
  #ended(f: Flight, m: Match): void {
    const dead = m.stopped(), out = f.x > f.x0 ? 1 : -1, v = this.#v, owner = m.ball.own >= 0 ? m.player(m.ball.own) : undefined;
    if (owner?.role === 'GK' && (f.k === 'shot' || f.hi)) this.#hands = 7;
    if (!dead) { if (f.k === 'shot' && !owner) v[2] = 1 + chance(f, 3) * 3; else v[2] = Math.max(-3, v[2]); return; }
    if (f.k === 'shot' && f.res === 'goal') { this.#free = { goal: true, until: AFTER.goal }; return; }
    if (f.k === 'shot' && f.res !== 'wide') {
      const away = f.y >= MID ? 1 : -1;
      this.#v = f.res === 'post' ? [-out * 5, away * 6, 2] : f.res === 'save' ? [out * 3, away * 11, 2.5] : [out * 9, away * 6, 5];
    }
    this.#free = { goal: false, until: AFTER.out };
  }
}
