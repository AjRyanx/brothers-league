/**
 * The match engine: twenty-two players and a ball on a 105 by 68 metre pitch, four times a second.
 * Ported from Harrow Bay's engine.js; test/parity.test.ts proves that HARROW_BAY settings give the same matches.
 * Side 0 always attacks to the right. Each side thinks in its own frame, where X runs from its own goal (0) to the other goal (105).
 * Short names inside: P actors, T teams, st statistics, eff effective skill, cl clamp, gs random error, pk random pick.
 */
import { placesOf, slotFit, worthIn } from './formations.ts';
import { habitsOf } from './roles.ts';
import { TUNED, type Tunables } from './tunables.ts';
import type { Action, Actor, Ask, Dead, EventKind, Face, Flight, Formation, Match, MatchControls, MatchRecord, MatchSetup, ShotResult, Side, Skill, SquadPlayer } from './types.ts';

export const PW = 105, PH = 68, DT = 0.25;
const GY = 3.66;
const other = (t: Side): Side => (t === 0 ? 1 : 0);
const hyp = (a: number, b: number) => Math.sqrt(a * a + b * b);
const cl = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** How dangerous it is to have the ball here */
const threat = (X: number, y: number) => {
  const d = hyp(PW - X, y - 34);
  return 0.004 + (X / PW) * 0.012 + 0.045 * Math.exp(-d / 26) + 0.34 * Math.exp(-d / 8.5);
};
/** The chance that a shot from here goes in, before anything else is counted */
const xgAt = (X: number, y: number) => {
  const dx = Math.max(0.5, PW - X),
    dy = Math.abs(y - 34),
    d = hyp(dx, dy);
  return 1 / (1 + Math.exp(-(0.22 - 0.2 * d - 1.15 * Math.atan2(Math.max(0, dy - 2), dx))));
};

