/** Who plays whom. Plan: The Crown (v2), section 3: everybody once, and after the cut twice within the group. */
import type { Rng } from '@bl/shared';

export interface Fixture { round: number; home: number; away: number }
/** The longest run of home games or of away games any club has */
export function longestRun(fixtures: readonly Fixture[]): number {
  const last = new Map<number, [boolean, number]>();
  let longest = 0;
  for (const f of fixtures.toSorted((a, b) => a.round - b.round))
    for (const [club, home] of [[f.home, true], [f.away, false]] as const) {
      const was = last.get(club), run = was && was[0] === home ? was[1] + 1 : 1;
      last.set(club, [home, run]);
      longest = Math.max(longest, run);
    }
  return longest;
}
/** Every club meets every other once, by the circle method: club n-1 stays put, the others turn around it. Venues alternate so that nobody gets three in a row. */
const once = (n: number): [number, number][][] => Array.from({ length: n - 1 }, (_, r) => Array.from({ length: n / 2 }, (_, i): [number, number] => {
  if (i === 0) return r % 2 ? [n - 1, r] : [r, n - 1];
  const a = (r + i) % (n - 1), b = (r - i + n - 1) % (n - 1);
  return i % 2 ? [a, b] : [b, a];
}));
/** The same again with the venues swapped. Starting it a few rounds in avoids a third home or away game in a row at the turn. */
function twice(n: number): [number, number][][] {
  const half = once(n), back = half.map((round) => round.map(([h, a]): [number, number] => [a, h]));
  const turns = back.map((_, k) => [...half, ...back.slice(k), ...back.slice(0, k)]);
  return turns.find((x) => longestRun(x.flatMap((g, r) => g.map(([home, away]) => ({ round: r, home, away })))) <= 2) ?? turns[0]!;
}
function check(clubs: readonly number[]): void {
  if (clubs.length < 4 || clubs.length % 2) throw new Error('A league needs an even number of clubs, at least four');
  if (new Set(clubs).size !== clubs.length) throw new Error('A club is in the league twice');
}
const shuffled = (clubs: readonly number[], rng: Rng): number[] => { const order = clubs.slice(); for (let i = order.length - 1; i > 0; i--) { const j = rng.int(0, i); [order[i], order[j]] = [order[j]!, order[i]!]; } return order; };
/** Gives the clubs their places in the pattern. `humans` are kept from meeting each other in a cluster. `fits`: orders that will do. */
function draw(clubs: readonly number[], rounds: [number, number][][], rng: Rng, humans: readonly number[], before: readonly Fixture[] = [], fits?: (order: readonly number[]) => boolean): Fixture[] {
  const from = before.reduce((a, f) => Math.max(a, f.round), 0), ours = (x: Fixture) => humans.includes(x.home) && humans.includes(x.away), met = before.filter(ours).map((x) => x.round);
  const build = (order: readonly number[]): Fixture[] => rounds.flatMap((round, r) => round.map(([h, a]) => ({ round: from + r + 1, home: order[h]!, away: order[a]! })));
  // smallest gap in rounds between two games among the brothers, counted from the last one that is there already
  const spread = (f: Fixture[]) => {
    const own = [...met.length ? [Math.max(...met)] : [], ...f.filter(ours).map((x) => x.round)];
    return own.length < 2 ? clubs.length : Math.min(...own.slice(1).map((r, i) => r - own[i]!));
  };
  const many = humans.filter((id) => clubs.includes(id)).length > 1 ? 200 : 1;
  let best: Fixture[] | undefined, score = -1;
  for (let good = 0, tried = 0; good < many && tried < 20_000; tried++) {
    const order = shuffled(clubs, rng);
    if (fits && !fits(order)) continue;
    good++;
    const f = build(order), s = spread(f);
    if (s > score) { best = f; score = s; }
  }
  return best ?? build(shuffled(clubs, rng));
}
/** Every club plays every other at home and away */
export function makeFixtures(clubs: readonly number[], rng: Rng, humans: readonly number[] = []): Fixture[] { check(clubs); return draw(clubs, twice(clubs.length), rng, humans); }
/** Until the cut: everybody plays everybody once */
export function firstHalf(clubs: readonly number[], rng: Rng, humans: readonly number[] = []): Fixture[] { check(clubs); return draw(clubs, once(clubs.length), rng, humans); }
/** After the cut: each group plays among itself, everybody twice. Nobody gets a third home or away game in a row where the two halves meet. */
export function runIn(groups: readonly (readonly number[])[], before: readonly Fixture[], rng: Rng, humans: readonly number[] = []): Fixture[] {
  // each club's last venue, and how many times in a row it was there
  const venues = (fixtures: readonly Fixture[], club: number) => fixtures.filter((f) => f.home === club || f.away === club).sort((a, b) => a.round - b.round).map((f) => f.home === club), row = (v: readonly boolean[]) => { const n = v.findIndex((x) => x !== v[0]); return n < 0 ? v.length : n; };
  return groups.flatMap((clubs) => {
    check(clubs);
    const rounds = twice(clubs.length), slots = rounds.flatMap((g, r) => g.map(([home, away]) => ({ round: r, home, away })));
    const starts = clubs.map((_, i) => { const v = venues(slots, i); return { home: v[0], n: row(v) }; }), ended = new Map(clubs.map((id) => { const v = venues(before, id).reverse(); return [id, { home: v[0], n: row(v) }] as const; }));
    return draw(clubs, rounds, rng, humans, before, (order) => order.every((id, i) => { const e = ended.get(id)!, s = starts[i]!; return e.home !== s.home || e.n + s.n <= 2; }));
  }).sort((a, b) => a.round - b.round);
}
