/** What a season remembers about each player, and the conditions that follow from it. Everything comes from selections and match records. Plan: Emergent Player Quality 4 to 7. */
import { type Attribute, type ConditionKey, type Need, type Player, type Position, type Unit, UNIT_OF } from '@bl/shared';
import { placesOf, slotsOf } from '../match/formations.ts';
import { type Duty, type RoleId, ROLES, TRAITS } from '../match/roles.ts';
import type { Ask, Formation, Match, Shape, Side } from '../match/types.ts';
import { needIn, ORDINARY, type Scores, SHIFT, shiftOf, showingAt } from '../players/conditions.ts';
import { NEEDED } from '../tactics/manager.ts';
import type { PresetId } from '../tactics/presets.ts';
import { usualShape } from './generate.ts';

const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
export interface Memory {
  /** last six jobs he started in */
  jobs: string[];
  /** touches, and balls played into space for him, against what is usual for his position. 1 is usual. */
  ball: number; space: number;
  /** the coach's trust in him, 0 to 1 */
  trust: number;
  /** how his matches have gone against what was expected, in rating points */
  belief: number;
  /** his recent level against an ordinary day, in points, and the best and worst it has been */
  now: number; best: number; worst: number;
  /** his last set of conditions, and matches in which each need could be judged */
  scores: Scores; seen: number;
  /** the teammate he plays best beside */
  partner?: number;
  /** what he showed in each match, for looking back */
  history: { round: number; over: number; scores: Scores }[];
}
export const freshMemory = (): Memory => ({ jobs: [], ball: 1, space: 1, trust: 0.5, belief: 0, now: 0, best: 0, worst: 0, scores: { role: 0.5, style: 0.5, coach: 0.5, people: 0.5, confidence: 0.5 }, seen: 0, history: [] });

/* ---- understanding between two players, 0 to 100 ---- */
export const PAIRS = { newcomer: 20, most: 90, growth: 0.04, apart: 0.25, floor: 10, ordinary: 60 };
export type Pairs = Map<number, number>;
/** ids are club x 1000 + a number, so two of them fit safely in one key */
export const pairKey = (a: number, b: number): number => (a < b ? a * 1e6 + b : b * 1e6 + a);
export const understanding = (pairs: Pairs, a: number, b: number): number => pairs.get(pairKey(a, b)) ?? PAIRS.newcomer;
export function grow(pairs: Pairs, together: readonly number[][], squad: readonly number[]): void {
  const met = new Set<number>();
  for (const [a, b, share] of together) { const k = pairKey(a!, b!), u = pairs.get(k) ?? PAIRS.newcomer; met.add(k); pairs.set(k, u + (PAIRS.most - u) * PAIRS.growth * share!); }
  for (let i = 0; i < squad.length; i++) for (let j = i + 1; j < squad.length; j++) { const k = pairKey(squad[i]!, squad[j]!), u = pairs.get(k); if (u !== undefined && !met.has(k)) pairs.set(k, Math.max(PAIRS.floor, u - PAIRS.apart)); }
}
/** the slots nearest to each slot, closest first */
const NEAR = new Map<string, number[][]>();
/** over both formations, if there are two */
export function nearestSlots(form: Formation, formIn: Formation = form): number[][] {
  const key = `${form}/${formIn}`;
  let out = NEAR.get(key);
  if (!out) {
    const f = placesOf(form), g = placesOf(formIn), one = (x: typeof f, a: number, b: number) => Math.hypot((x[a]![1] - x[b]![1]) * 105, (x[a]![2] - x[b]![2]) * 68), d = (a: number, b: number) => one(f, a, b) + one(g, a, b);
    out = f.map((_, i) => f.map((_, j) => j).filter((j) => j !== i).sort((a, b) => d(i, a) - d(i, b) || a - b));
    if (NEAR.size > 1000) NEAR.clear();
    NEAR.set(key, out);
  }
  return out;
}

