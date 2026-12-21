import type { Position, Trait } from '@bl/shared';
import type { Habits, RoleId } from './roles.ts';

/** 0 is the home side, 1 the away side */
export type Side = 0 | 1;
/** Position groups the engine understands. The game's 14 positions map onto these. */
export type Group = 'GK' | 'DC' | 'FB' | 'CM' | 'WG' | 'ST';
/** The name of a ready-made shape, or ten grid spots in slot order: "11 12 14 15 31 32 34 35 52 54". See `formations.ts`. */
export type Formation = string;
/** Up to three formations for the same eleven players. `form` is without the ball and `formIn` with it. `base` is how they line up for a kick-off, and what the eleven is picked for. Without `formIn` or `base`, those are the same as `form`. */
export interface Shape { form: Formation; formIn?: Formation; base?: Formation }
/** pace, strength, stamina, technique, passing, shooting, defending, vision, keeping */
export type Skill = 'pac' | 'str' | 'sta' | 'tec' | 'pas' | 'sho' | 'def' | 'vis' | 'kee';
type Three = 0 | 1 | 2;
export interface Style { pass: Three; press: Three; line: Three; low?: 0 | 1 }
export interface Tactics extends Style, Shape {
  /** -1 defensive, -0.5 cautious, 0 balanced, 0.5 positive, 1 attacking */
  ment: number;
  /** 0 narrow, 1 normal, 2 wide */
  width?: Three;
  /** 0 slow, 1 normal, 2 fast */
  tempo?: Three;
  /** 0 loose, 1 standard, 2 tight. Tight with a deep line is a low block. */
  compact?: Three;
  /** on winning and on losing the ball */
  win?: 'counter' | 'keep';
  lose?: 'press' | 'regroup';
  /** role of each slot without the ball, and with it. One list counts for both. */
  roles?: (RoleId | undefined)[];
  rolesIn?: (RoleId | undefined)[];
  /** defending corners, and how many wait upfield */
  defCorner?: 'man' | 'zonal' | 'mixed';
  stayUp?: Three;
  /** free kicks from wide, and within range */
  wideFree?: 'far' | 'near' | 'short';
  directFree?: 'shoot' | 'layoff';
  /** slot of the main target at set pieces */
  aim?: number;
  /** slots of the penalty takers, in order */
  pens?: number[];
  duty?: number[];
  dutyIn?: number[];
  cor?: 'near' | 'far' | 'mid' | 'short' | 'keeper' | 'edge';
  /** slots of the corner taker and the penalty taker */
  taker?: number;
  pen?: number;
  /** how well corners have been trained, 0 to 100 */
  sp?: number;
}
export interface SquadPlayer {
  n: string; num: number; pos: Group; pos2?: Group;
  s: Record<Skill, number>;
  /** condition and morale, 0 to 100 */
  cond?: number; mor?: number;
  /** with the ball */
  b?: 'shoot' | 'simple' | 'run';
  /** in the tackle */
  t?: 'hard' | 'feet';
  /** crossing. Without it, crosses use passing. */
  cro?: number;
  /** how well he plays each of the 14 positions. Without it, position groups decide. */
  fits?: Record<Position, number>;
  /** the player's id in the save */
  id?: number;
  /** personal instructions, at most two */
  ask?: Ask[];
  /** how far his conditions put him above or below an ordinary day, about -1 to 1 */
  sharp?: number;
  /** how closely opponents watch him from kickoff, in shots' worth of attention */
  known?: number;
  /** how well he and each teammate understand each other, by player id, 0 to 1. 0.5 is ordinary. */
  knows?: Record<number, number>;
  /** the teammate he depends on, by player id */
  partner?: number;
  /** on-pitch preferences */
  traits?: Trait[];
}
export interface TeamSheet { n: string; tac: Tactics; xi: SquadPlayer[]; bench?: SquadPlayer[]; /** how well they know the system, 0 to 100 */ fam?: number }
export interface MatchSetup { home: TeamSheet; away: TeamSheet; seed: number; neutral?: boolean; /** keep the full event record. On unless this is false. */ record?: boolean }
/** Up to two for each player */
export type Ask = 'shoot more' | 'shoot less' | 'simple' | 'risk' | 'wide' | 'inside' | 'forward' | 'hold' | 'hard' | 'feet' | { mark: number };
/** Where a man stands and what he does in one phase of the game */
export interface Face { role: Group; hu: number; hv: number; fit: number; duty: number; habits: Habits; /** where a change of shape is moving him from */ was?: [number, number]; /** his place once the change has settled */ to: [number, number] }
/** Somebody on the pitch. role, hu, hv, fit, duty and habits are those of the phase the game is in now. */
export interface Actor {
  /** without the ball, and with it. The same object when both formations are one. */
  sides: [Face, Face];
  i: number; t: Side; slot: number; q: SquadPlayer; n: string; num: number; s: Record<Skill, number>;
  pos: Group; role: Group; hu: number; hv: number; fit: number; mor: number; duty: number; cond: number;
  yel: number; off: number; g: number; a: number; /** match rating */ rt: number;
  x: number; y: number; vx: number; vy: number; stun: number; run: number; /** metres covered */ km: number;
  nx: number; ny: number; nh: number; ax: number; ay: number; ah: number | undefined;
  from: number | undefined; hurt: number; came: number;
  sent?: 'straight' | 'second';
  habits: Habits;
  /** confidence gained or lost during this match, added to `sharp` */
  lift: number;
}
export type ShotResult = 'goal' | 'save' | 'block' | 'post' | 'wide';
export type EventKind = ShotResult | 'off' | 'red' | 'yel' | 'pen' | 'inj' | 'ht' | 'ft' | 'sub';
/** The ball on its way somewhere */
export interface Flight {
  k: 'pass' | 'cross' | 'clear' | 'shot';
  x0: number; y0: number; x: number; y: number; T: number; t: number; by: number;
  to?: number; hi?: number; sp?: number; /** players crowding the keeper */ crowd?: boolean; /** played into the space behind the defence */ behind?: boolean; res?: ShotResult; kind?: 0 | 1 | 2 | 3; q?: number; as?: number; gy?: number; /** only the keeper was in his way */ alone?: boolean;
}
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; /** who has it, or -1 */ own: number; last: number; lt: Side | undefined; f: Flight | null }
export interface Dead { k: 'kick' | 'free' | 'corner' | 'goalk' | 'pen' | 'throw'; t: Side; x: number; y: number; w: number; n: number; tk?: number; cel?: number }
export interface TeamStats { sh: number; on: number; xg: number; pas: number; ok: number; pos: number; cor: number; foul: number; yel: number; red: number; off: number; tack: number }
/** Sums of once-a-second measurements in open play. Divide by the counts. */
export interface ShapeSums { with: number; without: number; /** metres across the pitch with the ball */ width: number; /** height of the back line, distance from it to midfield, and team length, without the ball */ line: number; gap: number; length: number }
export interface MatchEvent { m: number; k: EventKind; t: Side; i: number; n: string; x: string; big: 0 | 1; s: [number, number] }
export type Action = 'pass' | 'cross' | 'clear' | 'dribble' | 'shot' | 'tackle' | 'foul' | 'card' | 'restart' | 'sub' | 'tactics' | 'spell' | 'set piece' | 'mood';
/** One thing that happened. The analysis module reads only these. */
export interface MatchRecord {
  seq: number;
  /** match second, half, and which spell of possession */
  s: number; half: 1 | 2; spell: number;
  team: Side; action: Action; outcome: string;
  /** squad numbers: who did it, who else was involved, and the nearest opponent */
  who?: number; second?: number; opponent?: number;
  /** pitch positions in metres. The home side attacks towards x = 105. */
  from?: [number, number]; to?: [number, number];
  /** the chance it had, and what that chance was made of */
  p?: number; factors?: Record<string, number>;
  /** chance quality, for shots */
  q?: number;
  /** seconds, for a spell of possession */
  secs?: number;
  /** which version of this team's settings was in use */
  tac: number;
}
export interface MatchControls {
  step(): void;
  player(i: number): Actor;
  team(t: Side): Actor[];
  stopped(): Dead | null;
  /** starts the second half */
  second(): void;
  tactics(t: Side, tac: Partial<Tactics>): void;
  swap(t: Side, a: number, b: number): void;
  canSub(t: Side): boolean;
  sub(t: Side, slot: number, q: SquadPlayer): boolean;
  boost(t: Side, attack: number, defence: number, calm: number): void;
  /** x and y of all 22 players, then ball x, y, height, then the match second */
  snap(): Float32Array;
}
export interface Match extends MatchControls {
  t: number; half: 1 | 2; over: boolean; brk: boolean; score: [number, number];
  ev: MatchEvent[]; rec: MatchRecord[]; shape: [ShapeSums, ShapeSums]; st: [TeamStats, TeamStats];
  T: { n: string; tac: Tactics; fam: number; boost: [number, number, number] }[];
  P: Actor[]; subs: [number, number]; inj: number[]; gone: Actor[]; ball: Ball;
  mom: { t: Side; i: number; res: ShotResult; g: number } | null;
  minute(): number;
}
