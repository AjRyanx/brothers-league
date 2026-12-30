/** The eight people who work for a club: who they are, and what the coaches among them are worth to its men. Pure, from the league's seed. How good somebody is stays on the server. Plan: Staff (v1), sections 4 and 5. */
import { priced } from './economy.ts';
import { createRng, type Rng, type Unit } from '@bl/shared';
import type { PresetId } from '../tactics/presets.ts';
import type { Club, World } from './generate.ts';
import { NAMES } from './names.ts';
import type { Blind } from './opinion.ts';

export const JOBS = ['assistant', 'attack', 'defence', 'keepers', 'physio', 'scout', 'analyst', 'youth', 'head'] as const;
export type StaffJob = (typeof JOBS)[number];
export const JOB_NAME: Record<StaffJob, string> = { assistant: 'Assistant coach', attack: 'Attacking coach', defence: 'Defending coach', keepers: 'Goalkeeping coach', physio: 'Head physio', scout: 'Chief scout', analyst: 'Analyst', youth: 'Youth coach', head: 'Head of Youth' };
/** Those who teach the men. Their quality and the football they believe in count in every match. */
export const COACHING = ['attack', 'defence', 'keepers'] as const;
export const isCoach = (job: StaffJob): job is (typeof COACHING)[number] => (COACHING as readonly string[]).includes(job);
/** 1 to 4: what the world thinks of him, which is not how good he is */
export type Renown = 1 | 2 | 3 | 4;
export const RENOWN = ['Hardly known', 'Ordinary', 'Good', 'High'] as const;
/** `quality` 0 to 1. It must never leave the server. */
export interface Person { job: StaffJob; name: string; g: 'm' | 'f'; nationality: string; born: number; quality: number; renown: Renown; /** the football he believes in */ style: PresetId; /** a year */ wage: number; /** the last day of his contract */ ends: string; /** the clubs he was at before, the latest first */ past: { club: number; years: number }[]; /** whoever was hired: his face and his mistakes hang on it. Those who were there from the start have none. */ key?: string; /** a scout's or an analyst's weakness, if he was hired */ blind?: Blind; /** the day he came, if he was hired */ since?: string; /** he was offered too little for a new contract: now he takes no less than he asks */ firm?: true; /** the day he last signed a new contract */ signed?: string; /** he is unhappy, and easier to take */ sore?: Sore; /** he does not believe in the football they play. `won`: results have convinced him. */ doubt?: { date: string; won?: true }; /** the manager promised him this for June */ promise?: { wage: number; year: number } }
/** Why somebody is unhappy */
export type Sore = 'ignored' | 'refused' | 'broken' | 'football';
export const PEOPLE = {
  /** what an ordinary one earns in a year */ wage: { assistant: 240e3, attack: 220e3, defence: 220e3, keepers: 160e3, physio: 180e3, scout: 220e3, analyst: 180e3, youth: 180e3, head: 220e3 } as Record<StaffJob, number>,
  /** and how many times as much by what the world thinks of him */ paid: [0.6, 1, 1.6, 2.4],
  /** everybody begins with ordinary people */ ordinary: 0.5,
  /** how far apart they are, and how far the world is off about them. Of two, the better known is the better one about 7 times in 10. */ spread: 0.24, off: 0.31,
  /** what a coach gains or loses with a team that plays the football he believes in, or the opposite */ belief: 0.1,
  /** how good somebody is who covers a post that is not his own */ cover: 0.15, /** matches until a new coach's work tells in full */ settles: 4,
};
priced(PEOPLE, { wage: { assistant: 1.2e6, attack: 1.1e6, defence: 1.1e6, keepers: 800e3, physio: 900e3, scout: 1.1e6, analyst: 900e3, youth: 900e3, head: 1.1e6 } });
export const WANTED: readonly PresetId[] = ['possession', 'counter-attack', 'high press', 'balanced', 'low block', 'gegenpress'];
const AGAINST: readonly (readonly [PresetId, PresetId])[] = [['possession', 'counter-attack'], ['possession', 'low block'], ['high press', 'low block'], ['gegenpress', 'low block']];
/** 1: his football, -1: the opposite of it, 0: neither */
export const believes = (his: PresetId, style: PresetId): -1 | 0 | 1 => (his === style ? 1 : AGAINST.some((p) => p.includes(his) && p.includes(style)) ? -1 : 0);

export type Coaches = Record<(typeof COACHING)[number], Pick<Person, 'quality' | 'style'>>;
/** How good a club's coaches are with each part of the team, 0 to 1. The midfield belongs to two of them. */
export function teachesOf(c: Coaches, style: PresetId): Record<Unit, number> {
  const [a, d, k] = COACHING.map((j) => Math.max(0, Math.min(1, c[j].quality + believes(c[j].style, style) * PEOPLE.belief))) as [number, number, number];
  return { Keeper: k, Defence: d, Midfield: (a + d) / 2, Attack: a };
}
/** The same for any club: its own coaches where a person runs it, and what its head coach brings with him elsewhere */
export const teachingAt = (w: Pick<World, 'coaches'>, club: Pick<Club, 'id' | 'manager'>, style: PresetId): Record<Unit, number> => ((c) => (c ? teachesOf(c, style) : club.manager.teaches))(w.coaches?.get(club.id));

