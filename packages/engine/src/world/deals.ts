/** Buying players: when the windows are open, what a club and a man say to an offer, who has no club, and what happens when somebody moves. Pure, except `moveMan`, which changes the league it is given, as a matchday does. Plan: Transfers and Seasons (v2), sections 3, 4 and 10. */
import { createRng, type Player, type Position, type Rng } from '@bl/shared';
import type { Abroad } from './abroad.ts';
import { type Club, makePlayer, startersAt, type World } from './generate.ts';
import { freshMemory, type Memory, pairKey } from './memory.ts';
import { nice, shownOf } from './money.ts';
import type { PlayerSeason, Season } from './season.ts';

export interface Window { name: 'summer' | 'January'; from: string; /** deadline day, the last on which an offer can be made */ to: string }
const windowsOf = (year: number): Window[] => [{ name: 'January', from: `${year}-01-01`, to: `${year}-01-22` }, { name: 'summer', from: `${year}-06-01`, to: `${year}-08-15` }];
export const windowOn = (date: string): Window | undefined => windowsOf(Number(date.slice(0, 4))).find((w) => date >= w.from && date <= w.to);
/** The first one that opens after this day */
export const nextWindow = (date: string): Window => { const y = Number(date.slice(0, 4)); return [...windowsOf(y), ...windowsOf(y + 1)].find((w) => w.from > date)!; };
export const isMonday = (date: string): boolean => new Date(`${date}T12:00:00Z`).getUTCDay() === 1;
/** The last days of the next five seasons. Until 1 July the season that is running, or has just ended, counts for the January window only. */
export const endsFrom = (date: string): string[] => { const y = Number(date.slice(0, 4)) + (date.slice(5) >= '06-01' ? 1 : 0); return Array.from({ length: 5 }, (_, i) => `${y + i}-06-30`); };

