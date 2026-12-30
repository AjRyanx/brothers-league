/** Staff who move: what a club gets for somebody it loses, when nobody can be taken, what he wants for changing clubs and for staying, and which clubs look for a new head coach. Pure, and always the same from the league's seed. Plan: Staff (v1), sections 6 and 10. */
import { createRng } from '@bl/shared';
import { makeProfile, type Profile } from '../tactics/manager.ts';
import { asks, type Employer, HIRING, payOff } from './hiring.ts';
import type { Person, Renown } from './people.ts';

export const AMBITION = {
  /** days after he came or signed in which nobody can take him */ safe: 182, /** days his club has to keep him */ days: 3, /** the most a club loses in one window */ most: 2, /** his club gets at least so much of a year's wage */ least: 0.5,
  /** he wants more for moving than for staying: this, and so much for every year he has been there */ moves: 1, year: 0.03, years: 5, /** staying costs more if he is unhappy */ sore: 1.08,
  /** a computer club offers more to keep its man so often, and at most so much more than he has */ keeps: 0.35, keepsFor: 1.35,
  /** how likely it is that a computer club comes for one of a manager's people: in summer, in January, and more if somebody is unhappy */ comes: [0.5, 0.3, 0.3] as const,
  /** requests in a season, days between two, matches before anybody asks, and how much more he wants */ wishes: 3, gap: 45, matches: 12, raise: 1.15, /** matches to win a doubter over, and the points it takes */ proof: 6, points: 9, doubts: 8, /** so many noes, against so many yeses, until he says that nobody listens */ noes: 4,
  /** head coaches: places below what the club is worth, and how likely it is that an assistant goes, by what the world thinks of him */ below: 4, head: [0.1, 0.25, 0.45, 0.6] as const,
  /** a head coach stops from this age on: how likely, and how much more so every year. A sacked one waits this many years for a club, and gets one of the free posts so often. */ stops: 62, stop: 0.2, more: 0.15, waits: 3, back: 0.55,
};
type Hired = Pick<Person, 'wage' | 'ends' | 'since' | 'signed'>;
const DAY = 86_400_000, round5 = (v: number): number => Math.round(v / 5000) * 5000;
/** What his club gets */
export const compensation = (p: Hired, date: string): number => Math.max(payOff(p, date), Math.round(p.wage * AMBITION.least));
/** The first day on which he can be taken, if that is still to come */
export function safeUntil(p: Hired, date: string): string | undefined {
  const from = [p.since, p.signed].filter((d) => d !== undefined).sort().at(-1); if (from === undefined) return undefined;
  const until = new Date(Date.parse(from) + AMBITION.safe * DAY).toISOString().slice(0, 10); return until > date ? until : undefined;
}
/** What he asks in a year to change clubs. Never less than he has. */
export function moveFor(p: Person, to: Employer, years: number, there: number): ReturnType<typeof asks> {
  const a = asks(p, to, years), by = p.sore ? 1 : AMBITION.moves + AMBITION.year * Math.min(AMBITION.years, there);
  return { ...a, wage: Math.min(HIRING.most, Math.max(p.wage, round5(a.wage * by))) };
}
/** What he stays for when somebody offers him `offer`, who would have to pay `wants` */
export const stayFor = (p: Person, at: Employer, years: number, offer: number, wants: number): number => Math.min(HIRING.most, Math.max(p.wage + 5000, round5(asks(p, at, years, p.wage).wage * Math.max(1, offer / wants) * (p.sore ? AMBITION.sore : 1))));

/** The two or three clubs that did worst for their size. `rows`: a division, by place. */
export function sackings(seed: string, year: number, divisions: readonly (readonly { club: number; reputation: number }[])[], humans: readonly number[]): number[] {
  const rng = createRng(`sackings/${seed}/${year}`);
  return divisions.flatMap((rows) => { const size = [...rows].sort((a, b) => b.reputation - a.reputation || a.club - b.club); return rows.map((r, place) => ({ club: r.club, gap: place - size.indexOf(r) })); })
    .filter((r) => r.gap >= AMBITION.below && !humans.includes(r.club)).sort((a, b) => b.gap - a.gap || a.club - b.club).slice(0, rng.int(2, 3)).map((r) => r.club);
}
/** Does a head coach of this age stop this summer? */
export const retires = (seed: string, year: number, name: string, age: number): boolean => age >= AMBITION.stops && createRng(`retires/${seed}/${year}/${name}`).next() < AMBITION.stop + AMBITION.more * (age - AMBITION.stops);
/** A head coach without a club: himself, with the habits and the football he had */
export interface OldHead { club: number; until: string; profile: Profile; who: Omit<NonNullable<Profile['who']>, 'since' | 'was' | 'led'> }
/** Who of them gets this post, if one does. Never at the club that sent him away. */
export function comesBack(seed: string, year: number, club: number, heads: readonly OldHead[]): OldHead | undefined {
  const rng = createRng(`back/${seed}/${year}/${club}`), can = heads.filter((h) => h.club !== club); return can.length && rng.next() < AMBITION.back ? rng.pick(can) : undefined;
}
/** He leads another club now. The coaches there stay. */
export const headAgain = (h: OldHead, before: Profile, since: string): Profile => ({ ...h.profile, teaches: before.teaches, who: { ...h.who, since, led: { club: h.club, until: h.until } } });
/** Does this assistant become a head coach this summer? */
export const goesUp = (seed: string, year: number, name: string, renown: Renown): boolean => createRng(`goes-up/${seed}/${year}/${name}`).next() < AMBITION.head[renown - 1]!;
/** A new head coach: habits of his own, and the football he believes in. The coaches under him stay, so the men are taught as before. */
export const headCoach = (key: string, p: Pick<Person, 'name' | 'g' | 'nationality' | 'born' | 'style'>, before: Profile, since: string, was?: number): Profile => ({ ...makeProfile(createRng(`head/${key}`), 50), teaches: before.teaches, philosophy: before.creed ? before.philosophy : p.style, ...(before.creed && { creed: before.creed }), who: { name: p.name, g: p.g, nationality: p.nationality, born: p.born, key, since, ...(was !== undefined && { was }) } });
