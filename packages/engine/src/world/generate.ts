/** Makes a world from a seed: 32 clubs and their players. Plan: sections 3.2, 3.6 and 9, and the Economy tab. */
import { ATTRIBUTES, type Attribute, type Attributes, createRng, type Foot, type Player, type Position, type Rng } from '@bl/shared';
import type { Formation, Skill } from '../match/types.ts';
import { basicFit, COMFORTABLE, COVER, NATURAL, NEEDS, OUT_OF_PLACE, rate } from '../players/ratings.ts';
import { ballTraits, makeLimits, makeManner, makeNeeds, makeTraits, makeWeak } from '../players/conditions.ts';
import { chooseSystem, makeProfile, type Profile, type System } from '../tactics/manager.ts';
import { CLUBS, type ClubIdentity, NAMES } from './names.ts';
import type { Coaches } from './people.ts';

/** The two divisions, and 3 for the clubs abroad: the Giants, who play no league. See `giants.ts`. */
export type Where = 1 | 2 | 3;
export interface Club extends ClubIdentity { id: number; reputation: number; capacity: number; division: Where; /** the shape and style he starts the season with */ form: Formation; system: System; manager: Profile; squad: Player[] }
export interface World { seed: string; /** the year the season starts */ year: number; clubs: Club[]; /** by club: the coaches of those a person runs. Never saved with the world. */ coaches?: ReadonlyMap<number, Coaches>; /** and how good their physios are, 0 to 1 */ physios?: ReadonlyMap<number, number> }

/** Kick-off times are drawn from this: other ones each year. The first year keeps those it always had. */
export const timesOf = (w: Pick<World, 'seed' | 'year'>): string => (w.year === WORLD.firstYear ? w.seed : `${w.seed}/${w.year}`);
/** Two divisions of so many clubs, and so many computer clubs change places each summer (The Crown v2). After matchday `cut` the table is cut in two groups of `group`, who then play among themselves until matchday `rounds`. */
export const LEAGUE = { clubs: 16, move: 2, cut: 15, group: 8, rounds: 29 };
export const WORLD = {
  firstYear: 2026,
  /** average overall of the starters, from reputation */
  starters: { 1: (r: number) => 61.5 + 0.245 * r, 2: (r: number) => 41 + 0.53 * r, /** abroad, on the scale of Division 1 */ 3: (r: number) => 61.5 + 0.245 * r },
  /** how much weaker the second and third choice in a position are */
  depthDrop: [0, 5, 9], depthSpread: 2.5, attributeSpread: 6, athleticLevel: 70,
};
/** Best to worst. The brothers choose among the similar clubs in the middle. */
export const REPUTATION = { 1: [90, 84, 79, 74, 70, 66, 63, 60, 56, 55, 54, 51, 46, 42, 39, 35], 2: [52, 50, 48, 47, 45, 44, 42, 40, 38, 36, 34, 32, 29, 27, 25, 22], /** abroad: a little above the best at home */ 3: [98, 97, 96, 95, 94, 93] };
/** how many starters a position has in the squads this makes */
export const startersAt = (pos: Position): number => (pos === 'CB' || pos === 'CM' ? 2 : 1);
const SQUAD: [Position, number][] = [['GK', 3], ['CB', 5], ['RB', 2], ['LB', 2], ['DM', 2], ['CM', 3], ['AM', 1], ['ST', 3]];
export const WIDE: Record<'midfield' | 'wings', [Position, number][]> = { midfield: [['RM', 2], ['LM', 2]], wings: [['RW', 2], ['LW', 2]] };
const NUMBERS: Record<Position, number[]> = { GK: [1, 13], RB: [2], LB: [3], CB: [5, 6], DM: [4], CM: [8, 18], AM: [10], RM: [7], RW: [7], LM: [11], LW: [11], ST: [9, 19], RWB: [2], LWB: [3] };

