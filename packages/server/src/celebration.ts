/** What happens on the pitch after a goal: which celebration fits it, and where everybody runs. Only for the eye: the match itself knows nothing of it. Plan: Matchday Experience 3.3. */
import { type PoseName, POSES } from '@bl/art';
import type { Side } from '@bl/engine';
import { type Cheer, FRAME } from './protocol.ts';

export interface GoalFacts { side: Side; /** the score with this goal */ score: readonly [number, number]; minute: number; /** how many he has now */ nth: number; /** metres from goal */ metres: number; /** how good the chance was, 0 to 1 */ chance: number; /** both teams have a manager of their own */ brothers: boolean }
/** `far`: a goal from here counts as one from distance. `rare`: and so does a chance below this. */
export const CHEER = { far: 25, rare: 0.1, late: 80, /** steps the match itself leaves for it */ steps: 13, /** steps until the kick-off, for a man who only fetches the ball */ fetch: 19, /** and extra pictures after that, about three seconds */ extra: 20 };
/** The first that applies */
export function cheerFor(g: GoalFacts): Cheer {
  const lead = g.score[g.side] - g.score[1 - g.side]!;
  if (lead <= -2) return 'none';
  if (g.nth === 3) return 'three';
  if (g.minute > CHEER.late && (lead === 0 || lead === 1)) return 'pile';
  if (g.brothers) return 'badge';
  if (g.metres >= CHEER.far || g.chance < CHEER.rare) return 'plane';
  return 'own';
}

/** the favourites a scorer can have. Each man keeps his. */
export const OWN = ['celebrate', 'knees', 'plane', 'hop', 'sky', 'ear', 'belly'] as const satisfies readonly PoseName[];
/** on the way he already shows it */
const RUNS = new Set<PoseName>(['plane', 'ear']), SLIDES = new Set<PoseName>(['knees', 'belly']);
const code = (p: PoseName) => POSES.indexOf(p) + 1, LONG = 105, WIDE = 68, RUN = 1.85;
/** places around the scorer, seen from him. The side to the camera stays open, so that he can be seen. */
const ROUND: readonly [number, number][] = [[-0.95, -0.2], [0.95, -0.2], [-0.5, -0.95], [0.5, -0.95], [0, -1.6], [-1.75, 0.1], [1.75, 0.1], [-1.25, -1.35], [1.25, -1.35], [0, -2.3]];
interface Mate { i: number; x: number; y: number; v: number; /** his place in ROUND */ place?: number; /** steps since he got there */ there: number }
type Spot = [number, number];

