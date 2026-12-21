/** Shapes, position groups and squad picking. The named shapes with coordinates are ported from Harrow Bay's engine.js. */
import type { Position } from '@bl/shared';
import type { Formation, Group, Shape, Skill, SquadPlayer, Style } from './types.ts';

/** [position group, how far forward, how far across], both from 0 to 1 */
const FORMS: Record<string, [Group, number, number][]> = {
  // [position, how far forward, how far across]
  '4-4-2': [
    ['GK', 0.04, 0.5],
    ['FB', 0.22, 0.12],
    ['DC', 0.17, 0.36],
    ['DC', 0.17, 0.64],
    ['FB', 0.22, 0.88],
    ['WG', 0.5, 0.1],
    ['CM', 0.42, 0.38],
    ['CM', 0.42, 0.62],
    ['WG', 0.5, 0.9],
    ['ST', 0.7, 0.4],
    ['ST', 0.7, 0.6],
  ],
  '4-3-3': [
    ['GK', 0.04, 0.5],
    ['FB', 0.23, 0.12],
    ['DC', 0.17, 0.36],
    ['DC', 0.17, 0.64],
    ['FB', 0.23, 0.88],
    ['CM', 0.35, 0.5],
    ['CM', 0.46, 0.3],
    ['CM', 0.46, 0.7],
    ['WG', 0.64, 0.13],
    ['WG', 0.64, 0.87],
    ['ST', 0.73, 0.5],
  ],
  '4-2-3-1': [
    ['GK', 0.04, 0.5],
    ['FB', 0.22, 0.12],
    ['DC', 0.17, 0.36],
    ['DC', 0.17, 0.64],
    ['FB', 0.22, 0.88],
    ['CM', 0.36, 0.36],
    ['CM', 0.36, 0.64],
    ['WG', 0.57, 0.12],
    ['CM', 0.56, 0.5],
    ['WG', 0.57, 0.88],
    ['ST', 0.73, 0.5],
  ],
  '4-5-1': [
    ['GK', 0.04, 0.5],
    ['FB', 0.21, 0.12],
    ['DC', 0.17, 0.36],
    ['DC', 0.17, 0.64],
    ['FB', 0.21, 0.88],
    ['WG', 0.49, 0.1],
    ['CM', 0.41, 0.3],
    ['CM', 0.36, 0.5],
    ['CM', 0.41, 0.7],
    ['WG', 0.49, 0.9],
    ['ST', 0.7, 0.5],
  ],
  '3-5-2': [
    ['GK', 0.04, 0.5],
    ['DC', 0.17, 0.26],
    ['DC', 0.15, 0.5],
    ['DC', 0.17, 0.74],
    ['FB', 0.4, 0.07],
    ['CM', 0.45, 0.31],
    ['CM', 0.35, 0.5],
    ['CM', 0.45, 0.69],
    ['FB', 0.4, 0.93],
    ['ST', 0.7, 0.4],
    ['ST', 0.7, 0.6],
  ],
  '5-4-1': [
    ['GK', 0.04, 0.5],
    ['FB', 0.23, 0.09],
    ['DC', 0.16, 0.3],
    ['DC', 0.14, 0.5],
    ['DC', 0.16, 0.7],
    ['FB', 0.23, 0.91],
    ['WG', 0.46, 0.14],
    ['CM', 0.38, 0.38],
    ['CM', 0.38, 0.62],
    ['WG', 0.46, 0.86],
    ['ST', 0.68, 0.5],
  ],
  '5-3-2': [
    ['GK', 0.04, 0.5],
    ['FB', 0.25, 0.09],
    ['DC', 0.16, 0.3],
    ['DC', 0.14, 0.5],
    ['DC', 0.16, 0.7],
    ['FB', 0.25, 0.91],
    ['CM', 0.41, 0.3],
    ['CM', 0.35, 0.5],
    ['CM', 0.41, 0.7],
    ['ST', 0.68, 0.4],
    ['ST', 0.68, 0.6],
  ],
  '4-1-4-1': [
    ['GK', 0.04, 0.5],
    ['FB', 0.22, 0.12],
    ['DC', 0.17, 0.36],
    ['DC', 0.17, 0.64],
    ['FB', 0.22, 0.88],
    ['CM', 0.31, 0.5],
    ['WG', 0.52, 0.1],
    ['CM', 0.46, 0.36],
    ['CM', 0.46, 0.64],
    ['WG', 0.52, 0.9],
    ['ST', 0.72, 0.5],
  ],
};
const FIT: Record<Group, Partial<Record<Group, number>>> = {
  DC: { FB: 0.9, CM: 0.86, WG: 0.72, ST: 0.74 },
  FB: { DC: 0.9, WG: 0.9, CM: 0.86, ST: 0.74 },
  CM: { DC: 0.85, FB: 0.86, WG: 0.9, ST: 0.85 },
  WG: { FB: 0.86, CM: 0.88, ST: 0.91, DC: 0.7 },
  ST: { WG: 0.9, CM: 0.84, DC: 0.72, FB: 0.72 },
  GK: {},
};
export const posFit = (p: Group, slot: Group): number => (p === slot ? 1 : p === 'GK' || slot === 'GK' ? 0.45 : (FIT[p][slot] ?? 0.75));
/** The position each slot asks for. The home side attacks to the right, so low "across" numbers are its left. */
const SLOTS: Record<string, Position[]> = {
  '4-4-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST'],
  '4-3-3': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'CM', 'CM', 'LW', 'RW', 'ST'],
  '4-2-3-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'CM', 'LW', 'AM', 'RW', 'ST'],
  '4-5-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'DM', 'CM', 'RM', 'ST'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'LWB', 'CM', 'DM', 'CM', 'RWB', 'ST', 'ST'],
  '5-3-2': ['GK', 'LWB', 'CB', 'CB', 'CB', 'RWB', 'CM', 'DM', 'CM', 'ST', 'ST'],
  '4-1-4-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'LM', 'CM', 'CM', 'RM', 'ST'],
  '5-4-1': ['GK', 'LWB', 'CB', 'CB', 'CB', 'RWB', 'LM', 'CM', 'CM', 'RM', 'ST'],
};

