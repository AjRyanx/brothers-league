/** Where the ball is on screen between the engine's four steps a second: flight, curl, bounce, posts and nets.
 *  It only fills in what the engine has decided. Kicks start and end at a foot, a head or hands, close to where the engine says, and nothing here can change a match. */
import { type Flight, glide, type Match, type Smother } from '@bl/engine';
import { ballHeight, glovesAt, SIZES, type Touch, touchAt } from '@bl/art';
import { GOAL } from './protocol.ts';

/** points inside one engine step, and how finely the physics runs between them */
export const POINTS = 4;
const STEP = 0.25, FINE = 4, H = STEP / POINTS / FINE, G = 9.8, LONG = 105, WIDE = 68, MID = WIDE / 2;
/** seconds a ball that left play may roll on before it is placed for the restart */
const AFTER = { goal: 3.3, out: 1.5, /** a throw-in is quick */ throw: 0.75 };
/** the whistle went while it was still on the pitch: it has not far to go, and is given back at once */
const inside = (p: Readonly<V>): boolean => p[0] > 1 && p[0] < LONG - 1 && p[1] > 1 && p[1] < 2 * MID - 1;
type V = [number, number, number];
interface Shape { /** where it is seen to start */ x0: number; y0: number; z0: number; z1: number; bump: number; curl: number; nx: number; ny: number; /** where it is seen to end */ x: number; y: number }
/** The same kick always looks the same */
const chance = (f: Flight, n: number): number => { const v = Math.sin(f.x0 * 12.9898 + f.y0 * 78.233 + f.by * 37.719 + n * 4.1414) * 43758.5453; return v - Math.floor(v); };
export function shapeOf(f: Flight, from: number, x0 = f.x0, y0 = f.y0): Shape {
  const d = Math.hypot(f.x - f.x0, f.y - f.y0) || 1, fall = (G * f.T * f.T) / 8, r = chance(f, 1), /* struck with the inside of the right foot a ball bends to the left, and now and then he uses the outside */ side = f.foot && f.curl ? f.foot * (0.8 + chance(f, 2) * 0.2) : f.foot ? f.foot * (chance(f, 2) < 0.1 ? -0.5 : 0.35 + chance(f, 2) * 0.65) : chance(f, 2) * 2 - 1;
  let z1 = 0, bump = 0, curl = side * 0.012 * d;
  if (f.k === 'shot') {
    bump = f.res === 'block' ? 0.1 : fall;
    curl = side * Math.min(f.curl ? 2.2 : f.kind === 3 ? 2 : 1.1, d * (f.curl ? 0.095 : f.kind === 3 ? 0.08 : 0.04));
    z1 = f.res === 'goal' ? 0.25 + r * 1.85 : f.res === 'save' ? 0.3 + r * 1.7 : f.res === 'post' ? 0.4 + r * 1.7 : f.res === 'block' ? 0.4 + r * 0.6 : f.hi ? 2.8 + r * 1.8 : 0.2 + r * 1.6;
    // lifted over a keeper who has come out: high above his hands, and down again behind him
    if (f.how === 'chip' && f.res !== 'save') { bump = Math.max(fall, 2.7); curl = 0; if (f.res === 'goal') z1 = 0.4 + r * 1.1; }
    if (f.how === 'empty' && f.res === 'goal') z1 = 0.1 + r * 0.5;
  } else if (f.hi) { bump = Math.min(14, Math.max(0.8, fall)); z1 = f.k === 'cross' ? 1.9 : f.k === 'pass' ? 1.4 : 0.6; curl = side * d * (f.k === 'cross' ? (f.curl ? 0.065 : 0.045) : 0.02); }
  else if (from > 1) bump = 0.2;
  // a saved ball meets the keeper just in front of his line, where he stands
  return { x0, y0, z0: from, z1, bump, curl, nx: -(f.y - f.y0) / d, ny: (f.x - f.x0) / d, x: f.k === 'shot' && f.res === 'save' ? f.x + (f.x > f.x0 ? -1.2 : 1.2) : f.x, y: f.y };
}
export function along(f: Flight, s: Shape, t: number): V {
  const u = Math.min(1, t / f.T), arc = 4 * u * (1 - u), w = glide(f, u);
  // wind and mud take it off its way bit by bit, as in the match
  return [s.x0 + (s.x - s.x0) * w + s.nx * s.curl * arc + (f.wx ?? 0) * u * u, s.y0 + (s.y - s.y0) * w + s.ny * s.curl * arc + (f.wy ?? 0) * u * u, Math.max(0, s.z0 + (s.z1 - s.z0) * u + s.bump * arc)];
}
/** One fine step of a ball nobody has: gravity, bounce, the goal's net, the boards */
export function roll(p: V, v: V, inGoal: boolean): void {
  const side = p[0] > LONG / 2 ? 1 : -1, line = side > 0 ? LONG : 0;
  v[2] -= G * H;
  for (const k of [0, 1, 2] as const) v[k] *= 1 - 0.1 * H;
  if (inGoal) {
    // the net gives, then lets go of most of what it took
    const deep = (p[0] - line) * side, back = GOAL.foot - (GOAL.foot - GOAL.top) * Math.min(1, p[2] / GOAL.high) - SIZES.ball, push = (over: number, speed: number) => (over > 0 ? Math.max(0, 900 * over + 54 * speed) * H : 0);
    const a = push(deep - back, v[0] * side), across = p[1] - MID, w = across < 0 ? -1 : 1, b = push(Math.abs(across) - (GOAL.half - SIZES.ball), v[1] * w), c = push(p[2] - (GOAL.high - SIZES.ball), v[2]);
    v[0] -= a * side; v[1] -= b * w; v[2] -= c;
    if (a || b || c) for (const k of [0, 1, 2] as const) v[k] *= 0.97;
    // a net is slack: it takes the speed out and lets the ball drop, and never throws it back
    if (a) v[0] = side * Math.max(-0.4, v[0] * side);
    if (b) v[1] = w * Math.max(-0.4, v[1] * w);
    // a goal is a goal: one that goes in along the line still ends up inside, not on it
    if (deep < 0.6) v[0] = side * Math.max(1.5, v[0] * side);
  } else if ((p[0] - line) * side > 4.6 && p[2] < 1 && v[0] * side > 0) v[0] *= -0.3;
  else if (p[1] < -3.2 && p[2] < 1 && v[1] < 0) v[1] *= -0.3;
  if ((p[0] - line) * side > 7.2 && v[0] * side > 0) v[0] = 0;
  if (Math.abs(p[1] - MID) > 41 && v[1] * (p[1] - MID) > 0) v[1] = 0;
  const was = p[1], high = p[2]; for (const k of [0, 1, 2] as const) p[k] += v[k] * H;
  // from outside the net is a wall that gives: no ball gets in through the side, the back or the roof
  if (!inGoal && p[2] < GOAL.high + SIZES.ball && Math.abs(p[1] - MID) < GOAL.half + SIZES.ball) {
    const deep = (p[0] - line) * side, back = GOAL.foot - (GOAL.foot - GOAL.top) * Math.min(1, p[2] / GOAL.high) + SIZES.ball;
    if (deep > 0 && deep < back) {
      if (Math.abs(was - MID) >= GOAL.half + SIZES.ball - 0.02) { p[1] = MID + Math.sign(was - MID) * (GOAL.half + SIZES.ball); v[1] *= -0.12; v[0] *= 0.8; }
      else if (high >= GOAL.high + SIZES.ball - 0.02) { p[2] = GOAL.high + SIZES.ball; v[2] = Math.abs(v[2]) * 0.2; v[0] = side * Math.max(1.5, Math.abs(v[0]) * 0.7); }
      else { p[0] = line + side * back; v[0] = side * Math.abs(v[0]) * 0.15; }
    }
  }
  if (p[2] <= 0) {
    p[2] = 0;
    v[2] = v[2] < -1 ? -v[2] * 0.55 : 0;
    const slow = v[2] ? 0.9 : 1 - (inGoal ? 2.5 : 0.9) * H;
    v[0] *= slow; v[1] *= slow;
  }
}
/** the part of the way after which a thrown ball lands */
const FIRST = 0.84;
interface Back { from: V; to: V; /** a throw is this high, a ball along the grass 0 */ high: number; points: number; at: number }
/** How a ball that went out comes back to its spot: rolled along the grass, or thrown when it lies in the stands or the goal is in the way. Too far away it is simply there. */
export function backTo(p: Readonly<V>, to: V, left = 9): Back | undefined {
  const far = Math.hypot(to[0] - p[0], to[1] - p[1]), side = p[0] > LONG / 2 ? 1 : -1, line = side > 0 ? LONG : 0, deep = (p[0] - line) * side;
  if (far < 0.3 || far > 60) return undefined;
  let high = deep > 4.2 || Math.abs(p[1] - MID) > MID + 2.8 || p[2] > 0.5 || far > 22 ? Math.max(1.2, far * 0.12) : 0;
  if (deep > 0 && deep + (line - to[0]) * side > 0.01) {
    // over the goal, never through it
    const at = [0, GOAL.foot].filter((d) => d < deep).map((d) => (deep - d) / (deep + (line - to[0]) * side)), across = at.map((u) => p[1] + (to[1] - p[1]) * u - MID);
    if (across.some((y) => Math.abs(y) < GOAL.half + 0.4) || (across.length > 1 && across[0]! * across[1]! < 0)) high = Math.max(high, ...at.map((u) => Math.min(8, (GOAL.high + 0.8) / (4 * Math.min(0.9, u / FIRST) * (1 - Math.min(0.9, u / FIRST))))));
  }
  // `left`: seconds until play goes on. He takes it when it is there.
  const time = Math.min(Math.max(0.5, left), high ? 2 * Math.sqrt((2 * high) / G) : Math.max(0.5, Math.min(3.2, far / 6)));
  return { from: [...p], to, high, points: Math.max(1, Math.round((time / STEP) * POINTS)), at: 0 };
}
/** where it is after this part of the way: a throw lands a little short and hops the rest */
export function returning(b: Back, u: number): V {
  const w = b.high ? u : 1 - (1 - u) ** 2, first = FIRST, z = !b.high ? b.from[2] * (1 - u) : u < first ? b.high * 4 * (u / first) * (1 - u / first) + b.from[2] * (1 - u / first) : b.high * 0.06 * 4 * ((u - first) / (1 - first)) * ((1 - u) / (1 - first));
  return [b.from[0] + (b.to[0] - b.from[0]) * w, b.from[1] + (b.to[1] - b.from[1]) * w, Math.max(0, z)];
}
/** What the air, the grass and a bounce leave of a ball's speed: `air` and `grass` are parts lost each second, `first` and `later` what stays after a bounce, `up` how much of its fall it comes up again with */
const LOSES = { air: 0.06, grass: 0.5, first: 0.74, later: 0.85, up: 0.5 };
interface Run { points: V[]; /** its speed when it gets there */ v: V }
/** A ball that nobody touches on its way from one place to another, `n` points long, when it leaves with the upward speed `vz`: it flies, bounces and rolls, and only ever gets slower. How hard it was struck follows from when it has to be there. */
export function freely(from: Readonly<V>, to: readonly [number, number], n: number, vz: number, curl = 0): Run {
  const dx = to[0] - from[0], dy = to[1] - from[1], far = Math.hypot(dx, dy) || 1, way: number[] = [], high: number[] = [];
  let z = from[2], v = vz, s = 1, x = 0, met = false;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < FINE; k++) {
      const flies = z > 0 || v > 0;
      if (flies) { v -= G * H; z += v * H; s *= 1 - LOSES.air * H; if (z <= 0) { z = 0; v = v < -1 ? -v * LOSES.up : 0; s *= met ? LOSES.later : LOSES.first + (1 - LOSES.first) * Math.max(0, 1 - v / 2.5); met = true; } }
      else s *= 1 - LOSES.grass * H;
      x += s * H;
    }
    way.push(x); high.push(z);
  }
  const all = x || 1, off = (w: number) => (curl * 4 * w * (1 - w)) / far;
  return { points: way.map((q, i) => { const w = q / all, c = off(w); return [from[0] + dx * w - dy * c, from[1] + dy * w + dx * c, high[i]!]; }), v: [(dx / all) * s, (dy / all) * s, v] };
}
/** A high ball that comes down on the grass before anybody has it, and bounces and runs on to him. Of all the ways to strike it, the one most like the kick in the match. */
export function lands(from: Readonly<V>, to: readonly [number, number], n: number, f: Flight, curl = 0): Run {
  const time = n * (STEP / POINTS), sp = Math.hypot(f.x - f.x0, f.y - f.y0) / f.T, far = Math.hypot(to[0] - from[0], to[1] - from[1]); let best: Run | undefined, least = Infinity;
  for (let k = 0; k <= 16; k++) {
    const down = Math.min(f.T, time) * (0.5 + k * 0.03), vz = Math.max(0, ((G * down * down) / 2 - from[2]) / down), run = freely(from, to, n, vz, curl), p = run.points[0]!, hard = (Math.hypot(p[0] - from[0], p[1] - from[1]) * POINTS) / STEP, cost = Math.max(0, run.points.at(-1)![2] - 0.3) * 8 + (far > 3 ? Math.abs(hard - sp) * 0.15 : 0) + Math.abs(down - f.T * 0.78) * 2;
    if (cost < least) { least = cost; best = run; }
  }
  return best!;
}
/** Grass under a ball that was pushed (metres a second, each second). A push adds speed that the ball first slides with. The grass takes 2/7 of that away quickly, and from then on it rolls and loses little: `rolls`, and a bit more the faster it is. */
const GRASS = { slides: 7, rolls: 1.6, drag: 0.35, keeps: 5 / 7 };
/** A push from one touch to the next, `n` points long and `far` metres: which part of the way it has gone after each point, and how fast it is at the end. `had`: the speed it already rolled with in this direction. How hard he has to touch it follows from when it has to be there. */
export function rolled(far: number, n: number, had = 0): { way: number[]; ends: number } {
  const h = STEP / POINTS / 3, run = (v0: number): { way: number[]; ends: number } => {
    const calm = v0 > had ? had + (v0 - had) * GRASS.keeps : v0, way: number[] = []; let v = v0, x = 0;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const was = v; v = v > calm + 1e-6 ? Math.max(calm, v - GRASS.slides * h) : Math.max(0, v - (GRASS.rolls + GRASS.drag * v) * h); x += ((was + v) / 2) * h; } way.push(x); }
    return { way, ends: v };
  };
  let low = 0, top = 4 + (3 * far) / Math.max(0.05, n * (STEP / POINTS));
  for (let k = 0; k < 18; k++) { const v = (low + top) / 2; if (run(v).way.at(-1)! < far) low = v; else top = v; }
  const o = run(top), all = o.way.at(-1) || 1; return { way: o.way.map((x) => x / all), ends: o.ends };
}
/** a turn in one step after which he looks the new way at once (radians) */
const SHARP = 0.6;
/** metres to the side at which a ball he runs with is no longer in front of him */
const BESIDE = 0.4;
/** A man who strikes the ball this many points after a touch did not make that touch: his leg was already on its way. The ball may be this far to his side, behind him and from him in the meantime (metres). */
const SWINGS = { points: 11, beside: 0.75, behind: 0.15, far: 1.9 };
/** Steps a second (one foot after the other) of a man who runs with the ball, for his speed. The movements of the 3D men have the same: see `stride` in motion.ts. */
const steps = (v: number): number => (v < 0.4 ? 0 : Math.min(3.4, 1.4 + v));
/** A ball on its way from a dribbler's last touch, and when the next one is due */
/** A ball that is won from a man's feet: it rolls on as he left it for this part of the step (the shortest and the longest), and whoever wins it goes to where it is. It leaves him with this much room beside the middle of his body, and he is moved no further than that for it (metres). */
const WINS = { least: 0.35, most: 0.95, room: 0.4, moves: 0.45 };
interface Roll { x: number; y: number; points: number; way: number; still: boolean; /** steps he has made since, and after how many he touches it again */ steps: number; next: number; /** the foot that sent it off */ foot: number; /** he has just won it from an opponent, and this is his first touch */ won?: boolean; /** how fast it went then, and which way */ had: number; dir: number; /** where he was after each step since then, and which way he ran */ seen: { points: number; x: number; y: number; way: number }[]; /** where his feet have come down since then */ falls: { k: number; points: number; foot: number; to: [number, number] }[] }
/** From one touch of a dribbler to his next. `points` it takes, the last of them `after` points before the end of this step. `ends`: with a touch of his, and not because he kicks or loses it. */
export interface Push { points: number; after: number; to: [number, number]; ends: boolean; /** which part of the way it has gone after each point */ way: number[]; /** the foot that sent it off, and the one that touches it now: 1 the right, -1 the left */ feet: [number, number] }
/** The whole way of the ball from one touch to the next, known only when the second one happens. The last of the points is the `after`-th of this step. */
export interface Way { after: number; points: V[] }
/** What the keeper does about one shot. He is moved for show only, and goes back to the engine's place afterwards. */
interface Keeping { i: number; dive: boolean; side: 1 | -1; aim: number; from: [number, number]; to: [number, number]; begin: number; meet: number; /** steps on the ground */ lie: number; step: number; q: number; x: number; y: number }
export type Seen = Pick<Keeping, 'i' | 'dive' | 'side' | 'aim' | 'q' | 'x' | 'y'> & { busy: boolean };
/** steps on the grass after a diving header */
const LYING = 7;
/** no two men are seen nearer to each other than this, middle to middle, and how far one may be moved for it in a step */
const ROOM = 0.55, ASIDE = 0.2;
/** how much of its way it goes on in the step in which it is knocked away */
const ROLLS = 0.7;
/** how far from the ball a man stands who knocks it away */
const NEXT = 0.45;
/** Heights that say what a keeper on his feet does when he does not hold it: see `fits` in the client's motion.ts */
const HANDS = { punch: 1.9, late: 2.6, fumble: 3, big: 4 };
/** steps on the way down, on the ground (shorter with the ball in his hands), and up again */
const FALL = 2.2, LIE = 6, HOLDS = 2.3, RISE = 2.5, BACK = 9;
export class BallPath {
  #keeps: Keeping | undefined;
  /** the keeper who faces a shot, as he should be seen now */
  get keeper(): Seen | undefined { const k = this.#keeps; return k && { i: k.i, dive: k.dive, side: k.side, aim: k.aim, q: k.q, x: k.x, y: k.y, busy: k.step > k.begin && k.step < k.meet + (k.dive ? FALL + k.lie + RISE : LIE) }; }
  /** Reads the shot and decides where he goes. A save meets the gloves. A goal beats him: out of reach, too late, or the wrong way. */
  #plan(f: Flight, m: Match, shape: Shape): void {
    const by = m.player(f.by), k = m.player(by.t ? 0 : 11);
    if (k.off || k.role !== 'GK' || f.res === 'block' || f.res === 'wide') return;
    if (f.how === 'empty') { this.#beaten(k.i, f, shape); return; }
    const was = this.#keeps?.i === k.i ? this.#keeps : undefined, x0 = was?.x ?? k.x, y0 = was?.y ?? k.y, right = f.x > f.x0, off = Math.max(1.2, Math.min(Math.abs((right ? LONG : 0) - x0) - 1.5, Math.abs(f.x - f.x0) * 0.6)), x = right ? LONG - off : off;
    // a keeper who has come off his line meets the ball out there
    if (f.res === 'save') shape.x = x;
    // where the ball is when it passes him
    const u = Math.min(1, Math.abs((x - f.x0) / ((shape.x - f.x0) || 1))), y = f.y0 + (f.y - f.y0) * u + /* a goal bends past him on its way */ (f.res === 'save' ? 0 : shape.ny * shape.curl * 4 * u * (1 - u)), aim = Math.min(f.res === 'save' ? 9 : 1.7, ballHeight(shape.z1)), gap = y - y0, near = Math.abs(gap), meet = Math.max(1, (f.T * u - f.t) / STEP), stretch = glovesAt(1, aim).out;
    let side: 1 | -1 = gap < 0 ? -1 : 1, dive = true, to = y - side * stretch, late = 0;
    if (f.res === 'save') { dive = near > 0.75 || aim < 0.7; if (!dive) to = y; }
    else if (near < 1.75) { if (near < 1 || chance(f, 5) < 0.3) { side = side > 0 ? -1 : 1; to = y0 + side * 0.5; } else { to = y0 + side * 0.1; late = 2.2; } }
    else to = y - side * (stretch + 0.5 + chance(f, 6) * 0.5);
    // a man standing on the spot is pulled no further than legs can carry him
    const most = Math.min(2.4, 0.6 + 3.2 * (f.T - f.t));
    to = Math.max(y0 - most, Math.min(y0 + most, to));
    // from very close there is no time to come off his line and across as well
    const room = Math.max(2.3, 1.5 * meet), across = Math.min(room, Math.abs(to - y0)), along = Math.sqrt(room * room - across * across), stand = Math.max(x0 - along, Math.min(x0 + along, x));
    if (f.res === 'save') shape.x = stand;
    // a saved shot is seen to come where his gloves can be
    if (f.res === 'save') shape.y = dive ? to + side * stretch : to;
    this.#keeps = { i: k.i, dive, side, aim, from: [x0, y0], to: [stand, to], begin: Math.max(0, meet - 2.4) + late, meet: meet + late, lie: LIE, step: 0, q: 0, x: x0, y: y0 };
    if (!late) this.#beaten(k.i, f, shape);
  }
  /** He lies on the grass and the ball goes past him into the empty net: his arms end beside its way, not in it */
  #beaten(i: number, f: Flight, shape: Shape): void {
    const k = this.#keeps;
    if (!k || k.i !== i || !k.dive || f.res !== 'goal') return;
    const u = (k.to[0] - shape.x0) / ((shape.x - shape.x0) || 1);
    if (u < -0.1 || u > 1) return;
    const w = Math.max(0, u), y = shape.y0 + (f.y - shape.y0) * w + shape.ny * shape.curl * 4 * w * (1 - w), past = k.side * (y - k.to[1]) - glovesAt(1, k.aim).out;
    if (Math.abs(past) < 0.7) k.to[1] -= k.side * (0.7 - past);
    // a ball that crosses him at a slant, or bends, comes closer to his arms than it is beside them: measured along its whole way as it is seen
    const near = () => { let least = 9; for (let n = 0; n <= 40; n++) { const [bx, by] = along(f, shape, (f.T * n) / 40); least = Math.min(least, Math.hypot(bx - k.to[0], by - k.to[1] - k.side * glovesAt(1, k.aim).out)); } return least; };
    for (let n = 0; n < 15 && near() < 0.45; n++) k.to[1] -= k.side * 0.1;
  }
  #dived: Smother | null = null;
  /** He throws himself at the feet of a man who is alone with him, and either smothers the ball or lies there while the other one goes round him */
  #smothers(m: Match): void {
    const s = m.smother, was = this.#dived, k = this.#keeps;
    this.#dived = s;
    if (!s && was && k?.i === was.k && m.ball.own === was.k) { k.lie = HOLDS; this.#hands = 14; }
    if (!s || s === was) return;
    const [x0, y0] = this.man(m, s.k), aim = 0.15, side: 1 | -1 = m.ball.y < y0 ? -1 : 1, dx = m.ball.x - x0, dy = m.ball.y - side * glovesAt(1, aim).out - y0, w = Math.min(1, 1.4 / (Math.hypot(dx * 0.6, dy) || 1));
    this.#keeps = { i: s.k, dive: true, side, aim, from: [x0, y0], to: [x0 + dx * 0.6 * w, y0 + dy * w], begin: 0, meet: Math.max(1, s.ends / STEP), lie: LIE, step: 0, q: 0, x: x0, y: y0 };
  }
  #keep(m: Match): void {
    const k = this.#keeps;
    if (!k) return;
    k.step++;
    const p = m.player(k.i), end = k.meet + (k.dive ? FALL + k.lie : LIE), s = k.step;
    if (p.off || (s > end + RISE && Math.hypot(p.x - k.x, p.y - k.y) < 0.4) || s > end + BACK * 3) { this.#keeps = undefined; return; }
    k.q = !k.dive || s <= k.begin ? 0 : s < k.meet ? (s - k.begin) / (k.meet - k.begin) : s < end ? 1 + Math.min(1, (s - k.meet) / FALL) : Math.min(3, 2 + (s - end) / RISE);
    if (s <= end) { const u = Math.min(1, s / k.meet), w = u * u * (3 - 2 * u); k.x = k.from[0] + (k.to[0] - k.from[0]) * w; k.y = k.from[1] + (k.to[1] - k.from[1]) * w; }
    else if (s > end + RISE - 1) { const d = Math.hypot(p.x - k.x, p.y - k.y) || 1, w = Math.min(1, Math.max(d / BACK, 1.4) / d); k.x += (p.x - k.x) * w; k.y += (p.y - k.y) * w; }
  }
  /** the ball in the hands of a keeper who has just saved it */
  #held(own: number): V | undefined {
    const k = this.#keeps;
    if (!k || k.i !== own || k.step > k.meet + (k.dive ? FALL + k.lie : LIE)) return undefined;
    const g = glovesAt(k.q, k.aim), out = k.x > LONG / 2 ? -1 : 1;
    return k.dive ? [k.x + out * 0.12, k.y + k.side * g.out, Math.max(0, (g.high - SIZES.ball) / 0.95)] : [k.x + out * 0.3, k.y, 0.95];
  }
  #p: V = [LONG / 2, MID, 0]; #v: V = [0, 0, 0];
  #f: Flight | null = null; #t = 0; #shape: Shape | undefined;
  /** It is thrown or rolled back to where play goes on, from a place, over so many points */
  #back: Back | undefined;
  /** the ball has left play, and rolls until the restart */
  #free: { goal: boolean; until: number } | undefined;
  #hands = 0; #count = 0; #half = 1;
  /** where every man was, the way he goes, and how far he has gone since he last touched the ball */
  #men = Array.from({ length: 22 }, (_, i) => ({ x: 0, y: 0, way: i < 11 ? 0 : Math.PI, run: 0, speed: 0, /** how far he has gone in this step */ mx: 0, my: 0, dx: 0, dy: 0, left: 0, of: 1, /** he has stepped in to knock the ball away, and makes room like everybody */ knocks: false, /** he lies on the grass: steps left, and where */ lies: 0, at: [0, 0] as [number, number], /** how far beside his place he is seen */ aside: [0, 0] as [number, number] }));
  /** Set by the last step. `bend`: the points of the flight that has just ended, counting the one where it arrived, must lead here. */
  bend: { points: number; after: number; d: V } | undefined;
  /** who has just struck the ball, and how. `at`: he must come to this place for it. */
  kick: { i: number; how: Touch; shot: boolean; angle: number; at?: [number, number]; /** metres it goes, along the grass or not, and how high the ball is when he strikes it */ far: number; high: boolean; up: number; /** from a set piece that he can take a run at: not a throw, not a kick-off */ still?: boolean } | undefined;
  /** a keeper on his feet has just met a ball: how high, and whether he holds it */
  caught: { i: number; high: number; holds: boolean } | undefined;
  /** A dribbler has just touched the ball again: since his touch before it has rolled there by itself. Only now it is known where that is. */
  push: Push | undefined;
  /** Somebody has just met a ball that was on its way or loose: this is how it came to him. */
  way: Way | undefined;
  /** since it was last touched: from where, how many points ago, with what kick, or how fast it went up when it only came off somebody */
  #leg: { from: V; points: number; f?: Flight; curl: number; up: number } | undefined;
  /** the loose ball in the match one step ago, and where it was going */
  #loose: V = [0, 0, 0];
  /** It came to `to` by itself, `after` points into this step. Rewrites what this step has given so far. */
  #comes(to: readonly [number, number, number?], after: number, out: V[]): Run {
    const l = this.#leg!, n = Math.max(1, l.points + after), run = l.f?.hi ? lands(l.from, [to[0], to[1]], n, l.f, l.curl) : freely(l.from, [to[0], to[1]], n, l.up, l.curl), z = to[2];
    // a man who strikes it meets it at a height of his own
    if (z !== undefined) { const by = z - run.points.at(-1)![2], m = Math.min(n, 5); for (let i = 0; i < m; i++) { const q = run.points[n - 1 - i]!; q[2] = Math.max(0, q[2] + by * (1 - i / m)); } }
    this.#shown(run.points, after, out); this.#v = [...run.v];
    return run;
  }
  #shown(points: V[], after: number, out: V[]): void { this.way = { after, points }; this.#p = [...points.at(-1)!]; out.length = 0; for (let i = Math.max(0, points.length - after); i < points.length; i++) out.push([...points[i]!]); while (out.length < after) out.unshift([...points[0]!]); }
  /** since the last touch: from where, how many points ago, which way he ran, and whether it lies still beside him */
  #roll: Roll | undefined;
  /** a man who wins the ball from another steps in to it */
  lunge: { i: number; dx: number; dy: number; /** he wins it from an opponent's feet */ wins?: boolean; /** he only knocks it away or blocks it, and was there with the picture before this one already */ knocks?: boolean } | undefined;
  /** he has won the ball, and is seen this far beside his place so that it does not go through him: since how many steps */
  room: { i: number; dx: number; dy: number; steps: number } | undefined;
  #knock: Match['knock'] = null;
  /** Where a man was seen after the step before, asked before `#track` */
  #stood(m: Match, i: number): [number, number] | undefined {
    if (m.player(i).off) return undefined;
    const q = this.#men[i]!, w = q.left / q.of; return [q.x + q.dx * w + q.aside[0], q.y + q.dy * w + q.aside[1]];
  }
  /** He steps in to a ball he touches without winning it, beside everybody else who is there. `when`: the part of this step after which it was touched, 0 is with the picture before. */
  #reaches(m: Match, i: number, stood: ([number, number] | undefined)[], ball: V, when: number): void {
    const at = (j: number): [number, number] | undefined => { const a = stood[j], b = a && !m.player(j).off ? this.man(m, j) : undefined; return a && b && [a[0] + (b[0] - a[0]) * when, a[1] + (b[1] - a[1]) * when]; };
    const own = at(i); if (!own) return;
    const others = stood.flatMap((_, j) => { const p = j === i ? undefined : at(j); return p && Math.hypot(p[0] - ball[0], p[1] - ball[1]) < NEXT + ROOM ? [p] : []; }), far = Math.hypot(own[0] - ball[0], own[1] - ball[1]), q = this.#men[i]!, left = q.left / q.of;
    this.lunge = { i, dx: 0, dy: 0, knocks: true };
    if (far <= 0.5 || far >= 4) return;
    // from his own side if he can, or else from the nearest side that is free
    let best: [number, number] = own, most = -Infinity;
    for (let k = 0; k <= 16; k++) {
      const by = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * (Math.PI / 8), c = Math.cos(by), n = Math.sin(by), ux = (own[0] - ball[0]) / far, uy = (own[1] - ball[1]) / far, x = ball[0] + (ux * c - uy * n) * NEXT, y = ball[1] + (ux * n + uy * c) * NEXT;
      const room = Math.min(ROOM, ...others.map((p) => Math.hypot(p[0] - x, p[1] - y)));
      if (room > most + 0.01) { most = room; best = [x, y]; }
    }
    const dx = best[0] - own[0], dy = best[1] - own[1];
    this.lunge = { i, dx, dy, knocks: true }; this.#push(i, dx + q.dx * left, dy + q.dy * left, 5); q.knocks = true;
  }
  /** Where a man is seen */
  man(m: Match, i: number): [number, number] {
    const k = this.keeper;
    if (k?.i === i) return [k.x, k.y];
    const p = m.player(i), q = this.#men[i]!, w = q.left / q.of;
    return [p.x + q.dx * w + q.aside[0], p.y + q.dy * w + q.aside[1]];
  }
  /** The engine lets two men stand on one spot. The one who does not play the ball is seen beside the other. For show only, as everything here. */
  #spread(m: Match): void {
    // this runs four times a match second for every pair, also when a whole match is played at once, so it makes nothing new
    const ball = m.ball, X = this.#xs, Y = this.#ys, men = this.#men, keeper = this.#keeps?.i; let n = 0;
    for (let i = 0; i < 22; i++) { const q = men[i]!, a = q.aside; if (m.player(i).off) { a[0] = a[1] = 0; continue; } const at = this.man(m, i), still = i === keeper ? 0 : 0.15; X[i] = at[0] - a[0] * still; Y[i] = at[1] - a[1] * still; this.#fixed[i] = i === ball.own || i === ball.f?.by || i === ball.f?.to || i === keeper || (q.left > 0 && !q.knocks) || q.lies > 0 ? 1 : 0; this.#on[n++] = i; }
    const x0 = this.#x0, y0 = this.#y0; x0.set(X); y0.set(Y);
    for (let turn = 0, met = true; turn < 3 && met; turn++) { met = false; for (let k = 0; k < n; k++) for (let l = k + 1; l < n; l++) {
      const i = this.#on[k]!, j = this.#on[l]!, dx = X[j]! - X[i]!; if (dx >= ROOM || dx <= -ROOM) continue;
      const dy = Y[j]! - Y[i]!, dd = dx * dx + dy * dy; if (dd >= ROOM * ROOM) continue;
      const fi = this.#fixed[i], fj = this.#fixed[j]; if (fi && fj) continue;
      // two on the very same spot go apart across the pitch
      const d = Math.sqrt(dd), ux = d > 0.02 ? dx / d : 0, uy = d > 0.02 ? dy / d : 1, by = ROOM - d, w = fi ? 0 : fj ? 1 : 0.5; met = true;
      X[i] = X[i]! - ux * by * w; Y[i] = Y[i]! - uy * by * w; X[j] = X[j]! + ux * by * (1 - w); Y[j] = Y[j]! + uy * by * (1 - w);
    } }
    for (let k = 0; k < n; k++) {
      const i = this.#on[k]!, a = men[i]!.aside, still = i === keeper ? 0 : 0.15, tx = X[i]! - x0[i]! - a[0] * still, ty = Y[i]! - y0[i]! - a[1] * still, d = Math.sqrt(tx * tx + ty * ty), w = d > ASIDE ? ASIDE / d : 1;
      a[0] += tx * w; a[1] += ty * w; if (a[0] * a[0] + a[1] * a[1] < 1e-4) a[0] = a[1] = 0;
    }
  }
  #xs = new Float64Array(22); #ys = new Float64Array(22); #x0 = new Float64Array(22); #y0 = new Float64Array(22); #fixed = new Uint8Array(22); #on = new Uint8Array(22);
  /** who is seen a little beside his place */
  get beside(): number[] { return this.#men.flatMap((q, i) => (q.aside[0] || q.aside[1] ? [i] : [])); }
  get moved(): number[] { return this.#men.flatMap((q, i) => (q.left > 0 ? [i] : [])); }
  #push(i: number, dx: number, dy: number, steps: number): void { Object.assign(this.#men[i]!, { dx, dy, left: steps, of: steps, knocks: false }); }
  #track(m: Match): void {
    for (const [i, q] of this.#men.entries()) {
      const p = m.player(i), dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
      q.speed = d > 4 ? 0 : d / STEP; q.mx = d > 4 ? 0 : dx; q.my = d > 4 ? 0 : dy; q.x = p.x; q.y = p.y;
      if (q.speed > 0.8) { const by = Math.atan2(Math.sin(Math.atan2(dy, dx) - q.way), Math.cos(Math.atan2(dy, dx) - q.way)); /* he turns on his heel, or comes round */ q.way += Math.abs(by) > SHARP ? by : by * 0.6; q.run += d; }
      if (q.left > 0) q.left--;
      // whoever has thrown himself at a ball stays where he landed, and then catches up
      if (q.lies > 0 && --q.lies >= 0) { const far = Math.hypot(q.at[0] - p.x, q.at[1] - p.y); Object.assign(q, { dx: q.at[0] - p.x, dy: q.at[1] - p.y, of: 14, left: 14 }); if (far > 6) q.lies = 0; if (far > 12) q.left = 0; }
    }
  }
  /** Where a man who runs with the ball touches it: in front of him, and in front of the foot that does it. The faster he is, the longer his step. `back`: how much of this step is still to come. */
  #feet(m: Match, i: number, foot = 0, back = 0, way = this.#men[i]!.way): V {
    const q = this.#men[i]!, [x, y] = this.man(m, i), far = 0.36 + Math.min(0.3, q.speed * 0.045), side = foot * Math.min(0.12, q.speed * 0.06), c = Math.cos(way), n = Math.sin(way);
    const at: V = [x - q.mx * back + c * far - n * side, y - q.my * back + n * far + c * side, 0];
    // a man who has the ball on the goal line keeps it in play
    if (x > 0 && x < LONG) at[0] = Math.max(0.05, Math.min(LONG - 0.05, at[0]));
    return at;
  }
  /** After how many steps he touches it again. In a crowd at every step or every second one, with room he lets it run, and at full speed longest. Two, four and six keep it at his better foot. */
  #lets(m: Match, i: number, foot: number): number {
    const q = this.#men[i]!, p = m.player(i), good = p.q.foot === 'left' ? -1 : 1; let near = 9;
    for (const o of m.team((1 - p.t) as 0 | 1)) if (!o.off) near = Math.min(near, Math.hypot(o.x - p.x, o.y - p.y));
    const r = Math.sin(p.x * 12.9898 + p.y * 78.233 + i * 37.719) * 43758.5453, u = r - Math.floor(r), both = p.q.foot === 'both';
    const n = near < 1.8 ? (u < (q.speed < 2.2 ? 0.5 : 0.25) ? 1 : 2) : q.speed < 2.2 || near < 3 ? (u < 0.65 ? 2 : u < 0.8 ? 3 : 4) : q.speed < 5.5 ? (u < 0.2 ? 2 : u < 0.4 ? 3 : 4) : u < 0.6 ? 4 : 6;
    // from his weaker foot it goes back to the better one
    return foot !== good && !both && n % 2 === 0 ? (n === 2 && u < 0.3 ? 1 : n + 1) : n;
  }
  /** Does a ball that rolls straight to there stay in front of him, wherever he runs in the meantime? */
  #ahead(r: Roll, points: number, to: [number, number], way: number[]): boolean {
    return r.seen.every((o) => { if (o.points >= points) return true; const w = way[o.points - 1]!, dx = r.x + (to[0] - r.x) * w - o.x, dy = r.y + (to[1] - r.y) * w - o.y, c = Math.cos(o.way), n = Math.sin(o.way); return Math.abs(dy * c - dx * n) < BESIDE && dx * c + dy * n > 0.15; });
  }
  /** the roll before the one that is on its way, if a touch joined them */ #prior: Roll | undefined;
  /** He strikes it so soon after a touch that he cannot have made it: then it has rolled there from the touch before, unless it would have left him */
  #without(r: Roll, points: number, to: readonly [number, number]): Roll | undefined {
    const p = this.#prior; if (!p || r.points > SWINGS.points || p.points < 3) return undefined;
    const all = p.points + points, seen = [...p.seen.filter((o) => o.points <= p.points), ...r.seen.map((o) => ({ ...o, points: o.points + p.points }))], far = Math.hypot(to[0] - p.x, to[1] - p.y), way = rolled(far, all, Math.max(0, p.had * Math.cos(Math.atan2(to[1] - p.y, to[0] - p.x) - p.dir))).way;
    const fits = seen.every((o) => { if (o.points > all) return true; const w = way[o.points - 1]!, dx = p.x + (to[0] - p.x) * w - o.x, dy = p.y + (to[1] - p.y) * w - o.y, c = Math.cos(o.way), n = Math.sin(o.way); return Math.abs(dy * c - dx * n) < SWINGS.beside && dx * c + dy * n > -SWINGS.behind && Math.hypot(dx, dy) < SWINGS.far; });
    return fits ? { ...p, points: all } : undefined;
  }
  /** the ball has been won from an opponent's feet in this step, and is here */ #stolen: [number, number] | undefined;
  /** Where the ball is at the end of a step in which it is won: it goes on as the last touch sent it, and slower. Of that way, the place that is nearest to the man who wins it. */
  #won(m: Match, i: number): [number, number] {
    const r = this.#roll, [x, y] = this.#last; if (!r || r.still) return [x, y];
    // he has only just touched it: it goes the way he runs
    const k = POINTS / r.points, loser = this.#men[this.#owner]!, dx = r.points ? (x - r.x) * k : loser.mx, dy = r.points ? (y - r.y) * k : loser.my, l = dx * dx + dy * dy; if (l < 1e-4) return [x, y];
    const [mx, my] = this.man(m, i), u = Math.max(WINS.least, Math.min(WINS.most, ((mx - x) * dx + (my - y) * dy) / l)); return [x + dx * u, y + dy * u];
  }
  /** The ball he has won goes off past him and not through him: only now it is known where it goes, so he is seen to stand that little beside it */
  #beside(m: Match, i: number, r: Roll, points: number, to: readonly [number, number], way: number[]): void {
    const dx = to[0] - r.x, dy = to[1] - r.y, l = Math.hypot(dx, dy); if (l < 0.3 || m.player(i).off) return;
    const nx = -dy / l, ny = dx / l; let up = 0, down = 0;
    for (const o of r.seen) {
      if (o.points > points) continue; const w = way[o.points - 1]!, gx = o.x - r.x - dx * w, gy = o.y - r.y - dy * w, side = gx * nx + gy * ny, along = gx * (dx / l) + gy * (dy / l); if (Math.abs(along) >= WINS.room) continue;
      const need = Math.sqrt(WINS.room ** 2 - along ** 2); up = Math.max(up, need - side); down = Math.max(down, need + side);
    }
    const by = up <= down ? up : -down; if (Math.abs(by) < 0.03) return;
    const w = Math.max(-WINS.moves, Math.min(WINS.moves, by)), q = this.#men[i]!, left = q.left / q.of; this.room = { i, dx: nx * w, dy: ny * w, steps: Math.ceil(points / POINTS) }; this.#push(i, nx * w + q.dx * left, ny * w + q.dy * left, 5);
  }
  /** After every step: goes on with the push that is on its way, ends it, or begins the next one */
  #dribble(m: Match, begun: number, hit: V | undefined): void {
    const own = m.ball.own >= 0 ? m.player(m.ball.own) : undefined, r = this.#roll, his = !!r && this.#owner === m.ball.own && begun < 0, plays = !!own && !m.stopped() && !m.ball.f && this.#hands === 0 && !this.#held(own.i), p = this.#p;
    const q = own && this.#men[own.i]!, good = own?.q.foot === 'left' ? -1 : 1;
    const begin = (points: number, x = p[0], y = p[1], foot = good, had = 0, dir = 0) => { this.#prior = undefined; this.#roll = { x, y, points, way: q ? q.way : 0, still: false, steps: q ? steps(q.speed) * points * (STEP / POINTS) : 0, next: own ? this.#lets(m, own.i, foot) : 1, foot, had, dir, seen: [], falls: [] }; };
    /** it has got to this place: how it rolled there, and how fast it still is */
    const rolls = (r: Roll, points: number, to: [number, number]) => { const dx = to[0] - r.x, dy = to[1] - r.y, far = Math.hypot(dx, dy), dir = far > 0.02 ? Math.atan2(dy, dx) : r.dir; return { ...rolled(far, points, Math.max(0, r.had * Math.cos(dir - r.dir))), dir }; };
    if (r && !(his && plays)) {
      // he kicks it, or it is taken off him: it was where it was at the end of the step before
      const kicks = hit && m.ball.f?.by === this.#owner && begun < 0, on = kicks || !!this.#stolen, points = on ? r.points + POINTS : r.points, to: [number, number] = on ? [p[0], p[1]] : [this.#last[0], this.#last[1]];
      const one = kicks ? this.#without(r, points, to) : undefined, o = one ?? r, n = one?.points ?? points;
      if (r.won && own?.i !== this.#owner) this.#beside(m, this.#owner, r, n, to, rolls(o, n, to).way);
      if (on || r.points > 1) this.push = { points: n, after: on ? 0 : POINTS, to, ends: false, way: rolls(o, n, to).way, feet: [o.foot, 0] };
      this.#roll = this.#prior = undefined;
    }
    if (!plays || !q) return;
    if (begun >= 0) { begin(POINTS - begun, this.#from[0], this.#from[1]); return; }
    if (!this.#roll) { begin(0); this.#roll!.won = !!this.#stolen; return; }
    const now = this.#roll;
    if (now.still && q.speed < 0.9) { now.points = 0; now.steps = 0; return; }
    // he sets off: he has just touched it where it lay
    if (now.still) { begin(POINTS, now.x, now.y, now.foot); return; }
    const rate = steps(q.speed) * (STEP / POINTS), had = now.steps, [mx, my] = this.man(m, own!.i); now.points += POINTS; now.steps += rate * POINTS;
    now.seen.push({ points: now.points, x: mx, y: my, way: q.speed > 0.8 ? Math.atan2(q.my, q.mx) : q.way });
    // it comes down first
    if (this.#p[2] > 0.35 && now.points < 3 * POINTS) return;
    if (q.speed < 0.9) {
      if (now.points < 2 * POINTS) return;
      const foot = Math.round(now.steps) % 2 ? -now.foot : now.foot, to: [number, number] = [p[0], p[1]], came = rolls(now, now.points, to); if (now.won) this.#beside(m, own!.i, now, now.points, to, came.way);
      this.push = { points: now.points, after: 0, to, ends: true, way: came.way, feet: [now.foot, foot] }; begin(0, to[0], to[1], foot, came.ends, came.dir); return;
    }
    // every step he takes is a chance to touch it: when in this one his foot is there, and where
    for (let k = Math.floor(had + 1e-6) + 1; k <= now.steps + 1e-6; k++) {
      const after = Math.max(0, Math.min(POINTS - 1, Math.floor((now.steps - k) / Math.max(rate, 1e-3)))), points = now.points - after; if (points < 3) continue;
      const foot = k % 2 ? -now.foot : now.foot, at = this.#feet(m, own!.i, foot, after / POINTS); now.falls.push({ k, points, foot, to: [at[0], at[1]] });
    }
    // The ball does not turn with him, and cannot know that he will. So he lets it run only as long as it stays in front of him all the way, and touches it at the step before it would not.
    const turn = now.falls.findIndex((f, i) => i > 0 && !this.#ahead(now, f.points, f.to, rolls(now, f.points, f.to).way)), due = now.falls.findIndex((f) => f.k >= now.next), one = turn >= 0 && (due < 0 || turn <= due) ? turn - 1 : due;
    if (one < 0) return;
    const { points, foot, to, k } = now.falls[one]!, came = rolls(now, points, to), after = now.points - points; if (now.won) this.#beside(m, own!.i, now, points, to, came.way);
    this.push = { points, after, to, ends: true, way: came.way, feet: [now.foot, foot] };
    begin(after, to[0], to[1], foot, came.ends, came.dir); this.#prior = { ...now, points };
    // what he has done since then belongs to the next one
    const next = this.#roll!; next.steps = now.steps - k; next.seen = now.seen.filter((o) => o.points > points).map((o) => ({ ...o, points: o.points - points })); next.falls = now.falls.slice(one + 1).map((o) => ({ ...o, k: o.k - k, points: o.points - points }));
  }
  /** where the ball was after the step before, and where a pass has just been taken */
  #last: V = [LONG / 2, MID, 0]; #from: V = [0, 0, 0];
  /** Call once after every engine step. Gives four points, evenly spread: the last is where the ball is now. */
  step(m: Match): V[] {
    this.#stolen = this.room = this.bend = this.kick = this.lunge = this.caught = this.push = this.way = undefined; this.#last = [...this.#p]; const leg = this.#leg; let begun = -1;
    const before = this.#owner >= 0 ? this.man(m, this.#owner) : undefined;
    const knock = m.knock !== this.#knock ? m.knock : null, stood = knock && m.player(knock.i).role !== 'GK' ? m.P.map((_, i) => this.#stood(m, i)) : undefined; this.#knock = m.knock; let met: V | undefined, when = 0;
    this.#track(m); this.#smothers(m); this.#keep(m); this.#spread(m);
    const out: V[] = [], ball = m.ball, dead = m.stopped(), wasDead = this.#dead, f = this.#f, own = ball.own >= 0 ? m.player(ball.own) : undefined, next = ball.f, put = () => { out.push([this.#p[0], this.#p[1], Math.max(0, this.#p[2])]); };
    this.#dead = dead?.k;
    const part = m.half * 100 + (m.half === 5 ? m.pens?.n ?? 0 : 0);
    if (part !== this.#half) {
      // a new half, or the next penalty of a shoot-out: whatever the ball was still doing when the last one ended, it lies on the spot
      this.#half = part;
      if (dead?.k === 'kick' || (dead && m.half === 5)) { this.#p = [ball.x, ball.y, 0]; this.#v = [0, 0, 0]; this.#f = null; this.#shape = this.#free = this.#back = this.#leg = this.#roll = undefined; this.#owner = -1; this.#loose = [ball.x, ball.y, 0]; while (out.length < POINTS) put(); return out; }
    }
    // who touches the ball now, and where on his body
    /* it only came off him: it goes on from where it is, and he does not kick */ const off = !!next && next !== f && !!next.off, hit = next && next !== f && !off ? this.#strike(next, m, f, wasDead) : undefined, hold = own ? this.#held(ball.own) : undefined;
    if (f && this.#shape) {
      const part = STEP / POINTS, end = Math.min(f.T, f.t);
      while (out.length < POINTS && this.#t + part <= end + 1e-6) { this.#t += part; const q = along(f, this.#shape, this.#t); this.#v = [0, 1, 2].map((k) => (q[k]! - this.#p[k]!) / part) as V; this.#p = q; put(); this.#count++; }
      if (next === f) { while (out.length < POINTS) put(); if (leg) leg.points += POINTS; return out; }
      // the very spot where it arrives is always shown: a post, a glove, a boot
      if (end - this.#t > 0.005) { this.#p = along(f, this.#shape, end); if (out.length === POINTS) out.pop(); else this.#count++; put(); }
      // blocked, or a pass that somebody knocks away as it arrives: he is there where it ended, and not where it was a step before
      if (f.on !== undefined || knock) { met = [...this.#p]; when = out.length / POINTS; }
      const shape = this.#shape; this.#ended(f, m); this.#f = null; this.#shape = undefined;
      const l = this.#leg, man = own && !dead && !hold && own.role !== 'GK' ? this.#men[own.i]! : undefined, dx = f.x - f.x0, dy = f.y - f.y0, on = Math.hypot(dx, dy) || 1;
      const to = hold ?? hit ?? (own && !dead ? this.#taken(m, own.i, f) : undefined);
      const over = l && f.hi && man && man.speed > 2 && f.T > 1 && (Math.cos(man.way) * dx + Math.sin(man.way) * dy) / on > 0.2;
      if (l && !hold && !over && (next || man)) {
        // struck at once, taken, or it comes off somebody: it is on its way until he is there at the end of the step, and does not wait for him
        const n = l.points + POINTS, at = shape!, meets = hit ?? to, by = meets ? [0, 1, 2].map((k) => meets[k]! - this.#p[k]!) : [0, 0, 0];
        this.#shown(Array.from({ length: n }, (_, i) => { const u = (i + 1) / n, q = along(f, at, end * u); return [q[0] + by[0]! * u, q[1] + by[1]! * u, Math.max(0, q[2] + by[2]! * u)] as V; }), POINTS, out);
        // his chest takes the speed out of it, and it drops in front of him
        if (man) { begun = POINTS; this.#from = [...this.#p]; this.#v = [0, 0, f.hi ? 0.8 : 0]; }
      } else if (over) {
        // played over the top: it comes down in front of him, bounces and runs on, and he runs on to it
        begun = POINTS; const q = this.#feet(m, own!.i); this.#comes([q[0], q[1]], begun, out); this.#from = [...this.#p]; man!.run = 0;
      } else if (l && !own && !dead) {
        const sp = Math.hypot(ball.vx, ball.vy), same = sp > 0.01 && (ball.vx * dx + ball.vy * dy) / (sp * on) > 0.995, there = /* he is moved to it below */ !!knock || [0, 1].some((t) => m.team(t as 0 | 1).some((p) => { const [x, y] = this.man(m, p.i); return !p.off && Math.hypot(x - this.#p[0], y - this.#p[1]) < 1; }));
        // nobody has got a touch: it goes on as it was struck. Else it came off somebody's head or foot, and goes on from there.
        if (!same && there) { if (f.hi) { const by = 1.7 - this.#p[2], n = l.points + POINTS; this.#shown(Array.from({ length: n }, (_, i) => { const u = (i + 1) / n, q = along(f, shape!, end * u); q[2] += by * u; return q; }), POINTS, out); } this.#leg = { from: [...this.#p], points: -out.length, curl: 0, up: f.hi ? 1.5 : 0 }; }
      } else if (f.k === 'shot' && !own && !dead) this.#leg = { from: [...this.#p], points: -out.length, curl: 0, up: this.#v[2] };
      else if (to) {
        const d = [0, 1, 2].map((k) => to[k]! - this.#p[k]!) as V, n = Math.max(1, this.#count);
        for (let i = out.length - 1, w = n; i >= 0 && w > 0; i--, w--) { const q = out[i]!; for (const k of [0, 1, 2] as const) q[k] += (d[k] * w) / n; q[2] = Math.max(0, q[2]); }
        this.bend = { points: n, after: out.length, d };
        this.#p = [...to]; if (own && !dead && !hold) { begun = out.length; this.#from = [...to]; this.#v = [0, 0, 0]; }
      }
    } else if (leg && !f && (hit || off || own) && !dead) {
      // a loose ball: only now it is known who gets it, and so where it was going all the time
      const q: V = hit ?? (own ? this.#feet(m, own.i) : [...this.#p]); this.#comes(hit ? q : [q[0], q[1]], POINTS, out); if (own) { begun = POINTS; this.#from = [...this.#p]; }
    } else if (leg && !f && dead && !wasDead && dead.k !== 'kick') {
      // nobody gets it before it is out or the whistle goes, and it does not stop for that
      this.#comes([this.#loose[0], this.#loose[1]], POINTS, out); this.#free = { goal: false, until: inside(this.#p) ? AFTER.throw : AFTER.out };
    } else if (!dead) this.#free = undefined;
    else if (!this.#free && Math.hypot(ball.x - this.#p[0], ball.y - this.#p[1]) > 3) this.#free = { goal: false, until: AFTER.out };
    if (own || dead) this.#leg = undefined;
    else if (!next && !f && this.#owner >= 0) this.#leg = { from: [...this.#last], points: 0, curl: 0, up: 0 };
    if (!dead) this.#back = undefined;
    else if (this.#free && !this.#back && !this.#free.goal && dead.n >= (dead.k === 'throw' ? AFTER.throw : this.#free.until)) this.#back = backTo(this.#p, [ball.x, ball.y, 0], dead.w - dead.n - STEP);
    if (this.#back) {
      const b = this.#back; this.#free = undefined; this.#v = [0, 0, 0];
      while (out.length < POINTS) { b.at = Math.min(b.points, b.at + 1); this.#p = returning(b, b.at / b.points); put(); }
    }
    if (this.#free && (!dead || dead.n >= this.#free.until)) { this.#free = undefined; this.#v = [0, 0, 0]; this.#p[2] = 0; if (dead) { while (out.length < POINTS - 1) put(); this.#p = [ball.x, ball.y, 0]; } }
    if (this.#free) while (out.length < POINTS) { for (let i = 0; i < FINE; i++) roll(this.#p, this.#v, this.#free.goal); put(); }
    // somebody has won it from another man: he steps in to where it is
    if (own && this.#owner >= 0 && this.#owner !== own.i && !f && before && own.role !== 'GK') {
      if (this.#owner < 11 !== own.i < 11 && !leg && !dead && !hit && !hold && !off && !out.length) this.#stolen = this.#won(m, own.i);
      const [x, y] = this.man(m, own.i), [bx, by] = this.#stolen ?? this.#p, dx = bx - x, dy = by - y, d = Math.hypot(dx, dy);
      if (this.#stolen && d < 3) this.lunge = { i: own.i, dx: 0, dy: 0, wins: true };
      if (d > 0.5 && d < 3 || (this.#stolen && d < 0.35 && d > 0.02)) { const w = (d - 0.45) / d; this.#push(own.i, dx * w, dy * w, 5); this.lunge = { i: own.i, dx: dx * w, dy: dy * w, wins: !!this.#stolen }; }
    }
    // he has only knocked it away, or thrown himself in front of it: he is where it is all the same
    if (knock && stood && !off) this.#reaches(m, knock.i, stood, met ?? this.#last, when);
    this.#hands = own?.role === 'GK' ? this.#hands : 0;
    // he stands, and it lies beside him: nothing moves it until he does
    const r = this.#roll, near = own && r && (r.points === 0 || r.still) && this.#owner === own.i && this.#men[own.i]!.speed < 0.9 ? this.man(m, own.i) : undefined, away = near ? Math.hypot(r!.x - near[0], r!.y - near[1]) : 0, lies: V | undefined = near && away > 0.15 && away < 0.95 ? [r!.x, r!.y, 0] : undefined;
    if (r) r.still = !!lies;
    const left = POINTS - out.length, from: V = [...this.#p], had = off && this.#owner >= 0 && !dead ? this.#men[this.#owner]! : undefined;
    const rolls: V = had ? [from[0] + had.mx * ROLLS, from[1] + had.my * ROLLS, from[2]] : from;
    for (let i = 1; i <= left; i++) {
      const u = i / left;
      let to: V;
      if (hold) to = hold;
      // it is knocked off somebody: until that happens it rolls on as it was going, and does not stop dead to wait
      else if (off) to = rolls;
      else if (hit) to = hit;
      else if (own && this.#hands > 0) { const [x, y] = this.man(m, own.i); to = [x + (own.t ? -0.25 : 0.25), y + 0.05, 1.05]; }
      else if (this.#stolen) to = [this.#stolen[0], this.#stolen[1], 0];
      else if (own) to = lies ?? this.#feet(m, own.i, r?.foot);
      else to = [ball.x, ball.y, dead ? 0 : -1];
      this.#p[0] = from[0] + (to[0] - from[0]) * u; this.#p[1] = from[1] + (to[1] - from[1]) * u;
      if (hold || hit || off || (own && this.#hands > 0)) this.#p[2] = from[2] + (to[2] - from[2]) * u;
      else if (dead) this.#p[2] = Math.max(0, from[2] - 5 * i * (STEP / POINTS));
      else for (let k = 0; k < FINE; k++) { this.#v[2] -= G * H; this.#p[2] += this.#v[2] * H; if (this.#p[2] <= 0) { this.#p[2] = 0; this.#v[2] = this.#v[2] < -1 ? -this.#v[2] * (own ? 0.35 : 0.55) : 0; } }
      if (hold || hit || off || (own && this.#hands > 0)) this.#v[2] = 0;
      put();
    }
    if (own && this.#hands > 0) this.#hands--;
    if (this.#leg) this.#leg.points += POINTS;
    // knocked away: the one who does it is where the ball has got to, at the moment it leaves him
    if (knock && stood && off) this.#reaches(m, knock.i, stood, this.#p, 1);
    this.#loose = [ball.x + ball.vx * STEP, ball.y + ball.vy * STEP, 0];
    this.#dribble(m, begun, hit);
    if (next) { this.#f = next; this.#t = next.t; this.#count = 0; if (hit) this.#p = [...hit]; this.#shape = shapeOf(next, this.#p[2], this.#p[0], this.#p[1]); this.#hands = 0; this.#men[next.by]!.run = 0; if (next.k === 'shot') this.#plan(next, m, this.#shape); this.#leg = next.k === 'shot' ? undefined : { from: [...this.#p], points: 0, f: next, curl: this.#shape.curl, up: next.hi ? 0 : this.#p[2] > 1 ? 0.8 : 0 }; }
    if (m.gloves !== this.#gloves) { this.#gloves = m.gloves; if (m.gloves?.how === 'missed') Object.assign(this.#men[m.gloves.i]!, { lies: LYING, at: this.man(m, m.gloves.i) }); if (m.gloves && !this.caught) this.caught = { i: m.gloves.i, high: m.gloves.how === 'dropped' ? HANDS.fumble : HANDS.late, holds: false }; }
    this.#owner = ball.own;
    return out;
  }
  /** what the keeper did with the last high ball he came for */ #gloves: Match['gloves'] = null;
  #owner = -1; #dead: string | undefined;
  /** A kick begins: finds the foot, head or hands that send the ball on its way */
  #strike(next: Flight, m: Match, f: Flight | null, wasDead: string | undefined): V {
    const by = m.player(next.by), [x, y] = this.man(m, next.by), angle = Math.atan2(next.y - next.y0, next.x - next.x0), far = Math.hypot(next.x - next.x0, next.y - next.y0), high = !!next.hi && next.k !== 'shot';
    // a keeper with the ball in his hands throws it, or kicks it out of them
    // both fists, and it is gone
    if (m.gloves !== this.#gloves && m.gloves?.i === next.by && m.gloves.how === 'punched') { this.#gloves = m.gloves; this.caught = { i: next.by, high: HANDS.punch, holds: false }; return [x + Math.cos(angle) * 0.35, y + Math.sin(angle) * 0.35, 2.2]; }
    const holds = by.role === 'GK' && !wasDead && this.#hands > 0, near = Math.min(...m.team((1 - by.t) as 0 | 1).filter((p) => !p.off).map((p) => Math.hypot(p.x - by.x, p.y - by.y)));
    // a high ball he has room for he can also clear with his foot before it comes down
    const over = next.strike === 'overhead', volley = over || (holds && high) || (!wasDead && !!f?.hi && next.k === 'clear' && next.kind !== 1 && near > 2.2 && chance(next, 7) < 0.5);
    const how: Touch = wasDead === 'throw' || (holds && !high) ? 'hands' : volley ? 'foot' : next.kind === 1 || (f?.hi && next.k !== 'pass') ? 'head' : 'foot', t = touchAt(how, angle);
    // with an opponent beside him he has to jump. Alone he nods it, and now and then he throws himself at a cross.
    if (how === 'head') t[2] = next.k === 'shot' && next.res !== 'goal' && chance(next, 8) < 0.3 ? 1.2 : near < 1.1 && chance(next, 10) < 0.6 ? 2.2 : chance(next, 9) < 0.5 ? 1.6 : 1.95;
    if (how === 'head' && t[2] === 1.2) { const u = Math.cos(angle) * 0.6, w = Math.sin(angle) * 0.6; Object.assign(this.#men[next.by]!, { lies: LYING, at: [x + u, y + w] }); }
    if (volley) t[2] = over ? 1.52 : 0.55;
    // he ends on the grass: after an overhead kick, and when he had to slide for it
    if (over || next.strike === 'stretch') Object.assign(this.#men[next.by]!, { lies: LYING, at: [x + Math.cos(angle) * (over ? 0.2 : 0.6), y + Math.sin(angle) * (over ? 0.2 : 0.6)] });
    if (how === 'hands' && holds) { t[0] = Math.cos(angle) * 0.42; t[1] = Math.sin(angle) * 0.42; t[2] = 1.7; }
    this.kick = { i: next.by, how, shot: next.k === 'shot', angle, far, high, up: t[2], ...(wasDead && wasDead !== 'throw' && wasDead !== 'kick' && { still: true }) };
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
    // out of his box he takes it like anybody else
    if (p.role === 'GK' && (p.t ? 105 - p.x : p.x) < 16.8 && Math.abs(p.y - MID) < 20.4) return [x + (p.t ? -0.25 : 0.25), y + 0.05, f.hi ? 2.1 : 0];
    this.#men[i]!.run = 0;
    return [x + ux * far, y + uy * far * 0.6 + 0.05, f.hi ? 1.15 : 0];
  }
  /** What becomes of the ball when a kick has arrived */
  #ended(f: Flight, m: Match): void {
    const dead = m.stopped(), out = f.x > f.x0 ? 1 : -1, v = this.#v, owner = m.ball.own >= 0 ? m.player(m.ball.own) : undefined;
    // he may not pick up a pass of his own team
    // out there he has only his feet
    if (owner?.role === 'GK' && (owner.t ? 105 - m.ball.x : m.ball.x) < 16.8 && Math.abs(m.ball.y - MID) < 20.4 && (f.k === 'shot' || f.hi || m.player(f.by).t !== owner.t)) { const k = this.#keeps; this.#hands = 7; /* he gets up with it, and plays it from his hands */ if (f.k === 'shot' && k?.i === owner.i && k.dive) { k.lie = HOLDS; this.#hands = 14; } if (f.k !== 'shot') this.caught = { i: owner.i, high: f.hi ? 2.1 : 0, holds: true }; }
    const k = this.#keeps; if (f.k === 'shot' && f.res === 'save' && k && !k.dive) this.caught = { i: k.i, high: f.how && owner?.i !== k.i ? HANDS.big : (k.aim - SIZES.ball) / 0.95, holds: owner?.i === k.i };
    if (!dead) { if (f.k === 'shot' && !owner) v[2] = 1 + chance(f, 3) * 3; else v[2] = Math.max(-3, v[2]); return; }
    if (f.k === 'shot' && f.res === 'goal') { this.#free = { goal: true, until: AFTER.goal }; return; }
    if (f.k === 'shot' && f.res !== 'wide') {
      const away = f.y >= MID ? 1 : -1;
      this.#v = f.res === 'post' ? /* off the outside of it and behind */ [out * 3, away * 7, 2] : f.res === 'save' ? [out * 3, away * 11, 2.5] : [out * 9, away * 6, 5];
    }
    // a shot over the bar from close by does not climb for ever
    if (f.k === 'shot') this.#v[2] = Math.min(this.#v[2], 6);
    this.#free = { goal: false, until: inside(this.#p) ? AFTER.throw : AFTER.out };
  }
}
