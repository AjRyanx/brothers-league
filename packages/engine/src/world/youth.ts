/** A manager's youth squad: the class that arrives each July, how a boy grows, what the youth coach thinks of him, and when he has to move up or go. Pure. Plan: Youth Academy (v1). */
import { priced } from './economy.ts';
import { type Attribute, createRng, type Player, type Position, type Rng, UNIT_OF } from '@bl/shared';
import { basicFit, COMFORTABLE, COVER, NATURAL, NEEDS, OUT_OF_PLACE, rate } from '../players/ratings.ts';
import { ageAt, type Club, makePlayer, REPUTATION, type Where, WORLD } from './generate.ts';
import { giantOf } from './giants.ts';
import { tierOf } from './opinion.ts';
import { aged, levelOf, TURN } from './turn.ts';
import { type Focus, FOCUS, FOCUSES, type Trained, trainerOf, trainingFor } from './training.ts';
import { schooled, WORKS } from './works.ts';

export const YOUTH = {
  /** boys in a July class, their ages, and how many the squad holds */ class: [6, 10] as const, ages: [15, 16] as const, cap: 24,
  /** at this age he can have a first contract, and at this one play for the first team. In the July when he would be `leaves` he has moved up or gone. */ sign: 17, up: 16, leaves: 20,
  /** a year, for a boy with a contract who is still in the academy, and the share of it in Division 2 */ wage: 60_000,
  /** a class is larger than the old youth team, so the ordinary boy is this much poorer, and they differ this much */ under: 5, talent: 6.5,
  /** points an early grower is ahead of himself, and by how many the coaches are taken in by it */ early: 4, fooled: 5,
  /** how far off the youth coach is about what a boy of 15 can become, with the worst. The best is half as far. */ doubt: 10,
  /** how much more of a year's growth each academy level above the first gives */ level: 0.08,
};
priced(YOUTH, { wage: 300_000 });
/** Approaches before a first contract. Money is at the same scale as transfer fees. */
export const APPROACH = {
  base: 18_000, byYear: 22_000, byAge: 15_000, /** one point of the other club's size advantage */ size: 0.018,
  chance: 0.16, arrival: 0.12, age: 0.025, homesick: 0.18, nearTeam: 0.16, promise: 0.52, maxChance: 0.82,
  /** chance is drawn once for a club and boy in a season */
} as const;
priced(APPROACH, { base: 90_000, byYear: 110_000, byAge: 75_000 });
/** `grown`: -1 a late developer to 1 an early one. `homesick`: he came from far and has not settled. Neither may leave the server. */
export type YouthPromise = 'team' | 'contract';
export interface Boy { p: Player; /** the year of his July */ came: number; grown: number; /** he has a first contract */ pro?: true; /** a promise made by his own manager */ pledge?: YouthPromise; homesick?: true; /** what he works on, a man of the first team who looks after him, the club he is lent to, and the season he changed position */ focus?: Focus; mentor?: number; loan?: number; switched?: number }
/** A pending offer from another club. The promise belongs to the owner and never goes to the approaching club. */
export interface YouthApproach { id: string; boy: number; from: number; year: number; until: string; promise?: YouthPromise }
/** How likely a boy is to choose the bigger club, including the effect of a promise from his own manager. */
export function approachChance(boy: Boy, year: number, ours: number, theirs: number, promise?: YouthPromise): number {
  const age = ageAt(boy.p, year), near = boy.p.ability >= ours - 3;
  return cl(APPROACH.chance + Math.max(-12, Math.min(18, theirs - ours)) * APPROACH.size + (age - 15) * APPROACH.age + (boy.homesick ? APPROACH.homesick : 0) - (near ? APPROACH.nearTeam : 0) - (promise ? APPROACH.promise : 0), 0.02, APPROACH.maxChance);
}
/** Compensation rises with age and time in the academy. */
export function approachCompensation(boy: Boy, year: number): number {
  const age = ageAt(boy.p, year), years = Math.max(1, year - boy.came + 1);
  return Math.round((APPROACH.base + (age - 15) * APPROACH.byAge + (years - 1) * APPROACH.byYear) / 1000) * 1000;
}
/** The boy decides from a stable seed, independent of call order. */
export function acceptsApproach(seed: string, approach: YouthApproach, boy: Boy, ours: number, theirs: number): boolean {
  return createRng(`youth-approach/${seed}/${approach.year}/${approach.id}/${boy.p.id}`).next() < approachChance(boy, approach.year, ours, theirs, approach.promise);
}
/** Where the Head of Youth looks. `cost`: a year. `far`: how many of a class come from far away. */
export const LOOK = {
  area: { name: 'Own area', cost: 0, lift: 0, talent: YOUTH.talent, far: 0 },
  country: { name: 'Whole country', cost: 120_000, lift: 0.5, talent: 8, far: 0.35 },
  abroad: { name: 'Abroad', cost: 300_000, lift: 1, talent: 9.5, far: 0.7 },
} as const;
export type LookIn = keyof typeof LOOK;
/** What a class is asked to be made of. Asking for one kind leaves fewer to choose from. */
export const ASKS = { any: 'Any', ball: 'Ball players', athletes: 'Athletes', keepers: 'Keepers', defenders: 'Defenders', midfielders: 'Midfielders', forwards: 'Forwards' } as const;
export type BoyKind = keyof typeof ASKS;
export const PATH = {
  /** he does not settle, this often when from far, and then grows this much */ homesick: 0.3, unsettled: 0.6,
  /** points the average boy loses when one kind is asked for, the share of a class that is of it, and points moved from body to ball or back */ narrow: 1.2, share: 0.6, lean: 4,
  /** on loan: how far below a club's man he may be and still play, and how much he then grows, playing and not */ plays: 8, on: 1.35, off: 0.85,
  /** a mentor: the age, and how much more the boy grows with the best leader of his own line */ mentor: 28, taught: 0.18,
  /** how much he grows in the season he changes position */ relearns: 0.85,
};
priced(LOOK.country, { cost: 600_000 });
priced(LOOK.abroad, { cost: 1.5e6 });
const BALL: readonly Attribute[] = ['passing', 'dribbling', 'firstTouch', 'vision'], BODY9: readonly Attribute[] = ['pace', 'acceleration', 'strength', 'stamina', 'jumping'];
const LINE: Partial<Record<BoyKind, string>> = { keepers: 'Keeper', defenders: 'Defence', midfielders: 'Midfield', forwards: 'Attack' };

