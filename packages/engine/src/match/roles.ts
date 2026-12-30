/** The 20 roles with the ball and the 10 jobs without it. Each is a small set of habits, never a bonus. Plan: Tactical Catalogue 3 and 4. */
import type { Attribute, Playstyle, Position, Trait } from '@bl/shared';

/** Jobs without the ball. A goalkeeper keeps his own two roles in both phases. */
export type OutRole = 'hold shape' | 'press' | 'lead the press' | 'screen' | 'cover' | 'step out' | 'track back' | 'stay up' | 'tuck in' | 'guard the wing';
export type RoleId = OutRole
  | 'goalkeeper' | 'sweeper keeper' | 'central defender' | 'ball-playing defender' | 'full-back' | 'wing-back' | 'inverted full-back' | 'anchor' | 'ball-winner' | 'deep playmaker' | 'box-to-box'
  | 'central midfielder' | 'advanced playmaker' | 'winger' | 'inside forward' | 'wide playmaker' | 'attacking midfielder' | 'target forward' | 'poacher' | 'complete forward' | 'pressing forward' | 'deep-lying forward';
/** -1 defend, 0 support, 1 attack */
export type Duty = -1 | 0 | 1;
/** Where a man stands. Only his role says so, and the manager gives him his role: a playstyle or a trait cannot. */
export interface Place {
  /** metres further forward with the ball, and without it */
  push: number; hold: number;
  /** metres he drops towards the ball when his team builds from the back */
  drop: number;
  /** how wide he stands: 1 is normal, below 1 inside, above 1 on the touchline */
  wide: number;
  /** arrives in the box late when the ball is high up the pitch */
  late: number;
  /** how wide he stands without the ball: 1 is normal */
  across: number;
}
/** What he does there: his role asks for some of it, and he likes some of it himself */
export interface Way {
  /** how often he makes runs, against normal */
  runs: number;
  /** how much he likes to shoot, dribble, cross, play it simple or play it forward */
  shoot: number; dribble: number; cross: number; simple: number; forward: number;
  /** metres closer he counts as being when the team picks who closes down */
  press: number;
  /** how much he comes towards a teammate on the ball who has somebody on him, 0 to 1. A moment later he is back in his place. */
  short: number;
  /** A striker without the ball: how much he likes the near post, the far post, the penalty spot, the last man's shoulder, the space beside the centre-backs, and coming short to keep the ball for the others. See `strikers.ts`. */
  near: number; far: number; spot: number; shoulder: number; channel: number; keep: number;
  /** and in front of goal: placing it, hitting it hard, bending it, over the keeper, round him, first time, and over his own head */
  place: number; power: number; curl: number; chip: number; round: number; first: number; overhead: number;
  /** A full-back with a winger in front of him: how often he goes past him against normal, when his manager lets him join in. `draws`: he waits until somebody has been drawn to the winger. `early`: he crosses from deep, with half a metre of room. `back`: he plays it inside and wants it back. All but the first from 0 to 1. */
  past: number; draws: number; early: number; back: number;
  /** without the ball: how close he gets to his man and how soon he goes in, 0 to 1. Below zero he keeps his distance. */
  tight: number;
  /** With the ball at his feet, each 0 or 1: comes inside for his good foot, goes round the outside, knocks it past his man and runs, stops him first, tries again after losing it, tricks, slips a runner in, plays it and goes, and keeps the ball on his good foot */
  inside: number; outside: number; knock: number; stop: number; again: number; tricks: number; killer: number; oneTwo: number; avoid: number;
  /** from outside the box, and the long pass forward: also 0 or 1 */
  afar: number; long: number;
  /** A midfielder, each from 0 to 1. `free`: he is always looking for a free place near the ball. `quick`: he takes it and gives it, two touches. `sides`: he likes the ball over to the other side. `carry`: he takes it through a line himself. `gap`: his run goes past their centre-back, and he waits for the moment. `cuts`: he goes for the pass and not for the man. */
  free: number; quick: number; sides: number; carry: number; gap: number; cuts: number;
  /** Between their lines. `spins`: with a man at his back he likes to turn (1) or to give it back first time (-1). `slow`: with room he waits for the others to move before he plays it, 0 to 1. */
  spins: number; slow: number;
  /** A keeper. `comes`: how readily he leaves his line, for a cross and for a ball behind the defence, from -1 to 1. `punch`: he punches what he could catch. `upright`: he stays on his feet against a man who is alone with him. Both 0 or 1. */
  comes: number; punch: number; upright: number;
  /** A defender. `follows`: he goes with a man who comes short (1) or leaves him to somebody else (-1). `stands`: he stays on his feet, 0 to 1. */
  follows: number; stands: number;
}
export type Habits = Place & Way;
export const NEUTRAL: Readonly<Habits> = Object.freeze({ push: 0, hold: 0, drop: 0, wide: 1, runs: 1, late: 0, shoot: 0, dribble: 0, cross: 0, simple: 0, forward: 0, press: 0, across: 1, short: 0, near: 0, far: 0, spot: 0, shoulder: 0, channel: 0, keep: 0, place: 0, power: 0, curl: 0, chip: 0, round: 0, first: 0, overhead: 0, past: 1, draws: 0, early: 0, back: 0, tight: 0, inside: 0, outside: 0, knock: 0, stop: 0, again: 0, tricks: 0, killer: 0, oneTwo: 0, avoid: 0, afar: 0, long: 0, free: 0, quick: 0, sides: 0, carry: 0, gap: 0, cuts: 0, spins: 0, slow: 0, comes: 0, punch: 0, upright: 0, follows: 0, stands: 0 });
export interface Role { positions: Position[]; duties: Duty[]; needs: Attribute[]; habits: Partial<Habits>; /** a job without the ball */ out?: true }
const FB: Position[] = ['RB', 'LB'], WB: Position[] = ['RWB', 'LWB'], W: Position[] = ['RM', 'LM', 'RW', 'LW'], ANY: Duty[] = [-1, 0, 1];
export const ROLES: Record<RoleId, Role> = {
  goalkeeper: { positions: ['GK'], duties: [-1, 0], needs: ['reflexes', 'handling', 'aerial'], habits: {} },
  'sweeper keeper': { positions: ['GK'], duties: [0], needs: ['reflexes', 'acceleration', 'distribution', 'composure'], habits: { push: 7 } },
  'central defender': { positions: ['CB'], duties: [-1], needs: ['tackling', 'heading', 'positioning', 'strength'], habits: { simple: 0.002 } },
  'ball-playing defender': { positions: ['CB'], duties: [-1, 0], needs: ['passing', 'composure', 'vision', 'tackling'], habits: { forward: 0.008 } },
  'full-back': { positions: [...FB, ...WB], duties: [-1, 0, 1], needs: ['tackling', 'stamina', 'pace', 'crossing'], habits: {} },
  'wing-back': { positions: [...WB, ...FB], duties: [0, 1], needs: ['stamina', 'pace', 'crossing', 'workRate'], habits: { push: 5, wide: 1.08, cross: 0.003, hold: 1 } },
  'inverted full-back': { positions: [...FB, ...WB], duties: [-1, 0], needs: ['passing', 'positioning', 'firstTouch', 'tackling'], habits: { wide: 0.32, forward: 0.002, cross: -0.004, runs: 0.3 } },
  anchor: { positions: ['DM'], duties: [-1], needs: ['positioning', 'tackling', 'composure'], habits: { push: -5, hold: -2, runs: 0, simple: 0.003 } },
  'ball-winner': { positions: ['DM', 'CM'], duties: [-1, 0], needs: ['tackling', 'aggression', 'workRate', 'stamina'], habits: { press: 3, simple: 0.003, runs: 0.5 } },
  'deep playmaker': { positions: ['DM', 'CM'], duties: [-1, 0], needs: ['passing', 'vision', 'composure', 'firstTouch'], habits: { drop: 7, push: -3, forward: 0.007, runs: 0.2 } },
  'box-to-box': { positions: ['CM'], duties: [0], needs: ['stamina', 'workRate', 'passing', 'finishing'], habits: { late: 1, runs: 2, dribble: 0.002 } },
  'central midfielder': { positions: ['CM', 'DM'], duties: [-1, 0, 1], needs: ['passing', 'positioning', 'stamina'], habits: {} },
  'advanced playmaker': { positions: ['CM', 'AM'], duties: [0, 1], needs: ['vision', 'passing', 'dribbling', 'firstTouch'], habits: { push: 3, forward: 0.009, late: 0.4 } },
  winger: { positions: W, duties: [0, 1], needs: ['pace', 'dribbling', 'crossing', 'acceleration'], habits: { wide: 1.12, cross: 0.006, dribble: 0.004 } },
  'inside forward': { positions: W, duties: [0, 1], needs: ['dribbling', 'finishing', 'pace', 'composure'], habits: { wide: 0.62, shoot: 0.004, dribble: 0.003, late: 1, cross: -0.004 } },
  'wide playmaker': { positions: W, duties: [0], needs: ['vision', 'passing', 'firstTouch', 'dribbling'], habits: { wide: 0.42, drop: 3, forward: 0.008, cross: -0.003, runs: 0.4 } },
  'attacking midfielder': { positions: ['AM'], duties: [0, 1], needs: ['passing', 'vision', 'dribbling', 'finishing'], habits: { push: 3, late: 1, shoot: 0.003, runs: 1.6 } },
  'target forward': { positions: ['ST'], duties: [0, 1], needs: ['strength', 'heading', 'firstTouch'], habits: { runs: 0.5, simple: 0.003 } },
  poacher: { positions: ['ST'], duties: [1], needs: ['finishing', 'positioning', 'composure'], habits: { runs: 1.2, shoot: 0.002, press: -2 } },
  'complete forward': { positions: ['ST'], duties: [0, 1], needs: ['finishing', 'pace', 'passing', 'dribbling'], habits: { drop: 3, dribble: 0.002 } },
  'pressing forward': { positions: ['ST'], duties: [-1, 0, 1], needs: ['workRate', 'stamina', 'aggression', 'pace'], habits: { press: 4, hold: 3 } },
  'deep-lying forward': { positions: ['ST'], duties: [0], needs: ['passing', 'vision', 'firstTouch', 'composure'], habits: { push: -7, drop: 5, forward: 0.005, runs: 0.5 } },

  'hold shape': { out: true, positions: ['CB', ...FB, ...WB, 'DM', 'CM', 'AM', ...W, 'ST'], duties: ANY, needs: ['positioning', 'workRate'], habits: {} },
  press: { out: true, positions: [...FB, ...WB, 'DM', 'CM', 'AM', ...W], duties: ANY, needs: ['workRate', 'aggression', 'stamina'], habits: { press: 3 } },
  'lead the press': { out: true, positions: ['ST', 'AM', ...W], duties: ANY, needs: ['workRate', 'stamina', 'aggression', 'pace'], habits: { press: 4, hold: 3 } },
  screen: { out: true, positions: ['DM', 'CM'], duties: ANY, needs: ['positioning', 'tackling', 'composure'], habits: { hold: -3, across: 0.75 } },
  cover: { out: true, positions: ['CB'], duties: ANY, needs: ['pace', 'positioning'], habits: { hold: -3, press: -1.5 } },
  'step out': { out: true, positions: ['CB'], duties: ANY, needs: ['tackling', 'aggression', 'strength'], habits: { hold: 2, press: 2 } },
  'track back': { out: true, positions: [...W, 'AM', 'ST'], duties: ANY, needs: ['stamina', 'workRate', 'tackling'], habits: { hold: -7 } },
  'stay up': { out: true, positions: ['ST', 'AM', ...W], duties: ANY, needs: ['pace', 'acceleration', 'finishing'], habits: { hold: 7, press: -2 } },
  'tuck in': { out: true, positions: [...FB, ...WB, ...W], duties: ANY, needs: ['positioning', 'tackling'], habits: { across: 0.7 } },
  'guard the wing': { out: true, positions: [...FB, ...WB, ...W], duties: ANY, needs: ['pace', 'tackling', 'stamina'], habits: { across: 1.25 } },
};
/** The roles a position offers in one phase of the game */
export const rolesFor = (pos: Position, withBall: boolean): RoleId[] => (Object.keys(ROLES) as RoleId[]).filter((r) => ROLES[r].positions.includes(pos) && (pos === 'GK' || !ROLES[r].out === withBall));
/** What a player likes to do, whatever his role. Plan: Emergent Player Quality 4. */
export const TRAITS: Record<Trait, { positions: Position[]; needs: Attribute[]; habits: Partial<Way>; /** what fights it */ clash: (role: RoleId, duty: Duty) => boolean }> = {
  'runs in behind': { positions: ['ST', ...W, 'AM'], needs: ['pace', 'acceleration'], habits: { runs: 1.5 }, clash: (r) => r === 'deep-lying forward' || r === 'target forward' || r === 'deep playmaker' },
  'likes to dribble': { positions: [...W, 'AM', 'ST', ...WB], needs: ['dribbling', 'pace'], habits: { dribble: 0.007 }, clash: (_, d) => d === -1 },
  'shoots from distance': { positions: ['CM', 'AM', ...W, 'ST', 'DM'], needs: ['shooting'], habits: { shoot: 0.003, afar: 1 }, clash: (r, d) => d === -1 || r === 'anchor' },
  'plays short passes': { positions: ['CB', 'DM', 'CM', 'AM'], needs: ['passing', 'firstTouch'], habits: { simple: 0.013 }, clash: (r) => r === 'advanced playmaker' || r === 'ball-playing defender' },
  'plays long balls': { positions: ['CB', 'DM', 'CM', ...FB], needs: ['passing', 'vision'], habits: { forward: 0.004, long: 1 }, clash: (r) => r === 'ball-winner' || r === 'anchor' },
  'comes short': { positions: ['ST', 'AM', 'CM'], needs: ['passing', 'vision'], habits: { short: 1, keep: 0.25 }, clash: (r, d) => r === 'poacher' || (d === 1 && r !== 'advanced playmaker') },
  'gets stuck in': { positions: ['DM', 'CM', 'CB', ...FB, 'ST'], needs: ['aggression', 'workRate'], habits: { press: 1.5 }, clash: (r) => r === 'deep playmaker' || r === 'poacher' },
  'places his shots': { positions: ['ST'], needs: ['finishing', 'composure'], habits: { place: 0.5 }, clash: () => false },
  'hits it hard': { positions: ['ST', ...W], needs: ['shooting', 'strength'], habits: { power: 0.5 }, clash: () => false },
  'curls it': { positions: ['ST', ...W], needs: ['shooting', 'firstTouch'], habits: { curl: 0.5 }, clash: () => false },
  'chips the keeper': { positions: ['ST'], needs: ['composure', 'firstTouch'], habits: { chip: 0.25 }, clash: () => false },
  'rounds the keeper': { positions: ['ST'], needs: ['dribbling', 'composure'], habits: { round: 0.45 }, clash: () => false },
  'shoots first time': { positions: ['ST'], needs: ['finishing', 'firstTouch'], habits: { first: 0.45 }, clash: () => false },
  'tries overhead kicks': { positions: ['ST'], needs: ['jumping', 'acceleration'], habits: { overhead: 0.5 }, clash: () => false },
  'attacks the near post': { positions: ['ST'], needs: ['acceleration', 'heading'], habits: { near: 0.8 }, clash: () => false },
  'peels off to the far post': { positions: ['ST', ...W], needs: ['positioning', 'heading'], habits: { far: 0.8 }, clash: () => false },
  'runs the channels': { positions: ['ST'], needs: ['pace', 'stamina'], habits: { channel: 0.4, runs: 1.15 }, clash: (r) => r === 'target forward' || r === 'poacher' },
  'holds the ball up': { positions: ['ST'], needs: ['strength', 'firstTouch'], habits: { keep: 0.35 }, clash: (r) => r === 'poacher' },
  'cuts inside': { positions: W, needs: ['dribbling', 'shooting'], habits: { inside: 1 }, clash: (r) => r === 'winger' },
  'goes outside': { positions: [...W, ...FB, ...WB], needs: ['pace', 'crossing'], habits: { outside: 1 }, clash: (r) => r === 'inside forward' || r === 'wide playmaker' || r === 'inverted full-back' },
  'knocks it past his man': { positions: [...W, ...FB, ...WB, 'ST'], needs: ['pace', 'acceleration'], habits: { knock: 1 }, clash: (r) => r === 'wide playmaker' || r === 'target forward' },
  'stops his man first': { positions: W, needs: ['acceleration', 'dribbling'], habits: { stop: 1 }, clash: (r) => r === 'wide playmaker' },
  'takes him on again': { positions: [...W, 'AM', 'ST'], needs: ['dribbling', 'stamina'], habits: { again: 1 }, clash: (_, d) => d === -1 },
  'tries tricks': { positions: [...W, 'AM', 'CM', 'ST'], needs: ['dribbling', 'firstTouch'], habits: { tricks: 1 }, clash: (_, d) => d === -1 },
  'crosses early': { positions: [...W, ...FB, ...WB], needs: ['crossing', 'vision'], habits: { early: 1 }, clash: (r) => r === 'inside forward' || r === 'inverted full-back' },
  'looks for the killer pass': { positions: [...W, 'AM', 'CM', 'DM'], needs: ['vision', 'passing'], habits: { killer: 1 }, clash: (r) => r === 'anchor' || r === 'ball-winner' },
  'plays one-twos': { positions: [...W, ...FB, ...WB, 'AM', 'CM', 'ST'], needs: ['passing', 'acceleration'], habits: { oneTwo: 1 }, clash: (r) => r === 'anchor' || r === 'deep playmaker' },
  'throws it quickly': { positions: ['GK'], needs: ['vision', 'distribution'], habits: { quick: 1 }, clash: () => false },
  'punches it': { positions: ['GK'], needs: ['strength', 'aerial'], habits: { punch: 1 }, clash: () => false },
  'stays standing': { positions: ['GK'], needs: ['composure', 'positioning'], habits: { upright: 1 }, clash: () => false },
  'stays on his feet': { positions: ['CB', ...FB, ...WB, 'DM', 'CM'], needs: ['positioning', 'composure'], habits: { stands: 1 }, clash: () => false },
  'steps into passes': { positions: ['CB', 'DM', 'CM'], needs: ['positioning', 'acceleration'], habits: { cuts: 1 }, clash: (r) => r === 'cover' },
  'changes sides': { positions: ['CB', 'DM', 'CM'], needs: ['passing', 'vision'], habits: { sides: 1 }, clash: () => false },
  // who has it says his weaker foot, not an attribute: see `ballTraits`
  'avoids his weaker foot': { positions: ['CB', ...FB, ...WB, 'DM', 'CM', 'AM', ...W, 'ST'], needs: [], habits: { avoid: 1 }, clash: () => false },
};
/** What kind of player he is: his favourite answers, never a bonus and never another place. Traits then make him somebody. `needs` say who can be one, `lacks` who is less likely to. */
export interface Manner {
  positions: Position[]; needs: Attribute[]; lacks: Attribute[]; habits: Partial<Way>;
  /** how far he normally sits above the average of the kinds his position can have: what most of them are good at makes nobody special. Measured over 4,000 men. */
  usual: number;
  /** what such a man never likes */
  never?: readonly Trait[];
  /** his good foot has to be the inside one */
  inside?: true;
  /** the role that lets him be himself */
  role?: RoleId;
}
const GOAL: Position[] = ['GK'], ST: Position[] = ['ST'], AM: Position[] = ['AM'], BACK: Position[] = [...FB, ...WB], CB: Position[] = ['CB'];
/** a midfielder: one manner, but in front of the defence other things are usual than further up */
const middle = (cm: number, dm: number, m: Omit<Manner, 'positions' | 'usual'>): readonly [Manner, Manner] => [{ ...m, positions: ['CM'], usual: cm }, { ...m, positions: ['DM'], usual: dm }];
/** The same word means the same man in every line, but a wide man shows it in another way than a striker: one entry for each line that has it. */
export const STYLES_OF: Record<Playstyle, readonly [Manner, ...Manner[]]> = {
  'fox in the box': [{ positions: ST, needs: ['finishing', 'positioning', 'composure'], lacks: ['passing', 'strength'], usual: 6.6, role: 'poacher', habits: { spot: 0.2, near: 0.15, first: 0.25, shoulder: 0.15, place: 0.15, keep: -0.25, channel: -0.2, dribble: -0.002 } }],
  powerhouse: [{ positions: ST, needs: ['strength', 'heading', 'jumping'], lacks: ['pace', 'dribbling'], usual: -1.5, role: 'target forward', habits: { keep: 0.4, far: 0.15, power: 0.15, channel: -0.3, shoulder: -0.1, runs: 0.7, simple: 0.002 } }],
  speedster: [
    { positions: ST, needs: ['pace', 'acceleration'], lacks: ['strength', 'heading'], usual: 3, role: 'poacher', habits: { shoulder: 0.25, channel: 0.3, keep: -0.3, runs: 1.5, round: 0.12, dribble: 0.002 } },
    // asks for it early, knocks it past and runs
    { positions: W, needs: ['pace', 'acceleration'], lacks: ['vision', 'strength'], usual: 14.2, role: 'winger', never: ['cuts inside', 'stops his man first', 'crosses early', 'looks for the killer pass'], habits: { knock: 1, outside: 1, runs: 1.8 } },
  ],
  'link player': [{ positions: ST, needs: ['passing', 'vision', 'firstTouch'], lacks: ['heading', 'strength'], usual: -4.1, role: 'deep-lying forward', habits: { keep: 0.5, shoulder: -0.15, spot: 0.25, forward: 0.005, curl: 0.15, runs: 0.7 } }],
  sharpshooter: [{ positions: ST, needs: ['shooting', 'composure'], lacks: ['pace', 'heading'], usual: 6.8, role: 'complete forward', habits: { shoot: 0.005, afar: 1, spot: 0.2, power: 0.25, curl: 0.3 } }
    // turns when it is for a shot
    , { positions: AM, needs: ['shooting', 'composure'], lacks: ['pace', 'vision'], usual: 6.1, role: 'attacking midfielder', never: ['plays short passes'], habits: { shoot: 0.006, afar: 1, spins: 0.4, power: 0.2 } }],
  worker: [
    { positions: ST, needs: ['workRate', 'stamina', 'aggression'], lacks: ['finishing', 'dribbling'], usual: -10.7, role: 'pressing forward', habits: { press: 3, channel: 0.25, simple: 0.002, runs: 1.15 } },
    // closes down, gets tight, and gives it to the next man
    { positions: W, needs: ['workRate', 'stamina', 'tackling'], lacks: ['dribbling', 'crossing'], usual: -6.2, never: ['likes to dribble', 'takes him on again', 'tries tricks', 'stops his man first', 'looks for the killer pass'], habits: { press: 3, simple: 0.007, dribble: -0.008 } },
  ],
  runner: [
    // little on the ball: he waits, and bursts past their centre-back
    ...middle(-7.9, -6.1, { needs: ['pace', 'stamina', 'acceleration'], lacks: ['passing', 'vision'], role: 'central midfielder', habits: { gap: 1, simple: 0.002 } }),
    // gives it back first time, and is gone
    { positions: AM, needs: ['pace', 'stamina', 'acceleration'], lacks: ['passing', 'vision'], usual: -11.4, role: 'attacking midfielder', never: ['comes short', 'looks for the killer pass'], habits: { gap: 1, spins: -1, simple: 0.004 } },
    { positions: BACK, needs: ['pace', 'stamina', 'acceleration'], lacks: ['passing', 'vision'], usual: 7.8, role: 'wing-back', habits: { past: 2.6, draws: 1, simple: 0.002 } },
    // seldom on the ball, always on his way behind them
    { positions: W, needs: ['finishing', 'positioning', 'pace'], lacks: ['dribbling', 'crossing'], usual: -5.1, role: 'inside forward', never: ['likes to dribble', 'takes him on again', 'tries tricks', 'stops his man first', 'crosses early', 'looks for the killer pass'], habits: { runs: 1.65, far: 0.35, first: 0.3, dribble: -0.007, simple: 0.004 } },
  ],
  crosser: [
    { positions: BACK, needs: ['crossing', 'passing'], lacks: ['tackling', 'dribbling'], usual: -0.4, role: 'full-back', habits: { early: 1, cross: 0.02, past: 0.75 } },
    // half a metre is enough
    { positions: W, needs: ['crossing', 'vision'], lacks: ['dribbling', 'finishing'], usual: -6.4, role: 'winger', never: ['likes to dribble', 'takes him on again', 'tries tricks', 'stops his man first', 'cuts inside', 'goes outside', 'peels off to the far post'], habits: { early: 1, far: -0.2, cross: 0.013, curl: 0.45, dribble: -0.005 } },
  ],
  creator: [
    // turns, waits for the others to move, and plays the last pass
    { positions: AM, needs: ['vision', 'passing', 'firstTouch'], lacks: ['pace', 'strength'], usual: 11.9, role: 'advanced playmaker', never: ['runs in behind', 'plays short passes'], habits: { spins: 0.9, slow: 1, killer: 1, forward: 0.01, runs: 0.4 } },
    { positions: BACK, needs: ['vision', 'passing', 'firstTouch'], lacks: ['strength', 'pace'], usual: -1.9, role: 'inverted full-back', habits: { back: 1, forward: 0.006, cross: -0.005 } },
    // looks for the last pass
    { positions: W, needs: ['vision', 'passing', 'firstTouch'], lacks: ['pace', 'strength'], usual: -1.6, role: 'wide playmaker', never: ['goes outside', 'knocks it past his man', 'crosses early', 'runs in behind', 'hits it hard', 'peels off to the far post'], habits: { killer: 1, far: -0.3, forward: 0.009, cross: -0.007, runs: 0.5, dribble: -0.003 } },
  ],
  stopper: [{ positions: BACK, needs: ['tackling', 'strength', 'aggression'], lacks: ['crossing', 'dribbling'], usual: -5.5, role: 'full-back', habits: { tight: 1, past: 0.35, simple: 0.003 } },
    // wants the duel, wherever his man goes
    { positions: CB, needs: ['tackling', 'strength', 'aggression'], lacks: ['positioning', 'passing'], usual: 1.4, role: 'central defender', never: ['stays on his feet', 'changes sides'], habits: { tight: 0.7, follows: 1, simple: 0.002 } }],
  // half a metre off, on the line, and already there
  reader: [{ positions: CB, needs: ['positioning', 'vision', 'composure'], lacks: ['aggression', 'strength'], usual: 4.3, role: 'central defender', never: ['gets stuck in'], habits: { tight: -0.7, follows: -1, stands: 0.8 } }],
  // through a line with the ball, and then he gives it
  carrier: [
    ...middle(-8.6, -8.1, { needs: ['dribbling', 'acceleration', 'strength'], lacks: ['passing', 'vision'], role: 'central midfielder', habits: { carry: 1, runs: 0.8 } }),
    // turns and goes at them
    { positions: AM, needs: ['dribbling', 'acceleration', 'strength'], lacks: ['passing', 'vision'], usual: -6.6, role: 'attacking midfielder', never: ['plays short passes'], habits: { carry: 1, spins: 0.7, runs: 0.7 } },
    // out of defence with it, until somebody comes
    { positions: CB, needs: ['dribbling', 'composure', 'acceleration'], lacks: ['strength', 'heading'], usual: -3.7, role: 'ball-playing defender', never: ['plays short passes'], habits: { carry: 1 } },
  ],
  passer: [
    ...middle(7.6, 3.3, { needs: ['passing', 'vision'], lacks: ['pace', 'tackling'], role: 'deep playmaker', habits: { forward: 0.024, sides: 1, runs: 0.6 } }),
    // looks forward first, and finds the midfielder
    { positions: GOAL, needs: ['distribution', 'vision'], lacks: ['reflexes', 'aerial'], usual: -2.1, role: 'sweeper keeper', never: ['plays long balls'], habits: { forward: 0.024 } },
    { positions: CB, needs: ['passing', 'vision'], lacks: ['pace', 'tackling'], usual: -2, role: 'ball-playing defender', never: ['plays short passes'], habits: { forward: 0.022, sides: 1 } },
  ],
  // near his line, waits long, and reacts
  'shot-stopper': [{ positions: GOAL, needs: ['reflexes'], lacks: ['distribution', 'aerial'], usual: 1.1, role: 'goalkeeper', habits: { comes: -0.8 } }],
  // everything in the air is his, he thinks
  commander: [{ positions: GOAL, needs: ['aerial', 'handling'], lacks: ['reflexes', 'distribution'], usual: 1, role: 'sweeper keeper', habits: { comes: 1 } }],
  metronome: middle(9.1, 3.3, { needs: ['firstTouch', 'composure', 'passing'], lacks: ['pace', 'shooting'], role: 'deep playmaker', habits: { free: 1, quick: 1, simple: 0.013, runs: 0.4 } }),
  hunter: middle(-0.3, 7.5, { needs: ['positioning', 'stamina', 'tackling'], lacks: ['passing', 'dribbling'], role: 'ball-winner', habits: { cuts: 1, simple: 0.006 } }),
  // waits for his man, stops him, and goes. Again and again.
  trickster: [{ positions: W, needs: ['dribbling', 'acceleration', 'firstTouch'], lacks: ['crossing', 'strength'], usual: 7.8, role: 'winger', never: ['crosses early', 'plays short passes', 'knocks it past his man'], habits: { stop: 1.8, short: 0.35, tricks: 1, again: 0.3, dribble: 0.0035, cross: -0.003, runs: 0.7 } }],
  // the good foot is the inside one: in, and a shot
  cutter: [{ positions: W, needs: ['shooting', 'finishing', 'dribbling'], lacks: ['crossing', 'heading'], usual: -0.8, inside: true, role: 'inside forward', never: ['goes outside', 'crosses early', 'knocks it past his man', 'avoids his weaker foot'], habits: { inside: 1, shoot: 0.004, afar: 0.3, curl: 0.5, cross: -0.013 } }],
};
/** What his playstyle means where he plays. Somewhere it has no meaning of its own, he plays as he always does. */
export const mannerIn = (style: Playstyle, pos?: Position): Manner => (pos && STYLES_OF[style].find((k) => k.positions.includes(pos))) || STYLES_OF[style][0];
/** The playstyles a man in this position can have */
export const stylesFor = (pos: Position): Playstyle[] => (Object.keys(STYLES_OF) as Playstyle[]).filter((s) => STYLES_OF[s].some((k) => k.positions.includes(pos)));
/** Does he already do this because of what he is? Then the trait says nothing new about him. */
export const repeats = (style: Playstyle, trait: Trait, pos?: Position): boolean => (Object.entries(TRAITS[trait].habits) as [keyof Way, number][]).every(([k, v]) => { const own = mannerIn(style, pos).habits[k] ?? NEUTRAL[k], of = NEUTRAL[k]; return (own - of) * (v - of) > 0 && Math.abs(own - of) >= Math.abs(v - of); });
/** Where a man stands is his role's business alone, so it always counts in full. What he likes to do there is shared with himself. */
const PLACE: ReadonlySet<string> = new Set<keyof Place>(['push', 'hold', 'drop', 'wide', 'late', 'across']);
/** What he does, from his role, his playstyle and his traits. A wish that comes twice counts once: the strongest is taken and nothing is added up. Of two opposite wishes he gets some of both. */
export function habitsOf(role?: RoleId, traits?: readonly Trait[], style?: Playstyle, /** where he plays. Without it, where his role is played. */ pos: Position | undefined = role && !ROLES[role].out ? ROLES[role].positions[0] : undefined, /** how much of his role he plays, 1 for all of it */ roleWeight = 1): Habits {
  if (!role && !traits?.length && !style) return NEUTRAL;
  const roleHabits = (): Partial<Habits> => {
    const h = ROLES[role!].habits;
    // a job without the ball is nothing but this: at a third of it nobody could see what was asked of him
    if (roleWeight === 1 || ROLES[role!].out) return h;
    const o: Record<string, number> = {};
    for (const [k, v] of Object.entries(h) as [keyof Habits, number][]) o[k] = PLACE.has(k) ? v : (NEUTRAL[k] ?? 0) + (v - (NEUTRAL[k] ?? 0)) * roleWeight;
    return o as Partial<Habits>;
  };
  const asked: Partial<Habits>[] = [...(role ? [roleHabits()] : []), ...(style ? [mannerIn(style, pos).habits] : []), ...(traits ?? []).map((t) => TRAITS[t].habits)], h: Habits = { ...NEUTRAL };
  for (const k of Object.keys(NEUTRAL) as (keyof Habits)[]) {
    const all = asked.map((a) => a[k] ?? NEUTRAL[k]), most = Math.max(NEUTRAL[k], ...all), least = Math.min(NEUTRAL[k], ...all);
    // these are times as much as normal, the others are more or less of it
    h[k] = k === 'runs' || k === 'past' || k === 'wide' || k === 'across' ? most * least : most + least;
  }
  return h;
}