export const DEAL = {
  /** a club takes up to this much less than it asks */ margin: 0.08, /** below this share of its price an offer is a bad one, and after so many it stops talking */ bad: 0.75, patience: 2, squad: 30,
  /** a man weighs three things. Playing: first choice, second, and further back */ plays: [1, -0.5, -2], /** a young or an old one minds less to sit out */ sits: 0.8,
  /** one point for so many points of overall between the clubs, at most so much either way */ size: 6, worst: -2, best: 1, /** somebody without a club is glad of one */ free: 0.5, taste: 0.35,
  /** a point he is missing costs this share of his wage, and money makes up for at most so many */ pay: 0.25, most: 1.6,
  /** without a club: how many, how good */ pool: 30, level: 61, spread: 6,
};
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export type Answer = 'yes' | 'price' | 'bad';
/** What a club says. The same offer always gets the same answer, also after loading a save again. */
export const clubSays = (fee: number, ask: number, seed: string, year: number, id: number): Answer => (fee >= ask * (1 - createRng(`margin/${seed}/${year}/${id}`).next() * DEAL.margin) ? 'yes' : fee >= ask * DEAL.bad ? 'price' : 'bad');
export interface Mind { /** the least he comes for, in a month */ wage: number; comes: boolean; /** what speaks against it, the biggest first */ against: ('bench' | 'spare' | 'size')[] }
/** What a man thinks of a club. `place`: 0 he would start, 1 second choice, 2 further back. `usual`: what he would want from a club like his own. */
export function mindOf(x: { place: 0 | 1 | 2; age: number; usual: number; mine: number; his?: number; seed: string; id: number }): Mind {
  const plays = DEAL.plays[x.place]! + (x.place === 1 && (x.age <= 21 || x.age >= 32) ? DEAL.sits : 0), size = x.his === undefined ? DEAL.free : cl((x.mine - x.his) / DEAL.size, DEAL.worst, DEAL.best), short = -(plays + size + createRng(`taste/${x.seed}/${x.id}`).normal(0, DEAL.taste));
  const against = ([[x.place === 2 ? 'spare' : 'bench', plays], ['size', size]] as ['bench' | 'spare' | 'size', number][]).filter(([, v]) => v < -0.2).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  return { wage: nice(x.usual * (1 + Math.max(0, short) * DEAL.pay)), comes: short <= DEAL.most, against };
}
/** How many men of a club are better than him in his position, as first choice, second, or further back */
export function placeIn(club: Club, x: Season, p: Player, shown: number): { place: 0 | 1 | 2; /** the man he would have to beat, or has beaten */ rival?: Player } {
  const same = club.squad.filter((q) => q.id !== p.id && q.position === p.position).map((q) => ({ q, v: shownOf(q, x.players.get(q.id)!.memory) })).sort((a, b) => b.v - a.v), better = same.filter((q) => q.v >= shown).length, n = startersAt(p.position);
  return { place: better < n ? 0 : better < n * 2 ? 1 : 2, rival: same[n - 1]?.q };
}
/** The men who start in every position as things are, without one of them */
export function likely(club: Club, x: Season, without?: number): Player[] {
  const by = Map.groupBy(club.squad.filter((p) => p.id !== without), (p) => p.position);
  return [...by].flatMap(([pos, men]) => men.map((p) => ({ p, v: shownOf(p, x.players.get(p.id)!.memory) })).sort((a, b) => b.v - a.v).slice(0, startersAt(pos)).map((q) => q.p));
}
const START: PlayerSeason = { energy: 100, apps: 0, goals: 0, assists: 0, yellows: 0, reds: 0, ratings: 0, banned: 0, injured: 0, run: 0, recent: [], memory: freshMemory() };
export const freshSeason = (level = 0): PlayerSeason => ({ ...START, recent: [], memory: { ...freshMemory(), now: level, best: level, worst: level } });
export interface Free { p: Player; own: PlayerSeason; /** he plays abroad, and costs a fee: abroad.ts. Without it he has no club. */ abroad?: Abroad; /** a manager's club let him go on this day */ left?: { club: number; date: string } }
/** Men without a club, new ones every summer */
export function freeMen(seed: string, year: number): Free[] {
  const all = createRng(`free/${seed}/${year}`), order: Position[] = ['GK', 'CB', 'RB', 'LB', 'DM', 'CM', 'AM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CB', 'CM', 'ST'];
  return Array.from({ length: DEAL.pool }, (_, i) => { const rng = all.stream(String(i)), pos = order[i % order.length]!, age = Math.round(cl(rng.normal(28, 4), 20, 35)), level = cl(rng.normal(DEAL.level, DEAL.spread), 45, 74); return { p: makePlayer(rng, 700_000 + (year - 2026) * 100 + i, pos, level, year, { age, potential: level + (age < 24 ? rng.next() * 6 : 0) }), own: freshSeason() }; });
}
/** The man an AI club brings in from abroad with the money it got: usually a little weaker */
export function replacement(sold: Player, year: number, id: number, rng: Rng, from?: string): Player {
  const age = rng.int(21, 28), now = sold.ability - cl(rng.normal(1.2, 1.2), -0.5, 4);
  return makePlayer(rng, id, sold.position, now, year, { age, potential: now + Math.max(0, 26 - age) * 0.7 * rng.next() }, from);
}
/** The lowest shirt number nobody at the club wears. He keeps his own if he can. */
export const shirtFor = (club: Club, wish: number): number => { const taken = new Set(club.squad.map((p) => p.number)); if (wish && !taken.has(wish)) return wish; let n = 12; while (taken.has(n)) n++; return n; };
/** Squads and seasons are kept in the order a save gives them back, so that a match is the same before and after loading */
export const inOrder = (x: Season): void => { x.players = new Map([...x.clubs.values()].flatMap((c) => c.squad).map((p) => [p.id, x.players.get(p.id)!])); };
export const forget = (x: Season, id: number): void => { for (const c of x.clubs.values()) for (const q of c.squad) x.pairs.delete(pairKey(id, q.id)); };
/** He leaves his club, or the men without one, and is there for the next match. This season's numbers come with him. */
export function moveMan(world: World, seasons: readonly Season[], man: Free, to: number, from?: number, instead?: Player): Player {
  const at = (id: number) => seasons.find((x) => x.clubs.has(id))!, x = at(to), club = x.clubs.get(to)!;
  if (from !== undefined) {
    const y = at(from), old = y.clubs.get(from)!;
    forget(y, man.p.id); y.players.delete(man.p.id);
    old.squad = old.squad.filter((q) => q.id !== man.p.id);
    if (instead) { instead.number = shirtFor(old, man.p.number); old.squad = [...old.squad, instead].sort((a, b) => a.id - b.id); y.players.set(instead.id, freshSeason()); }
    inOrder(y);
  }
  const p: Player = { ...man.p, number: shirtFor(club, man.p.number) }, m: Memory = { ...man.own.memory, trust: 0.5 };
  delete m.partner;
  club.squad = [...club.squad, p].sort((a, b) => a.id - b.id);
  x.players.set(p.id, { ...man.own, memory: m });
  inOrder(x);
  return p;
}
/** The best he could become, in words */
export const promise = (ovr: number, could: number, age: number): string => (age < 26 && could - ovr >= 6 ? 'He could become much better.' : age < 27 && could - ovr >= 2.5 ? 'He is still improving.' : 'This may be as good as he gets.');
