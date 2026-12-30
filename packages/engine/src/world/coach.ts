/** The head coaches of the other clubs. The character (`Profile`) has been in every league from the start. Name, country and birthday come from the seed, so leagues that are already running have the same coaches after an update, and nothing has to be saved. */
import { type Attribute, createRng, type Player } from '@bl/shared';
import { NEEDED, type Profile } from '../tactics/manager.ts';
import { likesKind } from '../tactics/people.ts';
import type { World } from './generate.ts';
import { giantOf } from './giants.ts';
import { NAMES } from './names.ts';

export interface Coach { name: string; nationality: string; born: number; g?: 'm' | 'f'; /** his face hangs on it, if he came later */ key?: string; face?: string; led?: { club: number; until: string } }
const known = new Map<string, Coach[]>();
/** One for each club, by club id. No two have the same name. */
function coachesOf(seed: string, clubs: number): Coach[] {
  const key = `${clubs}/${seed}`, old = known.get(key); if (old) return old;
  const everyone = Object.entries(NAMES), names = new Set<string>();
  const all = Array.from({ length: clubs }, (_, i): Coach => {
    const rng = createRng(`coach/${seed}/${i + 1}`), giant = giantOf(i + 1), pools = giant ? everyone.map(([k, p]) => [k, { ...p, weight: k === giant.from ? 1 : 0 }] as const) : everyone, total = pools.reduce((n, [, p]) => n + p.weight, 0);
    for (;;) {
      let roll = rng.next() * total; const [nationality, pool] = pools.find(([, p]) => (roll -= p.weight) < 0) ?? pools[0]!, name = `${rng.pick(pool.first)} ${rng.pick(pool.last)}`;
      if (!names.has(name)) { names.add(name); return { name, nationality, born: 2026 - Math.round(Math.max(35, Math.min(60, rng.normal(47, 6)))) }; }
    }
  });
  if (known.size > 20) known.clear();
  known.set(key, all); return all;
}
export const coachOf = (world: Pick<World, 'seed' | 'clubs'>, club: number): Coach => world.clubs.find((c) => c.id === club)?.manager.who ?? coachesOf(world.seed, world.clubs.length)[club - 1]!;

/** Above and below these he is known for a habit */
const STRONG = 0.65, WEAK = 0.35;
const SAYS: Record<'youth' | 'thrift' | 'loyalty' | 'patience' | 'risk', [much: string, little: string]> = {
  youth: ['Trusts young players and looks for them', 'Prefers experienced men'], thrift: ['Careful with money', 'Spends what he has'], loyalty: ['Hates to sell his best men', 'Sells when the price is right'],
  patience: ['Sticks to his idea when results are bad', 'Changes things quickly'], risk: ['Takes risks', 'Plays it safe'],
};
/** What everybody knows about him: up to three things, what stands out most first */
export const knownFor = (p: Profile): string[] => (Object.keys(SAYS) as (keyof typeof SAYS)[]).filter((k) => p[k] >= STRONG || p[k] <= WEAK).sort((a, b) => Math.abs(p[b] - 0.5) - Math.abs(p[a] - 0.5)).slice(0, 3).map((k) => SAYS[k][p[k] >= STRONG ? 0 : 1]);

const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), KEEPING = new Set(['reflexes', 'handling', 'aerial', 'distribution']);
/** How much he suits the football of this coach, about -1.5 to 1.5 points */
export function madeFor(c: Profile, p: Player): number {
  if (p.position === 'GK') return cl(likesKind(c.philosophy, p) * 0.7, -1.5, 1.5);
  const a = p.attributes, need = NEEDED[c.philosophy], field = (Object.keys(a) as Attribute[]).filter((k) => !KEEPING.has(k)), mean = (ks: readonly Attribute[]) => ks.reduce((n, k) => n + a[k], 0) / ks.length;
  return cl((mean(need) - mean(field)) * 0.12 + likesKind(c.philosophy, p) * 0.7, -1.5, 1.5);
}
/** How much he likes a man of this age, about -2 to 2 points */
export const likesAge = (c: Profile, age: number): number => (c.youth - 0.5) * 2 * cl((26 - age) / 4, -2, 2);
export const taste = (c: Profile, p: Player, age: number): number => madeFor(c, p) + likesAge(c, age);
/** The oldest he would buy */
export const oldestFor = (c: Profile): number => (c.youth >= STRONG ? 30 : c.youth <= WEAK ? 33 : 32);
/** The share of his club's money he is ready to spend on one man */
export const spends = (c: Profile): number => 1 - c.thrift * 0.5;
/** Whoever hates to lose a man asks up to a tenth more for him, and others less */
export const clings = (c: Profile): number => 1 + (c.loyalty - 0.5) * 0.2;
export const isLoyal = (c: Profile): boolean => c.loyalty >= STRONG;
/** Why he wants just this man, if there is a reason of his own */
export function wantsHim(c: Profile, p: Player, age: number): string | undefined {
  if (c.youth >= STRONG && age <= 22) return 'likes to build on young players';
  if (c.youth <= WEAK && age >= 29) return 'wants experienced men';
  return madeFor(c, p) >= 0.6 ? 'thinks he is made for the way they play' : undefined;
}
