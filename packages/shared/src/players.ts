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
export const TRAIT_NAMES = ['runs in behind', 'likes to dribble', 'shoots from distance', 'plays short passes', 'plays long balls', 'comes short', 'gets stuck in'] as const;
/** What strikers have on top of those: how they finish, and where they go */
export const STRIKER_TRAITS = ['places his shots', 'hits it hard', 'curls it', 'chips the keeper', 'rounds the keeper', 'shoots first time', 'tries overhead kicks', 'attacks the near post', 'peels off to the far post', 'runs the channels', 'holds the ball up'] as const;
/** Habits with the ball at his feet, most of all of a wide man. Plan: Wing Play and Playstyles 6, Every Position 7. */
export const BALL_TRAITS = ['cuts inside', 'goes outside', 'knocks it past his man', 'stops his man first', 'takes him on again', 'tries tricks', 'crosses early', 'looks for the killer pass', 'plays one-twos', 'avoids his weaker foot'] as const;
/** What a goalkeeper likes to do. Plan: Every Position. */
export const KEEPER_TRAITS = ['throws it quickly', 'punches it', 'stays standing'] as const;
/** and for the men at the back */
export const DEFENDER_TRAITS = ['stays on his feet', 'steps into passes', 'changes sides'] as const;
export type Trait = (typeof TRAIT_NAMES)[number] | (typeof STRIKER_TRAITS)[number] | (typeof BALL_TRAITS)[number] | (typeof KEEPER_TRAITS)[number] | (typeof DEFENDER_TRAITS)[number];
/** How good he is with his other foot: 1 uses it only when he has to, 5 hardly notices which one it is */
export type WeakFoot = 1 | 2 | 3 | 4 | 5;
/** What kind of player he is. Not everybody is one of them. One of another position comes here together with what he does on the pitch: see the plan Every Position. */
export const PLAYSTYLES = ['fox in the box', 'powerhouse', 'speedster', 'link player', 'sharpshooter', 'worker', 'runner', 'crosser', 'creator', 'stopper', 'carrier', 'passer', 'metronome', 'hunter', 'trickster', 'cutter', 'shot-stopper', 'commander', 'reader'] as const;
export type Playstyle = (typeof PLAYSTYLES)[number];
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
  /** none: he plays by his role and his attributes */
  style?: Playstyle;
  weak?: WeakFoot;
  /** overall at his natural position, now and at best */
  ability: number; potential: number;
}