/* ---- the grid: 25 spots for custom shapes ----
   A spot is row x 10 + lane. Rows run from 1 (defence) to 5 (up front), lanes from 1 (left) to 5 (right). */
/** The ready-made shapes, by the spots of slots 1 to 10 */
export const NAMED: Record<string, number[]> = {
  '4-4-2': [11, 12, 14, 15, 31, 32, 34, 35, 52, 54], '4-3-3': [11, 12, 14, 15, 23, 32, 34, 51, 55, 53], '4-2-3-1': [11, 12, 14, 15, 22, 34, 41, 43, 45, 53],
  '3-5-2': [12, 13, 14, 21, 32, 23, 34, 25, 52, 54], '5-3-2': [11, 12, 13, 14, 15, 32, 23, 34, 52, 54], '4-1-4-1': [11, 12, 14, 15, 23, 31, 32, 34, 35, 53],
  '3-2-5': [12, 13, 14, 22, 24, 51, 42, 44, 55, 53], '2-3-5': [21, 12, 14, 25, 23, 42, 44, 51, 55, 53], '4-2-4': [11, 12, 14, 15, 22, 24, 51, 55, 52, 54],
  '3-4-3': [12, 13, 14, 31, 32, 34, 35, 51, 55, 53], '4-2-2-2': [11, 12, 14, 15, 22, 24, 42, 44, 52, 54],
};
export const ROWS = ['Defence', 'In front of the defence', 'Midfield', 'Behind the strikers', 'Up front'] as const;
const LINES: Position[][] = [['LB', 'CB', 'CB', 'CB', 'RB'], ['LWB', 'DM', 'DM', 'DM', 'RWB'], ['LM', 'CM', 'CM', 'CM', 'RM'], ['LW', 'AM', 'AM', 'AM', 'RW'], ['LW', 'ST', 'ST', 'ST', 'RW']];
const HEIGHT = [0.17, 0.33, 0.43, 0.56, 0.72], WIDE = [0.22, 0.37, 0.5, 0.57, 0.65], EDGE = [0.12, 0.08, 0.1, 0.12, 0.13];
const OF: Record<Position, Group> = { GK: 'GK', CB: 'DC', RB: 'FB', LB: 'FB', RWB: 'FB', LWB: 'FB', DM: 'CM', CM: 'CM', AM: 'CM', RM: 'WG', LM: 'WG', RW: 'WG', LW: 'WG', ST: 'ST' };
export const isSpot = (s: number): boolean => s >= 11 && s <= 55 && s % 10 >= 1 && s % 10 <= 5;
/** What a spot asks for, given who else is in the shape: a full-back beside three centre-backs is a wing-back */
export function positionAt(spot: number, spots: readonly number[]): Position {
  const pos = LINES[Math.floor(spot / 10) - 1]![(spot % 10) - 1]!;
  return spot < 20 && (pos === 'LB' || pos === 'RB') && [12, 13, 14].every((s) => spots.includes(s)) ? (`${pos[0]}WB` as Position) : pos;
}
/** Where a spot is. Men in the middle of a row make room for each other. */
export function placeAt(spot: number, spots: readonly number[]): [number, number] {
  const row = Math.floor(spot / 10) - 1, lane = spot % 10, wing = lane === 1 || lane === 5, mates = [2, 3, 4].filter((l) => spots.includes((row + 1) * 10 + l)).length, three = mates === 3;
  if (wing) return [WIDE[row]! + (row === 0 && [12, 13, 14].every((s) => spots.includes(s)) ? 0.03 : 0), lane === 1 ? EDGE[row]! : 1 - EDGE[row]!];
  const off = lane === 3 ? 0 : (three ? (row === 0 ? 0.23 : 0.21) : row === 0 ? 0.14 : row === 4 ? 0.1 : 0.14) * (lane === 2 ? -1 : 1);
  return [HEIGHT[row]! - (row === 0 && three && lane === 3 ? 0.02 : 0), 0.5 + off];
}
interface Layout { places: [Group, number, number][]; slots: Position[]; /** grid spots of slots 1 to 10. Harrow Bay's two extra shapes have none. */ spots: number[]; name: string }
const known = new Map<Formation, Layout>();
const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((s) => b.includes(s));
/** The ten spots of a custom shape, or nothing if the text is not one */
function read(form: Formation): number[] | undefined {
  if (typeof form !== 'string' || form.length !== 29) return undefined;
  const spots = form.split(' ').map(Number);
  return spots.length === 10 && spots.every(isSpot) && new Set(spots).size === 10 && spots.join(' ') === form ? spots : undefined;
}
function make(form: Formation): Layout | undefined {
  const spots = Object.hasOwn(NAMED, form) ? NAMED[form]! : read(form);
  if (Object.hasOwn(FORMS, form)) return { places: FORMS[form]!, slots: SLOTS[form]!, spots: spots ?? [], name: form };
  if (!spots) return undefined;
  const name = Object.keys(NAMED).find((n) => same(NAMED[n]!, spots)), exact = name !== undefined ? FORMS[name] : undefined, slots: Position[] = ['GK', ...spots.map((s) => positionAt(s, spots))];
  // the same spots as a ready-made shape are exactly that shape, whoever stands where
  const places = spots.map((s, i): [Group, number, number] => { const f = exact?.[NAMED[name!]!.indexOf(s) + 1]; return f ? [f[0], f[1], f[2]] : [OF[slots[i + 1]!], ...placeAt(s, spots)]; });
  const rows = [1, 2, 3, 4, 5].map((r) => spots.filter((s) => Math.floor(s / 10) === r).length).filter(Boolean);
  return { places: [['GK', 0.04, 0.5], ...places], slots, spots, name: name ?? rows.join('-') };
}
function layout(form: Formation): Layout {
  let x = known.get(form);
  if (!x) {
    x = make(form);
    if (!x) throw new Error(`${String(form).slice(0, 40)} is not a shape`);
    if (known.size > 5000) known.clear();
    known.set(form, x);
  }
  return x;
}
export const isShape = (form: unknown): form is Formation => typeof form === 'string' && (known.has(form) || make(form) !== undefined);
/** [position group, how far forward, how far across] of each slot */
export const placesOf = (form: Formation): [Group, number, number][] => layout(form).places;
/** the position each slot asks for */
export const slotsOf = (form: Formation): Position[] => layout(form).slots;
export const spotsOf = (form: Formation): number[] => layout(form).spots;
/** What to call it: a ready-made name, or how many men stand in each row */
export const shapeName = (form: Formation): string => layout(form).name;
/** A ready-made shape nobody has changed */
export const isPreset = (form: Formation): boolean => Object.hasOwn(NAMED, layout(form).name);
/** Ten spots in slot order as a formation. A ready-made shape in its own order goes by its name. */
export const formOf = (spots: readonly number[]): Formation => Object.keys(NAMED).find((n) => NAMED[n]!.every((s, i) => s === spots[i])) ?? spots.join(' ');
export const asShape = (x: Formation | Shape): Shape => (typeof x === 'string' ? { form: x } : x);
/** What each slot asks for without the ball, and with it */
export const jobsOf = (x: Shape): [Position, Position][] => { const out = slotsOf(x.form), into = slotsOf(x.formIn ?? x.form); return out.map((p, i) => [p, into[i]!]); };
/** What each man is picked for: his place in the base shape, or both phases when there is none */
export const pickedFor = (x: Shape): [Position, Position][] => (x.base ? slotsOf(x.base).map((p) => [p, p]) : jobsOf(x));
export const slotFit = (q: SquadPlayer, form: Formation, slot: number): number => (q.fits ? q.fits[slotsOf(form)[slot]!] : posFit(q.pos, placesOf(form)[slot]![0]));
/** What each style means on the pitch. pass 0 short to 2 direct, press 0 low to 2 high, line 0 deep to 2 high */
export const PLAYS: Record<'poss' | 'press' | 'counter' | 'block', Style> = {
  poss: { pass: 0, press: 1, line: 1, low: 0 },
  press: { pass: 1, press: 2, line: 2, low: 0 },
  counter: { pass: 2, press: 0, line: 0, low: 0 },
  block: { pass: 1, press: 0, line: 0, low: 1 },
};
export const SKILLS: readonly Skill[] = ['pac', 'str', 'sta', 'tec', 'pas', 'sho', 'def', 'vis', 'kee'];
const ROLE_WEIGHTS: Record<Group, Partial<Record<Skill, number>>> = {
  GK: { kee: 8, vis: 1, pas: 1 },
  DC: { def: 5, str: 3, vis: 1.5, pac: 1.5, pas: 1 },
  FB: { def: 3.5, pac: 2.5, sta: 1.5, pas: 1.5, tec: 1.5 },
  CM: { pas: 3.5, vis: 2.5, tec: 2, def: 1.5, sta: 1.5 },
  WG: { pac: 3, tec: 3, pas: 2, sho: 1.5, sta: 1 },
  ST: { sho: 4.5, pac: 2, str: 1.5, tec: 2, vis: 0.5 },
};
/** How good a player is in a position group, 0 to 100 */
export const worth = (q: SquadPlayer, role: Group): number =>
  skillFor(q, role) * Math.max(posFit(q.pos, role), q.pos2 ? posFit(q.pos2, role) * 0.98 : 0);
