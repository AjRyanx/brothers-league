/** From one season to the next: who goes up and down, a year older, who stops, who comes. Pure: the same seasons always give the same summer. Plan: Transfers and Seasons (v2), section 12. */
import { ATTRIBUTES, type Attribute, createRng, type Player, type Rng } from '@bl/shared';
import { SHIFT } from '../players/conditions.ts';
import { rate } from '../players/ratings.ts';
import { pickLineup, rateTeam } from '../tactics/lineup.ts';
import { chooseSystem } from '../tactics/manager.ts';
import { cupWinner, qualified } from './cup.ts';
import { ageAt, type Club, makePlayer, REPUTATION, startersAt, type Where, WORLD, type World } from './generate.ts';
import { giantOf, giantSystem, tiltOf } from './giants.ts';
import { KEEP } from './keep.ts';
import { freshMemory, type Memory, pairKey, type Pairs, PAIRS } from './memory.ts';
import { type Attention, trainingFor, pushOf, TRAINING, type Trained } from './training.ts';
import { schooled } from './works.ts';
import { type Bossed, type PlayerSeason, type Season, type Seasons, movers, startSeason, tableOf } from './season.ts';

/** The day the new season is there: new divisions, new fixtures, everybody a year older */
export const turnDay = (year: number): string => `${year + 1}-07-01`;
export const TURN = {
  /** matches a man at a Giant is taken to have played, because nobody sees them */ abroad: 10,
  /** share of the gap to his best that a young man closes: this over the years until he is grown, more or less by chance, and by how much he played */ grown: 26, growth: 1.35, luck: 0.35, played: 1.2, unused: 0.7, weeks: 52,
  /** points of overall lost in a year, from the age of 30 on. Keepers are three years behind. */ decline: [0.6, 0.9, 1.3, 2.1, 2.8, 3.4, 4, 4.5], /** and by chance, for everybody */ chance: 0.7,
  /** how likely he stops, from the age of 33 on. Nobody plays on after 39. */ stops: [0.1, 0.25, 0.45, 0.65, 0.8, 0.9], oldest: 39, keeper: 3,
  /** a man who is this far above or below what his club would have in his place leaves an AI club, and at most so many a summer */ above: 9, below: 6, leave: 5, /** a club that has just come up changes more, and is stricter */ risen: 6, strict: 3, /** men brought in make up this share of what the team is short of */ short: 0.9, /** of those an AI club brings in, this many are youngsters */ young: 0.4,
  /** youngsters: his best is drawn around the middle between his club and his division */ talent: 5.5, share: 0.35,
  /** a club's standing moves this far towards where it finished, and this far back to the usual spread of a division */ finish: 0.25, spread: 0.5, /** and by chance: good and bad years on the board and in the market. Without it one club wins most titles. */ drift: 2.5,
  /** matches from now an injury has healed over a summer */ heals: 14, /** and what is left of a good or a bad run, and of understanding above the ordinary */ belief: 0.5, bonds: 0.9, /** how well new men know the others after a summer together */ met: 35, /** what a year adds to leadership until he is 33. It is experience, so it has no limit. */ leads: 1.5,
};
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), r1 = (v: number) => Math.round(v * 10) / 10, BODY = new Set<Attribute>(['pace', 'acceleration', 'stamina', 'jumping', 'strength']), /** the legs lose most, the head and the body less */ LOSES = (k: Attribute) => (k === 'pace' || k === 'acceleration' || k === 'stamina' ? 1.8 : k === 'strength' ? 0.4 : 0.8), REACH = (k: Attribute) => (BODY.has(k) ? SHIFT.body : 1);

