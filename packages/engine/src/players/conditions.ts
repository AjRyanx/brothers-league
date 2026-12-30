/** How much of himself a player shows, from the conditions around him. Plan: Emergent Player Quality 4 and 5. Pure arithmetic: the season gathers the conditions. */
import { ATTRIBUTES, type Attribute, BALL_TRAITS, DEFENDER_TRAITS, KEEPER_TRAITS, type Attributes, type ConditionKey, type Need, NEEDS_BY, type Needs, type Player, type Playstyle, type Position, type Rng, STRIKER_TRAITS, TRAIT_NAMES, type Trait, type WeakFoot } from '@bl/shared';
import { mannerIn, repeats, stylesFor, TRAITS } from '../match/roles.ts';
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
/** A keeper is never strong for a man of his level, so what needs strength would hardly ever come up. And what every centre-back is good at would come up far too often. */
const OWN_USUALLY: Partial<Record<Trait, number>> = { 'punches it': 12, 'steps into passes': -8, 'stays on his feet': -7 };
const WIDE = /^[LR][WM]$/;
/** The two sides of one coin: nobody has both */
const NOT_BOTH: [Trait, Trait][] = [['places his shots', 'hits it hard'], ['attacks the near post', 'peels off to the far post'], ['runs the channels', 'holds the ball up'], ['runs in behind', 'holds the ball up']];
/** What makes a man himself: a playstyle for about two in three, and one or two more habits, never more than three traits in all, and none that only says again what his playstyle says. From what he is good at for a man of his level. In a position that has no playstyles yet he stays as he is. */
export function makeManner(rng: Rng, p: Pick<Player, 'position' | 'attributes' | 'ability' | 'traits' | 'foot'>): Pick<Player, 'traits' | 'style'> {
  const wide = WIDE.test(p.position), side = p.position.startsWith('L') ? 'left' : 'right', all = stylesFor(p.position).map((style) => ({ style, kind: mannerIn(style, p.position) })); if (!all.length) return { traits: p.traits };
  const mean = (l: Attribute[]) => l.reduce((a, k) => a + p.attributes[k], 0) / l.length, worth = all.map(({ kind }) => mean(kind.needs) - 0.5 * mean(kind.lacks)), usual = worth.reduce((a, b) => a + b, 0) / worth.length;
  // what most of them are good at does not make a man special. Nobody becomes what his foot or what he already likes speaks against.
  const kinds = all.map(({ style, kind }, i) => ({ style, kind, w: worth[i]! - usual - kind.usual + (wide ? 2.5 * p.traits.filter((t) => repeats(style, t, p.position)).length : 0) + rng.normal(0, 3) })).filter(({ kind }) => !(kind.inside && p.foot === side) && !(kind.never && p.traits.some((t) => kind.never!.includes(t)))).sort((a, b) => b.w - a.w), style: Playstyle | undefined = kinds.length && kinds[0]!.w > (wide ? 5 : 5.5) ? kinds[0]!.style : undefined;
  const own = (t: Trait) => !style || (!repeats(style, t, p.position) && !mannerIn(style, p.position).never?.includes(t)), traits = p.traits.filter(own); if (wide) return { traits, ...(style && { style }) };
  const wish = [...STRIKER_TRAITS, ...KEEPER_TRAITS, ...(p.position === 'CB' ? DEFENDER_TRAITS : [])].filter((t) => TRAITS[t].positions.includes(p.position)).map((t) => ({ t, w: mean(TRAITS[t].needs) - p.ability + (OWN_USUALLY[t] ?? 0) + rng.normal(0, 9) })).filter(({ t }) => own(t) && !traits.includes(t)).sort((a, b) => b.w - a.w);
  let more = Math.min(3 - traits.length, rng.pick(p.position === 'GK' ? [0, 1, 1, 1] : p.position === 'CB' ? [0, 1, 1] : [1, 1, 2]));
  for (const { t } of wish) { if (more <= 0) break; if (NOT_BOTH.some(([a, b]) => (t === a && traits.includes(b)) || (t === b && traits.includes(a)))) continue; traits.push(t); more--; }
  return { traits, ...(style && { style }) };
}
/** and with the ball */
const NOT_BOTH_FEET: [Trait, Trait][] = [...NOT_BOTH, ['cuts inside', 'goes outside'], ['crosses early', 'goes outside'], ['curls it', 'hits it hard'], ['plays short passes', 'looks for the killer pass'], ['plays short passes', 'takes him on again']];
/** pace and dribbling are what every wide man has, so what needs other things would hardly ever come up */
const USUALLY: Partial<Record<Trait, number>> = { 'cuts inside': 9, 'crosses early': 6, 'looks for the killer pass': 7, 'takes him on again': 3, 'hits it hard': 4, 'peels off to the far post': 6 };
/** One to five for his other foot. A man with a fine touch more often has two good ones, and the old one-footed winger still exists. */
export const makeWeak = (rng: Rng, p: Pick<Player, 'foot' | 'attributes'>): WeakFoot => (p.foot === 'both' ? 5 : (cl(Math.round(rng.normal(2.75 + ((p.attributes.dribbling + p.attributes.firstTouch) / 2 - 62) / 28, 0.95)), 1, 5) as WeakFoot));
/** Does this habit go with his position, his feet and his playstyle? */
function suits(p: Pick<Player, 'position' | 'style' | 'foot' | 'weak'>, t: Trait): boolean {
  const side = p.position.startsWith('L') ? 'left' : 'right', opposite = p.foot !== 'both' && p.foot !== side;
  return TRAITS[t].positions.includes(p.position) && (t !== 'cuts inside' || opposite || p.foot === 'both') && (t !== 'avoids his weaker foot' || (p.weak ?? 3) < 3) && !(p.style && (repeats(p.style, t, p.position) || mannerIn(p.style, p.position).never?.includes(t)));
}
/** The same, and it does not say the opposite of a habit he has */
export const canHave = (p: Pick<Player, 'position' | 'style' | 'foot' | 'weak' | 'traits'>, t: Trait): boolean => suits(p, t) && !NOT_BOTH_FEET.some(([a, b]) => (t === a && p.traits.includes(b)) || (t === b && p.traits.includes(a)));
/** What he likes to do with the ball at his feet, added to the traits he has: one or two for a wide man, sometimes one for the others, never more than three in all and never one that says the opposite or the same as what he has. */
export function ballTraits(rng: Rng, p: Pick<Player, 'position' | 'attributes' | 'ability' | 'traits' | 'style' | 'foot' | 'weak'>): Trait[] {
  const wide = WIDE.test(p.position), traits = [...p.traits], side = p.position.startsWith('L') ? 'left' : 'right', opposite = p.foot !== 'both' && p.foot !== side, mean = (l: Attribute[]) => l.reduce((a, k) => a + p.attributes[k], 0) / l.length;
  // for his good foot a man can only come inside when it is the inside one
  const can = (t: Trait) => suits(p, t);
  const wants = (t: Trait) => (t === 'avoids his weaker foot' ? ((p.weak ?? 3) === 1 ? 11 : 5) : mean(TRAITS[t].needs) - p.ability + (wide ? USUALLY[t] ?? (t === 'goes outside' ? (opposite ? -9 : 3) : 0) : 0)) + rng.normal(0, 8);
  const wish = [...BALL_TRAITS, ...(wide ? (['curls it', 'hits it hard', 'peels off to the far post'] as const) : [])].map((t) => ({ t, w: wants(t) })).filter(({ t }) => can(t)).sort((a, b) => b.w - a.w);
  let more = Math.min(3 - traits.length, rng.pick(wide ? [1, 1, 2] : p.position === 'GK' || p.position === 'CB' ? [0, 0, 0, 1] : [0, 1, 1]));
  for (const { t } of wish) { if (more <= 0) break; if (NOT_BOTH_FEET.some(([a, b]) => (t === a && traits.includes(b)) || (t === b && traits.includes(a)))) continue; traits.push(t); more--; }
  return traits;
}
/** The gap to his limit is his potential, spread unevenly over his attributes */
export function makeLimits(rng: Rng, p: Pick<Player, 'attributes' | 'ability' | 'potential'>): Attributes {
  const room = p.potential - p.ability;
  return Object.fromEntries(ATTRIBUTES.map((k) => [k, Math.round(cl(p.attributes[k] - SHIFT.ordinary * reach(k) + Math.max(0, room * reach(k) ** 0.5 + rng.normal(0, 1 + room * 0.2)), 1, 99))])) as Attributes;
}