/** The same for one slot of a shape, using the 14 positions when the player has them */
export const worthAt = (q: SquadPlayer, form: Formation, slot: number): number => {
  const role = placesOf(form)[slot]![0];
  return q.fits ? skillFor(q, role) * slotFit(q, form, slot) : worth(q, role);
};
/** How good he is in a slot over both formations */
export const worthIn = (q: SquadPlayer, x: Shape, slot: number): number => (x.formIn && x.formIn !== x.form ? (worthAt(q, x.form, slot) + worthAt(q, x.formIn, slot)) / 2 : worthAt(q, x.form, slot));
const skillFor = (q: SquadPlayer, role: Group): number => {
  const w = ROLE_WEIGHTS[role];
  let a = 0,
    b = 0;
  for (const [k, x] of Object.entries(w) as [Skill, number][]) {
    a += q.s[k] * x;
    b += x;
  }
  return a / b;
};
/** The strongest eleven for a shape, position by position */
export function bestXI(sq: readonly SquadPlayer[], form: Formation): { xi: SquadPlayer[]; bench: SquadPlayer[] } {
  const left = sq.slice(),
    val = (q: SquadPlayer, r: Group) => worth(q, r) * (0.75 + (0.25 * (q.cond ?? 100)) / 100) * (0.97 + (q.mor ?? 50) / 1700),
    slots = placesOf(form).map((f, i) => [f[0], i] as const),
    xi: SquadPlayer[] = [];
  for (const r of ['GK', 'ST', 'DC', 'FB', 'CM', 'WG'] as const)
    for (const [p, i] of slots)
      if (p === r) {
        left.sort((a, b) => val(b, r) - val(a, r));
        const chosen = left.shift();
        if (!chosen) throw new Error('A team needs at least eleven players');
        xi[i] = chosen;
      }
  return { xi, bench: left };
}
