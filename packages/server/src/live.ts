/** One match on the real clock. The engine works a few seconds ahead; screens only ever get what the clock has reached. Plan: Match Engine Model 6 and section 3.3. */
import { type PoseName, POSES, SWING, touchAt } from '@bl/art';
import { type Actor, assistantSubs, CALL_NAMES, type CallId, called, createMatch, type Held, noPlans, placesFor, PLAN_KEYS, type PlanLetter, type Plans, ruleNow, takenBack, describe, type Grade, GRADES, type Half, manageMatch, type Match, type MatchRecord, PACE, type Ready, type Sheet, type Side, settingsOf, sameShape, shapeName, type Tactics, type TeamStats, type Told, TUNED } from '@bl/engine';
import { BallPath } from './ballpath.ts';
import { moveOf } from './moves.ts';
import { markOf, toldOf, workingOf } from './working.ts';
import { Celebration, CHEER, cheerFor, OWN } from './celebration.ts';
import { type Cheer, CALLS, FOULS, FRAME, STRIKES, type Cue, type LiveEvent, type LiveNow, type LivePlans, type Mark, GOAL, type MatchReport, type PensNow, type Phase, type WorkingView } from './protocol.ts';
import { turned } from './ends.ts';

/** with this much technique a feint may be a show of skill */
const /** second at which each part of a match begins */ STARTS = [0, 2700, 5400, 6300, 7200], GIFTED = 59, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** A foul as it is seen, in steps and metres: from when he goes in on him, how long he holds a shirt before it is called, until when he is back in his place, and how far apart the two are when he hits him */
const CLASH = { comes: 6, held: 3, after: 8, reach: { slide: 0.95, trip: 0.64, hold: 0.62, shove: 0.45 } };
export const LIVE = { /** engine steps worked out ahead while a passage is shown: enough for a run-up or a swing to be made ready */ ahead: 42, /** the last seconds of a half are one passage, up to the whistle */ last: 34, /** and how many of them a screen gets, so that it can show even runs */ known: 6, /** a chance is shown at the speed of life from this many steps before the shot until this many after it */ before: 25, after: 23, /** it begins where the move did, but at most this many steps before the shot */ move: 64, /** an ordinary passage: steps it lasts at least and at most */ spell: [56, 120] as const, /** with fewer steps than this to the next passage the match just goes on */ near: 32, /** real seconds of a jump, and one more for this many steps */ leap: [1.6, 3] as const, further: 800, /** a change on its way makes a passage this much quicker at most */ hurry: 1.5, /** a manager's change reaches his players within about this many seconds */ word: 9, /** steps a ball that is out is still seen for, when the match then goes on somewhere else, and how much is seen after a corner or a free kick near goal */ out: 8, taken: 24, /** the last steps before a set piece is taken, which are seen at the speed of play */ runUp: 11, halfTime: 45, /** the break before extra time, in the middle of it, and before the shoot-out, where a manager looks at his takers */ rests: [30, 15, 40], /** in a shoot-out: steps before and after a kick that are seen at the speed of life */ spot: [14, 11], /** the teams come out, are introduced and take their places. The first second is for the screens, which build the ground. The rest is `LENGTH` in the client's walkout.ts. */ walkOut: 39, lead: 1, timeouts: 2, timeout: 20, /** a chance this good is worth slowing down for */ chance: 0.07, /** a goal is shown again from two sides: steps before the strike and after the goal for each, and steps a second before, during and after the shot */ /** how far ahead of its football a half may be for a longer celebration or a second replay, see #early. With more, a half with many goals has no time left for the last ones. */ early: 0.2, replay: { before: [7, 3], after: [6, 5], pace: 5.5, slow: 2.2 } };
/** where in a frame each of the four points of the ball's way is */
const gradeNumber = (g: Grade | undefined): number => (g ? GRADES.indexOf(g) + 1 : 0);
const BALL_AT = (k: number): number => (k === 3 ? 44 : FRAME.path + k * 3);
const STEPS = 4, code = (p: PoseName) => POSES.indexOf(p) + 1, SLOW = PACE.slow * STEPS, BUILD = PACE.build * STEPS, /** a celebration was made to be seen at this speed */ JOY = PACE.joy * STEPS;
interface Facts { score: [number, number]; minute: number; half: Half; stats: [TeamStats, TeamStats]; on: LiveNow['on']; subs: [number, number]; captains: [number, number]; events: number }
interface Goal {
  strike: number; at: number; scorer: number; side: Side; minute: number; cheer: Cheer;
  /** the last step of the celebration, once it is known, and the extra pictures that can follow it */ end?: number; more: Int16Array[];
  /** the step of the kick-off after it. None if the half ends first. */ kick?: number;
  /** who fetches the ball out of the net, when nobody celebrates */ fetches?: number;
  /** it has been shown again, or never will be */ shown?: boolean; /** the celebration is over */ done?: boolean; /** the manager has seen enough of it */ brief?: boolean;
}
/** metres a man keeps in front of a post, how far to each side of it, and over how many more metres he comes back to the line */
const ROUND = 1.05, AT = 0.6, EASE = 1;
/** How near the goal line a man may be seen, so many metres from the middle of the goal. Below zero is behind it. */
const clearOfGoal = (across: number): number => { const off = Math.abs(across - GOAL.half - 0.06), past = across - GOAL.half - 0.06 - AT - EASE; return past > 0 ? -past : ROUND * Math.min(1, Math.max(0, (AT + EASE - off) / EASE)); };
/** extra pictures of a celebration, while the match waits */
interface Party { at: number; length: number; /** how often the goal is shown again after it */ replays: number; what: Goal }
interface Replay { angle: number; /** the last angle it is shown from */ last: number; at: number; strike: number; goal: number; what: Goal }
/** A passage of play that is shown. The match jumps from one to the next. `worth`: 3 is always shown, 2 a chance, 1 any other shot, 0 a move or a kick-off. */
interface Moment { from: number; to: number; worth: number; /** steps of the shots in it */ shots: number[]; shown?: boolean }
/** metres from the ball that the other team keeps at a kick-off: the circle, and a little more */
const CIRCLE = 9.4;
/** The nearest place outside the circle in his own half */
const outside = (x: number, y: number, side: Side): [number, number] => {
  const dx = x - 52.5, dy = y - 34, far = Math.hypot(dx, dy); if (far >= CIRCLE) return [x, y];
  // somebody close to the ball steps straight back towards his own goal
  const back = side ? 1 : -1, ax = far < 3 ? back : dx / far, ay = far < 3 ? 0 : dy / far;
  return Math.sign(ax) === back ? [52.5 + ax * CIRCLE, 34 + ay * CIRCLE] : [52.5 + 0.3 * back, 34 + (Math.sign(ay) || 1) * CIRCLE];
};
/** One team's time on the ball: how far up the pitch it got */
interface Spell { from: number; to: number; reach: number }

interface Still { k: string; x: number; y: number; from: number; near: boolean; /** decided when the ball went out: there is time to show it */ shown?: boolean }
interface Change { minute: number; what: string }
interface Going { at: number; /** seconds until it should have reached them */ left: number; second: number; settle: number; what: string }

