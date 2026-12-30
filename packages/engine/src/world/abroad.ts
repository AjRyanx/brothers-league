/** The world market: about 200 men who play abroad and can be bought. Their clubs are not in the game, only the country. Raw talents, ready players and old stars, some of them new every July and January. Pure. Plan: The Crown (v2), section 9. */
import { createRng, type Player, type Position, type Rng } from '@bl/shared';
import { type Free, freshSeason } from './deals.ts';
import { ageAt, makePlayer } from './generate.ts';
import { aged, stops } from './turn.ts';

/** Where he plays, and until when. What kind he is follows from his age: `kindAbroad`. */
export interface Abroad { country: string; /** always a 30 June */ ends: string }
export const KINDS_ABROAD = ['talent', 'ready', 'old'] as const;
export type KindAbroad = (typeof KINDS_ABROAD)[number];
export const kindAbroad = (age: number): KindAbroad => (age <= 21 ? 'talent' : age <= 30 ? 'ready' : 'old');
export const WORLD_MARKET = {
  /** how many of each kind, over all positions */ men: { talent: 75, ready: 99, old: 35 } as Record<KindAbroad, number>,
  /** this share of them is gone when new ones come: found a new club abroad, or stays where he is */ leaves: { July: 0.6, January: 0.35 },
  /** what they can do, and how much that differs. A talent now, and at his best; the ready ones in three groups, for every purse */ now: [60, 4], best: [75.5, 5.5], ready: [[62, 3], [70.5, 2.5], [77, 2.5]], old: [75, 3.5],
  /** a man abroad thinks his club is this much weaker than he is. So a big name does not come to a small club. */ below: 3,
  /** matches he is taken to have played in a season, because nobody sees them */ apps: 20,
};
const SPOTS: readonly Position[] = ['GK', 'CB', 'RB', 'LB', 'DM', 'CM', 'AM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CB', 'CM', 'ST'];
/** Not every club plays with these, so the league has few of them. Abroad there are more ready ones, and more good ones. */
const RARE: readonly Position[] = ['AM', 'RW', 'LW', 'AM', 'LM', 'RM'];
/** the dearer men fewest clubs have to sell */
const SCARCE: readonly Position[] = ['AM', 'RW', 'LW'];
const FROM: Record<KindAbroad, readonly (readonly [string, number])[]> = {
  talent: [['BRA', 30], ['ARG', 20], ['NGA', 18], ['GHA', 14], ['FRA', 5], ['POR', 4], ['ESP', 4], ['NED', 3], ['GER', 2]],
  ready: [['ESP', 15], ['GER', 15], ['FRA', 14], ['ITA', 14], ['POR', 11], ['NED', 11], ['BRA', 10], ['ARG', 8], ['NGA', 1], ['GHA', 1]],
  old: [['ESP', 20], ['ITA', 20], ['GER', 17], ['FRA', 15], ['POR', 10], ['NED', 8], ['BRA', 6], ['ARG', 4]],
};
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** How many of this kind there should be in each position */
export function wanted(kind: KindAbroad): Map<Position, number> { const out = new Map<Position, number>(), n = WORLD_MARKET.men[kind], from = kind === 'ready' ? 0 : kind === 'talent' ? 5 : 10; for (let i = 0; i < n; i++) { const all = kind === 'ready' ? [...SPOTS.slice(0, 12), ...RARE, ...SCARCE] : SPOTS, p = all[(from + i) % all.length]!; out.set(p, (out.get(p) ?? 0) + 1); } return out; }
function make(rng: Rng, id: number, kind: KindAbroad, pos: Position, year: number, /** counts the ready ones, so that every position has cheap and dear ones */ nth: number, names: ReadonlySet<string>): Free {
  const list = FROM[kind], roll = rng.next() * list.reduce((n, [, w]) => n + w, 0); let sum = 0; const country = list.find(([, w]) => (sum += w) > roll)![0];
  const some = ([mean, by]: readonly number[]) => mean! + cl(rng.normal(0, by!), -2.5 * by!, 2.5 * by!), age = kind === 'talent' ? rng.int(17, 21) : kind === 'ready' ? rng.int(23, 29) : rng.int(31, pos === 'GK' ? 36 : 34);
  // the older a talent, the nearer he is to his best
  const best = kind === 'talent' ? some(WORLD_MARKET.best) : 0, now = kind === 'talent' ? Math.min(best - 2, some(WORLD_MARKET.now) + (age - 19) * 1.5) : some(kind === 'old' ? WORLD_MARKET.old : WORLD_MARKET.ready[RARE.includes(pos) ? [2, 1, 2, 0][nth % 4]! : nth % 3]!);
  let p: Player;
  // a talent plays where he was born
  do p = makePlayer(rng, id, pos, now, year, { age, potential: kind === 'talent' ? best : now + Math.max(0, 26 - age) * rng.next() }, country); while (names.has(p.name) || (kind === 'talent' && p.nationality !== country));
  return { p, own: freshSeason(), abroad: { country, ends: `${year + (kind === 'old' ? rng.int(1, 2) : rng.int(1, 4))}-06-30` } };
}
/** Fills the market up: new men in every position and of every kind that is short. `first`: the lowest number that is free. */
export function arrivals(seed: string, date: string, year: number, here: readonly Free[], first: number): Free[] {
  const all = createRng(`abroad/${seed}/${date}`), names = new Set(here.map((f) => f.p.name)), out: Free[] = [];
  for (const kind of KINDS_ABROAD) {
    const same = here.filter((f) => f.abroad && kindAbroad(ageAt(f.p, year)) === kind);
    for (const [pos, n] of wanted(kind)) for (let i = same.filter((f) => f.p.position === pos).length; i < n; i++) { const id = first + out.length, f = make(all.stream(`${kind}/${pos}/${i}`), id, kind, pos, year, i, names); names.add(f.p.name); out.push(f); }
  }
  return out;
}
/** Who is still there when new ones come. In July (`older`) everybody is a year older first. `keeps`: men somebody is after stay for now. */
export function remaining(seed: string, date: string, year: number, here: readonly Free[], older: boolean, keeps: (id: number) => boolean): Free[] {
  const all = createRng(`leaves-abroad/${seed}/${date}`);
  return here.flatMap((f): Free[] => {
    const rng = all.stream(String(f.p.id)), age = ageAt(f.p, year), gone = rng.next() < WORLD_MARKET.leaves[older ? 'July' : 'January'], done = older && stops(f.p, age, rng);
    if (done || (gone && !keeps(f.p.id))) return [];
    return [{ ...f, p: older ? aged(f.p, age, WORLD_MARKET.apps, rng) : f.p, abroad: { ...f.abroad!, ends: f.abroad!.ends < date ? `${year + rng.int(1, 2)}-06-30` : f.abroad!.ends } }];
  });
}