/* ---- the five conditions ---- */
/** What is normal, measured over whole seasons, so that 0.5 means ordinary. Per 90 minutes where it counts something. */
export const USUAL = {
  touches: { GK: 18, CB: 38, RB: 45, LB: 45, RWB: 48, LWB: 48, DM: 44, CM: 85, RM: 74, LM: 74, AM: 76, RW: 64, LW: 64, ST: 63 } as Record<Position, number>,
  space: { GK: 0, CB: 0, RB: 0, LB: 0, RWB: 0, LWB: 0, DM: 0, CM: 0, RM: 0.21, LM: 0.21, AM: 0, RW: 0.38, LW: 0.38, ST: 0.49 } as Record<Position, number>,
  rating: { GK: 6.71, CB: 6.33, RB: 6.63, LB: 6.63, RWB: 6.69, LWB: 6.69, DM: 6.54, CM: 6.87, RM: 6.7, LM: 6.7, AM: 6.83, RW: 6.73, LW: 6.73, ST: 7.04 } as Record<Position, number>,
  /** average duty, -1 defend to 1 attack */
  duty: { GK: 0, CB: -1, RB: 0.1, LB: 0.1, RWB: -0.3, LWB: -0.3, DM: -1, CM: 0.1, RM: 0, LM: 0, AM: 0, RW: 0, LW: 0, ST: 0.6 } as Record<Position, number>,
  /** rating points for each point of strength over the opponent */
  strength: 0.0145,
};
const ORDINARY_LEADER = 6;
/** The average before centring and how far to spread around it, measured over seasons: for a player with that need, and for one with no need there */
export const CENTRE: Record<Need | ConditionKey, [number, number]> = { role: [0.52, 3.0], style: [0.46, 2.3], coach: [0.57, 2.6], people: [0.71, 2.0], confidence: [0.49, 1.5], 'a clear role': [0.62, 2.4], freedom: [0.51, 2.2], 'the ball': [0.49, 1.6], space: [0.37, 1.6], backing: [0.66, 2.0], teaching: [0.51, 2.4], 'a trusted partner': [0.61, 2.3], 'a leader': [0.49, 2.2], involvement: [0.50, 1.5], 'the big stage': [0.53, 1.8] };
export interface Setting {
  xi: readonly Player[]; form: Formation; roles: readonly RoleId[]; duty: readonly Duty[]; /** the same with the ball. Without these, both are the same. */ formIn?: Formation; rolesIn?: readonly RoleId[]; dutyIn?: readonly Duty[]; asks?: Map<number, Ask[]>;
  memory: (id: number) => Memory; pairs: Pairs;
  /** matches in the current system, team strength, and how big the match is from 0 to 1 */
  tenure: number; level: number; stage: number;
  /** the style, how bold the team is (-1 to 1), and how good the coach is with each unit */
  style: PresetId; ment: number; teaches: Record<Unit, number>;
}
/** How well a role suits the kind of player he is, against his own level and not against other clubs. 0.5 is normal. */
export function suits(p: Player, role: RoleId, pos: Position, duty: Duty): number {
  const shape = usualShape(pos, p.ability), gap = mean(ROLES[role].needs.map((k: Attribute) => p.attributes[k] - p.ability - shape[k]));
  return cl(0.42 + gap * 0.045 - p.traits.filter((t) => TRAITS[t].clash(role, duty)).length * 0.25, 0, 1);
}
/** Whether a club's football asks for what he is good at, for a player like him */
export function suitsStyle(p: Player, style: PresetId, pos: Position): number {
  const shape = usualShape(pos, p.ability);
  return cl(0.5 + mean(NEEDED[style].map((k) => p.attributes[k] - p.ability - shape[k])) * 0.05, 0, 1);
}
/** What a job is called: his position and role with the ball, and his position without it when that is another one */
export const jobName = (posIn: Position, roleIn: RoleId, pos: Position): string => `${posIn}/${roleIn}${pos === posIn ? '' : `/${pos}`}`;
/** The conditions around one player tonight. `slot` is where he plays; without one he waits on the bench. */
export function scoresFor(p: Player, slot: number | undefined, x: Setting): Scores {
  const m = x.memory(p.id), slots = slotsOf(x.form), pos = slot === undefined ? p.position : slots[slot]!, role = slot === undefined ? undefined : x.roles[slot]!, duty = slot === undefined ? 0 : x.duty[slot]!;
  // his job is what he does with the ball; without it he has a second one
  const posIn = slot === undefined ? pos : slotsOf(x.formIn ?? x.form)[slot]!, roleIn = slot === undefined ? undefined : (x.rolesIn ?? x.roles)[slot]!, dutyIn = slot === undefined ? 0 : (x.dutyIn ?? x.duty)[slot]!;
  const mates = slot === undefined ? x.xi.filter((_, i) => UNIT_OF[slots[i]!] === UNIT_OF[pos]) : nearestSlots(x.form, x.formIn)[slot]!.slice(0, 4).map((i) => x.xi[i]!), bonds = mates.filter((q) => q.id !== p.id).map((q) => understanding(x.pairs, p.id, q.id)).sort((a, b) => b - a);
  const unit = x.xi.filter((q, i) => q.id !== p.id && UNIT_OF[slots[i]!] === UNIT_OF[pos] || (UNIT_OF[pos] === 'Keeper' && UNIT_OF[slots[i]!] === 'Defence'));
  const steady = m.jobs.length ? m.jobs.filter((j) => j === jobName(posIn, roleIn!, pos)).length / m.jobs.length : 0.6, fit = role ? (x.rolesIn ? 0.7 * suits(p, roleIn!, posIn, dutyIn) + 0.3 * suits(p, role, pos, duty) : suits(p, role, pos, duty)) : 0.4, asked = x.asks?.get(slot ?? -1)?.length ?? 0;
  const special: Record<Need, () => number> = {
    'a clear role': () => cl(steady * 0.85 - 0.12, 0, 1), freedom: () => cl(0.5 + (dutyIn - USUAL.duty[posIn]) * 0.3 + x.ment * 0.3 - asked * 0.15, 0, 1),
    'the ball': () => cl(0.5 + (m.ball - 1) * 1.6, 0, 1), space: () => cl(0.5 + (m.space - 1) * 0.6, 0, 1),
    backing: () => cl(m.trust, 0, 1), teaching: () => teach,
    'a trusted partner': () => cl((bonds[0] ?? PAIRS.newcomer) / 60 - 0.75, 0, 1), 'a leader': () => cl(0.5 + (Math.max(0, ...unit.map((q) => q.attributes.leadership)) - x.level - ORDINARY_LEADER) * 0.025, 0, 1),
    involvement: () => belief, 'the big stage': () => x.stage,
  };
  // a coach needs time with a system before his teaching tells
  const teach = cl(0.5 + (x.teaches[UNIT_OF[pos]] - 0.5) * 0.9 - (1 - Math.min(1, x.tenure / 14)) * 0.25, 0, 1), style = pos === 'GK' ? 0.5 : suitsStyle(p, x.style, pos), belief = cl(0.5 + m.belief * 0.9, 0, 1), together = cl((mean(bonds.slice(0, 3)) - PAIRS.ordinary) / 60 + 0.5, 0, 1);
  const general: Scores = { role: 0.5 * fit + 0.5 * cl(steady * 0.85 - 0.12, 0, 1), style: style - (1 - Math.min(1, x.tenure / 14)) * 0.15, coach: 0.5 * m.trust + 0.5 * teach, people: together, confidence: belief };
  const out = {} as Scores;
  for (const c of Object.keys(general) as ConditionKey[]) { const n = needIn(p.needs, c); const raw = n ? 0.3 * general[c] + 0.7 * special[n]() : general[c], [middle, spread] = CENTRE[n ?? c]; out[c] = cl(ORDINARY + (raw - middle) * spread, 0, 1); }
  return out;
}
/** Everybody's conditions, shift and best partner for one team */
export function tonight(x: Setting): { scores: Scores; shift: number; partner?: number }[] {
  return x.xi.map((p, i) => {
    const scores = scoresFor(p, i, x), partner = nearestSlots(x.form, x.formIn)[i]!.slice(0, 4).map((j) => x.xi[j]!.id).sort((a, b) => understanding(x.pairs, p.id, b) - understanding(x.pairs, p.id, a))[0];
    return { scores, shift: shiftOf(p.needs, scores), partner };
  });
}