interface Kit extends Plans { call?: CallId; off: Held[]; /** he changed the plan himself: the rules stop for this match */ rested: boolean }
/** seconds until a shot has landed, for the numbers beside the match */
const SETTLED = 5;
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
  readonly autoSub: [boolean, boolean] = [false, false];
  /** playing alone: half-time lasts until he goes on, nothing runs out */
  unhurried = false;
  phase: Phase = 'play';
  left = 0; speed: 1 | 2 | 4 = 1; /** how long the teams take to come out, without the lead */ #walk = 0;
  /** where the screens are, in engine steps */
  head = 0;
  #frames: Int16Array[] = [];
  #facts: Facts[] = [];
  #moments: Moment[] = [];
  #now: Moment | undefined;
  /** what the teams did with the ball in this half */
  #spells: Spell[] = [];
  /** for every step: the ball is out of play since when, and for what. `near`: a chance may come of it. */
  #still: (Still | undefined)[] = [];
  /** The way to the next passage: over in a few seconds, however much football lies between */
  #leap: { from: number; to: number; at: number; length: number; next: Moment | undefined } | undefined;
  /** steps a second the clock runs at. It changes smoothly: one match, sometimes faster, sometimes slower. */
  #rate = 0;
  /** the step at which the side on the ball won it */
  #won = 0; #has: Side | undefined;
  #goals: Goal[] = [];
  /** who shot, and at which step */
  #strikes: { at: number; who: number }[] = [];
  /** The clock waits while a goal is shown again, but the time comes off the two minutes of the half */
  replay: Replay | undefined;
  /** a celebration that lasts longer than the match leaves for it. It comes off the half's two minutes like a replay. */
  party: Party | undefined;
  /** how often the clock has jumped to a kick-off */
  cuts = 0;
  #scene: { goal: Goal; run: Celebration } | undefined; #begins: { goal: Goal; i: number; own: PoseName } | undefined;
  /** from which step on the picture is turned round, and from which it is not: the teams change ends, and every penalty of a shoot-out is seen at the same goal */
  readonly #turns: { from: number; on: boolean }[] = [{ from: 0, on: false }];
  /** the first step of each penalty of a shoot-out. The clock jumps there from the step before. */
  readonly #spots: number[] = []; /** who takes each of them, and the step in which it was decided */ readonly #takers: NonNullable<PensNow['next']>[] = []; readonly #landed: number[] = [];
  #breakAt = -1; #endAt = -1; #halfFrom = 0; /** the kick-off of this half */ #opens = 0; #real = 0;
  #poses: { pose: number; from: number; until: number }[][] = Array.from({ length: 22 }, () => []);
  #path = new BallPath();
  /** what a graphic needs to know about each event, noted at the moment it happens: men change places later */
  /** his settings, one for each time he changed them */ #plans: [Tactics[], Tactics[]]; /** what each manager is told about a chance, and nobody else, for each event */ #marks: ([Mark?, Mark?] | undefined)[] = []; #credit: number | undefined;
  /** every event again, with the step in which it happens */ #cued: (Cue & { at: number })[] = []; #about: Partial<LiveEvent>[] = []; #shot: MatchRecord | undefined; /** its place in the record, until the match has said what became of it */ #struck: number | undefined; #cards: MatchRecord[] = []; /** the referee's last decision */ #call: { kind: number; man: number; from: number } | undefined; #subs: MatchRecord[] = [];
  #recs = 0; #evs = 0; #lastMoment: Match['mom'] = null;
  #going: [Going | undefined, Going | undefined] = [undefined, undefined];

  /** the AI managers' own notes on this match. The same match may be played at once elsewhere, from the same start. */
  readonly #minds: Ready['minds'];

  #captains: [number, number];
  /** Who wears the band. When he goes off, it goes to the best leader who is still on the pitch, and stays with him. */
  #captain(side: Side): number {
    const on = this.m.team(side).filter((p) => !p.off).map((p) => p.q.id!), l = this.ready.lineups[side];
    if (on.length && !on.includes(this.#captains[side])) this.#captains[side] = [...l.xi, ...l.bench].filter((p) => on.includes(p.id)).reduce((a, b) => (b.attributes.leadership > a.attributes.leadership ? b : a)).id;
    return this.#captains[side];
  }
  /** Without a sheet it is a match nobody manages, watched from the stands */
  constructor(ready: Ready, side: Side, sheet?: Sheet, shared = false) {
    this.shared = shared; this.#minds = structuredClone(ready.minds);
    this.#captains = [0, 1].map((t) => { const l = ready.lineups[t as Side]; return l.xi[l.captain]?.id ?? 0; }) as [number, number];
    this.#plans = [[ready.sheets[0].tac], [ready.sheets[1].tac]];
    this.ready = ready; this.side = side; if (sheet) this.join(side, sheet);
    this.m = createMatch({ home: ready.sheets[0], away: ready.sheets[1], seed: ready.seed, weather: ready.weather, ...(ready.knockout && { knockout: true }), ...(ready.neutral && { neutral: true }) }, TUNED);
    this.#keep();
    this.#now = { from: 0, to: LIVE.spell[0], worth: 0, shots: [] };
    this.#pump();
  }
  /** Before the first kick-off the teams come out. The match itself knows nothing of it. */
  comesOut(seconds: number = LIVE.walkOut): void { if (seconds > 0 && this.phase === 'play' && this.head === 0) { this.phase = 'walk-out'; this.left = seconds; this.#walk = seconds - LIVE.lead; } }
  /** A manager takes his side */
  join(side: Side, sheet: Sheet, plans: Plans = noPlans()): void { this.sheets[side] = structuredClone(sheet); this.#kit[side] = { ...structuredClone(plans), off: [], rested: false }; this.#letters[side] = [plans.on]; }
  /** his three plans, the quick call on top, and whether the rules rest because he changed the plan himself */
  readonly #kit: [Kit?, Kit?] = []; readonly #letters: [PlanLetter[], PlanLetter[]] = [['A'], ['A']];
  #name(side: Side, key: PlanLetter): string { return this.#kit[side]!.names[key] ?? `Plan ${key}`; }
  plansOf(side: Side): LivePlans | undefined {
    const k = this.#kit[side]; if (!k) return undefined;
    return { on: k.on, list: PLAN_KEYS.map((key) => { const x = key === k.on ? this.sheets[side] : k.others[key]; return { key, name: this.#name(side, key), ...(x && { shape: describe(x) }) }; }), ...(k.call && { call: k.call }), off: k.off, rules: k.rested ? 0 : k.rules.length };
  }
  /** Tells the men what counts now: his plan, with the quick call on top */
  #tell(side: Side, what: string, settle: number): void {
    const k = this.#kit[side]!, x = called(this.sheets[side]!, k.call, k.off), asks = new Map(x.asks), tac = settingsOf(x);
    // personal instructions belong to a slot, and reach whoever stands there now
    this.m.team(side).forEach((p, i) => { p.q.ask = asks.get(i); });
    this.m.tactics(side, tac); this.#plans[side].push(tac); this.#letters[side].push(k.on); this.#start(side, what, settle);
  }
  call(call: CallId | undefined, side = this.side): string | undefined {
    const k = this.#kit[side]!, was = k.call; if (this.over) return 'The match is over'; if (call === was) return undefined;
    k.call = call; k.off = []; this.#tell(side, call ? CALL_NAMES[call] : `${CALL_NAMES[was!]} is off`, TUNED.settle); return undefined;
  }
  /** Another of his plans. A quick call ends with it. The men on the pitch stay, each in the place that is his there. */
  use(key: PlanLetter, side = this.side, byRule = false): string | undefined {
    const k = this.#kit[side]!, now = this.sheets[side]!, next = k.others[key]; if (this.over) return 'The match is over'; if (key === k.on) return undefined; if (!next) return `Plan ${key} is empty`;
    if (!byRule) k.rested = true;
    const men = this.m.team(side), want = placesFor(next, men.map((p) => ({ id: p.q.id!, q: p.q })));
    for (let s = 1; s < 11; s++) { const j = this.m.team(side).findIndex((p) => p.q.id === want[s]); if (j > 0 && j !== s) this.m.swap(side, s, j); }
    const x = this.sheetOf(side, { ...next, bench: now.bench, /* who takes the penalties is not a matter of the plan */ ...(now.shootout && { shootout: now.shootout }) }), form = sameShape(now, x).includes(false); k.others[k.on] = now; delete k.others[key]; k.on = key; delete k.call; k.off = []; this.sheets[side] = x;
    this.#tell(side, `${this.#name(side, key)}${byRule ? ', by your rule' : ''}`, form ? TUNED.settleShape : TUNED.settle); return undefined;
  }
  /** "If we are losing after 75 minutes": each rule once, and none after he has changed the plan himself */
  #rule(side: Side): void {
    const k = this.#kit[side]; if (!k || k.rested || !k.rules.length || !this.sheets[side]) return;
    // the engine is a little ahead of the screens: a goal counts once he has seen it
    const seen = this.#facts[this.#facts.length - 1 - Math.ceil(LIVE.ahead / 4)], r = seen && ruleNow(k.rules, seen.minute, seen.score[side] - seen.score[side ? 0 : 1]); if (!r) return;
    k.rules = k.rules.filter((q) => q !== r); if (r.use !== k.on && k.others[r.use]) this.use(r.use, side, true);
  }
  /** what the players have been told, for the first manager */
  get sheet(): Sheet { return this.sheets[this.side]!; }
  get over(): boolean { return this.phase === 'full time'; }
  get frames(): number { return this.#frames.length; }
  /** The last step a screen may have. Some more than it shows: a man gets ready for a turn or a stop before it comes. */
  get visible(): number { const cut = this.#spots.find((n) => n > this.head) ?? Infinity; return Math.min(this.#frames.length - 1, Math.ceil(this.head) + LIVE.known, /* nobody gets ready for the next penalty while this one is on */ Math.max(Math.ceil(this.head), cut - 1)); }
  /** what the clock has reached */
  get #seen(): Facts { return this.#facts[Math.min(this.#facts.length - 1, Math.floor(this.head / 4))]!; }
  get score(): [number, number] { const [h, a] = this.over ? this.m.score : this.#seen.score; return [h, a]; }
  get minute(): number { return this.over ? this.m.minute() : this.#seen.minute; }
  get half(): Half { return this.#seen.half; }
  /** real seconds this part of the match lasts */
  get #long(): number { return this.m.half > 2 ? PACE.half / 3 : PACE.half; }
  /** how long the break is that has just begun */
  get rest(): number { return this.m.half === 1 ? LIVE.halfTime : LIVE.rests[this.m.half - 2] ?? 0; }
  lastGoal(): { minute: number; scorer: string; side: Side } | undefined { const e = this.m.ev.slice(0, this.over ? undefined : this.#seen.events).findLast((x) => x.k === 'goal'); return e && { minute: e.m, scorer: e.n ?? '', side: e.t }; }
  frame(i: number): Int16Array { this.#roundTheNet(i); return this.#frames[i]!; }
  /** the same step as a screen is to draw it: the teams change ends */
  shown(i: number): Int16Array { return this.#ends(this.frame(i), i); }
  #turned(at: number): boolean { return this.#turns.findLast((x) => x.from <= at)?.on ?? false; }
  #ends(f: Int16Array, at: number): Int16Array { return this.#turned(at) ? turned(f) : f; }
  /** The engine lets a man run after a ball over the goal line, and straight through the net. He is seen to go round the post with room for his body and arms, and behind the line only well clear of the side of the net. For show only. */
  #roundTheNet(n: number): void {
    const f = this.#frames[n]!, fetches = this.#goals.find((g) => g.fetches !== undefined && n > g.at && n <= (g.end ?? Infinity))?.fetches;
    const moved: number[] = [];
    for (let i = 0; i < 22; i++) {
      const x = f[i * 2]!, side = x < 5250, out = side ? x : 10500 - x, least = Math.round(clearOfGoal(Math.abs(f[i * 2 + 1]! / 100 - 34)) * 100);
      if (i !== fetches && out < least) { f[i * 2] = side ? least : 10500 - least; moved[i] = f[i * 2]! - x; }
    }
    // the two of a foul stay at each other: the other one comes along
    const by = f[FRAME.foul]! - 1, on = f[FRAME.foul + 1]! - 1, a = moved[by] ?? 0, b = moved[on] ?? 0;
    if (by >= 0 && (a || b)) { const d = Math.abs(a) > Math.abs(b) ? a : b; f[by * 2]! += d - a; f[on * 2]! += d - b; }
  }

  /** The match is on its way to the next passage, too fast to be followed */
  get skips(): boolean { const l = this.#leap; return !!l && l.at < l.length * 0.82; }
  /** Moves the clock on by `dt` real seconds */
  advance(dt: number): void {
    if (this.phase === 'full time') return;
    if (this.shared) { if (this.replay) this.#again(this.replay, dt); if (this.phase !== 'play') return; }
    if (this.phase === 'timeout') { this.left -= dt; if (this.left <= 0) this.resume(); return; }
    if (this.phase === 'half-time' && this.unhurried) return;
    if (this.phase === 'half-time' || this.phase === 'walk-out') { this.left -= dt; if (this.left <= 0) this.resume(); return; }
    const t = dt * this.speed;
    this.#pump();
    if (this.m.half === 5) { this.#spot(t, dt); return; }
    if (this.party) { this.#real += t; this.party.at += JOY * t; if (this.party.at >= this.party.length || this.speed > 1) this.#enough(this.party); return; }
    if (this.replay && !this.shared) { const { what } = this.replay; this.#real += t; this.#again(this.replay, t); if (!this.replay) this.#goOn(what); return; }
    if (this.shared) {
      const goal = this.replay ? undefined : this.#goals.find((g) => !g.shown && this.head >= Math.min(g.at + LIVE.replay.after[0]!, g.end ?? Infinity));
      if (goal) { goal.shown = true; this.replay = this.#angle(goal, 0); }
    }
    const goal = this.#goals.find((g) => !g.done && g.end !== undefined && this.head >= g.end);
    if (goal) { this.#after(goal); return; }
    this.#real += t;
    const cheer = this.#goals.find((g) => !g.done && this.head >= g.at);
    if (this.#now && !cheer) this.#waits(this.#now);
    if (this.#now && this.head >= this.#now.to && !cheer) this.#now = undefined;
    if (!this.#now && !this.#leap && !cheer) this.#seek();
    const l = this.#leap, pace = this.#hurry(t); let to: number;
    if (l) {
      // off at the speed of play, over everything in between, and back to that speed
      const over = Math.max(0, l.at + t - l.length); l.at = Math.min(l.length, l.at + t); const u = l.at / l.length, far = l.to - l.from, m = Math.min(far, BUILD * l.length);
      to = l.from + far * u * u * (3 - 2 * u) + m * (u * (1 - u) ** 2 - u * u * (1 - u));
      if (l.at >= l.length) { /* the rest of this moment is already the passage, or the clock would stand still for a blink */ to = l.to + BUILD * over; this.#leap = undefined; this.#now = l.next; }
      this.#rate = BUILD;
    } else {
      const shot = !!this.#now?.shots.some((n) => this.head > n - LIVE.before && this.head < n + LIVE.after), still = this.#still[Math.floor(this.head)], wish = (cheer && this.head > cheer.at + 3) || (still && still.k !== 'pen' && this.head > still.from + LIVE.out && this.#still[Math.floor(this.head) + LIVE.runUp] === still) ? JOY : shot ? Math.max(SLOW, Math.min(BUILD, pace)) : Math.max(BUILD, pace);
      this.#rate = this.#rate ? this.#rate + (wish - this.#rate) * Math.min(1, dt * 4) : wish; to = this.head + this.#rate * t;
    }
    // the clock stops where a celebration ends, to see what comes next
    if (cheer?.end !== undefined && to >= cheer.end) { this.head = cheer.end; return; }
    this.head = Math.min(this.#frames.length - 1, Math.max(this.head, to));
    this.#pump();
    if (this.#breakAt >= 0 && this.head >= this.#breakAt) { this.phase = 'half-time'; this.left = this.rest; this.#now = this.#leap = undefined; }
    else if (this.#endAt >= 0 && this.head >= this.#endAt) { this.phase = 'full time'; this.left = 0; this.#now = this.#leap = undefined; }
  }
  /** The shoot-out is seen from the first kick to the last. Only the way back to the middle and the next man's way to the ball are left out. */
  #spot(t: number, dt: number): void {
    const [before, after] = LIVE.spot, near = this.#strikes.some((x) => this.head > x.at - before! && this.head < x.at + after!), wish = near ? SLOW : BUILD, next = this.#spots.find((n) => n > this.head);
    this.#rate = this.#rate ? this.#rate + (wish - this.#rate) * Math.min(1, dt * 4) : wish;
    const to = this.head + this.#rate * t;
    if (next !== undefined && to >= next - 1) { if (this.head < next - 1) this.head = next - 1; else { this.head = next; this.cuts++; } this.#pump(); return; }
    this.head = Math.min(this.#frames.length - 1, to); this.#pump();
    if (this.#endAt >= 0 && this.head >= this.#endAt) { this.phase = 'full time'; this.left = 0; }
  }
  /** The ball is out while a passage is on. A corner or a free kick near goal is seen until it has been taken, if there is time. For anything else nobody waits, unless the passage goes on after it. */
  #waits(x: Moment): void {
    const d = this.#still[Math.floor(this.head)];
    if (!d || d.k === 'kick' || d.from < x.from) return;
    // a half that is late has no time for it, and then moves on at once
    d.shown ??= d.near && this.#early(0) < 0.05 && this.#long - this.#real > 25;
    if (d.shown) x.to = Math.max(x.to, this.head + LIVE.taken);
    else if (this.head > d.from + LIVE.out && !x.shots.some((n) => n > this.head) && this.#breakAt < 0 && this.#endAt < 0) x.to = Math.min(x.to, this.head);
  }
  /** While a change is on its way a passage is shown a little quicker */
  #hurry(t: number): number {
    let need = 0;
    for (const g of this.#going) if (g && this.head < g.at) { g.left -= t; need = Math.max(need, (g.at - this.head) / Math.max(0.3, g.left)); }
    return Math.min(BUILD * LIVE.hurry, need);
  }
  /** What is shown next. The engine works ahead until something is worth it: a chance, or, when the clock has time for it, a whole move from winning the ball to losing it. */
  #seek(): void {
    const at = this.head, waits = this.#going.some((g) => g && at < g.at);
    for (;;) {
      const n = this.#frames.length - 1, over = this.#breakAt >= 0 ? this.#breakAt : this.#endAt, left = this.#long - LIVE.leap[0] - this.#real;
      const next = this.#moments.find((x) => !x.shown && x.to > at + 8 && this.#wants(x));
      if (next) {
        // a chance just before the whistle is part of the last passage, which begins as early as there is time for, or the half would be over too soon
        if (over < 0 && left < LIVE.last && this.#played(Math.min(n, Math.round(next.to))) > 0.94) { this.#pump(true, false); continue; }
        const start = over >= 0 && over - next.to < LIVE.spell[0] && left < LIVE.last ? Math.max(at, Math.round(over - left * BUILD)) : next.from;
        if (start < next.from) next.from = start;
        this.#go(next); return;
      }
      // the last passage of the half ends with the whistle, and lasts as long as there is time
      if (over >= 0 && (left < LIVE.last || over - at < LIVE.spell[1])) { this.#go({ from: Math.max(at, Math.round(over - clamp(left, 2, LIVE.last) * BUILD)), to: over, worth: 0, shots: [] }); return; }
      const early = this.#played(n) - (this.#real + LIVE.leap[1]) / (this.#long - 14);
      if (left >= LIVE.last && ((early > 0 && !waits) || over >= 0)) {
        const move = this.#move(at, n);
        if (move) { this.#go(move); return; }
        if (over >= 0) { this.#go({ from: Math.max(at, over - LIVE.spell[1]), to: over, worth: 0, shots: [] }); return; }
      }
      const until = n + 40; while (this.#frames.length <= until && this.#breakAt < 0 && this.#endAt < 0) this.#work();
    }
  }
  /** A goal is always shown, a chance unless the half is already full, and any other shot when there is time */
  #wants(x: Moment): boolean {
    if (x.worth > 2) return true;
    const late = this.#early(0), cost = (x.to - Math.max(x.from, this.head)) / BUILD + LIVE.leap[1];
    return this.#long - this.#real - cost > PACE.spare && late < (x.worth > 1 ? 0.2 : 0.05);
  }
  /** The best move among those that are over: the one that got furthest up the pitch, with what came after it if it was short */
  #move(at: number, n: number): Moment | undefined {
    const [least, most] = LIVE.spell, list = this.#spells; let best = -1, move: Moment | undefined;
    for (const [i, s] of list.entries()) {
      if (s.from < at + LIVE.near) continue;
      let to = s.to; for (let j = i + 1; to - s.from < least && list[j]; j++) to = list[j]!.to;
      if (to + 6 > n || to - s.from < least * 0.7) continue;
      const from = Math.max(s.from - 4, to - most), score = s.reach / 105 + Math.min(1, (s.to - s.from) / 60) * 0.5;
      if (score > best) { best = score; move = { from, to: to + 6, worth: 0, shots: [] }; }
    }
    return move;
  }
  #go(x: Moment): void {
    x.shown = true; const far = x.from - this.head;
    if (far < LIVE.near) { this.#now = x; return; }
    this.#leap = { from: this.head, to: x.from, at: 0, length: Math.min(LIVE.leap[1], LIVE.leap[0] + far / LIVE.further), next: x };
  }
  /** A celebration has used the time the match leaves for it. Then more of it if there is room, then the goal again, then the kick-off. */
  #after(g: Goal): void {
    g.done = true;
    // a goal is shown again before a celebration gets longer
    const n = this.shared || g.shown ? 0 : this.#repeats(g), length = g.brief || this.speed > 1 || !this.#now ? 0 : this.#room(g, n);
    if (length) { this.party = { at: 0, length, replays: n, what: g }; return; }
    this.#show(g, n);
  }
  /** How many extra pictures the half has room for, by the rule that decides about replays */
  #room(g: Goal, replays: number): number {
    for (const part of [1, 0.75, 0.5]) { const k = Math.min(g.more.length, Math.round(CHEER.extra * part)); if (k >= CHEER.extra / 2 && this.#fits(k / JOY + this.#takes(g, replays), LIVE.early)) return k; }
    return 0;
  }
  #enough({ what, replays }: Party): void { this.party = undefined; this.#show(what, replays); }
  #show(g: Goal, replays: number): void {
    if (replays) { g.shown = true; this.replay = { ...this.#angle(g, 0), last: replays - 1 }; return; }
    if (!this.shared) g.shown = true;
    this.#goOn(g);
  }
  /** Straight to the kick-off: nobody is seen walking back, or jumping to his place */
  #goOn(g: Goal): void { if (g.kick !== undefined && this.head < g.kick) { this.head = Math.min(g.kick, this.#frames.length - 1); this.cuts++; this.#leap = undefined; this.#now = { from: g.kick, to: g.kick + LIVE.near / 2, worth: 0, shots: [] }; this.#pump(); } }
  /** The goal that is being celebrated now */
  get #cheering(): Goal | undefined { return this.party?.what ?? (this.replay && !this.shared ? undefined : this.#goals.find((g) => !g.done && this.head >= g.at)); }
  /** Every goal so far with its celebration, also those the clock has not reached: for tests and for the try-out page, never for a screen */
  get goals(): readonly Readonly<Goal>[] { return this.#goals; }
  /** Extra pictures of the celebration that runs now */
  get extra(): Int16Array[] { const p = this.party; return p ? p.what.more.slice(0, p.length).map((f) => this.#ends(f, p.what.at)) : []; }
  /** Somebody starts watching while the matches go on: this one catches up with `other`, which kicked off with it. As much of the half's two minutes is gone, so they reach the break together. */
  beside(other: LiveMatch): void {
    if (other.over) { this.finish(); return; }
    this.#to(other.half, other.#frames[Math.floor(other.head)]![47]! / 4, other.phase === 'half-time');
    // it was over after 90 minutes, or before the last penalty of the other one
    if (this.over) return;
    this.#real = other.#real; this.speed = other.speed;
    if (other.phase !== 'play') { this.phase = other.phase; this.left = other.left; this.#walk = other.#walk; }
  }
  /** The same for one that kicked off at another time: straight to a minute, or into the break with `left` seconds to go */
  enter(minute: number, half: Half, left?: number): void {
    // the first minute is the one that begins with the kick-off
    this.#to(half, Math.max(0, minute - 1) * 60, left !== undefined);
    if (this.over) return;
    this.#real = this.#long * Math.min(1, Math.max(0, minute - STARTS[half - 1]! / 60) / (half > 2 ? 16 : 46));
    if (left !== undefined) { this.phase = 'half-time'; this.left = left; }
  }
  /** Works the match out up to a second of a half, or to the break. What went by is not shown again. */
  #to(half: Half, second: number, rest: boolean): void {
    while (this.m.half < half || rest) {
      this.#pump(true); if (this.#breakAt < 0) { this.finish(); return; }
      this.head = this.#breakAt; if (this.m.half === half) break;
      this.phase = 'half-time'; this.resume();
    }
    if (!rest && half < 5) while (this.#frames[this.head]![47]! / 4 < second || /* the minute is noted once a second */ this.head % 4) { this.#pump(); if (this.head >= this.#frames.length - 1) break; this.head++; }
    for (const g of this.#goals) if (g.at <= this.head) g.shown = g.done = true;
    for (const x of this.#moments) if (x.from <= this.head) x.shown = true;
    this.#now = this.#leap = undefined;
  }
  #angle(what: Goal, angle: number): Replay { return { angle, last: 1, strike: what.strike, goal: what.at, what, at: Math.max(0, what.strike - LIVE.replay.before[angle]!) }; }
  #again(r: Replay, t: number): void {
    const { pace, slow, after } = LIVE.replay;
    r.at += t * (r.at > r.strike - 1.5 && r.at < r.goal + 1 ? slow : pace);
    if (r.at >= Math.min(this.head, r.goal + after[r.angle]!)) this.replay = r.angle >= r.last ? undefined : this.#angle(r.what, 1);
  }
  /** From two sides, from one, or not at all when the half is too full for it */
  #repeats(g: Goal): 0 | 1 | 2 {
    return this.#fits(this.#takes(g, 2), LIVE.early) ? 2 : this.#fits(this.#takes(g, 1), 1) ? 1 : 0;
  }
  /** real seconds for a number of replays */
  #takes(g: Goal, replays: number): number { const { pace, slow, before, after } = LIVE.replay; let t = 0; for (let a = 0; a < replays; a++) t += (before[a]! + after[a]! - 2.5) / pace + (g.at - g.strike + 2.5) / slow; return t; }
  /** Is there room for `t` seconds without football? */
  #fits(t: number, early: number): boolean { return this.#early(t) < early && this.#long - this.#real - t > PACE.spare; }
  /** how much of this half's football is over at a step */
  #played(n: number): number { return (this.#frames[n]![47]! / 4 - STARTS[this.m.half - 1]!) / (this.m.half > 2 ? 960 : 2775); }
  /** how much more of the half's real time is gone than of its football, after `t` more seconds: 0 is even */
  #early(t: number): number { return (this.#real + t) / this.#long - this.#played(Math.floor(this.head)); }

  /** Lets the engine work ahead of the screens */
  /** `alone`: nobody looks after the teams while the rest is played, so the assistants do */
  #pump(far = false, alone = far): void {
    const m = this.m;
    while (!m.over && this.#breakAt < 0 && (far || this.#frames.length - 1 < this.head + LIVE.ahead)) this.#work(alone);
  }
  /** One step of the engine */
  #work(alone = false): void {
    const m = this.m;
    m.step();
    if (m.brk) this.#breakAt = this.#frames.length;
    this.#keep();
    // counted as when a match is played at once, so that an AI match ends the same whether somebody watches it or not
    const n = this.#frames.length - 1;
    if (!m.brk && !m.over && n % 40 === 0) { this.#rule(0); this.#rule(1); }
    if (!m.brk && n % 240 === 0) for (const t of [0, 1] as const) {
      const mind = this.#minds[t];
      if (mind) manageMatch(mind, m, t); else if ((alone || this.assist[t] || this.autoSub[t]) && n % 1200 === 0) { assistantSubs(m, t, this.ready.sheets[t].bench ?? []); const x = this.sheets[t]; if (x && m.subs[t]) this.sheets[t] = this.sheetOf(t, x); }
    }
    if (m.over) this.#endAt = this.#frames.length - 1;
    // the whistle comes before the kick-off
    if ((m.brk || m.over) && this.#scene) this.#curtain();
  }
  #keep(): void {
    const m = this.m, n = this.#frames.length, a = m.snap(), f = new Int16Array(FRAME.size);
    if (m.pens && m.half === 5 && m.pens.n > this.#spots.length) { const D = m.stopped()!; this.#spots.push(n); this.#takers.push({ side: D.t, player: m.P[D.tk!]!.q.id! }); this.#turns.push({ from: n, on: D.t === 1 }); }
    if (m.pens && m.pens.kicks.length > this.#landed.length) this.#landed.push(n);
    this.#watch(n);
    const o = m.stopped(), since = this.#still[n - 1];
    this.#still[n] = !o ? undefined : since?.k === o.k && since.x === o.x && since.y === o.y ? since : { k: o.k, x: o.x, y: o.y, from: n, near: o.k === 'corner' || o.k === 'pen' || (o.k === 'free' && (o.t ? 105 - o.x : o.x) > 72) || !!o.box };
    const last = this.#goals.at(-1);
    if (last && last.kick === undefined && n > last.at && n > this.#halfFrom && last.at >= this.#halfFrom && !m.stopped()) last.kick = n;
    if (this.#opens < this.#halfFrom && n > this.#halfFrom && !m.stopped()) this.#opens = n;
    for (let i = 0; i < 47; i++) f[i] = Math.round(a[i]! * 100);
    // the ball as it is seen: three points on the way here, then where it is now
    const path = this.#path;
    path.step(m).forEach((q, k) => { const at = BALL_AT(k); for (const c of [0, 1, 2] as const) f[at + c] = Math.round(q[c] * 100); });
    for (const i of new Set([...path.moved, ...path.beside])) { const [x, y] = path.man(m, i); f[i * 2] = Math.round(x * 100); f[i * 2 + 1] = Math.round(y * 100); }
    this.#lineUp(n, f);
    this.#meet(n, f);
    f[47] = Math.round(a[47]! * 4); f[48] = m.ball.own;
    for (let i = 0; i < 22; i++) { const list = this.#poses[i]!; while (list[0] && list[0].until <= n) list.shift(); const v = list.findLast((q) => q.from <= n && q.until > n)?.pose ?? 0; f[49 + (i >> 1)]! |= i % 2 ? v << 8 : v; }
    const call = this.#call; if (call && n - call.from < 4) { f[FRAME.call] = call.kind; f[FRAME.call + 1] = call.man + 1; }
    if (this.#swing && n - this.#swing.at <= SWING.end - SWING.strike) this.#swingIn(f, SWING.strike + n - this.#swing.at);
    // the keeper who faces a shot stands, dives and lies where the ball needs him
    const g = this.#path.keeper;
    if (g) {
      f[g.i * 2] = Math.round(g.x * 100); f[g.i * 2 + 1] = Math.round(g.y * 100);
      if (g.busy) this.#stand(f, g.i, g.dive ? 'dive' : 'catch');
      if (g.dive && g.q > 0) { f[FRAME.dive] = g.side * Math.max(1, Math.round(g.aim * 100)); f[FRAME.dive + 1] = Math.round(g.q * 100); f[FRAME.dive + 2] = g.i + 1; }
    }
    for (let i = 0; i < 22; i++) { const g = m.glance(i); if (g) f[FRAME.glance + (i >> 3)]! |= (g > 0 ? 1 : 2) << ((i & 7) * 2); }
    if (m.touch !== this.#touch) { this.#touch = m.touch; if (m.touch && m.touch.i === m.ball.own) f[FRAME.clean]! |= gradeNumber(m.touch.clean) << 2; }
    if (m.atBack !== this.#atBack) { this.#atBack = m.atBack; if (m.atBack && m.atBack.i === m.ball.own) f[FRAME.clean]! |= (m.atBack.how === 'through' ? 3 : m.atBack.how === 'turns' ? 2 : 1) << 11; }
    if (this.#tackle && n <= this.#tackle.until) f[FRAME.clean] = (f[FRAME.clean]! & 6159) | this.#tackle.went;
    const c = this.#met;
    if (c && n <= c.until && f[FRAME.kick] !== c.i + 1) this.#catches(f);
    const x = this.#scene;
    if (x && n > x.goal.at) { const s = this.#swing, k = s && n - s.at <= SWING.end - SWING.strike ? s.i : -1; x.run.next(f, k); }
    this.#frames.push(f);
    this.#clashes(n);
    this.#past(n);
    const D = m.stopped(), has = m.ball.own >= 0 ? m.P[m.ball.own]!.t : D?.t, spell = this.#spells.at(-1);
    if (has !== undefined && has !== this.#has) { this.#has = has; this.#won = n; this.#spells.push({ from: n, to: n, reach: 0 }); }
    else if (spell && this.#has !== undefined) { spell.to = n; spell.reach = Math.max(spell.reach, this.#has ? 105 - m.ball.x : m.ball.x); }
    if (x && x.run.step >= x.run.steps) this.#curtain();
    const b = this.#begins;
    if (b) { this.#begins = undefined; this.#scene = { goal: b.goal, run: new Celebration(b.goal.cheer, b.i, m.team(b.goal.side).filter((p) => p.role !== 'GK' && !p.off && !p.hurt).map((p) => p.i), f, b.own) }; }
    if (n % 4 === 0) this.#facts.push(this.#note());
  }
  /** where men are seen while they are not yet where the engine has them, and for how many steps they have been running */
  #away = new Map<number, [number, number, number]>();
  /** the last kick-off: its step, who has to keep away from the ball, and the step in which it was kicked */
  #kick: { at: number; side: Side; free?: number } | undefined;
  /** At a kick-off the engine puts whoever is still upfield on the halfway line, all in a row, and a striker of the other team next to the ball. They are seen in their places and outside the circle instead. Once the ball is kicked they run to where the engine has them. */
  #lineUp(n: number, f: Int16Array): void {
    const m = this.m, away = this.#away, last = this.#goals.at(-1), goal = last?.kick === n;
    if (goal || n === this.#opens) { away.clear(); this.#kick = { at: n, side: goal ? last!.side : m.half % 2 ? 1 : 0 }; }
    const k = this.#kick;
    // only the first one is seen before the whistle: the others begin with the kick
    if (!k || (m.stopped() && (k.at > 0 || k.free !== undefined))) { away.clear(); this.#kick = undefined; return; }
    if (goal) for (const p of m.team(k.side)) if (p.role !== 'GK' && !p.off) { const s = p.sides[0], x = Math.min(50.5, s.hu * 105 * 0.72), y = 34 + (s.hv - 0.5) * 60; away.set(p.i, [...outside(p.t ? 105 - x : x, p.t ? 68 - y : y, p.t), 0]); }
    if (k.free === undefined && Math.hypot(m.ball.x - 52.5, m.ball.y - 34) > 0.3) k.free = n;
    const held = k.free === undefined;
    if (held) for (const p of m.team(k.side)) if (!p.off && !away.has(p.i)) {
      const x = f[p.i * 2]! / 100, y = f[p.i * 2 + 1]! / 100;
      if (Math.hypot(x - 52.5, y - 34) < CIRCLE) { const was = n > k.at ? this.#frames[n - 1]! : undefined; away.set(p.i, was ? [was[p.i * 2]! / 100, was[p.i * 2 + 1]! / 100, 0] : [...outside(x, y, p.t), 0]); }
    }
    for (const [i, was] of away) {
      const x = f[i * 2]! / 100, y = f[i * 2 + 1]! / 100, [tx, ty] = held ? outside(x, y, m.player(i).t) : [x, y], dx = tx - was[0], dy = ty - was[1], far = Math.hypot(dx, dy), by = n > k.at ? Math.min(/* whoever keeps running is never caught up with at 1.7 */ was[2] > 12 ? 2.3 : 1.7, 0.4 + ++was[2] * 0.15) : 0;
      if (m.player(i).off || (far <= by && tx === x && ty === y)) { away.delete(i); continue; }
      if (!held && (Math.hypot(m.ball.x - x, m.ball.y - y) < 2.5 && n - k.free! > 8 || m.ball.own === i || /* a lunge of his from before the break lasts five steps, and does not count */ (n - k.at > 5 && this.#path.moved.includes(i)))) {
        // the ball comes to him: he was on his way there in the steps nobody has seen yet
        const first = Math.max(k.free! - 1, this.visible); let from = Math.max(first, n - Math.ceil(far / 1.2) - 1);
        // he sets off so early that he never has to run faster than a man can
        while (from > first && Math.hypot(x - this.#frames[from]![i * 2]! / 100, y - this.#frames[from]![i * 2 + 1]! / 100) > 2.2 * (n - from)) from--;
        // even that can be too far. As long as nobody has seen this kick-off, he waits for it nearer, but in his own half and out of the circle
        const h0 = this.#frames[from]!, ax = h0[i * 2]! / 100, ay = h0[i * 2 + 1]! / 100, whole = Math.hypot(x - ax, y - ay), less = whole - 2.2 * (n - from);
        if (less > 0 && k.at > this.visible) {
          const nx = ax + ((x - ax) * less) / whole, [sx, sy] = outside(m.player(i).t ? Math.max(53, nx) : Math.min(52, nx), ay + ((y - ay) * less) / whole, m.player(i).t);
          for (let j = k.at; j <= from; j++) { const g = this.#frames[j]!; g[i * 2] = Math.round(g[i * 2]! + (sx - ax) * 100); g[i * 2 + 1] = Math.round(g[i * 2 + 1]! + (sy - ay) * 100); }
        }
        for (let j = from + 1; j < n; j++) { const g = this.#frames[j]!, u = (j - from) / (n - from), h = this.#frames[from]!; g[i * 2] = Math.round(h[i * 2]! + (x * 100 - h[i * 2]!) * u); g[i * 2 + 1] = Math.round(h[i * 2 + 1]! + (y * 100 - h[i * 2 + 1]!) * u); }
        away.delete(i); continue;
      }
      if (far <= by) { was[0] = tx; was[1] = ty; was[2] = 0; } else { was[0] += (dx / far) * by; was[1] += (dy / far) * by; }
      if (held) [was[0], was[1]] = outside(was[0], was[1], m.player(i).t);
      f[i * 2] = Math.round(was[0] * 100); f[i * 2 + 1] = Math.round(was[1] * 100);
    }
  }
  /** The match leaves no more time for this celebration. What could still come is made ready. */
  #curtain(): void { const { goal, run } = this.#scene!; this.#scene = undefined; goal.end = this.#frames.length - 1; if (goal.cheer !== 'none') for (let k = 0; k < CHEER.extra; k++) goal.more.push(run.more()); }
  /** The engine is a few seconds ahead of the screens. Once it is known who meets the ball, the steps nobody has seen yet are changed so that they do meet. */
  #meet(n: number, f: Int16Array): void {
    const path = this.#path, kick = this.#goals.at(-1)?.kick ?? 0, seen = Math.max(this.visible, kick < n ? kick - 1 : 0), add = (g: number[] | Int16Array, i: number, v: number) => { g[i] = Math.round(g[i]! + v * 100); };
    if (path.bend) {
      const { points, after, d } = path.bend, last = n * 4 + after - 1, first = Math.max(last - points, (seen + 1) * 4 - 1), span = last - first;
      for (let g = Math.min(last - after, n * 4 - 1); g > first; g--) { const h = this.#frames[g >> 2]!, at = BALL_AT(g & 3); for (const c of [0, 1, 2] as const) add(h, at + c, (d[c] * (g - first)) / span); }
    }
    if (path.way) {
      // it was touched, and only now it is known where it was going: its whole way there is one flight, with its bounces, until it rolls to him
      const { after, points } = path.way, start = n * 4 + after - 1 - points.length, first = Math.max(start, (seen + 1) * 4 - 1), h = this.#frames[first >> 2], old = points[first - start - 1], by = first > start && h && old ? [0, 1, 2].map((c) => h[BALL_AT(first & 3) + c]! / 100 - old[c]!) : [0, 0, 0], span = start + points.length - first;
      for (let g = first + 1; g <= start + points.length; g++) { const k = g >> 2 === n ? f : this.#frames[g >> 2], q = points[g - start - 1]!, w = 1 - (g - first) / span; if (k) for (const c of [0, 1, 2] as const) k[BALL_AT(g & 3) + c] = Math.round((q[c] + by[c]! * w) * 100); }
    }
    if (path.push) {
      // from one touch of a dribbler to the next the ball rolls by itself, in a straight line and slower and slower
      const { points, after, to, ends, way, feet } = path.push, last = n * 4 + 3 - after, start = last - points, first = Math.max(start, (seen + 1) * 4 - 1), frame = (g: number) => (g >> 2 === n ? f : this.#frames[g >> 2]), h = frame(first), span = last - first;
      if (h && span > 0) {
        const at = BALL_AT(first & 3), x = h[at]! / 100, y = h[at + 1]! / 100, gone = first > start ? way[first - start - 1]! : 0;
        for (let g = first + 1; g <= last; g++) { const k = frame(g)!, q = BALL_AT(g & 3), w = (way[g - start - 1]! - gone) / Math.max(1e-6, 1 - gone); k[q] = Math.round((x + (to[0] - x) * w) * 100); k[q + 1] = Math.round((y + (to[1] - y) * w) * 100); }
        // a touch it had on the way was none
        for (let j = (first >> 2) + 1; j <= last >> 2; j++) { const k = frame(j * 4)!, p = Math.abs(k[FRAME.push]!); if (p && j * 4 + p - 1 > first && j * 4 + p - 1 < last) k[FRAME.push] = 0; }
        // the feet on the screen meet it there
        if (first === start && !h[FRAME.push]) h[FRAME.push] = feet[0] * ((first & 3) + 1); if (ends) frame(last)![FRAME.push] = feet[1] * ((last & 3) + 1);
      }
    }
    if (path.room) {
      const { i, dx, dy, steps } = path.room;
      for (let b = 1; b < steps + 3 && n - b > seen; b++) { const h = this.#frames[n - b]!, w = b <= steps ? 1 : 1 - (b - steps) / 3; add(h, i * 2, dx * w); add(h, i * 2 + 1, dy * w); }
    }
    if (path.lunge) {
      const { i, dx, dy, knocks, wins } = path.lunge;
      for (let b = 1; b < 4 && n - b > seen; b++) { const h = this.#frames[n - b]!, w = knocks ? (4 - b) / 3 : 1 - b / 4; add(h, i * 2, dx * w); add(h, i * 2 + 1, dy * w); }
      // his leg is on its way before the ball leaves, unless he is doing something else
      if (wins) {
        const now = this.#poses[i]!.findLast((q) => q.from <= n && q.until > n)?.pose, pose = now === code('slide') ? 'slide' : 'tackle', h = this.#frames[n - 1];
        if (now === undefined) this.#poses[i]!.push({ pose: code('tackle'), from: n, until: n + 2 });
        // the recordings of a tackle begin a step before the foot is at the ball
        if (h && n - 1 > seen && ((h[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255) === 0 && h[FRAME.kick] !== i + 1) this.#stand(h, i, pose);
      }
      if (knocks) {
        const busy = (g: Int16Array) => ((g[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255) > 0 || g[FRAME.kick] === i + 1, now = this.#poses[i]!.findLast((q) => q.from <= n && q.until > n)?.pose, pose = now === code('slide') ? 'slide' : 'tackle';
        if (now === undefined) this.#poses[i]!.push({ pose: code('tackle'), from: n, until: n + 3 });
        for (let b = 1; b < 3 && n - b > seen && !busy(this.#frames[n - b]!); b++) this.#stand(this.#frames[n - b]!, i, pose);
      }
    }
    // The engine pulls a man to a loose ball or a header he has won in one go. He is seen to run there a little faster in the steps before instead.
    const h1 = this.#frames[n - 1], h2 = this.#frames[n - 2];
    if (h1 && h2 && n - 3 > seen && !this.m.stopped()) for (let i = 0; i < 22; i++) {
      const dx = (f[i * 2]! - h1[i * 2]!) / 100, dy = (f[i * 2 + 1]! - h1[i * 2 + 1]!) / 100, d = Math.hypot(dx, dy); if (d < 2.3 || d > 6 || i % 11 === 0 || /* he runs back from a celebration, as fast as he can already */ this.#away.has(i) || /* he stands at the man he has just fouled, and goes back by himself */ (this.#clash?.by === i && n > this.#clash.at)) continue;
      const over = 1 - Math.min(1.8, Math.hypot(h1[i * 2]! - h2[i * 2]!, h1[i * 2 + 1]! - h2[i * 2 + 1]!) / 100) / d;
      for (let b = 1; b < 4; b++) { add(this.#frames[n - b]!, i * 2, dx * over * (1 - b / 4)); add(this.#frames[n - b]!, i * 2 + 1, dy * over * (1 - b / 4)); }
    }
    const k = path.kick;
    if (path.caught) {
      const { i, high, holds } = path.caught, h = (Math.max(0, Math.round(high * 100)) + 1) * (holds ? 1 : -1); this.#met = { i, until: n + 3, high: h };
      for (let b = 1; b <= 3 && n - b > seen; b++) this.#catches(this.#frames[n - b]!);
    }
    if (!k) return;
    if (k.still) this.#windUp(k, n, seen);
    else if (k.at) {
      // his run-up, from wherever he was
      const from = Math.max(seen + 1, n - 6), h = this.#frames[from];
      if (h && from < n) {
        const /* a thrower has to be there before he can pick it up */ there = k.how === 'hands' ? Math.max(from + 1, n - 2) : n, x = h[k.i * 2]!, y = h[k.i * 2 + 1]!, spot = (j: number): [number, number] => { const u = Math.min(1, Math.max(0, (j - from) / (there - from))); return [x + (k.at![0] * 100 - x) * u, y + (k.at![1] * 100 - y) * u]; };
        for (let j = from; j < n; j++) { const g = this.#frames[j]!, [px, py] = spot(j); g[k.i * 2] = Math.round(px); g[k.i * 2 + 1] = Math.round(py); }
        if (k.how === 'hands') { const t = touchAt('hands', k.angle); for (let g = Math.max(from, n - 4) * 4 + 3; g < n * 4 + 3; g++) { const own = g >> 2 === n, fr = own ? undefined : this.#frames[g >> 2]!, at = BALL_AT(g & 3), [px, py] = spot((g - 3) / 4); if (fr && Math.hypot(px - k.at[0] * 100, py - k.at[1] * 100) < 90 && Math.hypot(fr[at]! - k.at[0] * 100, fr[at + 1]! - k.at[1] * 100) < 150) { fr[at] = Math.round(px + t[0] * 100); fr[at + 1] = Math.round(py + t[1] * 100); fr[at + 2] = Math.round(t[2] * 100); } } }
      }
    }
    const pose = k.how === 'hands' ? 'throw' : k.how === 'head' ? 'header' : k.shot || k.up > 0.4 ? 'shoot' : 'kick';
    this.#swing = { i: k.i, angle: k.angle, at: n, pose, far: k.high ? -k.far : k.far, foot: k.how === 'foot' ? (this.m.ball.f?.foot ?? 0) * (this.m.ball.f?.strike ? STRIKES.indexOf(this.m.ball.f.strike) + 1 : this.m.ball.f?.curl ? 2 : 1) : 0, clean: k.i === this.m.ball.f?.by ? gradeNumber(this.m.ball.f?.clean) : 0 };
    // he swings before he strikes
    for (let b = 1; b <= SWING.strike && n - b > seen; b++) this.#swingIn(this.#frames[n - b]!, SWING.strike - b);
  }
  /** The run-up to a set piece that goes far: the screens are told before the ball is struck, so that he is seen to run at it as a man does. */
  #windUp(k: { i: number; angle: number; far: number; high: boolean }, n: number, seen: number): void {
    if (k.far <= 20) return;
    // from the step in which he sets off
    const moved = (j: number) => Math.hypot(this.#frames[j]![k.i * 2]! - this.#frames[j - 1]![k.i * 2]!, this.#frames[j]![k.i * 2 + 1]! - this.#frames[j - 1]![k.i * 2 + 1]!);
    let go = n; while (go - 1 > Math.max(seen, 0) && n - go < 7 && moved(go - 1) > 25) go--;
    for (let j = go; j < n - SWING.strike; j++) { const g = this.#frames[j]!; if (g[FRAME.kick]) continue; g[FRAME.kick] = k.i + 1; g[FRAME.kick + 1] = Math.round(k.angle * 100); g[FRAME.kick + 2] = (SWING.strike - n + j) * 100; g[FRAME.touch] = Math.round((k.high ? -k.far : k.far) * 10); }
  }
  /** who goes for the ball, and how that goes: see FRAME.clean */
  #tackle: { went: number; until: number } | undefined;
  #swing: { i: number; angle: number; at: number; pose: PoseName; /** metres, below zero for a high one */ far: number; foot: number; /** how well he strikes it, see FRAME.clean */ clean: number } | undefined;
  #touch: Match['touch'] = null;
  /** the last man who took it with somebody at his back */ #atBack: Match['atBack'] = null;
  /** a keeper meets a ball without a dive: from a few steps before that nobody has seen yet */
  #met: { i: number; until: number; high: number } | undefined;
  #swingIn(f: Int16Array, steps: number): void { const s = this.#swing!; f[FRAME.kick] = s.i + 1; f[FRAME.kick + 1] = Math.round(s.angle * 100); f[FRAME.kick + 2] = steps * 100; f[FRAME.touch] = Math.round(s.far * 10); f[FRAME.foot] = s.foot; f[FRAME.clean] = (f[FRAME.clean]! & ~3) | s.clean; this.#stand(f, s.i, s.pose); }
  #catches(f: Int16Array): void { const c = this.#met!; f[FRAME.touch + 1] = c.high; this.#stand(f, c.i, 'catch'); }
  #stand(f: Int16Array, i: number, pose: PoseName): void { const at = 49 + (i >> 1); f[at] = i % 2 ? (f[at]! & 255) | (code(pose) << 8) : (f[at]! & ~255) | code(pose); }
  /** he takes on an opponent, and `at` this step it was decided */
  /** the last foul: who, whom, how, and where he is against the other when he hits him, in metres. `shift` is how far that is from where the engine has him. */
  #clash: { by: number; on: number; kind: (typeof FOULS)[number]; at: number; flags: number; from: [number, number]; shift: [number, number] } | undefined;
  /** The engine only says that there was a foul, with the two a metre or two apart. In the steps nobody has seen yet he goes in on him, so that he is there when it is called, and afterwards he goes back to where the engine has him. */
  #clashes(n: number): void {
    const k = this.#clash; if (!k) return;
    const mark = (j: number) => { const f = this.#frames[j]!; f[FRAME.foul] = k.by + 1; f[FRAME.foul + 1] = k.on + 1; f[FRAME.foul + 2] = FOULS.indexOf(k.kind) + 1; f[FRAME.foul + 3] = (j - k.at) * 100; f[FRAME.foul + 4] = k.flags; };
    const stay = (f: Int16Array) => { for (const c of [0, 1] as const) f[k.by * 2 + c] = Math.round(f[k.on * 2 + c]! + k.from[c] * 100); };
    if (n === k.at) {
      const f = this.#frames[n]!, at = (g: Int16Array, i: number, c: 0 | 1) => g[i * 2 + c]! / 100, was = this.#frames[Math.max(0, n - 3)]!, first = Math.max(this.#halfFrom, this.visible + 1, n - CLASH.comes);
      /* from the side he comes from: the engine may already have him past the other */ let dx = at(was, k.by, 0) - at(was, k.on, 0), dy = at(was, k.by, 1) - at(was, k.on, 1); if (Math.hypot(dx, dy) < 0.25) { dx = at(f, k.by, 0) - at(f, k.on, 0); dy = at(f, k.by, 1) - at(f, k.on, 1); }
      const d = Math.hypot(dx, dy) || 1, r = CLASH.reach[k.kind]; if (d < 0.05) dx = 1; k.from = [(dx / d) * r, (dy / d) * r];
      // he hits man and ball together: then he is near enough to the ball as well
      if (this.m.knock?.i === k.by) { const ox = f[44]! / 100 - at(f, k.on, 0) - k.from[0], oy = f[45]! / 100 - at(f, k.on, 1) - k.from[1], off = Math.hypot(ox, oy); if (off > 0.6 && off < 1.5) { k.from[0] += ox * (1 - 0.6 / off); k.from[1] += oy * (1 - 0.6 / off); } }
      // somebody who holds has him by the shirt for a while before it is called
      const grip = k.kind === 'hold' ? n - CLASH.held : n, lead = k.kind === 'hold' ? CLASH.held + 1 : 2;
      for (let j = first; j <= n; j++) {
        const g = this.#frames[j]!, u = Math.min(1, (j - first + 1) / Math.max(1, grip - first + 1)), w = u * u * (3 - 2 * u), own = [g[k.by * 2]!, g[k.by * 2 + 1]!] as const; mark(j); stay(g);
        for (const c of [0, 1] as const) g[k.by * 2 + c] = Math.round(own[c] + (g[k.by * 2 + c]! - own[c]) * w);
        if (j === n) k.shift = [(g[k.by * 2]! - own[0]) / 100, (g[k.by * 2 + 1]! - own[1]) / 100];
        if (j >= n - lead && j < n) { const s = k.by % 2 ? 8 : 0, q = 49 + (k.by >> 1); g[q] = (g[q]! & ~(255 << s)) | (code(k.kind === 'slide' ? 'slide' : 'tackle') << s); }
      }
      return;
    }
    if (n > k.at + CLASH.after) { this.#clash = undefined; return; }
    const f = this.#frames[n]!, u = 1 - (n - k.at) / CLASH.after, w = u * u * (3 - 2 * u); mark(n);
    for (const c of [0, 1] as const) f[k.by * 2 + c] = Math.round(f[k.by * 2 + c]! + k.shift[c] * w * 100);
  }
  #trick: { i: number; kind: number; at: number; past: boolean } | undefined;
  /** Once it is seen which way he went, the steps nobody has seen yet say so: from a second before he was past, or lost the ball, until he runs on */
  #past(n: number): void {
    const k = this.#trick; if (!k) return;
    const has = (j: number) => this.#frames[j]?.[48] === k.i, on = has(n) && k.past; if (on && n < k.at + 5) return;
    this.#trick = undefined;
    const go = (from: number, to: number) => { const a = this.#frames[from]!, b = this.#frames[to]!; return Math.atan2(b[k.i * 2 + 1]! - a[k.i * 2 + 1]!, b[k.i * 2]! - a[k.i * 2]!); };
    let from = k.at, to = on ? n : n - 1; while (k.at - from < 4 && from - 1 > this.visible && has(from - 1)) from--;
    const by = k.past && to >= k.at + 2 ? go(k.at, Math.min(to, k.at + 4)) - go(Math.max(0, k.at - 3), k.at) : 0, turn = Math.atan2(Math.sin(by), Math.cos(by));
    for (let j = Math.max(from, this.visible + 1); j <= to; j++) { const f = this.#frames[j]!; if (!has(j)) continue; f[FRAME.trick] = k.i + 1; f[FRAME.trick + 1] = k.kind; f[FRAME.trick + 2] = Math.round(turn * 100); f[FRAME.trick + 3] = (j - k.at) * 100; }
  }
  #note(): Facts {
    const m = this.m;
    return { score: [m.score[0], m.score[1]], minute: m.minute(), half: m.half, stats: [{ ...m.st[0] }, { ...m.st[1] }], subs: [m.subs[0], m.subs[1]], captains: [this.#captain(0), this.#captain(1)], events: m.ev.length, on: m.P.map((p) => ({ id: p.q.id ?? 0, energy: Math.round(p.cond), yellow: p.yel > 0, off: p.off > 0, hurt: p.hurt > 0, rating: Math.round(p.rt * 10) / 10, goals: p.g })) };
  }
  #explain(e: Match['ev'][number]): Partial<LiveEvent> {
    const m = this.m, p = m.P[e.i], id = (num?: number, t = e.t) => (num === undefined ? undefined : [...m.P, ...m.gone].find((x) => x.t === t && x.num === num)?.q.id);
    if (e.k === 'sub') { const r = this.#subs.shift(); return { player: id(r?.who), second: id(r?.second) }; }
    if (e.k === 'yel' || e.k === 'red') { const r = this.#cards.shift(); return { player: id(r?.who) ?? p?.q.id, second: id(r?.second, (1 - e.t) as Side), ...(r?.why && { why: r.why }), ...(r?.outcome === 'second' && { again: true }) }; }
    if (e.k === 'inj') return { player: p?.q.id };
    // a keeper who takes the ball off a man's feet makes a save too, and there was no shot
    const at = this.#struck, move = at !== undefined && p && m.rec[at]!.team === e.t && m.rec[at]!.who === p.num && m.rec[at]!.outcome === e.k ? moveOf(m, at) : undefined; if (move) { this.#struck = undefined; this.#credit = at; }
    if (e.k === 'save' || e.k === 'wide' || e.k === 'post' || e.k === 'block') return { player: p?.q.id, ...(move && { move }) };
    if (e.k !== 'goal') return {};
    const r = this.#shot, how = ([undefined, 'header', 'penalty', 'free kick'] as const)[r?.factors?.kind ?? 0];
    return { player: p?.q.id, second: id(r?.second), score: [e.s[0], e.s[1]], nth: p?.g, metres: Math.round(r?.factors?.distance ?? 0), chance: Math.round((r?.p ?? 0) * 1000) / 1000, how, ...(move && { move }) };
  }
  /** What the commentators talk about besides the events: `mate` and `foe` are the other man in it, on his side or theirs */
  #talk(n: number, e: MatchRecord, p?: Actor, mate?: Actor, foe?: Actor): void {
    const f = e.factors, say = (kind: string, more: Partial<Cue> = {}) => { this.#cued.push({ at: n, kind, side: e.team, ...(p && { player: p.q.id! }), ...more }); };
    if (e.action === 'shot') say('strike', { metres: Math.round(f?.distance ?? 0), ...(f?.kind && { how: (['header', 'penalty', 'free kick'] as const)[f.kind - 1]! }) });
    else if (e.action === 'cross') say('cross', mate && { second: mate.q.id! });
    else if (e.action === 'dribble' && e.outcome === 'past') say('past', foe && { second: foe.q.id! });
    else if (e.action === 'tackle' && e.outcome === 'won') say('won', foe && { second: foe.q.id! });
    else if (e.action === 'clear') say('clear', { what: e.outcome });
    else if (e.action === 'claim') say('claim', { what: e.outcome });
    else if (e.action === 'sweep') say('sweep');
    else if (e.action === 'foul' && foe) say('foul', { second: foe.q.id!, what: e.outcome === 'advantage' ? 'advantage' : f?.holds ? 'hold' : f?.air ? 'shove' : 'trip', big: (f?.force ?? 0) >= TUNED.reckless });
    else if (e.action === 'restart' && e.from) say('dead', { what: e.outcome, metres: Math.round(Math.hypot(e.team ? e.from[0] : 105 - e.from[0], e.from[1] - 34)) });
  }
  #smothered: Match['smother'] = null;
  /** Reads what just happened, to choose poses and to spot key moments */
  #watch(n: number): void {
    if (this.m.smother && this.m.smother !== this.#smothered) { const p = this.m.P[this.m.smother.by]; if (p) this.#cued.push({ at: n, kind: 'alone', side: p.t, player: p.q.id! }); }
    this.#smothered = this.m.smother;
    const m = this.m, set = (p: Actor | undefined, pose: PoseName, steps: number, wait = 0) => {
      if (!p) return;
      this.#poses[p.i]!.push({ pose: code(pose), from: n + wait, until: n + wait + steps });
    }, who = (t: Side, num?: number) => (num === undefined ? undefined : m.team(t).find((p) => p.num === num)), keeper = (t: Side) => m.P[t * 11];
    for (; this.#recs < m.rec.length; this.#recs++) {
      const e = m.rec[this.#recs]!, p = who(e.team, e.who);
      this.#talk(n, e, p, who(e.team, e.second), who((1 - e.team) as Side, e.action === 'foul' ? e.second : e.opponent));
      if (e.action === 'dribble' && e.outcome !== 'kept' && e.factors?.move !== undefined && p) { const f = e.factors!, move = f.move!; this.#trick = { i: p.i, at: n, past: e.outcome === 'past' || e.outcome === 'held', kind: f.stood ? 5 : move === 0 && (f.trick ? f.dribbling! > 45 : f.dribbling! > GIFTED && e.seq % 3) ? 4 : move + 1 }; }
      // he turns round with it: he looks that way two steps after he has thought of it
      else if (e.action === 'dribble' && e.factors?.back && p) this.#trick = { i: p.i, at: n + 2, past: true, kind: 6 };
      if (e.action === 'tackle') {
        const T = m.tackled, went = p && ((T?.i === p.i ? gradeNumber(T.clean) : e.outcome === 'won' ? 2 : 1) << 4) + ((p.i + 1) << 6); if (went) this.#tackle = { went, until: n + 2 };
        set(p, e.factors?.slide ? 'slide' : 'tackle', 3);
        // he goes to ground before he gets there, not when the ball is already gone.
        if (p && e.factors?.slide) for (let b = 1; b < 4 && n - b > this.visible && !((this.#frames[n - b]![49 + (p.i >> 1)]! >> (p.i % 2 ? 8 : 0)) & 255); b++) { const f = this.#frames[n - b]!; this.#stand(f, p.i, 'slide'); f[FRAME.clean] = (f[FRAME.clean]! & 6159) | went!; }
      }
      else if (e.action === 'slip') set(p, 'trip', 6);
      else if (e.action === 'card') this.#cards.push(e);
      else if (e.action === 'foul' || (e.action === 'call' && e.outcome === 'brought back')) {
        const him = who((1 - e.team) as Side, e.second), f = e.factors, call: (typeof CALLS)[number] = e.action === 'call' ? 'back' : e.outcome === 'penalty' ? 'penalty' : e.outcome === 'advantage' ? 'advantage' : 'free';
        if (him) this.#call = { kind: CALLS.indexOf(call) + 1, man: him.i, from: n };
        // who only holds or pushes stays on his feet, and so does a man who plays on
        if (e.action === 'foul') {
          const hard = (f?.force ?? 0) >= TUNED.reckless, kind = f?.holds ? 'hold' : f?.air ? 'shove' : hard || p?.role === 'GK' || (f?.speed ?? 0) > 2.2 || e.seq % 3 === 0 ? 'slide' : 'trip', stays = call === 'advantage';
          if (p && him) this.#clash = { by: p.i, on: him.i, kind, at: n, flags: (hard ? 1 : 0) + (stays ? 2 : 0), from: [0, 0], shift: [0, 0] };
          set(p, kind === 'slide' ? 'slide' : 'tackle', 4); if (!stays) set(him, 'trip', 11);
        }
      } else if (e.action === 'shot') { this.#shot = e; this.#struck = this.#recs; } else if (e.action === 'sub') this.#subs.push(e);
    }
    const slow = (worth: number, shot = true) => {
      const last = this.#moments.at(-1), from = Math.max(this.#halfFrom, Math.min(n - LIVE.before, Math.max(n - LIVE.move, this.#won - 3)));
      if (last && !last.shown && from <= last.to + LIVE.near) { last.to = n + LIVE.after; last.worth = Math.max(last.worth, worth); if (shot) last.shots.push(n); }
      else if (last?.shown && n - 8 <= last.to) { last.to = n + LIVE.after; if (shot) last.shots.push(n); }
      else this.#moments.push({ from: Math.max(from, last?.shown ? last.to : 0), to: n + LIVE.after, worth, shots: shot ? [n] : [] });
    };
    for (; this.#evs < m.ev.length; this.#evs++) {
      const e = m.ev[this.#evs]!;
      this.#credit = undefined; const about = this.#explain(e); this.#about.push(about);
      { const { move, minute: _m, text: _t, mine: _x, chance: _c, ...more } = about; this.#cued.push({ ...more, at: n, kind: e.k, side: e.t, big: e.big === 1, ...(move && { from: move.kind }), ...(e.k === 'wide' && / over the bar/i.test(e.x) && { what: 'over' }), ...(e.k === 'pout' && { what: / saves /.test(e.x) ? 'save' : /hits the/.test(e.x) ? 'post' : 'wide' }) }); } const at = this.#credit as number | undefined; this.#marks.push(at === undefined ? undefined : [0, 1].map((t) => (this.sheets[t as Side] ? markOf(m, at, this.told(t as Side)) : undefined)) as [Mark?, Mark?]);
      if (e.k === 'goal') {
        // the last kick was his, unless it went in off somebody
        const s = this.#swing, strike = s && n - s.at < 16 ? s.at : n - 4;
        const x = this.#about.at(-1)!, side = e.t, own = OWN[(m.P[e.i]?.q.id ?? 0) % OWN.length]!, cheer = cheerFor({ side, score: x.score ?? [0, 0], minute: e.m, nth: x.nth ?? 1, metres: x.metres ?? 0, chance: x.chance ?? 1, brothers: !!this.sheets[0] && !!this.sheets[1] }), goal: Goal = { strike, at: n, scorer: m.P[e.i]?.q.id ?? 0, side, minute: e.m, cheer, more: [], ...(cheer === 'none' && { fetches: e.i }) };
        this.#goals.push(goal); this.#begins = { goal, i: e.i, own };
        // it stays slow until the kick-off
        slow(3);
        for (const p of m.team((1 - e.t) as Side)) if (p.i % 4 === 0) set(p, 'despair', 9, 6);
      }
      if ((e.k === 'wide' || e.k === 'post') && e.big) set(m.P[e.i], 'despair', 7, 2);
      if (e.k === 'save' && e.big) { set(keeper((1 - e.t) as Side), 'fist', 5, 7); set(m.P[e.i], 'despair', 6, 2);
        // the defender next to him claps
        const k = keeper((1 - e.t) as Side), near = m.team((1 - e.t) as Side).filter((p) => p !== k && !p.off).sort((a, b) => Math.hypot(a.x - k!.x, a.y - k!.y) - Math.hypot(b.x - k!.x, b.y - k!.y))[0]; set(near, 'applaud', 7, 4); }
      if (e.k === 'pin' || e.k === 'pout') {
        const k = keeper((1 - e.t) as Side), last = m.pens!.kicks.at(-1)!.last, won = m.pens!.score[0] > m.pens!.score[1] ? 0 : 1, him = m.P[e.i];
        if (e.k === 'pin') { set(him, last ? 'knees' : 'fist', last ? 20 : 8, 2); set(k, 'despair', 7, 5); } else { set(him, 'despair', 12, 1); if (/ saves /.test(e.x)) set(k, 'fist', last ? 20 : 7, 6); }
        if (last) for (const p of m.P) if (!p.off && p !== him && p !== k) set(p, p.t === won ? (p.i % 3 ? 'celebrate' : 'fist') : p.i % 3 ? 'despair' : 'sunk', 24, 4 + (p.i % 4));
      }
      if (e.k === 'yel') set(m.P[e.i], 'argue', 9, 5);
      if (e.k === 'inj') set(m.P[e.i], 'injured', 14);
      if (e.k === 'red' || e.k === 'pen') slow(3, false);
    }
    if (m.mom && m.mom !== this.#lastMoment) slow(m.mom.g > LIVE.chance || m.mom.res === 'goal' || m.mom.res === 'post' ? 2 : 1);
    if (m.mom && m.mom !== this.#lastMoment) this.#strikes.push({ at: n, who: m.P[m.mom.i]!.q.id! });
    this.#lastMoment = m.mom;
  }

  /* ---- what the manager can do ---- */
  /** A sheet with the men who are on the pitch and on the bench now */
  sheetOf(side: Side, x: Sheet): Sheet { const xi = this.m.team(side).map((p) => p.q.id!), off = new Set(this.m.gone.map((p) => p.q.id)); return { ...x, xi, bench: x.bench.filter((id) => !xi.includes(id) && !off.has(id)) }; }
  /** The clock stops for somebody else's timeout */
  pause(left: number): void { if (this.phase === 'play') { this.phase = 'timeout'; this.left = left; } }
  resume(): void {
    if (!this.shared) {
      const g = this.phase === 'play' ? this.#cheering : undefined;
      if (this.replay) { const { what } = this.replay; this.replay = undefined; this.#goOn(what); return; }
      if (this.party) { this.#enough(this.party); return; }
      if (g?.end !== undefined) { g.brief = true; if (this.head < g.end) { this.head = g.end; this.cuts++; this.#pump(); } this.#after(g); return; }
    }
    if (this.phase === 'half-time') { this.#rate = 0; this.#leap = undefined; this.#spells = []; this.head = this.#frames.length - 1; this.#real = 0; this.#part(); this.phase = 'play'; this.#pump(); /* straight to the kick-off, as after a goal */ this.head = Math.max(this.head + 1, this.#opens); this.#now = this.m.half === 5 ? undefined : { from: this.head, to: this.head + LIVE.spell[0], worth: 0, shots: [] }; this.cuts++; this.#pump(); }
    else if (this.phase === 'timeout' || this.phase === 'walk-out') this.phase = 'play';
    this.left = 0;
  }
  /** The next part begins: the second half, extra time, or the shoot-out */
  #part(): void {
    this.#breakAt = -1; this.#halfFrom = this.#frames.length; this.m.second();
    if (this.m.half < 5) this.#turns.push({ from: this.#halfFrom, on: this.m.half % 2 === 0 }); else this.#opens = this.#halfFrom;
  }
  timeout(side = this.side): string | undefined {
    if (this.phase !== 'play') return 'The clock is not running';
    if (this.m.half === 5) return 'There are no timeouts in a shoot-out';
    if (this.timeouts[side] <= 0) return 'You have used both timeouts';
    const what = this.party?.what ?? (this.shared ? undefined : this.replay?.what);
    if (!this.shared) this.replay = undefined;
    if (what) { this.party = undefined; what.shown = true; this.#goOn(what); }
    this.timeouts[side]--; this.phase = 'timeout'; this.left = LIVE.timeout;
    this.changes[side].push({ minute: this.minute, what: 'Timeout' });
    return undefined;
  }
  /** How much of a change of plan has been seen on the pitch */
  #start(side: Side, what: string, settle: number): void { this.#going[side] = { at: this.#frames.length - 1, left: LIVE.word, second: this.m.t, settle, what }; this.changes[side].push({ minute: this.m.minute(), what }); }
  /** The players keep their slots: only the two formations, roles, duties and instructions can change here */
  plan(x: Sheet, side = this.side): void {
    const was = this.sheets[side]!, form = sameShape(was, x).includes(false);
    // what he changes by hand counts over a quick call
    const k = this.#kit[side]!; if (k.call) k.off = [...new Set([...k.off, ...takenBack(was, x, k.call)])];
    this.sheets[side] = { ...x, xi: this.m.team(side).map((p) => p.q.id!), bench: was.bench };
    const { shootout: _a, ...before } = was, { shootout: _b, ...now } = x, takers = JSON.stringify(before) === JSON.stringify(now);
    this.#tell(side, takers ? 'Who takes the penalties' : form ? `Shape: ${describe(x)}` : x.style !== was.style ? `Style: ${x.style}` : x.base !== was.base ? `Base: ${shapeName(x.base)}` : 'New instructions', takers ? 0 : form ? TUNED.settleShape : TUNED.settle);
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
    if (!this.m.canSub(side)) return this.m.half === 5 ? 'Nobody can come on in a shoot-out' : `You have made all ${this.m.half > 2 ? 'six' : 'five'} substitutions`;
    if ((q.pos === 'GK') !== (slot === 0) && !(slot === 0 && !this.ready.sheets[side].bench?.some((x) => x.pos === 'GK' && !P.some((p) => p.q === x) && !this.m.gone.some((p) => p.q === x)))) return slot === 0 ? 'Bring on a goalkeeper' : 'A goalkeeper can only play in goal';
    const name = P[slot]!.n;
    if (!this.m.sub(side, slot, q)) return 'That change is not possible now';
    this.sheets[side] = { ...this.sheets[side]!, xi: this.m.team(side).map((p) => p.q.id!), bench: this.sheets[side]!.bench.filter((x) => x !== on) };
    this.#start(side, `${q.n} on, ${name} off`, 0);
    return undefined;
  }
  /** His sheet, with the captain the clock has reached: a slot says nothing about who wears the band once men have changed places */
  #told(side: Side, captain: number): Sheet | undefined { const x = this.sheets[side], at = x?.xi.indexOf(captain) ?? -1, slot = at >= 0 ? at : x?.xi.indexOf(this.#captain(side)) ?? -1; return x && slot >= 0 && slot !== x.captain ? { ...x, captain: slot } : x; }
  #chance(): { chance?: number } { const x = this.#now, s = x && this.#strikes.findLast((q) => q.at <= this.head); return s && x.shots.length && s.at >= x.from && this.head < x.to ? { chance: s.who } : {}; }
  /** Plays the rest at once. An assistant looks after tired and injured players. */
  finish(): void {
    if (this.over) return;
    if (this.phase === 'half-time') this.resume();
    this.#pump(true);
    while (this.#breakAt >= 0) { this.#part(); this.#pump(true); }
    this.head = this.#frames.length - 1; this.phase = 'full time'; this.left = 0; this.#now = this.#leap = undefined; this.replay = this.party = undefined;
  }
  told(side: Side): Told { return toldOf(this.m, side, this.#plans[side], this.#letters[side]); }
  /** How his plan does. The match is worked out a little ahead: only what he has seen counts, and a shot only once it has landed. */
  working(side: Side, before: readonly MatchReport[]): WorkingView {
    const names = new Set(this.#letters[side]).size > 1 ? { names: Object.fromEntries(PLAN_KEYS.map((k) => [k, this.#name(side, k)])) } : {};
    if (this.over) return { ...workingOf(this.m, this.m.rec, this.told(side), before, true), ...names };
    const n = Math.floor(this.head), half = this.#facts[Math.min(this.#facts.length - 1, Math.floor(this.head / 4))]!.half, till = this.#frames[n]![47]! / 4 - (this.phase === 'half-time' ? 0 : SETTLED);
    // a shot from far out is long on its way: a goal counts once the score shows it
    const left = [...this.score];
    return { ...workingOf(this.m, this.m.rec.filter((e) => (e.half < half || (e.half === half && e.s <= till)) && (e.action !== 'shot' || e.outcome !== 'goal' || left[e.team]!-- > 0)), this.told(side), before, false), ...names };
  }
  /** What the picture has just got to, after step `since`. What the clock has jumped over is left out: nobody saw it happen. */
  cues(since: number): Cue[] { return this.#cued.filter((c) => c.at > since && c.at <= this.head && c.at > this.head - 8).map(({ at: _, ...c }) => c); }
  /** the penalties as they stand on the clock */
  get pens(): [number, number] | undefined { return this.#pens().pens?.score; }
  #pens(): { half?: 5; pens?: PensNow } {
    const nth = this.over ? this.#spots.length - 1 : this.#spots.findLastIndex((at) => at <= this.head); if (nth < 0) return {};
    const n = this.over ? this.#landed.length : this.#landed.filter((at) => at <= this.head).length, next = n <= nth ? this.#takers[nth] : undefined, kicks = this.m.pens!.kicks.slice(0, n), score: [number, number] = [0, 0]; for (const k of kicks) if (k.res === 'goal') score[k.t]++;
    return { half: 5, pens: { score, kicks: kicks.map((k) => ({ side: k.t, player: k.id, how: k.res as PensNow['kicks'][number]['how'] })), ...(next && { next }), ...(kicks.at(-1)?.last && { over: true }) } };
  }
  /** What the manager of a side sees now, and nothing that only the other one knows. `seen` is how many events he already has. With null: what a spectator sees. */
  now(seen: number, side: Side | null = this.side): LiveNow & { events: LiveNow['events']; seen: number } {
    const f = this.over ? this.#note() : this.#facts[Math.min(this.#facts.length - 1, Math.floor(this.head / 4))]!, g = side === null ? undefined : this.#going[side], second = this.#frames[Math.floor(this.head)]![47]! / 4;
    let change: LiveNow['change']; const cheer = this.over ? undefined : this.#cheering;
    if (g) { const waiting = this.head < g.at, settled = waiting ? 0 : g.settle ? Math.min(1, Math.max(0, second - g.second) / g.settle) : 1; change = { waiting, settled, what: g.what }; if (settled >= 1 && this.head > g.at + (f.half === 5 ? 40 : 240)) this.#going[side!] = undefined; }
    return { home: this.ready.home, phase: this.phase, left: Math.max(0, Math.ceil(this.left)), ...(this.phase === 'walk-out' && { walk: Math.round((this.#walk - this.left) * 100) / 100 }), minute: f.minute, added: this.m.added, clock: 0, half: f.half, ...(this.#turned(this.head) && { turned: true }), ...(this.phase === 'half-time' && f.half > 1 && { after: (['extra', 'extra 2', 'pens'] as const)[f.half - 2]! }), ...this.#pens(), score: f.score, moment: !!this.#now?.shots.length && this.#now.to > this.head, ...(this.skips && { skips: true }), ...this.#chance(), ...(this.replay ? { replay: { angle: this.replay.angle, scorer: this.replay.what.scorer, side: this.replay.what.side, minute: this.replay.what.minute } } : {}), ...(cheer ? { cheer: { scorer: cheer.scorer, side: cheer.side, how: cheer.cheer } } : {}), speed: this.speed, timeouts: side === null ? 0 : this.timeouts[side], stats: f.stats, on: f.on.map((p, i) => (side === (i < 11 ? 0 : 1) ? p : { ...p, energy: 0 })), subs: f.subs, captains: f.captains, change, others: [], ...(side !== null && this.sheets[side] && { plans: this.plansOf(side) }), ...(side !== null && this.autoSub[side] && { autoSub: true }), sheet: side === null ? undefined : this.#told(side, f.captains[side]), seen: f.events, events: this.m.ev.slice(seen, f.events).map((e, i) => ({ minute: Math.min(e.m, f.minute), side: e.t, kind: e.k, text: e.x, big: e.big === 1, ...this.#about[seen + i], ...(side !== null && this.#marks[seen + i]?.[side] && { mine: this.#marks[seen + i]![side]! }) })) };
  }
}