export function createMatch(o: MatchSetup, K: Tunables = TUNED): Match {
  let sd = (o.seed || 1) | 0;
  const rnd = () => {
    sd = (sd + 0x6d2b79f5) | 0;
    let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gs = (s: number) => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73 * s,
    pk = <A>(a: readonly A[]): A => a[Math.floor(rnd() * a.length)];
  const M_ = {
    t: 0,
    half: 1,
    over: false,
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
    ball: { x: 52.5, y: 34, vx: 0, vy: 0, own: -1, last: 0, lt: undefined, f: null, z: 0 },
  } as unknown as Match;
  const T = M_.T,
    P = M_.P,
    ball = M_.ball;
  let dead = null as Dead | null,
    think = 0,
    tackT = 0,
    mark: number[] = new Array(22).fill(-1),
    tickN = 0,
    assist = -1,
    added = 0,
    counterT = 0;
  const eff = (p: Actor, k: Skill) => effOf(p, p.s[k]);
  const effOf = (p: Actor, v: number) => (50 + (v - 50) * K.skillSpread) * (0.72 + (0.28 * p.cond) / 100) * p.fit * p.mor;
  const usual: [number | undefined, number | undefined] = [undefined, undefined]; // average sharpness of each side, worked out again after a change
  /* ----- two formations: every player has a place, a role and a duty for each phase, and wears the ones that count now ----- */
  const phase: [0 | 1, 0 | 1] = [0, 0]; // 1 while the side has the ball
  function faceOf(t: Side, slot: number, q: SquadPlayer, withBall: boolean): Face {
    const tac = T[t].tac,
      form = (withBall && tac.formIn) || tac.form,
      roles = (withBall && tac.rolesIn) || tac.roles,
      duty = ((withBall && tac.dutyIn) || tac.duty)?.[slot] || 0,
      f = placesOf(form)[slot];
    // Defending is a centre-back's normal job, so a Defend duty does not pull him out of line with the others
    return { role: f[0], hu: f[1], hv: f[2], to: [f[1], f[2]], fit: slotFit(q, form, slot), duty: roles && f[0] === 'DC' ? Math.max(0, duty) : duty, habits: habitsOf(roles?.[slot], q.traits) };
  }
  function facesOf(t: Side, slot: number, q: SquadPlayer): [Face, Face] {
    const tac = T[t].tac,
      out = faceOf(t, slot, q, false);
    return [out, tac.formIn || tac.rolesIn || tac.dutyIn ? faceOf(t, slot, q, true) : out];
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
    tm.xi.forEach((q, s) => place(t, s, q));
  });
  /* ----- settings that take time to settle after a change ----- */
  type Dials = { ment: number; line: number; width: number; compact: number };
  const dialsOf = (t: Side): Dials => ({ ment: T[t].tac.ment, line: T[t].tac.line, width: T[t].tac.width ?? 1, compact: T[t].tac.compact ?? 1 });
  const dials: [Dials, Dials] = [dialsOf(0), dialsOf(1)],
    moving: [{ from: Dials; left: number; shape: number; dip: number }, { from: Dials; left: number; shape: number; dip: number }] = [
      { from: dialsOf(0), left: 0, shape: 0, dip: 0 },
      { from: dialsOf(1), left: 0, shape: 0, dip: 0 },
    ];
  let clockWas = 0,
    setPlay = { t: 0 as Side, left: 0 }; // the seconds after a set piece, for telling where goals come from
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
      for (const k of ['ment', 'line', 'width', 'compact'] as const) dials[t][k] = to[k] + (m.from[k] - to[k]) * u;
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
  /** a low block: the old switch, or a tight team with a deep line */
  const isLow = (t: Side) => !!T[t].tac.low || (T[t].tac.compact === 2 && T[t].tac.line === 0);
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
  const asks = (p: Actor, a: Ask) => !!p.q.ask && p.q.ask.includes(a);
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
  function log(action: Action, team: Side, outcome: string, more: Partial<MatchRecord> = {}): MatchRecord {
    const e: MatchRecord = { seq: M_.rec.length, s: M_.t, half: M_.half, spell: spells, team, action, outcome, tac: version[team], ...more };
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
    M_.st[p.t].ok++;
    closePass('complete', p);
  };
  const boost = (t: Side, k: 0 | 1 | 2) => T[t].boost[k]; // attack, defence, calm. Set by talks and shouts, and they fade
  const note = (k: EventKind, t: Side, i: number, x: string, big: boolean | number = 0) => {
    M_.ev.push({ m: minute(), k, t, i, n: P[i] ? P[i].n : '', x, big: big ? 1 : 0, s: [M_.score[0], M_.score[1]] });
  };
  const minute = (M_.minute = () => {
    const m = Math.floor(M_.t / 60) + 1;
    return M_.half === 1 ? Math.min(45, m) : Math.min(90, m);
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
  function setDead(k: Dead['k'], t: Side, x: number, y: number, wait: number): void {
    closePass(k === 'goalk' || k === 'throw' || k === 'corner' ? 'out' : 'stopped');
    dead = { k, t, x, y, w: wait, n: 0 };
    log('restart', t, k, { from: at({ x, y }) });
    ball.own = -1;
    ball.f = null;
    ball.vx = ball.vy = 0;
    ball.x = x;
    ball.y = y;
    ball.z = 0;
    ball.last = t;
  }
  function kickoff(t: Side) {
    setDead('kick', t, 52.5, 34, 3);
  }
  function give(p: Actor) {
    if (ball.own !== p.i) {
      if (P[ball.last] === undefined || ball.lt !== p.t) {
        counterT = 5;
        assist = -1;
      }
    }
    if (openPass) closePass(openPass.team === p.t ? 'won' : 'intercepted', p);
    ball.own = p.i;
    ball.f = null;
    ball.lt = p.t;
    ball.vx = ball.vy = 0;
    ball.z = 0;
    const d = near(p.x, p.y, other(p.t))[1];
    think = (d < 3 ? 0.7 : d < 7 ? 1.9 : 3.3) + rnd() * 1.4;
    const tempo = T[p.t].tac.tempo;
    if (tempo !== undefined) think *= [1.3, 1, 0.75][tempo];
    if (T[p.t].tac.win === 'keep' && counterT === 5) think *= 1.3;
    tackT = 0.9;
  }
  function fly(p: Actor, x: number, y: number, sp: number, o2: Partial<Flight> & Pick<Flight, 'k'>): void {
    const d = hyp(x - ball.x, y - ball.y);
    ball.own = -1;
    ball.f = { x0: ball.x, y0: ball.y, x, y, T: Math.max(0.25, d / sp), t: 0, by: p.i, ...o2 };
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
  const topSpeed = (p: Actor) => (5.5 + (50 + (p.s.pac - 50) * K.speedSpread) * 0.029) * (0.78 + (0.22 * p.cond) / 100);
  function decide(p: Actor): void {
    const t = p.t,
      tac = T[t].tac,
      X = X_(t, p.x),
      Y = Y_(t, p.y),
      [, od] = near(p.x, p.y, other(t)),
      vis = eff(p, 'vis') * (0.76 + famOf(t) / 265) + boost(t, 2) * 12,
      pas = eff(p, 'pas'),
      press_ = cl(1.25 - od / 5, 0, 1);
    if (p.role === 'GK') {
      const c = mates_(t).filter((q) => !q.off && q !== p && near(q.x, q.y, other(t))[1] > 7 && X_(t, q.x) < 48);
      if (c.length && rnd() < [0.85, 0.62, 0.3][tac.pass]) return pass(p, pk(c), pas, 0, false);
      return pass(
        p,
        pk(
          outfield(t)
            .filter((q) => X_(t, q.x) > 35)
            .concat(outfield(t).slice(-2)),
        ),
        pas * 0.9,
        0,
        true,
      );
    }
    // through on goal: nothing to think about until he is close enough to finish
    if (X > 52 && PW - X > 13 && through(p)) {
      think = 0.3;
      return;
    }
    let best: () => void = () => {},
      bu = -1e9;
    const add = (u: number, f: () => void) => {
      u += gs(0.0035 + (100 - vis) * 0.00011);
      if (u > bu) {
        bu = u;
        best = f;
      }
    };
    const g = xgAt(X, Y) * (1 - press_ * 0.45) * (0.45 + 0.55 * lane(p, t ? 0 : PW, 34)) * openAt(p) * (K.rangeBoost && PW - X > 14 ? 1 + K.rangeBoost * cl((PW - X - 14) / 6, 0, 1) : 1) * (1 - watched(p) * K.crampShot) * (1 + K.sharpShot * stands(p));
    const told = asks(p, 'shoot more') ? 'shoot' : asks(p, 'simple') ? 'simple' : p.q.b,
      hab = p.habits;
    if (X > (told === 'shoot' ? 70 : 74) && Math.abs(Y - 34) < 24)
      add(
        g * 0.8 + (told === 'shoot' ? 0.006 : told === 'simple' ? -0.003 : 0) + (asks(p, 'shoot less') ? -0.009 : 0) + hab.shoot + (tac.cor === 'edge' && setPlay.left > 0 && setPlay.t === t && X < 91 ? 0.04 : 0) + tac.ment * 0.0015 - (g < 0.06 ? K.longShotReluctance : K.shotReluctance),
        // with only the keeper to beat he is as patient as ever, but finishes better
        () => shoot(p, K.alone && onlyKeeper(p) ? Math.min(0.6, g * (1 + K.alone)) : g, 0),
      );
    const line = offLine(t),
      fwd = counterT > 0 && counters(t) ? K.breakDrive : 1,
      ambition = hab.forward + (asks(p, 'risk') ? 0.02 : 0),
      safe = hab.simple + (counterT > 0 && tac.win === 'keep' ? 0.0015 : 0),
      lossT = threat(PW - X, PH - Y);
    for (const q of mates_(t)) {
      if (q === p || q.off) continue;
      const lead = 0.5 + hyp(q.x - p.x, q.y - p.y) / 34,
        qx = cl(q.x + q.vx * lead, 1, PW - 1),
        qy = cl(q.y + q.vy * lead, 1, PH - 1),
        d = hyp(qx - p.x, qy - p.y);
      if (d < 4 || d > 52) continue;
      const QX = X_(t, qx),
        QY = Y_(t, qy),
        offs = X_(t, q.x) > line + 0.5 && X_(t, q.x) > PW / 2;
      if (offs && rnd() < K.seesOffside + vis / 260) continue;
      const long = d > 27,
        o1 = near(qx, qy, other(t))[1],
        ln = long ? 0.55 + 0.45 * lane(p, qx, qy) : lane(p, qx, qy);
      const free = K.crowd && QX > 80 ? 1 / (1 + K.crowd * Math.max(0, crowdAt(qx, qy, other(t)) - 1)) : 1;
      const pair = bond(p, q),
        ok = free * (QX > 72 ? (1 - watched(q)) * (1 + K.sharpFind * stands(q)) : 1) * cl(
          (1 + K.understanding * 0.25 * pair) *
          (0.985 - d * (0.0125 - pas * 0.000085)) *
            ln *
            (o1 < 1.5 ? 0.62 : o1 < 3.5 ? 0.84 : 1) *
            (1 - press_ * 0.16) *
            (long ? 0.78 : 1),
          0.04,
          0.97,
        ),
        v = threat(QX, QY) * (1 + K.understanding * pair),
        prog = (QX - X) / 100;
      let u =
        ok * v -
        (1 - ok) * (lossT * 0.55 + 0.006) +
        prog * [0.009, 0.019, 0.035][tac.pass] * fwd * ok +
        tac.ment * prog * 0.003 +
        ambition * prog * (asks(p, 'risk') ? 1 : ok);
      if (tac.pass === 0 && d < 20) u += 0.0055 * ok;
      if (told === 'simple' && d < 18) u += 0.004 * ok;
      if (safe && d < 18) u += safe * ok;
      if (tac.pass === 2 && d < 10) u -= 0.002;
      if (q.role === 'GK') u -= 0.006;
      if (q.i === p.from) u -= 0.002;
      add(u, () => pass(p, q, pas, press_, long, qx, qy, offs, { p: ok, factors: { pressure: press_, distance: d, lane: ln, marked: o1, passing: pas, energy: p.cond, familiarity: famOf(t) } }));
    }
    if (K.throughBalls && X > 18)
      for (const q of mates_(t)) {
        // into the space behind the line, for a runner who can win the race
        if (q === p || q.off || (q.role !== 'ST' && q.role !== 'WG' && q.run <= 0)) continue;
        const from = X_(t, q.x);
        if (from > line + 0.3 || line - from > 9 || line > 80) continue;
        if (rnd() > (1 + K.understanding * 1.5 * bond(p, q) + K.sharpFind * stands(q)) * K.throughBalls * cl((PW - line - K.spaceFrom) / 10, 0, 3) * (0.4 + vis / 100) * (counterT > 0 && counters(t) ? K.breakBonus : 1)) continue; // he has to see it
        const TX = Math.min(PW - 11, line + 6 + (PW - line) * 0.22),
          TY = Y_(t, q.y) + (34 - Y_(t, q.y)) * 0.3,
          tx = X_(t, TX),
          ty = Y_(t, TY),
          d = hyp(tx - p.x, ty - p.y);
        if (d < 12 || d > 50) continue;
        const time = (z: Actor, late: number) => hyp(z.x - tx, z.y - ty) / topSpeed(z) + late;
        let rival = 99;
        for (const z of mates_(other(t))) if (!z.off) rival = Math.min(rival, time(z, z.role === 'GK' ? 0.9 : 0.55));
        const race = cl(0.5 + (rival - time(q, q.run > 0 ? 0 : 0.3)) * 0.4, 0.02, 0.95),
          ok = race * cl(1.02 - d * (0.0165 - pas * 0.00011), 0.1, 0.95) * (1 - press_ * 0.3) * (0.6 + 0.4 * lane(p, tx, ty));
        const u = ok * threat(TX, TY) - (1 - ok) * (lossT * 0.4 + 0.005) + ambition * 0.15 + (counterT > 0 && counters(t) ? 0.004 : 0) + (tac.pass - 1) * 0.002;
        add(u, () => {
          q.run = Math.max(q.run, 2.5);
          pass(p, q, pas, press_, d > 27, tx, ty, false, { p: ok, factors: { through: 1, race, pressure: press_, distance: d, passing: pas, energy: p.cond, familiarity: famOf(t) } });
          if (ball.f) ball.f.behind = true;
        });
      }
    const ahead = outAhead(p),
      tec = eff(p, 'tec') + p.s.pac * 0.25;
    add(
      threat(Math.min(102, X + Math.min(9, ahead)), Y + (34 - Y) * 0.12) *
        cl(0.55 + (tec - 60) / 160 + (ahead - 4) * 0.05, 0.2, 0.97) -
        (ahead < 3 ? 0.006 : 0) -
        (ahead < 4 && X > 82 ? K.dribbleCare : 0) -
        lossT * (ahead < 4 ? 0.3 : 0.08) +
        0.0008 +
        (told === 'run' ? 0.005 : told === 'simple' ? -0.003 : 0) +
        hab.dribble,
      () => {
        log('dribble', t, 'kept', { who: p.num, from: at(p), factors: { space: ahead, dribbling: tec, energy: p.cond } });
        think = 0.7 + rnd() * 0.5;
      },
    );
    if (X > 76 && Math.abs(Y - 34) > 13) {
      const n = inBox(t);
      const cro = p.q.cro === undefined ? pas : effOf(p, p.q.cro);
      if (n)
        add(0.004 - K.crossCare + hab.cross + n * 0.0045 + (cro - 50) * 0.0001 - press_ * 0.003 + (tac.pass === 2 ? 0.003 : 0), () => {
          M_.st[t].pas++;
          openPass = log('cross', t, 'open', { who: p.num, from: at(p), factors: { pressure: press_, inBox: n, crossing: cro } });
          assist = p.i;
          const r = rnd();
          if (press_ > 0.5 && r < K.crossCorner) {
            M_.t += 2;
            return corner(t, p.y);
          }
          fly(p, X_(t, PW - 5 - rnd() * 9), 34 + gs(p.q.cro === undefined ? 5.5 : 5.5 * (1 - (cro - 50) * 0.008)), 18, { k: 'cross', hi: 1 });
        });
    }
    if (X < 24 && press_ > 0.4)
      add(-0.004 + press_ * 0.004 + (tac.pass - 1) * 0.003, () => {
        const x = X_(t, cl(X + 38 + rnd() * 18, 0, PW)),
          y = cl(p.y + gs(13), -3, PH + 3);
        log('clear', t, 'away', { who: p.num, from: at(p), to: at({ x, y }), factors: { pressure: press_ } });
        fly(p, x, y, 19, { k: 'clear', hi: 1 });
      });
    best();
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
    if (!K.realBodies) return open(other(p.t));
    const X = X_(p.t, p.x);
    let n = 0;
    for (let i = other(p.t) * 11, e = i + 11; i < e; i++) {
      const z = P[i];
      if (z.off || z.role === 'GK') continue;
      const u = (X_(p.t, z.x) - X) / Math.max(1, PW - X);
      if (u < 0.02 || u > 1) continue;
      const gap = Math.abs(z.y - (p.y + (34 - p.y) * u)),
        reach = 1.6 + 3 * u;
      if (gap < reach) n += 1 - (0.5 * gap) / reach;
    }
    return K.openness * Math.exp(-K.bodyBlock * (n - 1.2));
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
  /** defenders within four metres of a spot */
  function crowdAt(x: number, y: number, t: Side): number {
    let n = 0;
    for (const z of outfield(t)) if (hyp(z.x - x, z.y - y) < 4) n++;
    return n;
  }
  /** defenders notice a man who keeps getting chances: 0 after a shot or two, more with every one after that */
  const tries = new Map<Actor, number>();
  const watched = (p: Actor): number => (K.attention ? cl(((tries.get(p) ?? 0) + (p.q.known ?? 0) - 1.5) * K.attention, 0, 0.75) : 0);
  /** playing fast costs clean first touches, most of all for players with poor technique. Playing slowly saves a few. */
  const hasty = (p: Actor): number => (T[p.t].tac.tempo === 2 ? 0.035 + (100 - eff(p, 'tec')) * 0.0007 : T[p.t].tac.tempo === 0 ? -0.01 : 0);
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
  function pass(p: Actor, q: Actor, pas: number, pr: number, long: boolean, qx?: number, qy?: number, offs = false, why: Pick<MatchRecord, 'p' | 'factors'> = {}): void {
    if (qx === undefined || qy === undefined) {
      qx = q.x + q.vx * 0.8;
      qy = q.y + q.vy * 0.8;
    }
    const d = hyp(qx - p.x, qy - p.y),
      e = d * (0.018 + (100 - pas) * 0.00085) * (1 + pr * K.pressError) * (1 - K.understanding * bond(p, q)) * (long ? 1.35 : 1) * K.passError;
    M_.st[p.t].pas++;
    openPass = log('pass', p.t, 'open', { who: p.num, second: q.num, opponent: near(p.x, p.y, other(p.t))[0].num, from: at(p), to: at({ x: qx, y: qy }), ...why });
    q.from = p.i;
    assist = p.i;
    if (offs) {
      M_.st[p.t].off++;
      closePass('offside');
      if (rnd() < 0.3) note('off', p.t, q.i, pk([`${q.n} is flagged offside.`, `The flag goes up against ${q.n}.`]));
      return setDead('free', other(p.t), cl(q.x, 1, PW - 1), cl(q.y, 1, PH - 1), 4);
    }
    fly(p, qx + gs(e), qy + gs(e), long ? 20 : 13 + d * 0.22, { k: 'pass', to: q.i, hi: long ? 1 : 0 });
  }
  function shoot(p: Actor, g: number, kind: 0 | 1 | 2 | 3): void {
    // kind: 0 open play, 1 header, 2 penalty, 3 free kick
    const t = p.t,
      k = keeper(other(t)),
      sho = eff(p, 'sho'),
      kp = k.role === 'GK' ? eff(k, 'kee') : 12,
      X = X_(t, p.x),
      d = hyp(PW - X, p.y - 34),
      s = M_.st[t],
      // one against one it is the keeper who decides: a good one makes himself big and gets a hand to it
      clear = K.aloneTarget && kind === 0 && onlyKeeper(p) ? Math.max(0.05, K.aloneTarget + (kp - 52) / 260) : 0;
    s.sh++;
    tries.set(p, (tries.get(p) ?? 0) + 1);
    let q =
      kind === 2
        ? 0.76 + (sho - 50) / 420 - (kp - 50) / 420
        : cl(g * (1 + (sho - 52) / K.finishingScale - ((kp - 52) / K.keepingScale) * (clear ? 1.6 : 1)) * (1 + boost(t, 0) * 0.12), 0.004, 0.86);
    s.xg += kind === 2 ? 0.76 : g;
    const blk =
        kind === 2
          ? 0
          : cl((1.9 - Math.min(1.9, near(p.x + (t ? -1.5 : 1.5), p.y, other(t))[1])) * 0.22 + (d > 18 ? 0.12 : 0.04), 0, 0.42),
      r = rnd();
    let res: ShotResult,
      gy = 34 + (rnd() < 0.5 ? -1 : 1) * (1 + rnd() * 2.3);
    if (r < q) res = 'goal';
    else if (r < q + (1 - q) * blk) res = 'block';
    else if (r < q + (1 - q) * (blk + (1 - blk) * cl(K.onTarget + (sho - 50) / 260 + clear, 0.2, clear ? 0.85 : 0.62))) res = 'save';
    else {
      res = rnd() < 0.06 ? 'post' : 'wide';
      gy = res === 'post' ? 34 + (rnd() < 0.5 ? -GY : GY) : 34 + (rnd() < 0.5 ? -1 : 1) * (GY + (clear ? 0.5 : 0.8) + rnd() * (clear ? 1.6 : 5));
    }
    if (res === 'goal' || res === 'save') s.on++;
    const gx = t ? 0 : PW,
      bl = res === 'block' ? 0.25 : 1;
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
      factors: { kind, set: kind >= 2 || (setPlay.left > 0 && setPlay.t === t) ? 1 : 0, distance: d, blocked: blk, shooting: sho, keeper: kp, energy: p.cond },
    });
    fly(p, p.x + (gx - p.x) * bl, p.y + (gy - p.y) * bl, kind === 1 ? 17 : 25, {
      k: 'shot',
      res,
      kind,
      q,
      as: assist,
      gy,
      hi: res === 'wide' && rnd() < 0.5 ? 1 : 0,
      alone: clear > 0,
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
                  `Goal! ${p.n} heads it in${as ? ` from ${as.n}’s cross` : ''}.`,
                  `Goal! ${p.n} rises highest and buries it.`,
                ])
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
      const r = rnd();
      if (r < 0.62) {
        ball.x = k.x;
        ball.y = k.y;
        give(k);
        think = 1.6;
      } else if (r < K.saveCorner) corner(t, ball.y);
      else {
        ball.f = null;
        ball.own = -1;
        ball.vx = (t ? 1 : -1) * (3 + rnd() * 5);
        ball.vy = gs(5);
        ball.lt = other(t);
      }
      return;
    }
    if (f.res === 'block') {
      const r = rnd();
      note('block', t, p.i, `${p.n}’s shot is blocked.`);
      if (r < K.blockCorner) return corner(t, p.y);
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
      return;
    }
    setDead('goalk', other(t), t ? 5.5 : PW - 5.5, 34 + (f.gy! > 34 ? 6 : -6), 4.5);
    M_.t += 18;
  }
  function corner(t: Side, y: number): void {
    M_.st[t].cor++;
    setDead('corner', t, t ? 0.5 : PW - 0.5, y < 34 ? 0.5 : PH - 0.5, 6);
    M_.t += 20;
  }
  const FOULS = ['late', 'clumsy', 'cynical'];
  function foul(d: Actor, c: Actor) {
    // defender, carrier
    const X = X_(c.t, c.x),
      Y = c.y,
      pen = X > PW - 16.5 && Math.abs(Y - 34) < 20.2;
    if (pen && rnd() < K.boxCaution) return false;
    M_.st[d.t].foul++;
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
    q.x = D.x;
    q.y = D.y;
    dead = null;
    ball.x = D.x;
    ball.y = D.y;
    ball.lt = t;
    ball.own = q.i;
    assist = -1;
    counterT = 0;
    if (k === 'pen') return shoot(q, 0.76, 2);
    const X = X_(t, D.x),
      d = hyp(PW - X, D.y - 34);
    const direct = T[t].tac.directFree;
    if (k === 'free' && d < 27 && Math.abs(D.y - 34) < 16 && (direct ? direct === 'shoot' && rnd() < 0.85 : rnd() < 0.6)) {
      setPlay = { t, left: 1 };
      return shoot(q, 0.062 + (27 - d) * 0.002, 3);
    }
    if (k === 'corner' || (k === 'free' && X > 72)) {
      assist = q.i;
      setPlay = { t, left: 9 };
      const T_ = T[t].tac,
        cor = k === 'corner' ? T_.cor || 'mid' : direct === 'layoff' && d < 27 ? 'short' : T_.wideFree || 'mid',
        sp = T_.sp ?? 40,
        play = log('set piece', t, cor, { who: q.num, from: at(q) });
      if (cor === 'short') {
        const z = outfield(t)
          .filter((p) => p !== q)
          .sort((a, b) => hyp(a.x - q.x, a.y - q.y) - hyp(b.x - q.x, b.y - q.y))[0];
        if (k === 'corner') {
          z.x = X_(t, 92);
          z.y = q.y < 34 ? 10 : 58;
        }
        play.to = at(z);
        return pass(q, z, 80, 0, false);
      }
      if (cor === 'edge') {
        const z = edgeMan(t, q);
        play.to = at(z);
        return fly(q, z.x + gs(1.5), z.y + gs(1.5), 21, { k: 'pass', to: z.i, hi: 1 });
      }
      const crowd = cor === 'keeper',
        x = X_(t, crowd ? PW - 2.5 - rnd() * 3.5 : PW - 4 - rnd() * 8),
        y = 34 + (cor === 'mid' || crowd ? 0 : (q.y < 34 ? -1 : 1) * (cor === 'near' ? 5 : -5)) + gs((crowd ? 4 : 6.5) - sp * 0.035);
      play.to = at({ x, y });
      return fly(q, x, y, 19, { k: 'cross', hi: 1, sp, crowd });
    }
    if (k === 'goalk') return decide(q);
    const c = mates_(t)
      .filter((z) => !z.off && z !== q && z.role !== 'GK')
      .sort((a, b) => hyp(a.x - D.x, a.y - D.y) - hyp(b.x - D.x, b.y - D.y))
      .slice(0, 4)
      .sort((a, b) => near(b.x, b.y, other(t))[1] - near(a.x, a.y, other(t))[1]);
    pass(q, c[rnd() < 0.75 ? 0 : 1], eff(q, 'pas') + 12, 0, false);
  }
  function aerial(f: Flight): void {
    // a high ball comes down, and people jump for it
    const A: [Actor, number][] = [],
      R_ = f.k === 'cross' ? 4.2 : 3.2;
    for (const p of P)
      if (!p.off) {
        const d = hyp(p.x - ball.x, p.y - ball.y),
          gk = p.role === 'GK';
        if (d < (gk ? 4.5 : R_))
          A.push([
            p,
            (gk
              ? eff(p, 'kee') + (f.crowd ? 12 : 22)
              : eff(p, 'str') * 0.7 + eff(p, p.t === P[f.by].t ? 'sho' : 'def') * 0.3 + (f.to === p.i ? 10 : 0)) -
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
    w.x += (ball.x - w.x) * 0.6;
    w.y += (ball.y - w.y) * 0.6;
    if (w.t === by.t && f.k === 'pass') completed(w);
    if (w.t !== by.t) closePass('intercepted', w);
    if (w.role === 'GK') {
      give(w);
      think = 1.4;
      return;
    }
    if (w.t === by.t && X > PW - 15 && Math.abs(ball.y - 34) < 13) {
      assist = by.i;
      const g =
        xgAt(X, ball.y) * (0.42 + (f.sp !== undefined ? (f.sp - 40) * 0.0034 : 0)) * (A.length > 2 ? 0.8 : 1) * openAt(w) * K.headerFactor;
      return shoot(w, g, 1);
    }
    if (w.t !== by.t && X < 24) {
      rate(w, 0.05 * K.smallPraise);
      if (X < 14 && rnd() < 0.3) return corner(by.t, ball.y);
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
  let front = -1; // the centre-back standing in front of a lone striker
  function marks() {
    // who picks up whom, worked out once a second
    mark.fill(-1);
    const t = other(poss()),
      own: [Actor, Actor][] = [];
    for (const p of outfield(t))
      for (const a of p.q.ask ?? [])
        if (typeof a === 'object') {
          const him = mates_(other(t)).find((z) => z.num === a.mark && !z.off);
          if (him) own.push([p, him]);
        }
    for (const [p, him] of own) mark[p.i] = him.i;
    // a high press picks up men in the other half too, so the player on the ball has nobody easy to find
    const hunt = K.pressMarks > 0 && (T[t].tac.press === 2 || (counterT > 0 && T[t].tac.lose === 'press'));
    if (X_(t, ball.x) > (hunt ? 106 : 52)) return;
    const reach = hunt && X_(t, ball.x) > 52 ? 95 : 46;
    const att = outfield(other(t))
        .filter((p) => p.i !== ball.own && X_(t, p.x) < reach && !own.some((o) => o[1] === p))
        .sort((a, b) => X_(t, a.x) - X_(t, b.x)),
      free_ = outfield(t).filter((p) => p.role !== 'ST' && !own.some((o) => o[0] === p));
    // two centre-backs share a lone striker: one stays between him and the goal, the other between him and the ball
    front = -1;
    if (K.doubleTeam && X_(t, ball.x) < K.doubleTeam) {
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
    for (const a of att) {
      let b = -1,
        bd = 13;
      free_.forEach((p, i) => {
        const d = hyp(p.x - a.x, p.y - a.y) + (p.role === 'CM' || p.role === 'WG' ? 2 : 0);
        if (d < bd) {
          bd = d;
          b = i;
        }
      });
      if (b >= 0) {
        mark[free_[b].i] = a.i;
        free_.splice(b, 1);
      }
    }
  }
  const poss = (): Side =>
    dead ? dead.t : ball.own >= 0 ? P[ball.own].t : ball.f && ball.f.k !== 'clear' ? P[ball.f.by].t : ball.lt || 0;
  const aim: [number, number, number] = [0, 0, 0];
  function target(p: Actor, t0: Side, chase: boolean, sec: boolean): void {
    // where somebody wants to be, in real coordinates, and how badly
    const t = p.t,
      tac = T[t].tac,
      bx = X_(t, ball.x),
      by = Y_(t, ball.y),
      mine = t0 === t,
      dial = dials[t],
      hab = p.habits,
      low = isLow(t),
      b105 = p.hu * PW;
    let X,
      Y,
      hurry = 0.62;
    if (p.role === 'GK') {
      const d = hyp(bx, by - 34);
      X = cl(bx * 0.1 + p.habits.push * cl(bx / 60, 0, 1), 1.5, (tac.line === 2 ? 14 : 9) + p.habits.push);
      Y = 34 + (by - 34) * cl(8 / Math.max(8, d), 0.08, 0.5);
      if (X_(t, p.x) > X + 4) hurry = 1;
      if (ball.f && ball.f.k === 'shot' && !mine) {
        Y = Y_(t, ball.f.gy!);
        X = 1;
        hurry = 1;
      }
      return set_(t, X, Y, hurry);
    }
    if (mine) {
      X = b105 * 0.55 + bx * 0.5 + 7 + dial.ment * (p.hu > 0.3 ? K.mentPush : K.mentPush / 2) + p.duty * 6 + hab.push;
      if (hab.drop && bx < 50) X -= hab.drop;
      if (p.q.ask) X += asks(p, 'forward') ? 5 : asks(p, 'hold') ? -6 : 0;
      const spread = (1 + (dial.width - 1) * (dial.width > 1 ? 0.14 : 0.2)) * (bx > 45 ? hab.wide : 1) * (asks(p, 'wide') ? 1.25 : asks(p, 'inside') ? 0.6 : 1);
      Y = 34 + (p.hv - 0.5) * 66 * spread + (by - 34) * 0.14;
      if (spread > 1) Y = cl(Y, 2, PH - 2);
      if (tac.pass === 2 && p.role === 'ST') X += 4;
      if (p.role === 'FB' && bx > 45) X += dial.ment * 3 + 3;
      if (bx > 78) {
        if (p.role === 'ST' && hab.push >= 0) X = Math.max(X, K.strikerSpot);
        if (hab.late && p.duty >= 0 && p.i !== ball.own) {
          X = Math.max(X, 88 + hab.late * 3);
          Y += (34 - Y) * 0.4 * hab.late;
        }
        if (K.arrive && p.role === 'CM' && p.hu > 0.38 && p.duty >= 0 && p.i !== ball.own && !hab.late) {
          // midfielders follow the attack to the edge of the box
          X = Math.max(X, K.arrive);
          Y += (34 - Y) * 0.25;
        }
        if (p.role === 'WG' && Math.abs(by - Y) > (K.arrive ? 14 : 22)) {
          X = Math.max(X, 92);
          Y += (34 - Y) * 0.55;
        }
      }
      if (p.run > 0) {
        X += 13;
        Y += (34 - Y) * 0.25;
        hurry = 1;
      }
      if (p.i !== ball.own && (p.role === 'ST' || p.role === 'WG' || p.role === 'CM')) {
        const L = offLine(t) + (p.run > 0 ? 1.1 : -0.5);
        if (X > L && !(ball.f && ball.f.to === p.i)) X = L;
      }
      X = cl(X, 8, 101);
      if (counterT > 0 && counters(t) && p.hu > K.breakFrom) {
        hurry = 1;
        if (tac.low) X += 7;
        else if (tac.win) X += K.breakPush;
      }
      // Harrow Bay moved low-block players forward after lining them up, and let strikers stroll back when the
      // defence stepped up. Both left them offside. Players on a run may still gamble.
      if (K.staysOnside && p.i !== ball.own && !(ball.f && ball.f.to === p.i)) {
        const line = offLine(t);
        X = Math.min(X, Math.max(line + (p.run > 0 ? 1.1 : -0.5), 8));
        if (p.run <= 0 && X_(t, p.x) > line) hurry = 1;
      }
    } else {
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
      if (low) {
        X -= p.hu > 0.3 ? 3 : 0;
        if (bx < 62) X = Math.min(X, bx + (p.role === 'ST' ? 8 : 1));
      }
      if (p.role !== 'ST' && bx < 60) X = Math.min(X, bx + 9);
      X = cl(X, 4, 90);
      const m = mark[p.i];
      if (m >= 0 && !P[m].off) {
        const q = P[m],
          qx = X_(t, q.x + q.vx * 0.35),
          qy = Y_(t, q.y + q.vy * 0.35),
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
          gx = ahead_ && !home ? qx + (bx - qx) * 0.18 : qx - (home ? K.goalGap : 1.3),
          gy = ahead_ ? qy + (by - qy) * 0.18 : qy + (34 - qy) * 0.06;
        const steady = K.cover ? cl(w + (1 - dial.line) * K.cover - (counterT > 0 && tac.lose === 'press' ? K.swarmGap : 0), 0.2, 0.97) : w,
          tight = p.q.ask?.some((a) => typeof a === 'object') || home ? Math.max(steady, 0.95) : steady;
        X += (gx - X) * tight;
        Y += (gy - Y) * tight;
        hurry = home && X_(t, p.x) > qx - 0.8 ? 1 : 0.8;
      }
      if (tac.lose === 'regroup' && counterT > 0) hurry = Math.max(hurry, 0.95);
      if (chase || sec) {
        const c = ball.own >= 0 ? P[ball.own] : null,
          lx = c ? X_(t, c.x + c.vx * 0.34) : bx,
          ly = c ? Y_(t, c.y + c.vy * 0.34) : by;
        X = lx - (chase ? 0.7 : 3);
        Y = ly + (34 - ly) * 0.03;
        hurry = 1;
      }
    }
    const loosen = (75 - famOf(t)) * 0.028;
    if (loosen > 0.1 && !chase && !sec) {
      X += Math.sin(p.i * 7.3 + M_.t * 0.05) * loosen;
      Y += Math.cos(p.i * 3.1 + M_.t * 0.04) * loosen * 1.3;
    }
    return set_(t, X, Y, hurry);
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
      top = (5.5 + (50 + (p.s.pac - 50) * K.speedSpread) * 0.029) * (0.78 + (0.22 * p.cond) / 100),
      sp =
        p.stun > 0
          ? 0.6
          : d < 0.4
            ? 0
            : Math.min(d / 0.7, top * (hurry > 0.95 ? 1 : d > 16 ? Math.max(hurry, 0.8) : d > 7 ? hurry * 0.8 : hurry * 0.42)),
      k = 0.55;
    p.vx += ((d ? (dx / d) * sp : 0) - p.vx) * k;
    p.vy += ((d ? (dy / d) * sp : 0) - p.vy) * k;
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
      (T[p.t].tac.lose === 'press' ? K.swarmDrain : 1);
    if (p.cond < 12) p.cond = 12;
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
    M_.t += DT;
    tickN++;
    if (counterT > 0) counterT -= DT;
    turn(poss());
    for (const b of [T[0].boost, T[1].boost]) for (let i = 0; i < 3; i++) b[i] *= 0.99965;
    settle();
    if (setPlay.left > 0) setPlay.left -= DT;
    if (tickN % 4 === 0) {
      marks();
      if (!dead) measure();
    }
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
          const base = T[p.t].tac.base,
            home = base && base !== T[p.t].tac.form ? placesOf(base)[p.slot] : undefined, // everybody lines up in the base shape, or else the one without the ball
            X = Math.min(50.5, (home ? home[1] : p.sides[0].hu) * PW * 0.72),
            z = D.cel !== undefined && D.n < 3.2 && p.t === P[D.cel].t && p.role !== 'GK';
          x = X_(p.t, X);
          y = Y_(p.t, 34 + ((home ? home[2] : p.sides[0].hv) - 0.5) * 60);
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
          } else if (
            p.t === D.t &&
            (p.role === 'DC' || p.role === 'ST' || p.role === 'CM' || p.role === 'WG') &&
            p.slot !== 6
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
        if (D.k === 'pen' && p.role !== 'GK') {
          x = X_(D.t, 85 - (p.slot % 4) * 1.5);
          y = 34 + (p.slot - 5.5) * 4;
        }
        if (D.k === 'free' && p.t !== D.t && hyp(x - D.x, y - D.y) < 9) {
          const a = Math.atan2(y - D.y, x - D.x);
          x = D.x + Math.cos(a) * 9.2;
          y = D.y + Math.sin(a) * 9.2;
        }
        move(p, x, y, h);
      }
      if (D.k !== 'kick' && D.k !== 'corner' && D.k !== 'pen') {
        const [q] = near(D.x, D.y, D.t);
        if (q && q.role !== 'GK') move(q, D.x, D.y, 1);
      }
      if (dead.n >= dead.w) {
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
    let ch = null as Actor | null,
      sc = null as Actor | null;
    {
      let a = 1e9,
        b = 1e9;
      for (const p of outfield(dt_)) {
        const d = hyp(p.x - ball.x, p.y - ball.y) + (p.stun > 0 ? 8 : 0) - p.habits.press;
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
      const trig = [50, 68, 106][dTac.press];
      const swarm = counterT > 0 && dTac.lose === 'press',
        dLow = isLow(dt_);
      if (BX > trig && a > 4 && !swarm) ch = null;
      if (counterT > 0 && dTac.lose === 'regroup' && BX > 55 && a > 3) ch = null;
      if (!((dTac.press === 2 && BX > 35) || BX < (dLow ? 50 : 30 - (dials[dt_].ment + (dials[dt_].line - 1) * (dials[dt_].line > 1 ? 0.15 : 0.5)) * K.doubleUp) || swarm) || b > (swarm ? 20 : dTac.press === 2 ? 16 : dLow ? 14 : 11))
        sc = null;
    }
    const loose = !ow && !ball.f;
    let n0 = null as Actor | null,
      n1 = null as Actor | null;
    if (!ow) {
      const f = ball.f,
        tx = f ? f.x : ball.x + ball.vx * 0.5,
        ty = f ? f.y : ball.y + ball.vy * 0.5;
      n0 = near(tx, ty, 0)[0];
      n1 = near(tx, ty, 1)[0];
    }
    for (const p of P) {
      if (p.off) {
        walkOff(p);
        continue;
      }
      if (p.run > 0) p.run -= DT;
      else if (
        p.t === t0 &&
        (p.role === 'ST' || p.role === 'WG' || (p.role === 'CM' && rnd() < 0.3) || asks(p, 'forward')) &&
        rnd() < (0.035 + (T[t0].tac.ment > 0 ? 0.012 * T[t0].tac.ment : 0)) * p.habits.runs * (1 + K.sharpRuns * stands(p)) * (p.q.ask ? (asks(p, 'forward') ? 2.2 : asks(p, 'hold') ? 0.1 : 1) : 1)
      )
        p.run = 2.2;
      if (ow && p === ow) {
        const X = X_(p.t, p.x),
          Y = Y_(p.t, p.y),
          [z, zd] = near(p.x, p.y, other(p.t));
        let dx = 1,
          dy = X > 78 ? (34 - Y) / 22 : (34 - Y) / 90;
        if (p.role === 'GK') {
          p.nx = p.x;
          p.ny = p.y;
          p.nh = 0.3;
        } else {
          if (zd < 5) {
            const ox = X_(p.t, z.x) - X,
              oy = Y_(p.t, z.y) - Y;
            if (ox > -1) {
              dy -= Math.sign(oy || 0.5) * 1.1;
              dx -= 0.25;
            }
          }
          if (Y < 3) dy += 0.6;
          if (Y > 65) dy -= 0.6;
          if (X > 100) dx = -0.2;
          const n = hyp(dx, dy) || 1,
            v = X > 52 && through(p) ? K.breakaways : outAhead(p) > 6 ? 0.88 : 0.66;
          p.nx = X_(p.t, X + (dx / n) * 8);
          p.ny = Y_(p.t, Y + (dy / n) * 8);
          p.nh = v;
        }
        continue;
      }
      if (loose || ball.f) {
        const f = ball.f,
          tx = f ? f.x : ball.x + ball.vx * 0.5,
          ty = f ? f.y : ball.y + ball.vy * 0.5;
        if (f && f.to === p.i && f.k === 'pass') {
          p.nx = tx;
          p.ny = ty;
          p.nh = 1;
          continue;
        }
        if (
          (loose || f!.k !== 'shot') &&
          (p.t ? n1 : n0) === p &&
          (loose || f!.hi || f!.behind || (p.t !== P[f!.by].t && f!.T - f!.t < 1) || f!.k === 'clear' || f!.k === 'cross')
        ) {
          if (p.role !== 'GK' || X_(p.t, tx) < 14) {
            p.nx = tx;
            p.ny = ty;
            p.nh = 1;
            continue;
          }
        }
      }
      if (p === ch || p === sc || (tickN + p.i) % 2 || p.ah === undefined) {
        target(p, t0, p === ch && !!ow, p === sc && !!ow);
        p.ax = aim[0];
        p.ay = aim[1];
        p.ah = aim[2];
      }
      p.nx = p.ax;
      p.ny = p.ay;
      p.nh = p.ah!;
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
    if (ow) {
      if (ch && hyp(ch.x - ow.x, ch.y - ow.y) < 1.7 && ch.stun <= 0 && ow.role !== 'GK') {
        tackT -= DT;
        if (tackT <= 0) {
          const near_ = X_(ch.t, ow.x) < 20 ? K.boxTackle + watched(ow) * 0.35 : 0; // near goal a defender blocks the way instead of diving in
          tackT = near_ ? 1.8 / (1 + near_ * 3) : 1.8;
          const a = eff(ch, 'def') * 0.8 + eff(ch, 'str') * 0.2 + boost(ch.t, 1) * 8,
            b = eff(ow, 'tec') * 0.75 + eff(ow, 'pac') * 0.15 + eff(ow, 'str') * 0.1,
            w = cl(0.3 + near_ + (a - b) / K.tackleScale + (stance(ch) === 'hard' ? 0.045 : stance(ch) === 'feet' ? -0.025 : 0), 0.06, 0.7),
            r = rnd();
          M_.st[ch.t].tack++;
          const tackle = log('tackle', ch.t, r < w ? 'won' : 'lost', { who: ch.num, second: ow.num, from: at(ow), p: w, factors: { defending: a, dribbling: b, energy: ch.cond } });
          if (r < w) {
            rate(ch, 0.06 * K.smallPraise);
            if (X_(ch.t, ch.x) < 16 && rnd() < K.tackleCorner) corner(ow.t, ow.y);
            else if (rnd() < 0.6) give(ch);
            else {
              ball.own = -1;
              ball.lt = ch.t;
              ball.vx = gs(5);
              ball.vy = gs(5);
            }
          } else if (
            r >
            1 -
              (K.foulRate + (dTac.press === 2 ? 0.008 : 0) + (stance(ch) === 'hard' ? 0.03 : stance(ch) === 'feet' ? -0.016 : 0)) *
                (ch.yel ? K.bookedCare : 1)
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
      if (ball.own >= 0) {
        think -= DT;
        if (think <= 0) {
          decide(P[ball.own]);
          if (ball.own >= 0 && think <= 0) think = 0.5;
        }
      }
    } else if (ball.f) {
      const f = ball.f;
      f.t += DT;
      const u = Math.min(1, f.t / f.T);
      ball.x = f.x0 + (f.x - f.x0) * u;
      ball.y = f.y0 + (f.y - f.y0) * u;
      ball.z = f.hi ? Math.sin(u * Math.PI) * Math.min(9, f.T * 4) : f.k === 'shot' ? Math.sin(u * 1.6) * 0.9 : 0;
      if (f.k === 'shot') {
        if (u >= 1) shotEnds(f);
      } else {
        // a man who knows the passer is already moving to meet it
        const between = K.understanding && f.k === 'pass' && f.to !== undefined && P[f.to].t === P[f.by].t ? K.understanding * bond(P[f.by], P[f.to]) : 0;
        if (!f.hi && f.t > 0.2)
          for (const p of P)
            if (!p.off && p.t !== P[f.by].t && p.stun <= 0) {
              const d = hyp(p.x - ball.x, p.y - ball.y);
              if (d < 1.5 && rnd() < (K.interception + eff(p, 'vis') * 0.0022 + eff(p, 'def') * 0.0022) * (1.3 - d * 0.45) * (1 - between)) {
                rate(p, 0.03 * K.smallPraise);
                give(p);
                break;
              }
            }
        if (ball.f === f && u >= 1) {
          if (ball.x < 0 || ball.x > PW || ball.y < 0 || ball.y > PH) outOfPlay();
          else if (f.hi) aerial(f);
          else {
            const q = f.to !== undefined ? P[f.to] : null,
              dq = q && !q.off ? hyp(q.x - ball.x, q.y - ball.y) : 99;
            if (dq < 2.1 && rnd() < K.control + eff(q!, 'tec') * 0.0022 - hasty(q!) + between * 0.15) {
              completed(q!);
              give(q!);
            } else {
              ball.f = null;
              const s = 0.4;
              ball.vx *= s;
              ball.vy *= s;
            }
          }
        }
      }
    } else {
      ball.x += ball.vx * DT;
      ball.y += ball.vy * DT;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
      if (ball.x < 0 || ball.x > PW || ball.y < 0 || ball.y > PH) outOfPlay();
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
          if (was === b.t && assist >= 0) completed(b);
          give(b);
        }
      }
    }
    clock();
  }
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
    const end = M_.half === 1 ? 2700 : 5400;
    if (M_.t < end + Math.min(240, 40 + added)) return;
    if ((ball.f && ball.f.k === 'shot') || (dead && (dead.k === 'pen' || dead.k === 'corner'))) return;
    added = 0;
    if (M_.half === 1) {
      M_.brk = true;
      note('ht', 0, 0, 'Half-time.', 1);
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
      M_.half = 2;
      M_.t = 2700;
      for (const p of P) p.cond = Math.min(100, p.cond + 5);
      dead = null;
      kickoff(1);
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
      const now = T[t].tac,
        moved = now.form !== was.form || (now.formIn ?? now.form) !== (was.formIn ?? was.form);
      if (moved && slow) moving[t].shape = K.settleShape;
      if (moved || tac.roles || tac.rolesIn || tac.duty || tac.dutyIn)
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
    canSub: (t) => M_.subs[t] < 5,
    sub(t, slot, q) {
      const i = t * 11 + slot,
        p = P[i];
      if (M_.subs[t] >= 5 || p.off) return false;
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
  while (!m.over && n++ < 40000) {
    m.step();
    if (m.brk) {
      hook?.(m, 45);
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
