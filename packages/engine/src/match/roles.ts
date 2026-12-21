/** The 20 roles with the ball and the 10 jobs without it. Each is a small set of habits, never a bonus. Plan: Tactical Catalogue 3 and 4. */
import type { Attribute, Position, Trait } from '@bl/shared';

/** Jobs without the ball. A goalkeeper keeps his own two roles in both phases. */
export type OutRole = 'hold shape' | 'press' | 'lead the press' | 'screen' | 'cover' | 'step out' | 'track back' | 'stay up' | 'tuck in' | 'guard the wing';
export type RoleId = OutRole
  | 'goalkeeper' | 'sweeper keeper' | 'central defender' | 'ball-playing defender' | 'full-back' | 'wing-back' | 'anchor' | 'ball-winner' | 'deep playmaker' | 'box-to-box'
  | 'central midfielder' | 'advanced playmaker' | 'winger' | 'inside forward' | 'attacking midfielder' | 'target forward' | 'poacher' | 'complete forward' | 'pressing forward' | 'deep-lying forward';
/** -1 defend, 0 support, 1 attack */
export type Duty = -1 | 0 | 1;
export interface Habits {
  /** metres further forward with the ball, and without it */
  push: number; hold: number;
  /** metres he drops towards the ball when his team builds from the back */
  drop: number;
  /** how wide he stands: 1 is normal, below 1 inside, above 1 on the touchline */
  wide: number;
  /** how often he makes runs, against normal */
  runs: number;
  /** arrives in the box late when the ball is high up the pitch */
  late: number;
  /** how much he likes to shoot, dribble, cross, play it simple or play it forward */
  shoot: number; dribble: number; cross: number; simple: number; forward: number;
  /** metres closer he counts as being when the team picks who closes down */
  press: number;
  /** how wide he stands without the ball: 1 is normal */
  across: number;
}
export const NEUTRAL: Readonly<Habits> = Object.freeze({ push: 0, hold: 0, drop: 0, wide: 1, runs: 1, late: 0, shoot: 0, dribble: 0, cross: 0, simple: 0, forward: 0, press: 0, across: 1 });
export interface Role { positions: Position[]; duties: Duty[]; needs: Attribute[]; habits: Partial<Habits>; /** a job without the ball */ out?: true }
const FB: Position[] = ['RB', 'LB'], WB: Position[] = ['RWB', 'LWB'], W: Position[] = ['RM', 'LM', 'RW', 'LW'], ANY: Duty[] = [-1, 0, 1];
export const ROLES: Record<RoleId, Role> = {
  goalkeeper: { positions: ['GK'], duties: [-1, 0], needs: ['reflexes', 'handling', 'aerial'], habits: {} },
  'sweeper keeper': { positions: ['GK'], duties: [0], needs: ['reflexes', 'acceleration', 'distribution', 'composure'], habits: { push: 7 } },
  'central defender': { positions: ['CB'], duties: [-1], needs: ['tackling', 'heading', 'positioning', 'strength'], habits: { simple: 0.002 } },
  'ball-playing defender': { positions: ['CB'], duties: [-1, 0], needs: ['passing', 'composure', 'vision', 'tackling'], habits: { forward: 0.008 } },
  'full-back': { positions: [...FB, ...WB], duties: [-1, 0, 1], needs: ['tackling', 'stamina', 'pace', 'crossing'], habits: {} },
  'wing-back': { positions: [...WB, ...FB], duties: [0, 1], needs: ['stamina', 'pace', 'crossing', 'workRate'], habits: { push: 5, wide: 1.08, cross: 0.003, hold: 1 } },
  anchor: { positions: ['DM'], duties: [-1], needs: ['positioning', 'tackling', 'composure'], habits: { push: -5, hold: -2, runs: 0, simple: 0.003 } },
  'ball-winner': { positions: ['DM', 'CM'], duties: [-1, 0], needs: ['tackling', 'aggression', 'workRate', 'stamina'], habits: { press: 3, simple: 0.003, runs: 0.5 } },
  'deep playmaker': { positions: ['DM', 'CM'], duties: [-1, 0], needs: ['passing', 'vision', 'composure', 'firstTouch'], habits: { drop: 7, push: -3, forward: 0.007, runs: 0.2 } },
  'box-to-box': { positions: ['CM'], duties: [0], needs: ['stamina', 'workRate', 'passing', 'finishing'], habits: { late: 1, runs: 2, dribble: 0.002 } },
  'central midfielder': { positions: ['CM', 'DM'], duties: [-1, 0, 1], needs: ['passing', 'positioning', 'stamina'], habits: {} },
  'advanced playmaker': { positions: ['CM', 'AM'], duties: [0, 1], needs: ['vision', 'passing', 'dribbling', 'firstTouch'], habits: { push: 3, forward: 0.009, late: 0.4 } },
  winger: { positions: W, duties: [0, 1], needs: ['pace', 'dribbling', 'crossing', 'acceleration'], habits: { wide: 1.12, cross: 0.006, dribble: 0.004 } },
  'inside forward': { positions: W, duties: [0, 1], needs: ['dribbling', 'finishing', 'pace', 'composure'], habits: { wide: 0.62, shoot: 0.004, dribble: 0.003, late: 1, cross: -0.004 } },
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
  'guard the wing': { out: true, positions: [...FB, ...WB, ...W], duties: ANY, needs: ['pace', 'tackling', 'stamina'], habits: { across: 1.2 } },
};
/** The roles a position offers in one phase of the game */
export const rolesFor = (pos: Position, withBall: boolean): RoleId[] => (Object.keys(ROLES) as RoleId[]).filter((r) => ROLES[r].positions.includes(pos) && (pos === 'GK' || !ROLES[r].out === withBall));
/** What a player likes to do, whatever his role. Plan: Emergent Player Quality 4. */
export const TRAITS: Record<Trait, { positions: Position[]; needs: Attribute[]; habits: Partial<Habits>; /** what fights it */ clash: (role: RoleId, duty: Duty) => boolean }> = {
  'runs in behind': { positions: ['ST', ...W, 'AM'], needs: ['pace', 'acceleration'], habits: { runs: 1.5 }, clash: (r) => r === 'deep-lying forward' || r === 'target forward' || r === 'deep playmaker' },
  'likes to dribble': { positions: [...W, 'AM', 'ST', ...WB], needs: ['dribbling', 'pace'], habits: { dribble: 0.002 }, clash: (_, d) => d === -1 },
  'shoots from distance': { positions: ['CM', 'AM', ...W, 'ST', 'DM'], needs: ['shooting'], habits: { shoot: 0.003 }, clash: (r, d) => d === -1 || r === 'anchor' },
  'plays short passes': { positions: ['CB', 'DM', 'CM', 'AM'], needs: ['passing', 'firstTouch'], habits: { simple: 0.002 }, clash: (r) => r === 'advanced playmaker' || r === 'ball-playing defender' },
  'plays long balls': { positions: ['CB', 'DM', 'CM', ...FB], needs: ['passing', 'vision'], habits: { forward: 0.004 }, clash: (r) => r === 'ball-winner' || r === 'anchor' },
  'drops deep': { positions: ['ST', 'AM', 'CM'], needs: ['passing', 'vision'], habits: { drop: 3, push: -2 }, clash: (r, d) => r === 'poacher' || (d === 1 && r !== 'advanced playmaker') },
  'gets stuck in': { positions: ['DM', 'CM', 'CB', ...FB, 'ST'], needs: ['aggression', 'workRate'], habits: { press: 1.5 }, clash: (r) => r === 'deep playmaker' || r === 'poacher' },
  'holds position': { positions: ['CB', 'DM', 'CM', ...FB], needs: ['positioning'], habits: { runs: 0.5, push: -1 }, clash: (r, d) => d === 1 || r === 'box-to-box' || r === 'wing-back' },
};
/** Traits add to a role's habits. Runs and width multiply. */
export function habitsOf(role?: RoleId, traits?: readonly Trait[]): Habits {
  if (!role && !traits?.length) return NEUTRAL;
  const h: Habits = { ...NEUTRAL, ...(role && ROLES[role].habits) };
  for (const t of traits ?? []) for (const [k, v] of Object.entries(TRAITS[t].habits) as [keyof Habits, number][]) h[k] = k === 'runs' || k === 'wide' ? h[k] * v : h[k] + v;
  return h;
}