export interface Moved { club: number; from: 1 | 2; to: 1 | 2 }
export interface Left { id: number; name: string; club: number; age: number; position: Player['position']; ability: number; /** he stopped playing, or an AI club let him go */ why: 'retired' | 'abroad' }
export interface Came { id: number; club: number; age: number; /** out of the club's own youth, or from another country */ from: 'youth' | 'abroad' | 'academy' }
export interface Turn { /** who goes to the Continental Cup */ entrants: [number, number]; /** the year the new season starts */ year: number; champions: [number, number]; moved: Moved[]; left: Left[]; came: Came[]; /** those an AI club found too weak, a year older: they have no club now */ freed: Player[]; /** by player: overall before and after, on an ordinary day */ grew: Map<number, [number, number]>; world: World; seasons: Seasons }

/** The same growth, more of it where the focus is. What he is worth in his position grows as much as without it, so a focus is a choice and not a gift. */
function turned(p: Player, by: Partial<Record<Attribute, number>>, gap: Partial<Record<Attribute, number>>, focus: Attention['focus']): Partial<Record<Attribute, number>> {
  const base = rate(p.attributes, p.position), counts = (k: Attribute) => rate({ ...p.attributes, [k]: p.attributes[k] + 10 }, p.position) / 10 - base / 10 + 0.004, out = { ...by }; let more = 0, rest = 0;
  for (const k of ATTRIBUTES) { const w = focus.get(k) ?? 0, d = by[k] ?? 0; if (w) { out[k] = Math.min(gap[k] ?? 0, d * (1 + TRAINING.focus * w)); more += (out[k]! - d) * counts(k); } else rest += d * counts(k); }
  // no more is taken from the rest than half of what it would have got
  const take = rest > 0 ? Math.min(0.5, more / rest) : 0, left = more > 0 ? Math.min(1, (take * rest) / more) : 0;
  for (const k of ATTRIBUTES) { const d = by[k] ?? 0; out[k] = focus.get(k) ? d + (out[k]! - d) * left : d * (1 - take); }
  return out;
}
/** A year older. `apps`: matches he played last season. `care`: what his coaches do with him; without it everything is as usual. */
export function aged(p: Player, age: number, apps: number, rng: Rng, care?: Attention, develop = true, developLeadership = true): Player {
  const a = { ...p.attributes }, peak = p.position === 'GK' ? age - TURN.keeper : age, push = care && pushOf(care);
  if (develop && age < TURN.grown) {
    const share = cl((TURN.growth / (TURN.grown - age + 1)) * (1 + rng.normal(0, TURN.luck)) * (apps >= 15 ? TURN.played : apps < 5 ? TURN.unused : 1) * (push?.grows ?? 1), 0, 1), gap: Partial<Record<Attribute, number>> = {}, by: Partial<Record<Attribute, number>> = {};
    for (const k of ATTRIBUTES) { gap[k] = Math.max(0, p.limits[k] + SHIFT.ordinary * REACH(k) - a[k]); by[k] = gap[k]! * share; }
    const got = care?.focus.size ? turned(p, by, gap, care.focus) : by;
    for (const k of ATTRIBUTES) a[k] += got[k]!;
  }
  // legs go first, what he has learned stays longer. Chance leaves the body alone: it is close to its limit already, so luck could only take from it.
  if (develop) {
    const lost = (peak >= 30 ? TURN.decline[Math.min(TURN.decline.length - 1, peak - 30)]! * cl(1 + rng.normal(0, 0.35), 0.2, 2) * (push?.loses ?? 1) : 0), luck = age >= 24 ? rng.normal(0, TURN.chance) : 0;
    for (const k of ATTRIBUTES) if (k !== 'leadership') a[k] = r1(cl(a[k] - lost * LOSES(k) * (1 - TRAINING.keeps.focus * (care?.focus.get(k) ?? 0)) + (BODY.has(k) ? 0 : luck), 5, Math.max(p.attributes[k], p.limits[k])));
  }
  a.leadership = r1(developLeadership ? Math.min(95, p.attributes.leadership + (age <= 33 ? TURN.leads : 0)) : p.attributes.leadership);
  const ability = r1(rate(a, p.position));
  return { ...p, attributes: a, limits: { ...p.limits, leadership: Math.max(p.limits.leadership, Math.round(a.leadership + 4)) }, ability, potential: age >= TURN.grown ? ability : Math.max(ability, p.potential) };
}
const growthShare = (age: number, apps: number, rng: Rng, push: ReturnType<typeof pushOf> | undefined): number => cl((TURN.growth / (TURN.grown - age + 1)) * (1 + rng.normal(0, TURN.luck)) * (apps >= 15 ? TURN.played : apps < 5 ? TURN.unused : 1) * (push?.grows ?? 1), 0, 1);
/** Apply a small share of the existing age update during a season. Contextual match memory is not an input. */
export function developWeek(world: Pick<World, 'seed' | 'year'>, seasons: Readonly<Seasons>, trained?: ReadonlyMap<number, Trained>): void {
  const all = createRng(`turn/${world.seed}/${world.year + 1}`);
  for (const x of seasons) for (const c of x.clubs.values()) {
    const train = trained?.get(c.id), clubRng = all.stream(`club/${c.id}`);
    for (const p of c.squad) {
      const own = x.players.get(p.id); if (!own) continue;
      const age = ageAt(p, world.year + 1), rng = clubRng.stream(`player/${p.id}`);
      if (stops(p, age, rng)) continue;
      own.developmentStart ??= p.ability;
      const apps = x.division === 3 ? TURN.abroad : own.apps;
      const care = train && trainingFor(train, p, age - 1), target = aged(p, age, apps, rng, care);
      const growthRng = clubRng.stream(`player/${p.id}`); stops(p, age, growthRng);
      const share = age < TURN.grown ? growthShare(age, apps, growthRng, care && pushOf(care)) : 0;
      Object.assign(p, oneWeek(p, age, apps, rng, care, share, target));
    }
  }
}
export function stops(p: Player, age: number, rng: Rng): boolean {
  if (age > TURN.oldest) return true;
  const n = age - 33 - (p.position === 'GK' ? TURN.keeper : 0), roll = rng.next();
  return n >= 0 && roll < TURN.stops[Math.min(TURN.stops.length - 1, n)]!;
}
const oneWeek = (p: Player, age: number, apps: number, rng: Rng, care: Attention | undefined, share: number, target = aged(p, age, apps, rng, care)): Player => {
  const step = share > 0 ? (1 - (1 - share) ** (1 / TURN.weeks)) / (share / TURN.weeks) : 1, attributes = { ...p.attributes };
  for (const k of ATTRIBUTES) { const delta = target.attributes[k] - p.attributes[k]; attributes[k] += (delta / TURN.weeks) * (age < TURN.grown && delta > 0 ? step : 1); }
  const ability = r1(rate(attributes, p.position));
  return { ...p, attributes, ability, potential: age >= TURN.grown ? ability : Math.max(p.potential, ability) };
};
/** What next July will really do to a man if everything goes on as it is. The same draws as in `turnYear`. Nobody may see it as it is. */
export function awaits(world: Pick<World, 'seed' | 'year'>, club: number, p: Player, apps: number, t?: Trained, weeks?: number): number {
  const age = ageAt(p, world.year + 1), rng = createRng(`turn/${world.seed}/${world.year + 1}`).stream(`club/${club}`).stream(`player/${p.id}`); stops(p, age, rng);
  if (weeks === undefined) return aged(p, age, apps, rng, t && trainingFor(t, p, age - 1)).ability - p.ability;
  let q = p;
  for (let i = 0; i < weeks; i++) {
    const next = createRng(`turn/${world.seed}/${world.year + 1}`).stream(`club/${club}`).stream(`player/${p.id}`); stops(q, age, next);
    const trained = t && trainingFor(t, q, age - 1), draw = createRng(`turn/${world.seed}/${world.year + 1}`).stream(`club/${club}`).stream(`player/${p.id}`); stops(q, age, draw);
    q = oneWeek(q, age, apps, next, trained, age < TURN.grown ? growthShare(age, apps, draw, trained && pushOf(trained)) : 0);
  }
  return q.ability - p.ability;
}
/** The strength a club of this standing has among its starters */
export const levelOf = (c: Pick<Club, 'division' | 'reputation'>): number => WORLD.starters[c.division](c.reputation);
const LADDER = { 1: REPUTATION[1].map(WORLD.starters[1]), 2: REPUTATION[2].map(WORLD.starters[2]), 3: REPUTATION[3].map(WORLD.starters[3]) }, standing = (division: Where, level: number) => { const a = WORLD.starters[division](0); return Math.round(cl((level - a) / (WORLD.starters[division](1) - a), 1, 100)); };