/** Moves the scorer and his team through the steps after a goal, on top of the pictures the match makes. Steps are quarters of a second, like the match's. */
export class Celebration {
  readonly cheer: Cheer; readonly scorer: number; #side: Side; #pose: PoseName; #n = 0; #men: Mate[] = []; #x: number; #y: number; #from: Spot; #to: Spot; #via: Spot | undefined; #takes: number; #done: number; #carries = false; #ball: [number, number, number] = [0, 0, 0]; #last: Int16Array;
  /** `f`: the picture with the ball in the net. `mates`: the outfield players of his team who can run. `own`: his own favourite, for a goal like any other. */
  constructor(cheer: Cheer, scorer: number, mates: readonly number[], f: Int16Array, own: PoseName) {
    this.cheer = cheer; this.scorer = scorer; this.#side = scorer < 11 ? 0 : 1; this.#last = f;
    this.#pose = cheer === 'own' ? own : ({ none: 'run', three: 'three', pile: 'knees', badge: 'badge', plane: 'plane' } as const)[cheer];
    const x = (this.#x = f[scorer * 2]! / 100), y = (this.#y = f[scorer * 2 + 1]! / 100); this.#from = [x, y];
    // to the corner, as far as he gets
    const end = this.#side ? 5 : LONG - 5, d = Math.hypot(end - x, 5 - y) || 1, flies = RUNS.has(this.#pose), slides = SLIDES.has(this.#pose), bends = flies || slides, far = Math.min(d, flies ? 14 : slides ? 9 : 13), to: Spot = [x + ((end - x) * far) / d, y + ((5 - y) * far) / d];
    // an aeroplane and a knee slide go round in a bend and come back towards the camera
    const back = this.#side ? 1 : -1; this.#via = bends ? to : undefined; this.#to = flies ? [to[0] + 9 * back, Math.min(WIDE - 4, to[1] + 5)] : slides ? [to[0] + 3 * back, to[1] + 6] : to;
    this.#takes = Math.max(3, (far + (flies ? 9 : slides ? 3 : 0)) / (RUN * 0.8)); this.#done = slides ? Math.max(2, this.#takes - 3) : this.#takes;
    this.#men = mates.filter((i) => i !== scorer).map((i) => ({ i, x: f[i * 2]! / 100, y: f[i * 2 + 1]! / 100, v: 0.7, there: 0 }));
  }
  /** how many of the match's own steps it covers */
  get steps(): number { return this.cheer === 'none' ? CHEER.fetch : CHEER.steps; }
  get step(): number { return this.#n; }
  /** The next step, drawn into a picture. `busy`: men who still finish a kick there. */
  next(f: Int16Array, busy = -1): void {
    this.#n++;
    if (this.cheer === 'none') this.#fetch(f); else { const was = this.#men.map((m) => [m.x, m.y] as const); this.#celebrate(); this.#together(); /* nobody is pushed faster than he can run */ this.#men.forEach((m, k) => { const [x, y] = was[k]!, d = Math.hypot(m.x - x, m.y - y), w = d > 2 ? 2 / d : 1; m.x = x + (m.x - x) * w; m.y = y + (m.y - y) * w; }); }
    const put = (i: number, x: number, y: number, pose: PoseName | undefined) => { f[i * 2] = Math.round(x * 100); f[i * 2 + 1] = Math.round(y * 100); if (i === busy) return; const at = 49 + (i >> 1), c = pose ? code(pose) : 0; f[at] = i % 2 ? (f[at]! & 255) | (c << 8) : (f[at]! & ~255) | c; };
    put(this.scorer, this.#x, this.#y, this.cheer === 'none' ? undefined : RUNS.has(this.#pose) ? (this.#n > 1 ? (this.#n < this.#takes || this.#pose === 'ear' ? this.#pose : 'celebrate') : undefined) : this.#n >= this.#done ? this.#pose : undefined);
    for (const m of this.#men) put(m.i, m.x, m.y, this.#poseOf(m));
    // the others leave them alone
    if (this.cheer !== 'none') for (let i = 0; i < 22; i++) if (i % 11 && (i < 11 ? 0 : 1) !== this.#side) { const dx = f[i * 2]! / 100 - this.#x, dy = f[i * 2 + 1]! / 100 - this.#y, d = Math.hypot(dx, dy) || 0.01; if (d < 6) { const to = 3.6 + d * 0.4; f[i * 2] = Math.round((this.#x + (dx / d) * to) * 100); f[i * 2 + 1] = Math.round((this.#y + (dy / d) * to) * 100); } }
    // the ball is seen going in first, then the camera goes with him
    if (this.#n > 2) f[FRAME.star] = this.scorer + 1;
    this.#last = f;
  }
  /** One more picture after the match's own: the others walk back, the ball lies where it lies */
  more(): Int16Array {
    const was = this.#last, f = Int16Array.from(was), mine = this.#side * 11;
    for (let k = 0; k < 3; k++) for (const c of [0, 1, 2] as const) f[FRAME.path + k * 3 + c] = was[44 + c]!;
    f[FRAME.kick] = f[FRAME.kick + 1] = f[FRAME.kick + 2] = f[FRAME.dive] = f[FRAME.dive + 1] = f[FRAME.dive + 2] = f[FRAME.trick] = f[FRAME.foot] = f[FRAME.clean] = 0; f[48] = -1;
    for (let i = 0; i < 22; i++) if ((i < mine || i > mine + 10) && i % 11) { const x = was[i * 2]!, y = was[i * 2 + 1]!, tx = this.#side ? 7500 : 3000, d = Math.hypot(tx - x, 3400 - y) || 1; f[i * 2] = Math.round(x + ((tx - x) / d) * Math.min(d, 38)); f[i * 2 + 1] = Math.round(y + ((3400 - y) / d) * Math.min(d, 38)); f[49 + (i >> 1)]! &= i % 2 ? 255 : ~255; }
    this.next(f);
    return f;
  }
  /** metres between the scorer and each of his team, nearest first */
  get gaps(): number[] { return this.#men.map((m) => Math.hypot(m.x - this.#x, m.y - this.#y)).sort((a, b) => a - b); }

  #celebrate(): void {
    // he starts, runs, and slows down at the end
    const t = Math.min(1, this.#n / this.#takes), s = 1.25 * (t < 0.2 ? t * t * 2.5 : t < 0.8 ? t - 0.1 : 0.8 - (1 - t) * (1 - t) * 2.5), [ax, ay] = this.#from, [bx, by] = this.#to, v = this.#via;
    if (v) { this.#x = (1 - s) * (1 - s) * ax + 2 * s * (1 - s) * v[0] + s * s * bx; this.#y = (1 - s) * (1 - s) * ay + 2 * s * (1 - s) * v[1] + s * s * by; } else { this.#x = ax + (bx - ax) * s; this.#y = ay + (by - ay) * s; }
    // the nearest ones choose their places first
    const near = this.cheer === 'pile' ? 0.75 : this.#shows ? 1.15 : 1, taken = new Set(this.#men.map((m) => m.place));
    for (const m of [...this.#men].sort((a, b) => this.#gap(a) - this.#gap(b))) {
      if (m.place === undefined && this.#gap(m) < 7) {
        const free = ROUND.map((_, k) => k).filter((k) => !taken.has(k)), first = free.filter((k) => k < 5), best = (first.length ? first : free).sort((a, b) => this.#off(m, a, near) - this.#off(m, b, near))[0];
        if (best !== undefined) { m.place = best; taken.add(best); }
      }
      const [px, py] = m.place === undefined ? [0, 0] : ROUND[m.place]!, tx = this.#x + px * near, ty = this.#y + py * near, d = Math.hypot(tx - m.x, ty - m.y);
      m.v = Math.min(RUN + 0.1, m.v + 0.4, Math.max(0.3, d * 0.6));
      const w = d < 0.06 ? 0 : Math.min(1, m.v / d); m.x += (tx - m.x) * w; m.y += (ty - m.y) * w;
      if (m.place !== undefined && Math.hypot(this.#x + px * near - m.x, this.#y + py * near - m.y) < 0.45) m.there++;
    }
  }
  /** he shows something with his hand */
  get #shows(): boolean { return this.cheer === 'three' || this.cheer === 'badge'; }
  #gap(m: Mate): number { return Math.hypot(m.x - this.#x, m.y - this.#y); }
  #off(m: Mate, k: number, near: number): number { return Math.hypot(this.#x + ROUND[k]![0] * near - m.x, this.#y + ROUND[k]![1] * near - m.y); }
  /** nobody runs through anybody */
  #together(): void {
    for (const [k, m] of this.#men.entries()) {
      for (const o of this.#men.slice(k + 1)) { const dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy) || 0.01, over = 0.6 - d; if (over > 0) { m.x -= (dx / d) * over * 0.5; m.y -= (dy / d) * over * 0.5; o.x += (dx / d) * over * 0.5; o.y += (dy / d) * over * 0.5; } }
      const dx = m.x - this.#x, dy = m.y - this.#y, d = Math.hypot(dx, dy) || 0.01; if (d < 0.55) { m.x = this.#x + (dx / d) * 0.55; m.y = this.#y + (dy / d) * 0.55; }
    }
  }
  #poseOf(m: Mate): PoseName | undefined {
    if (this.cheer === 'none') return undefined;
    // the first joy, wherever he is, and then he runs
    if (!m.there) return this.#n < 4 && m.i % 3 === 0 ? 'celebrate' : undefined;
    if (this.cheer === 'pile' && (m.place === 0 || m.place === 3)) return 'knees';
    // his hand must be seen, so those beside him keep their arms down
    if (this.#shows && m.place! < 2) return m.there % 14 < 10 ? 'fist' : undefined;
    // never everybody at the same time
    return (m.there + m.i * 3) % 16 < 9 ? 'celebrate' : (['fist', 'hop', 'applaud', 'sky'] as const)[m.i % 4];
  }
  /** No time to lose: the ball out of the net and back to the middle. The others go back to their own half. */
  #fetch(f: Int16Array): void {
    const x = this.#x, y = this.#y, goal = this.#side ? 0 : LONG, bx = f[44]! / 100, by = f[45]! / 100;
    let tx = LONG / 2, ty = WIDE / 2;
    // round the post, not through the side of the net
    if (!this.#carries) { const beside = Math.abs(y - WIDE / 2) > 3 && Math.abs(bx - x) > 0.8; tx = beside ? goal + (this.#side ? 0.8 : -0.8) : bx; ty = beside ? WIDE / 2 + Math.sign(y - WIDE / 2) * 2.6 : by; if (Math.abs(bx - goal) > 4) { tx = bx; ty = by; } }
    const d = Math.hypot(tx - x, ty - y), v = Math.min(RUN, 0.6 + this.#n * 0.4), w = d < 0.05 ? 0 : Math.min(1, v / d); this.#x += (tx - x) * w; this.#y += (ty - y) * w;
    const was = this.#ball;
    if (this.#carries) {
      const now: [number, number, number] = [this.#x + (this.#side ? 0.3 : -0.3), this.#y, 1.05];
      for (let k = 0; k < 4; k++) { const at = k === 3 ? 44 : FRAME.path + k * 3; for (const c of [0, 1, 2] as const) f[at + c] = Math.round((was[c] + ((now[c] - was[c]) * (k + 1)) / 4) * 100); }
      f[48] = this.scorer; this.#ball = now;
    } else { this.#ball = [bx, by, f[46]! / 100]; if (Math.hypot(bx - this.#x, by - this.#y) < 0.7) this.#carries = true; }
    // each to a depth of his own, defenders furthest back: two with the same height would else wait inside each other
    for (const m of this.#men) { const deep = 8 + (10 - (m.i % 11)) * 1.2, hx = LONG / 2 + (this.#side ? deep : -deep), e = Math.hypot(hx - m.x, 0) || 1; m.v = Math.min(1.35, m.v + 0.25); m.x += (hx - m.x) * Math.min(1, m.v / e); }
  }
}
