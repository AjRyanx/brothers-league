/** What people think a man is worth to a team, when nobody can see his true level: a manager's analyst and chief scout, and the other clubs. They look at what is true and get it wrong, each in his own way and always in the same direction. Pure, and repeatable from the league's seed: loading a save again changes nobody's mind. Plan: Moneyball (v1), sections 6 to 8. */
import { createRng, type Player } from '@bl/shared';
import { type Club, startersAt, WORLD } from './generate.ts';
import { believed, lucky, shownOf } from './money.ts';
import type { PlayerSeason, Season } from './season.ts';

const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Best to worst: one of your three best, better than who plays there, second choice, for emergencies, not good enough */
export const RUNGS = ['star', 'starter', 'squad', 'backup', 'not'] as const;
export type Rung = (typeof RUNGS)[number];
export type Post = 'analyst' | 'scout';
export type Blind = 'goals' | 'team' | 'division' | 'early' | 'youth' | 'age' | 'athletes';
/** `quality` 0 to 1. He hides it, and his weakness, from everybody. */
export interface Staff { post: Post; quality: number; blind: Blind; attrs?: Attrs }
/** Scout: judging, sense of the system, speed. Analyst: numbers, seeing through luck, allowing for team and division. 0 to 1. */
export type Attr = 'judging' | 'sense' | 'speed' | 'numbers' | 'luck' | 'context';
export type Attrs = Partial<Record<Attr, number>>;
export const ATTRS: Record<Post, readonly Attr[]> = { scout: ['judging', 'sense', 'speed'], analyst: ['numbers', 'luck', 'context'] };
export const ATTR_NAME: Record<Attr, string> = { judging: 'Judging a player', sense: 'Sense of your system', speed: 'Speed', numbers: 'Reading numbers', luck: 'Seeing through luck', context: 'Allowing for team and division' };
/** Where his blind spot lies */
const WEAK_IN: Record<Post, Partial<Record<Blind, Attr>>> = { scout: { youth: 'judging', age: 'judging', athletes: 'sense', early: 'speed' }, analyst: { early: 'numbers', goals: 'luck', team: 'context', division: 'context' } };
/** Three of them, around how good he is. The one where his blind spot lies is the lowest. */
export function attrsOf(key: string, who: Pick<Staff, 'post' | 'quality' | 'blind'>): Attrs {
  const rng = createRng(`attrs/${key}/${who.post}`), names = ATTRS[who.post], v = names.map(() => rng.normal(0, 0.1)).sort((a, b) => a - b), mean = v.reduce((a, b) => a + b, 0) / v.length;
  const low = WEAK_IN[who.post][who.blind] ?? names[0]!, order = [low, ...names.filter((n) => n !== low)];
  return Object.fromEntries(order.map((n, i) => [n, cl(who.quality + v[i]! - mean, 0, 1)]));
}
export const STAFF = {
  /** everybody begins with ordinary men */ ordinary: 0.5,
  blind: { analyst: ['goals', 'team', 'division', 'early'], scout: ['youth', 'age', 'athletes', 'early'] } as Record<Post, Blind[]>,
  /** how far off he is, in points of overall: about a man he hardly knows, and about one he knows well */ off: { analyst: [5, 1.8], scout: [4.6, 1.5] } as Record<Post, [number, number]>,
  /** about a man who plays abroad he is this much further off, until he has seen him often */ abroad: 1.45,
  /** so many matches until half of the difference is gone */ half: { analyst: 7, scout: 2 } as Record<Post, number>,
  /** how much worse the worst is, and how big his weakness is, from worst to best */ spread: [1.6, 0.55], weak: [4.5, 0.8],
  /** the analyst says nothing about a man with fewer matches */ least: 1,
  /** he calls himself fairly sure, and sure, from so many matches */ sure: { analyst: [6, 14], scout: [1, 3] } as Record<Post, [number, number]>,
  /** so many matches until a new man shows what he has */ settle: 5,
  /** this far behind the man in front of him he is no second choice, and no backup */ squad: 9, backup: 14,
};
/** The two men a manager has. The first two are ordinary, but each has his own weakness. */
export function staffOf(seed: string, seat: number, post: Post): Staff { return { post, quality: STAFF.ordinary, blind: createRng(`staff/${seed}/${seat}/${post}`).pick(STAFF.blind[post]) }; }
export interface Guess { level: number; /** 0 unsure, 1 fairly sure, 2 sure */ sure: 0 | 1 | 2; /** how far off he may be */ off: number }
/** What a member of staff thinks of a man. `matches`: how many he has to go by. */
export function sees(who: Staff, key: string, p: Player, o: PlayerSeason, age: number, matches: number, club?: Club, /** he plays abroad, where nobody of us goes */ abroad = false): Guess | undefined {
  if (who.post === 'analyst' && matches < STAFF.least) return undefined;
  const shown = shownOf(p, o.memory), [far, near] = STAFF.off[who.post], [worst, best] = STAFF.spread, [much, little] = STAFF.weak, q = who.attrs?.[who.post === 'scout' ? 'judging' : 'numbers'] ?? who.quality, blunt = who.attrs?.[WEAK_IN[who.post][who.blind]!] ?? who.quality;
  const off = (near + (far * (abroad ? STAFF.abroad : 1) - near) * 0.5 ** (matches / STAFF.half[who.post])) * (worst! + (best! - worst!) * q), weak = much! + (little! - much!) * blunt;
  const drives: Record<Blind, () => number> = {
    goals: () => cl(lucky(p, o) * 2, -0.6, 1.2), team: () => (club ? cl((usual(club) - WORLD.starters[club.division](60)) / 8, -1, 1) : 0), division: () => (club?.division === 2 ? 1 : 0), early: () => 0,
    youth: () => (age <= 22 ? 1 : 0), age: () => (age <= 21 ? -1 : age >= 30 ? 0.5 : 0), athletes: () => (p.position === 'GK' ? 0 : cl(((p.attributes.pace + p.attributes.strength) / 2 - (WORLD.athleticLevel + p.ability) / 2 + 2) / 8, -0.8, 1)),
  };
  const [some, enough] = STAFF.sure[who.post], n = matches * (who.blind === 'early' ? 1 + weak / 2 : 1) * (1.3 - 0.6 * q);
  return { level: shown + createRng(`sees/${key}/${who.post}/${p.id}`).normal(0, 1) * off * (who.blind === 'early' && matches < enough! ? 1.25 : 1) + drives[who.blind]() * weak, sure: n >= enough! ? 2 : n >= some! ? 1 : 0, off };
}
/** Two opinions in one: whoever is usually nearer counts more */
export function agreed(all: readonly Guess[]): Guess | undefined {
  if (!all.length) return undefined;
  const w = all.map((q) => 1 / q.off ** 2), sum = w.reduce((a, b) => a + b, 0), level = all.reduce((a, q, i) => a + q.level * w[i]!, 0) / sum, apart = Math.max(...all.map((q) => q.level)) - Math.min(...all.map((q) => q.level)), sure = Math.max(...all.map((q) => q.sure));
  // when they contradict each other nobody can be sure
  return { level, off: Math.sqrt(1 / sum), sure: Math.max(0, sure - (apart > 6 ? 1 : 0)) as Guess['sure'] };
}
/** The club's own starters, as its name promises */
const usual = (c: Club): number => WORLD.starters[c.division](c.reputation);
export type Levels = readonly { id: number; pos: Player['position']; v: number }[];
/** What a club's own men show, the best first */
export const levelsOf = (club: Club, x: Season): Levels => club.squad.map((q) => ({ id: q.id, pos: q.position, v: shownOf(q, x.players.get(q.id)!.memory) })).sort((a, b) => b.v - a.v || a.id - b.id);
/** What a level means in this team */
export function stepIn(team: Levels, p: Pick<Player, 'id' | 'position'>, level: number): Rung {
  const all = team.filter((q) => q.id !== p.id), n = startersAt(p.position), same = all.filter((q) => q.pos === p.position), eleven = all.slice(0, 11), usually = eleven.reduce((a, q) => a + q.v, 0) / Math.max(1, eleven.length);
  // where nobody plays there, he is measured against the team
  const first = same[n - 1]?.v ?? usually - 4, better = same.filter((q) => q.v >= level).length;
  if (level > first) return level >= (all[2]?.v ?? 0) ? 'star' : 'starter';
  return first - level > STAFF.backup ? 'not' : better < n * 2 && first - level <= STAFF.squad ? 'squad' : 'backup';
}
/** What another club makes of a man who does not play for it: half what everybody says, half its own eyes, and its own mistake */
export function clubSees(seed: string, at: number, p: Player, o: PlayerSeason, age: number, club?: Club, /** share of its own eyes */ eyes = 0.5): number {
  return believed(seed, p, o, age, club) * (1 - eyes) + shownOf(p, o.memory) * eyes + createRng(`club/${seed}/${at}/${p.id}`).normal(0, 1.5);
}
export const RUNG_NAME: Record<Rung, string> = { star: 'Star', starter: 'Starter', squad: 'Squad man', backup: 'Backup', not: 'Not for us' };
/** The one scale on every screen, for clubs, parts of a team and men: the part of the league where this level belongs. The gaps between the clubs of a new league fall about here. */
export const TIERS = ['Division 2', 'Lower table', 'Mid-table', 'Top six', 'Title'] as const;
const FROM = [67, 71, 73, 75, 77, 79, 81, 82, 84];
/** 0.5 to 5, in halves: how many of the five bars are full */
export const tierOf = (level: number): number => (1 + FROM.filter((v) => Math.round(level) >= v).length) / 2;
/** about the level that so many bars mean: only for sums and for putting men in order */
export const levelAt = (tier: number): number => [60, 69, 71.5, 73.5, 75.5, 77.5, 79.5, 81, 82.5, 85][Math.round(tier * 2) - 1]!;
export const tierName = (tier: number): string => TIERS[Math.max(1, Math.ceil(tier)) - 1]!;
/** The one answer on another club's man, the same on every screen: the staff's judgement, his age and whether his wage fits. `room`: wages still free in a month. */
export const VERDICTS = ['Sign him', 'Watch him first', 'Risky', 'Leave him'] as const;
export type StaffAnswer = 0 | 1 | 2 | 3;
export function verdictOf(step: Rung, sure: number, age: number, wants: number, room: number): StaffAnswer {
  const rung = RUNGS.indexOf(step);
  if (wants > room || rung > 2 || (rung === 2 && sure > 0)) return 3;
  if (age >= 32 || wants > room * 0.75) return 2;
  return rung < 2 && sure === 2 ? 0 : 1;
}
