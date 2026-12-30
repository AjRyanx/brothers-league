/** Turns the 23 attributes into what the match engine reads, and into ratings. Plan: Match Engine Model 4, Positions and Units 3. */
import type { Attribute, Attributes, Foot, Player, Position } from '@bl/shared';
import { POSITIONS } from '@bl/shared';
import type { Group, Own, Skill } from '../match/types.ts';

type Mix = [Attribute, number][];
const MIX: Record<Skill, Mix> = {
  pac: [['pace', 0.6], ['acceleration', 0.4]],
  str: [['strength', 0.5], ['heading', 0.3], ['jumping', 0.2]],
  sta: [['stamina', 0.8], ['workRate', 0.2]],
  tec: [['dribbling', 0.5], ['firstTouch', 0.5]],
  pas: [['passing', 0.8], ['crossing', 0.2]],
  sho: [['finishing', 0.5], ['shooting', 0.3], ['composure', 0.2]],
  def: [['tackling', 0.5], ['positioning', 0.4], ['aggression', 0.1]],
  vis: [['vision', 0.6], ['composure', 0.2], ['positioning', 0.2]],
  kee: [['reflexes', 0.4], ['handling', 0.35], ['aerial', 0.25]],
};
const mix = (a: Attributes, m: Mix) => m.reduce((sum, [k, w]) => sum + a[k] * w, 0);
export function toSkills(a: Attributes, keeper: boolean): Record<Skill, number> {
  const s = Object.fromEntries(Object.entries(MIX).map(([k, m]) => [k, mix(a, m)])) as Record<Skill, number>;
  if (keeper) s.pas = a.distribution;
  return s;
}
/** how good a man is all round. Aggression is temperament and not quality: good players have more of it only because they have more of everything, and without this the best division would foul the most. */
const LEVEL: Attribute[] = ['passing', 'dribbling', 'firstTouch', 'tackling', 'heading', 'vision', 'composure', 'positioning', 'pace', 'strength', 'stamina', 'jumping'];
/** What a defender does with each of his own attributes, which `def` and `str` blend into one number */
export function ownSkills(a: Attributes): Own {
  const def = mix(a, MIX.def), str = mix(a, MIX.str), level = LEVEL.reduce((sum, k) => sum + a[k], 0) / LEVEL.length;
  return { tackle: a.tackling - def, read: a.positioning - def, air: (a.heading + a.jumping) / 2 - str, bite: 62 + a.aggression - level, work: a.workRate,
    dribble: a.dribbling - mix(a, MIX.tec), touch: a.firstTouch - mix(a, MIX.tec), shot: a.shooting * 0.8 + a.composure * 0.2 - mix(a, MIX.sho), finish: a.finishing * 0.75 + a.composure * 0.25 - mix(a, MIX.sho), quick: a.acceleration - mix(a, MIX.pac),
    calm: a.composure - mix(a, MIX.sho), leap: a.jumping - mix(a, MIX.sho), hard: a.shooting * 0.6 + a.strength * 0.4 - mix(a, MIX.sho), head: a.heading * 0.65 + a.jumping * 0.35 - mix(a, MIX.sho),
    reflex: a.reflexes - mix(a, MIX.kee), hands: a.handling - mix(a, MIX.kee), high: a.aerial - mix(a, MIX.kee),
    eye: a.vision - mix(a, MIX.vis), place: a.positioning - mix(a, MIX.vis), cool: a.composure - mix(a, MIX.vis) };
}
export const crossing = (a: Attributes): number => a.crossing * 0.8 + a.passing * 0.2;

export const GROUP_OF: Record<Position, Group> = {
  GK: 'GK', CB: 'DC', RB: 'FB', LB: 'FB', RWB: 'FB', LWB: 'FB', DM: 'CM', CM: 'CM', AM: 'CM', RM: 'WG', LM: 'WG', RW: 'WG', LW: 'WG', ST: 'ST',
};
const back = { def: 3.5, pac: 2.5, sta: 1.5, pas: 1.5, tec: 1.5 }, wingBack = { def: 2.5, pac: 2.5, sta: 2, pas: 2, tec: 2 };
const wide = { pac: 2.5, tec: 2.5, pas: 2.5, sta: 1.5, def: 1 }, winger = { pac: 3, tec: 3, pas: 1.5, sho: 2, sta: 1 };
/** What each position needs. A rating is the weighted average. */
export const NEEDS: Record<Position, Partial<Record<Skill, number>>> = {
  GK: { kee: 8, vis: 1, pas: 1 }, CB: { def: 5, str: 3, vis: 1.5, pac: 1.5, pas: 1 },
  RB: back, LB: back, RWB: wingBack, LWB: wingBack,
  DM: { def: 3.5, pas: 2.5, vis: 2, sta: 1.5, str: 1 }, CM: { pas: 3.5, vis: 2.5, tec: 2, def: 1.5, sta: 1.5 }, AM: { tec: 3, vis: 3, pas: 2.5, sho: 2 },
  RM: wide, LM: wide, RW: winger, LW: winger, ST: { sho: 4.5, pac: 2, str: 1.5, tec: 2, vis: 0.5 },
};
/** How good these attributes are for a position, 1 to 100, before counting how well he knows it */
export function rate(a: Attributes, pos: Position): number {
  const s = toSkills(a, pos === 'GK');
  let sum = 0, weight = 0;
  for (const [k, w] of Object.entries(NEEDS[pos]) as [Skill, number][]) { sum += s[k] * w; weight += w; }
  return sum / weight;
}

