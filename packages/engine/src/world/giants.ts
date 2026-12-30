/** The six Giants: clubs abroad that every league has. They play no league, are strong because their players are, and meet the best of the home clubs in the Continental Cup. Plan: The Crown (v2), section 6. */
import { createRng, type Position } from '@bl/shared';
import type { Shape } from '../match/types.ts';
import { chooseSystem, makeProfile, type Profile } from '../tactics/manager.ts';
import type { PresetId } from '../tactics/presets.ts';
import { type Club, makeSquad, WIDE, WORLD, type World } from './generate.ts';
import type { ClubIdentity } from './names.ts';

export interface Giant extends ClubIdentity {
  id: number; reputation: number; capacity: number;
  /** the country most of its men come from */ from: string;
  /** what kind of problem it is, in a few words */ problem: string;
  philosophy: PresetId;
  /** what sets its football apart from everybody else's with this style. It never gives this up, and never changes its style. */ creed: NonNullable<Profile['creed']>;
  /** men on the wing, or wide midfielders */ wide: 'wings' | 'midfield';
  /** so many points better or worse than the rest of the team in a position. They add up to about nothing over the eleven. */ tilt: Partial<Record<Position, number>>;
}
/** They come after the 32 clubs of the league. The ids stay: names and colours in a save go by them. */
export const GIANTS: readonly Giant[] = [
  { id: 33, name: 'Falkenhain', short: 'FKH', colours: ['#f2c230', '#1a1a1a'], ground: 'Falkenstadion', reputation: 98, capacity: 78000, from: 'GER', problem: 'Presses you high up the pitch', philosophy: 'high press', creed: {}, wide: 'wings', tilt: { ST: 1, CM: 1, GK: -1, CB: -1 } },
  { id: 34, name: 'Valdoro', short: 'VDO', colours: ['#ffffff', '#5b2a86'], ground: 'Estadio del Alba', reputation: 97, capacity: 81000, from: 'ESP', problem: 'Keeps the ball', philosophy: 'possession', creed: {}, wide: 'wings', tilt: { CM: 1.5, DM: 1, CB: -1, LB: -0.5, RB: -0.5 } },
  { id: 35, name: 'Monteluz', short: 'MTL', colours: ['#146b3a', '#ffffff'], ground: 'Estádio da Colina', reputation: 95, capacity: 60000, from: 'POR', problem: 'Breaks fast when you lose the ball', philosophy: 'counter-attack', creed: {}, wide: 'midfield', tilt: { ST: 1.5, RM: 1, LM: 1, CM: -1, GK: -1 } },
  { id: 36, name: 'Castelferro', short: 'CFE', colours: ['#1a1a1a', '#87c5ea'], ground: 'Stadio delle Torri', reputation: 96, capacity: 72000, from: 'ITA', problem: 'Defends deep and gives you no room', philosophy: 'low block', creed: {}, wide: 'midfield', tilt: { CB: 2, GK: 1.5, DM: 0.5, CM: -1.5, ST: -1 } },
  { id: 37, name: 'Oosterdam', short: 'OSD', colours: ['#f08a1d', '#12264f'], ground: 'De Lange Dijk', reputation: 94, capacity: 55000, from: 'NED', problem: 'Attacks down both wings', philosophy: 'balanced', creed: { ment: 0.5, width: 2, crossFrom: 'line', takeOn: 2, ideas: [{ id: 'free the winger', often: true }, { id: 'overlap', often: true }, { id: 'cut-back', often: false }] }, wide: 'wings', tilt: { RW: 3, LW: 3, CB: -1.5, DM: -1, GK: -1 } },
  { id: 38, name: 'Clairval', short: 'CLV', colours: ['#0f2f6b', '#d4232b'], ground: 'Stade du Phare', reputation: 93, capacity: 66000, from: 'FRA', problem: 'Plays everything to a great striker', philosophy: 'balanced', creed: { win: 'counter', ideas: [{ id: 'through ball', often: true }, { id: 'target man', often: true }] }, wide: 'wings', tilt: { ST: 7, RW: 0.5, LW: 0.5, CB: -1, CM: -1, DM: -1 } },
];
const BY_ID = new Map(GIANTS.map((g) => [g.id, g]));
export const giantOf = (club: number): Giant | undefined => BY_ID.get(club);
/** How much better than its team a Giant wants its man in this position. Nothing for every other club. */
export const tiltOf = (club: number, pos: Position): number => BY_ID.get(club)?.tilt[pos] ?? 0;
/** A Giant plays its own football, and only picks the shape for it */
export const giantSystem = (squad: Club['squad'], manager: Profile, key: string, current?: Club['system']): Club['system'] => chooseSystem(squad, manager.philosophy, createRng(key), current, true);
/** The Giants as they are in this league, made from its seed alone. A league from before there were any gets them this way too, whatever year it is in. */
export function makeGiants(world: Pick<World, 'seed' | 'year'>): Club[] {
  return GIANTS.map((g): Club => {
    const own = createRng(`giant/${world.seed}/${g.id}`), squad = makeSquad(own, WORLD.starters[3](g.reputation), g.id * 1000, world.year, { from: g.from, wide: WIDE[g.wide], tilt: g.tilt });
    const manager: Profile = { ...makeProfile(own.stream('manager'), g.reputation), philosophy: g.philosophy, creed: g.creed }, system = giantSystem(squad, manager, `giant/${world.seed}/${g.id}/system`);
    return { id: g.id, name: g.name, short: g.short, colours: g.colours, ground: g.ground, reputation: g.reputation, capacity: g.capacity, division: 3, form: system.form as Shape['form'], system, manager, squad };
  });
}
/** The same world with the Giants in it */
export const withGiants = (world: World): World => (world.clubs.some((c) => c.division === 3) ? world : { ...world, clubs: [...world.clubs, ...makeGiants(world)] });
