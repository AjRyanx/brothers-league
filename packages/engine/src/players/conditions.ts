/** How much of himself a player shows, from the conditions around him. Plan: Emergent Player Quality 4 and 5. Pure arithmetic: the season gathers the conditions. */
import { ATTRIBUTES, type Attribute, type Attributes, type ConditionKey, type Need, NEEDS_BY, type Needs, type Player, type Position, type Rng, TRAIT_NAMES, type Trait } from '@bl/shared';
import { TRAITS } from '../match/roles.ts';
import { rate } from './ratings.ts';

export const CONDITIONS = Object.keys(NEEDS_BY) as ConditionKey[];
/** Each from 0 to 1. 0.5 is normal for a player like him. */
export type Scores = Record<ConditionKey, number>;
export const SHIFT = { worst: -10, span: 13, /** an ordinary situation */ ordinary: -4, /** share that reaches pace, strength and stamina */ body: 0.25, main: 3, second: 2, shrugs: 0.5, /** a main need below this keeps him at `held` or worse */ unmet: 0.2, held: -3 };
/** the score that gives an ordinary shift */
export const ORDINARY = (SHIFT.ordinary - SHIFT.worst) / SHIFT.span;
const BODY = new Set<Attribute>(['pace', 'acceleration', 'strength', 'stamina', 'jumping']);
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const conditionOf = (n: Need): ConditionKey => CONDITIONS.find((c) => (NEEDS_BY[c] as readonly Need[]).includes(n))!;
export const needIn = (n: Needs, c: ConditionKey): Need | undefined => (conditionOf(n.main) === c ? n.main : conditionOf(n.second) === c ? n.second : undefined);
export const weightOf = (n: Needs, c: ConditionKey): number => (conditionOf(n.main) === c ? SHIFT.main : conditionOf(n.second) === c ? SHIFT.second : n.shrugs === c ? SHIFT.shrugs : 1);
/** Points his conditions take off or add to what he has built, -10 to +3 */
export function shiftOf(n: Needs, s: Scores): number {
  let sum = 0, weight = 0;
  for (const c of CONDITIONS) { const w = weightOf(n, c); sum += w * cl(s[c], 0, 1); weight += w; }
  const shift = SHIFT.worst + (SHIFT.span * sum) / weight;
  return s[conditionOf(n.main)] < SHIFT.unmet ? Math.min(shift, SHIFT.held) : shift;
}
const reach = (k: Attribute) => (BODY.has(k) ? SHIFT.body : 1);
/** What he has developed. Attributes are kept as he shows them on an ordinary day. */
export const builtOf = (p: Player): Attributes => Object.fromEntries(ATTRIBUTES.map((k) => [k, Math.min(p.limits[k], p.attributes[k] - SHIFT.ordinary * reach(k))])) as Attributes;
/** What he shows with this shift, never above his limit */
export function showing(p: Player, shift: number): Attributes {
  const over = shift - SHIFT.ordinary, a = {} as Attributes;
  for (const k of ATTRIBUTES) a[k] = cl(p.attributes[k] + over * reach(k), 1, p.limits[k]);
  return a;
}
export const showingAt = (p: Player, shift: number, pos: Position = p.position): number => rate(showing(p, shift), pos);
/** How sharp he is in a match, from -1.2 to 1.4. An ordinary day is 0. */
export const sharpness = (shift: number): number => (shift - SHIFT.ordinary) / 5;
/** What moves him most, for and against him, compared with an ordinary day */
export function reasons(n: Needs, s: Scores): { condition: ConditionKey; pull: number }[] {
  const total = CONDITIONS.reduce((a, c) => a + weightOf(n, c), 0);
  return CONDITIONS.map((condition) => ({ condition, pull: ((s[condition] - ORDINARY) * weightOf(n, condition) * SHIFT.span) / total })).sort((a, b) => a.pull - b.pull);
}

/** What a player can need, by position. Never by how good he is. */
const canNeed = (n: Need, pos: Position): boolean =>
  pos === 'GK' ? !['freedom', 'the ball', 'space'].includes(n) : n === 'space' ? ['ST', 'RW', 'LW', 'RM', 'LM'].includes(pos) : n === 'freedom' ? pos !== 'CB' : n === 'the ball' ? pos !== 'ST' : true;
export function makeNeeds(rng: Rng, pos: Position): Needs {
  const all = CONDITIONS.flatMap((c) => [...NEEDS_BY[c]] as Need[]).filter((n) => canNeed(n, pos)), main = rng.pick(all), second = rng.pick(all.filter((n) => conditionOf(n) !== conditionOf(main)));
  return { main, second, shrugs: rng.pick(CONDITIONS.filter((c) => c !== conditionOf(main) && c !== conditionOf(second))) };
}
/** None, one or two, from what his position does and what he is good at for himself */
export function makeTraits(rng: Rng, p: Pick<Player, 'position' | 'attributes' | 'ability'>): Trait[] {
  const out: Trait[] = [], fits = TRAIT_NAMES.filter((t) => TRAITS[t].positions.includes(p.position)), wish = (t: Trait) => TRAITS[t].needs.reduce((a, k) => a + p.attributes[k], 0) / TRAITS[t].needs.length - p.ability + rng.normal(0, 8);
  const ranked = fits.map((t) => ({ t, w: wish(t) })).sort((a, b) => b.w - a.w);
  for (const { t } of ranked.slice(0, rng.pick([0, 1, 1, 2]))) if (!(t === 'plays long balls' && out.includes('plays short passes')) && !(t === 'plays short passes' && out.includes('plays long balls'))) out.push(t);
  return out;
}
/** The gap to his limit is his potential, spread unevenly over his attributes */
export function makeLimits(rng: Rng, p: Pick<Player, 'attributes' | 'ability' | 'potential'>): Attributes {
  const room = p.potential - p.ability;
  return Object.fromEntries(ATTRIBUTES.map((k) => [k, Math.round(cl(p.attributes[k] - SHIFT.ordinary * reach(k) + Math.max(0, room * reach(k) ** 0.5 + rng.normal(0, 1 + room * 0.2)), 1, 99))])) as Attributes;
}
