/** Starting an attack and moving up: who stands where while the team builds, and which way it goes. The match and the pitch on the Team page both ask this file, so they cannot disagree. */
import { placesOf } from './formations.ts';
import { lastRow, whoDoes } from './attack.ts';
import type { RoleId } from './roles.ts';
import type { Tactics } from './types.ts';

/** How attacks start and move up. Everything left out is normal. */
export interface Building {
  /** what the keeper does with the ball */
  keeperBall?: 'short' | 'mixed' | 'long';
  /** who helps the centre-backs start it: nobody, a midfielder between them, a full-back beside them, or two players */
  extra?: 'none' | 'mid' | 'back' | 'two';
  /** with an opponent close, in the team's own half and a little beyond: short passes through them, or a ball over them */
  pressed?: 'through' | 'mixed' | 'over';
  /** where they gather and look first */
  way?: 'left' | 'any' | 'middle' | 'right' | 'flanks';
  /** long passes to the other side: 0 rarely, 1 normal, 2 often */
  switches?: 0 | 1 | 2;
  /** taking on the man in front: 0 seldom, 1 normal, 2 often */
  takeOn?: 0 | 1 | 2;
}
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
type Told = Pick<Tactics, 'form' | 'formIn' | 'roles' | 'rolesIn' | 'duty' | 'dutyIn' | 'far' | 'near' | 'ideas' | 'backsStay' | 'extra' | 'extraWho' | 'extraWho2'>;
/** The slots that could be the extra man, best first: the deepest midfielder, or the full-back who goes forward least */
export function extraMen(tac: Told, kind: 'mid' | 'back' | 'two'): number[] {
  const places = placesOf(tac.formIn || tac.form), jobs = whoDoes(tac);
  return places
    .flatMap(([group], i) => ((kind === 'mid' ? group === 'CM' : kind === 'back' ? group === 'FB' : group === 'CM' || group === 'FB') ? [i] : []))
    .sort((a, b) => (kind === 'back' ? jobs[a]!.far - jobs[b]!.far : places[a]![1] - places[b]![1] || jobs[a]!.far - jobs[b]!.far) || a - b);
}
/** Who it is now: the manager's man while he stands where the job is, or the best of them */
export function extraMan(tac: Told): number | undefined {
  if (!tac.extra || tac.extra === 'none') return undefined;
  const men = extraMen(tac, tac.extra); return tac.extraWho !== undefined && men.includes(tac.extraWho) ? tac.extraWho : men[0];
}
/** All slots helping at the back (1 for mid/back, up to 2 for two) */
export function extraPair(tac: Told): number[] {
  if (!tac.extra || tac.extra === 'none') return [];
  if (tac.extra !== 'two') { const one = extraMan(tac); return one !== undefined ? [one] : []; }
  const men = extraMen(tac, 'two');
  if (!men.length) return [];
  const first = tac.extraWho !== undefined && men.includes(tac.extraWho) ? tac.extraWho : men[0]!;
  const rest = men.filter((i) => i !== first);
  const second = tac.extraWho2 !== undefined && rest.includes(tac.extraWho2) ? tac.extraWho2 : rest[0];
  return second !== undefined ? [first, second] : [first];
}
/** Who starts attacks, from left to right, worked out once */
export interface Starters { keeper: 'short' | 'mixed' | 'long'; extra?: number; extras: number[]; /** the centre-backs and the extra men, from left to right */ row: number[]; high: number[]; way: 'left' | 'any' | 'middle' | 'right' | 'flanks' }
export function startersOf(tac: Told, end: Required<Building>): Starters {
  const places = placesOf(tac.formIn || tac.form), extras = extraPair(tac), backs = places.flatMap(([g], i) => (g === 'DC' ? [i] : [])).sort((a, b) => places[a]![2] - places[b]![2]);
  let row = backs.slice();
  for (const ex of extras) {
    const [g, , v] = places[ex]!;
    if (g === 'CM') row = [...row.slice(0, Math.floor(row.length / 2)), ex, ...row.slice(Math.floor(row.length / 2))];
    else row = v < 0.5 ? [ex, ...row] : [...row, ex];
  }
  return { keeper: end.keeperBall, ...(extras[0] !== undefined && { extra: extras[0] }), extras, row, high: places.map((p) => p[1]), way: end.way };
}
/** Metres from the own goal line and from the left touchline while the attack starts. `x` and `y` are his usual place. */
export function startAt(s: Starters, slot: number, ball: number, line: number, keeperHas: boolean, x: number, y: number): [number, number] {
  if (keeperHas && s.keeper === 'long') return [Math.max(x, 28 + s.high[slot]! * 48), y]; // everybody moves up first
  const at = s.row.indexOf(slot), short = keeperHas && s.keeper === 'short', n = s.row.length;
  if (at < 0) return [x, y];
  // with an extra man they stand in one row until the ball is near halfway. For a short ball from the keeper they split to the edges of the box
  const u = short ? 1 : s.extra === undefined ? 0 : cl((52 - ball) / 10, 0, 1);
  if (!u || n < 2) return [x, y];
  const wide = n > 4 ? 26 : n > 3 ? 23 : 18, X = Math.min(lastRow(line, ball), Math.max(ball + 9, 14)), Y = 34 + (at / (n - 1) - 0.5) * 2 * wide;
  return [x + (X - x) * u, y + (Y - y) * u];
}
/** Where a man stands when the team goes one way: midfielders and forwards gather there, but whoever is wide on the far side stays there for the switch */
export function gather(way: Starters['way'], high: number, ball: number, y: number): number {
  if (way === 'any' || high < 0.28 || ball < 30) return y;
  const u = cl((ball - 30) / 12, 0, 1);
  if (way === 'middle') return y + (34 - y) * 0.3 * u;
  if (way === 'flanks') {
    const side = y < 34 ? -1 : 1, off = Math.abs(y - 34);
    return off < 3 ? y : cl(y + side * 7 * u * cl((30 - off) / 22, 0, 1), 4, 64);
  }
  const side = way === 'left' ? -1 : 1, off = (y - 34) * side;
  return off < -18 ? y : cl(y + side * 9 * u * cl((30 - off) / 22, 0, 1), 4, 64);
}
/** How far to the side the team wants to go a place is: 1 is right there, -1 the other end. */
export const towards = (way: Starters['way'], y: number): number => (way === 'any' ? 0 : way === 'middle' ? 1 - Math.abs(y - 34) / 13 : way === 'flanks' ? cl((Math.abs(y - 34) - 10) / 18, -1, 1) : cl(((y - 34) * (way === 'left' ? -1 : 1)) / 20, -1, 1));
/** Roles that keep to what the table says, even when nobody told them anything: they come inside and stay behind the ball */
export const INSIDE: readonly (RoleId | undefined)[] = ['inverted full-back', 'wide playmaker'];
/** Everything wrong with these choices. Never trusts what it is given. */
export function buildProblems(x: Building & { extraWho?: unknown; extraWho2?: unknown; leads?: unknown }): string[] {
  const one = (v: unknown, of: readonly unknown[]) => v === undefined || of.includes(v), slot = (n: unknown) => n === undefined || n === null || (Number.isInteger(n) && (n as number) > 0 && (n as number) < 11);
  return one(x.keeperBall, ['short', 'mixed', 'long']) && one(x.extra, ['none', 'mid', 'back', 'two']) && one(x.pressed, ['through', 'mixed', 'over']) && one(x.way, ['left', 'any', 'middle', 'right', 'flanks']) && one(x.switches, [0, 1, 2]) && one(x.takeOn, [0, 1, 2]) && slot(x.extraWho) && slot(x.extraWho2) && slot(x.leads) ? [] : ['Unknown choice for starting an attack or moving up'];
}
