/** One match on the real clock. The engine works a few seconds ahead; screens only ever get what the clock has reached. Plan: Match Engine Model 6 and section 3.3. */
import { type PoseName, POSES, SWING, touchAt } from '@bl/art';
import { type Actor, assistantSubs, createMatch, describe, manageMatch, type Match, PACE, type Ready, type Sheet, type Side, settingsOf, sameShape, shapeName, type TeamStats, TUNED } from '@bl/engine';
import { BallPath } from './ballpath.ts';
import { FRAME, type LiveNow, type Phase } from './protocol.ts';

export const LIVE = { /** engine steps worked out ahead: 8 match seconds */ ahead: 32, /** a key moment begins and ends this many steps from the shot */ before: 25, after: 23, halfTime: 45, timeouts: 2, timeout: 20, /** a chance this good is worth slowing down for */ chance: 0.07, /** a goal is shown again from two sides: steps before the strike and after the goal for each, and steps a second before, during and after the shot */ replay: { before: [7, 3], after: [6, 5], pace: 5.5, slow: 2.2 } };
/** where in a frame each of the four points of the ball's way is */
const BALL_AT = (k: number): number => (k === 3 ? 44 : FRAME.path + k * 3);
const STEPS = 4, code = (p: PoseName) => POSES.indexOf(p) + 1, SLOW = PACE.slow * STEPS, FASTEST = PACE.fastest * STEPS;
interface Facts { score: [number, number]; minute: number; half: 1 | 2; stats: [TeamStats, TeamStats]; on: LiveNow['on']; subs: [number, number]; events: number }
interface Goal { strike: number; at: number; scorer: number; side: Side; minute: number; shown?: boolean }
interface Replay { angle: number; /** the last angle it is shown from */ last: number; at: number; strike: number; goal: number; what: Goal }
interface Moment { from: number; to: number; shown?: boolean }

interface Change { minute: number; what: string }
interface Going { at: number; second: number; settle: number; what: string }

export class LiveMatch {
  readonly m: Match;
  /** `side` is the manager's, or the first manager's if two brothers meet. Everything a manager owns is kept for each side, and only ever told to him. */
  readonly ready: Ready; readonly side: Side;
  readonly sheets: [Sheet | undefined, Sheet | undefined] = [undefined, undefined];
  readonly timeouts: [number, number] = [LIVE.timeouts, LIVE.timeouts];
  readonly changes: [Change[], Change[]] = [[], []];
  /** One of several matches on one clock: day.ts stops and starts it, and a replay runs beside the match in place of stopping it */
  readonly shared: boolean;
  /** sides an assistant looks after: tired and injured men come off */
  readonly assist: [boolean, boolean] = [false, false];
  phase: Phase = 'play';
  left = 0; speed: 1 | 2 | 4 = 1;
  /** where the screens are, in engine steps */
  head = 0;
  #frames: Int16Array[] = [];
  #facts: Facts[] = [];
  #moments: Moment[] = [];
  #now: Moment | undefined;
  #goals: Goal[] = [];
  /** The clock waits while a goal is shown again, but the time comes off the two minutes of the half */
  replay: Replay | undefined;
  #breakAt = -1; #endAt = -1; #halfFrom = 0; #real = 0;
  #poses: { pose: number; from: number; until: number }[][] = Array.from({ length: 22 }, () => []);
  #path = new BallPath();
  #recs = 0; #evs = 0; #lastMoment: Match['mom'] = null;
  #going: [Going | undefined, Going | undefined] = [undefined, undefined];

  /** the AI managers' own notes on this match. The same match may be played at once elsewhere, from the same start. */
  readonly #minds: Ready['minds'];

