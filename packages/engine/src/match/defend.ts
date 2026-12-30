/** Defending: where and how hard the team presses, which way it pushes them, whom it marks, and a place for everybody when the ball is near either goal. The match and the pitch on the Team page both ask this file, so they cannot disagree. */
import { isShape, placesOf } from './formations.ts';
import type { Formation, Group, SquadPlayer, Tactics } from './types.ts';

/** What one man does about one of theirs, and the way he is to be shown */
export type Care = 'close' | 'two' | 'leave' | 'weak';
/** `id` is the player's in the save. In a match against anybody else it means nothing. */
export interface Watch { id: number; how: Care }
/** How the team defends. Everything left out is normal. How hard it presses is `press`: one man, two, or four. */
export interface Defending {
  /** where the first man goes to the ball: at their box, around halfway, or in the own half */
  start?: 'high' | 'mid' | 'low';
  /** the way they are pushed: inside, to the side, or onto one chosen flank */
  push?: 'in' | 'any' | 'out' | 'left' | 'right';
  /** what starts the press: always, a bad touch or a pass back, a ball to the wing, or a central pass */
  trigger?: 'always' | 'slip' | 'wide' | 'middle';
  /** areas, men close to the ball, or everybody his own man */
  marking?: 'space' | 'near' | 'men';
  /** the full-back goes out to stop crosses, or stays by the post */
  theirs?: 'stop' | 'any' | 'box';
  trap?: boolean;
  /** other places without the ball: while it is in their last third, and while it is in the own */
  high?: Formation; deep?: Formation;
  /** up to three of theirs */
  watch?: Watch[];
}
export type Pressing = 'high' | 'mid' | 'low';
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Teams saved before this was a choice of its own start where their pressing did */
export const startOf = (tac: Pick<Tactics, 'start' | 'press'>): Pressing => tac.start ?? (['low', 'mid', 'high'] as const)[tac.press];
/** Metres from the own goal at which the first man goes to the ball */
export const FRONT: Record<Pressing, number> = { high: 106, mid: 62, low: 44 };
/** 0 in the own half, 1 around halfway, 2 at their box */
export const frontOf = (tac: Pick<Tactics, 'start' | 'press'>): number => ({ low: 0, mid: 1, high: 2 })[startOf(tac)];
/** How much of the place for this moment counts, 0 to 1: `high` with the ball in their last third, `deep` with it in the own */
export const momentOf = (tac: Pick<Tactics, 'high' | 'deep'>, ball: number): { form?: Formation; u: number } => {
  const up = tac.high ? cl((ball - 58) / 8, 0, 1) : 0, down = tac.deep ? cl((46 - ball) / 9, 0, 1) : 0;
  return up ? { form: tac.high, u: up } : down ? { form: tac.deep, u: down } : { u: 0 };
};
/** metres between two settings of the defensive line, without the ball */
export const LINE_STEP = 8;
export interface Stand { group: Group; hu: number; hv: number; /** his job without the ball: metres up or back, and how wide */ hold: number; across: number; duty: number; line: number; compact: number; /** see `frontOf`, or between two of them while it settles */ front: number; ment: number; push?: Defending['push']; /** metres per step of the line, if the caller has a setting for it */ step?: number }
/** Where a man stands without the ball, before anybody is marked: metres from his own goal line and from the left touchline. Only the defensive line moves the men at the back, never mentality or pressing. */
export function standAt(s: Stand, place: { hu: number; hv: number; u: number }, ball: number, across: number): [number, number] {
  const u = place.u, hu = s.hu + (place.hu - s.hu) * u, hv = s.hv + (place.hv - s.hv) * u, back = hu < 0.3, job = 1 - u, low = 1 - cl(s.front, 0, 1);
  let x = hu * 52.5 + ball * 0.5 - 5 + (s.line - 1) * (s.step ?? LINE_STEP) * cl((ball - 5) / 25, 0.4, 1) + (s.duty * 2.5 + s.hold) * job;
  if (!back) x += s.ment * (s.ment > 0 ? 4 : 2) + (s.front > 1 ? (s.front - 1) * (hu - 0.3) * 7 : 0) - low * 3 - (s.compact - 1) * (hu - 0.3) * 10;
  // a pushed-in opponent meets men out wide, one pushed out meets them in the middle
  const wide = s.push === 'in' ? (back ? 1.06 : 1.14) : s.push === 'out' ? (back ? 0.98 : 0.91) : 1;
  const y = 34 + (hv - 0.5) * 66 * (0.7 - (s.compact - 1) * 0.12) * (1 + (s.across - 1) * job) * wide + (across - 34) * 0.42;
  if (low > 0 && ball < 62) x = Math.min(x, ball + (s.group === 'ST' ? 8 : 1) + (1 - low) * 9);
  if (s.group !== 'ST' && ball < 60) x = Math.min(x, ball + 9);
  return [cl(x, 4, 90), y];
}
/** What the men at the back look at when they decide how high to stand */
export interface AtBack { /** metres from the own goal */ ball: number; line: number; /** how far the nearest of them is from the man on the ball. None: the ball is on its way */ room?: number; /** the ball goes back towards the other goal, metres a second */ back: number; /** where a ball in the air comes down */ lands?: number }
/** The height the last line agrees on. The chosen line comes first. Then what any back four does: up together when the ball goes back or the man on it is pressed, a few metres down when he has time to look up, and down at once for a ball over the top. */
export function heightOf(plan: number, s: AtBack): number {
  const far = cl((s.ball - 30) / 12, 0, 1); let x = plan;
  if (s.back > 2) x += cl(s.back - 2, 0, 6) * 0.5 * far;
  else if (s.room !== undefined) x += (s.room > 4 ? -cl(s.room - 4, 0, 5) * 0.6 : 1.2) * far * (s.ball > 78 ? 0 : 1);
  if (s.lands !== undefined && s.lands < x + 2) x = Math.min(x, s.lands - 1);
  return Math.max(4, Math.min(x, s.ball + 2));
}
/** The place a slot has in this moment, and how much it counts */
export function momentPlace(tac: Pick<Tactics, 'high' | 'deep'>, slot: number, ball: number): { hu: number; hv: number; u: number } {
  const m = momentOf(tac, ball), f = m.form ? placesOf(m.form)[slot] : undefined;
  return f ? { hu: f[1], hv: f[2], u: m.u } : { hu: 0, hv: 0, u: 0 };
}
/** What the team does about this opponent */
export const careFor = (watch: readonly Watch[] | undefined, q: Pick<SquadPlayer, 'id' | 'num'>): Care | undefined => (watch?.length ? watch.find((w) => w.id === (q.id ?? q.num))?.how : undefined);
/** Everything wrong with these choices. Never trusts what it is given. */
export function defendProblems(x: Defending): string[] {
  const one = (v: unknown, of: readonly unknown[]) => v === undefined || of.includes(v), out: string[] = [], w = x.watch as unknown;
  if (!one(x.start, ['high', 'mid', 'low']) || !one(x.push, ['in', 'any', 'out', 'left', 'right']) || !one(x.trigger, ['always', 'slip', 'wide', 'middle']) || !one(x.marking, ['space', 'near', 'men']) || !one(x.theirs, ['stop', 'any', 'box']) || !one(x.trap, [true, false])) out.push('Unknown choice for defending');
  for (const f of [x.high, x.deep]) if (f !== undefined && (typeof f !== 'string' || !isShape(f))) out.push('A formation needs ten players on ten different spots');
  if (w !== undefined && (!Array.isArray(w) || w.length > 3 || w.some((e) => !e || typeof e !== 'object' || !Number.isInteger(e.id) || !['close', 'two', 'leave', 'weak'].includes(e.how)) || new Set(w.map((e) => e.id)).size !== w.length || w.filter((e) => e.how === 'two').length > 1)) out.push('Unknown instruction against one of their men');
  return out;
}