const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), r1 = (v: number) => Math.round(v * 10) / 10;
/** What a class is made of: one place in so many of each */
const PLACES: readonly Position[] = ['GK', 'CB', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST'];
const usualIn = (division: Where): number => REPUTATION[division].map(WORLD.starters[division]).reduce((a, b) => a + b, 0) / REPUTATION[division].length;

export function newBoy(seed: string, rng: Rng, club: Club, id: number, pos: Position, year: number, age: number, /** of the academy */ level: number, /** points the youth coach adds or takes */ lift: number, taken: ReadonlySet<string>, where: LookIn = 'area', kind: BoyKind = 'any'): Boy {
  const usual = usualIn(club.division), grown = cl(rng.normal(0, 0.5), -1, 1);
  const best = usual + (levelOf(club) - usual) * TURN.share + rng.normal(0, LOOK[where].talent) - YOUTH.under + lift + LOOK[where].lift - (kind === 'any' ? 0 : PATH.narrow) + schooled(seed, id, level);
  const now = best - (TURN.grown - age) * cl(rng.normal(1.45, 0.3), 0.7, 2.2) + grown * YOUTH.early * cl((19 - age) / 4, 0, 1);
  let p: Player;
  const far = createRng(`far/${seed}/${id}`), away = LOOK[where].far > 0 && far.next() < LOOK[where].far, from = away && where === 'abroad' ? far.pick(['ESP', 'FRA', 'GER', 'ITA', 'POR', 'NED', 'BRA', 'ARG', 'NGA', 'GHA']) : giantOf(club.id)?.from;
  do p = makePlayer(rng, id, pos, now, year, { age, potential: best }, from); while (taken.has(p.name));
  if (kind === 'ball' || kind === 'athletes') p = leant(p, kind === 'ball' ? PATH.lean : -PATH.lean);
  return { p: { ...p, potential: r1(Math.max(p.ability, p.potential)) }, came: year, grown, ...(away && far.next() < PATH.homesick && { homesick: true as const }) };
}
/** Better with the ball and weaker in the body, or the other way round */
function leant(p: Player, by: number): Player {
  const attributes = { ...p.attributes }, limits = { ...p.limits };
  for (const [keys, d] of [[BALL, by], [BODY9, -by]] as const) for (const k of keys) { attributes[k] = r1(cl(attributes[k] + d, 5, 97)); limits[k] = Math.max(attributes[k], cl(limits[k] + d, 5, 99)); }
  return { ...p, attributes, limits, ability: r1(rate(attributes, p.position)) };
}
/** `count` boys of the ages given, who get the ids from `first` on. The first of a full class is a keeper. */
export function intake(seed: string, key: string, club: Club, year: number, first: number, count: number, ages: readonly number[], level: number, lift: number, names: ReadonlySet<string>, where: LookIn = 'area', kind: BoyKind = 'any'): Boy[] {
  const rng = createRng(`youth/${seed}/${key}`), taken = new Set(names), boys: Boy[] = [];
  for (let i = 0; i < count; i++) {
    const age = ages[rng.int(0, ages.length - 1)]!;
    let pos: Position = i === 0 ? 'GK' : PLACES[rng.int(1, PLACES.length - 1)]!;
    const asked = PLACES.filter((q) => UNIT_OF[q] === LINE[kind]), pick = createRng(`kind/${seed}/${key}/${i}`);
    if (i > 0 && asked.length && pick.next() < (kind === 'keepers' ? PATH.share / 4 : PATH.share)) pos = pick.pick(asked);
    const boy = newBoy(seed, rng.stream(`boy/${i}`), club, first + i, pos, year, age, level, lift, taken, where, kind);
    if (age > YOUTH.sign) boy.pro = true;
    taken.add(boy.p.name); boys.push(boy);
  }
  return boys;
}
export const classSize = (seed: string, key: string): number => createRng(`class/${seed}/${key}`).int(YOUTH.class[0], YOUTH.class[1]);
/** Half a year of growth. Two of them are about what a man of the first team gets in July. `year`: the one that is about to end or has begun. */
export function grown(seed: string, boy: Boy, year: number, half: 1 | 2, level: number, t?: Trained, /** what his path does to it, see `paceOf` */ pace = 1): Boy {
  const age = ageAt(boy.p, year) + 1, rng = createRng(`grows/${seed}/${year}/${half}/${boy.p.id}`);
  let care = t && trainingFor(t, boy.p, age - 1);
  if (care && boy.focus && boy.focus !== 'all') care = { ...care, focus: new Map(FOCUS[boy.focus].on.map((k) => [k, 1])) };
  const then = aged(boy.p, age, 15, rng, care), share = 0.5 * (1 + YOUTH.level * (level - 1)) * pace;
  const attributes = { ...boy.p.attributes };
  for (const k of Object.keys(attributes) as (keyof typeof attributes)[]) attributes[k] = r1(cl(attributes[k] + (then.attributes[k] - attributes[k]) * share, 5, Math.max(boy.p.attributes[k], boy.p.limits[k], then.attributes[k])));
  const ability = r1(rate(attributes, boy.p.position));
  return { ...boy, p: { ...boy.p, attributes, ability, potential: Math.max(ability, boy.p.potential) } };
}
/** What somebody of his staff thinks he can become, as levels. His mistake about a boy is one draw of his own, and shrinks as the boy gets older. `quality`: his, 0 to 1. `who`: whose draw it is. */
export function judged(seed: string, boy: Boy, year: number, quality: number, who = ''): { lo: number; mid: number; hi: number } {
  const age = ageAt(boy.p, year), sd = YOUTH.doubt * (1 - 0.5 * quality) * cl((21 - age) / 6, 0.25, 1);
  const mid = boy.p.potential + createRng(`judge/${seed}/${who}/${boy.p.id}`).normal(0, 1) * sd + boy.grown * YOUTH.fooled * (1.5 - quality) * cl((19 - age) / 4, 0, 1);
  return { lo: Math.max(boy.p.ability, mid - sd), mid: Math.max(boy.p.ability, mid), hi: Math.max(boy.p.ability, mid + sd) };
}
/** The same in bars */
export const couldBe = (j: { lo: number; hi: number }): [number, number] => [tierOf(j.lo), tierOf(j.hi)];
/** The level a boy has to be thought able to reach to be worth a place: that of the man two thirds down the first team's squad */
export const placeLevel = (club: Pick<Club, 'squad'>): number => { const all = club.squad.map((p) => p.ability).sort((a, b) => b - a); return all[Math.floor(all.length * 0.66)] ?? 0; };
export type Due = 'sign' | 'place' | undefined;
/** What has to be decided about him before July. `year`: the season that is being played. */
export const dueOf = (boy: Boy, year: number): Due => { const next = ageAt(boy.p, year) + 1; return next >= YOUTH.leaves ? 'place' : !boy.pro && next > YOUTH.sign ? 'sign' : undefined; };
/** What happens to him in July if nobody decides */
export const left = (seed: string, boy: Boy, year: number, quality: number, club: Pick<Club, 'squad'>, who = ''): 'sign' | 'up' | 'release' | undefined => {
  const due = dueOf(boy, year); if (!due) return undefined;
  const mid = judged(seed, boy, year, quality, who).mid;
  return due === 'place' ? (mid >= placeLevel(club) ? 'up' : 'release') : mid >= placeLevel(club) - 3 ? 'sign' : 'release';
};
export const youthWage = (division: Where): number => (division === 2 ? Math.round((YOUTH.wage * WORKS.second) / 1000) * 1000 : YOUTH.wage);
/** The boy who fills an empty place: a keeper for a keeper, else one of the same position, else the best there is */
export function stepUp(pool: readonly Boy[], pos: Position): Boy | undefined {
  const can = pool.filter((b) => (b.p.position === 'GK') === (pos === 'GK')), same = can.filter((b) => b.p.position === pos);
  return [...(same.length ? same : can)].sort((a, b) => b.p.ability - a.p.ability || a.p.id - b.p.id)[0];
}
/** The man two thirds down a club's squad is about who a borrowed boy has to be near to play */
export const playsAt = (boy: Boy, host: Pick<Club, 'squad'>): boolean => boy.p.ability >= placeLevel(host) - PATH.plays;
/** How much faster or slower than usual he grows, from where he is, who looks after him and what he is learning */
export function paceOf(boy: Boy, year: number, mentor?: Player, host?: Pick<Club, 'squad'>): number {
  let v = boy.homesick ? PATH.unsettled : 1;
  if (host) v *= playsAt(boy, host) ? PATH.on : PATH.off;
  else if (mentor) v *= 1 + PATH.taught * (mentor.attributes.leadership / 100) * (UNIT_OF[mentor.position] === UNIT_OF[boy.p.position] ? 1 : 0.5);
  if (boy.switched === year) v *= PATH.relearns;
  return v;
}
/** The club that borrows him: of those given, the one whose men are a little better than he is */
export const hostFor = <C extends Pick<Club, 'id' | 'squad'>>(boy: Boy, clubs: readonly C[]): C | undefined => [...clubs].sort((a, b) => Math.abs(placeLevel(a) - boy.p.ability - 4) - Math.abs(placeLevel(b) - boy.p.ability - 4) || a.id - b.id)[0];
/** Positions he could be turned into */
export const couldPlay = (p: Player): Position[] => (p.position === 'GK' ? [] : (Object.keys(NEEDS) as Position[]).filter((q) => q !== p.position && q !== 'GK' && basicFit(p.position, q, p.foot) >= COVER - 0.05));
/** He is turned into something else. What he can become moves with how his gifts suit the new place. */
export function switched(boy: Boy, to: Position, year: number): Boy {
  const p = boy.p, fit = basicFit(p.position, to, p.foot), ability = r1(rate(p.attributes, to));
  const learned = { ...p.learned, [to]: Math.max(p.learned[to] ?? 0, fit >= COMFORTABLE ? COMFORTABLE : fit > OUT_OF_PLACE + 0.05 ? COVER : 0) || NATURAL };
  const potential = r1(Math.max(ability, Math.min(97, p.potential + rate(p.limits, to) - rate(p.limits, p.position))));
  return { ...boy, switched: year, p: { ...p, position: to, learned, ability, potential } };
}
export const focusesFor = (p: Pick<Player, 'position'>): readonly Focus[] => [...new Set([...FOCUSES.youth, ...FOCUSES[trainerOf(p, 30)]])];
