/** Positions, units and attributes: plan section 3.6 and the "Positions and Units" tab. */
export const POSITIONS = ['GK', 'CB', 'RB', 'LB', 'RWB', 'LWB', 'DM', 'CM', 'RM', 'LM', 'AM', 'RW', 'LW', 'ST'] as const;
export type Position = (typeof POSITIONS)[number];
export type Unit = 'Keeper' | 'Defence' | 'Midfield' | 'Attack';
export const UNIT_OF: Record<Position, Unit> = {
  GK: 'Keeper', CB: 'Defence', RB: 'Defence', LB: 'Defence', RWB: 'Defence', LWB: 'Defence',
  DM: 'Midfield', CM: 'Midfield', RM: 'Midfield', LM: 'Midfield', AM: 'Midfield', RW: 'Attack', LW: 'Attack', ST: 'Attack',
};
export const ATTRIBUTES = [
  'passing', 'shooting', 'dribbling', 'firstTouch', 'tackling', 'heading', 'finishing', 'crossing',
  'vision', 'composure', 'positioning', 'workRate', 'aggression', 'leadership',
  'pace', 'acceleration', 'strength', 'stamina', 'jumping',
  'reflexes', 'handling', 'distribution', 'aerial',
] as const;
export type Attribute = (typeof ATTRIBUTES)[number];
/** Every attribute from 1 to 100 */
export type Attributes = Record<Attribute, number>;
export type Foot = 'left' | 'right' | 'both';
export const TRAIT_NAMES = ['runs in behind', 'likes to dribble', 'shoots from distance', 'plays short passes', 'plays long balls', 'drops deep', 'gets stuck in', 'holds position'] as const;
export type Trait = (typeof TRAIT_NAMES)[number];
/** The five kinds of conditions around a player, and the needs that belong to each. Plan: Emergent Player Quality 4. */
export const NEEDS_BY = {
  role: ['a clear role', 'freedom'], style: ['the ball', 'space'], coach: ['backing', 'teaching'], people: ['a trusted partner', 'a leader'], confidence: ['involvement', 'the big stage'],
} as const;
export type ConditionKey = keyof typeof NEEDS_BY;
export type Need = (typeof NEEDS_BY)[ConditionKey][number];
export interface Needs { main: Need; second: Need; /** the one he doesn't mind about */ shrugs: ConditionKey }
export interface Player {
  id: number; name: string; /** YYYY-MM-DD */ born: string; nationality: string; foot: Foot; number: number;
  /** natural position */
  position: Position;
  /** how well he plays each position he has learned, above 0 and up to 1 */
  learned: Partial<Record<Position, number>>;
  /** what he shows in ordinary conditions. What he has built is a little higher: see `builtOf` in the engine. */
  attributes: Attributes;
  /** the most each attribute can ever be. Hidden, and never changes. */
  limits: Attributes;
  needs: Needs;
  traits: Trait[];
  /** overall at his natural position, now and at best */
  ability: number; potential: number;
}