/** Everything that happens in the summer. Changes nothing it is given. `humans`: clubs run by people, where nobody comes or goes but by age. */
export function turnYear(world: World, seasons: Readonly<Seasons>, humans: readonly number[] = [], /** by club: what its own coaches do. Clubs without are as usual. */ trained?: ReadonlyMap<number, Trained>, /** by club: the youth squad of a manager's club. Such a club gets nobody for free: its own boys fill what it can't do without. */ academy?: ReadonlyMap<number, readonly Player[]>, /** live games have already applied attribute development weekly */ developmentApplied = false): Turn {
  const year = world.year + 1, all = createRng(`turn/${world.seed}/${year}`), tables = seasons.slice(0, 2).map(tableOf), order = tables.map((t) => t.map((r) => r.club)) as [number[], number[]];
  const { up, down } = movers(order, humans), moved: Moved[] = [...up.map((club): Moved => ({ club, from: 2, to: 1 })), ...down.map((club): Moved => ({ club, from: 1, to: 2 }))];
  const league = new Map<number, Where>(world.clubs.map((c) => [c.id, up.includes(c.id) ? 1 : down.includes(c.id) ? 2 : c.division])), was = new Map(seasons.flatMap((s) => [...s.players])), levels = new Map<number, number>();
  // where every club stands from now on: by what it was, where it finished, and the usual spread of its division
  for (const d of [1, 2] as const) {
    const rows = world.clubs.filter((c) => league.get(c.id) === d).map((c) => { const place = order[c.division - 1]!.indexOf(c.id), old = levelOf(c); return { id: c.id, v: (c.division === d ? old + (LADDER[d][place]! - old) * TURN.finish : old) + all.stream(`board/${c.id}`).normal(0, TURN.drift) }; }).sort((a, b) => b.v - a.v || a.id - b.id);
    rows.forEach((x, i) => levels.set(x.id, x.v + (LADDER[d][i]! - x.v) * TURN.spread));
  }
  // the Giants have no table. Good and bad years come by chance, and they stay the strongest there are.
  world.clubs.filter((c) => c.division === 3).map((c) => ({ id: c.id, v: levelOf(c) + all.stream(`board/${c.id}`).normal(0, TURN.drift) })).sort((a, b) => b.v - a.v || a.id - b.id).forEach((x, i) => levels.set(x.id, x.v + (LADDER[3][i]! - x.v) * TURN.spread));
  const left: Left[] = [], came: Came[] = [], freed: Player[] = [], grew: Turn['grew'] = new Map();
  let next = 100_000 + (year - WORLD.firstYear) * 1000;
  const clubs = world.clubs.map((c): Club => {
    const train = trained?.get(c.id), lift = train ? (train.youth - 0.5) * TRAINING.youth : 0, rng = all.stream(`club/${c.id}`), division = league.get(c.id)!, level = levels.get(c.id)!, own = humans.includes(c.id), holes: { pos: Player['position']; why: Left['why'] }[] = [];
    const leave = (p: Player, why: Left['why']) => { left.push({ id: p.id, name: p.name, club: c.id, age: ageAt(p, year), position: p.position, ability: p.ability, why }); holes.push({ pos: p.position, why }); };
    let squad: Player[] = [];
    for (const p of c.squad) {
      const age = ageAt(p, year), mine = rng.stream(`player/${p.id}`);
      if (stops(p, age, mine)) { leave(p, 'retired'); continue; }
      const q = aged(p, age, division === 3 ? TURN.abroad : (was.get(p.id)?.apps ?? 0), mine, train && trainingFor(train, p, age - 1), !developmentApplied, !developmentApplied);
      grew.set(p.id, [developmentApplied ? (was.get(p.id)?.developmentStart ?? p.ability) : p.ability, q.ability]);
      squad.push(q);
    }
    // what a club like this has as first, second and third choice
    const wants = (p: Player) => { const rank = squad.filter((q) => q.position === p.position && (q.ability > p.ability || (q.ability === p.ability && q.id < p.id))).length; return level + tiltOf(c.id, p.position) - WORLD.depthDrop[Math.min(2, Math.floor(rank / startersAt(p.position)))]!; };
    const risen = division < c.division, below = risen ? TURN.strict : TURN.below;
    if (!own) {
      const off = squad.map((p) => { const d = p.ability + Math.max(0, p.potential - p.ability) * 0.6 - wants(p); return { p, by: d > TURN.above ? d - TURN.above : d < -below ? -below - d : 0 }; }).filter((x) => x.by > 0).sort((a, b) => b.by - a.by || a.p.id - b.p.id).slice(0, TURN.leave + (risen ? TURN.risen : 0));
      for (const { p, by } of off) { leave(p, 'abroad'); if (p.ability < wants(p) && by > 0) freed.push(p); squad = squad.filter((q) => q !== p); }
    }
    const names = new Set([...c.squad, ...squad].map((p) => p.name)), taken = new Set(squad.map((p) => p.number)), usual = LADDER[division].reduce((a, b) => a + b, 0) / LADDER[division].length, giant = giantOf(c.id);
    // how far the men who stay fall short of what the club should have, first choices only
    const firsts = [...new Set(squad.map((p) => p.position))].flatMap((pos) => squad.filter((p) => p.position === pos).sort((a, b) => b.ability - a.ability).slice(0, startersAt(pos))), short = cl((level - firsts.reduce((a, p) => a + p.ability, 0) / firsts.length) * TURN.short, -3, 6);
    const boys = own ? academy?.get(c.id) : undefined, used = new Set<number>();
    for (const { pos } of holes) {
      if (boys) {
        const keeper = pos === 'GK';
        if (keeper ? squad.filter((q) => q.position === 'GK').length >= KEEP.keepers : squad.length >= KEEP.men) continue;
        const free = boys.filter((b) => !used.has(b.id) && (b.position === 'GK') === keeper).sort((a, b) => Number(b.position === pos) - Number(a.position === pos) || b.ability - a.ability || a.id - b.id)[0];
        if (free) { let n = 12; while (taken.has(n)) n++; taken.add(n); used.add(free.id); names.add(free.name); squad.push({ ...free, number: n }); came.push({ id: free.id, club: c.id, age: ageAt(free, year), from: 'academy' }); continue; }
      }
      const youth = own || rng.next() < (risen ? TURN.young / 2 : TURN.young), have = squad.filter((q) => q.position === pos).length, id = next++;
      const make = (): Player => {
        if (youth) { const age = rng.int(17, 19), best = usual + (level - usual) * TURN.share + rng.normal(0, TURN.talent) + lift + schooled(world.seed, id, train?.academy ?? 1); return makePlayer(rng, id, pos, best - (TURN.grown - age) * cl(rng.normal(1.45, 0.35), 0.6, 2.4), year, { age, potential: best }, giant?.from); }
        const age = Math.round(cl(rng.normal(25, 2.6), 20, 30)), now = level + tiltOf(c.id, pos) + short - WORLD.depthDrop[Math.min(2, Math.floor(have / startersAt(pos)))]! + cl(rng.normal(0, WORLD.depthSpread), -4, 4);
        return makePlayer(rng, id, pos, now, year, { age, potential: now + Math.max(0, TURN.grown - age) * Math.max(0, rng.normal(0.9, 0.65)) }, giant?.from);
      };
      let p = make();
      while (names.has(p.name)) p = make();
      names.add(p.name);
      let n = 12; while (taken.has(n)) n++;
      p.number = n; taken.add(n);
      squad.push(p);
      came.push({ id: p.id, club: c.id, age: ageAt(p, year), from: youth ? 'youth' : 'abroad' });
    }
    // in the order a save gives them back: men who moved can have higher numbers than the youngsters
    return { ...c, division, reputation: standing(division, level), squad: squad.sort((a, b) => a.id - b.id) };
  });
  const next_: World = { ...world, year, clubs };
  const entrants = qualified(order[0], cupWinner(seasons[0].cup)), first = carryOn(next_, 1, seasons, humans, all, order[0][0]!), after: Seasons = [first, carryOn(next_, 2, seasons, humans, all)];
  first.entrants = entrants;
  if (seasons[2]) after.push(carryOn(next_, 3, seasons, humans, all));
  return { entrants, year, champions: [order[0][0]!, order[1][0]!], moved, left, came, freed, grew, world: next_, seasons: after };
}
/** What he takes with him into a new season: his recent level and all that is known about him */
const takes = (m: Memory): Memory => ({ ...m, jobs: [...m.jobs], belief: m.belief * TURN.belief, trust: 0.5 + (m.trust - 0.5) * TURN.belief, best: m.now, worst: m.now, scores: { ...m.scores }, history: [] });
function carryOn(world: World, division: Where, before: Readonly<Seasons>, humans: readonly number[], all: Rng, champion?: number): Season {
  const s = startSeason(world, division, humans, champion), pairs: Pairs = new Map(), at = new Map([...s.clubs.values()].flatMap((c) => c.squad.map((p): [number, number] => [p.id, c.id]))), from = new Map(before.flatMap((b) => [...b.players])), bosses = new Map(before.flatMap((b) => [...b.bosses]));
  for (const b of before) for (const [k, v] of b.pairs) { const x = at.get(Math.floor(k / 1e6)); if (x !== undefined && x === at.get(k % 1e6)) pairs.set(k, v > PAIRS.ordinary ? PAIRS.ordinary + (v - PAIRS.ordinary) * TURN.bonds : v); }
  // whoever came this summer has had it to get to know the others
  for (const c of s.clubs.values()) for (const p of c.squad) if (!from.has(p.id)) for (const q of c.squad) if (q !== p) pairs.set(pairKey(p.id, q.id), TURN.met);
  for (const [id, x] of s.players) { const o: PlayerSeason | undefined = from.get(id); if (o) { x.memory = takes(o.memory); x.banned = o.banned; if (o.injured > TURN.heals) { x.injured = o.injured - TURN.heals; x.injury = o.injury; } } else x.memory = freshMemory(); }
  for (const [id, x] of s.bosses) {
    const o: Bossed = bosses.get(id)!, c = s.clubs.get(id)!;
    x.philosophy = o.philosophy;
    if (humans.includes(id)) { x.system = o.system; x.tenure = o.tenure; if (o.tenureIn !== undefined) x.tenureIn = o.tenureIn; }
    else if (c.division === 3) { x.system = giantSystem(c.squad, c.manager, `system/${world.seed}/${world.year}/${id}`, o.system); x.tenure = Math.max(8, o.tenure); }
    else {
      x.system = chooseSystem(c.squad, o.philosophy, all.stream(`system/${id}`), o.system);
      // a summer is long enough to learn a new one, but not quite
      x.tenure = x.system.preset === o.system.preset && x.system.form === o.system.form && x.system.formIn === o.system.formIn ? Math.max(8, o.tenure) : 6;
    }
    x.strength = rateTeam(pickLineup(c.squad, x.system)!).overall;
    c.system = x.system; c.form = x.system.form; c.manager = { ...c.manager, philosophy: o.philosophy };
  }
  s.pairs = pairs;
  return s;
}