/** What a keeper's own reflexes, handling and aerial are held against: the finishing, shooting and composure of the strikers on the pitch tonight, both sides'.
 * `under` is how far an ordinary keeper's three sit below an ordinary striker's (`keeperUnder`). */
export function keeperBar(men: readonly { pos: Group; s: Record<Skill, number> }[], under: number): number {
  const up = men.filter((p) => p.pos === 'ST'), from = up.length ? up : men.filter((p) => p.pos !== 'GK');
  return from.reduce((a, p) => a + p.s.sho, 0) / from.length - under;
}

export const NATURAL = 1, COMFORTABLE = 0.9, COVER = 0.82, OUT_OF_PLACE = 0.72, EMERGENCY = 0.45, WRONG_SIDE = 0.04;
const pairs = (...p: string[]) => new Set(p.flatMap((x) => { const [a, b] = x.split('-'); return [`${a}-${b}`, `${b}-${a}`]; }));
const NEAR = pairs('RB-RWB', 'RWB-RM', 'RM-RW', 'DM-CM', 'CM-AM', 'RB-RB', 'RWB-RWB', 'RM-RM', 'RW-RW');
const FAR = pairs('CB-RB', 'CB-DM', 'RB-RM', 'RWB-RW', 'CM-RM', 'AM-RM', 'AM-RW', 'AM-ST', 'RW-ST');
const LEFT = new Set<Position>(['LB', 'LWB', 'LM', 'LW']), RIGHT = new Set<Position>(['RB', 'RWB', 'RM', 'RW']);
const toRight = (p: Position) => (LEFT.has(p) ? `R${p.slice(1)}` : p) as Position;
/** How well somebody whose natural position is `from` plays `to` without having learned it */
export function basicFit(from: Position, to: Position, foot: Foot): number {
  if (from === to) return NATURAL;
  if (from === 'GK' || to === 'GK') return EMERGENCY;
  const key = `${toRight(from)}-${toRight(to)}`, fit = NEAR.has(key) ? COMFORTABLE : FAR.has(key) ? COVER : OUT_OF_PLACE;
  const wrongSide = foot !== 'both' && ((LEFT.has(from) && RIGHT.has(to)) || (RIGHT.has(from) && LEFT.has(to)) || (!LEFT.has(from) && !RIGHT.has(from) && ((LEFT.has(to) && foot === 'right') || (RIGHT.has(to) && foot === 'left'))));
  return fit - (wrongSide ? WRONG_SIDE : 0);
}
export const fitAt = (p: Player, to: Position): number => Math.max(p.learned[to] ?? 0, basicFit(p.position, to, p.foot));
/** Position familiarity should matter in a match, but only a quarter of the raw fit gap should reduce a player's rating. A trained secondary position stays close to natural; an emergency position still carries a clear cost. */
export const matchFit = (fit: number): number => 1 - (1 - fit) * 0.25;
export const allFits = (p: Player) => Object.fromEntries(POSITIONS.map((x) => [x, matchFit(fitAt(p, x))])) as Record<Position, number>;
/** How good a player is in a position today, counting how well he knows it */
export const ratingAt = (p: Player, pos: Position): number => rate(p.attributes, pos) * matchFit(fitAt(p, pos));
/** Over both formations: half for the position without the ball, half for the one with it */
export const overBoth = (job: readonly [Position, Position], f: (pos: Position) => number): number => (job[0] === job[1] ? f(job[0]) : (f(job[0]) + f(job[1])) / 2);
export const ratingIn = (p: Player, job: readonly [Position, Position]): number => overBoth(job, (pos) => ratingAt(p, pos));
