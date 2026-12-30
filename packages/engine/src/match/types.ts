import type { WideKind } from './wide.ts';
import type { Cover, Join, InTurn, Swap } from './pairs.ts';
import type { Grade } from './execute.ts';
import type { Pair } from './free.ts';
import type { Defending } from './defend.ts';
import type { Playstyle, Position, Trait } from '@bl/shared';
import type { RunKind, Strike } from './strikers.ts';
import type { Why } from './referee.ts';
import type { Far, Finishing, Idea, IdeaId } from './attack.ts';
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
export interface Tactics extends Style, Shape, Finishing, Defending {
  /** what the team tries in attack, first choice first */
  ideas?: Idea[];
  /** how far each man goes near their goal, where the manager said so himself. See `attack.ts`. */
  far?: (Far | null)[];
  /** his own spot at the end of an attack, one of the 25. 0 or nothing: none. */
  near?: (number | null)[];
  /** slot of the extra man (or two) at the back, where the manager picked him, and of the man who leads the break */
  extraWho?: number;
  extraWho2?: number;
  leads?: number;
  /** men who change places while the team attacks, slot by slot. See `free.ts`. */
  swaps?: Pair[];
  /** -1 defensive, -0.5 cautious, 0 balanced, 0.5 positive, 1 attacking */
  ment: number;
  /** 0 narrow, 1 normal, 2 wide */
  width?: Three;
  /** 0 slow, 1 normal, 2 fast */
  tempo?: Three;
  /** 0 loose, 1 standard, 2 tight: how close men stand beside each other without the ball */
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
  /** how many stay back when his side plays a ball into the box (2 if not said), and who, slot by slot. 0: the game picks. */
  hold?: 0 | 1 | 2 | 3;
  holdWho?: number[];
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
  /** who takes the corners from the left, if that is somebody else */
  takerLeft?: number;
  pen?: number;
  /** Who takes the penalties of a shoot-out, by player id, in this order. Whoever is not on the pitch is passed over, and whoever is not named comes after them, the best first. */
  shootout?: number[];
  /** how well corners have been trained, 0 to 100 */
  sp?: number;
}
/** `tackle` and `read` (positioning): points above or below his `def`. `air` (heading and jumping): above or below his `str`. `bite` (aggression): 62 is usual for a man of his level. `work` (work rate): as it is, 1 to 100. `dribble` and `touch`: points above or below his `tec`. `shot` (from distance) and `finish` (near goal, with a cool head): above or below his `sho`. A keeper's `reflex` (reflexes), `hands` (handling) and `high` (balls in the air): above or below his `kee`. `quick` (acceleration): above or below his `pac`. */
export interface Own { tackle: number; read: number; air: number; bite: number; work: number; dribble?: number; touch?: number; shot?: number; finish?: number; quick?: number; calm?: number; leap?: number; hard?: number; head?: number; reflex?: number; hands?: number; high?: number; /** positioning, against `vis` */ place?: number; /** vision and composure, against `vis` */ eye?: number; cool?: number }
export interface SquadPlayer {
  n: string; num: number; pos: Group; pos2?: Group;
  s: Record<Skill, number>;
  /** condition and morale, 0 to 100 */
  cond?: number; mor?: number;
  /** with the ball */
  b?: 'shoot' | 'simple' | 'run';
  /** in the tackle */
  t?: 'hard' | 'feet';
  /** the foot he prefers. Without it, both are the same. */
  foot?: 'left' | 'right' | 'both';
  /** how good the other one is, 1 to 5. Without it, his technique decides. */
  weak?: number;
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
  /** what kind of player he is */
  style?: Playstyle;
  /** What `s` blends together, taken apart again for defending. Without it he is ordinary for his `s`. */
  own?: Own;
}
export interface TeamSheet { n: string; tac: Tactics; xi: SquadPlayer[]; bench?: SquadPlayer[]; /** how well they know the system, 0 to 100 */ fam?: number }
/** Two halves, and in a cup tie that is level then two more of a quarter of an hour, and the shoot-out */
export type Half = 1 | 2 | 3 | 4 | 5;
export interface MatchSetup { home: TeamSheet; away: TeamSheet; seed: number; neutral?: boolean; /** somebody has to win: extra time, and then penalties */ knockout?: boolean; /** keep the full event record. On unless this is false. */ record?: boolean; /** without it the day is dry, calm and mild */ weather?: MatchElements }
/** The weather of one match. `wind` in metres a second, `blows` its direction in radians, `wet`, `mud` and `lying` from 0 to 1. */
export interface MatchElements { sky: 'sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog'; deg: number; wind: number; wet: number; mud: number; lying: number; blows: number }
/** Up to two for each player */
export type Ask = 'shoot more' | 'shoot less' | 'simple' | 'risk' | 'wide' | 'inside' | 'forward' | 'hold' | 'hard' | 'feet' | 'behind' | 'short' | 'roam' | { mark: number };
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
export type EventKind = ShotResult | 'off' | 'red' | 'yel' | 'pen' | 'inj' | /** he plays advantage, or goes back to the foul */ 'adv' | 'ht' | 'ft' | 'sub' | /** a penalty of the shoot-out that went in, and one that did not */ 'pin' | 'pout';
/** How far along its way a ball is when a part `u` of its time is over: quick at first, slower later */
export const glide = (f: Flight, u: number): number => (f.drag ? u * (1 + f.drag) - f.drag * u * u : u);
/** What a man does who has only the keeper to beat: past him low, over him, or into the goal he has left empty */
export type Finish = 'placed' | 'chip' | 'empty';
/** A keeper throws himself at the feet of a man who is alone with him. `t` counts to `ends` seconds, then it is decided. `side` is the way the man goes, across the pitch. */
export interface Smother { by: number; k: number; side: 1 | -1; t: number; ends: number; p: number }
/** The ball on its way somewhere */
export interface Flight {
  /** how well he struck it. Not said for a ball that is only cleared or comes off somebody. */ clean?: Grade;
  k: 'pass' | 'cross' | 'clear' | 'shot';
  x0: number; y0: number; x: number; y: number; T: number; t: number; by: number;
  to?: number; hi?: number; sp?: number; /** metres the wind or the mud takes it off its way */ wx?: number; wy?: number; /** players crowding the keeper */ crowd?: boolean; /** struck to bend, with the inside of the foot */ curl?: boolean; /** played into the space behind the defence */ behind?: boolean; res?: ShotResult; kind?: 0 | 1 | 2 | 3; q?: number; as?: number; gy?: number; /** only the keeper was in his way */ alone?: boolean; /** and what he did about him */ how?: Finish; /** he met a ball along the ground first time: hard across the goal, or pulled back to him */ met?: 'low' | 'cut'; /** struck with the right foot (1) or the left (-1) */ foot?: 1 | -1; /** and that is not his good one */ weak?: boolean; /** it only came off him: nobody meant to play it there */ off?: boolean; /** who throws himself in the way of a shot that is blocked */ on?: number; /** how much of its speed the grass and the air take: 0 is none */ drag?: number; /** how a shot was struck */ strike?: Strike;
}
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; /** who has it, or -1 */ own: number; last: number; lt: Side | undefined; f: Flight | null }
export interface Dead { k: 'kick' | 'free' | 'corner' | 'goalk' | 'pen' | 'throw'; t: Side; x: number; y: number; w: number; n: number; /** an indirect free kick */ ind?: boolean; /** who comes short for a corner */ sh?: number; /** it will be played into the box: the tall men come up */ box?: boolean; tk?: number; cel?: number; /** where his run-up begins */ mark?: [number, number]; /** when he stood there */ ready?: number; /** he is on his way to the ball */ go?: boolean }
export interface TeamStats { sh: number; on: number; xg: number; pas: number; ok: number; pos: number; cor: number; foul: number; yel: number; red: number; off: number; tack: number }
/** Sums of once-a-second measurements in open play. Divide by the counts. */
export interface ShapeSums { with: number; without: number; /** metres across the pitch with the ball */ width: number; /** height of the back line, distance from it to midfield, and team length, without the ball */ line: number; gap: number; length: number }
export interface MatchEvent { m: number; k: EventKind; t: Side; i: number; n: string; x: string; big: 0 | 1; s: [number, number] }
/** One penalty of a shoot-out */
export interface Kick { t: Side; /** who took it, by player id */ id: number; res: ShotResult; /** what it had decided: it ended the shoot-out */ last?: true }
/** `n`: how many have begun. `order`: who takes them, by place in `P`. */
export interface Shootout { first: Side; n: number; score: [number, number]; kicks: Kick[]; order: [number[], number[]] }
export type Action = /** a penalty of the shoot-out. No numbers count it. */ 'spot' | /** a centre-back goes with a striker who comes short */ 'step out' | 'pass' | 'cross' | 'clear' | 'dribble' | /** he tries to go past the keeper */ 'round' | 'shot' | 'tackle' | /** a full-back sets off past his winger: `outcome` is round or inside him */ 'run' | 'foul' | /** what the referee does without a new foul: `play on` after fair contact, or `brought back` when an advantage came to nothing */ 'call' | 'card' | 'restart' | 'sub' | 'tactics' | 'spell' | 'set piece' | 'mood' | 'slip' | 'spill' | /** a keeper and a high ball: `caught`, `punched`, `dropped` or `missed` */ 'claim' | /** he comes out of his box and is first: `cleared`, `played`, or a `poor` one */ 'sweep' | /** he has just caught it and gets it away at once */ 'throw' | /** a man sets off on a run that an idea of his manager's asks for: `outcome` is the idea */ 'idea' | /** two men change places: `who` left his, `second` takes it */ 'change';
/** One thing that happened. The analysis module reads only these. */
export interface MatchRecord {
  seq: number;
  /** match second, half, and which spell of possession */
  s: number; half: Half; spell: number;
  team: Side; action: Action; outcome: string;
  /** squad numbers: who did it, who else was involved, and the nearest opponent */
  who?: number; second?: number; opponent?: number;
  /** pitch positions in metres. The home side attacks towards x = 105. */
  from?: [number, number]; to?: [number, number];
  /** the chance it had, and what that chance was made of */
  p?: number; factors?: Record<string, number>;
  /** what a card is for, or what a foul would get one for */
  why?: Why;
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
  /** ends the break: the second half, extra time or the shoot-out begins */
  second(): void;
  tactics(t: Side, tac: Partial<Tactics>): void;
  swap(t: Side, a: number, b: number): void;
  canSub(t: Side): boolean;
  sub(t: Side, slot: number, q: SquadPlayer): boolean;
  boost(t: Side, attack: number, defence: number, calm: number): void;
  /** x and y of all 22 players, then ball x, y, height, then the match second */
  snap(): Float32Array;
}
export interface Looks { choices: number; yours: number; runs: number; yourRuns: number }
export interface Match extends MatchControls {
  t: number; half: Half; over: boolean; /** estimated added minutes for the current period */ added: number; /** the shoot-out, if there is one */ pens?: Shootout; brk: boolean; score: [number, number];
  ev: MatchEvent[]; rec: MatchRecord[]; shape: [ShapeSums, ShapeSums]; st: [TeamStats, TeamStats];
  T: { n: string; tac: Tactics; fam: number; boost: [number, number, number] }[];
  P: Actor[]; subs: [number, number]; inj: number[]; gone: Actor[]; ball: Ball;
  mom: { t: Side; i: number; res: ShotResult; g: number } | null;
  /** what each striker without the ball is up to, by place in `P` */
  going: (RunKind | WideKind | undefined)[];
  /** a keeper is going down at a striker's feet */
  smother: Smother | null;
  /** who has just touched the ball without taking it: a tackle that knocks it away, or a block. A new object each time. */
  knock: { i: number } | null;
  /** what a keeper has just done with a high ball he came for, when he did not catch it. A new object each time. */
  gloves: { i: number; how: 'punched' | 'dropped' | 'missed' } | null;
  /** the last first touch, and how well it came off. A new object each time. */
  touch: { i: number; clean: Grade } | null;
  /** over which shoulder he looks now, 1 or -1, seen from the ball round from x to y. 0 while he watches the ball. */
  glance(i: number): number;
  /** the last tackle that won the ball or did not, and how well it came off: clean when he keeps it, poor when he misses. A new object each time. */
  tackled: { i: number; clean: Grade } | null;
  /** each side's full-back who is on his way past his winger, and the man who fills the hole behind him */
  joins: [Join | null, Join | null];
  covers: [Cover | null, Cover | null];
  /** two midfielders who are treated the same take turns: who is away now, or whose turn it is */
  turns: [InTurn | null, InTurn | null];
  /** a striker has come short, and the attacking midfielder goes behind for him: places in `P`, seconds until he has seen it, and how long it counts */
  swaps: [Swap | null, Swap | null];
  /** the last man who took it with somebody at his back, and what he did. A new object each time. */
  atBack: { i: number; on: number; how: 'turns' | 'through' | 'gives' | 'held' } | null;
  /** with `secondLook`: how many choices and runs each side made, and how many of them its instructions brought about */
  looks: [Looks, Looks];
  minute(): number;
}