  /** Without a sheet it is a match nobody manages, watched from the stands */
  constructor(ready: Ready, side: Side, sheet?: Sheet, shared = false) {
    this.shared = shared; this.#minds = structuredClone(ready.minds);
    this.ready = ready; this.side = side; if (sheet) this.join(side, sheet);
    this.m = createMatch({ home: ready.sheets[0], away: ready.sheets[1], seed: ready.seed }, TUNED);
    this.#keep();
    this.#pump();
  }
  /** A manager takes his side */
  join(side: Side, sheet: Sheet): void { this.sheets[side] = structuredClone(sheet); }
  /** what the players have been told, for the first manager */
  get sheet(): Sheet { return this.sheets[this.side]!; }
  get over(): boolean { return this.phase === 'full time'; }
  get frames(): number { return this.#frames.length; }
  /** the last step a screen may see */
  get visible(): number { return Math.min(this.#frames.length - 1, Math.ceil(this.head)); }
  /** what the clock has reached */
  get #seen(): Facts { return this.#facts[Math.min(this.#facts.length - 1, Math.floor(this.head / 4))]!; }
  get score(): [number, number] { const [h, a] = this.over ? this.m.score : this.#seen.score; return [h, a]; }
  get minute(): number { return this.over ? this.m.minute() : this.#seen.minute; }
  get half(): 1 | 2 { return this.#seen.half; }
  lastGoal(): { minute: number; scorer: string; side: Side } | undefined { const e = this.m.ev.slice(0, this.over ? undefined : this.#seen.events).findLast((x) => x.k === 'goal'); return e && { minute: e.m, scorer: e.n ?? '', side: e.t }; }
  frame(i: number): Int16Array { return this.#frames[i]!; }

  /** Moves the clock on by `dt` real seconds */
  advance(dt: number): void {
    if (this.phase === 'full time') return;
    if (this.shared) { if (this.replay) this.#again(this.replay, dt); if (this.phase !== 'play') return; }
    if (this.phase === 'timeout') { this.left -= dt; if (this.left <= 0) this.resume(); return; }
    if (this.phase === 'half-time') { this.left -= dt; if (this.left <= 0) this.resume(); return; }
    const t = dt * this.speed;
    this.#pump();
    if (this.replay && !this.shared) { this.#real += t; this.#again(this.replay, t); return; }
    const last = this.#frames.length - 1, next = this.#moments.find((x) => !x.shown && x.to > this.head);
    if (this.#now && this.head >= this.#now.to) {
      this.#now = undefined;
    }
    if (this.shared) {
      const goal = this.replay ? undefined : this.#goals.find((g) => !g.shown && this.head >= g.at + LIVE.replay.after[0]!);
      if (goal) { goal.shown = true; this.replay = this.#angle(goal, 0); }
    } else if (!this.#now) {
      // also a goal that went by in fast forward: that one needs it most
      const goal = this.#goals.find((g) => !g.shown && this.head >= g.at + LIVE.replay.after[0]!);
      if (goal) { goal.shown = true; const n = this.#repeats(goal); if (n) { this.replay = { ...this.#angle(goal, 0), last: n - 1 }; return; } }
    }
    if (!this.#now && next && this.head >= next.from) { next.shown = true; if (this.#canSlow(next)) this.#now = next; }
    this.#real += t;
    let to = this.head + (this.#now ? SLOW : this.#fast()) * t;
    if (!this.#now && next && !next.shown && to > next.from) to = next.from;
    this.head = Math.min(last, to);
    this.#pump();
    if (this.#breakAt >= 0 && this.head >= this.#breakAt) { this.phase = 'half-time'; this.left = LIVE.halfTime; this.#now = undefined; }
    else if (this.#endAt >= 0 && this.head >= this.#endAt) { this.phase = 'full time'; this.left = 0; this.#now = undefined; }
  }
  /** Somebody starts watching while the matches go on: this one catches up with `other`, which kicked off with it. As much of the half's two minutes is gone, so they reach the break together. */
  beside(other: LiveMatch): void {
    if (other.over) { this.finish(); return; }
    this.#to(other.half, other.#frames[Math.floor(other.head)]![47]! / 4, other.phase === 'half-time');
    this.#real = other.#real; this.speed = other.speed;
    if (other.phase !== 'play') { this.phase = other.phase; this.left = other.left; }
  }
  /** The same for one that kicked off at another time: straight to a minute, or into the break with `left` seconds to go */
  enter(minute: number, half: 1 | 2, left?: number): void {
    // the first minute is the one that begins with the kick-off
    this.#to(half, Math.max(0, minute - 1) * 60, left !== undefined);
    this.#real = (PACE.half * Math.max(0, minute - (half === 2 ? 45 : 0))) / 46;
    if (left !== undefined) { this.phase = 'half-time'; this.left = left; }
  }
  /** Works the match out up to a second of a half, or to the break. What went by is not shown again. */
  #to(half: 1 | 2, second: number, rest: boolean): void {
    if (half === 2 || rest) {
      this.#pump(true); this.head = this.#breakAt;
      if (half === 2) { this.phase = 'half-time'; this.resume(); }
    }
    if (!rest) while (this.#frames[this.head]![47]! / 4 < second) { this.#pump(); if (this.head >= this.#frames.length - 1) break; this.head++; }
    for (const g of this.#goals) if (g.at <= this.head) g.shown = true;
    for (const x of this.#moments) if (x.from <= this.head) x.shown = true;
  }
  /** steps left in this half. Exact once the engine has seen the end, and an estimate from this half's own rhythm before that. */
  #stepsLeft(): number {
    const end = this.#breakAt >= 0 ? this.#breakAt : this.#endAt;
    if (end >= 0) return end - this.head;
    const f = this.#frames[Math.floor(this.head)]!, second = f[47]! / 4, start = this.m.half === 1 ? 0 : 2700, seconds = second - start, steps = this.head - this.#halfFrom, rate = (steps / STEPS + 600 * 0.8) / (seconds + 600);
    return Math.max(8, (start + 2700 + 75 - second) * rate * STEPS);
  }
  /** a half can be full of chances, so some time is kept for goals */
  #canSlow(x: Moment): boolean { const goal = this.#goals.some((g) => g.at >= x.from && g.at <= x.to); if (!goal && this.#early((x.to - this.head) / SLOW) > 0.35) return false; const real = PACE.half - this.#real - (x.to - this.head) / SLOW; return real > PACE.spare && (this.#stepsLeft() - (x.to - this.head)) / real <= FASTEST; }
  #angle(what: Goal, angle: number): Replay { return { angle, last: 1, strike: what.strike, goal: what.at, what, at: Math.max(0, what.strike - LIVE.replay.before[angle]!) }; }
  #again(r: Replay, t: number): void {
    const { pace, slow, after } = LIVE.replay;
    r.at += t * (r.at > r.strike - 1.5 && r.at < r.goal + 1 ? slow : pace);
    if (r.at >= Math.min(this.head, r.goal + after[r.angle]!)) this.replay = r.angle >= r.last ? undefined : this.#angle(r.what, 1);
  }
  /** From two sides, from one, or not at all when the half is too full for it */
  #repeats(g: Goal): 0 | 1 | 2 {
    const { pace, slow, before, after } = LIVE.replay, takes = (a: number) => (before[a]! + after[a]! - 2.5) / pace + (g.at - g.strike + 2.5) / slow, fits = (t: number, early: number) => { const real = PACE.half - this.#real - t; return this.#early(t) < early && real > PACE.spare && this.#stepsLeft() / real <= FASTEST; };
    return fits(takes(0) + takes(1), 0.4) ? 2 : fits(takes(0), 1) ? 1 : 0;
  }
  /** how much more of the half's two minutes is gone than of its football, after `t` more seconds: 0 is even */
  #early(t: number): number { const played = this.#frames[Math.floor(this.head)]![47]! / 4 - (this.m.half === 1 ? 0 : 2700); return (this.#real + t) / PACE.half - played / 2775; }
  #fast(): number { return Math.max(SLOW, Math.min(FASTEST, this.#stepsLeft() / Math.max(0.05, PACE.half - this.#real))); }

  /** Lets the engine work ahead of the screens */
  #pump(far = false): void {
    const m = this.m;
    while (!m.over && this.#breakAt < 0 && (far || this.#frames.length - 1 < this.head + LIVE.ahead)) {
      m.step();
      if (m.brk) this.#breakAt = this.#frames.length;
      this.#keep();
      // counted as when a match is played at once, so that an AI match ends the same whether somebody watches it or not
      const n = this.#frames.length - 1;
      if (!m.brk && n % 240 === 0) for (const t of [0, 1] as const) {
        const mind = this.#minds[t];
        if (mind) manageMatch(mind, m, t); else if ((far || this.assist[t]) && n % 1200 === 0) { assistantSubs(m, t, this.ready.sheets[t].bench ?? []); const x = this.sheets[t]; if (x && m.subs[t]) this.sheets[t] = this.sheetOf(t, x); }
      }
      if (m.over) this.#endAt = this.#frames.length - 1;
    }
  }
  #keep(): void {
    const m = this.m, n = this.#frames.length, a = m.snap(), f = new Int16Array(FRAME.size);
    this.#watch(n);
    for (let i = 0; i < 47; i++) f[i] = Math.round(a[i]! * 100);
    // the ball as it is seen: three points on the way here, then where it is now
    const path = this.#path;
    path.step(m).forEach((q, k) => { const at = BALL_AT(k); for (const c of [0, 1, 2] as const) f[at + c] = Math.round(q[c] * 100); });
    for (const i of path.moved) { const [x, y] = path.man(m, i); f[i * 2] = Math.round(x * 100); f[i * 2 + 1] = Math.round(y * 100); }
    this.#meet(n);
    f[47] = Math.round(a[47]! * 4); f[48] = m.ball.own;
    for (let i = 0; i < 22; i++) { const list = this.#poses[i]!; while (list[0] && list[0].until <= n) list.shift(); const v = list.findLast((q) => q.from <= n && q.until > n)?.pose ?? 0; f[49 + (i >> 1)]! |= i % 2 ? v << 8 : v; }
    if (this.#swing && n - this.#swing.at <= SWING.end - SWING.strike) this.#swingIn(f, SWING.strike + n - this.#swing.at);
    // the keeper who faces a shot stands, dives and lies where the ball needs him
    const g = this.#path.keeper;
    if (g) {
      f[g.i * 2] = Math.round(g.x * 100); f[g.i * 2 + 1] = Math.round(g.y * 100);
      if (g.busy) this.#stand(f, g.i, g.dive ? 'dive' : 'catch');
      if (g.dive && g.q > 0) { f[FRAME.dive] = g.side * Math.max(1, Math.round(g.aim * 100)); f[FRAME.dive + 1] = Math.round(g.q * 100); f[FRAME.dive + 2] = g.i + 1; }
    }
    this.#frames.push(f);
    if (n % 4 === 0) this.#facts.push(this.#note());
  }
  /** The engine is a few seconds ahead of the screens. Once it is known who meets the ball, the steps nobody has seen yet are changed so that they do meet. */
  #meet(n: number): void {
    const path = this.#path, seen = this.visible, add = (g: number[] | Int16Array, i: number, v: number) => { g[i] = Math.round(g[i]! + v * 100); };
    if (path.bend) {
      const { points, after, d } = path.bend, last = n * 4 + after - 1, first = Math.max(last - points, (seen + 1) * 4 - 1), span = last - first;
      for (let g = Math.min(last - after, n * 4 - 1); g > first; g--) { const h = this.#frames[g >> 2]!, at = BALL_AT(g & 3); for (const c of [0, 1, 2] as const) add(h, at + c, (d[c] * (g - first)) / span); }
    }
    if (path.lunge) { const { i, dx, dy } = path.lunge; for (let b = 1; b < 4 && n - b > seen; b++) { const h = this.#frames[n - b]!; add(h, i * 2, dx * (1 - b / 4)); add(h, i * 2 + 1, dy * (1 - b / 4)); } }
    const k = path.kick;
    if (!k) return;
    if (k.at) {
      // his run-up, from wherever he was
      const from = Math.max(seen + 1, n - 6), h = this.#frames[from];
      if (h && from < n) {
        const x = h[k.i * 2]!, y = h[k.i * 2 + 1]!, spot = (j: number): [number, number] => { const u = Math.max(0, (j - from) / (n - from)); return [x + (k.at![0] * 100 - x) * u, y + (k.at![1] * 100 - y) * u]; };
        for (let j = from; j < n; j++) { const g = this.#frames[j]!, [px, py] = spot(j); g[k.i * 2] = Math.round(px); g[k.i * 2 + 1] = Math.round(py); }
        if (k.how === 'hands') { const t = touchAt('hands', k.angle); for (let g = Math.max(from, n - 4) * 4 + 3; g < n * 4 + 3; g++) { const own = g >> 2 === n, fr = own ? undefined : this.#frames[g >> 2]!, at = BALL_AT(g & 3), [px, py] = spot((g - 3) / 4); if (fr) { fr[at] = Math.round(px + t[0] * 100); fr[at + 1] = Math.round(py + t[1] * 100); fr[at + 2] = Math.round(t[2] * 100); } } }
      }
    }
    const pose = k.how === 'hands' ? 'throw' : k.how === 'head' ? 'header' : k.shot ? 'shoot' : 'kick';
    this.#swing = { i: k.i, angle: k.angle, at: n, pose };
    // he swings before he strikes
    for (let b = 1; b <= SWING.strike && n - b > seen; b++) this.#swingIn(this.#frames[n - b]!, SWING.strike - b);
  }
  #swing: { i: number; angle: number; at: number; pose: PoseName } | undefined;
  #swingIn(f: Int16Array, steps: number): void { const s = this.#swing!; f[FRAME.kick] = s.i + 1; f[FRAME.kick + 1] = Math.round(s.angle * 100); f[FRAME.kick + 2] = steps * 100; this.#stand(f, s.i, s.pose); }
  #stand(f: Int16Array, i: number, pose: PoseName): void { const at = 49 + (i >> 1); f[at] = i % 2 ? (f[at]! & 255) | (code(pose) << 8) : (f[at]! & ~255) | code(pose); }
  #note(): Facts {
    const m = this.m;
    return { score: [m.score[0], m.score[1]], minute: m.minute(), half: m.half, stats: [{ ...m.st[0] }, { ...m.st[1] }], subs: [m.subs[0], m.subs[1]], events: m.ev.length, on: m.P.map((p) => ({ id: p.q.id ?? 0, energy: Math.round(p.cond), yellow: p.yel > 0, off: p.off > 0, hurt: p.hurt > 0, rating: Math.round(p.rt * 10) / 10, goals: p.g })) };
  }
  /** Reads what just happened, to choose poses and to spot key moments */
  #watch(n: number): void {
    const m = this.m, set = (p: Actor | undefined, pose: PoseName, steps: number, wait = 0) => {
      if (!p) return;
      this.#poses[p.i]!.push({ pose: code(pose), from: n + wait, until: n + wait + steps });
    }, who = (t: Side, num?: number) => (num === undefined ? undefined : m.team(t).find((p) => p.num === num)), keeper = (t: Side) => m.P[t * 11];
    for (; this.#recs < m.rec.length; this.#recs++) {
      const e = m.rec[this.#recs]!, p = who(e.team, e.who);
      if (e.action === 'tackle') set(p, p?.q.t === 'hard' || e.seq % 4 === 0 ? 'slide' : 'tackle', 3);
      else if (e.action === 'foul') set(p, 'slide', 4);
    }
    const slow = () => { const last = this.#moments.at(-1); if (last && n - LIVE.before <= last.to) last.to = n + LIVE.after; else this.#moments.push({ from: Math.max(0, n - LIVE.before), to: n + LIVE.after }); };
    for (; this.#evs < m.ev.length; this.#evs++) {
      const e = m.ev[this.#evs]!;
      if (e.k === 'goal') {
        // the last kick was his, unless it went in off somebody
        const s = this.#swing, strike = s && n - s.at < 16 ? s.at : n - 4;
        this.#goals.push({ strike, at: n, scorer: m.P[e.i]?.q.id ?? 0, side: e.t, minute: e.m });
        for (const p of m.team(e.t)) if (p.role !== 'GK') { if (p.i === e.i) set(p, (['celebrate', 'knees', 'plane'] as const)[(p.q.id ?? 0) % 3]!, 16); else if (p.i % 3 === 0) set(p, 'celebrate', 14); else if (p.i % 3 === 1) set(p, 'fist', 10); }
        for (const p of m.team((1 - e.t) as Side)) if (p.i % 4 === 0) set(p, 'despair', 9, 6);
      }
      if ((e.k === 'wide' || e.k === 'post') && e.big) set(m.P[e.i], 'despair', 7, 2);
      if (e.k === 'save' && e.big) { set(keeper((1 - e.t) as Side), 'fist', 5, 7); set(m.P[e.i], 'despair', 6, 2); }
      if (e.k === 'inj') set(m.P[e.i], 'injured', 14);
      if (e.k === 'red' || e.k === 'pen') slow();
    }
    if (m.mom && m.mom !== this.#lastMoment && (m.mom.g > LIVE.chance || m.mom.res === 'goal' || m.mom.res === 'post')) slow();
    this.#lastMoment = m.mom;
  }

  /* ---- what the manager can do ---- */
  /** A sheet with the men who are on the pitch and on the bench now */
  sheetOf(side: Side, x: Sheet): Sheet { const xi = this.m.team(side).map((p) => p.q.id!), off = new Set(this.m.gone.map((p) => p.q.id)); return { ...x, xi, bench: x.bench.filter((id) => !xi.includes(id) && !off.has(id)) }; }
  /** The clock stops for somebody else's timeout */
  pause(left: number): void { if (this.phase === 'play') { this.phase = 'timeout'; this.left = left; } }
  resume(): void {
    if (this.replay && !this.shared) { this.replay = undefined; return; }
    if (this.phase === 'half-time') { this.#breakAt = -1; this.#halfFrom = this.#frames.length; this.head = this.#frames.length - 1; this.#real = 0; this.m.second(); this.phase = 'play'; this.#pump(); }
    else if (this.phase === 'timeout') this.phase = 'play';
    this.left = 0;
  }
  timeout(side = this.side): string | undefined {
    if (this.phase !== 'play') return 'The clock is not running';
    if (this.timeouts[side] <= 0) return 'You have used both timeouts';
    if (!this.shared) this.replay = undefined;
    this.timeouts[side]--; this.phase = 'timeout'; this.left = LIVE.timeout;
    this.changes[side].push({ minute: this.minute, what: 'Timeout' });
    return undefined;
  }
  /** How much of a change of plan has been seen on the pitch */
  #start(side: Side, what: string, settle: number): void { this.#going[side] = { at: this.#frames.length - 1, second: this.m.t, settle, what }; this.changes[side].push({ minute: this.m.minute(), what }); }
  /** The players keep their slots: only the two formations, roles, duties and instructions can change here */
  plan(x: Sheet, side = this.side): void {
    const was = this.sheets[side]!, form = sameShape(was, x).includes(false);
    // personal instructions belong to a slot, and reach whoever stands there now
    const asks = new Map(x.asks);
    this.m.team(side).forEach((p, i) => { p.q.ask = asks.get(i); });
    this.m.tactics(side, settingsOf(x));
    this.sheets[side] = { ...x, xi: this.m.team(side).map((p) => p.q.id!), bench: was.bench };
    this.#start(side, form ? `Shape: ${describe(x)}` : x.style !== was.style ? `Style: ${x.style}` : x.base !== was.base ? `Base: ${shapeName(x.base)}` : 'New instructions', form ? TUNED.settleShape : TUNED.settle);
  }
  swap(a: number, b: number, side = this.side): string | undefined {
    const P = this.m.team(side), i = P.findIndex((p) => p.q.id === a), j = P.findIndex((p) => p.q.id === b);
    if (i < 0 || j < 0 || i === j) return 'Pick two players on the pitch';
    if (i === 0 || j === 0) return 'The goalkeeper stays in goal';
    if (P[i]!.off || P[j]!.off) return 'He has been sent off';
    const names = `${P[i]!.n} and ${P[j]!.n} change places`;
    this.m.swap(side, i, j);
    this.sheets[side] = { ...this.sheets[side]!, xi: this.m.team(side).map((p) => p.q.id!) };
    this.#start(side, names, TUNED.settle);
    return undefined;
  }
  sub(off: number, on: number, side = this.side): string | undefined {
    const P = this.m.team(side), slot = P.findIndex((p) => p.q.id === off), q = this.ready.sheets[side].bench?.find((x) => x.id === on);
    if (slot < 0) return 'He is not on the pitch';
    if (!q || P.some((p) => p.q === q) || this.m.gone.some((p) => p.q === q)) return 'He is not on the bench';
    if (P[slot]!.off) return 'He has been sent off';
    if (!this.m.canSub(side)) return 'You have made all five substitutions';
    if ((q.pos === 'GK') !== (slot === 0) && !(slot === 0 && !this.ready.sheets[side].bench?.some((x) => x.pos === 'GK' && !P.some((p) => p.q === x) && !this.m.gone.some((p) => p.q === x)))) return slot === 0 ? 'Bring on a goalkeeper' : 'A goalkeeper can only play in goal';
    const name = P[slot]!.n;
    if (!this.m.sub(side, slot, q)) return 'That change is not possible now';
    this.sheets[side] = { ...this.sheets[side]!, xi: this.m.team(side).map((p) => p.q.id!), bench: this.sheets[side]!.bench.filter((x) => x !== on) };
    this.#start(side, `${q.n} on, ${name} off`, 0);
    return undefined;
  }
  /** Plays the rest at once. An assistant looks after tired and injured players. */
  finish(): void {
    if (this.over) return;
    if (this.phase === 'half-time') this.resume();
    this.#pump(true);
    if (this.#breakAt >= 0) { this.#breakAt = -1; this.m.second(); this.#pump(true); }
    this.head = this.#frames.length - 1; this.phase = 'full time'; this.left = 0; this.#now = undefined; this.replay = undefined;
  }
  /** What the manager of a side sees now, and nothing that only the other one knows. `seen` is how many events he already has. With null: what a spectator sees. */
  now(seen: number, side: Side | null = this.side): LiveNow & { events: LiveNow['events']; seen: number } {
    const f = this.over ? this.#note() : this.#facts[Math.min(this.#facts.length - 1, Math.floor(this.head / 4))]!, g = side === null ? undefined : this.#going[side], second = this.#frames[Math.floor(this.head)]![47]! / 4;
    let change: LiveNow['change'];
    if (g) { const waiting = this.head < g.at, settled = waiting ? 0 : g.settle ? Math.min(1, Math.max(0, second - g.second) / g.settle) : 1; change = { waiting, settled, what: g.what }; if (settled >= 1 && this.head > g.at + 240) this.#going[side!] = undefined; }
    return { home: this.ready.home, phase: this.phase, left: Math.max(0, Math.ceil(this.left)), minute: f.minute, clock: 0, half: f.half, score: f.score, moment: !!this.#now, ...(this.replay ? { replay: { angle: this.replay.angle, scorer: this.replay.what.scorer, side: this.replay.what.side, minute: this.replay.what.minute } } : {}), speed: this.speed, timeouts: side === null ? 0 : this.timeouts[side], stats: f.stats, on: f.on.map((p, i) => (side === (i < 11 ? 0 : 1) ? p : { ...p, energy: 0 })), subs: f.subs, change, others: [], sheet: side === null ? undefined : this.sheets[side], seen: f.events, events: this.m.ev.slice(seen, f.events).map((e) => ({ minute: e.m, side: e.t, kind: e.k, text: e.x, big: e.big === 1 })) };
  }
}