const w = (s: string) => s.split(' ');
/** First names of women, for the countries staff come from. Family names are the players'. */
const WOMEN: Record<string, string[]> = {
  ENG: w('Alice Amy Beth Charlotte Claire Eleanor Emma Grace Hannah Helen Jane Kate Laura Lucy Megan Rachel Rebecca Sarah Sophie Victoria'), IRL: w('Aoife Ciara Deirdre Eimear Grainne Maeve Niamh Orla Roisin Sinead'),
  NGA: w('Adaeze Amara Bisi Chioma Folake Funmi Ifeoma Ngozi Yetunde Zainab'), FRA: w('Amelie Camille Celine Elodie Isabelle Juliette Manon Nathalie Pauline Sylvie'), ESP: w('Ana Carmen Elena Irene Isabel Lucia Marta Nuria Pilar Rosa'),
};
/** Who somebody is, before he has a name. The order of the draws must stay: faces in old leagues depend on it. */
export function cast(key: string): { g: 'm' | 'f'; age: number; nationality: string } {
  const rng = createRng(`staff/${key}`), g = rng.next() < 0.5 ? 'f' : 'm', age = rng.int(34, 58);
  return { g, age, nationality: rng.pick(['ENG', 'ENG', 'IRL', 'NGA', 'FRA', 'ESP'] as const) };
}
export const staffWage = (job: StaffJob, renown: Renown): number => Math.round((PEOPLE.wage[job] * PEOPLE.paid[renown - 1]!) / 5000) * 5000;
export function named(rng: Rng, g: 'm' | 'f', nationality: string, taken: Set<string>): string {
  const pool = NAMES[nationality]!, first = g === 'f' ? WOMEN[nationality]! : pool.first;
  for (;;) { const name = `${rng.pick(first)} ${rng.pick(pool.last)}`; if (!taken.has(name)) { taken.add(name); return name; } }
}
export const homeClubs = (world: Pick<World, 'clubs'>): number[] => world.clubs.filter((c) => c.division !== 3).map((c) => c.id);
/** Where he was before he came: one club or two, never the one he is at */
export function before(rng: Rng, at: number, clubs: readonly number[], age: number): Person['past'] {
  const others = clubs.filter((c) => c !== at), first = rng.pick(others), left = Math.max(2, Math.min(14, age - 30)), years = rng.int(2, Math.min(9, left));
  return [{ club: first, years }, ...(left - years >= 2 && rng.next() < 0.6 ? [{ club: rng.pick(others.filter((c) => c !== first)), years: rng.int(2, Math.min(6, left - years)) }] : [])];
}
/** The people a brother begins with. All of them are ordinary and cost the same, for every brother; names, faces and pasts differ. The attacking coach believes in the football the club plays, the others in something that does not disturb it, so nobody begins with an advantage. */
export function firstPeople(world: Pick<World, 'seed' | 'year' | 'clubs'>, club: number, style: PresetId, keys: Record<StaffJob, string>, taken: Set<string> = new Set()): Person[] {
  return JOBS.map((job, i): Person => {
    const { g, age, nationality } = cast(keys[job]), rng = createRng(`person/${keys[job]}`), calm = WANTED.filter((q) => believes(q, style) === 0);
    return { job, name: named(rng, g, nationality, taken), g, nationality, born: world.year - age, quality: PEOPLE.ordinary, renown: 2, style: job === 'attack' ? style : rng.pick(calm), wage: staffWage(job, 2), ends: `${world.year + 2 + (i % 2)}-06-30`, past: before(rng, club, homeClubs(world), age) };
  });
}
/** What the world makes of somebody this good */
export function renownOf(quality: number, rng: Rng): Renown { const v = quality + rng.normal(0, PEOPLE.off); return v < 0.25 ? 1 : v < 0.58 ? 2 : v < 0.85 ? 3 : 4; }
/** The people of a computer club. Its coaches are as good as its teaching has always been, so the league stays as it was. */
export function peopleOf(world: Pick<World, 'seed' | 'year' | 'clubs'>, club: Pick<Club, 'id' | 'manager'>): Person[] {
  const taken = new Set<string>(), t = club.manager.teaches, own: Partial<Record<StaffJob, number>> = { attack: t.Attack, defence: t.Defence, keepers: t.Keeper };
  return JOBS.map((job): Person => {
    const key = `${world.seed}/club/${club.id}/${job}`, { g, age, nationality } = cast(key), rng = createRng(`person/${key}`), quality = own[job] ?? Math.max(0, Math.min(1, rng.normal(PEOPLE.ordinary, PEOPLE.spread))), renown = renownOf(quality, rng), start = 2028 + rng.int(0, 2), ends = start + Math.max(0, Math.ceil((world.year + 1 - start) / 3)) * 3;
    return { job, name: named(rng, g, nationality, taken), g, nationality, born: 2026 - age, quality, renown, style: rng.next() < 0.5 ? club.manager.philosophy : rng.pick(WANTED), wage: staffWage(job, renown), ends: `${ends}-06-30`, past: before(rng, club.id, homeClubs(world), age) };
  });
}
