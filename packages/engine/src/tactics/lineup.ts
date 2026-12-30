/** Picks a team. Plan: AI Decision Rules 3.3. */
import { type Player, type Position, type Unit, UNIT_OF } from '@bl/shared';
import { asShape, jobsOf, pickedFor } from '../match/formations.ts';
import type { Ask, Formation, Shape, SquadPlayer, Tactics, TeamSheet } from '../match/types.ts';
import { sharpness, showing } from '../players/conditions.ts';
import { allFits, crossing, ownSkills, GROUP_OF, ratingIn, toSkills } from '../players/ratings.ts';

/** How a player is today. Everything is optional: a player starts fresh and available. */
export interface Condition { energy?: number; morale?: number; injured?: boolean; suspended?: boolean; /** points added to his rating when the manager picks: form, freshness, a wish to play youngsters */ edge?: number }
export type ConditionOf = (p: Player) => Condition;
export interface Lineup extends Shape { xi: Player[]; bench: Player[]; penalties: number; corners: number; captain: number }
export const RULES = { bench: 7, restBelow: 75, coverWithin: 8 };

const available = (c: Condition) => !c.injured && !c.suspended;
const energyFactor = (c: Condition) => 0.72 + (0.28 * (c.energy ?? 100)) / 100;
const best = <T>(items: readonly T[], score: (x: T) => number): T | undefined => items.reduce<T | undefined>((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined);

/** Returns undefined when the club cannot field eleven available players. importance: league 1, early cup 0.6. */
export function pickLineup(squad: readonly Player[], as: Formation | Shape, of: ConditionOf = () => ({}), importance = 1): Lineup | undefined {
  const { form, formIn, base } = asShape(as), left = squad.filter((p) => available(of(p))), jobs = pickedFor({ form, formIn, base });
  if (left.length < 11) return undefined;
  const take = (job: [Position, Position]) => {
    const score = (p: Player) => ratingIn(p, job) * energyFactor(of(p)) + (of(p).edge ?? 0);
    let choice = best(left, score)!;
    if ((of(choice).energy ?? 100) < RULES.restBelow) {
      const cover = best(left.filter((p) => (of(p).energy ?? 100) >= RULES.restBelow), score);
      if (cover && (importance < 1 || ratingIn(choice, job) - ratingIn(cover, job) <= RULES.coverWithin)) choice = cover;
    }
    left.splice(left.indexOf(choice), 1);
    return choice;
  };
  const order = (pos: Position) => ['GK', 'CB', 'ST'].indexOf(pos) + 1 || 4;
  const xi: Player[] = [];
  for (const i of jobs.map((_, i) => i).sort((a, b) => order(jobs[a]![0]) - order(jobs[b]![0]) || a - b)) xi[i] = take(jobs[i]!);
  // the bench: a goalkeeper, one player for each line, then the best of the rest
  const bench: Player[] = [], add = (p: Player | undefined) => { if (p && bench.length < RULES.bench) { bench.push(p); left.splice(left.indexOf(p), 1); } };
  add(best(left.filter((p) => p.position === 'GK'), (p) => p.ability));
  for (const lines of [['DC', 'FB'], ['CM', 'WG'], ['ST', 'WG']]) add(best(left.filter((p) => lines.includes(GROUP_OF[p.position])), (p) => p.ability));
  while (left.length && bench.length < RULES.bench) add(best(left, (p) => p.ability * (p.position === 'GK' ? 0.5 : 1)));
  const slotOf = (score: (p: Player) => number) => { const p = best(xi.slice(1), score)!; return xi.indexOf(p); };
  return { form, ...(formIn && { formIn }), ...(base && { base }), xi, bench, penalties: slotOf((p) => p.attributes.finishing + p.attributes.composure * 0.5), corners: slotOf((p) => p.attributes.crossing), captain: xi.indexOf(best(xi, (p) => p.attributes.leadership)!) };
}
/** How strong a team is: the average overall of its starters in the positions they are asked to play, in all and by the unit they defend in */
export function rateTeam(l: Lineup): { overall: number; units: Record<Unit, number> } {
  const jobs = jobsOf(l), rows = l.xi.map((p, i) => [UNIT_OF[jobs[i]![0]], ratingIn(p, jobs[i]!)] as const), mean = (r: typeof rows) => r.reduce((s, x) => s + x[1], 0) / Math.max(1, r.length);
  const unit = (u: Unit) => mean(rows.filter((r) => r[0] === u));
  return { overall: mean(rows), units: { Keeper: unit('Keeper'), Defence: unit('Defence'), Midfield: unit('Midfield'), Attack: unit('Attack') } };
}
/** Everything wrong with a team, in plain words. Empty means it may play. */
export function lineupProblems(l: Lineup, squad: readonly Player[], of: ConditionOf = () => ({})): string[] {
  const out: string[] = [], all = [...l.xi, ...l.bench];
  if (l.xi.length !== 11 || l.xi.some((p) => !p)) out.push('A team needs eleven players');
  if (l.bench.length > RULES.bench) out.push(`The bench holds ${RULES.bench}`);
  if (new Set(all.map((p) => p?.id)).size !== all.length) out.push('A player is picked twice');
  if (l.xi[0] && l.xi[0].position !== 'GK' && squad.some((p) => p.position === 'GK' && available(of(p)))) out.push('A goalkeeper must play in goal');
  for (const p of all) {
    if (!p) continue;
    if (!squad.includes(p)) out.push(`${p.name} is not in the squad`);
    if (of(p).injured) out.push(`${p.name} is injured`);
    if (of(p).suspended) out.push(`${p.name} is suspended`);
  }
  return out;
}
export const forMatch = (p: Player, c: Condition = {}): SquadPlayer => ({
  id: p.id, n: p.name, num: p.number, pos: GROUP_OF[p.position], s: toSkills(p.attributes, p.position === 'GK'), foot: p.foot, ...(p.weak && { weak: p.weak }), cro: crossing(p.attributes), own: ownSkills(p.attributes), fits: allFits(p), cond: c.energy ?? 100, mor: c.morale ?? 50,
});
/** The same man, showing what tonight's conditions bring out of him */
export const inConditions = (p: Player, shift: number, c: Condition = {}): SquadPlayer => ({ ...forMatch({ ...p, attributes: showing(p, shift) }, c), sharp: sharpness(shift), traits: p.traits, ...(p.style && { style: p.style }) });
/** Without tactics, a team plays the plain Balanced way */
export function teamSheet(name: string, l: Lineup, of: ConditionOf = () => ({}), familiarity = 60, tactics?: Tactics, asks?: Map<number, Ask[]>): TeamSheet {
  return { n: name, fam: familiarity, tac: tactics ?? { form: l.form, ...(l.formIn && { formIn: l.formIn }), ...(l.base && { base: l.base }), ment: 0, pass: 1, press: 1, line: 1, pen: l.penalties, taker: l.corners }, xi: l.xi.map((p, i) => ({ ...forMatch(p, of(p)), ask: asks?.get(i) })), bench: l.bench.map((p) => forMatch(p, of(p))) };
}
/** The shape that suits a squad best */
export function chooseFormation(squad: readonly Player[], forms: readonly Formation[]): Formation {
  const total = (f: Formation) => pickLineup(squad, f)?.xi.reduce((s, p, i) => s + ratingIn(p, jobsOf({ form: f })[i]!), 0) ?? 0;
  return best(forms, total)!;
}