const SKILL_PARTS: Record<Skill, Attribute[]> = {
  pac: ['pace', 'acceleration'], str: ['strength', 'jumping', 'heading'], sta: ['stamina', 'workRate'], tec: ['dribbling', 'firstTouch'], pas: ['passing', 'crossing'],
  sho: ['finishing', 'shooting', 'composure'], def: ['tackling', 'positioning', 'aggression'], vis: ['vision', 'composure', 'positioning'], kee: ['reflexes', 'handling', 'aerial', 'distribution'],
};
/** How far each attribute normally sits from a player's overall */
function shapeOf(pos: Position): Attributes {
  const keeper = pos === 'GK', shape = Object.fromEntries(ATTRIBUTES.map((a) => [a, keeper ? -32 : -14])) as Attributes, needs = NEEDS[pos], top = Math.max(...Object.values(needs));
  for (const [k, weight] of Object.entries(needs) as [Skill, number][]) for (const a of SKILL_PARTS[k]) shape[a] = Math.max(shape[a], -8 + (weight / top) * 12);
  for (const a of SKILL_PARTS.kee) shape[a] = keeper ? 0 : -60;
  if (['CB', 'DM', 'CM', 'AM', 'ST'].includes(pos)) shape.crossing -= 10;
  shape.leadership = shape.aggression = -10;
  return shape;
}
/** Where each attribute of a player of this level normally sits, against his overall */
const USUAL_SHAPE = new Map<string, Attributes>();
export function usualShape(pos: Position, overall: number): Attributes {
  const level = Math.round(overall), key = `${pos}/${level}`; // from the rounded level, so it never matters who asks first
  let s = USUAL_SHAPE.get(key);
  if (!s) { s = shapeOf(pos); for (const k of ['pace', 'acceleration', 'stamina'] as const) s[k] += (WORLD.athleticLevel - level) * 0.5; USUAL_SHAPE.set(key, s); }
  return s;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function makeAttributes(rng: Rng, pos: Position, overall: number, age: number): Attributes {
  const shape = shapeOf(pos), a = {} as Attributes;
  for (const k of ATTRIBUTES) a[k] = overall + shape[k] + rng.normal(0, WORLD.attributeSpread);
  // lower-league players are nearly as quick and fit as the best: what they lack is skill
  for (const k of ['pace', 'acceleration', 'stamina'] as const) a[k] += (WORLD.athleticLevel - overall) * 0.5;
  a.leadership += (age - 25) * 1.5 + rng.normal(0, 8);
  if (age > 29) for (const k of ['pace', 'acceleration', 'stamina'] as const) a[k] -= (age - 29) * 1.5;
  for (let i = 0; i < 6; i++) {
    const gap = overall - rate(a, pos);
    for (const k of ATTRIBUTES) a[k] = clamp(Math.round(a[k] + (i < 5 ? gap : 0)), 5, 99);
  }
  return a;
}
/** How often he is left-footed. Most full-backs are on the side of their good foot, and today about every second winger plays on the other one, to come inside. */
const LEFT_FOOTED: Partial<Record<Position, number>> = { LB: 0.8, LWB: 0.8, RB: 0.06, RWB: 0.06, LM: 0.62, RM: 0.24, LW: 0.42, RW: 0.45 };
const HOME = new Set(['ENG', 'SCO', 'WAL', 'IRL']), ABROAD = { own: 50, home: 0.12 };
export function makePlayer(rng: Rng, id: number, pos: Position, overall: number, year: number, /** somebody of this age, and the most he can become */ as?: { age: number; potential: number }, /** a club abroad: about half of its men are from there, and few from home */ from?: string): Player {
  const pools = Object.entries(NAMES).map(([k, p]) => [k, from === undefined ? p : { ...p, weight: k === from ? ABROAD.own : HOME.has(k) ? p.weight * ABROAD.home : p.weight }] as const), total = pools.reduce((s, [, p]) => s + p.weight, 0);
  let roll = rng.next() * total;
  const [nationality, pool] = pools.find(([, p]) => (roll -= p.weight) < 0) ?? pools[0]!;
  const drawn = Math.round(clamp(rng.normal(25.8, 4.2), 17, pos === 'GK' ? 38 : 36)), age = as?.age ?? drawn, left = LEFT_FOOTED[pos] ?? 0.22, f = rng.next();
  const foot: Foot = f < 0.06 ? 'both' : f < 0.06 + left ? 'left' : 'right';
  const attributes = makeAttributes(rng, pos, clamp(overall - (as ? 0 : Math.max(0, 21 - age) * 1.5), 30, 94), age), ability = Math.round(rate(attributes, pos) * 10) / 10;
  const learned: Player['learned'] = { [pos]: NATURAL }, near = pos === 'GK' ? [] : (Object.keys(NEEDS) as Position[]).filter((p) => p !== pos && p !== 'GK' && basicFit(pos, p, foot) >= COVER - 0.05);
  for (let n = rng.pick([0, 0, 1, 1, 2, 3]); n > 0 && near.length; n--) {
    const p = near.splice(rng.int(0, near.length - 1), 1)[0]!, fit = basicFit(pos, p, foot);
    learned[p] = fit >= COMFORTABLE ? NATURAL : fit > OUT_OF_PLACE + 0.05 ? COMFORTABLE : COVER;
  }
  const born = `${year - age - 1}-${String(rng.int(8, 12)).padStart(2, '0')}-${String(rng.int(1, 28)).padStart(2, '0')}`;
  const body = {
    id, name: `${rng.pick(pool.first)} ${rng.pick(pool.last)}`, born, nationality, foot, number: 0, position: pos, learned, attributes, ability,
    potential: Math.round(Math.max(ability, Math.min(97, as?.potential ?? ability + Math.max(0, 26 - age) * Math.max(0, rng.normal(0.9, 0.65)))) * 10) / 10,
  };
  // from its own stream, so that adding this changed nobody's name or attributes
  const mind = rng.stream(`mind/${id}/${body.name}`);
  const man = { ...body, limits: makeLimits(mind, body), needs: makeNeeds(mind, pos), traits: makeTraits(mind, body) };
  const himself = { ...man, ...mannerOf(man) };
  return { ...himself, ...feetOf(himself) };
}
/** His playstyle and the habits that go with his position. The same man always gets the same, so players of an older save get theirs when it is opened. */
export const mannerOf = (p: Pick<Player, 'id' | 'name' | 'position' | 'attributes' | 'ability' | 'traits' | 'foot'>): Pick<Player, 'traits' | 'style'> => makeManner(createRng(`striker/${p.id}/${p.name}`), p);
/** His weaker foot and what he likes to do with the ball. Like his playstyle it comes from his own stream, so players of an older save get theirs when it is opened. */
export const feetOf = (p: Pick<Player, 'id' | 'name' | 'position' | 'attributes' | 'ability' | 'traits' | 'style' | 'foot'>): Pick<Player, 'weak' | 'traits'> => { const rng = createRng(`feet/${p.id}/${p.name}`), weak = makeWeak(rng, p); return { weak, traits: ballTraits(rng, { ...p, weak }) }; };
/** Whole years on the first of August of a season */
export const ageAt = (p: Player, year: number): number => year - Number(p.born.slice(0, 4)) - (p.born.slice(5) > '08-01' ? 1 : 0);

export function makeSquad(rng: Rng, target: number, firstId: number, year: number, /** a club abroad */ as?: { from: string; wide: [Position, number][]; tilt: Partial<Record<Position, number>> }): Player[] {
  const squad: Player[] = [], names = new Set<string>(), taken = new Set<number>();
  for (const [pos, count] of [...SQUAD, ...(as?.wide ?? rng.pick([WIDE.midfield, WIDE.wings]))]) {
    const starters = startersAt(pos);
    for (let i = 0; i < count; i++) {
      const level = target + (as?.tilt[pos] ?? 0) - WORLD.depthDrop[Math.min(2, Math.floor(i / starters))]! + clamp(rng.normal(0, WORLD.depthSpread), -6, 6);
      const make = () => makePlayer(rng, firstId + squad.length, pos, level, year, undefined, as?.from);
      let p = make();
      while (names.has(p.name)) p = make();
      names.add(p.name);
      const wanted = NUMBERS[pos][i];
      p.number = wanted && !taken.has(wanted) ? wanted : 0;
      if (p.number) taken.add(p.number);
      squad.push(p);
    }
  }
  for (const p of squad) if (!p.number) { let n = 12; while (taken.has(n)) n++; p.number = n; taken.add(n); }
  return squad;
}
export function makeWorld(rng: Rng, seed: string): World {
  const names = CLUBS.slice(), order = rng.stream('names'), clubs: Club[] = [];
  for (let i = names.length - 1; i > 0; i--) { const j = order.int(0, i); [names[i], names[j]] = [names[j]!, names[i]!]; }
  for (const division of [1, 2] as const)
    for (const reputation of REPUTATION[division]) {
      const id = clubs.length + 1, own = rng.stream(`club/${id}`), squad = makeSquad(own, WORLD.starters[division](reputation) + own.normal(0, 0.8), id * 1000, WORLD.firstYear);
      const capacity = Math.round((division === 1 ? 6000 * Math.exp(reputation * 0.0265) : 5000 + reputation * 260) / 100) * 100;
      const mind = own.stream('manager'), manager = makeProfile(mind, reputation), system = chooseSystem(squad, manager.philosophy, mind);
      clubs.push({ ...names[id - 1]!, id, reputation, capacity, division, squad, form: system.form, system, manager });
    }
  return { seed, year: WORLD.firstYear, clubs };
}
