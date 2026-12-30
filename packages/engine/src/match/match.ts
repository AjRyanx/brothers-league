/**
 * The match engine: twenty-two players and a ball on a 105 by 68 metre pitch, four times a second.
 * Ported from Harrow Bay's engine.js; test/parity.test.ts proves that HARROW_BAY settings give the same matches.
 * Side 0 always attacks to the right. Each side thinks in its own frame, where X runs from its own goal (0) to the other goal (105).
 * Short names inside: P actors, T teams, st statistics, eff effective skill, cl clamp, gs random error, pk random pick.
 */
import { finishingOf, type Idea, type IdeaId, IN_FRONT, lastRow, nearSpot, PATTERNS, type Task, whoDoes } from './attack.ts';
import { gather, startAt, type Starters, startersOf, towards } from './build.ts';
import { comeShort } from './free.ts';
import { careFor, FRONT, frontOf, heightOf, momentPlace, standAt, startOf } from './defend.ts';
import { forces } from './elements.ts';
import { firstTouch, nerves, passGrade, shotGrade, tackleGrade, touchGrade, touchName } from './execute.ts';
import { glances, reaches, Sight, SIGHT, turning } from './sight.ts';
import { placesOf, slotFit, slotsOf, worthIn } from './formations.ts';
import { across, behindTo, goesBack, nextOffer, type Offer, roomFor } from './wide.ts';
import { carries, dropsIn, goesWith, looksUp } from './centre.ts';
import { noticing, coverWorth, holeAt, legs, momentToGo, type PastWay, runPast, waitsAt, wayPast } from './pairs.ts';
import { type AtBack, letsRun, pocketIn, turnChance, turnWish } from './between.ts';
import { afterAdvantage, type Challenge, inBox as inArea, judge, mayPlayOn, REASONS, type Ruling } from './referee.ts';
import { habitsOf } from './roles.ts';
import { claimed, gloves, leaves as upTo, type Man, misreads, overlooks, scuffs, spare, wants as early, worthPass } from './keeper.ts';
import { keeperBar } from '../players/ratings.ts';
import { nextRun, type Run, skillAt, speedOf, type Strike, strikeFor, STRIKES, STRUCK } from './strikers.ts';
import { TUNED, type Tunables } from './tunables.ts';
import { glide } from './types.ts';
import type { Tactics, Action, Actor, Ask, Dead, EventKind, Face, Finish, Flight, Formation, Match, MatchControls, Kick, MatchRecord, Shootout, MatchSetup, ShotResult, Side, Skill, SquadPlayer } from './types.ts';

export const PW = 105, PH = 68, DT = 0.25;
const GY = 3.66;
/** what his other foot costs him, from one dot to five. An ordinary man loses what every man lost when technique decided it. */
const WEAK = [0.8, 0.66, 0.5, 0.32, 0.14];
const other = (t: Side): Side => (t === 0 ? 1 : 0);
const hyp = (a: number, b: number) => Math.sqrt(a * a + b * b);
const cl = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** How dangerous it is to have the ball here */
const threat = (X: number, y: number) => {
  const d = hyp(PW - X, y - 34);
  return 0.004 + (X / PW) * 0.012 + 0.045 * Math.exp(-d / 26) + 0.34 * Math.exp(-d / 8.5);
};
/** Metres from which a man can still get to a ball that is struck near him: to a cross as it leaves the foot, and to the side of a shot's way, at most `far` metres along it. `often`: how much more often a man who is in the way gets something on it than the chance for just any shot says */
const REACH = { cross: 2, shot: 1.3, far: 12, often: 1.6, /** who wants to be at a pass before the man it was for: this near to the ball, in metres */ first: 3 };
/** The chance that a shot from here goes in, before anything else is counted */
const xgAt = (X: number, y: number) => {
  const dx = Math.max(0.5, PW - X),
    dy = Math.abs(y - 34),
    d = hyp(dx, dy);
  return 1 / (1 + Math.exp(-(0.22 - 0.2 * d - 1.15 * Math.atan2(Math.max(0, dy - 2), dx))));
};

/** A player with the ball takes on the defender in front of him. MOVES says how, `side` is the way he goes (across the pitch). */
interface Duel { by: number; on: number; move: Move; side: 1 | -1; t: number; p: number; left: number; factors: Record<string, number> }
/** a feint sends the defender the wrong way, a push past him is a race, and a cut takes a wide man inside */
export const MOVES = ['feint', 'push', 'cut'] as const;
type Move = 0 | 1 | 2;
/** the ways to finish one against one, as the record numbers them */
export const FINISHES: readonly Finish[] = ['placed', 'chip', 'empty'];
/** what each move asks of the attacker, and of the defender: [technique, pace] against [defending, pace] */
const ASKS = [[0.85, 0.15, 0.85, 0.15], [0.35, 0.65, 0.4, 0.6], [0.6, 0.4, 0.65, 0.35]] as const;

/** What the tactics say about attacking, worked out once */
interface Attack { jobs: Task[]; list: Idea[]; end: ReturnType<typeof finishingOf>; start: Starters; /** slot of the man who leads the break */ leads: number }
/** seconds before a team tries the same idea again */
const REST: Record<IdeaId, number> = { overlap: 15, underlap: 15, 'cut-back': 9, 'through ball': 20, 'one-two': 22, 'free the winger': 18, 'target man': 24, 'late runners': 9 };
const NOTHING: Attack = { jobs: [], list: [], end: finishingOf({}), start: { keeper: 'mixed', extras: [], row: [], high: [], way: 'any' }, leads: -1 };
const attackOf = (tac: Tactics, k: Tunables): Attack => { const end = finishingOf(tac, k.ideaShape); return { jobs: whoDoes(tac, k.roleFar, k.ideaShape), list: (tac.ideas ?? []).filter((x) => x.who !== undefined || x.any), end, start: startersOf(tac, end), leads: tac.win === 'counter' ? (tac.leads ?? -1) : -1 }; };

export function createMatch(o: MatchSetup, K: Tunables = TUNED): Match {
  let sd = (o.seed || 1) | 0;
  /** The luck of one decision, kept by option, so that the same question can be asked again without using any up. 1 keeps it, 2 hands it out again. */
  let tape: 0 | 1 | 2 = 0,
    seat = 0;
  const luck: number[][] = Array.from({ length: 76 }, () => []),
    taken: number[] = new Array(76).fill(0);
  const rnd = (): number => {
    if (tape === 2) {
      const had = luck[seat][taken[seat]++];
      // a question that did not come up the first time: some luck of its own, always the same
      return had ?? ((Math.imul(sd ^ (seat * 7919 + taken[seat] * 104729), 0x9e3779b1) >>> 0) / 4294967296);
    }
    if (tape === 1) {
      const v = draw();
      luck[seat].push(v);
      return v;
    }
    return draw();
  };
  const draw = (): number => {
    sd = (sd + 0x6d2b79f5) | 0;
    let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gs = (s: number) => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73 * s,
    pk = <A>(a: readonly A[]): A => a[Math.floor(rnd() * a.length)];
  // Stats-only luck (whether a pass counts as an assist). It has its own stream so that `secondLook` replays are untouched.
  let assitState = ((o.seed || 1) ^ 0x9e3779b9) | 0;
  const assistRnd = (): number => {
    assitState = (assitState + 0x6d2b79f5) | 0;
    let t = Math.imul(assitState ^ (assitState >>> 15), 1 | assitState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const M_ = {
    t: 0,
    half: 1,
    over: false,
    added: 1,
    brk: false,
    score: [0, 0],
    ev: [],
    rec: [],
    shape: [0, 1].map(() => ({ with: 0, without: 0, width: 0, line: 0, gap: 0, length: 0 })),
    st: [0, 1].map(() => ({ sh: 0, on: 0, xg: 0, pas: 0, ok: 0, pos: 0, cor: 0, foul: 0, yel: 0, red: 0, off: 0, tack: 0 })),
    T: [],
    P: [],
    subs: [0, 0],
    inj: [],
    gone: [],
    mom: null,
    going: new Array(22).fill(undefined),
    smother: null,
    knock: null,
    gloves: null,
    touch: null,
    tackled: null,
    joins: [null, null],
    covers: [null, null],
    turns: [null, null],
    swaps: [null, null],
    atBack: null,
    looks: [0, 1].map(() => ({ choices: 0, yours: 0, runs: 0, yourRuns: 0 })),
    ball: { x: 52.5, y: 34, vx: 0, vy: 0, own: -1, last: 0, lt: undefined, f: null, z: 0 },
  } as unknown as Match;
  const W = forces(o.weather, K);
  const T = M_.T,
    P = M_.P,
    ball = M_.ball;
  let dead = null as Dead | null,
    walls = new Map<Actor, [number, number]>(),
    think = 0,
    tackT = 0,
    mark: number[] = new Array(22).fill(-1),
    tickN = 0,
    assist = -1,
    passCredit = false, // whether the last pass by this team is still live for a completed-pass count
    added = 0,
    counterT = 0,
    duel = null as Duel | null, // a man taking on a defender, and the seconds after he has got past
    freed = null as { by: number; on: number; side: 1 | -1; x: number; y: number; left: number } | null;
  const updateAdded = () => { M_.added = Math.ceil((40 + added) / 60); };
  const bar = keeperBar([...o.home.xi, ...o.away.xi], K.keeperUnder);
  const eff = (p: Actor, k: Skill) => effOf(p, p.s[k]);
  const effOf = (p: Actor, v: number) => (50 + (v - 50) * K.skillSpread) * (0.72 + (0.28 * p.cond) / 100) * p.fit * p.mor;
  /** What he does with the ball itself. An ordinary man (66) is as good as he always was, and a point above or below that counts for much more than in `effOf`. */
  const hand = (p: Actor, v: number) => (K.handSpread ? effOf(p, 66) + (v - 66) * K.handSpread * (0.72 + (0.28 * p.cond) / 100) : effOf(p, v));
  /* ----- a defender's own attributes, which `def` and `str` blend together ----- */
  const tackling = (p: Actor) => effOf(p, p.s.def + (p.q.own?.tackle ?? 0)),
    reading = (p: Actor) => effOf(p, p.s.def + (p.q.own?.read ?? 0)),
    /** how much likelier a good tackler is to win the ball than an ordinary man (64, all positions together), and a bad one less likely. Tired legs bring it down. */
    tackler = (p: Actor): number => (K.tackleSkill ? K.tackleSkill * cl(p.s.def + (p.q.own?.tackle ?? 0) - 64 - (100 - p.cond) * 0.1, -35, 32) : 0),
    /** his own attributes, where the blended ones would hide them */
    dribbling = (p: Actor) => effOf(p, p.s.tec + K.apart * (p.q.own?.dribble ?? 0)),
    striking = (p: Actor, far: number, more = 0) => effOf(p, p.s.sho + more + K.apart * ((far > 17 ? p.q.own?.shot : p.q.own?.finish) ?? 0)),
    /** how cool he is with the goal in front of him, 0 to 1: composure and an eye for the game. It decides how well he chooses, and not how well he strikes it. */
    poise = (p: Actor) => cl(0.6 * cl((p.s.sho + (p.q.own?.calm ?? 0) - 40) / 50, 0, 1) + 0.4 * clever(p), 0, 1),
    /** how much more a chance is worth to him than to an ordinary finisher */
    finisher = (p: Actor, d: number): number => { const far = d > 17; return K.finishSkill ? K.finishSkill * (far ? 1.8 : 1) * cl(p.s.sho + ((far ? p.q.own?.shot : p.q.own?.finish) ?? 0) - (far ? 66 : 70), -35, 28) : 0; },
    /** what his own attributes add for this kind of finish: touch for a curled one, a leap for an overhead kick */
    knack = (p: Actor, how: Strike | 'header') => (K.ownFinish && p.q.own ? K.ownFinish * skillAt(how, { touch: p.s.tec - p.s.sho, calm: p.q.own.calm ?? 0, leap: p.q.own.leap ?? -7.5, hard: p.q.own.hard ?? -3, head: p.q.own.head ?? -7.5 }) : 0),
    /** How good a keeper is, from his own reflexes, handling and aerial, against the strikers' finishing (`keeperBar`): an ordinary one for them plays as `effOf` says, and every point above or below counts for much more. An outfield man in goal is very poor at it, not hopeless. */
    keeping = (k: Actor, v: number) => (K.keeperSpread ? Math.max(12, effOf(k, bar) + (v - bar) * K.keeperSpread * (0.72 + (0.28 * k.cond) / 100)) : effOf(k, v)),
    /** a keeper on his line is his reflexes, and under a high ball his reach. An ordinary keeper is as good at both. */
    saving = (k: Actor) => keeping(k, k.s.kee + K.keeperOwn * (k.q.own?.reflex ?? 0)),
    claimsHigh = (k: Actor) => keeping(k, k.s.kee + K.keeperOwn * (k.q.own?.high ?? 0)),
    /** how much more often he holds a shot than another keeper does */
    holding = (k: Actor) => cl(K.keeperOwn * (k.q.own?.hands ?? 0) * 0.009, -0.18, 0.14),
    /** A keeper's own attributes, in points above or below an ordinary keeper for tonight's strikers. His head and his eye are usually six points below his hands. An outfield man in goal has none of it. */
    ownPart = (k: Actor, v: number, usual = 0) => (k.pos === 'GK' ? cl((v - bar + usual) * (0.72 + (0.28 * k.cond) / 100) - (100 - k.cond) * 0.05, -40, 32) : -40),
    handsOf = (k: Actor) => ownPart(k, k.s.kee + (k.q.own?.hands ?? 0)),
    highOf = (k: Actor) => ownPart(k, k.s.kee + (k.q.own?.high ?? 0)),
    placeOf = (k: Actor) => ownPart(k, k.s.vis + (k.q.own?.place ?? 0), 6),
    coolOf = (k: Actor) => ownPart(k, k.s.vis + (k.q.own?.cool ?? 0), 6) + boost(k.t, 2) * 12,
    eyeOf = (k: Actor) => ownPart(k, k.s.vis + (k.q.own?.eye ?? 0), 6),
    feetOf = (k: Actor) => ownPart(k, k.s.pas),
    /** with a man running at him it is his nerve and his hands, and on his line it is his reflexes */
    bravely = (k: Actor) => keeping(k, K.keeps ? bar + (coolOf(k) + handsOf(k)) / 2 : k.s.kee),
    inAir = (p: Actor) => effOf(p, p.s.str + (p.q.own?.air ?? 0)),
    /** how well he sees what is coming, 0 to 1. A tired man sees it later. */
    sees = (p: Actor) => cl(((p.s.def + (p.q.own?.read ?? 0)) * (0.8 + (0.2 * p.cond) / 100) - 30) / 65, 0, 1),
    /** he looks up and moves again every so many quarters of a second: one who reads the game at once, a slow one after nearly a second */
    looks = (p: Actor) => (p.role === 'GK' ? 2 : Math.max(1, Math.round(4.6 - 4 * sees(p)))),
    /** how readily he goes in, and how hard he works, about -1 to 1 */
    bite = (p: Actor) => cl(((p.q.own?.bite ?? 60) - 60) / 35, -1, 1),
    /** how well a man reads the game going forward, 0 to 1: vision, coolness and positioning */
    clever = (p: Actor) => cl((p.s.vis * (0.85 + (0.15 * p.cond) / 100) - 35) / 45, 0, 1),
    /** three of his own that the blended ones would hide, and a tired man has less of them: how much he sees, how cool he stays, and his first touch */
    tired = (p: Actor) => 0.9 + (0.1 * p.cond) / 100,
    eyes = (p: Actor) => (p.s.vis + (p.q.own?.eye ?? 0)) * tired(p) + boost(p.t, 2) * 12,
    cool = (p: Actor) => (p.s.vis + (p.q.own?.cool ?? 0)) * tired(p) + boost(p.t, 2) * 12,
    touching = (p: Actor) => (p.s.tec + (p.q.own?.touch ?? 0)) * tired(p),
    work = (p: Actor) => cl(((p.q.own?.work ?? 65) - 65) / 30, -1, 1);
  let held = 0, // seconds the man with the ball has had it
    cov = null as Actor | null, // who covers behind the man who goes to the ball
    slide = null as { by: number; on: number; /** seconds until he gives up */ left: number } | null,
    presser = -1;
  /** what everybody has seen */
  const seeing = new Sight(),
    knows = (p: Actor, q: Actor): boolean => !K.scan || p.role === 'GK' || q.i === p.from || seeing.knows(p.i, q.i, M_.t),
    /** the man who has just received it, with his back to where he wants to go: which way he looks, and for how long */
    back = { by: -1, left: 0, x: 0, y: 0 },
    /** he has it with a man at his back and has not turned: he keeps his body in between */
    pinned = { by: -1, on: -1, left: 0 };
  M_.glance = (i) => (M_.t < seeing.until[i]! ? -seeing.side[i]! : 0);
  /** a first touch that has got away from him: it runs on from his foot in the next step */
  let ran = null as { by: number; vx: number; vy: number } | null;
  /** where he looks when he does not turn his head: at the ball, or, with it, where he is going */
  function watches(p: Actor, ow: Actor | null): [number, number] {
    let x = ball.x - p.x, y = ball.y - p.y;
    if (p === ow) {
      if (back.by === p.i && back.left > 0) return [back.x, back.y];
      x = (p.t ? -1 : 1) * 1.6 + p.vx * 0.3; y = p.vy * 0.3;
    }
    const n = hyp(x, y) || 1;
    return [x / n, y / n];
  }
  /** Everybody watches the ball, and now and then looks over his shoulder: the more he sees of the game, the more often. Half of them in every step. */
  function lookAround(ow: Actor | null, t0: Side): void {
    if (pinned.left > 0) { pinned.left -= DT; if (ow?.i !== pinned.by || hyp(P[pinned.on].x - ow.x, P[pinned.on].y - ow.y) > 4) pinned.left = 0; }
    if (back.left > 0 && ow?.i === back.by) {
      // with a man at his back he cannot turn
      const [z, d] = near(ow.x, ow.y, other(ow.t));
      back.left -= DT * (d < 2.4 && X_(ow.t, z.x) > X_(ow.t, ow.x) - 0.3 ? 0.35 : 1);
    }
    const coming = ball.f && ball.f.to !== undefined ? ball.f.to : -1;
    for (const p of P) {
      if (p.off || p.role === 'GK' || (tickN + p.i) % 2) continue;
      const [fx, fy] = watches(p, ow), see = eyes(p);
      seeing.sees(p.i, P, fx, fy, SIGHT.front, p === ow ? (X_(p.t, p.x) > 78 ? SIGHT.ahead : SIGHT.down) : SIGHT.up, M_.t);
      // the ball is at his feet in a moment: now he looks at nothing else
      if (M_.t < seeing.until[p.i]! + 0.25 || (coming === p.i && ball.f!.T - ball.f!.t < 0.35)) continue;
      const d = hyp(p.x - ball.x, p.y - ball.y);
      if (rnd() < glances(see) * DT * 2 * (p.t !== t0 ? 0.45 : coming === p.i ? 1.7 : p === ow ? 2.2 : d < 28 ? 1 : 0.5)) seeing.glance(p.i, P, fx, fy, reaches(see), M_.t, p === ow ? SIGHT.lifts : SIGHT.round);
    }
  }
  /** the men who hunt the ball with the first two, and whether the team is waiting for its moment */
  let pack: Actor[] = [],
    waiting = false,
    before = { own: -1, x: 0 };
  /** seconds left of a press that something has started */
  const cue: [number, number] = [0, 0],
    /** he has been told to keep to this man */
    kept: boolean[] = new Array(22).fill(false),
    /** the man he had last, when everybody has his own */
    his: number[] = new Array(22).fill(-1);
  const level: [number, number] = [-1, -1]; // where each back line stands
  const rises: [number, number] = [0, 0]; // and how fast that goes up, metres a second
  const height: [number, number] = [-1, -1]; // how high it has agreed to stand, -1 with the ball
  const usual: [number | undefined, number | undefined] = [undefined, undefined]; // average sharpness of each side, worked out again after a change
  /* ----- two formations: every player has a place, a role and a duty for each phase, and wears the ones that count now ----- */
  const phase: [0 | 1, 0 | 1] = [0, 0]; // 1 while the side has the ball
  /** who goes how far near their goal, and what the team tries. Worked out again whenever the tactics change. */
  const attack: [Attack, Attack] = [NOTHING, NOTHING];
  function faceOf(t: Side, slot: number, q: SquadPlayer, withBall: boolean): Face {
    const told = K.jobs && withBall ? attack[t].jobs[slot] : undefined;
    const tac = T[t].tac,
      form = (withBall && tac.formIn) || tac.form,
      roles = (withBall && tac.rolesIn) || tac.roles,
      duty = ((withBall && tac.dutyIn) || tac.duty)?.[slot] || 0,
      f = placesOf(form)[slot];
    // Defending is a centre-back's normal job, so a Defend duty does not pull him out of line with the others
    return { role: f[0], hu: f[1], hv: f[2], to: [f[1], f[2]], fit: slotFit(q, form, slot), duty: (told && told.why !== 'role' ? ([-1, 0, 1, 1] as const)[told.far] : roles && f[0] === 'DC' ? Math.max(0, duty) : duty) * K.roleDuty, habits: habitsOf(roles?.[slot], q.traits, q.style, slotsOf(form)[slot], K.roleHabits) };
  }
  function facesOf(t: Side, slot: number, q: SquadPlayer): [Face, Face] {
    const tac = T[t].tac,
      out = faceOf(t, slot, q, false);
    return [out, tac.formIn || tac.rolesIn || tac.dutyIn || (K.jobs && attack[t].jobs[slot]?.why !== 'role') ? faceOf(t, slot, q, true) : out];
  }
  function wear(p: Actor): void {
    const f = p.sides[phase[p.t]];
    p.role = f.role;
    p.hu = f.hu;
    p.hv = f.hv;
    p.fit = f.fit;
    p.duty = f.duty;
    p.habits = f.habits;
  }
  /** Both sides change formation when the ball changes hands. The players still have to run there. */
  function turn(t0: Side): void {
    for (const t of [0, 1] as const) {
      const now = t === t0 ? 1 : 0;
      if (phase[t] === now) continue;
      phase[t] = now;
      for (let i = t * 11; i < t * 11 + 11; i++) if (P[i].sides[0] !== P[i].sides[1]) wear(P[i]);
    }
  }
  function place(t: Side, slot: number, q: SquadPlayer): Actor {
    usual[t] = undefined;
    seeing.forget(t * 11 + slot);
    // puts a squad player into a slot
    const f = placesOf(T[t].tac.form)[slot],
      i = t * 11 + slot,
      was = P[i],
      sides = facesOf(t, slot, q),
      now = sides[phase[t]];
    const p: Actor = (P[i] = {
      i,
      t,
      slot,
      q,
      n: q.n,
      num: q.num,
      s: q.s,
      pos: q.pos,
      sides,
      role: now.role,
      hu: now.hu,
      hv: now.hv,
      fit: now.fit,
      mor: (0.94 + ((q.mor ?? 50) / 100) * 0.12) * (t === 0 && !o.neutral ? K.homeBoost : 1),
      duty: now.duty,
      cond: q.cond ?? 100,
      yel: 0,
      off: 0,
      g: 0,
      a: 0,
      rt: 6.2,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      stun: 0,
      run: 0,
      km: 0,
      nx: 0,
      ny: 0,
      nh: 0,
      ax: 0,
      ay: 0,
      ah: undefined,
      from: undefined,
      hurt: 0,
      came: 0,
      habits: now.habits,
      lift: 0,
    });
    if (was) {
      p.x = was.x;
      p.y = was.y;
    } else {
      const X = PW * f[1] * 0.68,
        y = 34 + (f[2] - 0.5) * 60;
      p.x = t ? PW - X : X;
      p.y = t ? PH - y : y;
    }
    return p;
  }
  ([o.home, o.away] as const).forEach((tm, i) => {
    const t = i as Side;
    T[t] = { n: tm.n, tac: { ...tm.tac }, fam: tm.fam ?? 60, boost: [0, 0, 0] };
    attack[t] = attackOf(T[t].tac, K);
    tm.xi.forEach((q, s) => place(t, s, q));
  });
  /* ----- settings that take time to settle after a change ----- */
  type Dials = { ment: number; line: number; width: number; compact: number; front: number };
  const dialsOf = (t: Side): Dials => ({ ment: T[t].tac.ment, line: T[t].tac.line, width: T[t].tac.width ?? 1, compact: T[t].tac.compact ?? 1, front: frontOf(T[t].tac) });
  const dials: [Dials, Dials] = [dialsOf(0), dialsOf(1)],
    moving: [{ from: Dials; left: number; shape: number; dip: number }, { from: Dials; left: number; shape: number; dip: number }] = [
      { from: dialsOf(0), left: 0, shape: 0, dip: 0 },
      { from: dialsOf(1), left: 0, shape: 0, dip: 0 },
    ];
  let clockWas = 0,
    setPlay = { t: 0 as Side, left: 0, by: -1, how: '' }; // the seconds after a set piece, for telling where goals come from
  function settle(): void {
    const gone = Math.max(0, M_.t - clockWas);
    clockWas = M_.t;
    for (const t of [0, 1] as const) {
      const m = moving[t];
      if (m.left <= 0 && m.shape <= 0) continue;
      m.left = Math.max(0, m.left - gone);
      m.shape = Math.max(0, m.shape - gone);
      const to = dialsOf(t),
        u = m.left / (K.settle || 1),
        v = m.shape / (K.settleShape || 1);
      for (const k of ['ment', 'line', 'width', 'compact', 'front'] as const) dials[t][k] = to[k] + (m.from[k] - to[k]) * u;
      for (const p of mates_(t))
        if (p.sides[0].was || p.sides[1].was) {
          for (const f of p.sides)
            if (f.was) {
              f.hu = f.to[0] + (f.was[0] - f.to[0]) * v;
              f.hv = f.to[1] + (f.was[1] - f.to[1]) * v;
            }
          if (!m.shape) p.sides[0].was = p.sides[1].was = undefined;
          wear(p);
        }
      m.dip = Math.max(8 * u, 16 * v);
    }
  }
  const famOf = (t: Side) => T[t].fam - moving[t].dip;
  /** a low block: it waits in its own half. Before that was a choice: the old switch, or a tight team with a deep line. */
  const isLow = (t: Side) => !!T[t].tac.low || (K.guards ? startOf(T[t].tac) === 'low' : T[t].tac.compact === 2 && T[t].tac.line === 0);
  const counters = (t: Side) => (T[t].tac.win ? T[t].tac.win === 'counter' : T[t].tac.pass === 2 || !!T[t].tac.low);
  /** how far he is above or below an ordinary day right now */
  const sharpOf = (p: Actor) => cl((p.q.sharp ?? 0) + p.lift, -1.3, 1.3);
  /** the same against his own team, so it decides who gets the chances and not how many there are */
  const stands = (p: Actor): number => {
    if (p.q.sharp === undefined) return 0;
    const t = p.t;
    if (usual[t] === undefined) {
      const all = mates_(t).filter((z) => !z.off && z.role !== 'GK');
      usual[t] = all.reduce((a, z) => a + (z.q.sharp ?? 0), 0) / Math.max(1, all.length);
    }
    return cl(sharpOf(p) - usual[t]!, -1.3, 1.3);
  };
  /** how much better or worse than usual these two combine, about -0.5 to 0.5 */
  const bond = (p: Actor, q: Actor) => (p.q.knows && q.q.id !== undefined ? (p.q.knows[q.q.id] ?? 0.5) - 0.5 : 0);
  /** something happened that a player feels. Only for players whose conditions are known. */
  const feel = (p: Actor, by: number, why: string) => {
    if (!K.mood || p.q.sharp === undefined) return;
    p.lift = cl(p.lift + by * K.mood, -0.6, 0.6);
    log('mood', p.t, why, { who: p.num, factors: { change: by * K.mood, now: sharpOf(p) } });
  };
  let plain = -1; // the side whose instructions are left out, while the second look asks what one of its men would do without them
  const asks = (p: Actor, a: Ask) => p.t !== plain && !!p.q.ask && p.q.ask.includes(a);
  const stance = (p: Actor) => (asks(p, 'hard') ? 'hard' : asks(p, 'feet') ? 'feet' : p.q.t);
  /** picks between the values for -1, 0 and 1, and blends between them */
  const byMent = (m: number, lo: number, mid: number, hi: number) => (m >= 1 ? hi : m <= -1 ? lo : m === 0 ? mid : mid + (m > 0 ? hi - mid : mid - lo) * m);
  const mates_ = (t: Side) => P.slice(t * 11, t * 11 + 11);
  const X_ = (t: Side, x: number) => (t ? PW - x : x),
    Y_ = (t: Side, y: number) => (t ? PH - y : y);
  /* ----- the event record. It only watches: it never uses the random numbers or changes the play. ----- */
  const recording = o.record !== false,
    version: [number, number] = [0, 0],
    at = (p: { x: number; y: number }): [number, number] => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10];
  let openPass = null as MatchRecord | null, // a pass or cross still on its way
    spell = null as MatchRecord | null,
    spells = 0;
  /** the man who does something else because of his manager's instructions, while he does it: his number, or -1 */
  let credited = -1,
    dared = -1;
  function log(action: Action, team: Side, outcome: string, more: Partial<MatchRecord> = {}): MatchRecord {
    const e: MatchRecord = { seq: M_.rec.length, s: M_.t, half: M_.half, spell: spells, team, action, outcome, tac: version[team], ...more };
    if (e.who !== undefined && (action === 'dribble' ? e.who === dared && e.factors?.move !== undefined : e.who === credited && (action === 'pass' || action === 'cross' || action === 'shot'))) e.factors = { ...e.factors, yours: 1 };
    if (recording) M_.rec.push(e);
    return e;
  }
  const closePass = (outcome: string, second?: Actor) => {
    if (!openPass) return;
    openPass.outcome = outcome;
    openPass.to = at(ball);
    if (second) openPass.second = second.num;
    openPass = null;
  };
  const completed = (p: Actor) => {
    if (K.strictPasses && !openPass) return;
    if (K.realBall && p.t === offTeam && offSet.has(p.i)) return; // the flag goes up
    M_.st[p.t].ok++;
    closePass('complete', p);
  };
  const boost = (t: Side, k: 0 | 1 | 2) => T[t].boost[k]; // attack, defence, calm. Set by talks and shouts, and they fade
  const note = (k: EventKind, t: Side, i: number, x: string, big: boolean | number = 0) => {
    M_.ev.push({ m: minute(), k, t, i, n: P[i] ? P[i].n : '', x, big: big ? 1 : 0, s: [M_.score[0], M_.score[1]] });
  };
  const minute = (M_.minute = () => {
    return Math.floor(M_.t / 60) + 1;
  });
  const rate = (p: Actor, v: number) => {
    p.rt = cl(p.rt + v, 3, 10);
  };
  const outfield = (t: Side) => mates_(t).filter((p) => !p.off && p.role !== 'GK');
  const keeper = (t: Side) => {
    const k = P[t * 11];
    return k.off ? outfield(t)[0] : k;
  };
  const near = (x: number, y: number, t: Side, not?: number): [Actor, number] => {
    let b = null as unknown as Actor,
      bd = 1e9;
    for (let i = t * 11; i < t * 11 + 11; i++) {
      const p = P[i];
      if (p.off || i === not) continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
    return [b, Math.sqrt(bd)];
  };
  /** who takes it, chosen when the whistle goes, so that he can walk to the ball */
  function takerOf(D: Dead): Actor {
    const t = D.t,
      mates = outfield(t),
      by = (a: Actor, b: Actor) => hyp(a.x - D.x, a.y - D.y) - hyp(b.x - D.x, b.y - D.y);
    if (D.k === 'goalk') return keeper(t);
    if (D.k === 'corner') {
      const c = T[t].tac, w = c.takerLeft !== undefined && X_(1, D.x) < PW / 2 === D.y < 34 ? c.takerLeft : c.taker;
      return w !== undefined && !P[t * 11 + w].off ? P[t * 11 + w] : [...mates].sort((a, b) => (b.q.cro ?? b.s.pas) - (a.q.cro ?? a.s.pas))[0];
    }
    if (D.k === 'pen') {
      const listed = T[t].tac.pens?.map((i) => P[t * 11 + i]).find((z) => !z.off),
        w = T[t].tac.pen;
      return listed ?? (w !== undefined && !P[t * 11 + w].off ? P[t * 11 + w] : [...mates].sort((a, b) => b.s.sho - a.s.sho)[0]);
    }
    // near goal the best striker of the ball comes over, elsewhere whoever is nearest
    const X = X_(t, D.x);
    if (D.box && D.k === 'throw') return thrower(t);
    if (D.box && X < 78) return [...mates].filter((p) => p.role !== 'DC' && p.role !== 'ST').sort((a, b) => (b.q.cro ?? b.s.pas) - (a.q.cro ?? a.s.pas)).slice(0, 3).sort(by)[0] ?? [...mates].sort(by)[0];
    if (D.k === 'free' && hyp(PW - X, D.y - 34) < 27) return [...mates].sort((a, b) => b.s.sho + b.s.tec - a.s.sho - a.s.tec)[0];
    if (D.k === 'free' && X < 22) return near(D.x, D.y, t)[0];
    return [...mates].sort(by)[0];
  }
  /** who throws the long ones: the strongest who is not needed in the box */
  const thrower = (t: Side): Actor => { const all = outfield(t), some = all.filter((p) => p.role !== 'DC' && p.role !== 'ST'); return (some.length ? some : all).sort((a, b) => b.s.str - a.s.str || a.i - b.i)[0]; };
  /** Will this one be played into the box? Decided at the whistle, so that the tall men have time to come up. */
  function intoBox(D: Dead): boolean {
    const X = X_(D.t, D.x), c = T[D.t].tac;
    if (D.k === 'free' && K.boxKick) return X > 72 ? c.wideFree !== 'short' && hyp(PW - X, D.y - 34) > 24 : X > 58 && c.wideFree !== 'short' && rnd() < K.boxKick;
    if (D.k === 'throw' && K.longThrow && X > 80) return rnd() < K.longThrow * cl((thrower(D.t).s.str - 58) / 15, 0, 1);
    return false;
  }
  /** Who has come up for it, and for how many seconds more they stay. `to`: where the ball comes down. */
  const raid = { men: new Set<number>(), left: 0, t: 0 as Side, to: [0, 0] as [number, number] };
  function raids(t: Side, x: number, y: number): void {
    if (!K.stayFor) return;
    raid.men = new Set(outfield(t).filter((p) => X_(t, p.x) > 80 && hyp(p.x - x, p.y - y) < 22).map((p) => p.i));
    raid.men.delete(ball.own);
    raid.t = t;
    raid.left = K.stayFor;
    raid.to = [x, y];
  }
  /** how far from goal the defenders draw their line for a free kick that comes into the box, seen by the side that takes it */
  const freeLine = (D: Dead): number => cl(X_(D.t, D.x) + 13, 87, 96);
  /** the men in the wall, and where each stands */
  function wallOf(D: Dead): Map<Actor, [number, number]> {
    const at = new Map<Actor, [number, number]>(),
      t = other(D.t),
      X = X_(D.t, D.x),
      d = hyp(PW - X, D.y - 34);
    if (!K.wall || D.k !== 'free' || d > 32 || PW - X < 5) return at;
    const n = Math.round(cl(6 - (d - 16) * 0.16 - Math.abs(D.y - 34) * 0.12, 1, 5)),
      men = outfield(t).sort((a, b) => b.s.str - a.s.str || a.i - b.i).filter((p) => p.role !== 'DC' || n > 3).slice(0, n),
      gx = D.t ? 0 : PW,
      // it covers the near post
      gy = 34 + Math.sign(D.y - 34 || 1) * 1.6,
      L = hyp(gx - D.x, gy - D.y),
      ux = (gx - D.x) / L,
      uy = (gy - D.y) / L;
    men.forEach((p, i) => {
      const w = (i - (men.length - 1) / 2) * 0.65;
      at.set(p, [D.x + ux * 9.2 - uy * w, D.y + uy * 9.2 + ux * w]);
    });
    return at;
  }
  /** Where his run-up begins: behind the ball as seen from where he will send it, and to the side away from his kicking foot. A thrower stays on the line. */
  function markOf(D: Dead, p: Actor): [number, number] {
    if (D.k === 'throw') return [D.x, D.y];
    const X = X_(D.t, D.x),
      d = hyp(PW - X, D.y - 34),
      tx = D.k === 'corner' ? X_(D.t, 95) : d < 32 ? X_(D.t, PW) : X_(D.t, Math.min(PW, X + 30)),
      L = hyp(tx - D.x, 34 - D.y) || 1,
      ux = (tx - D.x) / L,
      uy = (34 - D.y) / L,
      // metres back and to the side
      [back, side] = D.k === 'pen' ? [5, 2] : D.k === 'goalk' ? [4, 2] : D.k === 'corner' ? [3, 1.8] : d < 32 ? [3.8, 2] : D.box || X > 58 ? [3.4, 1.6] : [2.2, 0.9],
      s = p.q.foot === 'left' ? -side : side;
    return [cl(D.x - ux * back + uy * s, -3, PW + 3), cl(D.y - uy * back - ux * s, -3, PH + 3)];
  }
  /** Where the taker of a set piece makes for: to the ball to put it down, back to his mark, he stands there until everybody is ready, then he runs up. */
  function runsUp(D: Dead, p: Actor): [number, number, number] {
    const late = D.n >= D.w + K.walkUp;
    if (!D.mark) {
      if (hyp(p.x - D.x, p.y - D.y) > 1.2 && !late) return [D.x, D.y, 1];
      D.mark = markOf(D, p);
    }
    const [mx, my] = D.mark;
    if (D.ready === undefined) {
      if (hyp(p.x - mx, p.y - my) > 0.6 && !late) return [mx, my, 0.94];
      D.ready = D.n;
    }
    // a moment in which he is still: longest before a penalty, short for a throw
    const wait = D.k === 'corner' && D.n < D.w + K.waitsBack && [...rest.keys()].some((i) => !P[i].off && X_(D.t, P[i].x) > 57); // the men who stay back are not back yet
    if (!D.go && !wait && D.n >= D.w && D.n - D.ready >= (D.k === 'pen' ? 1.5 : D.k === 'throw' ? 0.5 : 0.75)) D.go = true;
    if (!D.go) return [mx, my, 0.8];
    // he runs through the ball, he does not slow down to meet it
    const L = hyp(D.x - mx, D.y - my) || 1;
    return [D.x + ((D.x - mx) / L) * 2.5, D.y + ((D.y - my) / L) * 2.5, 1];
  }
  function setDead(k: Dead['k'], t: Side, x: number, y: number, wait: number): void {
    // fetching it, walking there, placing it: the clock runs and nothing is played
    M_.t += K.lost;
    // Give that lost playing time back at the end of the half.
    added += K.lost;
    updateAdded();
    offSet.clear();
    offDead = false;
    if (adv) {
      const { d, c, e, ruling } = adv;
      if (t !== c.t && k !== 'kick') {
        // nothing came of the advantage: he goes back to the foul
        [k, t, x, y, wait] = ['free', c.t, adv.x, adv.y, X_(c.t, adv.x) > 70 ? 6 : 3];
        adv = null;
        e.outcome = 'free kick';
        log('call', d.t, 'brought back', { who: d.num, second: c.num, from: at({ x, y }) });
        note('adv', c.t, c.i, `No advantage after all. Free kick for the foul on ${c.n}.`);
        punish(d, c, ruling);
      } else played();
    }
    // whoever is still to be booked is booked now
    for (const b of books.splice(0)) punish(b.d, b.c, afterAdvantage(b.ruling, k === 'kick' && M_.score[b.c.t] > b.goals));
    closePass(k === 'goalk' || k === 'throw' || k === 'corner' ? 'out' : 'stopped');
    dead = { k, t, x, y, w: wait, n: 0 };
    raid.left = 0;
    rest.clear();
    if ((K.boxKick || K.longThrow) && intoBox(dead)) {
      dead.box = true;
      dead.w = Math.max(wait, 7);
    }
    if (K.walkUp && k !== 'kick') dead.tk = takerOf(dead).i;
    // the man for a short corner walks over while the ball is fetched
    if (K.walkUp && k === 'corner' && T[dead.t].tac.cor === 'short')
      dead.sh = outfield(dead.t)
        .filter((p) => p.i !== dead!.tk && p.role !== 'DC')
        .sort((a, b) => hyp(X_(a.t, a.x) - 92, a.y - (dead!.y < 34 ? 10 : 58)) - hyp(X_(b.t, b.x) - 92, b.y - (dead!.y < 34 ? 10 : 58)))[0]?.i;
    walls = K.wall ? wallOf(dead) : walls;
    duel = freed = null;
    facing = M_.smother = null;
    beat.left = 0;
    log('restart', t, k, { from: at({ x, y }) });
    ball.own = -1;
    ball.f = null;
    ball.vx = ball.vy = 0;
    ball.x = x;
    ball.y = y;
    ball.z = 0;
    ball.last = t;
  }
  /** Where he stands for a kick-off: everybody lines up in the base shape, or else the one without the ball */
  function lineUp(p: Actor): [number, number] {
    const base = T[p.t].tac.base,
      home = base && base !== T[p.t].tac.form ? placesOf(base)[p.slot] : undefined;
    return [Math.min(50.5, (home ? home[1] : p.sides[0].hu) * PW * 0.72), 34 + ((home ? home[2] : p.sides[0].hv) - 0.5) * 60];
  }
  function kickoff(t: Side) {
    setDead('kick', t, 52.5, 34, 3);
  }
  /** `got`: how he took it, when it was passed to him */
  let offSet = new Set<number>(),
    offTeam: Side = 0,
    offDead = false;
  const flagOff = (q: Actor): boolean => {
    if (!K.realBall || q.t !== offTeam || !offSet.has(q.i)) return false;
    offSet.clear();
    M_.st[q.t].off++;
    closePass('offside');
    if (rnd() < 0.3) note('off', q.t, q.i, pk([`${q.n} is flagged offside.`, `The flag goes up against ${q.n}.`]));
    setDead('free', other(q.t), cl(q.x, 1, PW - 1), cl(q.y, 1, PH - 1), 4);
    return true;
  };
  function give(p: Actor, got?: { off: number; ready: number }) {
    if (flagOff(p)) return;
    offSet.clear();
    if (ball.own !== p.i) {
      if (P[ball.last] === undefined || ball.lt !== p.t) {
        counterT = 5;
        assist = -1;
        passCredit = false;
        lostBy = holder[other(p.t)];
        lostAt = M_.t;
        // he goes after it himself, or he does not
        wantsIt = K.goesBack > 0 && lostBy >= 0 && P[lostBy].role === 'WG' && rnd() < K.goesBack * willing(P[lostBy]);
      }
    }
    if (openPass) closePass(openPass.team === p.t ? 'won' : 'intercepted', p);
    ball.own = p.i;
    holder[p.t] = p.i;
    held = 0;
    ball.f = null;
    ball.lt = p.t;
    ball.vx = ball.vy = 0;
    ball.z = 0;
    const d = near(p.x, p.y, other(p.t))[1];
    think = ((d < 3 ? 0.7 : d < 7 ? 1.9 : 3.3) + rnd() * 1.4) * K.thinkTime * (K.thinkSkill ? 1 + K.thinkSkill * (p.s.pas - 50) : 1);
    const tempo = T[p.t].tac.tempo;
    if (tempo !== undefined) think *= [1.3, 1, 0.75][tempo];
    if (T[p.t].tac.win === 'keep' && counterT === 5) think *= 1.3;
    if (T[p.t].tac.win === 'counter' && counterT === 5) think *= 0.65;
    // in their box there is no time to look around: one touch, and he knows
    if (closeIn(p)) think = Math.min(think, 0.25 + rnd() * 0.5 * (1.4 - clever(p)));
    tackT = 0.9;
    ran = null;
    back.left = 0;
    if (got) {
      // the ball is further from his foot than another man's: he needs longer, and they get to it sooner
      think = Math.max(got.ready, think + (got.ready - 0.65) * 1.3);
      tackT = cl(0.9 - (got.off - 0.85) * 0.75, 0.2, 1.25);
    }
    // he puts his foot on it and lets the others move, when nobody is near him
    if (K.between && p.habits.slow && d > 3 && X_(p.t, p.x) > 45 && counterT <= 0) think *= 1 + 0.45 * p.habits.slow;
    // no time on the ball there: first time to somebody, and gone
    if (K.between && p.habits.spins < 0 && got && X_(p.t, p.x) > 40 && X_(p.t, p.x) < 84) think = Math.min(think, 0.3 - 0.3 * (1 + p.habits.spins) + got.off * 0.45);
    // two touches, never in a hurry: he gives it as soon as he has it, when there is somebody to give it to
    if (K.mids && p.habits.quick && X_(p.t, p.x) < 84) think = Math.min(think, Math.max(0.25, (got?.ready ?? 0.6) * 0.7) + 0.35 + (1 - p.habits.quick) * 1.5);
    // far from his goal and without his hands: he gets rid of it, a cool man a little later
    if (K.keeps && p.role === 'GK' && (X_(p.t, p.x) > 16.5 || Math.abs(p.y - 34) > 20.2)) think = Math.min(think, cl(0.35 + d * 0.05 + coolOf(p) * 0.008, 0.25, 1.2));
  }
  /** near enough to their goal to score, and not out by the goal line */
  const closeIn = (p: Actor): boolean => K.decisive > 0 && p.role !== 'GK' && X_(p.t, p.x) > 85 && hyp(PW - X_(p.t, p.x), p.y - 34) < 20;
  /** What a shot from there would be worth, as he sees it: the angle, who stands in the way, and who is on top of him */
  const sight = (t: Side, X: number, Y: number, free: number): number => K.trueChance ? worthAt(t, X_(t, X), Y_(t, Y), free) : xgAt(X, Y) * openFrom(t, X_(t, X), Y_(t, Y)) * (0.55 + 0.45 * cl(free / 5, 0, 1)) * 0.75;
  /** Somebody is about to shoot, or the ball is on its way to him in front of goal: who gets between him and the posts, and where. Worked out once a step for the side without the ball. */
  const screening = { at: -1, men: new Map<number, [number, number]>() };
  function screenOf(p: Actor): [number, number] | null {
    if (screening.at !== tickN) {
      screening.at = tickN;
      screening.men.clear();
      const f = ball.own < 0 ? ball.f : null, by = ball.own >= 0 ? P[ball.own] : f && f.k !== 'shot' && f.k !== 'clear' ? P[f.by] : null;
      if (by && facing !== by) {
        const t = other(by.t), bx = X_(t, f ? f.x : ball.x + by.vx * 0.4), y0 = Y_(t, f ? f.y : ball.y + by.vy * 0.4), d = hyp(bx, y0 - 34);
        if (d < 23 && bx > 1.5 && Math.abs(y0 - 34) < 17) {
          const ux = -bx / d, uy = (34 - y0) / d, side = Math.sign(34 - y0) || 1;
          // the first goes close to him, the second stands a little to the far side, the third in front of the goal
          const spots: [number, number, number][] = [[Math.min(2, d * 0.35), 0, 9], [Math.min(4.5, d * 0.55), 1.1 * side, 8], [Math.min(7.5, d * 0.7), -1 * side, 7]];
          for (const [n, [on, off, reach]] of spots.slice(0, Math.round(K.screens)).entries()) {
            // one is at the ball: before a second one goes there, whoever is free in front of goal gets a man
            if (n === 1 && K.marksFree)
              for (const q of outfield(by.t).filter((q) => q !== by && !(f && f.to === q.i) && X_(t, q.x) < 17 && Math.abs(q.y - 34) < 12).sort((a, b) => X_(t, a.x) - X_(t, b.x))) {
                const qx = X_(t, q.x), qy = Y_(t, q.y), away = Math.max(1, hyp(qx, qy - 34)), x = Math.max(0.8, qx - (qx / away) * 1.1 + cl(bx - qx, -0.6, 0.6)), y = qy + ((34 - qy) / away) * 1.1 + cl(y0 - qy, -0.6, 0.6);
                let his: Actor | undefined, least = 8;
                for (const z of outfield(t)) {
                  if (z.stun > 0 || screening.men.has(z.i) || (duel && duel.on === z.i)) continue;
                  const way = hyp(X_(t, z.x) - x, Y_(t, z.y) - y) + (1 - sees(z)) * 1.5 - (mark[z.i] === q.i ? 1.5 : 0);
                  if (way < least) { least = way; his = z; }
                }
                if (his) screening.men.set(his.i, [x, y]);
              }
            const x = bx + ux * on, y = y0 + uy * on + off; let best: Actor | undefined, least = reach;
            for (const z of outfield(t)) {
              if (z.stun > 0 || screening.men.has(z.i) || (duel && duel.on === z.i)) continue;
              // who reads the game well is there sooner, and nobody runs away from a free man nearer to the goal than the ball
              const zx = X_(t, z.x), his = mark[z.i] >= 0 && !P[mark[z.i]].off ? P[mark[z.i]] : undefined,
                needed = his && his !== by && X_(t, his.x) < bx - 1 && Math.abs(Y_(t, his.y) - 34) < 9 && hyp(his.x - z.x, his.y - z.y) < 4,
                way = hyp(zx - x, Y_(t, z.y) - y) + (1 - sees(z)) * 2 + (zx > bx + 1 ? 2 : 0) + (needed ? 4 : 0);
              if (way < least) { least = way; best = z; }
            }
            if (best) screening.men.set(best.i, [x, y]);
          }
        }
      }
    }
    return screening.men.get(p.i) ?? null;
  }
  /** Which part of the goal line the keeper keeps the ball from, seen from the ball: he covers what is within his reach to either side of him */
  function covered(x: number, y: number, dx: number, kz: number, ky: number, reach: number): [number, number] {
    const apart = hyp(kz, ky - y) || 0.01, mid = Math.atan2(ky - y, kz), half = Math.asin(Math.min(1, reach / apart)), to = (a: number) => y + dx * Math.tan(cl(a, -1.55, 1.55));
    return [to(mid - half), to(mid + half)];
  }
  /** What a shot with the foot is worth from here, between two ordinary men. Real football's numbers: how far, how wide, how many men are in the way, how close the next one is, and how much of the goal the keeper leaves open. */
  function worthAt(t: Side, x: number, y: number, free: number): number {
    const X = X_(t, x), dx = Math.max(0.4, PW - X), dy = Math.abs(y - 34), d = Math.max(1.5, hyp(dx, dy)), k = keeper(other(t));
    let men = 0;
    for (const z of outfield(other(t))) {
      const ahead = X_(t, z.x) - X, u = ahead / dx;
      if (z.stun > 0.5 || u < 0.03 || u > 1) continue;
      // how far he stands from the middle of what the ball can take to get between the posts, against half of its width there
      const gap = Math.abs(z.y - (y + (34 - y) * u)), half = GY * u + 0.45;
      men += cl(1.25 - (gap / half) * 0.9 - (gap > half ? (gap - half) * 2.5 : 0), 0, 1) * cl((ahead - 0.4) / 0.7, 0, 1); // at his shoulder he is not in the way yet
    }
    const angle = Math.atan2(Math.max(0, dy - 2.5), dx), usual = 1 / (1 + Math.exp(-(4.45 - 1.95 * Math.log(d) - 0.105 * Math.max(0, d - 9) + K.farShots * 0.1 * Math.max(0, d - 17) - 1.25 * angle))), kz = dx - (k.role === 'GK' && !k.off ? X_(k.t, k.x) : 0);
    let open = 1;
    if (k.role === 'GK' && !k.off && k.stun <= 0 && kz > 0.2) {
      const [a, b] = covered(x, y, dx, kz, k.y, 1.15 + cl(hyp(kz, k.y - y) / 25 - 0.16, 0, 1) * 4.2), lo = 34 - GY, hi = 34 + GY;
      open = 1 - Math.max(0, cl(b, lo, hi) - cl(a, lo, hi)) / (hi - lo);
    }
    // most of the goal is empty: all he has to do is hit it
    const empty = cl((open - 0.62) / 0.33, 0, 1), see = GY * 2 * Math.cos(Math.atan2(dy, dx)) / d, bare = cl(0.96 - 0.011 * d, 0, 0.96) * cl(see * 2.6, 0.05, 1);
    return cl((usual * (0.6 + 0.4 * cl(open / 0.35, 0, 1)) + Math.max(0, bare - usual) * empty) * Math.exp(-K.inTheWay * men * (1 - 0.4 * K.farShots * cl((d - 16) / 6, 0, 1))) * (1 - cl(d / 28, 0.12, 0.32) * (1 - cl((free - 0.5) / 2, 0, 1))), 0.004, 0.95);
  }
  /** Nobody but the keeper stands between him and the posts, and he is in front of them: 1 up to 12 metres out, 0 from 15 on */
  function opening(p: Actor): number {
    const X = X_(p.t, p.x), dx = PW - X, d = hyp(dx, p.y - 34);
    if (d > 15 || Math.abs(p.y - 34) > dx * 1.1 + 2) return 0;
    for (const z of outfield(other(p.t))) {
      const u = (X_(p.t, z.x) - X) / Math.max(0.5, dx);
      if (u > 0 && u < 1 && z.y > p.y + (34 - GY - p.y) * u - 0.4 && z.y < p.y + (34 + GY - p.y) * u + 0.4) return 0;
    }
    return cl((15 - d) / 3, 0, 1);
  }
  /** A ball that is not a shot and runs out behind the goal line runs out beside the goal: through the goal mouth it would be a goal, and nobody gave one. Returns where it is really going. */
  function besideGoal(x: number, y: number): [number, number] {
    const mouth = (v: number) => Math.abs(v - 34) < GY + 0.6, line = x < 0.3 ? 0 : x > PW - 0.3 ? PW : -1;
    if (line < 0) return [x, y];
    const out = line ? 1 : -1, part = cl((line - ball.x) / (x - ball.x || out), 0, 1), at = ball.y + (y - ball.y) * part;
    if (!mouth(at) && !mouth(y)) return [x, y];
    const side = Math.sign((Math.abs(ball.y - 34) > GY ? ball.y : at) - 34) || 1;
    return [line + out * 0.4, mouth(at) ? 34 + side * (GY + 1.1) : at];
  }
  /** a ball meant for one spot, that lands somewhere near it */
  function struck(p: Actor, to: { x: number; y: number }, wild: number, sp: number, more: Partial<Flight> & Pick<Flight, 'k'>): void {
    const ox = gs(wild),
      oy = gs(wild);
    fly(p, to.x + ox, to.y + oy, sp, { ...more, ...(K.grades && { clean: passGrade(hyp(ox, oy), hyp(to.x - p.x, to.y - p.y)) }) });
  }
  function fly(p: Actor, x: number, y: number, sp: number, o2: Partial<Flight> & Pick<Flight, 'k'>): void {
    if (K.realBall) {
      offSet.clear();
      if (!offDead && o2.k === 'pass') {
        offTeam = p.t;
        const limit = Math.max(offLine(p.t) + 0.5, X_(p.t, p.x));
        for (const z of mates_(p.t)) if (z !== p && !z.off && X_(p.t, z.x) > limit && X_(p.t, z.x) > PW / 2) offSet.add(z.i);
      }
      offDead = false;
    }
    let d = hyp(x - ball.x, y - ball.y);
    if (W.drift && o2.hi && o2.k !== 'shot') {
      // the wind takes a high ball along, bit by bit, so that nobody knows at the kick where it comes down
      const by = W.drift * cl(d / sp, 0.25, 2.2) ** 2 * (0.3 + rnd() * 0.9) * (M_.half % 2 ? 1 : -1);
      o2.wx = W.x * by;
      o2.wy = W.y * by;
    }
    if (K.realBall && o2.k !== 'shot') {
      const wx = o2.wx ?? 0, wy = o2.wy ?? 0, [a, b] = besideGoal(x + wx, y + wy);
      x = a - wx;
      y = b - wy;
      d = hyp(x - ball.x, y - ball.y);
    }
    ball.own = -1;
    ball.f = { x0: ball.x, y0: ball.y, x, y, T: Math.max(0.25, d / sp), t: 0, by: p.i, ...(K.realBall && o2.k !== 'shot' && { drag: o2.hi ? 0.1 : cl(d * 0.012, 0.08, 0.34) }), ...o2 };
    ball.lt = p.t;
    ball.vx = (x - ball.x) / Math.max(0.25, d / sp);
    ball.vy = (y - ball.y) / Math.max(0.25, d / sp);
  }

  /* ----- what a player with the ball does ----- */
  function lane(p: Actor, x: number, y: number) {
    // how open the line of a pass is, 0 to 1
    const dx = x - p.x,
      dy = y - p.y,
      L2 = dx * dx + dy * dy || 1,
      L = Math.sqrt(L2);
    let q = 1;
    for (let i = (other(p.t)) * 11, e = i + 11; i < e; i++) {
      const z = P[i];
      if (z.off) continue;
      const u = ((z.x - p.x) * dx + (z.y - p.y) * dy) / L2;
      if (u < 0.08 || u > 1.02) continue;
      const w = Math.abs((z.x - p.x) * dy - (z.y - p.y) * dx) / L,
        reach = 1 + u * L * 0.075;
      if (w < reach) q *= 0.35 + (0.65 * w) / reach;
    }
    return q;
  }
  let offT = [-1, -1],
    offV = [0, 0];
  const offLine = (t: Side) => {
      if (offT[t] !== tickN) {
        offT[t] = tickN;
        offV[t] = offRaw(t);
      }
      return offV[t];
    },
    offRaw = (t: Side) => {
      let a = 0,
        b = 0;
      for (let i = (other(t)) * 11, e = i + 11; i < e; i++) {
        const z = P[i];
        if (z.off) continue;
        const X = X_(t, z.x);
        if (X > a) {
          b = a;
          a = X;
        } else if (X > b) b = X;
      }
      return Math.max(b, X_(t, ball.x), PW / 2);
    };
  /** a keeper's own pace, which the others' races would squeeze to nothing: an ordinary one has 40 */
  const dash = (p: Actor): number => (K.keeps && p.role === 'GK' ? cl((p.s.pac - 40) * K.keeperPace, -0.7, 0.9) : 0);
  const topSpeed = (p: Actor) => (5.5 + dash(p) + (50 + (p.s.pac - 50) * K.speedSpread) * 0.029) * (0.78 + (0.22 * p.cond) / 100) * W.legs;
  /** what the first look found out that no instruction can change, for the second look to use again */
  let known = { g: 0, duel: null as ReturnType<typeof takeOn>, ground: null as Ground | null, cross: null as ReturnType<typeof crossTo> };
  /** a number worked out in the first look is remembered for the second */
  const memo: number[] = new Array(400).fill(NaN);
  function once(again: boolean, at: number, find: () => number): number {
    if (again && memo[at] === memo[at]) return memo[at];
    return (memo[at] = find());
  }
  /** what a man does when nobody has told him anything */
  const PLAIN: MatchSetup['home']['tac'] = { form: '4-4-2', ment: 0, pass: 1, press: 1, line: 1 };
  /** Would he have done something else without the instructions? Asked with the same luck, and nothing is used up. */
  function looksAgain(p: Actor, chosen: number): void {
    const side = T[p.t],
      tac = side.tac,
      habits = p.habits,
      n = M_.looks[p.t];
    taken.fill(0);
    tape = 2;
    plain = p.t;
    side.tac = PLAIN;
    p.habits = habitsOf(undefined, p.q.traits, p.q.style, slotsOf(T[p.t].tac.formIn || T[p.t].tac.form)[p.slot]);
    const else_ = decide(p, true);
    side.tac = tac;
    p.habits = habits;
    plain = -1;
    tape = 0;
    n.choices++;
    if (else_ !== chosen) n.yours++, (credited = p.num);
  }
  /** Since when the keeper waits for his men to get where they should be */
  let waits = { by: -1, from: 0 };
  /** The manager wants it short, or long. He gives them a moment to get there first. */
  /** The man he would give it to, of these: what he sees of it is his vision, and how far he can play it his distribution */
  function picks(p: Actor, men: Actor[], high: boolean, on = 0): Actor | undefined {
    const t = p.t, blind = overlooks(eyeOf(p), coolOf(p), cl(1.25 - near(p.x, p.y, other(t))[1] / 6, 0, 1)), feet = feetOf(p);
    let best: Actor | undefined, bu = -1e9;
    for (const q of men) {
      const far = hyp(q.x - p.x, q.y - p.y), x = q.x + q.vx * 0.8, y = q.y + q.vy * 0.8;
      // some of them he does not even see
      if (far < 5 || q.stun > 0 || (best && rnd() < blind * 1.1)) continue;
      const m: Man = { far, on: X_(t, q.x) - X_(t, p.x), room: near(x, y, other(t))[1], lane: high ? 1 : lane(p, x, y), high, air: high ? inAir(q) - 55 : 0 },
        u = worthPass(m, feet, p.habits.forward * 0.35 + on) + gs(blind) + (attack[t].start.row.includes(q.slot) ? 0.05 : 0);
      if (u > bu) bu = u, best = q;
    }
    return best;
  }
  /** He plays it, by hand or from his foot. `thrown`: a throw comes off nearly always. */
  function sends(p: Actor, q: Actor, pas: number, high: boolean, thrown = false): void {
    if (K.keeps && !thrown && rnd() < scuffs(feetOf(p), coolOf(p), high, cl(1.25 - near(p.x, p.y, other(p.t))[1] / 6, 0, 1))) {
      // it slides off his foot: along the ground to nobody, or high to somewhere else
      const low = !high || rnd() < 0.5, part = low ? 0.45 + rnd() * 0.45 : 0.6 + rnd() * 0.5, wild = high ? 10 : 4.5;
      return pass(p, q, pas, 0, !low, cl(p.x + (q.x - p.x) * part + gs(wild), 1, PW - 1), p.y + (q.y - p.y) * part + gs(wild));
    }
    pass(p, q, pas, 0, high);
  }
  /** he has just taken the ball in his hands, and wants to be quick with it */
  let quickBall = -1;
  /** He has it in his hands. Most of the time he lets everybody get up the pitch first. With a man free ahead of him, a manager who wants to break or a habit of his own, it goes at once. */
  function gathers(k: Actor, usual: number): void {
    think = usual;
    if (!K.keeps || k.role !== 'GK') return;
    const wish = (T[k.t].tac.win === 'counter' ? 0.45 : T[k.t].tac.win === 'keep' ? 0.02 : 0.12) + k.habits.quick * 0.5;
    // he has to see it first
    if (rnd() > wish * cl(1 + eyeOf(k) * 0.03, 0.2, 1.9) || !breaks(k).length) return;
    quickBall = k.i;
    think = cl(0.75 - eyeOf(k) * 0.01, 0.4, 1.2);
  }
  /** who is free up the pitch, within a throw or a quick kick */
  const breaks = (k: Actor): Actor[] => outfield(k.t).filter((q) => { const X = X_(k.t, q.x), d = hyp(q.x - k.x, q.y - k.y); return X > 24 && X < 74 && d > 14 && d < 52 && near(q.x, q.y, other(k.t))[1] > 5 && lane(k, q.x, q.y) > 0.4; });
  /** Outside his box he has only his feet, and somebody is on his way */
  function playsOut(p: Actor, pas: number): void {
    const t = p.t, [z, d] = near(p.x, p.y, other(t)), to = d > cl(7 - coolOf(p) * 0.12, 3.5, 11) ? picks(p, outfield(t).filter((q) => X_(t, q.x) < X_(t, p.x) + 32 && near(q.x, q.y, other(t))[1] > 5), false) : undefined;
    if (to) return void (log('sweep', t, 'played', { who: p.num, second: to.num, from: at(p) }), pass(p, to, pas, 0, false));
    // hurried and with a poor foot it does not go far
    const poorly = rnd() < cl(0.13 - feetOf(p) * 0.004 - coolOf(p) * 0.004 + (d < 3 ? 0.1 : 0), 0.01, 0.4), X = X_(t, p.x);
    log('sweep', t, poorly ? 'poor' : 'cleared', { who: p.num, second: z.num, from: at(p) });
    rate(p, poorly ? -0.05 : 0.06);
    const far = poorly ? 8 + rnd() * 10 : 28 + rnd() * 18 + feetOf(p) * 0.2;
    fly(p, X_(t, X + far), cl(p.y + (p.y > 34 ? 1 : -1) * (poorly ? gs(6) : 5 + rnd() * 24), -4, PH + 4), 19, { k: 'clear', hi: 1 });
  }
  function keeperPlays(p: Actor, how: 'short' | 'long', pas: number): void {
    const t = p.t,
      free = (q: Actor) => near(q.x, q.y, other(t))[1],
      men = outfield(t);
    if (waits.by !== p.i || M_.t - waits.from > 12) waits = { by: p.i, from: M_.t };
    const patient = M_.t - waits.from < 3.5;
    if (rnd() < (how === 'short' ? 0.95 : 0.06)) {
      const c = men.filter((q) => X_(t, q.x) < 48 && hyp(q.x - p.x, q.y - p.y) > 5 && hyp(q.x - p.x, q.y - p.y) < 36).sort((a, b) => Math.min(9, free(b)) + (attack[t].start.row.includes(b.slot) ? 3 : 0) - Math.min(9, free(a)) - (attack[t].start.row.includes(a.slot) ? 3 : 0));
      // nobody is really free: he plays it all the same, and that is the risk
      if (K.keeps && c.length && (free(c[0]) > 6 || !patient)) return sends(p, picks(p, c.filter((q) => !patient || free(q) > 5), false) ?? c[0], pas, false);
      if (c.length && (free(c[0]) > 6 || !patient)) return pass(p, c[c.length > 1 && free(c[1]) > 7 && rnd() < 0.45 ? 1 : 0], pas, 0, false);
      if (patient) return void (think = 0.5);
    }
    if (patient && men.filter((q) => X_(t, q.x) > 45).length < 5) return void (think = 0.5);
    // to whoever is best in the air up there
    const up = men.filter((q) => X_(t, q.x) > 42).sort((a, b) => eff(b, 'str') + (b.role === 'ST' ? 12 : 0) - eff(a, 'str') - (a.role === 'ST' ? 12 : 0)),
      to = (K.keeps ? picks(p, up, true) : up[rnd() < 0.65 ? 0 : 1]) ?? up[0] ?? men[men.length - 1];
    sends(p, to, pas * 0.9, true);
  }
  /** Returns the option he takes. `again`: only say which one it would be. */
  function decide(p: Actor, again = false): number {
    const t = p.t,
      tac = T[t].tac,
      X = X_(t, p.x),
      Y = Y_(t, p.y),
      [, od] = near(p.x, p.y, other(t)),
      // what he sees decides whom he can play it to. It does not count a second time here.
      vis = (K.scan ? effOf(p, 66) : eff(p, 'vis')) * (0.76 + famOf(t) / 265) + boost(t, 2) * 12,
      pas = K.keeps && p.role === 'GK' ? cl(hand(p, p.s.pas) + feetOf(p) * K.keeperFeet, 5, 113) : eff(p, 'pas'),
      press_ = cl(1.25 - od / 5, 0, 1);
    if (K.keeps && p.role === 'GK') {
      if (X > 16.5 || Math.abs(p.y - 34) > 20.2) { playsOut(p, pas); return -1; }
      if (quickBall === p.i) {
        quickBall = -1;
        const to = picks(p, breaks(p), false, 0.006);
        if (to) {
          const d = hyp(to.x - p.x, to.y - p.y);
          log('throw', t, d > 34 ? 'kicked' : 'thrown', { who: p.num, second: to.num, from: at(p) });
          sends(p, to, pas, d > 34, d <= 34);
          return -1;
        }
      }
    }
    if (p.role === 'GK' && attack[t].end.keeperBall !== 'mixed') {
      keeperPlays(p, attack[t].end.keeperBall as 'short' | 'long', pas);
      return -1;
    }
    if (p.role === 'GK') {
      const c = mates_(t).filter((q) => !q.off && q !== p && near(q.x, q.y, other(t))[1] > 7 && X_(t, q.x) < 48);
      if (c.length && rnd() < [0.85, 0.62, 0.3][tac.pass]) {
        sends(p, (K.keeps && picks(p, c, false)) || pk(c), pas, false);
        return -1;
      }
      sends(
        p,
        (K.keeps && picks(p, outfield(t).filter((q) => X_(t, q.x) > 35), true)) || pk(
          outfield(t)
            .filter((q) => X_(t, q.x) > 35)
            .concat(outfield(t).slice(-2)),
        ),
        pas * 0.9,
        true,
      );
      return -1;
    }
    if (facing === p) {
      beatKeeper(p);
      return -1;
    }
    // through on goal: nothing to think about until he is close enough to finish
    if (X > 52 && PW - X > 13 && through(p)) {
      think = 0.3;
      return -1;
    }
    let best: () => void = () => {},
      bu = -1e9,
      took = -1;
    if (K.secondLook && !again) {
      for (const l of luck) l.length = 0;
      memo.fill(NaN);
      tape = 1;
    }
    seat = 66;
    const add = (u: number, f: () => void) => {
      u += gs(0.0035 + (100 - vis) * 0.00011) * K.muddle;
      if (u > bu) {
        bu = u;
        took = seat;
        best = f;
      }
    };
    let g = again ? known.g : K.trueChance ? worthAt(t, p.x, p.y, od) * (1 - watched(p) * K.crampShot * 0.4) * (1 + K.sharpShot * stands(p)) : xgAt(X, Y) * (1 - press_ * 0.45) * (0.45 + 0.55 * lane(p, t ? 0 : PW, 34)) * openAt(p) * (K.rangeBoost && PW - X > 14 ? 1 + K.rangeBoost * cl((PW - X - 14) / 6, 0, 1) : 1) * (1 - watched(p) * K.crampShot) * (1 + K.sharpShot * stands(p));
    known.g = g;
    // he has come inside with the ball on his good foot
    const came = K.inside > 0 && inward.by === p.i && inward.left > 0,
      /** a shot is worth less to him from the side of his other foot */
      footed = K.wrongCross && suits(p, t ? 0 : PW, 34) === (p.q.foot === 'left' ? 1 : -1) ? 1 - poor(p) * 0.35 - 0.2 * p.habits.avoid : 1,
      away = hyp(PW - X, Y - 34);
    // bent around the men in front of him they are less in the way, and the angle costs him less
    if (came && bends(p, X, away)) g += Math.max(0, xgAt(PW - away, 34) * (K.rangeBoost ? 1 + K.rangeBoost * cl((PW - X - 14) / 6, 0, 1) : 1) * (K.trueChance ? 0.6 : 1) - g) * K.bend;
    const flank = K.standUp > 0 && Math.abs(Y - 34) > 11 && X > 50 && (p.role === 'WG' || p.role === 'ST' || p.role === 'FB'),
      had = hold.by === p.i ? hold.was : '';
    const way = plain === t ? NOTHING : attack[t],
      end = way.end,
      out = PW - X > 17.5; // outside the box
    // In their box everything is measured by the shot that comes of it, his own as well as a team-mate's.
    const box = closeIn(p),
      /** how real the chance is that he has now, 0 to 1 */
      real = box ? Math.max(cl((g * footed - 0.07) / 0.05, 0, 1), opening(p)) : 0,
      /** what it is worth to have the ball there a moment later, when they have closed in */
      later = (qx: number, qy: number, free: number) => 0.018 + 0.75 * sight(t, qx, qy, free);
    const told = asks(p, 'shoot more') ? 'shoot' : asks(p, 'simple') ? 'simple' : p.q.b,
      hab = p.habits;
    if (X > (told === 'shoot' || end.longShots === 2 ? 70 : 74) && Math.abs(Y - 34) < 24)
      add(
        g * footed * 0.8 + (out ? K.farShots * (0.007 * cl(finisher(p, away) * 2, -1, 1) - 0.03 * cl((away - 26) / 5, 0, 1)) : 0) + K.decisive * (real - (box && g < 0.05 && !real ? 0.4 : 0)) + (came ? K.curler * /* who comes inside and likes to bend it is there for this */ (1 + 1.6 * hab.inside * cl(hab.curl * 2, 0, 1)) * cl((27.5 - away) / 7, 0, 1) * cl((PW - X - 7) / 6, 0, 1) * cl(0.4 + (striking(p, away) - 45) / 25, 0.2, 1.6) * cl(openAt(p) * 1.6, 0.3, 1) : 0) + (told === 'shoot' ? 0.006 : told === 'simple' ? -0.003 : 0) + (asks(p, 'shoot less') ? -0.009 : 0) + hab.shoot + (out ? 0.003 * hab.afar : 0) + /* in front of the box with a sight of goal: that is what he came for */ (out && K.between && hab.afar && p.role === 'CM' ? K.fromEdge * hab.afar * cl((28 - away) / 7, 0, 1) * cl(openAt(p) * 1.6, 0.2, 1) : 0) + (K.picksShot && p.role === 'ST' ? K.picksShot * clever(p) * (g > 0.11 ? 1 : g < 0.05 && hab.shoot < 0.003 ? -1 : 0) : 0) + (tac.cor === 'edge' && setPlay.left > 0 && setPlay.t === t && X < 91 ? 0.04 : 0) + tac.ment * 0.0015 - (g < 0.06 ? K.longShotReluctance : K.shotReluctance * (K.trueChance ? 1 - real : 1)) +
        // what the manager asks for: at first sight or only when it is a good one, and from how far
        (end.patience === 0 ? 0.35 : end.patience === 2 ? -1 : 0) * K.patience * cl(1.25 - g * 4, 0, 1) + (out ? (end.longShots === 2 ? 0.2 : end.longShots === 0 ? -1 : 0) * K.fromFar : 0),
        // with only the keeper to beat he is as patient as ever, but finishes better
        () => K.rush && onlyKeeper(p) && keeper(other(t)).role === 'GK' ? finish(p) : shoot(p, K.alone && onlyKeeper(p) ? Math.min(0.6, g * (1 + K.alone)) : g, 0),
      );
    const line = offLine(t),
      // a team-mate with a better sight of goal, for a man who looks up
      square = K.unselfish && !box && p.role === 'ST' && X > 82 ? better(p, g, line) : null,
      fwd = counterT > 0 && counters(t) ? K.breakDrive : 1,
      ambition = hab.forward + (asks(p, 'risk') ? 0.02 : 0) + (K.centres && p.role === 'DC' ? K.centres * looksUp(p.s.pas, eyes(p)) : 0),
      drawn = K.centres > 0 && p.role === 'DC' && held > 1 && od < 7 && od > 1.2,
      safe = hab.simple + (counterT > 0 && tac.win === 'keep' ? 0.0015 : 0),
      lossT = threat(PW - X, PH - Y);
    for (const q of mates_(t)) {
      if (q === p || q.off || !knows(p, q)) continue;
      seat = q.slot;
      const lead = 0.5 + hyp(q.x - p.x, q.y - p.y) / 34,
        qx = cl(q.x + q.vx * lead, 1, PW - 1),
        qy = cl(q.y + q.vy * lead, 1, PH - 1),
        d = hyp(qx - p.x, qy - p.y);
      if (d < 4 || d > 52) continue;
      const QX = X_(t, qx),
        QY = Y_(t, qy),
        offs = X_(t, q.x) > Math.max(line + 0.5, X) && X_(t, q.x) > PW / 2;
      // a man who is clearly off is seen by everybody
      if (offs && rnd() < K.seesOffside + vis / 260 + (K.holds ? cl((X_(t, q.x) - line - 0.5) * 0.12, 0, 0.4) : 0)) continue;
      // a man who has to be played in behind the last defender must be spotted, like any other through ball
      if (K.slips < 1 && !offs && QX > line + 1.5 && QX > 62 && rnd() > K.slips * (0.4 + vis / 100) * (1 - watched(q)) ** 2) continue;
      const long = d > 27,
        o1 = once(again, seat, () => near(qx, qy, other(t))[1]),
        ln = once(again, 72 + seat, () => (long ? 0.55 + 0.45 * lane(p, qx, qy) : lane(p, qx, qy)));
      const free = K.crowd && QX > 80 ? once(again, 144 + seat, () => 1 / (1 + K.crowd * Math.max(0, crowdAt(qx, qy, other(t)) - 1))) : 1;
      const pair = once(again, 216 + seat, () => bond(p, q)),
        ok = (K.feet && suits(p, qx, qy) === (p.q.foot === 'left' ? 1 : -1) ? 1 - (poor(p) * 0.09 + hab.avoid * 0.12) * (0.3 + press_) : 1) * free * (QX > 72 ? (1 - watched(q)) * (1 + K.sharpFind * stands(q)) : 1) * cl(
          (1 + K.understanding * 0.25 * pair) *
          (0.985 - d * (0.0125 - pas * 0.000085)) *
            ln *
            (o1 < 1.5 ? 0.62 : o1 < 3.5 ? 0.84 : 1) *
            (1 - press_ * 0.16) *
            (long ? 0.78 : 1),
          0.04,
          0.97,
        ),
        v = (box && QX > 80 ? later(QX, QY, o1) : threat(QX, QY)) * (1 + K.understanding * pair),
        prog = (QX - X) / 100;
      let u =
        ok * v -
        (1 - ok) * (lossT * 0.55 + 0.006) +
        prog * (0.019 + ([0.009, 0.019, 0.035][tac.pass] - 0.019) * K.directness) * fwd * ok +
        tac.ment * prog * 0.003 +
        ambition * prog * (asks(p, 'risk') ? 1 : ok);
      if (tac.pass === 0 && d < 20) u += 0.0055 * K.directness * ok;
      if (told === 'simple' && d < 18) u += 0.004 * ok;
      if (safe && d < 18) u += safe * ok;
      if (hab.long && d > 26 && QX > X + 8) u += 0.014 * ok;
      // he has drawn somebody out: now the man who is free because of it
      if (drawn && o1 > 4 && QX > X + 3) u += 0.009 * K.centres * cl(eyes(p) / 65, 0.4, 1.4) * ok;
      if (K.mids && hab.sides && Math.abs(qy - p.y) > 26 && o1 > 4) u += 0.016 * K.mids * hab.sides * ok;
      // everybody looks for the man who is always free
      if (K.mids && q.habits.free && d < 25 && o1 > 2.5 && X < 80) u += 0.004 * K.mids * q.habits.free * ok;
      if (tac.pass === 2 && d < (K.directness > 1 ? 13 : 10)) u -= 0.002 * K.directness;
      if (long && K.longCare) u -= K.longCare * (1 - ok);
      // the far side is open: over there he has time
      if (K.switchPlay && Math.abs(qy - p.y) > 28 && o1 > 6 && QX > 40) u += K.switchPlay * cl((o1 - 6) / 7, 0, 1) * ok;
      if (q.role === 'GK') u -= 0.006;
      if (way.list.length) u += wanted(way, p, q, X, QX, d) * ok;
      if (M_.joins[t]?.by === q.i && (QX > X - 1 || had === 'shield')) u += K.joinPass * ok * (had === 'shield' ? 2.5 : 1); // he has kept it for exactly this
      else if (K.joinPass && had === 'shield' && QX < X + 2) u += K.joinPass * ok * (1 + clever(p));
      if (K.joins && hab.back && press_ < 0.8 && Math.abs(QY - 34) < Math.abs(Y - 34) - 4 && d < 24) u += 0.004 * hab.back * ok;
      if (K.joins && q.i === p.from && q.habits.back) u += K.joinPass * q.habits.back * ok;
      if (end.pressed !== 'mixed' && press_ > 0.2 && X < 74)
        u += end.pressed === 'through' ? K.pressTold * press_ * (d < 20 ? ok : long ? -1 : 0) : K.pressTold * press_ * (long && QX > X + 15 ? 1 + K.longCare * 10 : d < 20 ? -0.6 : 0);
      if (end.way !== 'any' && X > 32) u += K.wayTold * (towards(end.way, QY) - towards(end.way, Y) * 0.3) * ok;
      if (end.switches !== 1 && Math.abs(qy - p.y) > 28 && d > 24) u += end.switches ? (QX > 38 && o1 > 4 ? K.switchTold * ok : 0) : -K.switchTold;
      // and for the one who bursts out of midfield, while he is on his way
      if (K.mids && q.habits.gap && q.run > 0 && QX > X - 4) u += 0.014 * K.mids * ok;
      if (way.leads === q.slot && counterT > 0 && QX > X) u += K.leadTold * ok;
      // two men are on him, so somebody else is free
      if (had === 'shield' && d < 26 && o1 > 4) u += K.leftFree * cl((o1 - 3) / 5, 0, 1) * (0.4 + vis / 110) * ok;
      // he has turned round: back to somebody who can see the whole pitch, or over to the other side
      if (had === 'back' && o1 > 3 && (QX < X + 6 || Math.abs(QY - Y) > 24)) u += K.leftFree * 1.8 * ok;
      if (square && square.q === q) u += K.unselfish * square.more * clever(p) * ok;
      if (q.i === p.from) u += K.oneTwo && q.run > 0 && QX > X ? 0.006 * ok * (1 - watched(q)) : -0.002;
      add(u, () => pass(p, q, pas, press_, long, qx, qy, offs, { p: ok, factors: { pressure: press_, distance: d, lane: ln, marked: o1, passing: pas, energy: p.cond, familiarity: famOf(t) } }));
    }
    if (K.holeSeen && X > 30)
      for (const q of mates_(t)) {
        // their centre-back has gone with his man, and somebody runs into the gap he has left: a short ball in there, if he sees it
        if (q === p || q.off || !inHole(q) || !knows(p, q)) continue;
        seat = 22 + q.slot;
        const from = X_(t, q.x), TX = Math.min(PW - 8, Math.max(from + 3, line + 4)), TY = Y_(t, holeFor[q.i]!.y) * 0.8 + 6.8, tx = X_(t, TX), ty = Y_(t, TY), d = hyp(tx - p.x, ty - p.y);
        if (from > line + 0.3 || line - from > 12 || d < 6 || d > 34 || TX < X + 3 || rnd() > K.holeSeen * (0.25 + vis / 130)) continue;
        const time = (z: Actor, late: number) => hyp(z.x - tx, z.y - ty) / topSpeed(z) + late,
          rival = mates_(other(t)).reduce((a, z) => (z.off ? a : Math.min(a, time(z, z.role === 'GK' ? 0.9 : 0.55))), 99),
          race = cl(0.5 + (rival - time(q, 0)) * 0.4, 0.02, 0.95), ok = race * cl(1.02 - d * (0.0165 - pas * 0.00011), 0.1, 0.95) * (1 - press_ * 0.3) * (0.5 + 0.5 * lane(p, tx, ty)),
          u = ok * threat(TX, TY) - (1 - ok) * (lossT * 0.4 + 0.005) + ambition * 0.15 + K.holePass * ok + 0.006 * hab.killer;
        add(u, () => {
          q.run = Math.max(q.run, 2);
          pass(p, q, pas, press_, false, tx, ty, false, { p: ok, factors: { through: 1, race, pressure: press_, distance: d, passing: pas, energy: p.cond, familiarity: famOf(t) } });
          if (ball.f) ball.f.behind = true;
        });
      }
    if (K.throughBalls && X > 18)
      for (const q of mates_(t)) {
        // into the space behind the line, for a runner who can win the race
        if (q === p || q.off || (q.role !== 'ST' && q.role !== 'WG' && q.run <= 0) || !knows(p, q) || (K.holeSeen && inHole(q))) continue;
        seat = 22 + q.slot;
        const from = X_(t, q.x);
        if (from > line + 0.3 || line - from > 9 || line > 80) continue;
        if (rnd() > (K.slips < 1 ? (1 - watched(q)) ** 2 : 1) * (1 + K.understanding * 1.5 * bond(p, q) + K.sharpFind * stands(q)) * K.throughBalls * (1 + 1.6 * hab.killer) * (way.list.length && sets(t, 'through ball', q) ? 8 : 1) * (way.leads === q.slot && counterT > 0 ? 3 : 1) * (q.q.ask ? (asks(q, 'behind') ? K.behindSeen : asks(q, 'short') ? 0.4 : 1) : 1) * (end.pressed === 'over' && X < 74 ? 1 + 2 * press_ : 1) * cl((PW - line - K.spaceFrom) / 10, 0, 3) * (0.4 + vis / 100) * (inHole(q) ? 8 : 1) * (counterT > 0 && counters(t) ? K.breakBonus : 1)) continue; // he has to see it
        const TX = Math.min(PW - 11, line + 6 + (PW - line) * 0.22),
          TY = Y_(t, q.y) + (34 - Y_(t, q.y)) * 0.3,
          tx = X_(t, TX),
          ty = Y_(t, TY),
          d = hyp(tx - p.x, ty - p.y);
        if (d < 12 || d > 50) continue;
        const time = (z: Actor, late: number) => hyp(z.x - tx, z.y - ty) / topSpeed(z) + late,
          rival = once(again, seat, () => mates_(other(t)).reduce((a, z) => (z.off ? a : Math.min(a, time(z, z.role === 'GK' ? 0.9 : 0.55))), 99));
        const race = cl(0.5 + (rival - time(q, q.run > 0 ? 0 : 0.3)) * 0.4, 0.02, 0.95),
          ok = race * cl(1.02 - d * (0.0165 - pas * 0.00011), 0.1, 0.95) * (1 - press_ * 0.3) * (0.6 + 0.4 * once(again, 72 + seat, () => lane(p, tx, ty)));
        const u = ok * threat(TX, TY) - (1 - ok) * (lossT * 0.4 + 0.005) + ambition * 0.15 + (timed(q) ? K.behindTold * ok : 0) + (K.mids && q.habits.gap && q.run > 0 ? 0.014 * K.mids * ok : 0) + 0.006 * hab.killer + (counterT > 0 && counters(t) ? 0.004 : 0) + (tac.pass - 1) * 0.002 + (way.list.length && sets(t, 'through ball', q) ? K.ideaPass * ok : 0) + (way.leads === q.slot && counterT > 0 ? K.leadTold * ok : 0) + (end.pressed === 'over' && X < 74 ? K.pressTold * press_ : 0);
        add(u, () => {
          q.run = Math.max(q.run, 2.5);
          pass(p, q, pas, press_, d > 27, tx, ty, false, { p: ok, factors: { through: 1, race, pressure: press_, distance: d, passing: pas, energy: p.cond, familiarity: famOf(t) } });
          if (ball.f) ball.f.behind = true;
        });
      }
    if (K.thread && X > 62 && X < 96 && line > 78)
      for (const q of mates_(t)) {
        // no room for a long one here: between two defenders, for a man already on his way
        if (q === p || q.off || q.role === 'GK' || q.role === 'DC' || !knows(p, q)) continue;
        seat = 44 + q.slot;
        const from = X_(t, q.x);
        if (from > line + 0.3 || line - from > 7 || Math.abs(q.y - 34) > 20) continue;
        if (rnd() > (came ? K.slipIn : 1) * K.thread * (1 + 1.6 * hab.killer) * (way.list.length && sets(t, 'through ball', q) ? 5 : 1) * (0.3 + vis / 130) * (q.run > 0 ? 1.4 : 0.7) * (1 + K.sharpFind * stands(q)) * (1 - watched(q)) ** 2) continue;
        const TX = Math.min(PW - 6, line + 4.5),
          TY = Y_(t, q.y) + (34 - Y_(t, q.y)) * 0.2,
          tx = X_(t, TX),
          ty = Y_(t, TY),
          d = hyp(tx - p.x, ty - p.y);
        if (d < 6 || d > 24 || TX < X + 3) continue;
        const rival = once(again, seat, () => mates_(other(t)).reduce((a, z) => (z.off ? a : Math.min(a, hyp(z.x - tx, z.y - ty) / topSpeed(z) + (z.role === 'GK' ? 0.7 : 0.45))), 99));
        const race = cl(0.5 + (rival - hyp(q.x - tx, q.y - ty) / topSpeed(q) - (q.run > 0 ? 0 : 0.25)) * 0.5, 0.02, 0.95),
          ok = race * cl(1.02 - d * (0.018 - pas * 0.00011), 0.1, 0.95) * (1 - press_ * 0.3) * (0.35 + 0.65 * once(again, 72 + seat, () => lane(p, tx, ty))) * (1 - watched(q) * 0.5);
        add(ok * threat(TX, TY) - (1 - ok) * (lossT * 0.4 + 0.005) + ambition * 0.15 + (timed(q) ? K.behindTold * ok : 0) + (K.mids && q.habits.gap && q.run > 0 ? 0.014 * K.mids * ok : 0) + 0.006 * hab.killer + (tac.pass - 1) * 0.001, () => {
          q.run = Math.max(q.run, 2);
          pass(p, q, pas, press_, false, tx, ty, false, { p: ok, factors: { through: 1, race, pressure: press_, distance: d, passing: pas, energy: p.cond, familiarity: famOf(t) } });
          if (ball.f) ball.f.behind = true;
        });
      }
    seat = 67;
    if (K.takeOns) {
      const d = again ? known.duel : (known.duel = takeOn(p, X, Y));
      if (again) taken[67] = Math.max(0, luck[67].length - 4); // the luck of looking for a way past was used the first time
      if (d)
        add(
          d.p * (box ? later(d.X, d.Y, 2) : threat(d.X, d.Y)) - K.noDelay * real * (0.4 + 1.1 * poise(p)) - (X > 80 ? K.takeOnCare : 0) - (box ? K.dwell * held : 0) - (1 - d.p) * (lossT * 0.55 + 0.006) + K.takeOns * (1 - d.packed * 0.4) + (had === 'stand' ? K.stoodGo : flank ? -K.wideCare * cl(1.1 - flair(p) * 1.6 - hab.dribble * 60, 0, 1.6) : 0) - (flank ? (1 - 0.7 * hab.again) * K.varies * Math.max(0, storyOf(p).past + storyOf(p).lost - 1 - (M_.t * 8) / 5400) + (1 - hab.again) * K.sobered * Math.max(0, storyOf(p).lost - storyOf(p).past * 0.6) * 0.5 + (p.cond < 60 ? K.sobered : 0) : 0) - K.takeOnRest * (1 - 0.55 * hab.again) * (Math.exp(-(M_.t - (lastTry.get(p) ?? -1e4)) / 240) + Math.exp(-(M_.t - teamTry[t]) / 120)) + flair(p) * K.takeOnFlair + hab.dribble * 3 + d.likes + (told === 'run' ? 0.01 : told === 'simple' ? -0.012 : 0) + tac.ment * 0.002 + (counterT > 0 && counters(t) ? 0.002 : 0) + (end.takeOn - 1) * K.takeTold * (end.takeOn > 1 ? 0.6 + 0.4 * flair(p) : 1),
          () => {
            duel = d.duel;
            if (had === 'stand') duel.factors.stood = 1;
            think = 9; // nothing else to decide until this is over
          },
        );
    }
    const ahead = outAhead(p),
      tec = eff(p, 'tec') + p.s.pac * 0.25;
    seat = 68;
    add(
      (box ? later(Math.min(101, X + Math.min(3, ahead)), Y + (34 - Y) * 0.12, K.noDelay ? Math.max(0.5, od - 3.2 * real * poise(p)) : od) : threat(Math.min(102, X + Math.min(9, ahead)), Y + (34 - Y) * 0.12)) *
        cl(0.55 + (tec - 60) / 160 + (ahead - 4) * 0.05, 0.2, 0.97) -
        (ahead < 3 ? 0.006 : 0) -
        (ahead < 4 && X > 82 ? K.dribbleCare : 0) -
        (box ? K.dwell * held + K.noDelay * real * (0.4 + 1.1 * poise(p)) * (1 + Math.min(2, held)) : 0) +
        (ahead > 3 ? K.freshRun * fresh(p) * cl((X - 45) / 30, 0, 1) : 0) -
        lossT * (ahead < 4 ? 0.3 : 0.08) +
        0.0008 +
        (told === 'run' ? 0.005 : told === 'simple' ? -0.003 : 0) +
        // he takes it through their line himself, and gives it when somebody comes
        (K.centres && p.role === 'DC' ? K.centres * carries({ likes: hab.carry, cool: cool(p), feet: p.s.tec + (p.q.own?.dribble ?? 0), ahead, behind: staying(p), x: X }) : K.mids && hab.carry && X > 26 && X < 80 ? 0.032 * K.mids * hab.carry * cl((ahead - 2.5) / 4, -0.5, 1) : 0) +
        hab.dribble -
        // not through the man at his back
        (pinned.left > 0 && pinned.by === p.i ? 0.03 : 0),
      () => {
        log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { space: ahead, dribbling: tec, energy: p.cond } });
        think = box ? 0.25 + rnd() * 0.25 : 0.7 + rnd() * 0.5;
      },
    );
    seat = 69;
    if ((K.lowCross || K.cutBack) && X > 84 && Math.abs(Y - 34) > 7) {
      const cro = p.q.cro === undefined ? pas : effOf(p, p.q.cro),
        to = again ? known.ground : (known.ground = groundBall(p, X, Y, cro, press_));
      if (to)
        add(to.worth * (K.wrongCross && suits(p, to.x, to.y) === (p.q.foot === 'left' ? 1 : -1) ? 1 - cl(K.wrongCross * (0.35 + poor(p) * 0.5 + hab.avoid * 0.2), 0, 0.95) : 1) * kindWorth(end, to.cut ? 'cut' : 'low') * (end.crossFrom === 'line' && !to.cut && X < 97 ? 0.15 : 1) - (1 - to.ok) * (lossT * 0.4 + 0.004) + hab.cross, () => {
          M_.st[t].pas++;
          openPass = log('cross', t, 'open', { who: p.num, second: to.q.num, from: at(p), to: at(to), p: to.ok, factors: { ...(to.cut ? { cut: 1 } : { low: 1 }), pressure: press_, inBox: inBox(t), crossing: cro, ...(fresh(p) && { beaten: 1 }) } });
          assist = p.i;
          passCredit = true;
          const kick = K.feet ? footOf(p, to.x, to.y, press_) : undefined,
            wild = to.d * (0.075 - (p.q.cro === undefined ? cro : hand(p, p.q.cro)) * 0.0005) * (1 + press_ * 0.4) * footing(p, kick, 0.7);
          to.q.run = Math.max(to.q.run, 1.2);
          struck(p, to, wild, to.cut ? 16 : 19, { k: 'cross', to: to.q.i, hi: 0, ...kick });
        });
    }
    seat = 68;
    if (K.byline && X > 68 && X < 96 && Math.abs(Y - 34) > 12 && ahead > 3 && (p.role === 'WG' || p.role === 'FB' || p.role === 'ST'))
      // room down the side, and somebody in the middle to play it to: on to the goal line
      add((end.crossFrom === 'line' || (way.list.length && sets(t, 'cut-back', p)) ? 4.5 : end.crossFrom === 'early' ? 0.4 : 1) * K.byline * cl((ahead - 2) / 6, 0.2, 1) * (0.4 + 0.3 * inBox(t)) * (0.6 + p.s.pac / 180) * (1 + 2.2 * hab.outside) + hab.dribble - lossT * 0.1, () => {
        log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { line: 1, space: ahead, dribbling: tec, energy: p.cond } });
        drive.by = p.i;
        drive.left = 2.5;
        think = 0.6 + rnd() * 0.4;
      });
    seat = 72;
    if (K.inside && X > 64 && X < 96 && Math.abs(Y - 34) > (came ? 5 : 11) && (!came || (away > 20 && M_.t - inward.from < 4.5)) && (p.role === 'WG' || p.role === 'ST') && turnsIn(p)) {
      // his good foot is the inside one: he brings the ball there, if there is room
      const s = Y > 34 ? 1 : -1,
        room = once(again, 288, () => Math.min(near(X_(t, X + 3), Y_(t, Y - s * 4), other(t))[1], near(X_(t, X + 5), Y_(t, Y - s * 8), other(t))[1]));
      if (room > 1.6)
        // once he has set off he goes on until he can shoot, unless something better turns up. He does not try it every time he has the ball.
        add(K.inside * (came ? K.insideOn : 1) * (M_.joins[t]?.with === p.i && M_.joins[t]!.way === 'round' ? 1 + K.joinRoom : 1) * cl((room - 1) / 3.5, 0.25, 1) * cl((X - 58) / 18, 0.3, 1) * (0.4 + dribbling(p) / 110) * (1 + 0.9 * hab.inside - 0.6 * hab.outside) + hab.shoot + hab.dribble - hab.cross * 0.6 - (came ? 0 : K.insideRest * (1 - 0.65 * hab.inside) * Math.exp(-(M_.t - (lastIn.get(p) ?? -1e4)) / 300)), () => {
          log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { inside: came ? 2 : 1, space: room, dribbling: dribbling(p), energy: p.cond } });
          if (!came) inward.from = M_.t;
          inward.by = p.i;
          inward.left = K.insideFor;
          lastIn.set(p, M_.t);
          think = (came ? 0.6 : 0.9) + rnd() * 0.4;
        });
    }
    seat = 70;
    if (K.crossing) {
      const soon = end.crossFrom === 'line' ? 0 : hab.early,
        to = X > (end.crossFrom === 'early' ? 64 : 74 - 9 * soon) && Math.abs(Y - 34) > (came ? 7 : 13) ? (again ? known.cross : (known.cross = crossTo(p))) : null;
      if (to) {
        const cro = p.q.cro === undefined ? pas : effOf(p, p.q.cro);
        // from the side of his other foot he would rather come inside
        const wrong = suits(p, to.x, to.y) === (p.q.foot === 'left' ? 1 : -1) ? poor(p) : 0;
        add(kindWorth(end, 'high') * (end.crossFrom === 'early' ? (X < 92 ? 1.35 : 1) : soon ? (X < 92 ? 1 + 0.4 * soon : 1) : end.crossFrom === 'line' && X < 97 ? 0.05 : 1) * (1 + (1 - end.patience) * 0.3) * K.crossing * to.worth * (1 - wrong * 0.35) * (wrong && K.wrongCross ? Math.max(0, 1 - K.wrongCross * (0.45 + wrong * 0.6 + hab.avoid * 0.3)) : 1) * (came ? 1 + K.inswing : 1) * (0.55 + cro / 140) * (1 - press_ * 0.35 * (1 - 0.7 * soon)) * (1 + K.freshCross * fresh(p)) + hab.cross + ((sentWide[p.i] ?? 0) > M_.t ? K.ideaCross : 0) + (tac.pass === 2 ? 0.003 : 0), () => {
          M_.st[t].pas++;
          openPass = log('cross', t, 'open', { who: p.num, second: to.q.num, from: at(p), to: at(to), factors: { pressure: press_, inBox: inBox(t), crossing: cro, ...(fresh(p) && { beaten: 1 }), ...(came && { inside: 1 }) } });
          assist = p.i;
          passCredit = true;
          if (press_ > 0.5 && rnd() < K.crossCorner * (1 - 0.6 * fresh(p)) && (!K.realBall || od < REACH.cross)) {
            M_.t += 2;
            if (K.realBall) return comesOff(near(p.x, p.y, other(t))[0]);
            return corner(t, p.y);
          }
          const kick = K.feet ? footOf(p, to.x, to.y, press_) : undefined,
            wild = (3.6 - (p.q.cro === undefined ? cro : hand(p, p.q.cro)) * 0.024) * (1 + press_ * 0.4) * footing(p, kick, 0.7);
          to.q.run = Math.max(to.q.run, 1.5);
          // turning in towards the far post
          if (came && kick) kick.weak = false, kick.foot = Y_(t, p.y) > 34 ? -1 : 1;
          struck(p, to, wild, 18, { k: 'cross', hi: 1, ...kick, ...((came || (hab.curl > 0.4 && kick && !kick.weak && !kick.out)) && (!kick || p.q.foot === undefined || kick.foot === (p.q.foot === 'left' ? -1 : 1)) && { curl: true }) });
        });
      }
    } else if (X > 76 && Math.abs(Y - 34) > 13) {
      const n = inBox(t);
      const cro = p.q.cro === undefined ? pas : effOf(p, p.q.cro);
      if (n)
        add(0.004 - K.crossCare + hab.cross + n * 0.0045 + (cro - 50) * 0.0001 - press_ * 0.003 + (tac.pass === 2 ? 0.003 : 0), () => {
          M_.st[t].pas++;
          openPass = log('cross', t, 'open', { who: p.num, from: at(p), factors: { pressure: press_, inBox: n, crossing: cro } });
          assist = p.i;
          passCredit = true;
          const r = rnd();
          if (press_ > 0.5 && r < K.crossCorner) {
            M_.t += 2;
            return corner(t, p.y);
          }
          fly(p, X_(t, PW - 5 - rnd() * 9), 34 + gs(p.q.cro === undefined ? 5.5 : 5.5 * (1 - (cro - 50) * 0.008)), 18, { k: 'cross', hi: 1 });
        });
    }
    seat = 71;
    if (X < 24 && press_ > 0.4)
      add(-0.004 + press_ * 0.004 + (tac.pass - 1) * 0.003 + (end.pressed === 'through' ? -0.5 : end.pressed === 'over' ? 0.3 : 0) * K.pressTold, () => {
        const x = X_(t, cl(X + 38 + rnd() * 18, 0, PW)),
          y = cl(p.y + gs(13), -3, PH + 3);
        log('clear', t, 'away', { who: p.num, from: at(p), to: at({ x, y }), factors: { pressure: press_ } });
        fly(p, x, y, 19, { k: 'clear', hi: 1 });
      });
    // on his way to the byline for a cut-back he does not stop to shield it
    const onHisWay = K.ideaShape > 0 && K.jobs && X < 97 && play[t].some((a) => a.id === 'cut-back' && a.by === p);
    if (flank && !had && !came && facing !== p && !onHisWay) {
      const all = outfield(other(t)).filter((z) => z.stun <= 0),
        gap = (z: Actor) => hyp(z.x - p.x, z.y - p.y),
        ahead_ = all.filter((z) => X_(t, z.x) > X - 0.5),
        his = ahead_.length ? ahead_.reduce((a, z) => (gap(z) < gap(a) ? z : a)) : null,
        two = all.filter((z) => gap(z) < 4.2).length,
        // a full-back up there keeps it simple: this is the work of the wide man
        less = p.role === 'FB' ? K.shield * 0.5 : 0,
        str = p.s.str * (0.72 + (0.28 * p.cond) / 100);
      seat = 73;
      if (his && gap(his) < 6.5 && gap(his) > 1.8 && two < 2 && counterT <= 0 && X < 97) {
        // one man, and nobody near him: he slows down and makes him stand still
        const cover = all.filter((z) => z !== his && X_(t, z.x) > X && gap(z) < 9).length;
        add(K.standUp * (1 + 0.8 * hab.stop) * (cover ? 0.55 : 1) * cl(0.75 + flair(p) * 0.9 + hab.dribble * 40, 0.1, 1.7) * cl((X - 45) / 25, 0.3, 1) - K.takeOnRest * 0.6 * Math.exp(-(M_.t - (lastTry.get(p) ?? -1e4)) / 240) - K.sobered * Math.max(0, storyOf(p).lost - storyOf(p).past * 0.6) * 0.5 + (told === 'run' ? 0.006 : told === 'simple' ? -0.01 : 0) - less, () => {
          log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { stand: 1, dribbling: dribbling(p), energy: p.cond } });
          Object.assign(hold, { by: p.i, on: his.i, kind: 'stand', was: '', left: 0.75 + rnd() * 0.5 });
          think = hold.left;
        });
      }
      seat = 74;
      if (two > 1 && X > 55)
        add(K.shield * (0.35 + str / 90) * (X > 94 ? 1.3 : 1) + hab.simple - less, () => {
          log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { shield: 1, men: two, strength: str, energy: p.cond } });
          Object.assign(hold, { by: p.i, on: near(p.x, p.y, other(t))[0].i, kind: 'shield', was: '', left: 1 + rnd() * 0.75 });
          tackT = Math.min(tackT, 0.25);
          think = hold.left;
        });
      seat = 75;
      if (his && gap(his) < 3.6 && X > 58)
        add(K.turnBack * (0.6 + 0.4 * two) * (X > 90 ? 1.5 : 1) * (1.2 - 0.4 * cl(flair(p), -1, 1)) + hab.simple - hab.dribble - less, () => {
          log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { back: 1, dribbling: dribbling(p), energy: p.cond } });
          Object.assign(hold, { by: p.i, on: his.i, kind: 'back', was: '', left: 1 + rnd() * 0.3 });
          think = hold.left;
        });
    }
    seat = 74;
    if (K.holdUp && !flank && !had && facing !== p && p.role === 'ST' && X > 48 && X < 90 && counterT <= 0) {
      // his back to goal and a man behind him: he keeps it until somebody is there to play it to
      const [his, gap] = near(p.x, p.y, other(t)), str = p.s.str * (0.72 + (0.28 * p.cond) / 100);
      if (gap < 2.8 && X_(t, his.x) > X - 0.6)
        add(K.holdUp * (0.2 + str / 90) * cl(1 + hab.keep * 2, 0.2, 2) - (X > 84 ? 0.006 : 0), () => {
          log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { shield: 1, holds: 1, strength: str, energy: p.cond } });
          Object.assign(hold, { by: p.i, on: his.i, kind: 'shield', was: '', left: 0.8 + rnd() * 0.7 });
          tackT = Math.min(tackT, 0.25);
          think = hold.left;
        });
    }
    if (again) return took;
    if (tape) {
      tape = 0;
      looksAgain(p, took);
    }
    if (hold.by === p.i) hold.by = -1, hold.was = '';
    const was = duel;
    best();
    // he goes at his man now, and how it ends is written down later
    if (duel && duel !== was) dared = credited;
    credited = -1;
    return took;
  }
  const BODIES: Record<Formation, number> = { '5-4-1': 0.72, '4-5-1': 0.88, '3-5-2': 0.76 };
  const open = (t: Side) => {
    const c = T[t].tac;
    return (
      K.openness *
      (1 + (c.ment > 0 ? 0.34 : c.ment < 0 ? -0.2 : 0)) *
      (c.low ? (T[other(t)].tac.pass === 0 ? 0.98 : 0.83) : 1) *
      (c.pass === 0 ? (T[other(t)].tac.press === 2 ? 1.04 : 0.88) : 1) *
      (BODIES[c.form] || 1)
    );
  }; // how much of the goal an attacker can see past the people in front of him
  function openAt(p: Actor): number {
    // the same, by counting the defenders between him and the goal
    return K.realBodies ? openFrom(p.t, p.x, p.y) : open(other(p.t));
  }
  /** The team-mate who would have the best shot if he had the ball now, and how much better it is than his own */
  function better(p: Actor, own: number, line: number): { q: Actor; more: number } | null {
    let best = null as { q: Actor; more: number } | null;
    for (const q of outfield(p.t)) {
      const QX = X_(p.t, q.x);
      if (q === p || QX < 87 || Math.abs(q.y - 34) > 10 || QX > Math.max(line, X_(p.t, p.x)) + 0.3) continue;
      const more = K.trueChance ? worthAt(p.t, q.x, q.y, near(q.x, q.y, other(p.t))[1]) * 0.85 - own : xgAt(QX, q.y) * openAt(q) * (0.55 + 0.45 * cl(near(q.x, q.y, other(p.t))[1] / 3, 0, 1)) - own;
      if (more > 0.04 && (!best || more > best.more)) best = { q, more };
    }
    return best;
  }
  /** who has just got past his man, and for how many seconds that still counts */
  const beat = { by: -1, left: 0 };
  const fresh = (p: Actor): number => (beat.by === p.i && beat.left > 0 ? 1 : 0);
  /** how much of the goal is to be seen from a spot, past the defenders in the way */
  function openFrom(t: Side, x: number, y: number): number {
    const X = X_(t, x);
    let n = 0;
    for (let i = other(t) * 11, e = i + 11; i < e; i++) {
      const z = P[i];
      if (z.off || z.role === 'GK') continue;
      const u = (X_(t, z.x) - X) / Math.max(1, PW - X);
      if (u < 0.02 || u > 1) continue;
      const gap = Math.abs(z.y - (y + (34 - y) * u)),
        reach = 1.6 + 3 * u;
      if (gap < reach) n += 1 - (0.5 * gap) / reach;
    }
    return K.openness * Math.exp(-K.bodyBlock * (n - 1.2));
  }
  /** he is on his way to the goal line, for so many seconds */
  const drive = { by: -1, left: 0 };
  /** a wide man who brings the ball inside on his good foot, and for how many seconds that still counts */
  const inward = { by: -1, left: 0, from: 0 };
  /** he keeps the ball where it is: he stands his man up, shields it from two of them, or turns round with it. `was` is what he has just done, until his next touch of the ball is decided. */
  const hold = { by: -1, on: -1, kind: '' as '' | 'stand' | 'shield' | 'back', left: 0, was: '' as '' | 'stand' | 'shield' | 'back' };
  /** a wide man's duels in this match: how often he got past, how often he lost it, and which way he went (above 0 is inside) */
  const story = new Map<Actor, { past: number; lost: number; inside: number }>(),
    storyOf = (p: Actor) => story.get(p) ?? story.set(p, { past: 0, lost: 0, inside: 0 }).get(p)!;
  const lastIn = new Map<Actor, number>();
  /** is the foot on the side of the goal his good one? */
  const turnsIn = (p: Actor): boolean => p.q.foot === 'both' || (!!p.q.foot && p.q.foot === (Y_(p.t, p.y) > 34 ? 'left' : 'right'));
  interface Ground { q: Actor; x: number; y: number; worth: number; ok: number; cut: boolean; d: number }
  /** The best ball along the ground in front of the goal. Pulled back to a man arriving, or hard across to one who is already there. */
  function groundBall(p: Actor, X: number, Y: number, cro: number, press_: number): Ground | null {
    let best = null as Ground | null;
    const line = Math.max(offLine(p.t), X);
    for (const q of outfield(p.t)) {
      if (q === p) continue;
      const lead = 0.25 + hyp(q.x - p.x, q.y - p.y) / 16,
        x = q.x + q.vx * lead,
        y = q.y + q.vy * lead,
        QX = X_(p.t, x),
        off = Math.abs(y - 34),
        d = hyp(x - p.x, y - p.y),
        cut = QX < X - 2.5;
      if (d < 5 || d > 34 || QX > PW - 2.5 || off > 13 || QX < (cut ? 82 : 93) || X_(p.t, q.x) > line + 0.3 || !(cut ? K.cutBack : K.lowCross)) continue;
      if (cut ? X < 90 : off > 8 || Math.abs(Y - 34) < 11) continue;
      const free = near(x, y, other(p.t))[1],
        ok = cl(lane(p, x, y) * (1.02 - d * (0.021 - cro * 0.00012)) * (free < 1.2 ? 0.6 : free < 2.5 ? 0.85 : 1) * (1 - press_ * 0.25), 0.03, 0.9),
        g = K.trueChance ? worthAt(p.t, x, y, free) * 0.85 : xgAt(QX, y) * openFrom(p.t, x, y) * K.firstTime * (0.6 + 0.4 * cl(free / 3, 0, 1)) * (1 - watched(q) * K.crampShot) * (1 + K.sharpFind * stands(q)),
        worth = (attack[p.t].list.length && sets(p.t, 'late runners', q) ? 1.6 : 1) * ok * g * 0.8 * (cut ? K.cutBack : K.lowCross);
      if (!best || worth > best.worth) best = { q, x, y, worth, ok, cut, d };
    }
    return best;
  }
  /** the ball is out wide near the end of the pitch, so a cross may come */
  const wideBall = (t: Side): boolean => ball.own >= 0 && P[ball.own].t === t && X_(t, ball.x) > 74 && Math.abs(ball.y - 34) > 13;
  /** The man a cross is meant for: he can get to it, and is as free and as near the goal as possible. `worth` counts all of them. */
  function crossTo(p: Actor): { q: Actor; x: number; y: number; worth: number } | null {
    let best = null as { q: Actor; x: number; y: number; worth: number } | null,
      top = 0,
      most = 0,
      sum = 0;
    for (const q of outfield(p.t)) {
      if (q === p) continue;
      const lead = 0.3 + hyp(q.x - p.x, q.y - p.y) / 18,
        X = cl(X_(p.t, q.x + q.vx * lead), 0, PW - 4.5),
        y = q.y + q.vy * lead;
      if (X < 86 || Math.abs(y - 34) > 12 || X_(p.t, q.x) > offLine(p.t) + 0.5) continue;
      const free = Math.min(3, near(q.x, q.y, other(p.t))[1]) / 3,
        // whoever sees well finds the free man at the far post
        far_ = K.offers && q.role === 'WG' && (y - 34) * (p.y - 34) < 0 ? 1 + K.offers * 0.7 * free * cl((p.s.vis - 50) / 35, 0, 1) : 1,
        v = far_ * atPost(p.t, y, p.y) * (attack[p.t].list.length && sets(p.t, 'late runners', q) ? 1.6 : 1) * (0.5 + 0.5 * free) * (1 - Math.abs(y - 34) / 30) * cl(1 - (PW - 7 - X) / 22, 0.3, 1);
      sum += v;
      most = Math.max(most, v);
      // defenders look after a man who keeps getting chances, so somebody else is the one to find
      const seen = v * (1 - watched(q)) ** 2;
      if (seen > top) {
        top = seen;
        best = { q, x: X_(p.t, X), y, worth: 0 };
      }
    }
    if (best) best.worth = most + (sum - most) * 0.35;
    return best;
  }
  function inBox(t: Side) {
    let n = 0;
    for (let i = t * 11, e = i + 11; i < e; i++) if (!P[i].off && X_(t, P[i].x) > 87 && Math.abs(P[i].y - 34) < 16) n++;
    return Math.min(4, n);
  }
  /** nobody but the keeper between him and the goal, and he is not out by the touchline */
  function through(p: Actor): boolean {
    if (!K.breakaways) return false;
    const X = X_(p.t, p.x);
    if (Math.abs(p.y - 34) > 26) return false;
    for (const z of outfield(other(p.t))) if (X_(p.t, z.x) > X - K.daylight) return false;
    return true;
  }
  /** nobody but the keeper is nearer the goal than he is */
  function onlyKeeper(p: Actor): boolean {
    const X = X_(p.t, p.x),
      d = hyp(PW - X, p.y - 34);
    if (d > 25) return false;
    for (const z of outfield(other(p.t))) if (X_(p.t, z.x) > X - 0.5 && hyp(PW - X_(p.t, z.x), z.y - 34) < d) return false;
    return true;
  }
  /* ----- one against one ----- */
  let facing = null as Actor | null, // the man with the ball who has only the keeper to beat, and for how long that has been so
    faced = 0;
  /** Is he alone with the keeper? Only if no defender can get across in time. Once he is, it takes one who is clearly there first to end it. */
  function isAlone(p: Actor, was: boolean): boolean {
    if (p.role === 'GK' || keeper(other(p.t)).role !== 'GK') return false;
    const gx = p.t ? 0 : PW,
      dx = gx - p.x,
      dy = 34 - p.y,
      d = hyp(dx, dy);
    if (d > 40 || Math.abs(dy) > Math.abs(dx) * 1.9 + 3) return false;
    const v = topSpeed(p) * 0.95,
      slack = was ? 0.45 : 0.15;
    for (const z of outfield(other(p.t))) {
      if (z.stun > 0.3) continue;
      const vz = topSpeed(z),
        ahead = X_(p.t, z.x) - X_(p.t, p.x),
        off = hyp(z.x - p.x, z.y - p.y);
      // a man at his shoulder still has a say
      if (!was && (off < 1.5 || (ahead > -1 && off < 4))) return false;
      if (was && ahead > 0.6 && off < 3) return false;
      for (let go = 2; go < d - 4; go += 3) if (Math.max(0, hyp(p.x + (dx * go) / d - z.x, p.y + (dy * go) / d - z.y) - 1) / vz < go / v - slack - 0.15) return false;
    }
    return true;
  }
  interface Chance { goal: number; save: number; how: Finish; /** where he aims, and what the keeper covers on the goal line */ aim: number; from: number; to: number }
  const below = (v: number) => 1 / (1 + Math.exp(-1.702 * v)); // the share of a normal spread below v
  /** What a shot from (x, y) is worth with the keeper where he is. Nothing here is a bonus: he covers what he can reach on the way, seen from the ball, and the rest of the goal is open. */
  function chanceFrom(p: Actor, x: number, y: number, k: Actor, sho: number, kp: number, out = X_(k.t, k.x), ky = k.y): Chance {
    const dx = Math.max(0.6, PW - X_(p.t, x)),
      d = hyp(dx, y - 34),
      kz = dx - out,
      slant = d / dx,
      chased = near(x, y, other(p.t), k.i)[1],
      stray = (0.3 + K.oneStray * d * slant) * (1 - (sho - 52) / 120) * (chased < 1.5 ? 1.5 : 1) * (1 - K.sharpShot * 0.5 * stands(p));
    let from = 34,
      to = 34;
    if (kz > 0.4 && k.stun <= 0) {
      // the longer the ball takes to reach him, the further he gets
      const apart = hyp(kz, y - ky),
        reach = (K.oneReach + Math.max(0, apart / 25 - 0.16) * 4.2) * (1 + (kp - 52) / 120) * (1 + K.studied * famed(p)) * (apart / kz),
        at = y + ((ky - y) * dx) / kz;
      from = at - (reach * dx) / kz;
      to = at + (reach * dx) / kz;
      if (K.trueChance) [from, to] = covered(x, y, dx, kz, ky, Math.max(0.5, (reach * kz) / apart));
    }
    // the ball has a size too: seen from the goal line there is no gap it fits through
    const tight = Math.min(GY - 0.3, 0.12 * slant),
      L = 34 - GY + tight,
      R = 34 + GY - tight,
      a = cl(from, L, R),
      b = cl(to, L, R),
      low = 0.985 - d * 0.004; // the rest goes over
    let best: Chance = { goal: -1, save: 0, how: from === to ? 'empty' : 'placed', aim: 34, from: a, to: b };
    for (let aim = L + 0.2; aim < R; aim += 0.35) {
      const under = (v: number) => below((v - aim) / stray),
        all = under(R) - under(L),
        his = under(b) - under(a),
        goal = PW - X_(p.t, x) < 1.2 && Math.abs(y - 34) > GY ? 0.004 : (all - his * 0.9) * low;
      if (goal > best.goal) best = { ...best, goal, save: his * 0.9 * low, aim };
    }
    return best;
  }
  /** Over a keeper who has come out: there must be room behind him, and he must not be too close to lift it */
  function chipFrom(p: Actor, k: Actor, d: number): Chance | null {
    const out = X_(k.t, k.x),
      apart = hyp(k.x - p.x, k.y - p.y);
    if (k.stun > 0 || out < 5.5 || apart < 2.8 || apart > 10 || d < 9 || d > 17 || X_(p.t, p.x) > PW - out) return null;
    const goal = cl(0.14 + (eff(p, 'tec') - 52) / 70 + (effOf(p, p.s.sho + knack(p, 'chip')) - 52) / 110 + (Math.min(out, 11) - 5) * 0.03 - Math.max(0, 4.5 - apart) * 0.08 - (bravely(k) - 52) / 160 - K.studied * famed(p) * 0.3 - k.habits.upright * 0.1, 0.04, 0.5);
    return { goal, save: (1 - goal) * 0.45, how: 'chip', aim: 34 + (34 - k.y) * 0.4, from: 34, to: 34 };
  }
  /** He shoots, in the way that suits the moment. `c` is what he has decided on. */
  function finish(p: Actor, c?: Chance): void {
    const k = keeper(other(p.t)),
      kick = K.feet ? footOf(p, p.t ? 0 : PW, 34, cl(1.25 - near(p.x, p.y, other(p.t), k.i)[1] / 5, 0, 1)) : undefined,
      sho = effOf(p, p.s.sho + knack(p, 'placed')),
      it = c?.how === 'chip' ? c : chanceFrom(p, p.x, p.y, k, sho - (kick?.weak ? poor(p) * 14 : 0), saving(k));
    // the chance itself is the same for everybody: who takes it and who is in goal comes on top
    shoot(p, it.how === 'chip' ? 0.35 : chanceFrom(p, p.x, p.y, k, 52, 52).goal, 0, { ...it, ...(kick && { kick }) });
  }
  /** What he does with only the keeper to beat, asked again with every step he takes */
  function beatKeeper(p: Actor): void {
    const t = p.t,
      k = keeper(other(t)),
      X = X_(t, p.x),
      dx = PW - X,
      d = hyp(dx, p.y - 34),
      apart = hyp(k.x - p.x, k.y - p.y),
      out = X_(k.t, k.x),
      past = k.stun > 0 || out > dx - 0.4,
      sho = eff(p, 'sho'),
      kp = saving(k),
      chased = near(p.x, p.y, other(t), k.i)[1],
      // a cool head sees what is best, a hasty one guesses
      cool = poise(p),
      nerve = K.finishes ? 0.015 + 0.17 * (1 - cool) ** 1.4 : 0.02 + (100 - (sho + eff(p, 'vis')) / 2) * 0.0009;
    let best: () => void = () => {
        think = DT;
      },
      bu = -1;
    const add = (u: number, f: () => void) => {
      u += gs(nerve);
      if (u > bu) {
        bu = u;
        best = f;
      }
    };
    const low = chanceFrom(p, p.x, p.y, k, effOf(p, p.s.sho + knack(p, 'placed')), kp),
      // from far out he runs on, unless he is about to be caught
      far = d > 19 && !past ? (chased < 1.3 && d < 25 ? 0.12 : 1) : 0;
    // he does not wait for the keeper to be on top of him
    add(low.goal - far + (K.finishes && !past && apart > 2.5 && apart < 8 && d < 17 ? 0.15 * K.finishes * cool : 0), () => finish(p, low));
    const chip = chipFrom(p, k, d);
    if (chip) add(chip.goal - 0.15 + 0.06 * K.finishes + p.habits.chip, () => finish(p, chip));
    // another touch: nearer to goal, with the keeper nearer to him and the defenders at his heels
    if (dx > 5 && (past || apart > 3)) {
      const step = Math.min(1.6, dx - 4),
        x = p.x + (t ? -step : step),
        y = p.y + ((34 - p.y) * step) / dx,
        next = chanceFrom(p, x, y, k, sho, kp, Math.max(out, Math.min(K.rush, out + (apart > 5.5 ? 1.2 : 0.2))), k.y + (34 - k.y) * 0.05).goal;
      add(Math.max(next, d > 10.5 && apart > 5.2 ? 0.4 : 0) * (1 - (chased < 1.6 ? 0.14 : 0.03)) + (!past && dx > 7.5 && chased > 1.3 ? p.habits.round * 0.35 : 0), () => {
        think = DT;
      });
    }
    // round him: he has to come close for it
    if (!past && apart < 3.8 && dx > 5.5) add(roundOdds(p, k) * 0.8 - 0.1 - 0.015 * K.finishes + flair(p) * 0.05 + p.habits.round, () => goesDown(p, k, 0));
    // a teammate with the goal in front of him, if the keeper has to leave it to stop this man
    if (d < 24 && !past)
      for (const q of outfield(t)) {
        if (q === p) continue;
        const L = hyp(q.x - p.x, q.y - p.y),
          x = q.x + q.vx * 0.5,
          y = q.y + q.vy * 0.5,
          QX = X_(t, x);
        if (L < 4 || L > 20 || QX < PW - 18 || QX > PW - 2 || X_(t, q.x) > Math.max(offLine(t), X) || Math.abs(y - 34) > 11) continue;
        const clear = lane(p, x, y) * (near(x, y, other(t), k.i)[1] < 2 ? 0.55 : 0.95),
          // by then the keeper has come some of the way across
          his = chanceFrom(q, x, y, k, eff(q, 'sho'), kp, Math.max(1.5, out - 1.5), k.y + cl(y - k.y, -3, 3)).goal;
        add(his * clear * 0.88 - 0.04, () => pass(p, q, eff(p, 'pas') + 8, 0, false, x, y, false, { p: clear, factors: { square: 1, distance: L, passing: eff(p, 'pas'), energy: p.cond } }));
      }
    best();
  }
  const roundOdds = (p: Actor, k: Actor): number =>
    cl(0.36 + (eff(p, 'tec') * 0.7 + (50 + (p.s.pac - 50) * K.speedSpread) * 0.3 - bravely(k)) / 75 + K.takeOnGift * 0.5 * gift(p.s.tec), 0.15, 0.75);
  /** The keeper goes down at his feet. `late`: the keeper chose the moment, and not the man with the ball. */
  function goesDown(p: Actor, k: Actor, late: number): void {
    // round the side with more room, away from where the keeper leans
    const side = (Math.abs(p.y - k.y) > 0.5 ? Math.sign(p.y - k.y) : rnd() < 0.5 ? -1 : 1) as 1 | -1;
    M_.smother = { by: p.i, k: k.i, side, t: 0, ends: 0.5, p: cl(roundOdds(p, k) - late, 0.1, 0.75) };
    think = 9;
  }
  /** One step of it. True when it stopped play. */
  function smothers(p: Actor): boolean {
    const s = M_.smother!,
      k = P[s.k];
    if (s.by !== p.i || k.off) {
      M_.smother = null;
      return false;
    }
    if ((s.t += DT) < s.ends) return false;
    M_.smother = null;
    const tell = (outcome: string) => log('round', p.t, outcome, { who: p.num, second: k.num, opponent: k.num, from: at(p), p: s.p, factors: { keeper: bravely(k), dribbling: eff(p, 'tec'), energy: p.cond } });
    if (rnd() < s.p) {
      tell('past');
      k.stun = 1.6 - 0.8 * K.finishes;
      think = 0.25;
      rate(p, 0.05 * K.smallPraise);
      return false;
    }
    const r = rnd();
    if (r < 0.05) {
      const e = tell('fouled');
      if (foul(k, p)) return true;
      e.outcome = 'lost';
    } else tell('lost');
    rate(k, 0.25);
    note('save', p.t, p.i, pk([`${p.n} tries to go round ${k.n}, who takes it off his feet!`, `${k.n} comes out and dives at the feet of ${p.n}. Brave!`]), 1);
    p.stun = Math.max(p.stun, 0.8);
    if (r > 0.82) {
      ball.own = -1;
      ball.lt = k.t;
      ball.vx = gs(4);
      ball.vy = gs(4);
      k.stun = Math.max(k.stun, 1);
    } else {
      give(k);
      think = 2;
    }
    return false;
  }
  /** what each keeper makes of the high ball that is in the air: he decides once, as soon as he sees where it is going */
  const coming: [{ ball: Flight | null; goes: boolean }, { ball: Flight | null; goes: boolean }] = [{ ball: null, goes: false }, { ball: null, goes: false }];
  /** how far off he is about the ball that runs behind his defence, in seconds, and whether he is on his way */
  const guessed: [number, number] = [0, 0], rushes: [boolean, boolean] = [false, false];
  let guessedFor: Flight | null | undefined;
  /** the step off the right place he stands in, and until when */
  const off_: [number, number] = [0, 0], offUntil: [number, number] = [-1, -1];
  function judges(): void {
    if (ball.f !== guessedFor) {
      guessedFor = ball.f;
      for (const t of [0, 1] as const) guessed[t] = gs(misreads(placeOf(keeper(t)))), rushes[t] = false;
    }
    for (const t of [0, 1] as const) if (M_.t >= offUntil[t]) offUntil[t] = M_.t + 4 + rnd() * 5, off_[t] = gs(cl(0.32 - placeOf(keeper(t)) * 0.014, 0.05, 0.95));
    const f = ball.f;
    if (!f?.hi || f.k === 'shot' || f.t < 0.2) return;
    const t = other(P[f.by].t), k = keeper(t);
    if (coming[t].ball === f || k.pos !== 'GK' || k.role !== 'GK') return;
    const X = X_(t, f.x), out = Math.abs(f.y - 34);
    if (X < 0 || X > 15 || out > 15) return;
    let crowd = f.crowd ? K.boxedIn : 0;
    for (const z of P) if (!z.off && z !== k && hyp(z.x - f.x, z.y - f.y) < 3.5) crowd++;
    const has = spare({ far: hyp(k.x - f.x, k.y - f.y), time: f.T - f.t, speed: topSpeed(k) * 0.8, out: X, crowd }, highOf(k), k.habits.comes);
    coming[t] = { ball: f, goes: has + gs(misreads(placeOf(k))) > 0 };
  }
  /** Can the keeper be first to a ball that runs into his box? */
  function claims(k: Actor, x: number, y: number, left: number): boolean {
    const X = X_(k.t, x);
    if (K.keeps && k.pos === 'GK') {
      const cool = coolOf(k), outside = X > 16 || Math.abs(y - 34) > 19.5;
      if (X < 0 || X > upTo(placeOf(k), cool, k.habits.push + (T[k.t].tac.line === 2 ? 1.5 : 0), k.habits.comes) || Math.abs(y - 34) > (outside ? 23 : 17)) return false;
      const his = Math.max(left, hyp(k.x - x, k.y - y) / topSpeed(k)) + early(outside, cool, k.habits.comes) + (X > 11 ? guessed[k.t] : 0);
      // once he has set off he does not turn round for a step
      const on = rushes[k.t] ? 0.2 : 0;
      for (const z of outfield(other(k.t))) if (Math.max(left, hyp(z.x - x, z.y - y) / topSpeed(z)) < his - on) return (rushes[k.t] = false);
      // a team-mate who has it under control does not need him
      if (outside && !rushes[k.t]) for (const z of outfield(k.t)) if (hyp(z.x - x, z.y - y) / topSpeed(z) < his - 0.9) return false;
      return (rushes[k.t] = true);
    }
    if (X < 0 || X > 15.5 || Math.abs(y - 34) > 17) return false;
    const his = Math.max(left, hyp(k.x - x, k.y - y) / topSpeed(k));
    for (const z of outfield(other(k.t))) if (Math.max(left, hyp(z.x - x, z.y - y) / topSpeed(z)) < his + 0.25) return false;
    return true;
  }
  /** what sets a man apart in a duel: 0 for an ordinary professional, about 1 for the very best, below 0 for a clumsy one */
  const gift = (v: number): number => Math.sign(v - 66) * Math.max(0, Math.abs(v - 66) - 3) / 20;
  /** The best way past the man in front of him, if there is one: how likely it is, and where he comes out */
  function takeOn(p: Actor, X: number, Y: number): { p: number; X: number; Y: number; /** defenders waiting behind his man */ packed: number; /** he goes this way because he likes to */ likes: number; duel: Duel } | null {
    if (X < 32 || X > 98) return null;
    let z = null as Actor | null,
      zd = 4.2;
    for (const q of outfield(other(p.t))) {
      const d = hyp(q.x - p.x, q.y - p.y);
      if (q.stun <= 0 && d < zd && X_(p.t, q.x) - X > d * 0.35) {
        z = q;
        zd = d;
      }
    }
    if (!z) return null;
    const ZX = X_(p.t, z.x),
      ZY = Y_(p.t, z.y),
      wide = Math.abs(Y - 34) > 12,
      tec = dribbling(p),
      // the first metres after a feint or a cut are his acceleration, a long race is his pace
      burst = (K.apart * (p.q.own?.quick ?? 0) * K.speedSpread) / 2,
      def = (K.timing ? tackling(z) * 0.5 + reading(z) * 0.5 : eff(z, 'def')) + boost(z.t, 1) * 8,
      // pace is speed over the grass here, so it counts as it does in a run
      pace = (50 + (p.s.pac - 50) * K.speedSpread) * (0.72 + (0.28 * p.cond) / 100),
      zPace = (50 + (z.s.pac - 50) * K.speedSpread) * (0.72 + (0.28 * z.cond) / 100),
      style = stance(z) === 'hard' ? 0.04 : stance(z) === 'feet' ? -0.03 : 0;
    // from standing it is all in the first step
    const stood = hold.by === p.i && hold.was === 'stand';
    const shut = wide ? closes(z, p) : 0; // which way the defender does not let him go: above 0 is inside
    let best = null as { p: number; X: number; Y: number; /** defenders waiting behind his man */ packed: number; likes: number; duel: Duel } | null,
      bv = -1e9;
    for (const side of [1, -1] as const)
      for (const move of [0, 1, 2] as const) {
        const inward = (34 - Y) * side > 0;
        if (move === 2 && !(wide && inward && X > 60)) continue;
        const [far, off] = move === 1 ? [6, 1.8] : move === 2 ? [1.5, 4.5] : [3.5, 2.4],
          outX = Math.min(100, ZX + far),
          outY = ZY + side * off;
        if (outY < 1.5 || outY > PH - 1.5 || (move === 1 && ZX > 96)) continue;
        // the next defender, seen from where he comes out
        let cover = 99,
          packed = 0,
          behind = false;
        for (const q of outfield(other(p.t)))
          if (q !== z) {
            const QX = X_(p.t, q.x);
            cover = Math.min(cover, hyp(QX - outX, Y_(p.t, q.y) - outY));
            if (QX > ZX - 1 && Math.abs(Y_(p.t, q.y) - outY) < 16) behind = true;
            if (QX > ZX - 2 && hyp(QX - outX, Y_(p.t, q.y) - outY) < 11) packed++;
          }
        const w = ASKS[move],
          a = tec * w[0] + (pace + (move === 1 ? -burst * 0.5 : burst)) * w[1],
          b = def * w[2] + zPace * w[3],
          crowded = cl((move === 1 ? 8 : 4.5) - cover, 0, 4.5),
          ok = cl(K.takeOnChance + (a - b) / K.takeOnScale + K.takeOnGift * (gift(p.s.tec * w[0] + p.s.pac * w[1]) - 0.7 * gift(z.s.def * w[2] + z.s.pac * w[3])) - crowded * 0.05 - Math.max(0, packed - 1) * K.takeOnPacked - K.takeOnBox * cl((ZX - 74) / 16, 0, 1) - (behind ? 0 : K.takeOnLast) - watched(p) * K.takeOnWatched + style + K.dribbleSkill * cl(p.q.own?.dribble ?? 0, -20, 20) - tackler(z) - (inward ? shut : -shut * 0.5) - (wide && K.faced ? K.faced * sees(z) : 0) + (stood ? 0.05 + burst / K.takeOnScale : 0) + (K.feet && p.q.foot && p.q.foot !== 'both' ? (side === (p.q.foot === 'left' ? -1 : 1) ? 0.03 : -0.03) * K.feet : 0), 0.08, 0.85),
          v = ok * threat(outX, outY) + gs(0.0015) + (K.inside && wide && p.q.foot && p.q.foot !== 'both' && X > 60 ? (move === 2 ? (turnsIn(p) ? 0.2 : -0.1) : inward ? 0 : turnsIn(p) ? -0.1 : 0.05) * K.inside : 0),
          // what he likes changes what he tries, and not how it goes
          h_ = p.habits,
          likes = (move === 1 ? 0.011 * h_.knock : 0) + (move === 0 ? 0.006 * h_.tricks : 0) + (wide && X > 45 ? (inward ? 0.009 * (turnsIn(p) ? h_.inside : 0) : 0.007 * h_.outside) : 0) + (wide && h_.avoid && side === (p.q.foot === 'left' ? 1 : -1) ? -0.004 : 0);
        if (v + likes > bv) {
          bv = v + likes;
          best = { p: ok, X: outX, Y: outY, packed, likes, duel: { by: p.i, on: z.i, move, side: (p.t ? -side : side) as 1 | -1, t: 0, p: ok, left: 0, factors: { move, dribbling: tec, pace, defending: def, covering: Math.min(20, cover), energy: p.cond, ...(shut && { shown: shut > 0 ? 1 : -1 }), ...(move === 0 && p.habits.tricks && { trick: 1 }) } } };
        }
      }
    return best;
  }
  /** The defender stands so that the man on the ball has to go where he is worse: above 0 he closes the inside, below 0 the outside. A good reader does it better, and everybody learns from a man who always goes the same way. */
  function closes(z: Actor, p: Actor): number {
    if (!K.shows) return 0;
    const good = !p.q.foot || p.q.foot === 'both' ? 0 : turnsIn(p) ? 0.6 : -0.45,
      learnt = cl(storyOf(p).inside / 4, -1, 1);
    return K.shows * (0.35 + 0.9 * sees(z)) * cl(good + learnt * 0.7, -1, 1);
  }
  /** how much better a dribbler he is than the rest of his team, about -1 to 1: a side leaves it to those who can */
  function flair(p: Actor): number {
    const skill = (q: Actor) => q.s.tec * 0.65 + q.s.pac * 0.35,
      all = outfield(p.t);
    return cl((skill(p) - all.reduce((a, q) => a + skill(q), 0) / Math.max(1, all.length)) / 25, -1, 1);
  }
  /** One step of a duel. True when it stopped play. */
  function contest(ow: Actor): boolean {
    const d = duel!,
      z = P[d.on],
      gap = hyp(z.x - ow.x, z.y - ow.y);
    d.t += DT;
    if (d.by !== ow.i || z.off || z.stun > 0 || gap > 5.5 || d.t > 2) {
      // the defender backed off, or somebody else is here: he plays on
      duel = null;
      think = 0;
      return false;
    }
    if (d.t < 0.5 || gap > 2.3) return false;
    duel = null;
    lastTry.set(ow, M_.t);
    teamTry[ow.t] = M_.t;
    const deep = X_(ow.t, ow.x) > 70; // near goal defenders remember who runs at them, and turn faster
    if (deep) tries.set(ow, (tries.get(ow) ?? 0) + 0.5);
    const s_ = storyOf(ow);
    if (Math.abs(ow.y - 34) > 11) s_.inside = s_.inside * 0.85 + ((34 - ow.y) * d.side > 0 ? 1 : -1);
    const r = rnd(),
      tell = (outcome: string) => log('dribble', ow.t, outcome, { who: ow.num, second: z.num, opponent: z.num, from: at(ow), p: d.p, factors: d.factors });
    if (r < d.p) {
      tell('past');
      s_.past++;
      z.stun = (d.move === 0 ? 1 : 0.75) * (deep ? 0.6 : 1);
      rate(ow, 0.05 * K.smallPraise);
      const side = d.side,
        on = ow.t ? -1 : 1,
        [far, off] = d.move === 1 ? [9, 2] : d.move === 2 ? [3, 6.5] : [6.5, 2.6];
      freed = { by: ow.i, on: z.i, side, x: cl(z.x + on * far, 5, PW - 5), y: cl(z.y + side * off, 1.5, PH - 1.5), left: d.move === 1 ? 1.5 : 1.25 };
      beat.by = ow.i;
      beat.left = 4;
      // inside, and on his good foot: he goes on that way before he looks for the shot, the cross or the pass
      const comes = K.inside > 0 && d.move !== 1 && Math.abs(ow.y - 34) > 9 && (34 - ow.y) * side > 0 && X_(ow.t, ow.x) > 60 && turnsIn(ow);
      if (comes) {
        inward.by = ow.i;
        inward.from = M_.t;
        inward.left = K.insideFor + 1;
      }
      // out wide near the end of the pitch he looks up as soon as he is past
      think = comes ? 0.8 + rnd() * 0.35 : K.crossing && Math.abs(ow.y - 34) > 13 && X_(ow.t, ow.x) > 74 ? 0.75 : freed.left + 0.25;
      tackT = 1;
      return false;
    }
    M_.st[z.t].tack++;
    const tackle = log('tackle', z.t, 'won', { who: z.num, second: ow.num, from: at(ow), p: 1 - d.p, factors: { defending: d.factors.defending, dribbling: d.factors.dribbling, energy: z.cond } });
    if (r > 1 - (K.takeOnFoul + (stance(z) === 'hard' ? 0.03 : stance(z) === 'feet' ? -0.02 : 0)) * (z.yel ? 0.5 : 1) * mild(z)) {
      const e = tell('fouled');
      tackle.outcome = 'foul';
      if (foul(z, ow)) return true;
      // the referee waves play on, and he still has the ball
      tackle.outcome = 'lost';
      e.outcome = 'held';
      think = 0.4;
      return false;
    }
    tell('lost');
    s_.lost++;
    rate(z, 0.06 * K.smallPraise);
    if (X_(z.t, z.x) < 16 && rnd() < K.tackleCorner) K.realBall ? comesOff(z) : corner(ow.t, ow.y);
    else if (rnd() < keepsIt(z, 0.6)) give(z);
    else {
      M_.knock = { i: z.i };
      ball.own = -1;
      ball.lt = z.t;
      ball.vx = gs(5);
      ball.vy = gs(5);
    }
    if (K.grades) M_.tackled = { i: z.i, clean: tackleGrade(true, ball.own === z.i) };
    return dead !== null;
  }
  /** the chance that he comes away with a ball he has won, and does not only poke it away */
  const keepsIt = (z: Actor, usual: number): number => (K.handSpread ? cl(usual + ((z.s.def + (z.q.own?.tackle ?? 0) - 66) * K.handSpread) / 90, usual * 0.35, 0.93) : usual);
  /** One quarter of a second near the man with the ball: does he go in, how, and does he get it? True when it stopped play. */
  function goesIn(z: Actor, ow: Actor): boolean {
    const gap = hyp(z.x - ow.x, z.y - ow.y);
    if (gap > 2.6) return false;
    const home = hyp(X_(z.t, ow.x), ow.y - 34), // from his own goal
      past = X_(z.t, z.x) > X_(z.t, ow.x) + 0.3,
      v = hyp(ow.vx, ow.vy),
      see = sees(z),
      nerve = bite(z) + (stance(z) === 'hard' ? 0.5 : stance(z) === 'feet' ? -0.5 : 0),
      covered = !!cov && hyp(cov.x - ow.x, cov.y - ow.y) < 9,
      // his moment: the first touch, a ball that runs ahead, a second man at his side
      open = (held < 0.6 ? 0.5 : 0) + (v > 4.5 ? 0.3 : 0) + (crowdAt(ow.x, ow.y, z.t) > 1 ? 0.35 : 0),
      down = slide?.by === z.i,
      slides = down || gap > 1.7;
    // too far to reach it standing: he goes to ground when there is nothing else left, or when he is that sort of man
    if (!down && slides && !(v > 3 && (past || home < 22 || nerve > 0.4))) return false;
    let want = 0.3 + open * (0.8 + 0.8 * see) + (covered ? 0.3 : -0.15) + nerve * 0.3 + (home < 22 ? 0.25 : 0) + (T[z.t].tac.press === 0 ? -0.1 : 0) - (z.yel ? 0.25 : 0) + z.habits.tight * K.duels * 0.15;
    if (slides) want = K.slides * (0.35 + 0.35 * nerve + (past ? 0.35 : 0) + (home < 22 ? 0.3 : 0) - (z.yel ? 0.3 : 0) - (home < 20 ? 0.25 * see : 0)) * (1 - 0.8 * z.habits.stands);
    // he has just got past somebody and has the ball on the move: the others are still turning
    if (!down && freed && freed.by === ow.i) return false;
    const keeps = hold.by === ow.i && hold.left > 0 ? hold.kind : '';
    // he stands off a man who waits for him to go in, and cannot get round a broad back
    if (keeps) want *= keeps === 'stand' ? 0.75 - 0.35 * see : keeps === 'shield' ? 4 : 0.7;
    if (fresh(ow)) want *= 0.35;
    // a pressing side arrives far more often: he does not go in every time, and checks his run before he does
    if (T[z.t].tac.press === 2) want *= 0.6;
    if (!down) {
      if (rnd() > K.timing * want * DT * 4 * 0.5) return false;
      if (slides) {
        // he goes down now, and has to get there: nobody wins a ball he has not reached
        slide = { by: z.i, on: ow.i, left: 0.75 };
        z.vx = z.vy = 0; // from here on he slides, and does not run as well
        return false;
      }
    }
    slide = null;
    tackT = 1;
    const a = tackling(z) * 0.8 + eff(z, 'str') * 0.2 + boost(z.t, 1) * 8,
      b = eff(ow, 'tec') * 0.75 + eff(ow, 'pac') * 0.15 + eff(ow, 'str') * 0.1,
      near_ = home < 20 ? K.boxTackle * 0.5 + watched(ow) * 0.35 : 0,
      // shoulder to shoulder
      beside = K.shoulders && v > 4 && hyp(z.vx, z.vy) > 4 && z.vx * ow.vx + z.vy * ow.vy > 0.8 * v * hyp(z.vx, z.vy) ? K.shoulders * cl((z.s.str - ow.s.str) / 60, -0.4, 0.4) : 0,
      w = (facing === ow ? K.oneChase : 1) * cl(0.33 + near_ + Math.min(1, open) * K.moment + beside + (a - b) / (K.tackleScale * 0.7) + tackler(z) + (stance(z) === 'hard' ? 0.14 : stance(z) === 'feet' ? -0.07 : 0) - (slides ? 0.08 : 0) - (past ? 0.08 : 0) - (keeps === 'shield' ? K.shieldHold * cl(0.6 + (ow.s.str - z.s.str) / 35, -0.3, 1.6) : 0), 0.06, 0.85),
      r = rnd();
    M_.st[z.t].tack++;
    const tackle = log('tackle', z.t, r < w ? 'won' : 'lost', { who: z.num, second: ow.num, from: at(ow), p: w, factors: { defending: a, dribbling: b, energy: z.cond, moment: open, ...(covered && { covered: 1 }), ...(slides && { slide: 1 }), ...(beside && { shoulder: 1 }) } });
    if (r < w) {
      rate(z, 0.06 * K.smallPraise);
      if (X_(z.t, z.x) < 16 && rnd() < K.tackleCorner) K.realBall ? comesOff(z) : corner(ow.t, ow.y);
      else if (rnd() < keepsIt(z, slides ? 0.3 : 0.6)) give(z);
      else {
        M_.knock = { i: z.i };
        ball.own = -1;
        ball.lt = z.t;
        ball.vx = gs(5);
        ball.vy = gs(5);
      }
      if (slides) z.stun = Math.max(z.stun, ball.own === z.i ? 0 : 0.7);
      if (K.grades) M_.tackled = { i: z.i, clean: tackleGrade(true, ball.own === z.i) };
      return dead !== null;
    }
    if (K.grades) M_.tackled = { i: z.i, clean: tackleGrade(false, false) };
    // a clean tackler is late less often
    const late = K.foulRate * (1.25 - 0.5 * cl((tackling(z) - 35) / 40, 0, 1)) * (1 + 0.5 * nerve) * (slides ? 1.7 : 1) * (past ? 1.4 : 1) * (keeps === 'shield' ? 1.3 : 1) * (T[z.t].tac.press === 2 ? 0.45 : 1);
    if (r > 1 - late * (z.yel ? K.bookedCare : 1) * mild(z)) {
      if (foul(z, ow)) {
        tackle.outcome = 'foul';
        return true;
      }
    } else if (slides || rnd() < 0.5) {
      z.stun = slides ? 1.6 : 1;
      rate(ow, 0.03 * K.smallPraise);
    }
    return false;
  }
  /** A man on the ground on his way to the ball. True when it stopped play. */
  function sliding(ow: Actor): boolean {
    const z = P[slide!.by],
      gap = hyp(z.x - ow.x, z.y - ow.y);
    if (z.off || slide!.on !== ow.i) {
      slide = null;
      z.stun = Math.max(z.stun, 1);
      return false;
    }
    if (gap < 0.95) return goesIn(z, ow);
    if ((slide!.left -= DT) <= 0) {
      // he never got there
      slide = null;
      tackT = 1;
      z.stun = 1.6;
      M_.st[z.t].tack++;
      log('tackle', z.t, 'lost', { who: z.num, second: ow.num, from: at(ow), p: 0, factors: { defending: tackling(z), dribbling: eff(ow, 'tec'), energy: z.cond, slide: 1 } });
      return false;
    }
    const go = Math.min(1.7, gap - 0.45) / gap;
    z.vx = z.vy = 0;
    z.x += (ow.x - z.x) * go;
    z.y += (ow.y - z.y) * go;
    return false;
  }
  /** defenders within four metres of a spot */
  function crowdAt(x: number, y: number, t: Side): number {
    let n = 0;
    for (const z of outfield(t)) if (hyp(z.x - x, z.y - y) < 4) n++;
    return n;
  }
  /** defenders notice a man who keeps getting chances: 0 after a shot or two, more with every one after that */
  const tries = new Map<Actor, number>(),
    lastTry = new Map<Actor, number>(), // when he last took somebody on, and when his team did: after one of these a side settles on the ball first
    teamTry: [number, number] = [-1e4, -1e4];
  /** how well keepers know his finishing: only what he scored before tonight, 0 to 1 */
  const famed = (p: Actor): number => Math.min(1, (p.q.known ?? 0) / 3);
  const watched = (p: Actor): number => (K.attention ? cl(((tries.get(p) ?? 0) + (p.q.known ?? 0) - 1.5) * K.attention, 0, 0.75) : 0);
  /** playing fast costs clean first touches, most of all for players with poor technique. Playing slowly saves a few. */
  const hasty = (p: Actor): number => (T[p.t].tac.tempo === 2 ? K.haste + (100 - eff(p, 'tec')) * 0.0007 : T[p.t].tac.tempo === 0 ? -0.01 : 0);
  function outAhead(p: Actor) {
    let b = 20;
    for (let i = (other(p.t)) * 11, e = i + 11; i < e; i++) {
      const z = P[i];
      if (z.off) continue;
      const dx = (z.x - p.x) * (p.t ? -1 : 1),
        dy = Math.abs(z.y - p.y);
      if (dx > -1 && dy < 3 + dx * 0.35 && dx < b) b = dx;
    }
    return Math.max(0, b);
  }
  /** how poor his other foot is, 0 to 1: a man with a fine touch gets by with it */
  const poor = (p: Actor): number => (!K.feet || !p.q.foot || p.q.foot === 'both' ? 0 : K.feet * (p.q.weak ? WEAK[p.q.weak - 1]! : cl(1.15 - p.s.tec / 110, 0.25, 0.8)));
  /** what the foot costs him: the other one, or the outside of his good one because he will not use the other one */
  const footing = (p: Actor, kick: { weak: boolean; out?: true } | undefined, much: number): number => (kick?.weak ? 1 + poor(p) * much : kick?.out ? 1 + 0.45 * much : 1);
  /** which foot a ball played that way comes to by itself: 1 the right, -1 the left, 0 either. He looks where he runs. */
  function suits(p: Actor, x: number, y: number): -1 | 0 | 1 {
    const v = hyp(p.vx, p.vy),
      fx = v > 1 ? p.vx / v : p.t ? -1 : 1,
      fy = v > 1 ? p.vy / v : 0,
      dx = x - p.x,
      dy = y - p.y,
      // to his right of where he looks. A ball across the body is easy, so to the right it is the left foot that suits
      across = (fx * dy - fy * dx) / (hyp(dx, dy) || 1);
    return across > 0.45 ? -1 : across < -0.45 ? 1 : 0;
  }
  /** The foot he strikes it with. He takes his good one when he can. With a man on him and the ball on the wrong side he cannot. */
  function footOf(p: Actor, x: number, y: number, pr: number): { foot: 1 | -1; weak: boolean; out?: true } {
    const good = p.q.foot === 'left' ? -1 : 1,
      side = suits(p, x, y);
    if (p.q.foot === 'both') return { foot: side || (rnd() < 0.5 ? 1 : -1), weak: false };
    // one who trusts his other foot takes it as it comes, one who does not goes to any trouble to avoid it
    const often = side === -good ? 0.2 + pr * 0.55 : side ? 0.01 : 0.03 + pr * 0.1,
      r = rnd(),
      trusts = p.q.weak ? 1 + (p.q.weak - 2.75) * 0.14 : 1,
      weak = r < often * trusts * (1 - 0.6 * p.habits.avoid);
    if (!weak && p.habits.avoid && r < often * trusts) return { foot: good, weak: false, out: true };
    return { foot: (weak ? -good : good) as 1 | -1, weak };
  }
  function pass(p: Actor, q: Actor, pas: number, pr: number, long: boolean, qx?: number, qy?: number, offs = false, why: Pick<MatchRecord, 'p' | 'factors'> = {}, sure = false): void {
    if (K.receive) {
      // what he is good at counts, and what is left of it with a man on him
      pas += (hand(p, p.s.pas) - eff(p, 'pas')) * 0.5;
      pr *= cl(1 - (cool(p) - 65) * 0.01, 0.5, 1.4);
    }
    if (qx === undefined || qy === undefined) {
      qx = q.x + q.vx * 0.8;
      qy = q.y + q.vy * 0.8;
    }
    const kick = K.feet ? footOf(p, qx, qy, pr) : undefined;
    const d = hyp(qx - p.x, qy - p.y),
      e = footing(p, kick, 0.8) * d * (0.018 + (100 - pas) * 0.00085) * (1 + pr * K.pressError) * (1 - K.understanding * bond(p, q)) * (long ? 1.35 : 1) * (T[p.t].tac.tempo === 2 ? 1 + (K.haste - 0.035) * 8 : 1) * K.passError * W.stray; // in a hurry he is less exact, and on a wet pitch too
    M_.st[p.t].pas++;
    openPass = log('pass', p.t, 'open', { who: p.num, second: q.num, opponent: near(p.x, p.y, other(p.t))[0].num, from: at(p), to: at({ x: qx, y: qy }), ...why });
    q.from = p.i;
    // he plays it and goes
    if (K.oneTwo && !long && !offs && d < 16 && X_(p.t, p.x) > 55 && X_(p.t, p.x) < 95 && p.role !== 'GK' && p.role !== 'DC' && rnd() < K.oneTwo * (1 + 2.5 * p.habits.oneTwo) * (1 - watched(p)) * (pr > 0.3 && attack[p.t].end.pressed === 'through' ? 2 : 1)) p.run = Math.max(p.run, 1.8);
    if (K.joins && p.habits.back && !long && !offs && Math.abs(q.y - 34) < Math.abs(p.y - 34)) gives(p, q);
    assist = sure || K.assistShare >= 1 || assistRnd() < K.assistShare ? p.i : -1;
    passCredit = true;
    if (offs) {
      M_.st[p.t].off++;
      closePass('offside');
      if (rnd() < 0.3) note('off', p.t, q.i, pk([`${q.n} is flagged offside.`, `The flag goes up against ${q.n}.`]));
      return setDead('free', other(p.t), cl(q.x, 1, PW - 1), cl(q.y, 1, PH - 1), 4);
    }
    // the mud takes speed off a ball along the grass, and nobody knows how much until it dies on its way
    const lost = W.short && !long && d > 6 ? (W.short * (d - 6) * (0.3 + rnd() * 1.4)) / d : 0;
    const ox = gs(e),
      oy = gs(e);
    // a long kick from a poor foot hangs in the air, and whoever is near comes under it. A good one is driven, and there before them
    fly(p, qx + ox, qy + oy, long ? (K.keeps && p.role === 'GK' && d > 34 ? cl(16 + feetOf(p) * 0.3, 10.5, 23) : 20) : (13 + d * 0.22) * W.pace, { k: 'pass', to: q.i, hi: long ? 1 : 0, ...kick, ...(K.grades && { clean: passGrade(hyp(ox, oy), d) }), ...(lost && { wx: (p.x - qx) * lost, wy: (p.y - qy) * lost }) });
  }
  /** how much of the goal the keeper leaves open from here: 1 is a keeper who stands about right */
  function exposedGoal(p: Actor, k: Actor, d: number): number {
    if (!K.keeperSpot || k.role !== 'GK') return 1;
    const gx = p.t ? 0 : PW,
      L = hyp(gx - p.x, 34 - p.y) || 1,
      aside = Math.abs((k.x - p.x) * (34 - p.y) - (k.y - p.y) * (gx - p.x)) / L,
      behind = X_(p.t, k.x) < X_(p.t, p.x) - 0.5;
    if (K.keeps && k.stun > 0.3) return 2;
    return behind ? 2.2 : 1 + K.keeperSpot * (cl(aside / 1.1, 0, 3) - 0.7) * cl(1.2 - d / 60, 0.4, 1);
  }
  /** The first defender who can get a leg or his body in the way of a shot from here to there, and how many metres along its way */
  function blocker(p: Actor, x: number, y: number): [Actor, number] | undefined {
    const dx = x - ball.x,
      dy = y - ball.y,
      L = hyp(dx, dy) || 1;
    let b: [Actor, number] | undefined;
    for (const z of outfield(other(p.t))) {
      if (z.stun > 0) continue;
      const on = ((z.x - ball.x) * dx + (z.y - ball.y) * dy) / L,
        aside = Math.abs((z.x - ball.x) * dy - (z.y - ball.y) * dx) / L;
      // the further the ball has to go, the more time he has to step across
      if (on < 0.5 || on > Math.min(REACH.far, L - 0.5) || aside > REACH.shot + on * 0.04) continue;
      if (!b || on < b[1]) b = [z, on];
    }
    return b;
  }
  /** the place for a shot bent to the far post: at an angle, not too near and not beside the goal */
  const bends = (p: Actor, X: number, d: number): boolean => d > 11 && d < 29 && PW - X > 8 && Math.abs(p.y - 34) > 3 && p.q.foot !== 'both' && (p.t ? p.y < 34 : p.y > 34) === (p.q.foot === 'left');
  function shoot(p: Actor, g: number, kind: 0 | 1 | 2 | 3, one?: Chance & { kick?: { foot: 1 | -1; weak: boolean; out?: true } }, met?: 'low' | 'cut', way_?: Strike): void {
    // kind: 0 open play, 1 header, 2 penalty, 3 free kick
    const t = p.t,
      k = keeper(other(t)),
      X = X_(t, p.x),
      d = hyp(PW - X, p.y - 34),
      kp = k.role === 'GK' ? saving(k) : 12,
      s = M_.st[t],
      // one against one it is the keeper who decides: a good one makes himself big and gets a hand to it
      clear = !one && K.aloneTarget && kind === 0 && onlyKeeper(p) ? Math.max(0.05, K.aloneTarget + (kp - 52) / 260) : 0;
    s.sh++;
    // a dead ball he strikes with the foot he likes
    const kick = one ? one.kick : K.feet && kind !== 1 ? (kind ? { foot: (p.q.foot === 'left' ? -1 : 1) as 1 | -1, weak: false } : footOf(p, t ? 0 : PW, 34, cl(1.25 - near(p.x, p.y, other(t))[1] / 5, 0, 1))) : undefined;
    if (!one && kick && p.q.foot && p.q.foot !== 'both' && kind === 0) g *= kick.weak ? 1 - poor(p) * 0.4 * (K.trueChance ? cl(d / 16, 0.2, 1) : 1) : 1 + K.feet * 0.05;
    // from inside he bends it with the inside of his good foot, around the men in the way and mostly to the far post
    const cameIn = K.inside > 0 && inward.by === p.i && inward.left > 0 && !one && kind === 0,
      bent = cameIn && !!kick && !kick.weak && bends(p, X, d),
      // how he strikes it: as the moment asks, and as he likes to
      strike: Strike | undefined = !K.strikes || kind !== 0 ? undefined : bent ? 'curl' : kick?.out && !one ? 'outside' : way_ ?? (one?.how === 'chip' ? 'chip' : strikeFor({ d, near: near(p.x, p.y, other(t))[1], wrong: !!kick?.weak, bends: !one && bends(p, X, d), touch: cl((p.s.tec - 35) / 50, 0, 1), cool: clever(p), habits: p.habits }, rnd)),
      how_ = strike && !one ? STRUCK[strike] : STRUCK.laces,
      own_ = kind === 1 ? knack(p, 'header') : strike ? knack(p, strike) : 0,
      sho = kind === 0 ? striking(p, d, own_) : effOf(p, p.s.sho + own_),
      curl = bent || (strike === 'curl' && !!kick);
    // the outside of the good foot instead of the other one
    if (kick && strike === 'outside' && !kick.out) kick.foot = -kick.foot as 1 | -1, kick.weak = false;
    if (K.strikes && kind === 0 && !one) g *= K.trueChance && d < 9 ? Math.max(how_.good, 0.95) : how_.good;
    tries.set(p, (tries.get(p) ?? 0) + 1);
    let q = one
      ? cl(one.goal * (1 + boost(t, 0) * 0.12) * (1 + (one.how === 'empty' ? 0.2 : 0.8) * finisher(p, d)), 0.01, 0.97)
      : kind === 2
        ? 0.76 + (sho - 50) / 420 - (kp - 50) / 420
        : cl(g * (1 + (sho - 52) / K.finishingScale - ((kp - 52) / K.keepingScale) * (clear ? 1.6 : 1)) * (1 + boost(t, 0) * 0.12) * (K.trueChance && kind === 0 ? 1 + finisher(p, d) * cl(2 - g * 2, 0.3, 1) : exposedGoal(p, k, d)), 0.004, K.trueChance ? 0.96 : 0.86);
    // a header from further out is hard to get past a keeper, however free he was
    if (kind === 1) q *= 1 - K.farHead * cl((d - 6) / 3, 0, 1);
    s.xg += kind === 2 ? 0.76 : g;
    const gets =
        kind === 2 || one
          ? 0
          : cl((1.9 - Math.min(1.9, near(p.x + (t ? -1.5 : 1.5), p.y, other(t))[1])) * 0.22 + (d > 18 ? 0.12 : 0.04), 0, 0.42),
      r = rnd();
    let res: ShotResult,
      over: boolean | undefined,
      gy = 34 + (rnd() < 0.5 ? -1 : 1) * (1 + rnd() * 2.3);
    // nobody blocks a shot he cannot reach, and who is in the way blocks more of them
    const way = K.realBall && gets ? blocker(p, t ? 0 : PW, gy) : undefined,
      blk = !K.realBall ? gets : way ? Math.min(0.6, gets * REACH.often * (1 + K.brave * (sees(way[0]) - 0.55 + bite(way[0]) * 0.25)) * (strike ? how_.block : curl ? 1 - K.bend : 1)) : 0;
    if (r < q) res = 'goal';
    else if (one && r < q + one.save * ((1 - q) / Math.max(0.01, 1 - one.goal))) res = 'save';
    else if (!one && r < q + (1 - q) * blk) res = 'block';
    else if (!one && r < q + (1 - q) * (blk + (1 - blk) * cl(K.onTarget + (sho - 50) / 260 + clear + how_.target + (K.trueChance && kind === 0 ? cl((13 - d) * 0.04, 0, 0.36) : 0), 0.2, clear ? 0.85 : K.trueChance ? 0.72 : 0.62))) res = 'save';
    else {
      res = rnd() < 0.06 ? 'post' : 'wide';
      gy = res === 'post' ? 34 + (rnd() < 0.5 ? -GY : GY) : 34 + (rnd() < 0.5 ? -1 : 1) * (GY + (clear || one ? 0.5 : 0.8) + rnd() * (clear || one ? 1.6 : 5));
      if (K.nearMiss && res === 'wide') {
        // most misses are close ones, and a long shot can go further astray than one from six metres
        const wild = 0.35 + d * 0.075 * (1.25 - sho / 200);
        over = rnd() < (one?.how === 'chip' ? 0.6 : one ? 0.2 : kind === 1 || d > 14 ? 0.5 : 0.35);
        const by = 0.3 + Math.abs(gs(wild * 0.8));
        gy = over ? 34 + (rnd() < 0.5 ? -1 : 1) * rnd() * (GY + 0.5) : 34 + (one ? Math.sign(one.aim - 34) || 1 : p.y > 34 === rnd() < 0.62 ? -1 : 1) * (GY + Math.min(by, 6));
      }
    }
    if (one) {
      // it goes in where the goal is open, and he stops it where he can reach
      const up = one.aim > (one.from + one.to) / 2,
        near_ = up ? one.to : one.from,
        post = 34 + (up ? 1 : -1) * (GY - 0.25);
      if (res === 'goal') gy = one.how === 'placed' && (post - near_) * (up ? 1 : -1) > 0 ? near_ + (post - near_) * (0.3 + rnd() * 0.65) : cl(one.aim + gs(0.6), 34 - 3.2, 34 + 3.2);
      else if (res === 'save') gy = one.how === 'placed' ? cl(near_ + ((one.from + one.to) / 2 - near_) * rnd() * 0.8, 34 - 3.4, 34 + 3.4) : cl(k.y, 34 - 3, 34 + 3);
    } else if (K.keeperSpot && k.role === 'GK' && kind !== 2 && (res === 'goal' || res === 'save')) {
      // the side of the goal the keeper leaves open is where goals go in; what he saves comes nearer to him
      const his = cl(34 + (k.y - 34) * 0.9, 34 - GY, 34 + GY),
        room = [his - (34 - GY), 34 + GY - his],
        up = rnd() < (curl ? (p.y > 34 ? 0.2 : 0.8) : room[1] / (room[0] + room[1])),
        away = res === 'goal' ? 0.62 + rnd() * 0.3 : 0.1 + rnd() * 0.6;
      gy = cl(his + (up ? 1 : -1) * room[up ? 1 : 0] * away, 34 - 3.3, 34 + 3.3);
    }
    if (res === 'goal' || res === 'save') s.on++;
    const gx = t ? 0 : PW,
      bl = res !== 'block' ? 1 : way ? way[1] / (hyp(gx - ball.x, gy - ball.y) || 1) : 0.25;
    M_.mom = { t, i: p.i, res, g: q };
    closePass('won', p);
    log('shot', t, res, {
      who: p.num,
      second: assist >= 0 && assist !== p.i && P[assist].t === t && kind < 2 ? P[assist].num : undefined,
      opponent: near(p.x, p.y, other(t))[0].num,
      from: at(p),
      to: [t ? 0 : PW, Math.round(gy * 10) / 10],
      p: q,
      q: kind === 2 ? 0.76 : g,
      factors: { kind, set: kind >= 2 || (setPlay.left > 0 && setPlay.t === t) ? 1 : 0, distance: d, blocked: blk, shooting: sho, keeper: kp, energy: p.cond, ...(kick?.weak && { weak: 1 }), ...(cameIn && { inside: 1 }), ...(curl && { curl: 1 }), ...(strike && { strike: STRIKES.indexOf(strike) }), ...(one && { alone: 1, out: X_(k.t, k.x), finish: FINISHES.indexOf(one.how) }) },
    });
    // he lies on the grass for a moment
    if (strike === 'overhead' || strike === 'stretch') p.stun = Math.max(p.stun, strike === 'overhead' ? 2.2 : 1.5);
    fly(p, way && res === 'block' ? ball.x + (gx - ball.x) * bl : p.x + (gx - p.x) * bl, way && res === 'block' ? ball.y + (gy - ball.y) * bl : p.y + (gy - p.y) * bl, kind === 1 ? 17 : one?.how === 'chip' ? 13 : one?.how === 'empty' ? 19 : strike ? (K.ownFinish ? speedOf(strike, (p.s.sho + (p.q.own?.hard ?? 0)) * (0.88 + (0.12 * p.cond) / 100)) : STRUCK[strike].speed) : 25, {
      k: 'shot',
      res,
      kind,
      q,
      as: assist,
      gy,
      hi: res === 'wide' && (over ?? rnd() < 0.5) ? 1 : 0,
      alone: clear > 0 || !!one,
      ...(one && { how: one.how }),
      ...(met && { met }),
      ...kick,
      ...(curl && { curl: true }),
      ...(strike && { strike }),
      ...(K.grades && { clean: shotGrade(res, Math.abs(gy - 34) - GY, !!over, d) }),
      // it is there in a moment
      ...(way && res === 'block' && { on: way[0].i, T: Math.max(0.125, way[1] / 25) }),
    });
  }
  function shotEnds(f: Flight): void {
    const p = P[f.by],
      t = p.t,
      k = keeper(other(t)),
      as = f.as! >= 0 && f.as !== p.i && P[f.as!].t === t && f.kind! < 2 ? P[f.as!] : null,
      gx = t ? 0 : PW,
      big = f.q! > 0.16 || !!f.alone;
    if (f.res === 'goal') {
      M_.score[t]++;
      p.g++;
      rate(p, 1.1);
      feel(p, 0.3, 'scored');
      if (as) {
        as.a++;
        rate(as, 0.6);
        feel(as, 0.15, 'set up a goal');
      }
      for (const q of mates_(t)) rate(q, 0.12);
      for (const q of mates_(other(t))) rate(q, q.role === 'GK' || q.role === 'DC' ? -0.25 : -0.1);
      ball.x = gx + (t ? -1 : 1);
      ball.y = f.gy!;
      note(
        'goal',
        t,
        p.i,
        f.kind === 2
          ? `Goal! ${p.n} scores the penalty.`
          : f.kind === 3
            ? `Goal! ${p.n}, straight from the free kick!`
            : f.kind === 1
              ? pk([
                  `Goal! ${p.n} heads it in${as ? ` from ${as.n}’s ${K.stayFor && setPlay.by === as.i && setPlay.left > 0 ? setPlay.how : 'cross'}` : ''}.`,
                  `Goal! ${p.n} rises highest and buries it.`,
                ])
              : f.met && as
              ? pk(f.met === 'cut' ? [`Goal! ${as.n} pulls it back and ${p.n} sweeps it in!`, `Goal! ${p.n} arrives and meets ${as.n}’s cut-back.`] : [`Goal! ${as.n} drives it low across goal, and ${p.n} turns it in!`, `Goal! ${p.n} gets to ${as.n}’s low cross first.`])
              : f.how === 'chip'
              ? pk([`Goal! ${p.n} lifts it over ${k.n}! What a finish!`, `Goal! ${k.n} comes out, and ${p.n} chips him!`])
              : f.how === 'empty'
              ? `Goal! ${p.n} rolls it into the empty net.`
              : Math.abs(X_(t, p.x) - PW) > 18
                ? `Goal! ${p.n}, from distance!`
                : pk([
                    `Goal! ${p.n} finishes${as ? ` after a pass from ${as.n}` : ' it himself'}.`,
                    `Goal! ${p.n} slots it past ${k.n}.`,
                    `Goal! ${as ? `${as.n} finds ${p.n}, and he scores.` : `${p.n} makes it on his own.`}`,
                  ]),
        1,
      );
      kickoff(other(t));
      dead!.w = 5;
      dead!.cel = p.i;
      M_.t += 28;
      added += 25;
      updateAdded();
      return;
    }
    if (f.res === 'save') {
      rate(k, big ? 0.32 : 0.1);
      rate(p, 0.04);
      note(
        'save',
        t,
        p.i,
        pk(
          f.alone
            ? [`${p.n} is through, but ${k.n} spreads himself and saves!`, `One against one, and ${k.n} wins! ${p.n} can’t believe it.`, `Outstanding from ${k.n}! He stands up to ${p.n} and keeps it out.`]
            : big
            ? [`What a save! ${k.n} denies ${p.n}.`, `${p.n} must score, and ${k.n} says no!`]
            : [`${p.n} shoots. ${k.n} saves.`, `${k.n} gathers ${p.n}’s shot.`],
        ),
        big,
      );
      const r = rnd(),
        // out there it meets him where he is, and not on the line
        met = f.how ? f.y0 + (f.gy! - f.y0) * cl((k.x - f.x0) / (gx - f.x0 || 1), 0, 1) : f.gy!;
      // near to him and slow enough he holds it, a great save he only gets a hand to
      const hands = K.keeps && k.role === 'GK' ? gloves(handsOf(k), cl(f.q! * 1.1 + (hyp(f.x0 - k.x, f.y0 - k.y) < 9 ? 0.3 : 0) - (f.kind === 1 ? 0.15 : 0), 0, 1), K.keeperHands) : { hold: 0.62 + holding(k), aside: K.saveCorner - 0.62 - holding(k) };
      if (r < hands.hold - W.spill) {
        ball.x = k.x;
        ball.y = k.y;
        give(k);
        gathers(k, 1.6);
      } else if (r < hands.hold + hands.aside - W.spill) {
        if (!K.realBall) return corner(t, ball.y);
        // he pushes it round the post
        ball.x = k.x;
        ball.y = met;
        if (K.parry && !big && !f.alone) tells(`${p.n} shoots. ${k.n} turns it behind.`);
        comesOff(k);
      }
      else {
        // on a dry day he holds more of them
        const wet = r < hands.hold + hands.aside;
        log('spill', k.t, wet ? 'wet' : 'loose', { who: k.num, second: p.num, from: at(ball) });
        if (K.parry && !big && !f.alone) tells(wet ? `${p.n} shoots.` : `${p.n} shoots. ${k.n} cannot hold it!`);
        if (wet) M_.ev[M_.ev.length - 1].x += ` The wet ball slips out of ${k.n}’s hands!`;
        ball.f = null;
        ball.own = -1;
        ball.vx = (t ? 1 : -1) * (3 + rnd() * 5);
        ball.vy = gs(5);
        ball.lt = other(t);
        if (K.parry) {
          // it comes off his gloves in front of the line, and he has to get up first
          ball.x = k.x + (t ? 0.4 : -0.4);
          ball.y = met;
          k.stun = Math.max(k.stun, K.parry);
          // who has just struck it needs a moment too, so it is often somebody else's
          p.stun = Math.max(p.stun, K.parry * (f.how ? 0.5 : 0.8));
        }
      }
      return;
    }
    if (f.res === 'block') {
      const r = rnd();
      note('block', t, p.i, `${p.n}’s shot is blocked.`);
      if (r < K.blockCorner) return K.realBall ? comesOff(P[f.on!]) : corner(t, p.y);
      if (f.on !== undefined) M_.knock = { i: f.on };
      ball.f = null;
      ball.own = -1;
      ball.vx = (t ? 1 : -1) * (2 + rnd() * 6);
      ball.vy = gs(6);
      ball.lt = other(t);
      return;
    }
    note(
      f.res!,
      t,
      p.i,
      f.res === 'post'
        ? `${p.n} hits the post!`
        : pk(
            big
              ? [`${p.n} should have scored. It goes wide.`, `How has ${p.n} missed that?`]
              : [`${p.n} shoots wide.`, `${p.n} tries his luck. Over the bar.`],
          ),
      big || f.res === 'post',
    );
    if (big) {
      rate(p, -0.22);
      feel(p, -0.2, 'missed a big chance');
    }
    if (f.res === 'post' && rnd() < 0.5) {
      ball.f = null;
      ball.own = -1;
      ball.vx = (t ? 1 : -1) * 6;
      ball.vy = gs(5);
      springs = K.postFree;
      return;
    }
    setDead('goalk', other(t), t ? 5.5 : PW - 5.5, 34 + (f.gy! > 34 ? 6 : -6), 4.5);
    M_.t += 18;
  }
  /** What the last line of text says, once it is known how it went on */
  function tells(x: string): void {
    M_.ev[M_.ev.length - 1].x = x;
  }
  /** The ball comes off a defender and leaves play by itself: behind for a corner if his goal line is near, over the touchline if it is not. `off`: he did not mean to play it there. */
  function comesOff(w: Actor, off = true): void {
    const end = w.t ? PW : 0,
      out = w.t ? 1 : -1,
      deep = Math.max(0.5, Math.abs(end - ball.x)),
      side = ball.y === 34 ? (rnd() < 0.5 ? -1 : 1) : Math.sign(ball.y - 34),
      wide = Math.abs(ball.y - 34);
    if (off) M_.knock = { i: w.i };
    ball.own = -1;
    if (deep > 17 && 34 - wide < deep) return fly(w, cl(ball.x + (rnd() - 0.3) * 9 * out, 2, PW - 2), 34 + side * 36, 11 + rnd() * 4, { k: 'clear', hi: rnd() < 0.4 ? 1 : 0, off });
    // where it crosses the line: never between the posts
    const y = 34 + side * Math.min(33, Math.max(wide + rnd() * 3, GY + 0.9 + rnd() * 4)),
      far = (deep + 2) / deep;
    fly(w, end + out * 2, cl(ball.y + (y - ball.y) * far, 1.5, PH - 1.5), 10 + rnd() * 5, { k: 'clear', hi: !off && deep > 5 ? 1 : 0, off });
  }
  function corner(t: Side, y: number): void {
    M_.st[t].cor++;
    setDead('corner', t, t ? 0.5 : PW - 0.5, y < 34 ? 0.5 : PH - 0.5, 6);
    M_.t += 20;
  }
  const fouls = new Map<Actor, number>();
  /** How freely a man goes in. Near his own goal he stays on his feet, in midfield and further up he stops an attack if he must, and after a foul or two he takes care. */
  function mild(d: Actor): number {
    const X = X_(d.t, d.x);
    return (1 + K.foulPlace * (X < 35 ? -0.45 : X < 70 ? 0.9 : 1.6)) * Math.exp(-K.foulCare * (fouls.get(d) ?? 0));
  }
  const FOULS = ['late', 'clumsy', 'cynical'];
  /* ----- the referee. The match works out what happened between the two men, `referee.ts` what the Laws say to it. ----- */
  /** an advantage he is waiting for, and who gets a card when the ball is next out of play */
  let adv = null as { d: Actor; c: Actor; ruling: Ruling; x: number; y: number; left: number; goals: number; e: MatchRecord } | null;
  const books: { d: Actor; c: Actor; ruling: Ruling; goals: number }[] = [],
    since = new Map<Actor, number>(), // fouls since his last card
    limits = { fair: K.fair, reckless: K.reckless, excess: K.excess, persist: K.persist };
  /** What a foul on this man stops: how far the goal is, whether he goes there, and who could still get in his way or help him */
  function stops(d: Actor, c: Actor): 0 | 1 | 2 {
    const X = X_(c.t, c.x),
      dx = (c.t ? 0 : PW) - c.x,
      dy = 34 - c.y,
      far = hyp(dx, dy) || 1,
      v = hyp(c.vx, c.vy);
    if (X < 50 || (v > 1 && (c.vx * dx + c.vy * dy) / (v * far) < 0.35)) return 0;
    const pace = topSpeed(c) * 0.95;
    let cover = 0,
      help = 0;
    for (const z of outfield(d.t)) {
      if (z === d || z.stun > 0.3) continue;
      const vz = topSpeed(z);
      for (let go = 3; go < far - 3; go += 3)
        if (Math.max(0, hyp(c.x + (dx * go) / far - z.x, c.y + (dy * go) / far - z.y) - 1) / vz < go / pace) {
          cover++;
          break;
        }
    }
    if (!cover && far < 38 && Math.abs(dy) < Math.abs(dx) * 1.2 + 3) return 2;
    for (const z of outfield(c.t)) if (z !== c && X_(c.t, z.x) > X - 3 && hyp(z.x - c.x, z.y - c.y) < 28) help++;
    return v > 2.5 && cover - help * 0.5 <= K.promising ? 1 : 0;
  }
  /** He goes in on a man and there is contact. True when the referee stops play. */
  function contact(d: Actor, c: Actor, how: Challenge['how']): boolean {
    const X = X_(c.t, c.x);
    if (d.off || (inArea(X, c.y) && rnd() < K.boxCaution)) return false; // near his own goal he pulls out in time
    const speed = hyp(d.vx - c.vx, d.vy - c.vy),
      run = hyp(c.vx, c.vy),
      behind = run > 1 ? ((c.x - d.x) * c.vx + (c.y - d.y) * c.vy) / (run * Math.max(0.3, hyp(c.x - d.x, c.y - d.y))) : 0,
      chance = how === 'air' || how === 'hold' ? 0 : stops(d, c);
    // beaten, with the man running away from him: some pull him back. The last man thinks twice, and so does one who is booked
    if (how === 'tackle' && behind > 0.2 && rnd() < [0.08, 0.3, 0.12][chance] * (d.yel ? 0.3 : 1)) how = 'hold';
    const late = Math.abs(gs(K.late)),
      force = Math.round((how === 'hold' ? 0.22 + late * 0.8 : 0.08 + Math.min(1, speed / 9) * 0.22 + Math.max(0, behind) * 0.1 + late + (stance(d) === 'hard' ? 0.05 : stance(d) === 'feet' ? -0.04 : 0)) * 1000) / 1000,
      seen: Challenge = { how, force, X, y: c.y, chance, earlier: since.get(d) ?? 0 },
      ruling = judge(seen, limits),
      facts = { who: d.num, second: c.num, from: at(c), factors: { force, chance, holds: how === 'hold' ? 1 : 0, air: how === 'air' ? 1 : 0, earlier: seen.earlier, speed: Math.round(speed * 10) / 10, behind: Math.round(behind * 100) / 100 } };
    if (!ruling.foul) {
      log('call', d.t, 'play on', facts);
      return false;
    }
    M_.st[d.t].foul++;
    fouls.set(d, (fouls.get(d) ?? 0) + 1);
    since.set(d, seen.earlier + 1);
    // the man fouled has to stay on his feet for an advantage
    const on = how !== 'keeper' && !adv && mayPlayOn(ruling, seen, d.yel + ruling.card >= 2) && rnd() < K.advantage * (1.15 - force),
      e = log('foul', d.t, on ? 'advantage' : ruling.penalty ? 'penalty' : 'free kick', { ...facts, ...(ruling.why && { why: ruling.why }) });
    if (on) {
      adv = { d, c, ruling, x: c.x, y: c.y, left: 3, goals: M_.score[c.t], e };
      d.stun = Math.max(d.stun, 1);
      note('adv', c.t, c.i, `${d.n} fouls ${c.n}, but the referee plays advantage.`);
      return false;
    }
    if (adv) played();
    punish(d, c, ruling);
    if (rnd() < (ruling.reckless ? 0.08 : 0.006)) hurt(c);
    M_.t += 22;
    if (ruling.penalty) {
      note('pen', c.t, c.i, how === 'hold' ? `Penalty! ${d.n} holds ${c.n} back.` : `Penalty! ${d.n} brings down ${c.n}.`, 1);
      setDead('pen', c.t, c.t ? 11 : PW - 11, 34, 7);
    } else setDead('free', c.t, c.x, c.y, X > 70 ? 6 : 3);
    return true;
  }
  /** The advantage is over and was one. The card waits until the ball is out of play. */
  function played(): void {
    const { d, c, ruling, goals } = adv!;
    adv = null;
    if (ruling.card) books.push({ d, c, ruling, goals });
  }
  function punish(d: Actor, c: Actor, { card, why }: Ruling): void {
    if (!card || d.off) return;
    d.yel += card;
    since.set(d, 0);
    M_.st[d.t].yel += card === 1 ? 1 : 0;
    rate(d, -0.4);
    log('card', d.t, d.yel < 2 ? 'yellow' : card === 2 ? 'red' : 'second', { who: d.num, second: c.num, why: why! });
    const what = REASONS[why!](c.n);
    if (d.yel < 2) return note('yel', d.t, d.i, `${d.n} is booked for ${what}.`);
    d.sent = card === 2 ? 'straight' : 'second';
    d.off = 1;
    M_.st[d.t].red++;
    note('red', d.t, d.i, card === 2 ? `Red card! ${d.n} is sent off for ${what}.` : `A second yellow for ${what}, and ${d.n} is off!`, 1);
    rate(d, -1);
  }
  /** Four times a second: is the advantage still one, and does somebody who has to go interfere? True when he whistles. */
  function follows(): boolean {
    if (adv) {
      const { c } = adv;
      if (ball.f?.k === 'shot' && P[ball.f.by].t === c.t) played();
      else if (ball.own >= 0 && P[ball.own].t !== c.t) {
        M_.t += 12;
        setDead('free', other(c.t), c.x, c.y, 3);
        return true;
      } else if ((adv.left -= DT) <= 0) played();
    }
    for (const { d, c, ruling } of books) {
      if (d.off || d.yel + afterAdvantage(ruling, false).card < 2) continue;
      const on = ball.own >= 0 ? P[ball.own] : null;
      if (on === d || (on && on.t === c.t && hyp(d.x - on.x, d.y - on.y) < 1.5)) {
        M_.t += 12;
        setDead('free', c.t, cl(ball.x, 1, PW - 1), cl(ball.y, 1, PH - 1), 4);
        dead!.ind = true;
        return true;
      }
    }
    return false;
  }
  function foul(d: Actor, c: Actor) {
    // defender, carrier
    if (K.referee) return contact(d, c, d.role === 'GK' ? 'keeper' : 'tackle');
    const X = X_(c.t, c.x),
      Y = c.y,
      pen = X > PW - 16.5 && Math.abs(Y - 34) < 20.2;
    if (pen && rnd() < K.boxCaution) return false;
    M_.st[d.t].foul++;
    fouls.set(d, (fouls.get(d) ?? 0) + 1);
    log('foul', d.t, pen ? 'penalty' : 'free kick', { who: d.num, second: c.num, from: at(c) });
    const r = rnd(),
      card = r < K.straightRed ? 2 : r < (pen ? 0.4 : K.booking) ? 1 : 0;
    if (card) {
      d.yel += card;
      M_.st[d.t].yel += card === 1 ? 1 : 0;
      rate(d, -0.4);
      log('card', d.t, d.yel >= 2 ? (card === 2 ? 'red' : 'second') : 'yellow', { who: d.num });
      if (d.yel >= 2) {
        d.sent = card === 2 ? 'straight' : 'second';
        d.off = 1;
        M_.st[d.t].red++;
        note(
          'red',
          d.t,
          d.i,
          card === 2 ? `Red card! ${d.n} is sent off for a dreadful tackle.` : `A second yellow, and ${d.n} is off!`,
          1,
        );
        rate(d, -1);
      } else note('yel', d.t, d.i, `${d.n} is booked for a ${pk(FOULS)} tackle on ${c.n}.`);
    }
    if (rnd() < 0.012) hurt(c);
    M_.t += 22;
    if (pen) {
      note('pen', c.t, c.i, `Penalty! ${d.n} brings down ${c.n}.`, 1);
      setDead('pen', c.t, c.t ? 11 : PW - 11, 34, 7);
    } else setDead('free', c.t, c.x, c.y, X > 70 ? 6 : 3);
    return true;
  }
  function hurt(p: Actor) {
    if (p.hurt) return;
    p.hurt = 1;
    p.cond = Math.min(p.cond, 38);
    M_.inj.push(p.i);
    note('inj', p.t, p.i, `${p.n} is down, and he’s holding his ${pk(['hamstring', 'ankle', 'knee', 'calf', 'groin'])}.`, 1);
  }

  /** who waits outside the box for a corner pulled back: the best shot who is not a big target */
  const edgeMan = (t: Side, taker?: Actor): Actor => {
    const chosen = outfield(t).filter((p) => p !== taker && (p.role === 'CM' || p.role === 'WG'));
    return (chosen.length ? chosen : outfield(t).filter((p) => p !== taker)).sort((a, b) => b.s.sho - a.s.sho || a.i - b.i)[0];
  };
  /** who stays upfield when the other side has a corner */
  const upfield = (t: Side): Actor[] => outfield(t).sort((a, b) => b.sides[0].hu - a.sides[0].hu || a.i - b.i).slice(0, T[t].tac.stayUp ?? 0);

  /** Who holds back while his side plays a ball into the box, and which of their men left upfield he has (-1: the spare man) */
  const rest = new Map<number, number>();
  function holdBack(D: Dead): void {
    rest.clear();
    const t = D.t, jobs = attack[t].jobs, theirs = other(t);
    const up = (T[theirs].tac.stayUp !== undefined ? upfield(theirs) : outfield(theirs).filter((p) => p.role === 'ST')).filter((p) => p.role !== 'GK');
    const free = outfield(t).filter((p) => p.i !== D.tk && p.i !== D.sh);
    // how many stay back is the set-piece page's choice. The men named there come first; for the other places
    // those who threaten least in the air, and a centre-back only when there is nobody else.
    const n = T[t].tac.hold ?? 2;
    const men = (T[t].tac.holdWho ?? []).slice(0, n).flatMap((slot) => free.filter((p) => slot > 0 && p.slot === slot));
    const threat = (p: Actor): number => (K.timing ? inAir(p) : eff(p, 'str')) * 0.7 + eff(p, 'sho') * 0.3;
    const keep = (p: Actor): number => (p.role === 'DC' ? 2 : T[t].tac.aim === p.slot ? 1 : 0);
    const others = free.filter((p) => !men.includes(p)).sort((a, b) => keep(a) - keep(b) || threat(a) - threat(b) || a.i - b.i);
    men.push(...others.slice(0, Math.max(0, n - men.length)));
    const left = [...men];
    for (const him of up) {
      if (!left.length) break;
      // the quickest of them goes to each
      left.sort((a, b) => b.s.pac - a.s.pac || a.i - b.i);
      rest.set(left.shift()!.i, him.i);
    }
    for (const p of left) rest.set(p.i, -1);
  }

  /* ----- restarts ----- */
  function restart(): void {
    const D = dead!,
      t = D.t,
      k = D.k;
    let [q] = near(D.x, D.y, t);
    if (k === 'goalk') q = keeper(t);
    else if (q.role === 'GK' && k !== 'free')
      q = outfield(t).sort((a, b) => hyp(a.x - D.x, a.y - D.y) - hyp(b.x - D.x, b.y - D.y))[0];
    if (k === 'corner') q = P[D.tk!] || q;
    const listed = k === 'pen' ? T[t].tac.pens?.map((i) => P[t * 11 + i]).find((z) => !z.off) : undefined;
    if (listed) q = listed;
    else if (k === 'pen')
      q =
        T[t].tac.pen !== undefined && !P[t * 11 + T[t].tac.pen!].off
          ? P[t * 11 + T[t].tac.pen!]
          : outfield(t).sort((a, b) => b.s.sho - a.s.sho)[0];
    if (K.walkUp && D.tk !== undefined && !P[D.tk].off) q = P[D.tk];
    q.x = D.x;
    q.y = D.y;
    dead = null;
    ball.x = D.x;
    ball.y = D.y;
    ball.lt = t;
    ball.own = q.i;
    assist = -1;
    passCredit = false;
    counterT = 0;
    if (k === 'pen') return shoot(q, 0.76, 2);
    if (k === 'goalk' || k === 'throw' || k === 'corner') offDead = true;
    const X = X_(t, D.x),
      d = hyp(PW - X, D.y - 34);
    const direct = T[t].tac.directFree;
    // nobody may score straight from an indirect one
    if (D.ind) return pass(q, near(D.x, D.y, t, q.i)[0], 80, 0, false, undefined, undefined, false, {}, true);
    if (k === 'free' && d < 27 && Math.abs(D.y - 34) < 16 && (direct ? direct === 'shoot' && rnd() < 0.85 : rnd() < 0.6)) {
      setPlay = { t, left: 1, by: q.i, how: 'free kick' };
      return shoot(q, 0.062 + (27 - d) * 0.002, 3);
    }
    if (D.box && (k === 'throw' || X <= 72)) {
      assist = q.i;
      passCredit = true;
      setPlay = { t, left: 12, by: q.i, how: k === 'throw' ? 'long throw' : 'free kick' };
      const side = D.y < 34 ? -1 : 1,
        long = k === 'throw',
        x = X_(t, long ? PW - 5 - rnd() * 6 : Math.min(PW - 5, freeLine(D) + 5 + rnd() * 5)),
        y = long ? 34 + side * (3 + rnd() * 6) : 34 + (T[t].tac.wideFree === 'far' ? -side : side) * 4 + gs(5);
      log('set piece', t, long ? 'long throw' : 'deep free kick', { who: q.num, from: at(q), to: at({ x, y }) });
      raids(t, x, y);
      return fly(q, x, y, long ? 15 : 20, { k: 'cross', hi: 1, sp: T[t].tac.sp ?? 40 });
    }
    if (k === 'corner' || (k === 'free' && X > 72)) {
      assist = q.i;
      passCredit = true;
      setPlay = { t, left: K.stayFor ? 12 : 9, by: q.i, how: k === 'corner' ? 'corner' : 'free kick' };
      const T_ = T[t].tac,
        cor = k === 'corner' ? T_.cor || 'mid' : direct === 'layoff' && d < 27 ? 'short' : T_.wideFree || 'mid',
        sp = T_.sp ?? 40,
        play = log('set piece', t, cor, { who: q.num, from: at(q) });
      if (cor === 'short') {
        const z =
          D.sh !== undefined && !P[D.sh].off
            ? P[D.sh]
            : outfield(t)
                .filter((p) => p !== q)
                .sort((a, b) => hyp(a.x - q.x, a.y - q.y) - hyp(b.x - q.x, b.y - q.y))[0];
        if (k === 'corner' && !K.walkUp) {
          z.x = X_(t, 92);
          z.y = q.y < 34 ? 10 : 58;
        }
        play.to = at(z);
        raids(t, X_(t, 97), 34);
        return pass(q, z, 80, 0, false, undefined, undefined, false, {}, true);
      }
      if (cor === 'edge') {
        const z = edgeMan(t, q);
        play.to = at(z);
        raids(t, X_(t, 97), 34);
        return fly(q, z.x + gs(1.5), z.y + gs(1.5), 21, { k: 'pass', to: z.i, hi: 1 });
      }
      const crowd = cor === 'keeper',
        x = X_(t, crowd ? PW - 2.5 - rnd() * 3.5 : PW - 4 - rnd() * 8),
        y = 34 + (cor === 'mid' || crowd ? 0 : (q.y < 34 ? -1 : 1) * (cor === 'near' ? 5 : -5)) + gs((crowd ? 4 : 6.5) - sp * 0.035);
      play.to = at({ x, y });
      raids(t, x, y);
      return fly(q, x, y, 19, { k: 'cross', hi: 1, sp, crowd });
    }
    if (k === 'goalk') return void decide(q);
    const c = mates_(t)
      .filter((z) => !z.off && z !== q && z.role !== 'GK')
      .sort((a, b) => hyp(a.x - D.x, a.y - D.y) - hyp(b.x - D.x, b.y - D.y))
      .slice(0, 4)
      .sort((a, b) => near(b.x, b.y, other(t))[1] - near(a.x, a.y, other(t))[1]);
    const fkTarget = c[rnd() < 0.75 ? 0 : 1]!;
    pass(q, fkTarget, eff(q, 'pas') + 12, 0, false, undefined, undefined, K.realBall && X_(t, fkTarget.x) > Math.max(offLine(t), X_(t, q.x)) && X_(t, fkTarget.x) > PW / 2, {}, true);
  }
  function aerial(f: Flight): void {
    // a high ball comes down, and people jump for it
    const A: [Actor, number][] = [],
      R_ = f.k === 'cross' ? 4.2 : 3.2;
    for (const p of P)
      if (!p.off) {
        const d = hyp(p.x - ball.x, p.y - ball.y) + (W.blur ? Math.abs(gs(W.blur)) : 0),
          gk = p.role === 'GK';
        if (gk && K.keeps && !(coming[p.t].ball === f && coming[p.t].goes) && d > 1.6) continue;
        if (d < (gk ? 4.5 : R_))
          A.push([
            p,
            (gk
              ? claimsHigh(p) + (K.keeps && p.pos === 'GK' ? highOf(p) * K.keeperHigh : 0) + (f.crowd ? 12 : 22)
              : (K.timing ? inAir(p) : eff(p, 'str')) * 0.7 + eff(p, p.t === P[f.by].t ? 'sho' : 'def') * 0.3 + (f.to === p.i ? 10 : 0) - (f.k === 'cross' && p.t === P[f.by].t ? watched(p) * K.crampHead : 0) + (f.sp !== undefined && p.t !== P[f.by].t && X_(p.t, p.x) < 20 ? K.headClear : 0)) -
              d * 9 +
              gs(17),
          ]);
      }
    if (!A.length) {
      ball.f = null;
      ball.own = -1;
      ball.vx *= 0.35;
      ball.vy *= 0.35;
      return;
    }
    const w = A.sort((a, b) => b[1] - a[1])[0][0],
      X = X_(w.t, ball.x),
      by = P[f.by];
    if (flagOff(w)) return;
    offSet.clear();
    w.x += (ball.x - w.x) * 0.6;
    w.y += (ball.y - w.y) * 0.6;
    if (w.t === by.t && f.k === 'pass') completed(w);
    if (w.t !== by.t) closePass('intercepted', w);
    if (K.referee) {
      // whoever loses the duel may climb on him or push him. Challenges on the keeper happen at every other high ball
      const q = A.find(([p]) => p.t !== w.t && p.role !== 'GK' && hyp(p.x - w.x, p.y - w.y) < 2.5)?.[0];
      if (q && rnd() < K.airFoul * (w.role === 'GK' ? 1.5 : 1) * mild(q) * (q.yel ? K.bookedCare * 2 : 1) && contact(q, w, 'air')) return;
      // a corner or a wide free kick: a marker who does not look at the ball holds his man
      if (f.sp !== undefined && rnd() < K.grip) {
        const a = outfield(by.t).filter((p) => p !== w && inArea(X_(p.t, p.x), p.y)).sort((p, z) => hyp(p.x - ball.x, p.y - ball.y) - hyp(z.x - ball.x, z.y - ball.y))[0],
          m = a && near(a.x, a.y, other(by.t));
        if (m && m[0].role !== 'GK' && m[1] < 2 && contact(m[0], a, 'hold')) return;
      }
    }
    if (w.role === 'GK') {
      if (K.keeps && w.t !== by.t) {
        const among = A.filter(([p]) => p.t !== w.t && hyp(p.x - w.x, p.y - w.y) < 2.4).length, c = claimed(handsOf(w), among, w.habits.punch), r = rnd(), side = Math.abs(ball.y - 34) > 1 ? Math.sign(ball.y - 34) : rnd() < 0.5 ? -1 : 1;
        if (r < c.punch) {
          M_.gloves = { i: w.i, how: 'punched' };
          log('claim', w.t, 'punched', { who: w.num, from: at(ball) });
          rate(w, 0.05);
          ball.z = 0;
          // strong in the air: away and to the side. Weak: to the edge of the box
          const far = 11 + rnd() * 9 + cl(highOf(w), -20, 20) * 0.22;
          return fly(w, X_(w.t, X + far), cl(ball.y + side * (3 + rnd() * 9) + gs(3), -3, PH + 3), 14, { k: 'clear', hi: 0 });
        }
        if (r < c.punch + c.drop) {
          M_.gloves = { i: w.i, how: 'dropped' };
          log('claim', w.t, 'dropped', { who: w.num, from: at(ball) });
          rate(w, -0.12);
          w.stun = Math.max(w.stun, 0.8);
          ball.f = null;
          ball.own = -1;
          ball.lt = w.t;
          ball.vx = (w.t ? -1 : 1) * (1 + rnd() * 3);
          ball.vy = gs(3);
          return;
        }
        log('claim', w.t, 'caught', { who: w.num, from: at(ball) });
        rate(w, 0.04);
      }
      give(w);
      gathers(w, 1.4);
      return;
    }
    if (K.keeps) {
      // he came for it and did not get there: his goal is open
      const k = A.find(([p]) => p.role === 'GK' && p.t !== by.t && coming[p.t].ball === f && coming[p.t].goes)?.[0] ?? (w.t === by.t && coming[other(by.t)].ball === f && coming[other(by.t)].goes ? keeper(other(by.t)) : undefined);
      if (k && w !== k && X_(k.t, k.x) > 3) {
        M_.gloves = { i: k.i, how: 'missed' };
        log('claim', k.t, 'missed', { who: k.num, second: w.num, from: at(ball) });
        k.stun = Math.max(k.stun, 1.2);
        if (w.t === by.t) rate(k, -0.08);
      }
    }
    if (w.t === by.t && X > PW - 15 && Math.abs(ball.y - 34) < 13) {
      assist = by.i;
      passCredit = true;
      const g =
        xgAt(X, ball.y) * (0.42 + (f.sp !== undefined ? (f.sp - 40) * 0.0034 : 0)) * (f.sp !== undefined ? K.runUp : 1) * (A.length > 2 ? 0.8 : 1) * (f.crowd ? K.packedHead : 1) * openAt(w) * K.headerFactor * (K.trueChance ? 1 + cl((8.5 - hyp(PW - X, ball.y - 34)) / 3, 0, 1.3) : 1);
      // the ball drops behind him and nobody is close: over his own head
      if (K.strikes && f.k === 'cross' && (w.role === 'ST' || w.habits.overhead) && X > PW - 13 && near(w.x, w.y, other(w.t))[1] > 0.45 && rnd() < 0.015 + w.habits.overhead * cl((w.s.tec - 30) / 40, 0.3, 1.2)) return shoot(w, g, 0, undefined, undefined, 'overhead');
      // too little on it to be worth a header at goal: he keeps it in play for whoever comes
      if (g < K.headPoor) return fly(w, X_(w.t, X - 5 - rnd() * 9), cl(w.y + gs(8), 1, PH - 1), 11, { k: 'clear', hi: 0 });
      return shoot(w, g, 1);
    }
    if (w.t !== by.t && X < 24) {
      rate(w, 0.05 * K.smallPraise);
      if (X < 14 && rnd() < K.headCorner) return K.realBall ? comesOff(w, false) : corner(by.t, ball.y);
      log('clear', w.t, 'header', { who: w.num, from: at(ball) });
      return fly(w, X_(w.t, cl(X + 14 + rnd() * 22, 0, PW)), cl(w.y + gs(13), -4, PH + 4), 15, { k: 'clear', hi: 0 });
    }
    if (rnd() < 0.62) give(w);
    else {
      ball.f = null;
      ball.own = -1;
      ball.lt = w.t;
      ball.vx = gs(5);
      ball.vy = gs(5);
    }
  }

  /* ----- moving without the ball ----- */
  /** how sure the other team is, from 0 to 1, of the way this one always goes */
  const seen: [number, number] = [0, 0];
  let front = -1; // the centre-back standing in front of a lone striker
  function marks() {
    // who picks up whom, worked out once a second
    const mark0 = K.pickUp ? [...mark] : mark;
    mark.fill(-1);
    const t = other(poss()),
      own: [Actor, Actor][] = [];
    for (const p of outfield(t))
      for (const a of p.q.ask ?? [])
        if (typeof a === 'object') {
          const him = mates_(other(t)).find((z) => z.num === a.mark && !z.off);
          if (him) own.push([p, him]);
        }
    kept.fill(false);
    if (K.goesBack && !dead) {
      follow(t);
      for (const p of outfield(t)) { const f = p.role === 'WG' ? trails[p.i] : undefined; if (f?.goes && f.on >= 0 && f.on !== ball.own && p.i !== presser && p.stun <= 0) own.push([p, P[f.on]]); }
    }
    const how = K.guards ? (T[t].tac.marking ?? 'space') : 'space',
      watch = K.guards ? T[t].tac.watch : undefined;
    if (watch?.length)
      for (const him of outfield(other(t))) {
        const care = careFor(watch, him.q);
        if ((care !== 'close' && care !== 'two') || him.i === ball.own || X_(t, him.x) > 80) continue;
        // whoever has him keeps him, else the nearest who can leave his place
        const near_ = outfield(t)
          .filter((p) => p.role !== 'ST' && p.i !== presser && p.stun <= 0 && !own.some((o) => o[0] === p))
          .map((p) => ({ p, d: hyp(p.x - him.x, p.y - him.y) - (mark0[p.i] === him.i ? 8 : 0) }))
          .sort((a, b) => a.d - b.d);
        for (const { p } of near_.slice(0, care === 'two' ? 2 : 1)) own.push([p, him]), (kept[p.i] = true);
      }
    for (const [p, him] of own) mark[p.i] = him.i;
    // a high press picks up men in the other half too, so the player on the ball has nobody easy to find
    const hunt = how !== 'space' || (K.pressMarks > 0 && ((T[t].tac.press === 2 && (!K.guards || startOf(T[t].tac) === 'high')) || (counterT > 0 && T[t].tac.lose === 'press')));
    if (X_(t, ball.x) > (hunt ? 106 : 52)) return;
    const reach = how === 'men' ? 100 : hunt && X_(t, ball.x) > 52 ? 95 : 46;
    const att = outfield(other(t))
        .filter((p) => p.i !== ball.own && X_(t, p.x) < reach && !own.some((o) => o[1] === p) && !(watch?.length && careFor(watch, p.q) === 'leave'))
        .sort((a, b) => X_(t, a.x) - X_(t, b.x)),
      free_ = outfield(t).filter((p) => p.role !== 'ST' && !(K.goesBack && p.role === 'WG' && trails[p.i] && !trails[p.i].goes && how !== 'men') && !own.some((o) => o[0] === p) && !(K.pickUp && (p.i === presser || p.stun > 0)));
    // two centre-backs share a lone striker: one stays between him and the goal, the other between him and the ball
    front = -1;
    if (K.doubleTeam && how !== 'men' && X_(t, ball.x) < K.doubleTeam) {
      const men = att.filter((a) => a.role === 'ST');
      if (men.length === 1) {
        const him = men[0],
          pair = free_
            .filter((p) => p.role === 'DC')
            .sort((a, b) => hyp(a.x - him.x, a.y - him.y) - hyp(b.x - him.x, b.y - him.y))
            .slice(0, 2);
        if (pair.length === 2) {
          for (const p of pair) {
            mark[p.i] = him.i;
            free_.splice(free_.indexOf(p), 1);
          }
          front = pair[1].i;
          att.splice(att.indexOf(him), 1);
        }
      }
    }
    // man for man: whoever had him before, takes him again. Near the own goal whoever is best placed does.
    if (how === 'men' && X_(t, ball.x) > 50)
      for (const p of [...free_]) {
        const a = att.find((z) => z.i === his[p.i]);
        if (!a || hyp(a.x - p.x, a.y - p.y) > 34) continue;
        mark[p.i] = a.i;
        free_.splice(free_.indexOf(p), 1);
        att.splice(att.indexOf(a), 1);
      }
    for (const a of att) {
      let b = -1,
        bd = how === 'men' && X_(t, ball.x) > 34 ? 26 : K.pickUp && X_(t, a.x) < 30 ? 20 : 13;
      // who can get between him and the goal first, and not who is nearest to him
      const on = K.pickUp * 0.6,
        ax = a.x + a.vx * on - (t ? -1 : 1) * 1.5 * K.pickUp,
        ay = a.y + a.vy * on;
      free_.forEach((p, i) => {
        const d = hyp(p.x - ax, p.y - ay) - (mark0[p.i] === a.i ? (how === 'men' ? 4 : 1.5) * K.pickUp : 0) + (p.role === 'CM' || p.role === 'WG' ? 2 : 0);
        if (d < bd) {
          bd = d;
          b = i;
        }
      });
      if (b >= 0) {
        mark[free_[b].i] = his[free_[b].i] = a.i;
        free_.splice(b, 1);
      }
    }
  }
  const poss = (): Side =>
    dead ? dead.t : ball.own >= 0 ? P[ball.own].t : ball.f && ball.f.k !== 'clear' ? P[ball.f.by].t : ball.lt || 0;
  const aim: [number, number, number] = [0, 0, 0];
  /** The man an idea has sent on his way, for so many seconds more */
  interface Play { id: IdeaId; by: Actor; side: number; left: number }
  const BOX_IDEAS = new Set<IdeaId>(['cut-back', 'through ball', 'late runners']),
    play: [Play[], Play[]] = [[], []],
    chain: [({ ideas: IdeaId[]; left: number } | null), ({ ideas: IdeaId[]; left: number } | null)] = [null, null],
    nextTry: [Record<string, number>, Record<string, number>] = [{}, {}];
  /** the ball goes to this man for an idea of his manager's, now */
  const sets = (t: Side, id: IdeaId, q: Actor): boolean => play[t].some((a) => a.id === id && a.by === q);
  /** how much more a manager's wish makes this kind of cross worth */
  const kindWorth = (end: Attack['end'], kind: 'high' | 'low' | 'cut'): number => (end.crossKind === 'any' ? 1 : end.crossKind === kind ? (kind === 'high' ? 1.2 : K.crossTold) : 0.35);
  /** the men at the post he should aim for count for more */
  function atPost(t: Side, y: number, ballY: number): number {
    const want = attack[t].end.crossAim;
    if (want === 'any') return 1;
    const nearer = (y - 34) * Math.sign(ballY - 34);
    return want === 'near' ? (nearer > 1 ? 1.25 : 0.4) : nearer < -1 ? 1.25 : 0.4;
  }
  /** what a pass to this man is worth more because of an idea */
  function wanted(way: Attack, p: Actor, q: Actor, X: number, QX: number, d: number): number {
    if (way === NOTHING) return 0;
    const now = play[p.t].find((a) => a.by === q);
    if (!now) return 0;
    // he starts on a ball over the top, and that has its own choice
    if (now.id === 'through ball') return 0;
    if (now.id === 'target man') return d > 20 ? K.ideaPass * 2.4 + K.longCare : 0;
    if (now.id === 'free the winger') return d > 22 ? K.ideaPass * 1.2 : 0;
    if (now.id === 'overlap' || now.id === 'underlap') return QX > X - 1 ? K.ideaPass : 0;
    // a one-two: he has just given it, and wants it back
    if (now.id === 'one-two') return q.i === p.from ? K.ideaPass * 2 : QX > X - 3 ? K.ideaPass * 0.5 : 0;
    return QX > X - 3 ? K.ideaPass * 0.8 : 0;
  }
  function ideaWindow(id: IdeaId, ow: Actor, w: Actor, X: number, Y: number, wide: number): { side: number; left: number } {
    const t = ow.t, WX = X_(t, w.x), WY = Y_(t, w.y);
    const central = Math.abs(WY - 34) < 5;
    const side = central ? Math.sign(Y - 34) || 1 : Math.sign(WY - 34) || 1;
    const beside = central || side === Math.sign(Y - 34);
    let left = 0;
    if (id === 'overlap') left = w !== ow && beside && wide > 10 && X > 50 && X < 94 && WX < X + 4 && WX > X - 26 ? 4 : 0;
    else if (id === 'underlap') left = w !== ow && beside && wide > 15 && X > 50 && X < 94 && WX < X + 4 && WX > X - 26 ? 4 : 0;
    else if (id === 'cut-back') left = w === ow && X > 66 && X < 95 && wide > 11 ? 4 : 0;
    else if (id === 'through ball') left = w !== ow && X > 34 && X < 82 && offLine(t) < 84 && WX > X + 4 && WX < offLine(t) + 0.5 ? 3 : 0;
    else if (id === 'one-two') left = X > 52 && X < 92 && wide < 20 && (w !== ow || false) && hyp(w.x - ow.x, w.y - ow.y) < 22 ? 3 : 0;
    else if (id === 'free the winger') left = w !== ow && !beside && wide > 5 && X > 44 && X < 90 ? 5 : 0;
    else if (id === 'target man') left = w !== ow && X > 14 && X < 60 && WX > X + 18 ? 3.5 : 0;
    else left = w !== ow && X > 76 && wide > 9 && WX < 90 ? 3.5 : 0;
    return { side, left };
  }
  /** until when he who got the ball out wide through an idea thinks of the cross first */
  const sentWide: number[] = [];
  /** Is this the moment for one of his team's ideas? One wide/build idea and one box/finishing idea may run together. */
  function ideas(ow: Actor): void {
    const t = ow.t,
      active = play[t];
    if (chain[t]) { chain[t]!.left -= DT; if (chain[t]!.left <= 0) chain[t] = null; }
    for (let i = active.length - 1; i >= 0; i--) {
      const a = active[i]!;
      a.left -= DT;
      if (a.left <= 0 || a.by.off || (a.by === ow && a.id !== 'cut-back' && a.id !== 'one-two')) {
        if (a.by === ow && !a.by.off && !BOX_IDEAS.has(a.id)) {
          if (a.id === 'overlap' || a.id === 'underlap' || a.id === 'free the winger') sentWide[a.by.i] = M_.t + 6;
          chain[t] = { ideas: a.id === 'target man' ? ['through ball', 'late runners'] : ['cut-back', 'late runners', 'through ball'], left: 3.5 };
        }
        active.splice(i, 1);
      }
    }
    if (active.length >= 2 || ow.role === 'GK') return;
    const X = X_(t, ow.x),
      Y = Y_(t, ow.y),
      wide = Math.abs(Y - 34),
      hasBox = active.some((a) => BOX_IDEAS.has(a.id)),
      hasBuild = active.some((a) => !BOX_IDEAS.has(a.id));
    for (const x of attack[t].list) {
      if (BOX_IDEAS.has(x.id) ? hasBox : hasBuild) continue;
      const tryKey = x.any ? x.id : `${x.id}:${x.who}`,
        chained = !!chain[t]?.ideas.includes(x.id);
      if (!chained && (nextTry[t][tryKey] ?? 0) > M_.t) continue;
      const least = PATTERNS[x.id].least;
      let w: Actor | undefined, win = { side: 1, left: 0 };
      if (x.any && PATTERNS[x.id].allowAny) {
        const slots = slotsOf(T[t].tac.formIn || T[t].tac.form), allow = (q: Actor) => PATTERNS[x.id].positions.includes(slots[q.slot]!);
        if (x.id === 'cut-back') {
          if (!ow.off && ow.stun <= 0 && allow(ow) && !active.some((a) => a.by === ow) && attack[t].jobs[ow.slot]!.far >= least) {
            win = ideaWindow(x.id, ow, ow, X, Y, wide);
            if (win.left) w = ow;
          }
        } else {
          let bestD = 1e9;
          for (const q of outfield(t)) {
            if (q === ow || q.off || q.stun > 0 || !allow(q) || active.some((a) => a.by === q) || attack[t].jobs[q.slot]!.far < least) continue;
            if (x.id === 'free the winger' && Math.abs(Y_(t, q.y) - 34) < 15) continue;
            const res = ideaWindow(x.id, ow, q, X, Y, wide);
            if (!res.left) continue;
            const d = hyp(q.x - ow.x, q.y - ow.y);
            if (d < bestD) { bestD = d; w = q; win = res; }
          }
        }
      } else if (x.who !== undefined) {
        const cand = P[t * 11 + x.who!]!;
        if (!cand.off && cand.stun <= 0 && !active.some((a) => a.by === cand) && attack[t].jobs[x.who!]!.far >= least) {
          win = ideaWindow(x.id, ow, cand, X, Y, wide);
          if (win.left) w = cand;
        }
      }
      if (!w || !win.left) continue;
      nextTry[t][tryKey] = M_.t + REST[x.id];
      if (rnd() > (chained ? (x.often ? 1 : 0.8) : x.often ? K.ideaOften : K.ideaRare)) continue;
      if (chained) chain[t] = null;
      active.push({ id: x.id, by: w, side: win.side, left: win.left });
      if (x.id === 'cut-back' && w === ow) {
        drive.by = w.i;
        drive.left = Math.max(drive.left, 2.5);
      }
      log('idea', t, x.id, { who: w.num, second: ow.num, from: at(w) });
      return;
    }
  }
  /** where an idea sends him */
  function runTo(now: Play, bx: number, by: number, X: number, Y: number): [number, number] {
    switch (now.id) {
      case 'overlap':
        return [Math.min(bx + 12, 101), 34 + now.side * 30.5];
      case 'underlap':
        return [Math.min(bx + 11, 99), 34 + now.side * 13];
      case 'through ball':
        return [X + 14, Y + (34 - Y) * 0.25];
      case 'one-two':
        return [bx + 9, by + (34 - by) * 0.35 + (Y > by ? 4 : -4)];
      case 'free the winger':
        return [Math.max(X, bx + 3), 34 + now.side * 29];
      case 'target man':
        return [Math.max(X, bx + 24), Y + (34 - Y) * 0.4];
      case 'late runners':
        return [93, 34 + (Y - 34) * 0.25];
      default:
        return [X, Y];
    }
  }
  /* ----- the full-back and his winger, and who fills the hole. See `pairs.ts`. ----- */
  /** when each man may think of going again, in seconds of the match */
  const rested: number[] = new Array(22).fill(0);
  /** the wide man in front of him, or whoever has the ball on that side */
  const partner = (w: Actor, ow: Actor, side: number): Actor | undefined => {
    const t = w.t, there = (q: Actor) => q !== w && !q.off && (Y_(t, q.y) - 34) * side > 4 && X_(t, q.x) > X_(t, w.x) - 8;
    return ow.role === 'WG' && there(ow) ? ow : (mates_(t).find((q) => q.role === 'WG' && there(q)) ?? (there(ow) && ow.role !== 'DC' ? ow : undefined));
  };
  /** he is told to join in, and nobody else on his side of the team has gone already */
  const mayGo = (w: Actor): boolean => w.role === 'FB' && !w.off && w.stun <= 0 && (attack[w.t].jobs[w.slot]?.far ?? 0) >= 2 && !M_.joins[w.t] && !(raid.left > 0 && raid.t === w.t) && !mates_(w.t).some((q) => q !== w && q.role === 'FB' && !q.off && X_(w.t, q.x) > X_(w.t, ball.x) + 2);
  function goes(w: Actor, mate: Actor, way: PastWay): void {
    const t = w.t, side = Y_(t, w.y) > 34 ? 1 : -1;
    M_.joins[t] = { by: w.i, with: mate.i, way, side, left: 6, past: false };
    // the fitter he is, the sooner he can do it again
    rested[w.i] = M_.t + 30 / legs(w.cond, w.s.sta);
    w.run = Math.max(w.run, 1);
    log('run', t, way, { who: w.num, second: mate.num, from: at(w), factors: { energy: w.cond, pace: w.s.pac } });
    if (K.holes) fills(w, mate);
  }
  /** He has played it inside and goes on for the ball back */
  function gives(p: Actor, q: Actor): void {
    const X = X_(p.t, p.x);
    if (X < 50 || X > 90 || rested[p.i] > M_.t || !mayGo(p) || rnd() > 0.75 * p.habits.back * legs(p.cond, p.s.sta)) return;
    goes(p, q, 'inside');
  }
  /** Somebody looks round and fills the hole: an anchor at once, another when he notices. Nobody who is needed at the front, no centre-back, and never two. */
  function fills(w: Actor, mate: Actor): void {
    const t = w.t, side = Y_(t, w.y) > 34 ? 1 : -1, x = lastRow(dials[t].line, X_(t, ball.x)) + 5, y = 34 + side * 18;
    let best = null as Actor | null, top = 0;
    for (const q of outfield(t)) {
      const job = attack[t].jobs[q.slot]!;
      if (q === w || q === mate || q.role !== 'CM' || q.i === ball.own || q.stun > 0 || job.far > 2) continue;
      const worth = coverWorth(hyp(X_(t, q.x) - x, Y_(t, q.y) - y), { anchor: job.far === 0, goesFar: job.far });
      if (worth > top) { top = worth; best = q; }
    }
    if (!best) return;
    const job = attack[t].jobs[best.slot]!, notices = cl(0.25 + 0.75 * sees(best) + 0.4 * bond(best, w), 0, 1);
    if (job.far > 0 && rnd() > 0.35 + 0.6 * notices) return; // he did not look
    M_.covers[t] = { by: best.i, gone: w.i, after: job.far === 0 ? 0.25 : 2.5 * (1 - notices), left: 40 };
  }
  function pairs(ow: Actor | null, t0: Side): void {
    for (const t of [0, 1] as const) {
      const j = M_.joins[t], c = M_.covers[t];
      if (j) {
        const w = P[j.by], X = X_(t, w.x), bx = X_(t, ball.x), side = (Y_(t, ball.y) - 34) * j.side;
        j.left -= DT;
        if (X > bx - 0.5) {
          // once he is there he stays while the attack is on his side
          if (!j.past) { j.past = true; j.left = Math.max(j.left, 11); }
        }
        if (ball.own !== w.i) w.run = Math.max(w.run, 0.5);
        if (t !== t0 || w.off || w.stun > 0 || j.left <= 0 || side < -13 || bx < 40 || dead) M_.joins[t] = null;
      }
      if (c) {
        const w = P[c.gone], by = P[c.by];
        c.after -= DT;
        c.left -= DT;
        const home = lastRow(dials[t].line, X_(t, ball.x));
        // he is back, or somebody else has to be
        if (w.off || by.off || c.left <= 0 || (!M_.joins[t] && ball.own !== w.i && X_(t, w.x) < (t === t0 ? home + 13 : Math.max(16, X_(t, ball.x) - 2)))) M_.covers[t] = null;
      }
    }
    if (!ow || ow.role === 'GK' || M_.joins[ow.t]) return;
    const t = ow.t, X = X_(t, ow.x), Y = Y_(t, ow.y);
    if (X < 52 || X > 93 || Math.abs(Y - 34) < 8) return;
    const side = Y > 34 ? 1 : -1, w = mates_(t).find((q) => q.role === 'FB' && q !== ow && !q.off && (Y_(t, q.y) - 34) * side > 0);
    if (!w || rested[w.i] > M_.t || !mayGo(w) || play[t].some((a) => a.by === w)) return;
    const WX = X_(t, w.x);
    if (WX > X + 3 || WX < X - 27) return;
    const mate = partner(w, ow, side);
    if (!mate) return;
    const good = momentToGo(w.habits, { on: near(ow.x, ow.y, other(t))[1], held, reads: clever(w) });
    if (rnd() > K.joins * DT * w.habits.past * good * legs(w.cond, w.s.sta)) return;
    goes(w, mate, wayPast(Y_(t, mate.y), w.habits));
  }
  /** Two midfielders whom the manager treats the same: one goes, one stays, and the next time it is the other's turn. */
  function turns(ow: Actor | null, t0: Side): void {
    for (const t of [0, 1] as const) {
      const now = M_.turns[t];
      if (now) {
        const a = P[now.a], b = P[now.b];
        if (a.off || b.off || !alike(a, b)) { M_.turns[t] = null; continue; }
        if (now.out >= 0) {
          now.after -= DT; now.left -= DT;
          const w = P[now.out];
          // the attack is over, or he is back beside the other
          if (t !== t0 || now.left <= 0 || (w.run <= 0 && ball.own !== w.i && X_(t, w.x) < X_(t, ball.x) - 3 && now.left < 7)) now.out = -1;
        } else if (t === t0 && X_(t, ball.x) > 78 && !dead) {
          // nobody has gone yet, and there is an attack to follow
          leaves(P[now.next]);
        }
      } else if ((tickN + t) % 8 === 0) {
        const two = mates_(t).filter((q) => !q.off && q.role === 'CM' && q.duty >= 0);
        for (const a of two) for (const b of two) if (a.i < b.i && !M_.turns[t] && alike(a, b)) M_.turns[t] = { a: a.i, b: b.i, next: rnd() < 0.5 ? a.i : b.i, out: -1, after: 0, left: 0 };
      }
    }
  }
  /** side by side, with the same duty, and no role that settles it */
  const alike = (a: Actor, b: Actor): boolean => a.duty === b.duty && Math.abs(a.hu - b.hu) < 0.09 && Math.abs(a.habits.push - b.habits.push) < 2.5 && a.habits.late === b.habits.late && a.habits.drop === b.habits.drop && !P[holds[a.i]].off && holds[a.i] === a.i && holds[b.i] === b.i;
  const turnFor = (p: Actor) => { const n = M_.turns[p.t]; return n && (n.a === p.i || n.b === p.i) ? n : null; };
  /** he has gone, and it is the other's turn next */
  function leaves(p: Actor): void {
    const n = turnFor(p);
    if (!n || n.out >= 0) return;
    const o = P[n.a === p.i ? n.b : n.a];
    n.out = p.i; n.next = o.i; n.left = 12; n.after = noticing(clever(o), bond(o, p));
  }
  /** the other has gone, and he has seen it */
  const stays = (p: Actor): boolean => { const n = turnFor(p); return !!n && n.out >= 0 && n.out !== p.i && n.after <= 0; };
  /** how likely he is to go now, against normal */
  function turnOf(p: Actor): number { const n = turnFor(p); return !n ? 1 : n.out >= 0 ? (n.out === p.i ? 1 : n.after > 0 ? 1 : 0) : n.next === p.i ? 1.6 : 0.4; }
  /** how far before (or, on a run, past) the last defender he dares to go. When their line steps up he comes back with it, the clever ones sooner. */
  const onside = (p: Actor): number => {
    if (!K.holds) return p.run > 0 ? 1.1 : -0.5;
    const up = Math.max(0, rises[other(p.t)]), see = clever(p);
    return (p.run > 0 ? 1.3 + K.offsideOpen - K.offsideSkill * see : -0.4) - up * (0.25 + 0.45 * see);
  };
  function target(p: Actor, t0: Side, chase: boolean, sec: boolean): void {
    // where somebody wants to be, in real coordinates, and how badly
    const t = p.t,
      tac = T[t].tac,
      bx = X_(t, ball.x),
      by = Y_(t, ball.y),
      mine = t0 === t,
      dial = dials[t],
      w = mine ? P[holds[p.i]] : p, // whose place he has: his own, unless two men have changed
      hab = w.habits,
      low = isLow(t),
      b105 = w.hu * PW;
    let X,
      Y,
      hurry = 0.62;
    if (p.role === 'GK') {
      const d = hyp(bx, by - 34);
      X = cl(bx * 0.1 + p.habits.push * cl(bx / 60, 0, 1), 1.5, (tac.line === 2 ? 14 : 9) + p.habits.push);
      // the further away the ball, the higher he stands behind his defence. One who reads the game dares more of it
      if (K.keeps) X += cl(bx - 40, 0, 40) * 0.15 * cl(1 + placeOf(p) * 0.02 + p.habits.comes * 0.5, 0.2, 1.8);
      Y = 34 + (by - 34) * cl(8 / Math.max(8, d), 0.08, 0.5);
      if (K.keeperSpot) {
        // on the line from the ball to the middle of the goal, and never outside his posts
        const out = Math.max(1, X);
        Y = 34 + cl(((by - 34) * out) / Math.max(out, d) + (K.keeps ? Y_(t, 34 + off_[t]) - 34 : 0), -2.9, 2.9);
        if (dead && !mine && (dead.k === 'corner' || (dead.k === 'free' && bx < 33 && Math.abs(by - 34) > 13))) {
          // a cross is coming: near the middle, a step towards the far post, ready to come out
          X = 1.4;
          Y = 34 - Math.sign(by - 34) * 0.5;
        } else if (dead && !mine && dead.k === 'free' && bx < 33) {
          X = 1.2;
          Y = 34 - Math.sign(by - 34 || 1) * 0.9; // the wall covers the near side
        }
      }
      if (X_(t, p.x) > X + 4) hurry = 1;
      if (facing && !mine) {
        // One man is coming at him alone. He runs out while there is time, so that less of the goal is open, then stands still and makes himself big. He never runs back. The better he is, the sooner he sees it.
        const far = hyp(facing.x - p.x, facing.y - p.y),
          most = Math.min(15.5, K.rush + p.habits.push * 0.35 + (K.keeps ? p.habits.comes * 2.5 - p.habits.upright * 1.5 : 0));
        if (faced > (K.keeps ? cl(0.36 - placeOf(p) * 0.012 - p.habits.comes * 0.15, 0.05, 1) : cl(0.9 - eff(p, 'kee') * 0.011, 0.1, 0.6))) {
          X = Math.max(X, Math.min(most, Math.max(d > 27 ? 8 - (d - 27) * 0.5 : Math.min(d * 0.45, d - 4), Math.min(X_(t, p.x), d - 1))));
          Y = 34 + ((by - 34) * X) / Math.max(X, d);
          hurry = far > 6.5 ? 1 : 0.7;
        }
      }
      if (ball.f && ball.f.k === 'shot' && !mine) {
        Y = K.keeperSpot ? cl(Y_(t, ball.f.gy!), 34 - GY, 34 + GY) : Y_(t, ball.f.gy!);
        X = 1;
        if (ball.f.how) {
          // he meets it where he is
          const f = ball.f;
          X = Math.max(1, X_(t, p.x));
          Y = Y_(t, f.y0 + (f.gy! - f.y0) * cl((p.x - f.x0) / (f.x - f.x0 || 1), 0, 1));
        }
        hurry = 1;
      }
      return set_(t, X, Y, hurry);
    }
    if (mine && p.i !== ball.own && setPlay.left > 0 && setPlay.t === t && rest.has(p.i)) {
      // the ball is still about: he stays, goal side of the man he has
      const j = rest.get(p.i)!,
        him = j >= 0 && !P[j].off ? P[j] : null;
      X = Math.min(lastRow(dial.line, bx), Math.max(bx + 9, 14));
      if (him) X = cl(X_(t, him.x) - 2.5, 8, X);
      Y = him ? Y_(t, him.y) : 34;
      return set_(t, X, Y, X_(t, p.x) > X + 3 ? 1 : 0.85);
    }
    if (mine) {
      X = b105 * 0.55 + bx * 0.5 + 7 + dial.ment * (w.hu > 0.3 ? K.mentPush : K.mentPush / 2) + w.duty * K.dutyPush + hab.push;
      if (hab.drop && bx < 50) X -= hab.drop;
      if (p.q.ask) X += asks(p, 'forward') ? 5 : asks(p, 'hold') ? -6 : 0;
      const spread = (1 + (dial.width - 1) * (dial.width > 1 ? 0.14 : 0.2)) * (bx > 45 ? hab.wide : 1) * (asks(p, 'wide') ? 1.25 : asks(p, 'inside') ? 0.6 : 1);
      Y = 34 + (w.hv - 0.5) * 66 * spread + (by - 34) * 0.14;
      if (spread > 1) Y = cl(Y, 2, PH - 2);
      if (tac.pass === 2 && w.role === 'ST') X += 4;
      if (w.role === 'FB' && bx > 45) X += dial.ment * 3 + 3;
      if (bx > 78) {
        if (w.role === 'ST' && hab.push >= 0) X = Math.max(X, K.strikerSpot);
        if (hab.late && w.duty >= 0 && p.i !== ball.own) {
          X = Math.max(X, 88 + hab.late * 3);
          Y += (34 - Y) * 0.4 * hab.late;
        }
        if (K.arrive && w.role === 'CM' && w.hu > 0.38 && w.duty >= 0 && p.i !== ball.own && !hab.late && !(K.turns && stays(p))) {
          // midfielders follow the attack to the edge of the box
          X = Math.max(X, K.arrive);
          Y += (34 - Y) * 0.25;
        }
        if (w.role === 'WG' && !(K.offers && w.duty < 0) && Math.abs(by - Y) > (K.arrive ? 14 : 22)) {
          X = Math.max(X, 92);
          Y += (34 - Y) * 0.55;
        }
      }
      if (K.turns && stays(p) && p.i !== ball.own) {
        // the other one is up there: he stays behind the ball, in the middle
        X = Math.min(X, Math.max(bx - 11, 34));
        Y += (34 - Y) * 0.4;
      }
      const stands_ = K.holes ? M_.covers[t] : null;
      if (stands_ && stands_.by === p.i && stands_.after <= 0 && p.i !== ball.own && !(ball.f && ball.f.to === p.i)) {
        const [hx, hy] = holeAt([X, Y], lastRow(dial.line, bx), Y_(t, P[stands_.gone].y) > 34 ? 1 : -1);
        return set_(t, hx, hy, X_(t, p.x) > hx + 6 ? 0.97 : 0.88);
      }
      // men who came up for a corner, a long free kick or a throw stay for the second ball first
      const job = K.jobs && !(raid.left > 0 && raid.t === t && raid.men.has(p.i)) ? attack[t].jobs[w.slot]! : undefined,
        spot = job && job.why === 'you' ? tac.near?.[w.slot] : 0,
        way_ = attack[t].start.way;
      if (job && p.i !== ball.own) {
        const near_ = begins(w, job, X, Y, bx, dial.line);
        if (near_) return set_(t, near_[0], near_[1], X_(t, p.x) > near_[0] + 6 || near_[0] - X_(t, p.x) > 8 ? 0.9 : 0.72);
        if (job.far === 0) {
          // who stays back stands on the defensive line, or in front of it, wherever the ball is
          X = Math.min(lastRow(dial.line, bx) + (job.row ? 0 : IN_FRONT), Math.max(bx + 9, 14));
          if (spot && bx > 66) Y = nearSpot(spot)[1];
          return set_(t, X, Y, X_(t, p.x) > X + 6 ? 0.85 : hurry);
        }
        if (job.firm && bx > 62) {
          const u = cl((bx - 62) / 10, 0, 1);
          if (spot) {
            const [sx, sy] = nearSpot(spot);
            X += (sx - X) * u;
            Y += (sy - Y) * u;
            hurry = 0.8;
          } else if (job.far === 1) X = Math.min(X, bx - 5 + (1 - u) * 12);
          else if (job.far === 2) X = Math.max(X, X + (Math.min(85, bx + 1) - X) * u);
          else {
            X = Math.max(X, X + (94 - X) * u);
            Y += (34 - Y) * 0.55 * u;
          }
        }
      }
      // what he alone was told: it counts until the last metres of an attack where he has a spot of his own
      if (p.q.ask && p.i !== ball.own && !(spot && bx > 62)) {
        if (asks(p, 'short')) [X, Y] = comeShort(X, Y, bx, by); // told so, he does it all the time
        else if (asks(p, 'behind') && w.hu > 0.5 && bx > 25 && bx < 84) X = Math.max(X, Math.min(X + 14, offLine(t) - 0.8)); // on the shoulder of the last defender
        if (K.roams && asks(p, 'roam')) {
          const go = wander(p, X, Y, bx, by);
          X += go[0];
          Y += go[1];
          hurry = Math.max(hurry, 0.9);
        }
      }
      // he likes to help: only while a man near him is under pressure, and then he is back in his place
      if (hab.short && !(K.offers && w.role === 'WG') && ball.own >= 0 && p.i !== ball.own && !asks(p, 'short') && !(spot && bx > 62) && P[ball.own].role !== 'GK' && hyp(p.x - ball.x, p.y - ball.y) < 30 && near(ball.x, ball.y, other(t))[1] < 3.5) {
        const [sx, sy] = comeShort(X, Y, bx, by);
        X += (sx - X) * hab.short;
        Y += (sy - Y) * hab.short;
        hurry = Math.max(hurry, 0.95);
      }
      if (K.mids && hab.free && ball.own >= 0 && p.i !== ball.own && !(spot && bx > 62) && P[ball.own].t === t) {
        const [fx_, fy_] = freeSpot(p, X, Y);
        X += (fx_ - X) * hab.free * K.mids;
        Y += (fy_ - Y) * hab.free * K.mids;
        hurry = Math.max(hurry, 0.85);
      }
      if (K.between && w.role === 'CM' && ball.own >= 0 && P[ball.own].t === t && p.i !== ball.own && p.run <= 0 && bx > 26 && bx < 78 && !spot && !dead && !(p.q.ask && (asks(p, 'short') || asks(p, 'roam') || asks(p, 'behind') || asks(p, 'hold'))) && spotOf(w) === 'AM' && !(job && job.firm && job.far < 2)) {
        // he looks for the gap, and is on his way into it when the pass can come
        const go = pocket(p, X, Y, 10), o = P[ball.own];
        if (go) {
          X += (go.x - X) * K.between;
          Y += (go.y - Y) * K.between;
          hurry = near(o.x, o.y, other(t))[1] > 2.4 && held > 0.2 ? 0.64 + 0.36 * finds(p) : 0.66;
        }
      }
      if (w !== p && hyp(X - X_(t, p.x), Y - Y_(t, p.y)) > 5) hurry = 0.97; // his partner has left: he fills the hole at once
      if (job && way_ !== 'any' && p.i !== ball.own && !spot) Y = gather(way_, w.hu, bx, Y);
      const boxed = job && job.firm ? job.far === 3 && !spot : w.role === 'ST' || (w.role === 'WG' && !K.offers && Math.abs(by - 34 + (Y - 34)) < Math.abs(by - 34)) || (K.boxRuns > 1 && w.role === 'CM' && w.hu > 0.45);
      if (K.boxRuns && p.i !== ball.own && wideBall(t) && w.duty >= 0 && boxed && !play[t].some((a) => a.by === p)) {
        // a cross may come: one to the near post, one to the far post, midfielders behind them
        const side = by < 34 ? -1 : 1,
          aimed = attack[t].end.crossAim,
          post = aimed === 'near' ? (w.role === 'ST' ? 3.8 : w.role === 'CM' ? 3 : -2) : aimed === 'far' ? (w.role === 'ST' ? (p.slot % 2 ? -4 : -6) : w.role === 'CM' ? -3 : -7.5) : w.role === 'WG' ? -6 : w.role === 'CM' ? 1 : p.slot % 2 ? 3.5 : -2;
        X = Math.max(X, w.role === 'CM' ? 91 : 97);
        Y = 34 + side * post;
        hurry = 1;
      }
      const mineNow = play[t].find((a) => a.by === p),
        tmNow = play[t].find((a) => a.id === 'target man');
      if (mineNow && p.i !== ball.own) {
        [X, Y] = runTo(mineNow, bx, by, X, Y);
        hurry = 1;
      } else if (tmNow && p.i !== ball.own && (w.role === 'ST' || w.role === 'CM' || w.role === 'WG') && hyp(p.x - tmNow.by.x, p.y - tmNow.by.y) < 26) {
        // the others close in on him for the second ball
        const c = tmNow.by;
        X = X_(t, c.x) + (w.role === 'CM' ? -7 : 4);
        Y = Y_(t, c.y) + (Y_(t, p.y) < Y_(t, c.y) ? -6 : 6);
        hurry = 0.9;
      } else if (p.run > 0 && !spot && p.i !== ball.own && inHole(p)) {
        // their centre-back has gone out: in behind him
        X = Math.max(X_(t, p.x), offLine(t)) + 9;
        Y = Y_(t, holeFor[p.i]!.y);
        hurry = 1;
      } else if (M_.joins[t]?.by === p.i && p.i !== ball.own) {
        [X, Y] = runPast(M_.joins[t]!, bx, X_(t, P[M_.joins[t]!.with].x));
        hurry = 1;
      } else if (M_.joins[t]?.with === p.i && w.role === 'WG' && p.i !== ball.own && !(ball.f && ball.f.to === p.i) && (K.makesRoom || p.run <= 0)) {
        X = Math.min(X, waitsAt(bx, X_(t, P[M_.joins[t]!.by].x)));
        if (K.makesRoom && !spot) {
          // where the full-back is not. Whoever reads the game goes at once.
          Y += (roomFor(M_.joins[t]!.way, M_.joins[t]!.side) - Y) * K.makesRoom;
          hurry = 0.86 + 0.12 * clever(p);
        }
      } else if (K.offers && w.role === 'WG' && !spot && p.i !== ball.own && bx > 24 && !(ball.f && ball.f.to === p.i) && !dead && !(p.q.ask && (asks(p, 'short') || asks(p, 'roam') || asks(p, 'behind') || asks(p, 'hold'))) && !(job && job.why !== 'role' && job.far < 2)) {
        const go = offerOf(p, w, X, Y, bx, by, w.duty >= 0 && !(job && job.firm && job.far < 3)), side = Y > 34 ? 1 : -1;
        if (p.run > 0 && go.kind !== 'far') {
          X = Math.max(X, X_(t, p.x)) + 13;
          Y += (behindTo(side, hab.wide) - Y) * 0.6;
          hurry = 1;
        } else if (go.kind !== 'wait') {
          X = go.x;
          Y = go.y;
          hurry = go.kind === 'far' && bx > 70 ? 1 : go.kind === 'behind' ? 0.75 : 0.88;
        }
      } else if (K.runsWell && w.role === 'ST' && !spot && p.i !== ball.own && bx > 30 && !(ball.f && ball.f.to === p.i) && !dead && !(p.q.ask && (asks(p, 'short') || asks(p, 'roam'))) && !(job && job.firm && job.far < 2)) {
        const go = runOf(p, bx, by, w.duty);
        // coming short he leaves his place, but not his part of the pitch
        const wide_ = bx > 74 && Math.abs(by - 34) > 13;
        X = go.x + (p.run > 0 && !wide_ && go.kind !== 'short' ? 13 : 0);
        // waiting for his moment he stands where his role wants him, which for a deep-lying forward is not on the last man
        if (go.kind === 'line' && p.run <= 0 && !wide_) X += K.rolePlace * (Math.min(0, hab.push) - (bx < 50 ? hab.drop : 0));
        Y = go.fake > 0 ? 34 + (34 - go.y) * 0.8 : wide_ ? go.y : go.y + (Y - go.y) * 0.3;
        hurry = p.run > 0 || wide_ || go.kind === 'spin' ? 1 : go.kind === 'line' ? 0.72 : 0.88;
      } else if (K.mids && p.run > 0 && !spot && (hab.gap || M_.swaps[t]?.goes === p.i) && w.role === 'CM') {
        // past their centre-back, on his own side of him
        X = Math.max(X + 13, offLine(t) + 4);
        Y = 34 + (Y_(t, p.y) > 34 ? 1 : -1) * 9;
        hurry = 1;
      } else if (p.run > 0 && !spot) {
        X += 13;
        Y += (34 - Y) * 0.25;
        hurry = 1;
      }
      if (p.i !== ball.own && (w.role === 'ST' || w.role === 'WG' || w.role === 'CM')) {
        const L = offLine(t) + onside(p);
        if (X > L && !(ball.f && ball.f.to === p.i)) X = L;
      }
      const cross_ = ball.f;
      if (K.offers && w.role === 'WG' && cross_ && cross_.k === 'cross' && P[cross_.by].t === t && cross_.by !== p.i && cross_.to !== p.i && w.duty >= 0 && !dead) {
        const side = w.hv > 0.5 ? 1 : -1, ly = (Y_(t, cross_.y) - 34) * side;
        if (across(Y_(t, cross_.y0), side) && offers[p.i] && offers[p.i].go.kind !== 'edge' && X_(t, p.x) > 74 && !(attack[t].jobs[w.slot]!.firm && attack[t].jobs[w.slot]!.far < 3)) return set_(t, ly > 0 ? cl(X_(t, cross_.x), 90, 101) : 98, 34 + side * (ly > 0 ? Math.min(ly, 12) : 5), 1);
      }
      const up = raid.left > 0 && raid.t === t && raid.men.has(p.i) && p.i !== ball.own;
      if (up) {
        // the ball is on its way, or still about: he goes for it, or waits where he is for the second one
        const coming = ball.f && ball.f.k === 'cross';
        X = coming ? X_(t, raid.to[0]) + ((p.slot * 37) % 5) - 2 : Math.max(X, 91 + ((p.slot * 37) % 8));
        Y = Y_(t, coming ? raid.to[1] : 34) + (((p.slot * 53) % 17) - 8) * (coming ? 0.35 : 0.9);
        hurry = 1;
        if (coming) return set_(t, cl(X, 8, 102), Y, hurry);
      }
      X = cl(X, 8, 101);
      if (counterT > 0 && counters(t) && w.hu > K.breakFrom) {
        hurry = 1;
        if (tac.low) X += 7;
        else if (tac.win) X += K.breakPush;
      }
      // Harrow Bay moved low-block players forward after lining them up, and let strikers stroll back when the
      // defence stepped up. Both left them offside. Players on a run may still gamble.
      if (K.staysOnside && p.i !== ball.own && !(ball.f && ball.f.to === p.i)) {
        const line = offLine(t);
        X = Math.min(X, Math.max(line + onside(p), 8));
        if ((K.holds || p.run <= 0) && X_(t, p.x) > line) hurry = 1;
      }
    } else {
      // the full-back is still on his way back: this man has his place until then
      const in_ = K.holes && M_.covers[t]?.by === p.i && M_.covers[t]!.after <= 0 ? P[M_.covers[t]!.gone] : p,
        at_ = K.guards ? momentPlace(tac, in_.slot, bx) : undefined;
      if (at_) [X, Y] = standAt({ group: in_.role, hu: in_.hu, hv: in_.hv, hold: in_.habits.hold, across: in_.habits.across, duty: in_.duty, line: dial.line, compact: dial.compact, front: dial.front, ment: dial.ment, push: tac.push, step: K.guards ? K.lineStep : undefined }, at_, bx, by);
      else {
        X =
          b105 * 0.5 +
          bx * 0.5 -
          5 +
          (dial.line - 1) * (bx > 30 ? K.lineStep : K.lineStep * 0.4) +
          (dial.ment > 0 ? (p.hu > 0.3 ? 9 : 4) * K.pushUp * dial.ment : dial.ment * K.sitBack) +
          p.duty * 2.5 +
          hab.hold +
          (dial.compact - 1) * (0.3 - p.hu) * 9;
        Y = 34 + (p.hv - 0.5) * 66 * (low ? 0.6 : 0.7 - (dial.compact - 1) * 0.12) * hab.across + (by - 34) * 0.42;
      }
      const go = attack[other(t)].start.way;
      if (go !== 'any' && K.learns) Y += go === 'middle' ? (34 - Y) * 0.05 * K.learns * seen[other(t)] : go === 'flanks' ? Math.sign(Y - 34) * K.learns * seen[other(t)] * 1.4 : (go === 'left' ? 1 : -1) * K.learns * seen[other(t)] * 2;
      if (low && !at_) {
        X -= p.hu > 0.3 ? 3 : 0;
        if (bx < 62) X = Math.min(X, bx + (p.role === 'ST' ? 8 : 1));
      }
      if (p.role !== 'ST' && bx < 60) X = Math.min(X, bx + 9);
      X = cl(X, 4, 90);
      const m = mark[p.i];
      let tracking = false;
      if (m >= 0 && !P[m].off) {
        const q = P[m],
          runs = K.tracks > 0 && (t ? q.vx : -q.vx) > 3,
          // in front of goal he who is goal side already stays close, and does not run on towards his own keeper
          close_ = K.pickUp > 0 && X_(t, q.x) < 24 && X_(t, p.x) < X_(t, q.x) - 0.4,
          soon = close_ ? 0.75 : runs ? K.tracks * (K.astray ? 0.5 + 0.55 * sees(p) : 1) : 0.35,
          qx = X_(t, q.x + q.vx * soon),
          qy = Y_(t, q.y + q.vy * soon),
          w =
            bx < 32
              ? low
                ? 0.97
                : byMent(tac.ment, 0.95, 0.91, 0.8 - K.exposed)
              : low
                ? 0.84
                : byMent(tac.ment, 0.64, 0.64, 0.55 - K.exposed) * (bx > 52 && K.pressMarks ? K.pressMarks : 1),
          ahead_ = front === p.i,
          home = K.goalSide > 0 && qx < K.goalSide,
          // he stands where the pass would go and not behind his man
          cuts_ = K.mids && hab.cuts && !home && !runs && ball.own >= 0 ? 0.3 * hab.cuts * K.mids : 0,
          gx = cuts_ ? qx + (bx - qx) * cuts_ : ahead_ && !home ? qx + (bx - qx) * 0.18 : qx - (home ? (close_ ? 0.9 : K.goalGap) : 1.3),
          gy = cuts_ ? qy + (by - qy) * cuts_ : ahead_ ? qy + (by - qy) * 0.18 : qy + (34 - qy) * 0.06;
        // told to mark: he keeps to his man far from his own goal too
        const with_ = short_[p.i].goes && short_[p.i].on === m, back_ = K.goesBack > 0 && p.role === 'WG' && !!trails[p.i]?.goes && trails[p.i].on === m,
          firm = !K.guards ? 0 : kept[p.i] ? 0.95 : back_ ? 0.88 * K.goesBack : (tac.marking === 'men' && bx > 30) || (tac.marking === 'near' && hyp(q.x - ball.x, q.y - ball.y) < 25) ? K.sticks : tac.theirs === 'stop' && p.role === 'FB' && bx < 55 && Math.abs(q.y - 34) > 15 ? 0.95 : with_ ? 0.92 : hab.tight > 0 && K.duels && bx < 60 ? 0.9 * hab.tight * K.duels : 0;
        tracking = runs || (firm > 0 && p.role !== 'DC');
        const steady = K.cover ? cl(w + (1 - dial.line) * K.cover - (counterT > 0 && tac.lose === 'press' ? K.swarmGap : 0), 0.2, 0.97) : w,
          tight = p.q.ask?.some((a) => typeof a === 'object') || home ? Math.max(steady, 0.95) : K.pickUp && runs && qx < 50 ? Math.max(steady, 0.6 + 0.35 * sees(p)) : steady;
        // who reads the game badly is drawn to the ball, and only half with his man
        const near_ = K.astray ? Math.max(tight * (at_?.u && !home ? 1 - 0.7 * at_.u : 1), firm) * cl(1 - K.astray * 0.4 * (0.6 - sees(p)), 0.3, 1.05) : tight;
        // the men at the back go with him sideways, but only a few metres up the pitch: behind them is the goal
        const most = firm > 0 && !kept[p.i] && (p.role === 'DC' || p.role === 'FB') ? X + (with_ ? 12 : p.role === 'DC' ? 3 : 7) : firm > 0 && !kept[p.i] && !back_ ? Math.max(X, bx + 6) : 200;
        const x0 = X, y0 = Y;
        X += (Math.min(gx, most) - X) * near_;
        Y += (gy - Y) * near_;
        // going back with a full-back never brings him further up
        if (back_) X = Math.min(X, Math.max(x0, bx - 2));
        if (K.holds && firm <= 0 && (p.role === 'CM' || p.role === 'WG')) {
          // he guards an area and looks after whoever is in it. Beyond that the next man takes over, except close to goal. Who reads the game badly is drawn out further.
          const far = hyp(X - x0, Y - y0), most_ = K.holds * (6 + (tac.marking === 'near' ? 3 : 0) + (1 - sees(p)) * 3 + cl((34 - bx) / 14, 0, 1) * 10);
          if (far > most_) { X = x0 + ((X - x0) * most_) / far; Y = y0 + ((Y - y0) * most_) / far; }
        }
        hurry = home && (runs || X_(t, p.x) > qx - 0.8) ? 1 : 0.8;
        // he goes with his man at once, and does not only shuffle after him
        if (K.pickUp && (runs || (home && hyp(X - X_(t, p.x), Y - Y_(t, p.y)) > 1.2))) hurry = 1;
      }
      if (at_ && at_.u > 0.3) hurry = Math.max(hurry, 0.92);
      const see = sees(p),
        px = X_(t, p.x);
      if (K.guards && tac.trap && (p.role === 'DC' || p.role === 'FB') && level[t] >= 0 && !chase && !sec && p !== cov && bx > 28 && bx < 80 && comesBehind(t)) {
        // the ball behind them is coming: all step up together. Whoever sees it late keeps them onside.
        X = level[t] + K.steps * (0.35 + 0.65 * see);
        hurry = 1;
      } else if (K.holds && (p.role === 'DC' || p.role === 'FB') && height[t] >= 0 && bx > 16 && !chase && !sec && p !== cov && !kept[p.i]) {
        // one line: he may step out to a man in front of it, and gives a runner a little, but does not sink with him. The line plays the runner offside until the ball is on its way.
        const q = m >= 0 && !P[m].off ? P[m] : undefined, men = tac.marking === 'men', runs = q !== undefined && (t ? q.vx : -q.vx) > 3,
          holds_ = K.steady && !men && bx > 32 ? K.steady : 0, onRun = holds_ > 0 && ball.own >= 0 && runAt(t), down = (runs ? 2.5 - 2.2 * holds_ : 0.8 - 0.5 * holds_) + (men ? 3 : 0) + (p.role === 'DC' ? K.coverJob * Math.max(0, -hab.hold) : 0), up = (p.role === 'FB' ? (Math.abs(by - 34) > 12 && Math.abs(Y - by) < 16 ? 5 : 1) : q ? (K.centres && short_[p.i].on === m && m >= 0 ? (short_[p.i].goes ? 12 : 1.5) : 3.5) : 1) + (men ? 4 : 0),
          to = cl(X, height[t] - down, height[t] + up);
        let low_ = 0;
        if (K.centres && p.role === 'DC' && !short_[p.i].goes && missed[p.i] >= 0 && bx > 24) {
          // his partner has left the line: once he has seen it he moves across, a step deeper. Who wants his own duel does little of it.
          const mate = mateOf(p), w = mate && M_.t - missed[p.i] > noticing(see, bond(p, mate)) ? K.centres * dropsIn(eager(p), see) : 0;
          if (mate && w) Y += (Y_(t, mate.y) - Y) * K.coverIn * w, low_ = K.coverLow * w;
        }
        if (onRun) low_ = Math.min(low_, 0.8);
        X += (to - low_ - X) * cl((bx - 16) / 8, 0, 1) * (0.8 + 0.2 * see);
        // the ball behind them may come: they stop and stay where they are, so that he is off. Whoever sees it late still goes with him.
        if (holds_ && !tac.trap && level[t] >= 0 && bx < 80 && comesBehind(t)) X = Math.max(X, Math.min(height[t] + 3, level[t] + (onRun ? 1 : 0) + K.steps * holds_ * (see - 0.35)));
        if (K.lastMan && p.role === 'DC' && p.habits.follows < 0 && !tac.trap && !short_[p.i].goes && bx > 28 && bx < 80 && comesBehind(t)) {
          // he would rather be there first than stop for offside: goal side of the man who runs, and across to him. It keeps the others onside.
          const r = outfield(other(t)).filter((z) => z.run > 0 && z.i !== ball.own && X_(t, z.x) < level[t] + 7 && X_(t, z.x) > level[t] - 4 && Math.abs(z.y - p.y) < 18).sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
          if (r) {
            const w = -p.habits.follows * (0.3 + 0.7 * see);
            X = Math.min(X, X + (Math.max(height[t] - K.lastMan * 0.3, X_(t, r.x) - K.lastMan) - X) * w), Y += (Y_(t, r.y) * 0.8 + 6.8 - Y) * 0.5 * w, hurry = 1;
          }
        }
        // up or down, they go together
        if (Math.abs(X - px) > 2) hurry = X > px + 3 ? 1 : Math.max(hurry, 0.9);
      } else if (K.flat && (p.role === 'DC' || p.role === 'FB') && level[t] >= 0 && bx > 28 && !tracking && !chase && !sec && p !== cov) X += cl(level[t] - X, -9, 9) * K.flat * (0.5 + 0.5 * see) * cl((bx - 28) / 10, 0, 1);
      // caught up the pitch: a full-back runs back to the others, he does not stroll
      if (K.holds && p.role === 'FB' && height[t] >= 0 && !chase && !sec && px > height[t] + 3 && X < px - 2) hurry = 1;
      // the back men keep their spacing: a man may draw them only so far apart, unless they mark man to man
      if (K.holds && !dead && tac.marking !== 'men' && height[t] >= 0 && bx > 18 && !chase && !sec && p !== cov && !kept[p.i]) {
        if ((p.role === 'DC' && !short_[p.i].goes) || p.role === 'FB') Y = together(p, Y, by);
        else if (p.role === 'WG' || p.role === 'CM') {
          const c = farMan(p, bx, by);
          if (c) X += (X_(t, c.x) - 1.2 - X) * 0.8, Y += (Y_(t, c.y) - Y) * 0.8, hurry = Math.max(hurry, 0.9);
        }
      }
      if (K.behind && p === cov && !chase && !sec) {
        // behind the man who goes to the ball and a little inside, so that whoever gets past the first runs into the second
        const w = K.behind * (0.7 + 0.3 * see),
          off = ball.own >= 0 && K.helps > 0 && (story.get(P[ball.own])?.past ?? 0) >= K.helps ? 3 : bx < 20 ? 4 : 6;
        X += (Math.max(3, bx - off) - X) * w;
        Y += (by + cl((34 - by) * 0.35, -4, 4) - Y) * w;
        hurry = 0.97;
      }
      if (K.astray && !chase && !sec) {
        const wrong = K.astray * (1 - see) * (bx < 25 ? 0.6 : 1);
        X += Math.sin(p.i * 5.1 + M_.t * 0.21) * wrong;
        Y += Math.cos(p.i * 2.3 + M_.t * 0.17) * wrong * 1.2;
      }
      const stays = K.goesBack > 0 && p.role === 'WG' && !!trails[p.i] && !trails[p.i].goes && trails[p.i].on >= 0 && bx < 55 && m < 0 && !chase && !sec;
      if (stays) {
        // he leaves him to the others and waits for the ball to come back
        X = Math.max(X, Math.min(bx + 9, 52));
        hurry = Math.min(hurry, 0.62);
      }
      if (K.getBack && !stays && !chase && !sec && px > bx + 1 && X < px - 2 && (p.role !== 'ST' || bx < 35)) {
        // the ball is past him: back he goes, once he has seen it
        const late = counterT > 0 && 5 - counterT < (1 - see) * 1.2;
        if (!late) {
          hurry = Math.max(hurry, p.role === 'ST' ? 0.7 : 0.9 + 0.1 * work(p));
          if (bx < 55 && p.role !== 'ST') X += (Math.min(X, bx - 2) - X) * cl(0.5 + 0.4 * work(p), 0, 1) * K.getBack;
        }
      }
      if (tac.lose === 'regroup' && counterT > 0) hurry = Math.max(hurry, 0.95);
      if (chase || sec) {
        const c = ball.own >= 0 ? P[ball.own] : null,
          soon = c && K.tracks > 0 && (t ? c.vx : -c.vx) > 3 ? K.tracks : 0.34,
          lx = c ? X_(t, c.x + c.vx * soon) : bx,
          ly = c ? Y_(t, c.y + c.vy * soon) : by;
        const side = Math.sign(34 - ly),
          care = c && K.guards ? careFor(tac.watch, c.q) : undefined,
          // he stands on the side he wants to close
          block = !chase || !c || !K.guards || bx < 24 ? 0 : care === 'weak' && c.q.foot !== 'both' ? (c.q.foot === 'left' ? 1 : -1) : tac.push === 'out' ? (Math.abs(ly - 34) > 3 ? side : 0) : tac.push === 'in' ? -side : tac.push === 'left' ? (ly > 6 ? 1 : 0) : tac.push === 'right' ? (ly < 62 ? -1 : 0) : 0;
        X = lx - (chase ? standOff(p, bx) : 3);
        Y = ly + (34 - ly) * (K.timing ? 0.05 : 0.03) + (chase && c && K.shows && Math.abs(ly - 34) > 11 && bx < 55 ? cl((closes(p, c) / K.shows) * 0.9, -0.8, 0.8) * Math.sign(34 - ly) : 0) + block * K.pushes * cl((hyp(lx - px, ly - Y_(t, p.y)) - 1.2) / 3, 0.15, 1);
        hurry = 1;
      } else if (pack.length && pack.includes(p)) {
        // he joins the hunt: close to the ball, from where he comes, between it and the men around it
        const d = Math.max(1, hyp(px - bx, Y_(t, p.y) - by));
        X = bx + ((px - bx) / d) * 4;
        Y = by + ((Y_(t, p.y) - by) / d) * 4;
        hurry = 1;
      } else if (K.guards && tac.theirs === 'box' && p.role === 'FB' && bx < 34 && Math.abs(by - 34) > 13 && ball.own >= 0) {
        // he stays by the post and leaves the winger to somebody else
        Y = 34 + cl(Y - 34, -9, 9);
        X = Math.min(X, Math.max(5, bx - 3));
      }
    }
    const loosen = (75 - famOf(t)) * 0.028;
    if (loosen > 0.1 && !chase && !sec) {
      X += Math.sin(p.i * 7.3 + M_.t * 0.05) * loosen;
      Y += Math.cos(p.i * 3.1 + M_.t * 0.04) * loosen * 1.3;
    }
    const at_goal = K.screens && !dead ? screenOf(p) : null;
    if (at_goal) return set_(t, at_goal[0], at_goal[1], 1);
    return set_(t, X, Y, hurry);
  }
  /* ----- centre-backs, see centre.ts ----- */
  /** What each of them does about a man who has come short: whom, whether he goes with him, and until when that is settled */
  const short_: { on: number; goes: boolean; till: number; since: number; y: number; seen: boolean }[] = Array.from({ length: 22 }, () => ({ on: -1, goes: false, till: -1, since: 0, y: 34, seen: true }));
  /** somebody on his way into the hole a centre-back has left: where it is */
  const holeFor: ({ y: number; till: number } | undefined)[] = new Array(22).fill(undefined);
  const inHole = (p: Actor): boolean => K.centres > 0 && (holeFor[p.i]?.till ?? -1) > M_.t;
  /** since when his partner has been away, for each centre-back */
  const missed: number[] = new Array(22).fill(-1);
  const mateOf = (p: Actor): Actor | undefined => { let b: Actor | undefined, bd = 40; for (const q of mates_(p.t)) if (q !== p && !q.off && q.role === 'DC') { const d = hyp(q.x - p.x, q.y - p.y); if (d < bd) bd = d, b = q; } return b; };
  /** out of the line: with a man, at the ball, or on the ground */
  const away_ = (p: Actor): boolean => !!p.off || p.stun > 0.3 || p.i === presser || short_[p.i].goes || X_(p.t, p.x) > height[p.t] + 4;
  /** men who stay behind him when he goes forward with it */
  const staying = (p: Actor): number => outfield(p.t).filter((q) => q !== p && X_(p.t, q.x) < X_(p.t, p.x) + 2 && (q.role === 'DC' || q.role === 'FB' || (q.role === 'CM' && q.duty < 0))).length;
  /** his liking for going along: himself, his job, and how the team marks */
  const eager = (p: Actor): number => cl(0.7 * p.habits.follows + cl(p.habits.hold / 3, -1, 0.6) + (T[p.t].tac.marking === 'men' ? 0.5 : T[p.t].tac.marking === 'near' ? 0.25 : 0), -1, 1);
  function stepsOut(t: Side): void {
    for (const p of mates_(t)) {
      const s = short_[p.i], m = mark[p.i], q = m >= 0 ? P[m] : undefined;
      if (p.role !== 'DC' || p.off || p.stun > 0 || p.i === presser || !q || q.off || kept[p.i] || height[t] < 0) { s.on = -1; s.goes = false; continue; }
      const front = X_(t, q.x) - height[t], bx = X_(t, ball.x);
      // back at the line, too far away or close to goal: this is over
      if (front < (s.on === m ? 1.5 : 4.5) || front > 17 || bx < 26 || bx - X_(t, q.x) < -4 || hyp(q.x - p.x, q.y - p.y) > 16) { s.on = -1; s.goes = false; continue; }
      // it is about him only when he comes to the ball and it can reach him, and not again and again
      if (s.on !== m) { const d = hyp(ball.x - q.x, ball.y - q.y) || 1; if (d > 26 || M_.t < s.till + 32 || (ball.f?.to !== q.i && ((ball.x - q.x) * q.vx + (ball.y - q.y) * q.vy) / d < 1.5)) continue; }
      if (s.on === m && M_.t < s.till) continue;
      const mate = mateOf(p), taker = outfield(t).filter((z) => z.role === 'CM' && z.stun <= 0 && z.i !== presser && (mark[z.i] < 0 || mark[z.i] === m)).sort((a, b) => hyp(a.x - q.x, a.y - q.y) - hyp(b.x - q.x, b.y - q.y))[0], helped = !!taker && hyp(taker.x - q.x, taker.y - q.y) < 7;
      const goes = rnd() < goesWith({ front, alone: !mate || away_(mate), helped, reads: sees(p), likes: eager(p) });
      if (goes && !s.goes) log('step out', t, 'with him', { who: p.num, second: q.num, from: at(p) });
      if (goes && !s.goes) s.since = M_.t, s.y = p.y, s.seen = false;
      s.on = m; s.goes = goes; s.till = M_.t + 4 + rnd() * 2;
      // he calls the midfielder, who takes him over
      if (!goes && helped && rnd() < 0.3 + 0.7 * sees(p)) mark[taker!.i] = m;
    }
    // the hole he has left: somebody of theirs who sees it goes there, unless the partner has moved across
    for (const p of mates_(t)) {
      const s = short_[p.i];
      if (!s.goes || s.seen || M_.t - s.since < 0.5 || X_(t, p.x) < height[t] + 2.5) continue;
      s.seen = true;
      const mate = mateOf(p), w = !mate || away_(mate) ? 0 : dropsIn(eager(mate), sees(mate)) * (M_.t - missed[mate.i] > noticing(sees(mate), bond(p, mate)) ? 1 : 0.5), hx = X_(t, height[t]);
      const him = outfield(other(t)).filter((z) => z.i !== s.on && z.i !== ball.own && z.run <= 0 && z.duty >= 0 && (z.role === 'ST' || z.role === 'WG' || (z.role === 'CM' && z.hu > 0.38)) && X_(t, z.x) > height[t] - 1 && hyp(z.x - hx, z.y - s.y) < 24).sort((a, b) => hyp(a.x - hx, a.y - s.y) - hyp(b.x - hx, b.y - s.y))[0];
      if (him && rnd() < K.centres * (0.25 + 0.75 * clever(him)) * (1 - 0.85 * w)) him.run = K.holeTime || 3, holeFor[him.i] = { y: s.y, till: M_.t + (K.holeTime || 3) }, log('step out', t, 'hole', { who: p.num, second: him.num, from: at(p) });
    }
    for (const p of mates_(t)) if (p.role === 'DC') { const q = mateOf(p); if (!q || !away_(q)) missed[p.i] = -1; else if (missed[p.i] < 0) missed[p.i] = M_.t; }
  }
  /** How far to the side a back man may be from the next one, from where he wants to be. The full-back on the far side tucks in; on the ball side he may go out to his winger, and the others come across after him. */
  function together(p: Actor, Y: number, by: number): number {
    const t = p.t, tac = T[t].tac, side = (q: Actor): number => Math.sign(q.hv - 0.5), back = mates_(t).filter((q) => !q.off && q.stun <= 0.3 && (q.role === 'DC' || q.role === 'FB'));
    const close = (1 - ((tac.compact ?? 1) - 1) * 0.12) * (tac.marking === 'near' ? 1.2 : 1), ballSide = Math.abs(by - 34) > 8 ? Math.sign(by - 34) : 0;
    const within = (q: Actor, most: number): number => cl(Y, Y_(t, q.y) - most * close, Y_(t, q.y) + most * close);
    if (p.role === 'FB') {
      const cb = back.filter((q) => q.role === 'DC' && !short_[q.i].goes).sort((a, b) => Math.abs(a.hv - p.hv) - Math.abs(b.hv - p.hv))[0];
      if (!cb) return Y;
      // never wider than this, and always outside his centre-back
      const x = side(p) === ballSide ? Y : within(cb, ballSide ? 11 : 13), least = Y_(t, cb.y) + side(p) * 9 * close;
      return side(p) > 0 ? Math.max(x, least) : Math.min(x, least);
    }
    // the full-back who has gone out on the ball side: the nearest centre-back goes after him
    const out = ballSide ? back.find((q) => q.role === 'FB' && side(q) === ballSide && X_(t, q.x) < height[t] + 8) : undefined;
    const cbs = back.filter((q) => q.role === 'DC' && !short_[q.i].goes).sort((a, b) => (b.hv - a.hv) * (ballSide || 1));
    const i = cbs.indexOf(p);
    if (i < 0) return Y;
    if (i > 0) Y = within(cbs[i - 1]!, 12);
    else if (out) Y = within(out, 14);
    // and never on top of each other
    for (const q of back) if (q !== p && q.role === 'DC') {
      const s = Math.sign(p.hv - q.hv);
      if (s) Y = s > 0 ? Math.max(Y, Y_(t, q.y) + 6 * close) : Math.min(Y, Y_(t, q.y) - 6 * close);
    }
    return Y;
  }
  /** the far winger his full-back has left to tuck in: the midfielder nearest to that wing looks after him */
  function farMan(p: Actor, bx: number, by: number): Actor | undefined {
    const t = p.t, ballSide = Math.abs(by - 34) > 11 ? Math.sign(by - 34) : 0;
    if (!ballSide || bx > 75 || Math.sign(p.hv - 0.5) !== -ballSide) return undefined;
    const mine = mates_(t).filter((q) => !q.off && (q.role === 'WG' || q.role === 'CM') && Math.sign(q.hv - 0.5) === -ballSide).sort((a, b) => Math.abs(b.hv - 0.5) - Math.abs(a.hv - 0.5))[0];
    if (mine !== p) return undefined;
    return outfield(other(t)).filter((z) => z.i !== ball.own && (Y_(t, z.y) - 34) * -ballSide > 17 && X_(t, z.x) < Math.min(bx + 4, height[t] + 12)).sort((a, b) => X_(t, a.x) - X_(t, b.x))[0];
  }
  /** what it costs to send a back man to a place well ahead of his line, in metres of extra distance */
  const farUp = (p: Actor, at: number): number => (K.holds && (p.role === 'DC' || p.role === 'FB') && height[p.t] >= 0 ? cl(at - height[p.t] - 8, 0, 20) : 0);
  /** one of theirs is running at this line */
  const runAt = (t: Side): boolean => outfield(other(t)).some((q) => q.run > 0 && q.i !== ball.own && X_(t, q.x) < height[t] + 7 && X_(t, q.x) > height[t] - 8);
  /** somebody runs behind this line and the man on the ball is about to look up */
  const comesBehind = (t: Side): boolean => ball.own >= 0 && P[ball.own].t !== t && think < 0.75 && outfield(other(t)).some((q) => q.run > 0 && q.i !== ball.own && X_(t, q.x) < level[t] + 7 && X_(t, q.x) > level[t] - 2);
  /** What each wide man is doing without the ball. He looks again when it is done, or when the ball has gone to the other wing. */
  const offers: { go: Offer; at: number; over: boolean; high: boolean }[] = [];
  function offerOf(p: Actor, w: Actor, X: number, Y: number, bx: number, by: number, box: boolean): Offer {
    const t = p.t, side = Y > 34 ? 1 : -1, over = across(by, side), high = bx > 74, was = offers[p.i];
    if (was && M_.t - was.at < 3 && was.over === over && was.high === high) {
      was.go.left -= M_.t - was.at;
      was.at = M_.t;
      if (was.go.left > 0) {
        if (was.go.kind === 'behind' || (was.go.kind === 'far' && !high)) was.go.x = offLine(t) - 0.6;
        return was.go.kind === 'wait' ? { ...was.go, x: X, y: Y } : was.go;
      }
    }
    const ow = ball.own >= 0 ? P[ball.own] : null, foes = outfield(other(t)).map((z) => ({ x: X_(t, z.x), y: Y_(t, z.y) }));
    const go = nextOffer({ x: X, y: Y, bx, by, side, line: offLine(t), foes, habits: w.habits, reads: clever(p), quick: cl((p.s.pac - 40) / 50, 0, 1), legs: legs(p.cond, p.s.sta), free: !ow || near(ow.x, ow.y, other(t))[1] > 2.8, broke: counterT > 1, aim: attack[t].end.crossAim, box }, rnd);
    if (K.between && go.kind === 'between') {
      delete found[p.i];
      const to = pocket(p, go.x, go.y, 9);
      if (to) { go.x = to.x; go.y = to.y; }
    }
    offers[p.i] = { go, at: M_.t, over, high };
    M_.going[p.i] = go.kind;
    return go;
  }
  /** Which of their full-backs each wide man goes back with, and whether he does: decided anew every few seconds */
  const trails: { on: number; goes: boolean; till: number }[] = [];
  /** who has just lost it, and when */
  let lostBy = -1, lostAt = -9, wantsIt = false;
  const holder: [number, number] = [-1, -1]; // the last man of each team who had it
  const willing = (p: Actor): number => goesBack({ work: work(p), legs: legs(p.cond, p.s.sta), hold: p.habits.hold, duty: p.duty, press: p.habits.press, told: T[p.t].tac.lose === 'regroup' || isLow(p.t) });
  function follow(t: Side): void {
    for (const p of outfield(t)) {
      if (p.role !== 'WG') continue;
      const side = p.hv > 0.5 ? 1 : -1, was = trails[p.i];
      let fb = undefined as Actor | undefined;
      for (const z of outfield(other(t))) if (z.role === 'FB' && (Y_(t, z.y) - 34) * side > 3 && X_(t, z.x) < 60 && (!fb || X_(t, z.x) < X_(t, fb.x))) fb = z;
      if (!fb || p.q.ask?.some((a) => typeof a === 'object')) { if (was && was.till < M_.t) delete trails[p.i]; else if (was && !fb) was.on = -1; continue; }
      if (was && was.till > M_.t) { was.on = fb.i; continue; }
      trails[p.i] = { on: fb.i, goes: rnd() < willing(p), till: M_.t + 9 };
    }
  }
  /** the gap each man has found between their lines, and until when he keeps to it */
  const found: { x: number; y: number; till: number }[] = [];
  /** How high their midfield and their defence stand, as his team sees it */
  function linesOf(t: Side): [number, number] {
    let mid = 0, m = 0, def = 0, d = 0;
    for (const z of outfield(other(t))) if (z.role === 'DC' || z.role === 'FB') { def += X_(t, z.x); d++; } else if (z.role !== 'ST' && z.hu < 0.52) { mid += X_(t, z.x); m++; }
    return [m ? mid / m : 0, d ? def / d : 0];
  }
  /** how well he finds it, 0 to 1: positioning says where to stand, vision where the ball can come from */
  const finds = (p: Actor): number => cl(0.25 * clever(p) + sees(p), 0, 1);
  /** Where he can be played to between their lines, near a place. He looks again every second or two, sooner when he reads the game well. */
  function pocket(p: Actor, X: number, Y: number, reach: number): { x: number; y: number } | null {
    const was = found[p.i], t = p.t;
    if (was && M_.t < was.till && Math.abs(was.x - X) < reach + 5 && Math.abs(was.y - Y) < reach + 5) return was;
    const reads = finds(p);
    const [mid, def] = linesOf(t), foes: { x: number; y: number }[] = [], mates: { x: number; y: number }[] = [];
    for (const z of outfield(other(t))) foes.push({ x: X_(t, z.x) + z.vx * (t ? -1 : 1) * 0.5, y: Y_(t, z.y) + z.vy * (t ? -1 : 1) * 0.5 });
    for (const q of outfield(t)) if (q !== p && q.i !== ball.own) { const f = found[q.i]; mates.push(f && M_.t < f.till ? f : { x: X_(t, q.x), y: Y_(t, q.y) }); }
    const at_ = pocketIn({ x: X, y: Y, hx: X_(t, p.x), hy: Y_(t, p.y), bx: X_(t, ball.x), by: Y_(t, ball.y), mid, def, foes, mates, reads, reach }, rnd);
    if (!at_) return null;
    found[p.i] = { x: at_.x, y: at_.y, till: M_.t + 3.4 - 2.9 * reads };
    return at_;
  }
  /** his position on the sheet, with the ball */
  const spotOf = (p: Actor) => slotsOf(T[p.t].tac.formIn || T[p.t].tac.form)[p.slot];
  /** An attacking midfielder and a striker: one has come short, and the other sees it and goes behind. `after`: seconds until he has seen it. */
  function swaps(ow: Actor | null, t0: Side): void {
    for (const t of [0, 1] as const) {
      const now = M_.swaps[t];
      if (now) {
        const w = P[now.goes], had = now.after > 0;
        now.after -= DT; now.left -= DT;
        if (t !== t0 || dead || w.off || now.left <= 0 || ball.own === w.i) { M_.swaps[t] = null; continue; }
        if (had && now.after <= 0) {
          // he goes if there is somewhere to go, and as often as he likes to run
          const line = offLine(t), far = line - X_(t, w.x);
          if (far < 1 || far > 26 || line > 97 || rnd() > cl(0.35 * w.habits.runs * legs(w.cond, w.s.sta), 0, 0.95)) { M_.swaps[t] = null; continue; }
          w.run = Math.max(w.run, 3);
        }
      }
      if (now || t !== t0 || !ow || ow.t !== t || dead || M_.t < swapped[t]) continue;
      const st = mates_(t).find((q) => !q.off && q.role === 'ST' && q !== ow && doing[q.i]?.run.kind === 'short' && M_.t - doing[q.i]!.at < 0.5);
      if (!st) continue;
      const w = mates_(t).filter((q) => q !== ow && q !== st && !q.off && q.stun <= 0 && q.run <= 0 && q.duty >= 0 && spotOf(q) === 'AM' && (attack[t].jobs[q.slot]?.far ?? 2) >= 2 && !(q.q.ask && (asks(q, 'short') || asks(q, 'hold')))).sort((a, b) => hyp(a.x - st.x, a.y - st.y) - hyp(b.x - st.x, b.y - st.y))[0];
      if (!w || hyp(w.x - st.x, w.y - st.y) > 26) continue;
      M_.swaps[t] = { short: st.i, goes: w.i, after: noticing(clever(w), bond(w, st)), left: 5 };
      swapped[t] = M_.t + 8;
    }
  }
  const swapped: [number, number] = [0, 0];
  /** He is between their lines and somebody can play it to him: then the striker does not come into the same room */
  const between_ = (p: Actor): boolean => mates_(p.t).some((q) => q !== p && !q.off && q.run <= 0 && spotOf(q) === 'AM' && found[q.i] !== undefined && M_.t < found[q.i]!.till && hyp(q.x - p.x, q.y - p.y) < 22);
  /** what each striker is doing without the ball. He looks again when it is done, or when the ball goes wide or comes back inside. */
  const doing: { run: Run; at: number; wide: boolean; last: Run['kind'] | undefined }[] = [];
  function runOf(p: Actor, bx: number, by: number, duty: number): Run {
    const t = p.t, wide = bx > 74 && Math.abs(by - 34) > 13, was = doing[p.i];
    if (was && M_.t - was.at < 6 && was.wide === wide) {
      const by_ = M_.t - was.at;
      was.at = M_.t;
      was.run.left -= by_;
      was.run.fake -= by_;
      if (was.run.left > 0) {
        // the line moves, and he moves with it
        if (!wide && was.run.kind !== 'short') was.run.x = offLine(t) - 0.5;
        return was.run;
      }
    }
    const ow = ball.own >= 0 ? P[ball.own] : null, foes: { x: number; y: number }[] = [], mates: { x: number; y: number }[] = [];
    for (const z of outfield(other(t))) foes.push({ x: X_(t, z.x), y: Y_(t, z.y) });
    for (const q of mates_(t)) if (q !== p && !q.off && q.role === 'ST' && q.i !== ball.own) { const d = doing[q.i]; mates.push(d && M_.t - d.at < 1 ? d.run : { x: X_(t, q.x), y: Y_(t, q.y) }); }
    const run = nextRun({
      x: X_(t, p.x), y: Y_(t, p.y), bx, by, line: offLine(t), foes, mates, habits: K.between && between_(p) ? { ...p.habits, shoulder: p.habits.shoulder + (duty > 0 ? 0.1 : 0) + 0.22 * clever(p), keep: p.habits.keep - 0.22 * clever(p) } : duty > 0 ? { ...p.habits, shoulder: p.habits.shoulder + 0.1 } : p.habits, reads: clever(p), quick: cl((p.s.pac - 40) / 50, 0, 1), holds: cl((p.s.str * 0.6 + p.s.tec * 0.4 - 40) / 45, 0, 1),
      free: !ow || near(ow.x, ow.y, other(t))[1] > 2.8, aim: attack[t].end.crossAim, last: was && M_.t - was.at < 6 ? was.run.kind : undefined,
    }, rnd);
    if (K.between && run.kind === 'short') {
      // not just towards the ball, but into the gap between their lines
      delete found[p.i];
      const to = pocket(p, run.x, run.y, 9);
      if (to) { run.x = to.x; run.y = to.y; }
    }
    doing[p.i] = { run, at: M_.t, wide, last: was?.run.kind };
    M_.going[p.i] = run.kind;
    return run;
  }
  /** He sets off when the man on the ball can play it: he has time, and there is grass behind them. Above 1 is a good moment. */
  function moment(p: Actor, ow: Actor | null): number {
    if (K.offers && p.role === 'WG') {
      // only from beside the full-back's shoulder, and when the pass can come
      // A man who was told what to do makes no offers of his own: he goes when the pass can come.
      const told_ = !!p.q.ask && (asks(p, 'behind') || asks(p, 'roam'));
      if (!ow || ow === p || (!told_ && (offers[p.i]?.go.kind !== 'behind' || M_.t - offers[p.i]!.at > 1))) return 0;
      const see = clever(p), can = near(ow.x, ow.y, other(p.t))[1] > 2.4 && held > 0.3 && X_(p.t, ow.x) < offLine(p.t) + 1;
      return K.offers * (told_ ? 0.25 : 1) * (can ? 3 + 4 * see : 0.5 * (1 - see));
    }
    // little on the ball, dangerous without it: he waits until a team-mate can look up, and then he is gone
    if (K.mids && p.habits.gap && p.role === 'CM') {
      if (!ow || ow === p || ow.t !== p.t) return 0;
      const bx = X_(p.t, ow.x), room = offLine(p.t) - X_(p.t, p.x);
      // from deep in his own half it is a long way for nothing
      return X_(p.t, p.x) > 47 && bx > 46 && bx < 90 && near(ow.x, ow.y, other(p.t))[1] > 2.4 && held > 0.25 && room > 1 && room < 28 ? 11 * K.mids : 0.05;
    }
    if (!K.runsWell || p.role !== 'ST' || !ow || ow === p) return 1;
    const now = near(ow.x, ow.y, other(p.t))[1] > 2.8 && held > 0.4 && X_(p.t, ow.x) < offLine(p.t) + 2 && doing[p.i]?.run.kind !== 'short';
    return now ? 1 + 1.4 * clever(p) : 1 - 0.7 * clever(p);
  }
  /** Where he can be played to, within a few metres of his place: away from them, with nobody in between. He keeps a good spot rather than change it for one that is hardly better. */
  function freeSpot(p: Actor, X: number, Y: number): [number, number] {
    const t = p.t, o = P[ball.own], here = [X_(t, p.x), Y_(t, p.y)] as const;
    let top = -1, at_: [number, number] = [X, Y];
    for (let k = 0; k < 9; k++) {
      const a = (k * Math.PI) / 4, r = k === 8 ? 0 : 7, x = X + Math.cos(a) * r, y = cl(Y + Math.sin(a) * r, 3, PH - 3), rx = X_(t, x), ry = Y_(t, y), d = hyp(rx - o.x, ry - o.y);
      if (d < 6 || d > 26) continue;
      const v = cl(near(rx, ry, other(t))[1], 0, 9) * lane(o, rx, ry) - hyp(x - here[0], y - here[1]) * 0.22;
      if (v > top) { top = v; at_ = [x, y]; }
    }
    return at_;
  }
  /** Where he can be first to their pass, or null. He goes at once if he reads it, and only for what he can reach. */
  function meets(p: Actor, f: NonNullable<typeof ball.f>): [number, number] | null {
    const v = topSpeed(p), slow = 0.75 - 0.6 * sees(p);
    for (let s = f.t + DT; s <= f.T; s += DT) {
      const w = glide(f, s / f.T), x = f.x0 + (f.x - f.x0) * w, y = f.y0 + (f.y - f.y0) * w, d = hyp(x - p.x, y - p.y);
      if (d < 13 && Math.max(0, d - 1) / v + slow * Math.max(0, 1 - f.t) < s - f.t) return [x, y];
    }
    return null;
  }
  /** told to run behind them */
  const timed = (p: Actor) => !!p.q.ask && asks(p, 'behind');
  /** where a man who roams has gone, in metres from his place, and until when */
  const roaming: { x: number; y: number; till: number }[] = Array.from({ length: 22 }, () => ({ x: 0, y: 0, till: -1 }));
  /** He looks around every few seconds and goes where there is most room: away from opponents and team-mates, where the man on the ball can find him */
  function wander(p: Actor, X: number, Y: number, bx: number, by: number): [number, number] {
    const r = roaming[p.i],
      t = p.t;
    if (M_.t < r.till && r.till - M_.t < 4) return [r.x, r.y];
    const ow = ball.own >= 0 ? P[ball.own] : null;
    let best = -99;
    r.till = M_.t + 3;
    for (let k = 0; k <= 16; k++) {
      const far = k ? (k > 8 ? K.roams : K.roams / 2) : 0,
        dx = Math.cos((k * Math.PI) / 4) * far * 0.8,
        dy = Math.sin((k * Math.PI) / 4) * far,
        x = X + dx,
        y = Y + dy;
      if (x < 12 || x > 98 || y < 4 || y > PH - 4 || (k && x > offLine(t) - 0.5)) continue;
      let mate = 12;
      for (const q of mates_(t)) if (q !== p && !q.off) mate = Math.min(mate, hyp(X_(t, q.x) - x, Y_(t, q.y) - y));
      // what he already does counts a little more, so that he does not run to and fro
      const worth = Math.min(12, near(X_(t, x), Y_(t, y), other(t))[1]) + mate * 0.7 - Math.abs(hyp(x - bx, y - by) - 13) * 0.3 + (ow && ow !== p && ow.t === t ? lane(ow, X_(t, x), Y_(t, y)) * 7 : 0) - hyp(dx - r.x, dy - r.y) * 0.05;
      if (worth > best) {
        best = worth;
        r.x = dx;
        r.y = dy;
      }
    }
    return [r.x, r.y];
  }
  /** Whose place each man has. Two men who change places keep it until the attack is over. */
  const holds = P.map((p) => p.i);
  let changing: Side | -1 = -1,
    settled = 0; // the side whose men may have changed, and since when it has had the ball
  const nextSwap: Record<string, number> = {};
  function changes(): void {
    const t = poss();
    if (t !== changing || (dead && dead.k !== 'throw' && dead.k !== 'free')) {
      for (let i = 0; i < holds.length; i++) holds[i] = i;
      changing = t;
      settled = M_.t;
      return;
    }
    const pairs = T[t].tac.swaps;
    if (!pairs?.length || !K.swapOften || dead || ball.own < 0 || M_.t - settled < 2.5) return;
    const ow = P[ball.own],
      bx = X_(t, ball.x);
    if (ow.role === 'GK' || bx < 35 || bx > 92) return;
    /** roughly where his place is now */
    const off = (p: Actor, of: Actor) => hyp(X_(t, p.x) - (of.hu * PW * 0.55 + bx * 0.5 + 7), Y_(t, p.y) - (34 + (of.hv - 0.5) * 60));
    for (const [i, k] of pairs) {
      const a = P[t * 11 + i],
        b = P[t * 11 + k],
        key = `${t}/${i}/${k}`;
      if (a.off || b.off || a.stun > 0 || b.stun > 0 || holds[a.i] !== a.i || holds[b.i] !== b.i || (nextSwap[key] ?? 0) > M_.t) continue;
      if (play[t].some((q) => q.by === a || q.by === b) || (duel && (duel.by === a.i || duel.by === b.i)) || hyp(a.x - b.x, a.y - b.y) > 38) continue;
      // one of them is already out of his place and nearer to the other's, or they feel like it
      const left = (p: Actor, q: Actor) => q !== ow && off(p, p) > 11 && off(p, q) < off(p, p) - 3;
      const first = left(a, b) ? a : left(b, a) ? b : a !== ow && b !== ow && tickN % 4 === 1 && rnd() < K.swapOften ? (a.hu > b.hu ? a : b) : undefined;
      if (!first) continue;
      const second = first === a ? b : a;
      holds[a.i] = b.i;
      holds[b.i] = a.i;
      nextSwap[key] = M_.t + 40;
      log('change', t, 'places', { who: first.num, second: second.num, from: at(first) });
      return;
    }
  }
  /** His place while the team starts an attack, if he has one then: the men who begin it, or everybody when the keeper goes long */
  function begins(p: Actor, job: Task, X: number, Y: number, bx: number, line: number): [number, number] | null {
    const s = attack[p.t].start;
    if (bx > 52 || (s.keeper === 'mixed' && s.extra === undefined)) return null;
    const has = (ball.own >= 0 && P[ball.own].t === p.t && P[ball.own].role === 'GK') || (!!dead && dead.k === 'goalk' && dead.t === p.t);
    if (!has && s.extra === undefined) return null;
    const x0 = job.far === 0 ? Math.min(lastRow(line, bx) + (job.row ? 0 : IN_FRONT), Math.max(bx + 9, 14)) : X,
      to = startAt(s, p.slot, bx, line, has, x0, Y);
    return to[0] === x0 && to[1] === Y ? null : to;
  }
  /** How far from the man on the ball his chaser stops. Near his own goal, under a high press and right after losing it he goes in; otherwise he stands him up and waits. */
  function standOff(p: Actor, bx: number): number {
    if (!K.jockey) return 0.7;
    const tac = T[p.t].tac,
      far = [1.3, 1, 0.4][tac.press] * K.jockey;
    if (counterT > 0 && tac.lose === 'press') return 0.7;
    if (K.guards) {
      const c = ball.own >= 0 ? P[ball.own] : null;
      if (c && bx > 22 && (waiting || careFor(tac.watch, c.q) === 'leave')) return 0.7 + K.waits;
      if (c && tac.theirs === 'stop' && bx < 50 && Math.abs(Y_(p.t, ball.y) - 34) > 13) return 0.7;
    }
    if (K.timing) {
      // He closes him down while the ball is on its way and at the first touch, goes tight when somebody covers him, and else stands him up
      const c = ball.own >= 0 ? P[ball.own] : null,
        on = held < 1 || (c && c.nh < 0.5) || (cov && hyp(cov.x - p.x, cov.y - p.y) < 9);
      return 0.7 + Math.max(0, far * (on ? 0.7 : 1.15) * (1 - 0.35 * bite(p)) * (1 - 0.6 * p.habits.tight * K.duels) - 0.7) * cl((bx - (isLow(p.t) ? 30 : 22)) / 12, 0, 1);
    }
    // he waits for a moment, then goes for the ball
    const waits = 0.5 + 0.5 * Math.sin(p.i * 2.1 + M_.t * 1.1);
    return 0.7 + Math.max(0, far - 0.7) * cl((bx - (isLow(p.t) ? 34 : 27)) / 12, 0, 1) * (waits > 0.18 ? 1 : 0.2);
  }
  const set_ = (t: Side, X: number, Y: number, h: number) => {
    aim[0] = X_(t, X);
    aim[1] = Y_(t, Y);
    aim[2] = h;
  };
  function move(p: Actor, x: number, y: number, hurry: number) {
    const dx = x - p.x,
      dy = y - p.y,
      d = hyp(dx, dy),
      top = (5.5 + dash(p) + (50 + (p.s.pac - 50) * K.speedSpread) * 0.029) * (0.78 + (0.22 * p.cond) / 100) * W.legs,
      sp =
        p.stun > 0
          ? 0.6
          : d < 0.4
            ? 0
            : Math.min(d / 0.7, top * (hurry > 0.95 ? 1 : d > 16 ? Math.max(hurry, 0.8) : d > 7 ? hurry * 0.8 : hurry * 0.42)),
      k = 0.55;
    let ax = ((d ? (dx / d) * sp : 0) - p.vx) * k,
      ay = ((d ? (dy / d) * sp : 0) - p.vy) * k;
    if (K.push && p.role !== 'GK') {
      // he has weight: only so much speed can be gained, lost or turned in a quarter of a second. Braking is easier than setting off
      const now = hyp(p.vx, p.vy),
        brakes = now > 0.5 && ax * p.vx + ay * p.vy < 0,
        most = (brakes ? K.brake : K.push) * (0.85 + (p.s.pac + K.burst * (p.q.own?.quick ?? 0) - 50) * 0.006) * W.legs * DT,
        wants = hyp(ax, ay);
      if (wants > most) {
        ax *= most / wants;
        ay *= most / wants;
      }
    }
    p.vx += ax;
    p.vy += ay;
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    if (p.stun > 0) p.stun -= DT;
    const v = hyp(p.vx, p.vy);
    p.km += v * DT;
    p.cond -=
      DT *
      (0.003 + v * v * 0.00062) *
      (1.55 - p.s.sta * 0.0105) *
      (p.role === 'GK' ? 0.3 : T[p.t].tac.press === 2 ? K.pressDrain : T[p.t].tac.press === 0 ? 0.95 : 1) *
      [0.97, 1, 1.05][T[p.t].tac.tempo ?? 1] *
      (T[p.t].tac.lose === 'press' ? K.swarmDrain : 1) *
      W.tire;
    if (p.cond < 12) p.cond = 12;
  }

  /* ----- the shoot-out ----- */
  /** when each part ends, in seconds */
  const ENDS = [2700, 5400, 6300, 7200];
  /** How good he is from the spot: what he does with the ball, and his nerves */
  const atSpot = (p: Actor): number => (p.role === 'GK' ? 20 : effOf(p, p.s.sho + (p.q.own?.calm ?? 0) * 0.5));
  /** seconds until the next man goes, once this one has shot */
  let after = 0;
  function shootout(): void {
    const order = ([0, 1] as const).map((t) => {
      const named = T[t].tac.shootout ?? [], place_ = (p: Actor) => { const i = named.indexOf(p.q.id!); return i < 0 ? 99 : i; };
      return mates_(t).filter((p) => !p.off).sort((a, b) => place_(a) - place_(b) || atSpot(b) - atSpot(a) || a.i - b.i).map((p) => p.i);
    }) as [number[], number[]], least = Math.min(order[0].length, order[1].length);
    // a team with more men leaves out its last ones
    M_.pens = { first: rnd() < 0.5 ? 0 : 1, n: 0, score: [0, 0], kicks: [], order: [order[0].slice(0, least), order[1].slice(0, least)] };
    adv = null;
    books.length = 0;
    nextSpot(M_.pens);
  }
  /** Everybody waits in the middle, the taker is on his way to the ball. All of it as if both teams shot at their own goal: a screen turns every other one round, so that they are seen at the same one. */
  function nextSpot(S: Shootout): void {
    const t = (S.n % 2 ? other(S.first) : S.first) as Side, list = S.order[t], taker = P[list[(S.n >> 1) % list.length]], k = keeper(other(t)), flip = t === 1;
    S.n++;
    for (const p of P) {
      if (p.off) { p.y = Math.min(p.y, -4); continue; }
      // arm in arm on the halfway line, each team on its side of the middle
      const mates = mates_(p.t).filter((q) => !q.off && q.role !== 'GK'), i = mates.indexOf(p), x = 51 + (p.t ? 0.9 : 0), y = 34 + (p.t ? 1 : -1) * (2.2 + Math.max(0, i) * 0.85);
      [p.x, p.y] = flip ? [PW - x, PH - y] : [x, y];
      p.vx = p.vy = p.run = p.stun = 0;
    }
    k.x = X_(t, PW - 0.3); k.y = 34;
    // the other keeper waits beside the box
    const he = keeper(t); if (he !== taker) { he.x = X_(t, 97); he.y = Y_(t, 57); }
    dead = { k: 'pen', t, x: X_(t, PW - 11), y: 34, w: 2.2, n: 0, tk: taker.i };
    dead.mark = markOf(dead, taker);
    taker.x = dead.mark[0] - (t ? -5 : 5); taker.y = dead.mark[1];
    Object.assign(ball, { x: dead.x, y: 34, z: 0, vx: 0, vy: 0, own: -1, last: t, lt: t, f: null });
    after = 0;
  }
  /** How much hangs on this one, 0 to 1: more and more, and all of it when a miss ends it */
  function weight(S: Shootout, t: Side): number {
    const k = (S.n - 1) >> 1, left = Math.max(0, 5 - k), mine = S.score[t], theirs = S.score[other(t)], theirLeft = Math.max(0, 5 - S.kicks.filter((q) => q.t !== t).length);
    return S.n > 10 || mine + left - 1 < theirs || (mine + 1 > theirs + theirLeft) ? 1 : Math.min(0.8, 0.3 + k * 0.12);
  }
  /** One side can't be caught any more, or five each are over and one is ahead after the same number */
  function decided(S: Shootout): boolean {
    const [a, b] = ([0, 1] as const).map((t) => S.kicks.filter((q) => q.t === t).length), [x, y] = S.score;
    return a >= 5 && b >= 5 ? a === b && x !== y : x > y + Math.max(0, 5 - b) || y > x + Math.max(0, 5 - a);
  }
  /** One quarter of a second of it. The clock stands still. */
  function spots(S: Shootout): void {
    tickN++;
    const f = ball.f;
    if (dead?.k === 'pen') {
      dead.n += DT;
      const p = P[dead.tk!];
      move(p, ...runsUp(dead, p));
      if ((dead.go && hyp(p.x - dead.x, p.y - dead.y) < 1.3) || dead.n > 12) strikeSpot(S, p);
      return;
    }
    if (f) {
      f.t += DT;
      const u = Math.min(1, f.t / f.T);
      ball.x = f.x0 + (f.x - f.x0) * u; ball.y = f.y0 + (f.y - f.y0) * u;
      if (u >= 1) landed(S, f);
      return;
    }
    // it rolls away
    if (ball.own < 0 && !dead) { ball.x = cl(ball.x + ball.vx * DT, 1, PW - 1); ball.y += ball.vy * DT; ball.vx *= 0.93; ball.vy *= 0.93; }
    const last = S.kicks.at(-1)!;
    if (last.last) {
      // his team runs to the man who has won it
      const won = S.score[0] > S.score[1] ? 0 : 1, hero = last.res === 'goal' ? P[S.order[last.t][((S.n - 1) >> 1) % S.order[last.t].length]] : keeper(won);
      for (const p of mates_(won)) if (!p.off) { const a = p.slot * 0.63; move(p, hero.x + (p === hero ? 0 : (hero.x > PW / 2 ? -1 : 1) * (1.6 + Math.abs(Math.cos(a)) * 2.2)), hero.y + (p === hero ? 0 : Math.sin(a) * 3.4), p === hero ? 0.3 : 1); }
    }
    if ((after -= DT) > 0) return;
    if (last.last) { M_.over = true; note('ft', 0, 0, `${T[S.score[0] > S.score[1] ? 0 : 1].n} win ${Math.max(...S.score)}–${Math.min(...S.score)} on penalties.`, 1); return; }
    nextSpot(S);
  }
  function strikeSpot(S: Shootout, p: Actor): void {
    const t = p.t, k = keeper(other(t)), w = weight(S, t), sho = p.role === 'GK' ? 30 : effOf(p, p.s.sho), nerve = effOf(p, p.s.sho + (p.q.own?.calm ?? 0)), kp = k.role === 'GK' ? saving(k) : 12,
      q = cl(0.76 + (sho - 50) / 420 - (kp - 50) / 420 + (w * (nerve - 58)) / 300, 0.3, 0.94), r = rnd(), side = rnd() < 0.5 ? -1 : 1,
      res: ShotResult = r < q ? 'goal' : r < q + (1 - q) * 0.68 ? 'save' : rnd() < 0.3 ? 'post' : 'wide',
      gy = 34 + side * (res === 'goal' ? 1.4 + rnd() * 1.9 : res === 'save' ? 0.8 + rnd() * 1.8 : res === 'post' ? GY : GY + 0.4 + rnd() * 1.6), over = res === 'wide' && rnd() < 0.55;
    p.x = dead!.x; p.y = dead!.y; dead = null;
    ball.own = p.i;
    M_.mom = { t, i: p.i, res, g: q };
    log('spot', t, res, { who: p.num, opponent: k.num, from: at(p), to: [t ? 0 : PW, Math.round(gy * 10) / 10], p: q, factors: { shooting: sho, nerve, keeper: kp, weight: w } });
    fly(p, t ? 0 : PW, over ? 34 + side * 2 : gy, 25, { k: 'shot', res, kind: 2, q, as: -1, gy: over ? 34 + side * 2 : gy, hi: over ? 1 : 0, foot: p.q.foot === 'left' ? -1 : 1, weak: false, ...(K.grades && { clean: shotGrade(res, Math.abs(gy - 34) - GY, over, 11) }) });
  }
  function landed(S: Shootout, f: Flight): void {
    const p = P[f.by], t = p.t, k = keeper(other(t)), kick: Kick = { t, id: p.q.id ?? 0, res: f.res! };
    if (f.res === 'goal') S.score[t]++;
    S.kicks.push(kick);
    if (decided(S)) kick.last = true;
    ball.f = null; ball.own = -1; ball.vx = ball.vy = 0;
    if (f.res === 'goal') { note('pin', t, p.i, `${p.n} scores. ${S.score[0]}–${S.score[1]} on penalties.`, 1); dead = { k: 'kick', t: other(t), x: PW / 2, y: 34, w: 99, n: 0 }; }
    else {
      note('pout', t, p.i, f.res === 'save' ? `${k.n} saves from ${p.n}!` : f.res === 'post' ? `${p.n} hits the post!` : `${p.n} misses the goal!`, 1);
      if (f.res === 'wide') dead = { k: 'goalk', t: other(t), x: X_(t, PW - 5.5), y: 40, w: 99, n: 0 };
      else { if (f.res === 'save') { ball.x = k.x + (t ? 0.4 : -0.4); ball.y = f.gy!; ball.lt = other(t); } ball.vx = (t ? 1 : -1) * (3 + rnd() * 3); ball.vy = gs(3); }
    }
    after = kick.last ? 8 : 3;
  }
  /* ----- one quarter of a second ----- */
  function measure(): void {
    // the shape of both teams, once a second
    for (const t of [0, 1] as const) {
      const s = M_.shape[t],
        out = outfield(t);
      let lo = 99,
        hi = 0,
        back = 0,
        backs = 0,
        mid = 0,
        mids = 0,
        first = 999,
        last = 0;
      for (const p of out) {
        const X = X_(t, p.x);
        lo = Math.min(lo, p.y);
        hi = Math.max(hi, p.y);
        first = Math.min(first, X);
        last = Math.max(last, X);
        if (p.role === 'DC') {
          back += X;
          backs++;
        } else if (p.role === 'CM') {
          mid += X;
          mids++;
        }
      }
      if (poss() === t) {
        s.with++;
        s.width += hi - lo;
      } else if (backs && mids) {
        s.without++;
        s.line += back / backs;
        s.gap += mid / mids - back / backs;
        s.length += last - first;
      }
    }
  }
  function step(): void {
    if (M_.over || M_.brk) return;
    if (M_.pens) return spots(M_.pens);
    M_.t += DT;
    tickN++;
    if (counterT > 0) counterT -= DT;
    turn(poss());
    for (const b of [T[0].boost, T[1].boost]) for (let i = 0; i < 3; i++) b[i] *= 0.99965;
    settle();
    if (setPlay.left > 0) setPlay.left -= DT;
    if (raid.left > 0) raid.left = X_(raid.t, ball.x) < 80 && ball.f?.k !== 'cross' ? 0 : ball.lt === other(raid.t) && ball.own >= 0 ? 0 : raid.left - DT; // cleared or lost: back
    if (K.pickUp && tickN % 4 === 2 && !dead && X_(other(poss()), ball.x) < 38) marks();
    if (tickN % 4 === 0) {
      marks();
      if (!dead) measure();
    }
    if (K.referee && !dead) follows();
    const t0 = poss();
    if (!dead) {
      M_.st[t0].pos += DT;
      if (!spell || spell.team !== t0) {
        spells++;
        spell = log('spell', t0, 'possession', { secs: 0, from: at(ball) });
      }
      spell.secs! += DT;
    }
    if (dead) {
      dead.n += DT;
      const D = dead;
      const taker = T[D.t].tac.taker;
      if (D.k === 'corner' && D.tk === undefined)
        D.tk =
          taker !== undefined && !P[D.t * 11 + taker].off
            ? D.t * 11 + taker
            : outfield(D.t).sort((a, b) => (b.q.cro ?? b.s.pas) - (a.q.cro ?? a.s.pas))[0].i;
      if (K.jobs && (D.k === 'corner' || D.box)) holdBack(D);
      for (const p of P) {
        if (p.off) {
          walkOff(p);
          continue;
        }
        target(p, D.t, false, false);
        let x = aim[0],
          y = aim[1],
          h = 0.6;
        if (D.k === 'kick') {
          const [X, Y] = lineUp(p),
            z = D.cel !== undefined && D.n < 3.2 && p.t === P[D.cel].t && p.role !== 'GK';
          x = X_(p.t, X);
          y = Y_(p.t, Y);
          // men of the same lane walk back beside each other, not through each other
          if (K.jobs) y += (p.slot % 2 ? 1 : -1) * cl((hyp(p.x - x, p.y - y) - 2) * 0.3, 0, 1.4);
          if (z) {
            x = p.t ? 8 : PW - 8;
            y = p.i === D.cel ? 5 : 8 + (p.slot % 4);
          }
          h = 0.85;
        }
        if (D.k === 'corner') {
          const X = X_(D.t, p.x);
          if (p.i === D.tk) {
            x = D.x;
            y = D.y;
            h = 1;
          } else if (p.i === D.sh) {
            x = X_(D.t, 92);
            y = D.y < 34 ? 10 : 58;
            h = 1;
          } else if (
            p.t === D.t &&
            (p.role === 'DC' || p.role === 'ST' || p.role === 'CM' || p.role === 'WG') &&
            p.slot !== 6 &&
            !rest.has(p.i)
          ) {
            x = X_(D.t, 93 + ((p.slot * 37) % 8));
            y = 34 + (((p.slot * 53) % 17) - 8);
            h = 1;
            const T_ = T[D.t].tac;
            if (T_.aim === p.slot && T_.cor && T_.cor !== 'short') {
              x = X_(D.t, T_.cor === 'keeper' ? 101 : 97);
              y = 34 + (T_.cor === 'near' ? (D.y < 34 ? -5 : 5) : T_.cor === 'far' ? (D.y < 34 ? 5 : -5) : 0);
            }
            if (T_.cor === 'edge' && p === edgeMan(D.t, P[D.tk!])) {
              x = X_(D.t, 86);
              y = 34;
            }
          } else if (K.jobs && p.t === D.t && p.role !== 'GK' && !rest.has(p.i)) {
            // everybody else who is not held back waits at the edge of the box for the second ball
            x = X_(D.t, 83 + (p.slot % 3) * 2);
            y = 34 + (((p.slot * 31) % 21) - 10);
            h = 1;
          } else if (p.t !== D.t && p.role !== 'GK' && T[p.t].tac.stayUp !== undefined && upfield(p.t).includes(p)) {
            x = X_(D.t, 55);
            y = 34 + (p.hv - 0.5) * 40;
          } else if (p.t !== D.t && p.role !== 'GK' && T[p.t].tac.defCorner) {
            // zonal: a line across the six-yard box. Man to man: each picks up an attacker. Mixed: half and half.
            const back = outfield(p.t).filter((z) => T[p.t].tac.stayUp === undefined || !upfield(p.t).includes(z)),
              n = back.indexOf(p),
              way = T[p.t].tac.defCorner,
              rivals = outfield(D.t).filter((z) => z.i !== D.tk && X_(D.t, z.x) > 80),
              him = rivals[n % Math.max(1, rivals.length)];
            if (way === 'zonal' || !him || (way === 'mixed' && n % 2)) {
              x = X_(D.t, n % 3 === 2 ? 95 : 99.5);
              y = 34 + (n / Math.max(1, back.length - 1) - 0.5) * 17;
            } else {
              x = him.x + (D.t ? -0.9 : 0.9);
              y = him.y + (34 - him.y) * 0.08;
            }
            h = 1;
          } else if (p.t !== D.t && p.role !== 'GK' && (p.role !== 'ST' || T[p.t].tac.stayUp !== undefined)) {
            x = X_(D.t, 95 + ((p.slot * 29) % 8));
            y = 34 + (((p.slot * 47) % 17) - 8);
            h = 1;
          }
        }
        if (D.box && p.role !== 'GK' && p.i !== D.tk) {
          const line = D.k === 'throw' ? 96 : freeLine(D),
            tall = p.role === 'DC' || p.role === 'ST' || (p.role === 'WG' && p.slot % 2 === 1) || (p.role === 'CM' && p.slot % 2 === 1);
          if (p.t === D.t ? tall && !rest.has(p.i) : p.role !== 'ST') {
            x = X_(D.t, line + (p.t === D.t ? -0.8 - ((p.slot * 37) % 3) * 0.5 : 0.4));
            y = 34 + (((p.slot * 53) % 17) - 8) * (p.t === D.t ? 1 : 1.1);
            h = 1;
          } else if (K.jobs && p.t === D.t && !rest.has(p.i)) {
            x = X_(D.t, 80 + (p.slot % 3) * 2);
            y = 34 + (((p.slot * 31) % 25) - 12);
            h = 1;
          }
        }
        if (rest.has(p.i) && p.t === D.t) {
          const j = rest.get(p.i)!,
            him = j >= 0 ? P[j] : null;
          // a few metres goal side of where their man waits; the spare one behind them both
          x = X_(D.t, him ? 52 : 46);
          y = him ? 34 + (him.hv - 0.5) * 40 : 34;
          h = 1;
        }
        if (D.k === 'pen' && p.role !== 'GK') {
          x = X_(D.t, 85 - (p.slot % 4) * 1.5);
          y = 34 + (p.slot - 5.5) * 4;
        }
        if (D.k === 'free' && p.t !== D.t && hyp(x - D.x, y - D.y) < 9) {
          const a = Math.atan2(y - D.y, x - D.x);
          x = D.x + Math.cos(a) * 9.2;
          y = D.y + Math.sin(a) * 9.2;
        }
        const post = walls.get(p);
        if (post) {
          [x, y] = post;
          h = 1;
        }
        if (K.walkUp && p.i === D.tk) [x, y, h] = K.ritual ? runsUp(D, p) : [D.x, D.y, 1];
        move(p, x, y, h);
      }
      if (!K.walkUp && D.k !== 'kick' && D.k !== 'corner' && D.k !== 'pen') {
        const [q] = near(D.x, D.y, D.t);
        if (q && q.role !== 'GK') move(q, D.x, D.y, 1);
      }
      const he = K.walkUp && D.tk !== undefined ? P[D.tk] : null; // nobody plays on until he is there
      const runs = K.ritual && !!he && !he.off; // then the kick is when his run-up reaches the ball
      // the clock does not run for his run-up, so there is as much football in a match as before
      if (runs && D.n > D.w) M_.t -= DT;
      if (runs ? (D.go && hyp(he!.x - D.x, he!.y - D.y) < 1.3) || D.n >= D.w + K.walkUp + 8 : D.n >= D.w && (!he || he.off || hyp(he.x - D.x, he.y - D.y) < 0.9 || D.n >= D.w + K.walkUp)) {
        if (D.k === 'kick')
          for (const p of P)
            if (!p.off) {
              const X = X_(p.t, p.x);
              if (X > 52) p.x = X_(p.t, 51);
            }
        restart();
      }
      clock();
      return;
    }
    const ow = ball.own >= 0 ? P[ball.own] : null,
      dt_ = (1 - t0) as Side,
      dTac = T[dt_].tac,
      BX = X_(dt_, ball.x);
    const still = !!K.rush && !!ow && !duel && isAlone(ow, facing === ow);
    faced = still && facing === ow ? faced + DT : 0;
    facing = still ? ow : null;
    if (M_.smother && ball.own !== M_.smother.by) M_.smother = null;
    if (slide && ball.own !== slide.on) {
      // the ball is gone, and he is still on the ground
      P[slide.by].stun = Math.max(P[slide.by].stun, 1.2);
      slide = null;
    }
    let ch = null as Actor | null,
      sc = null as Actor | null;
    {
      let a = 1e9,
        b = 1e9;
      const BY = Y_(dt_, ball.y),
        out = K.guards && BX < 50 && Math.abs(BY - 34) > 13 ? dTac.theirs : undefined;
      for (const p of outfield(dt_)) {
        const d = hyp(p.x - ball.x, p.y - ball.y) + (p.stun > 0 ? 8 : 0) + (K.goesBack && !wantsIt && lostBy === p.i && p.role === 'WG' && M_.t - lostAt < 3 ? 8 : 0) - p.habits.press + (K.behind && beat.left <= 0 && BX < 60 && X_(dt_, p.x) > BX + 1.5 ? 2.5 : 0) + farUp(p, BX) + (out === 'stop' && p.role === 'FB' && (Y_(dt_, p.y) - 34) * (BY - 34) > 0 ? -9 : out === 'box' && p.role === 'FB' ? 8 : out === 'any' && p.role === 'FB' && (Y_(dt_, p.y) - 34) * (BY - 34) > 0 ? (p.duty > 0 ? -5 : p.duty < 0 ? 5 : 0) : 0);
        if (d < a) {
          b = a;
          sc = ch;
          a = d;
          ch = p;
        } else if (d < b) {
          b = d;
          sc = p;
        }
      }
      if (K.guards) {
        const start = FRONT[startOf(dTac)],
          hard = dTac.press,
          swarm = counterT > 0 && dTac.lose === 'press',
          care = ow ? careFor(dTac.watch, ow.q) : undefined,
          trigger = dTac.trigger ?? 'always';
        // the moment: a loose ball, a pass back, or a ball to the wing
        cue[t0] = 0;
        cue[dt_] = Math.max(0, cue[dt_] - DT);
        if (trigger === 'slip' && ((!ow && !ball.f) || (ow && before.own >= 0 && before.own !== ow.i && P[before.own].t === ow.t && BX > before.x + 5))) cue[dt_] = 5;
        if (trigger === 'wide' && Math.abs(Y_(dt_, ball.y) - 34) > 20) cue[dt_] = 3.5;
        if (trigger === 'middle' && Math.abs(Y_(dt_, ball.y) - 34) < 12 && BX > 35 && BX < 82) cue[dt_] = 3.5;
        if (ow && ow.i !== before.own) before = { own: ow.i, x: BX };
        waiting = trigger !== 'always' && cue[dt_] <= 0 && BX > 30 && !swarm;
        if (BX > start && a > 1.6 && !swarm) ch = null; // the team waits in its shape until the ball comes to where it starts
        if (counterT > 0 && dTac.lose === 'regroup' && BX > 55 && a > 3) ch = null;
        const zone = swarm || care === 'two' ? 106 : hard === 2 ? start : Math.max(isLow(dt_) ? 46 : hard ? 34 : 28, cue[dt_] > 0 && hard ? start : 0);
        if (!ch || care === 'leave' || waiting || BX > zone || b > (swarm ? 20 : hard === 2 || cue[dt_] > 0 || care === 'two' ? 17 : 12)) sc = null;
        pack = [];
        if (hard === 2 && ch && ow && ow.role !== 'GK' && !waiting && care !== 'leave' && BX > 42 && BX <= start)
          pack = outfield(dt_)
            .filter((p) => p !== ch && p !== sc && p.role !== 'DC' && p.stun <= 0 && hyp(p.x - ball.x, p.y - ball.y) < 22)
            .sort((p, q) => hyp(p.x - ball.x, p.y - ball.y) - hyp(q.x - ball.x, q.y - ball.y))
            .slice(0, 2);
      } else {
        const trig = (K.jockey ? [44, 62, 106] : [50, 68, 106])[dTac.press];
        const swarm = counterT > 0 && dTac.lose === 'press',
          dLow = isLow(dt_);
        if (BX > trig && a > (K.jockey ? 1.6 : 4) && !swarm) ch = null; // the team waits in its shape until the ball comes into its half
        if (counterT > 0 && dTac.lose === 'regroup' && BX > 55 && a > 3) ch = null;
        if (!((dTac.press === 2 && BX > 35) || BX < (dLow ? 50 : 30 - (dials[dt_].ment + (dials[dt_].line - 1) * (dials[dt_].line > 1 ? 0.15 : 0.5)) * K.doubleUp) || swarm) || b > (swarm ? 20 : dTac.press === 2 ? 16 : dLow ? 14 : 11))
          sc = null;
      }
    }
    // nobody between the man on the ball and the goal: whoever can get there first leaves his own man and cuts him off
    let cut = null as Actor | null,
      cutX = 0,
      cutY = 0;
    if (K.covers > -9 && ow && ow.role !== 'GK' && X_(ow.t, ow.x) > 48 && !duel) {
      const gx = ow.t ? 0 : PW,
        dx = gx - ow.x,
        dy = 34 - ow.y,
        d = hyp(dx, dy),
        v = Math.max(5, hyp(ow.vx, ow.vy)),
        all = outfield(dt_),
        guarded = all.some((z) => {
          const ahead = X_(ow.t, z.x) - X_(ow.t, ow.x);
          return z.stun <= 0 && ahead > 1 && ahead < 14 && Math.abs(z.y - (ow.y + (dy * ahead) / Math.max(1, Math.abs(dx)))) < 1.5 + ahead * 0.35;
        });
      if (!guarded) {
        let top = -K.covers;
        for (const z of all) {
          if (z === ch || z.stun > 0) continue;
          const vz = topSpeed(z);
          for (let go = 5; go < d - 5; go += 3) {
            const x = ow.x + (dx * go) / d,
              y = ow.y + (dy * go) / d,
              spare = go / v - hyp(x - z.x, y - z.y) / vz - go * 0.01 - (K.astray ? (0.6 - sees(z)) * 0.8 : 0);
            if (spare > top) {
              top = spare;
              cut = z;
              cutX = x;
              cutY = y;
            }
          }
        }
      }
    }
    if (wantsIt && ow && ow.role !== 'GK' && ow.t !== P[lostBy].t && M_.t - lostAt < 3 && P[lostBy].stun <= 0 && !P[lostBy].off && ch !== P[lostBy] && hyp(P[lostBy].x - ball.x, P[lostBy].y - ball.y) < 16) {
      sc = ch;
      ch = P[lostBy];
    }
    presser = ow && ch ? ch.i : -1;
    if (K.behind) {
      // the next man covers. He leaves a man of his own only if that one is further from the goal than the ball.
      const was = cov;
      cov = null;
      // while a man breaks past his defender nobody covers: whoever is next has to go to him
      if (ow && ch && ow.role !== 'GK' && beat.left <= 0 && BX < 62 && hyp(ch.x - ow.x, ch.y - ow.y) < 12) {
        const y = Y_(dt_, ball.y),
          sx = X_(dt_, Math.max(3, BX - 6)),
          sy = Y_(dt_, y + cl((34 - y) * 0.35, -4, 4));
        // he has beaten his man too often: the second one comes in spite of the man he should watch
        const help = K.helps > 0 && Math.abs(ow.y - 34) > 9 && (story.get(ow)?.past ?? 0) >= K.helps;
        let top = 15;
        for (const p of outfield(dt_)) {
          if (p === ch || p === cut || p.stun > 0 || p.role === 'ST') continue;
          const m = mark[p.i],
            busy = m >= 0 && X_(dt_, P[m].x) < BX + 2 && hyp(P[m].x - p.x, P[m].y - p.y) < 6,
            d = hyp(p.x - sx, p.y - sy) + (busy ? (help ? 1 : X_(dt_, P[m].x) < 22 ? 30 : 4) : 0) - (p === was ? 2 : 0) + farUp(p, BX - 6);
          if (d < top) {
            top = d;
            cov = p;
          }
        }
      }
    }
    if (K.flat)
      for (const t of [0, 1] as const) {
        const xs = mates_(t).filter((p) => !p.off && (p.role === 'DC' || p.role === 'FB') && p !== ch && p !== cov && p.ah !== undefined).map((p) => X_(t, p.ax)).sort((a, b) => a - b);
        level[t] = t === dt_ && xs.length > 1 ? (xs[Math.floor((xs.length - 1) / 2)] + xs[Math.ceil((xs.length - 1) / 2)]) / 2 : -1;
      }
    if (K.holds)
      for (const t of [0, 1] as const) {
        const men = t === dt_ && !dead ? mates_(t).filter((p) => !p.off && p.role === 'DC') : [];
        if (!men.length) { height[t] = -1; rises[t] = 0; continue; }
        const bx = X_(t, ball.x), d = dials[t], w = momentPlace(T[t].tac, men[0].slot, bx), plan = men.reduce((s, p) => s + standAt({ group: p.role, hu: p.hu, hv: p.hv, hold: 0, across: 1, duty: 0, line: d.line, compact: d.compact, front: d.front, ment: d.ment, step: K.guards ? K.lineStep : undefined }, w, bx, 34)[0], 0) / men.length + 0.8,
          f = ball.f, wants = heightOf(plan, { ball: bx, line: d.line, ...(ow && { room: near(ow.x, ow.y, t)[1] }), back: ow ? (t ? -ow.vx : ow.vx) : f ? (X_(t, f.x) - X_(t, f.x0) > 6 ? 6 : 0) : t ? -ball.vx : ball.vx, ...(f && X_(t, f.x) < bx - 12 && { lands: X_(t, f.x) }) });
        // from where they are: nobody jumps to a height, they walk up and run back
        if (height[t] < 0) height[t] = men.reduce((s, p) => s + X_(t, p.x), 0) / men.length;
        const step_ = cl(wants - height[t], -6 * DT, 4.5 * DT); height[t] += step_; rises[t] = step_ / DT;
      }
    if (K.centres && !dead && height[dt_] >= 0) stepsOut(dt_);
    const loose = !ow && !ball.f;
    if (K.keeps) judges();
    let n0 = null as Actor | null,
      n1 = null as Actor | null;
    if (!ow) {
      const f = ball.f,
        tx = f ? f.x : ball.x + ball.vx * 0.5,
        ty = f ? f.y : ball.y + ball.vy * 0.5;
      n0 = near(tx, ty, 0)[0];
      n1 = near(tx, ty, 1)[0];
    }
    changes();
    if (dead) { play[0].length = 0; play[1].length = 0; chain[0] = chain[1] = null; }
    else if (ow) {
      const go = attack[ow.t].start.way;
      if (go !== 'any' && X_(ow.t, ow.x) > 55) seen[ow.t] = cl(seen[ow.t] + (Math.max(0, towards(go, Y_(ow.t, ow.y))) - seen[ow.t]) * DT * 0.006, 0, 1);
      // who leads the break is off at once
      const first = attack[ow.t].leads;
      if (first > 0 && counterT > 3.5) {
        const w = P[ow.t * 11 + first];
        if (w !== ow && !w.off) w.run = Math.max(w.run, 1.5);
      }
      play[other(ow.t)].length = 0;
      chain[other(ow.t)] = null;
      if (attack[ow.t].list.length) ideas(ow);
    }
    if (K.joins) pairs(ow, t0);
    if (K.scan) lookAround(ow, t0);
    if (K.turns) turns(ow, t0);
    if (K.between) swaps(ow, t0);
    let chance = 1;
    for (const p of P) {
      if (p.off) {
        walkOff(p);
        continue;
      }
      if (p.run > 0) p.run -= DT;
      else if (
        p.t === t0 &&
        M_.joins[t0]?.with !== p.i && // one goes, the other is there for the ball lost
        !(K.jobs && attack[t0].jobs[p.slot]!.far < 2 && attack[t0].jobs[p.slot]!.firm) &&
        (p.role === 'ST' || p.role === 'WG' || (p.role === 'CM' && rnd() < 0.3) || asks(p, 'forward') || asks(p, 'behind')) &&
        (chance = rnd()) < (0.035 + (T[t0].tac.ment > 0 ? 0.012 * T[t0].tac.ment : 0)) * p.habits.runs * moment(p, ow) * (K.turns ? turnOf(p) : 1) * (1 + K.sharpRuns * stands(p)) * (p.q.ask ? (asks(p, 'forward') ? 2.2 : asks(p, 'behind') ? K.behindRuns : asks(p, 'hold') ? 0.1 : asks(p, 'short') ? 0.3 : 1) : 1)
      ) {
        p.run = K.mids && p.habits.gap && p.role === 'CM' ? 5.5 : 2.2;
        const now_ = K.secondLook ? moment(p, ow) * (K.turns ? turnOf(p) : 1) : 1;
        if (K.turns) leaves(p);
        if (K.secondLook) {
          // the same throw of the dice, without the instructions
          M_.looks[t0].runs++;
          if (chance >= 0.035 * habitsOf(undefined, p.q.traits, p.q.style, slotsOf(T[p.t].tac.formIn || T[p.t].tac.form)[p.slot]).runs * now_ * (1 + K.sharpRuns * stands(p)) || (p.role !== 'ST' && p.role !== 'WG' && p.role !== 'CM')) M_.looks[t0].yourRuns++;
        }
      }
      if (ow && p === ow) {
        const X = X_(p.t, p.x),
          Y = Y_(p.t, p.y),
          [z, zd] = near(p.x, p.y, other(p.t));
        let dx = 1,
          // past his man he makes for the goal
          dy = X > (fresh(p) ? K.freshFrom : 78) ? (34 - Y) / 22 : (34 - Y) / 90;
        if (duel && duel.by === p.i) {
          // he runs at his man and leans the wrong way first
          const z = P[duel.on],
            lean = duel.t < 0.5 && duel.move !== 1 ? -duel.side * 1.6 : duel.side * 0.8;
          p.nx = cl(z.x + (p.t ? -1 : 1) * 2, 4, PW - 4);
          p.ny = z.y + lean;
          p.nh = 0.8;
        } else if (M_.smother) {
          // round him: a touch to the side, and on
          const k = P[M_.smother.k],
            on = X_(p.t, k.x) > X - 0.3;
          p.nx = X_(p.t, X + (on ? 5 : 8));
          p.ny = cl(on ? k.y + M_.smother.side * 2.4 : p.y, 12, PH - 12);
          p.nh = 1;
        } else if (facing === p) {
          // straight at the goal, as fast as he can with the ball. He slows down to pick his spot, and does not look round
          const to = Math.max(1, hyp(PW - X, 34 - Y)),
            k = keeper(other(p.t));
          p.nx = X_(p.t, X + ((PW - X) / to) * 17);
          p.ny = Y_(p.t, Y + ((34 - Y) / to) * 17);
          if (PW - X < 6) p.ny = Y_(p.t, 34 + (Y - 34) * 0.5);
          p.nh = hyp(k.x - p.x, k.y - p.y) < 7 && k.stun <= 0 ? 0.96 : 1;
        } else if (freed && freed.by === p.i) {
          // around his man first, then into the space behind him
          const z = P[freed.on],
            level = X_(p.t, z.x) > X - 0.4;
          let gx = freed.x - p.x,
            gy = freed.y - p.y;
          if (level) {
            gx = z.x + (p.t ? -0.6 : 0.6) - p.x;
            gy = cl(z.y + freed.side * 1.7, 1, PH - 1) - p.y;
          }
          // far enough ahead that he does not slow down for it
          const far = 9 / Math.max(0.5, hyp(gx, gy));
          p.nx = cl(p.x + gx * far, 3, PW - 3);
          p.ny = cl(p.y + gy * far, 1, PH - 1);
          p.nh = 1;
        } else if (hold.by === p.i && hold.left > 0) {
          const z = P[hold.on];
          if (hold.kind === 'stand') {
            // nearly walking, straight at him, until there are two metres left
            const ZX = X_(p.t, z.x), d_ = hyp(ZX - X, Y_(p.t, z.y) - Y) || 1, on = d_ > 2 ? 1.25 : 0.55;
            p.nx = X_(p.t, X + (cl((ZX - X) / d_, 0.35, 1)) * on);
            p.ny = p.y + ((z.y - p.y) / d_) * on * 0.5;
          } else if (hold.kind === 'shield') {
            // his back to them, the ball on the far side
            let ax = 0, ay = 0;
            for (const q of outfield(other(p.t))) { const w = hyp(q.x - p.x, q.y - p.y); if (w < 5) { ax += (p.x - q.x) / (w * w + 0.3); ay += (p.y - q.y) / (w * w + 0.3); } }
            const n = hyp(ax, ay) || 1;
            p.nx = p.x + (ax / n) * 0.95;
            p.ny = cl(p.y + (ay / n) * 0.95, 1, PH - 1);
          } else {
            p.nx = X_(p.t, X - 7);
            p.ny = Y_(p.t, Y + (34 - Y) * 0.09);
          }
          p.nh = hold.kind === 'back' ? 0.62 : 0.8;
        } else if (p.role === 'GK') {
          p.nx = p.x;
          p.ny = p.y;
          p.nh = 0.3;
        } else if (pinned.left > 0 && pinned.by === p.i) {
          // his body between that man and the ball: a step away from him, back to where it came from
          const z = P[pinned.on], n = hyp(p.x - z.x, p.y - z.y) || 1;
          p.nx = p.x + ((p.x - z.x) / n) * 1.6;
          p.ny = cl(p.y + ((p.y - z.y) / n) * 1.6, 1, PH - 1);
          p.nh = 0.8;
        } else {
          const comes = inward.left > 0 && inward.by === p.i;
          if (comes && Math.abs(Y - 34) > 7) {
            // across the edge of the box, not straight at the goal line
            const s = Y > 34 ? 1 : -1,
              tx = Math.max(X + 3, Math.min(X + 9, 88)) - X,
              ty = 34 + s * 5 - Y,
              n = hyp(tx, ty);
            dx = tx / n;
            dy = ty / n;
          }
          if (zd < 5) {
            const ox = X_(p.t, z.x) - X,
              oy = Y_(p.t, z.y) - Y;
            if (ox > -1) {
              dy -= Math.sign(oy || 0.5) * (comes ? 0.6 : 1.1);
              dx -= 0.25;
            }
          }
          if (drive.left > 0 && drive.by === p.i) {
            drive.left -= DT;
            if (zd > 2 || X_(p.t, z.x) < X) dy = X > 97 ? (34 - Y) / 12 : (34 - Y) / 200;
          }
          if (Y < 3) dy += 0.6;
          if (Y > 65) dy -= 0.6;
          if (X > 100) dx = -0.2;
          const n = hyp(dx, dy) || 1,
            v = comes ? 0.84 : drive.left > 0 && drive.by === p.i ? 0.92 : X > 52 && through(p) ? K.breakaways : fresh(p) && K.freshPace && outAhead(p) > 3 ? K.freshPace : outAhead(p) > (K.mids && p.habits.carry ? 3.5 : 6) ? 0.88 : 0.66;
          // so far ahead that he keeps the pace he is meant to have
          const far = fresh(p) && K.freshPace && v > 0.7 ? 17 : 8;
          p.nx = X_(p.t, X + (dx / n) * far);
          p.ny = Y_(p.t, Y + (dy / n) * far);
          p.nh = v;
        }
        continue;
      }
      if (loose || ball.f) {
        const f = ball.f,
          tx = f ? f.x : ball.x + ball.vx * 0.5,
          ty = f ? f.y : ball.y + ball.vy * 0.5;
        if (K.keeps && p.role === 'GK' && f && coming[p.t].ball === f) {
          // on his way to it, or back on his line until it is over
          if (coming[p.t].goes) p.nx = tx, p.ny = ty, p.nh = 1;
          else {
            const far = hyp(X_(p.t, tx), ty - 34) || 1, X = cl(Math.min(X_(p.t, p.x), 2.2), 1, 3);
            p.nx = X_(p.t, X);
            p.ny = 34 + cl(((ty - 34) * X) / far, -2.4, 2.4);
            p.nh = 0.9;
          }
          continue;
        }
        if (K.rush && p.role === 'GK' && (loose || (f!.k !== 'shot' && f!.k !== 'cross' && (p.t !== P[f!.by].t || f!.k === 'clear'))) && claims(p, tx, ty, f ? f.T - f.t : 0)) {
          p.nx = tx;
          p.ny = ty;
          p.nh = 1;
          continue;
        }
        if (K.mids && p.habits.cuts && f && f.k === 'pass' && !f.hi && p.t !== P[f.by].t && p.stun <= 0) {
          const to = meets(p, f);
          if (to) {
            p.nx = to[0];
            p.ny = to[1];
            p.nh = 1;
            continue;
          }
        }
        if (f && f.to === p.i && (f.k === 'pass' || (f.k === 'cross' && !f.hi))) {
          p.nx = tx;
          p.ny = ty;
          p.nh = 1;
          continue;
        }
        if (
          (loose || f!.k !== 'shot') &&
          (p.t ? n1 : n0) === p &&
          (loose || f!.hi || f!.behind || (p.t !== P[f!.by].t && f!.T - f!.t < 1 && hyp(p.x - tx, p.y - ty) < K.reads + W.steal) || f!.k === 'clear' || f!.k === 'cross')
        ) {
          if (p.role !== 'GK' || X_(p.t, tx) < 14) {
            p.nx = tx;
            p.ny = ty;
            p.nh = 1;
            continue;
          }
        }
      }
      if (p === cut) {
        p.nx = cutX;
        p.ny = cutY;
        p.nh = 1;
        p.ah = undefined;
        continue;
      }
      if (p === ch || p === sc || (K.astray && p.t === dt_ ? (tickN + p.i) % (BX < 30 ? Math.ceil(looks(p) / 2) : looks(p)) === 0 : (tickN + p.i) % 2) || (facing && p.role === 'GK') || p.ah === undefined) {
        target(p, t0, p === ch && !!ow, p === sc && !!ow);
        p.ax = aim[0];
        p.ay = aim[1];
        p.ah = aim[2];
      }
      p.nx = p.ax;
      p.ny = p.ay;
      p.nh = p.ah!;
    }
    if (W.slip && ow && ch && ch.stun <= 0 && hyp(ch.x - ow.x, ch.y - ow.y) < 5) {
      // a defender who has to turn at speed loses his footing
      const v = hyp(ch.vx, ch.vy),
        gx = ch.nx - ch.x,
        gy = ch.ny - ch.y;
      if (v > 2 && (ch.vx * gx + ch.vy * gy) / (v * (hyp(gx, gy) || 1)) < 0.7 && rnd() < W.slip) {
        ch.stun = 1.4;
        log('slip', ch.t, 'fell', { who: ch.num, second: ow.num, from: at(ch) });
      }
    }
    for (const p of P)
      if (!p.off) {
        move(p, p.nx, p.ny, p.nh);
        if (p === ow) {
          p.x = cl(p.x, 0.5, PW - 0.5);
          p.y = cl(p.y, 0.5, PH - 0.5);
          ball.x = p.x + (p.t ? -0.6 : 0.6);
          ball.y = p.y + 0.2;
        } else {
          p.x = cl(p.x, -1, PW + 1);
          p.y = cl(p.y, -1, PH + 1);
        }
      } // everybody decides first, then everybody moves, or one team would always be a step behind
    if (inward.left > 0 && ((ball.own >= 0 && ball.own !== inward.by) || (inward.left -= DT) <= 0)) inward.left = 0;
    if (hold.by >= 0 && ball.own !== hold.by) hold.by = -1, hold.left = 0, hold.was = '';
    else if (hold.left > 0 && (hold.left -= DT) <= 0) hold.was = hold.kind;
    if (beat.left > 0 && ((ball.own >= 0 && ball.own !== beat.by) || (beat.left -= DT) <= 0)) beat.left = 0;
    if (freed && (freed.by !== ball.own || (freed.left -= DT) <= 0)) freed = null;
    if (ow) {
      if (facing === ow && !M_.smother) {
        const k = keeper(dt_);
        // he dives in when the ball is within reach and nothing has happened yet
        if (k.stun <= 0 && hyp(k.x - ow.x, k.y - ow.y) < 2.3 - k.habits.upright * 1.1 && X_(ow.t, k.x) > X_(ow.t, ow.x) - 0.2) goesDown(ow, k, K.keeps ? cl(0.1 - coolOf(k) * 0.004, 0, 0.2) : 0.1);
        // he makes up his mind at once: there is nobody to look for
        else think = Math.min(think, 0.5);
      }
      if (M_.smother) {
        if (smothers(ow)) {
          clock();
          return;
        }
      } else if (duel) {
        if (contest(ow)) {
          clock();
          return;
        }
      } else if (K.timing) {
        held += DT;
        if (tackT > 0) tackT -= DT;
        if (slide ? sliding(ow) : ch && ch.stun <= 0 && ow.role !== 'GK' && tackT <= 0 && goesIn(ch, ow)) {
          clock();
          return;
        }
      } else if (ch && hyp(ch.x - ow.x, ch.y - ow.y) < 1.7 && ch.stun <= 0 && ow.role !== 'GK') {
        tackT -= DT;
        if (tackT <= 0) {
          const near_ = X_(ch.t, ow.x) < 20 ? K.boxTackle + watched(ow) * 0.35 : 0; // near goal a defender blocks the way instead of diving in
          tackT = near_ ? 1.8 / (1 + near_ * 3) : 1.8;
          const a = eff(ch, 'def') * 0.8 + eff(ch, 'str') * 0.2 + boost(ch.t, 1) * 8,
            b = eff(ow, 'tec') * 0.75 + eff(ow, 'pac') * 0.15 + eff(ow, 'str') * 0.1,
            w = (facing === ow ? K.oneChase : 1) * cl(0.3 + near_ + (a - b) / K.tackleScale + (stance(ch) === 'hard' ? 0.045 : stance(ch) === 'feet' ? -0.025 : 0), 0.06, 0.7),
            r = rnd();
          M_.st[ch.t].tack++;
          const tackle = log('tackle', ch.t, r < w ? 'won' : 'lost', { who: ch.num, second: ow.num, from: at(ow), p: w, factors: { defending: a, dribbling: b, energy: ch.cond } });
          if (r < w) {
            rate(ch, 0.06 * K.smallPraise);
            if (X_(ch.t, ch.x) < 16 && rnd() < K.tackleCorner) K.realBall ? comesOff(ch) : corner(ow.t, ow.y);
            else if (rnd() < 0.6) give(ch);
            else {
              M_.knock = { i: ch.i };
              ball.own = -1;
              ball.lt = ch.t;
              ball.vx = gs(5);
              ball.vy = gs(5);
            }
          } else if (
            r >
            1 -
              (K.foulRate + (dTac.press === 2 ? 0.008 : 0) + (stance(ch) === 'hard' ? 0.03 : stance(ch) === 'feet' ? -0.016 : 0)) *
                (ch.yel ? K.bookedCare : 1) * mild(ch)
          ) {
            if (foul(ch, ow)) {
              tackle.outcome = 'foul';
              clock();
              return;
            }
          } else if (rnd() < 0.5) {
            ch.stun = 1;
            rate(ow, 0.03 * K.smallPraise);
          }
        }
      }
      // somebody closes him down: he looks for a pass before the tackle comes
      if (K.release && ch && think > 0.25 && knows(ow, ch) && hold.left <= 0 && !duel && !M_.smother && !freed && !fresh(ow) && facing !== ow && drive.left <= 0 && ow.role !== 'GK' && hyp(ch.x - ow.x, ch.y - ow.y) < 3 && rnd() < K.release * (dTac.press === 2 ? 0.4 : 1) * (0.4 + (K.scan ? effOf(ow, 66) : eff(ow, 'vis')) / 110)) think = 0.25;
      // the goal opens up in front of him: he sees it at once
      if (think > 0.25 && hold.left <= 0 && !duel && !M_.smother && !freed && facing !== ow && closeIn(ow) && sight(ow.t, X_(ow.t, ow.x), Y_(ow.t, ow.y), near(ow.x, ow.y, dt_)[1]) > 0.06) think = 0.25;
      if (ran && ball.own === ran.by) {
        ball.own = -1;
        ball.vx = ran.vx;
        ball.vy = ran.vy;
        springs = 0.25;
        ran = null;
      }
      if (ball.own >= 0) {
        think -= DT;
        if (think <= 0) {
          decide(P[ball.own]);
          if (ball.own >= 0 && think <= 0) think = 0.5;
        }
      }
    } else if (ball.f) {
      const f = ball.f;
      const u0 = f.t / f.T;
      f.t += DT;
      const u = Math.min(1, f.t / f.T);
      if (f.wx !== undefined) {
        f.x += f.wx * (u - u0);
        f.y += f.wy! * (u - u0);
      }
      const w = glide(f, u),
        px_ = ball.x,
        py_ = ball.y;
      ball.x = f.x0 + (f.x - f.x0) * w;
      ball.y = f.y0 + (f.y - f.y0) * w;
      ball.z = f.hi ? Math.sin(u * Math.PI) * Math.min(9, f.T * 4) : f.how === 'chip' ? Math.sin(u * Math.PI) * 3 + u * 0.6 : f.k === 'shot' ? Math.sin(u * 1.6) * 0.9 : 0;
      if (f.k === 'shot') {
        if (u >= 1) shotEnds(f);
      } else {
        // a man who knows the passer is already moving to meet it
        const between = K.understanding && f.k === 'pass' && f.to !== undefined && P[f.to].t === P[f.by].t ? K.understanding * bond(P[f.by], P[f.to]) : 0;
        // over the line is out, also on its way: nobody plays it on from there
        const over = K.realBall && !f.hi && u < 1 && ((ball.y < 0 && ball.y < py_) || (ball.y > PH && ball.y > py_) || (ball.x < 0 && ball.x < px_) || (ball.x > PW && ball.x > px_));
        if (over) outOfPlay();
        else if (!f.hi && f.t > 0.2)
          for (const p of P)
            if (!p.off && p.t !== P[f.by].t && p.stun <= 0) {
              let d = hyp(p.x - ball.x, p.y - ball.y);
              if (K.cutsOut && X_(p.t, p.x) < 21 && Math.abs(p.y - 34) < 21) {
                const lx = ball.x - px_, ly = ball.y - py_, on = cl(((p.x - px_) * lx + (p.y - py_) * ly) / (lx * lx + ly * ly || 1), 0, 1);
                d = Math.max(0, hyp(p.x - px_ - lx * on, p.y - py_ - ly * on) + 1 - K.cutsOut);
              }
              if (d < 1.5 && rnd() < (K.interception + eff(p, 'vis') * 0.0022 + (K.timing ? eff(p, 'def') + (sees(p) - 0.6) * 60 : eff(p, 'def')) * 0.0022) * (1.3 - d * 0.45) * (1 - between)) {
                rate(p, 0.03 * K.smallPraise);
                if (K.cutsOut && K.realBall && X_(p.t, p.x) < 13 && rnd() < 0.32) {
                  // at full stretch, facing his own goal: behind it goes
                  p.x += (ball.x - p.x) * 0.5;
                  p.y += (ball.y - p.y) * 0.5;
                  comesOff(p);
                  break;
                }
                give(p);
                break;
              }
            }
        if (ball.f === f && u >= 1) {
          if (ball.x < 0 || ball.x > PW || ball.y < 0 || ball.y > PH) outOfPlay();
          else if (f.hi) aerial(f);
          else {
            let sure = 0,
              came = 0;
            const q = f.to !== undefined ? P[f.to] : null,
              dq = q && !q.off ? hyp(q.x - ball.x, q.y - ball.y) : 99;
            if (f.k === 'cross' && f.to !== undefined && dq < 2.1 && strikes(q!)) {
              // struck first time, or missed
            } else if (K.atOnce && f.k === 'pass' && q && (K.decisive ? q.role !== 'GK' && worthIt(q) : q.role === 'ST') && dq < 1.8 && facing !== q && X_(q.t, ball.x) > 87 && Math.abs(ball.y - 34) < 12 && rnd() < cl(K.atOnce * (near(ball.x, ball.y, other(q.t))[1] < 2.5 ? 1 : 0.5) + q.habits.first, 0, 0.92) && strikes(q, false)) {
              // no touch to spare: he hits it as it comes
            } else if (K.receive && dq < 2.1 && q!.role !== 'GK') {
              receives(q!, dq, between);
            } else if (dq < 2.1 && ((sure = K.control + eff(q!, 'tec') * 0.0022 - W.touch * (1.5 - eff(q!, 'tec') / 100) - hasty(q!) + between * 0.15), (came = rnd()) < sure)) {
              if (K.grades) M_.touch = { i: q!.i, clean: touchGrade(sure, came) };
              completed(q!);
              give(q!);
            } else {
              ball.f = null;
              const s = 0.4 * W.pace;
              ball.vx *= s;
              ball.vy *= s;
            }
          }
        }
      }
    } else {
      if (K.realBall && Math.abs(ball.y - 34) < GY + 1 && ball.vx) {
        // a loose ball dies in front of an open goal, and does not trickle over the line without counting
        const room = ball.vx < 0 ? ball.x : PW - ball.x;
        if (room > 0 && room < 6) ball.vx = Math.sign(ball.vx) * Math.min(Math.abs(ball.vx), Math.max(0, room - 0.4) * 1.6);
      }
      ball.x += ball.vx * DT;
      ball.y += ball.vy * DT;
      ball.vx *= W.roll;
      ball.vy *= W.roll;
      if (ball.x < 0 || ball.x > PW || ball.y < 0 || ball.y > PH) outOfPlay();
      else if (springs > 0) springs -= DT;
      else {
        let b = null as Actor | null,
          bd = 1.5;
        for (const p of P)
          if (!p.off && p.stun <= 0) {
            const d = hyp(p.x - ball.x, p.y - ball.y) + rnd() * 0.5;
            if (d < bd) {
              bd = d;
              b = p;
            }
          }
        if (b) {
          const was = ball.lt;
          if (was === b.t && (assist >= 0 || passCredit)) completed(b);
          give(b);
        }
      }
    }
    clock();
  }
  /** A ball along the ground reaches him. How far it goes from his foot is his first touch, and with somebody on him his composure. A long way, and it is anybody's. */
  function receives(q: Actor, beside: number, between: number): void {
    if (flagOff(q)) return;
    offSet.clear();
    const [z, d] = near(q.x, q.y, other(q.t)), v = hyp(ball.f!.x - ball.f!.x0, ball.f!.y - ball.f!.y0) || 1,
      from: [number, number] = [(ball.f!.x0 - q.x) / v, (ball.f!.y0 - q.y) / v],
      skill = touching(q) - nerves(cool(q), cl(1.25 - d / 4, 0, 1)) - (W.touch * (1.5 - eff(q, 'tec') / 100) + hasty(q) - between * 0.15) * 90,
      // a ball played beside him is harder to take
      it = firstTouch(skill, gs(1), 1 + Math.max(0, beside - 0.6) * 0.3);
    M_.touch = { i: q.i, clean: touchName(it.off) };
    if (it.runs) {
      // away from his man if he can, but a poor touch goes anywhere
      const away = Math.atan2(q.y - z.y, q.x - z.x) + gs(cl(1.9 - (touching(q) - 50) * 0.03, 0.5, 2.2)), far = Math.min(it.off, 4.5);
      // he has it for a moment, and then it runs away from him
      ball.f = null;
      ball.own = q.i;
      ball.lt = q.t;
      ball.vx = ball.vy = ball.z = held = back.left = 0;
      think = 9;
      tackT = 1;
      ran = { by: q.i, vx: Math.cos(away) * far * 1.1, vy: Math.sin(away) * far * 1.1 };
      return;
    }
    completed(q);
    give(q, it);
    if (K.between && atBack(q, z, d, it.off, from)) return;
    // Half-turned he sees the pitch at once. For that he has to have looked, and the ball has to stay close. Otherwise he looks where it came from, and first has to turn.
    const open = M_.t - seeing.last[q.i]! < 3 && it.off < 1 && !(d < 2.4 && X_(q.t, z.x) > X_(q.t, q.x) && !seeing.knows(q.i, z.i, M_.t)), n = hyp(from[0], from[1]) || 1;
    Object.assign(back, { by: q.i, left: open || from[0] * (q.t ? -1 : 1) > 0.35 ? 0 : turning(touching(q)) * (0.7 + it.off * 0.35), x: from[0] / n, y: from[1] / n });
  }
  /** He takes it between their lines with his back to their goal and a man on him: round him, let it run past him, or first time to somebody who sees more. True when that settles it. */
  function atBack(q: Actor, z: Actor, d: number, off: number, from: [number, number]): boolean {
    const t = q.t, X = X_(t, q.x), Y = Y_(t, q.y), sg = t ? -1 : 1;
    M_.atBack = null;
    if (!z || (q.role !== 'CM' && q.role !== 'ST' && q.role !== 'WG') || X < 36 || X > 80 || Math.abs(Y - 34) > 23 || d > 3.2 || X_(t, z.x) < X - 0.4 || from[0] * sg > -0.15 || z.stun > 0) return false;
    let next = 9, last = true;
    for (const o of outfield(other(t))) if (o !== z && X_(t, o.x) > X) { next = Math.min(next, hyp(o.x - z.x, o.y - z.y)); if (X_(t, o.x) > X_(t, z.x) + 1 && Math.abs(o.y - z.y) < 18) last = false; }
    const end = attack[t].end, told = asks(q, 'simple') ? 'simple' : q.q.b,
      s: AtBack = { metres: d, off, knew: seeing.knows(q.i, z.i, M_.t), touch: touching(q), quick: q.s.pac + (q.q.own?.quick ?? 0), last, his: z.s.def + ((z.q.own?.tackle ?? 0) + (z.q.own?.read ?? 0)) / 2, next, likes: q.habits.spins,
        told: (told === 'simple' ? -0.25 : told === 'run' ? 0.12 : 0) + (end.patience - 1) * -0.08 + (last ? -0.25 : next > 6 ? 0.1 : 0) + (X < 48 ? -0.15 : 0) };
    const p_ = turnChance(s), runs = rnd() < letsRun(s, eyes(q)) * (0.7 + 0.6 * cl(q.habits.spins, 0, 1)) * (q.habits.spins < 0 ? 0.3 : 1);
    if (!runs && rnd() > turnWish(s)) {
      // back to somebody who can see the pitch, before that man gets a leg round him
      think = Math.min(think, Math.max(0.25, off * 0.4));
      Object.assign(back, { by: q.i, left: 1.4, x: from[0], y: from[1] });
      Object.assign(pinned, { by: q.i, on: z.i, left: 1.6 });
      M_.atBack = { i: q.i, on: z.i, how: 'gives' };
      return true;
    }
    const factors = { turn: 1, ...(runs && { through: 1 }), space: d, dribbling: s.touch, defending: s.his, pace: s.quick, energy: q.cond };
    if (rnd() < p_) {
      // away from the side that man is on
      const side = (q.y - z.y || rnd() - 0.5) > 0 ? 1 : -1;
      log('dribble', t, 'past', { who: q.num, second: z.num, opponent: z.num, from: at(q), p: p_, factors });
      z.stun = runs ? 0.9 : 0.7;
      freed = { by: q.i, on: z.i, side, x: cl(z.x + sg * 6, 5, PW - 5), y: cl(z.y + side * 2.6, 1.5, PH - 1.5), left: 1 };
      
      think = runs ? 0.7 : 0.95; tackT = 1; back.left = 0; pinned.left = 0;
      M_.atBack = { i: q.i, on: z.i, how: runs ? 'through' : 'turns' };
      return true;
    }
    // he may be near his man and still too far from the ball: then he can't be there first
    if (rnd() < cl(0.42 - (effOf(q, q.s.str) - effOf(z, z.s.str)) * K.shoulders * 0.02, 0.2, 0.65) && hyp(z.x - ball.x, z.y - ball.y) < REACH.first) {
      // that man is there first
      M_.st[z.t].tack++;
      log('dribble', t, 'lost', { who: q.num, second: z.num, opponent: z.num, from: at(q), p: p_, factors });
      log('tackle', z.t, 'won', { who: z.num, second: q.num, from: at(q), p: 1 - p_, factors: { defending: s.his, dribbling: s.touch, energy: z.cond } });
      const keeps = rnd() < keepsIt(z, 0.6);
      if (keeps) give(z);
      else { M_.knock = { i: z.i }; ball.own = -1; ball.lt = z.t; ball.vx = gs(4); ball.vy = gs(4); }
      if (K.grades) M_.tackled = { i: z.i, clean: tackleGrade(true, keeps) };
    } else {
      // no way through: he keeps it, and looks for somebody
      think = Math.max(think, 0.7);
      Object.assign(back, { by: q.i, left: 1.4, x: from[0], y: from[1] });
      Object.assign(pinned, { by: q.i, on: z.i, left: 1.8 });
    }
    M_.atBack = { i: q.i, on: z.i, how: 'held' };
    return true;
  }
  /** Is it worth hitting as it comes? From a poor spot he takes a touch instead, unless that is how he plays. */
  const worthIt = (q: Actor): boolean => sight(q.t, X_(q.t, ball.x), Y_(q.t, ball.y), near(ball.x, ball.y, other(q.t))[1]) > 0.05 - q.habits.first * 0.05;
  /** A ball along the ground in front of the goal is met first time. False when he is too far out for that. */
  function strikes(q: Actor, cross = true): boolean {
    if (flagOff(q)) return true;
    offSet.clear();
    const f = ball.f!,
      X = X_(q.t, ball.x),
      d = hyp(PW - X, ball.y - 34);
    if (d > 21 || X < 80) return false;
    if (rnd() > 0.72 + eff(q, 'tec') * 0.002 - W.touch) {
      // he does not get hold of it
      ball.f = null;
      ball.own = -1;
      ball.lt = q.t;
      ball.vx *= 0.4;
      ball.vy *= 0.4;
      q.stun = Math.max(q.stun, 0.4);
      return true;
    }
    const free = near(ball.x, ball.y, other(q.t))[1],
      off_ = hyp(q.x - ball.x, q.y - ball.y); // so far that he has to stretch for it
    completed(q);
    q.x += (ball.x - q.x) * 0.6;
    q.y += (ball.y - q.y) * 0.6;
    shoot(q, K.trueChance ? worthAt(q.t, ball.x, ball.y, free) * (1 - watched(q) * K.crampShot * 0.4) * (1 + K.sharpShot * stands(q)) : xgAt(X, ball.y) * openFrom(q.t, ball.x, ball.y) * K.firstTime * (0.6 + 0.4 * cl(free / 3, 0, 1)) * (1 - watched(q) * K.crampShot) * (1 + K.sharpShot * stands(q)), 0, undefined, cross ? (X_(q.t, f.x0) > X + 2 ? 'cut' : 'low') : undefined, off_ > 1.1 && d < 11 ? 'stretch' : 'first time');
    return true;
  }
  /** seconds in which a ball that has just come off the post is too quick for everybody */
  let springs = 0;
  function outOfPlay() {
    const t = ball.lt ?? 0,
      x = ball.x,
      y = ball.y;
    if (x < 0 || x > PW) {
      const end = x > PW ? 1 : 0,
        own = t === 1 ? end === 1 : end === 0;
      if (own) return corner(other(t), y);
      return setDead('goalk', other(t), end ? PW - 5.5 : 5.5, y < 34 ? 28 : 40, 4);
    }
    setDead('throw', other(t), cl(x, 1, PW - 1), y < 0 ? 0.3 : PH - 0.3, 2.6);
    M_.t += 15;
  }
  function walkOff(p: Actor) {
    if (p.y > -3) {
      p.y -= 2.2 * DT * 2;
      p.vx = 0;
    }
  }
  function clock() {
    const end = ENDS[M_.half - 1];
    if (M_.t < end + Math.min(900, 40 + added)) return;
    if ((ball.f && ball.f.k === 'shot') || (dead && (dead.k === 'pen' || dead.k === 'corner'))) return;
    if (adv) return;
    for (const b of books.splice(0)) punish(b.d, b.c, afterAdvantage(b.ruling, false));
    added = 0;
    if (M_.half % 2 || (o.knockout && M_.score[0] === M_.score[1])) {
      M_.brk = true;
      note('ht', 0, 0, ['Half-time.', 'Level after 90 minutes. There will be extra time.', 'Half-time in extra time.', 'Still level. Penalties will decide it.'][M_.half - 1], 1);
    } else {
      M_.over = true;
      note('ft', 0, 0, 'Full time.', 1);
    }
  }
  /* ----- what the outside world can do ----- */
  const api: MatchControls = {
    step,
    player: (i) => P[i],
    team: mates_,
    stopped: () => dead,
    second() {
      if (!M_.brk) return;
      M_.brk = false;
      M_.t = ENDS[M_.half - 1];
      M_.half++;
      added = 0;
      updateAdded();
      if (M_.half === 5) return shootout();
      // a quarter of an hour of rest, or a few minutes
      for (const p of P) p.cond = Math.min(100, p.cond + (M_.half === 2 ? 5 : M_.half === 3 ? 2 : 1));
      // a man sent off just before the break does not come out again to walk off
      if (K.realBall) for (const p of P) if (p.off && p.y > -4) p.y = -4;
      // both teams come out again and take their places. Nobody has to run back from where the first half ended.
      if (K.walkUp)
        for (const p of P)
          if (!p.off) {
            const [X, Y] = lineUp(p);
            p.x = X_(p.t, X);
            p.y = Y_(p.t, Y);
            p.vx = p.vy = p.run = p.stun = 0;
          }
      dead = null;
      kickoff(M_.half % 2 ? 0 : 1);
    },
    tactics(t, tac) {
      const was = { ...T[t].tac },
        slow = K.settle > 0;
      if (slow) moving[t].from = { ...dials[t] };
      Object.assign(T[t].tac, tac);
      version[t]++;
      log('tactics', t, 'changed');
      if (slow) moving[t].left = K.settle;
      else dials[t] = dialsOf(t);
      attack[t] = attackOf(T[t].tac, K);
      play[t].length = 0;
      chain[t] = null;
      const now = T[t].tac,
        moved = now.form !== was.form || (now.formIn ?? now.form) !== (was.formIn ?? was.form);
      if (moved && slow) moving[t].shape = K.settleShape;
      if (moved || tac.roles || tac.rolesIn || tac.duty || tac.dutyIn || tac.far || tac.near || tac.ideas)
        mates_(t).forEach((p, s) => {
          const old = p.sides;
          p.sides = facesOf(t, s, p.q);
          p.sides.forEach((f, k) => {
            const o = old[k];
            // a new place is reached bit by bit. One that has not changed carries on as it was.
            if (slow && (moved || o.was)) {
              f.was = moved ? [o.hu, o.hv] : o.was;
              f.hu = o.hu;
              f.hv = o.hv;
            }
          });
          wear(p);
        });
    },
    swap(t, a, b) {
      const p = P[t * 11 + a],
        q = P[t * 11 + b];
      P[t * 11 + a] = q;
      P[t * 11 + b] = p;
      for (const s of [a, b]) {
        const z = P[t * 11 + s];
        z.slot = s;
        z.i = t * 11 + s;
        z.sides = facesOf(t, s, z.q);
        wear(z);
      }
      if (ball.own === p.i) ball.own = q.i;
      else if (ball.own === q.i) ball.own = p.i;
    },
    // one more change in extra time
    canSub: (t) => M_.subs[t] < (M_.half > 2 ? 6 : 5) && !M_.pens,
    sub(t, slot, q) {
      const i = t * 11 + slot,
        p = P[i];
      if (!api.canSub(t) || p.off) return false;
      // he is booked before he goes
      if (adv?.d === p) played();
      for (const b of books.filter((z) => z.d === p)) {
        books.splice(books.indexOf(b), 1);
        punish(b.d, b.c, afterAdvantage(b.ruling, false));
      }
      if (p.off) return false;
      M_.subs[t]++;
      M_.gone.push(p);
      for (const z of mates_(t)) if (z !== p && !z.off && z.q.partner !== undefined) {
        if (z.q.partner === p.q.id) feel(z, -0.3, 'his partner went off');
        else if (z.q.partner === q.id) feel(z, 0.3, 'his partner came on');
      }
      const n = place(t, slot, q);
      n.cond = q.cond ?? 100;
      n.came = minute();
      M_.inj = M_.inj.filter((x) => x !== i);
      log('sub', t, p.hurt ? 'injury' : 'tactical', { who: q.num, second: p.num });
      note('sub', t, i, `${T[t].n} change: ${q.n} on, ${p.n} off.`);
      return true;
    },
    boost(t, a, d, c) {
      const b = T[t].boost;
      b[0] = cl(b[0] + a, -1.5, 1.5);
      b[1] = cl(b[1] + d, -1.5, 1.5);
      b[2] = cl(b[2] + c, -1.5, 1.5);
    },
    snap() {
      const a = new Float32Array(48);
      for (let i = 0; i < 22; i++) {
        a[i * 2] = P[i].x;
        a[i * 2 + 1] = P[i].y;
      }
      a[44] = ball.x;
      a[45] = ball.y;
      a[46] = ball.z;
      a[47] = M_.t;
      return a;
    },
  };
  Object.assign(M_, api);
  kickoff(0);
  return M_;
}
/* A whole match with nobody watching. Each side makes its own changes. */
export function playMatch(o: MatchSetup, K: Tunables = TUNED, hook?: (m: Match, minute: number) => void, bosses?: [((m: Match) => void) | undefined, ((m: Match) => void) | undefined]): Match {
  const m = createMatch(o, K);
  let n = 0;
  while (!m.over && n++ < 70000) {
    m.step();
    if (m.brk) {
      hook?.(m, m.minute());
      m.second();
    } else if (n % 240 === 0) {
      // a manager looks up once a minute. A team without one leaves changes to an assistant, every five.
      for (const t of [0, 1] as const) bosses?.[t]?.(m);
      if (n % 1200) continue;
      for (const t of [0, 1] as const) if (!bosses?.[t]) assistantSubs(m, t, (t ? o.away : o.home).bench || []);
      hook?.(m, m.minute());
    }
  }
  return m;
}
export function assistantSubs(m: Match, t: Side, subs: readonly SquadPlayer[]): void {
  // an assistant's idea of a sensible substitution
  if (m.minute() < 56 && !m.inj.some((i) => Math.floor(i / 11) === t)) return;
  const on = new Set([...m.team(t).map((p) => p.q), ...m.gone.map((p) => p.q)]),
    left = subs.filter((q) => !on.has(q));
  if (!left.length || !m.canSub(t)) return;
  const c = m
    .team(t)
    .filter((p) => !p.off && !p.came && (p.hurt || (p.role !== 'GK' && p.cond < 66)))
    .sort((a, b) => b.hurt - a.hurt || a.cond - b.cond)[0];
  if (!c || (!c.hurt && m.subs[t] >= 3 && m.minute() < 75)) return;
  const tac = m.T[t]!.tac,
    val = (q: SquadPlayer) => worthIn(q, tac, c.slot) * (0.72 + (0.28 * (q.cond ?? 100)) / 100),
    b = left.filter((q) => (q.pos === 'GK') === (c.role === 'GK')).sort((x, y) => val(y) - val(x))[0];
  if (b && (c.hurt || val(b) > worthIn(c.q, tac, c.slot) * (0.72 + (0.28 * c.cond) / 100) * 0.93)) m.sub(t, c.slot, b);
}