/* ---- after the match ---- */
export const LEARN = { ball: 0.25, belief: 0.3, now: 0.25, idle: 0.08, trust: 0.2, distrust: 0.25, poor: 6.2 };
export interface Seen { id: number; minutes: number; touches: number; space: number; rating: number }
/** What each player did, read from the event record */
export function watch(m: Match, t: Side): Seen[] {
  const end = 90, off = new Map(m.rec.filter((e) => e.action === 'sub' && e.team === t).map((e) => [e.second!, Math.min(90, Math.floor(e.s / 60) + 1)]));
  const people = [...m.P, ...m.gone].filter((a) => a.t === t && a.q.id !== undefined), count = new Map(people.map((a) => [a.num, { touches: 0, space: 0 }]));
  for (const e of m.rec) {
    if (e.team !== t) continue;
    if (e.who !== undefined && (e.action === 'pass' || e.action === 'cross' || e.action === 'shot' || e.action === 'dribble')) { const c = count.get(e.who); if (c) c.touches++; }
    // one that is cut out has the opponent who did it in `second`
    if (e.action === 'pass' && e.factors?.through && e.outcome === 'complete' && e.second !== undefined) { const c = count.get(e.second); if (c) c.space++; }
  }
  return people.map((a) => ({ id: a.q.id!, minutes: Math.max(0, (off.get(a.num) ?? end) - a.came), rating: a.rt, ...count.get(a.num)! }));
}
/** Where he played, what it was worth to him, and what he takes from it */
export function remember(m: Memory, x: Seen, [pos, posIn]: readonly [Position, Position], started: string | undefined, edge: number): void {
  if (started) m.jobs = [...m.jobs.slice(-5), started];
  const w = Math.min(1, x.minutes / 90);
  if (w < 0.25) return;
  m.ball += (cl(x.touches / w / USUAL.touches[posIn] - edge * 0.006, 0.3, 2) - m.ball) * LEARN.ball * w;
  if (USUAL.space[posIn]) m.space += (cl(x.space / w / USUAL.space[posIn], 0, 3) - m.space) * LEARN.ball * w;
  m.belief += (x.rating - (USUAL.rating[pos] + USUAL.rating[posIn]) / 2 - edge * USUAL.strength - m.belief) * LEARN.belief * w;
}
/** The number everybody sees: his recent level in the conditions he has had */
export const ovrOf = (p: Player, m: Memory): number => showingAt(p, SHIFT.ordinary + m.now);
/** Needs become clear with matches: the main one after about six, the second after about twelve */
export const known = (p: Player, m: Memory): { main?: Need; second?: Need } => ({ main: m.seen >= 6 ? p.needs.main : undefined, second: m.seen >= 12 ? p.needs.second : undefined });
