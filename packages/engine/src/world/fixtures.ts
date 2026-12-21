/** Double round robin. Plan: section 3.5. */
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
/** Every club plays every other at home and away. `humans` are kept from meeting each other in a cluster. */
export function makeFixtures(clubs: readonly number[], rng: Rng, humans: readonly number[] = []): Fixture[] {
  const n = clubs.length;
  if (n < 4 || n % 2) throw new Error('A league needs an even number of clubs, at least four');
  if (new Set(clubs).size !== n) throw new Error('A club is in the league twice');
  // the circle method: club n-1 stays put, the others turn around it. Venues alternate so that nobody gets three in a row.
  const half: [number, number][][] = Array.from({ length: n - 1 }, (_, r) => Array.from({ length: n / 2 }, (_, i): [number, number] => {
    if (i === 0) return r % 2 ? [n - 1, r] : [r, n - 1];
    const a = (r + i) % (n - 1), b = (r - i + n - 1) % (n - 1);
    return i % 2 ? [a, b] : [b, a];
  }));
  // the second half swaps the venues. Starting it a few rounds in avoids a third home or away game in a row at the turn.
  const back = half.map((round) => round.map(([h, a]): [number, number] => [a, h]));
  const asFixtures = (rounds: [number, number][][]) => rounds.flatMap((x, r) => x.map(([home, away]) => ({ round: r, home, away })));
  const turns = back.map((_, k) => [...half, ...back.slice(k), ...back.slice(0, k)]);
  const rounds = turns.find((x) => longestRun(asFixtures(x)) <= 2) ?? turns[0]!;
  const build = (order: readonly number[]): Fixture[] => rounds.flatMap((round, r) => round.map(([h, a]) => ({ round: r + 1, home: order[h]!, away: order[a]! })));
  // smallest gap in rounds between two games among the brothers
  const spread = (f: Fixture[]) => {
    const own = f.filter((x) => humans.includes(x.home) && humans.includes(x.away)).map((x) => x.round);
    return own.length < 2 ? n : Math.min(...own.slice(1).map((r, i) => r - own[i]!));
  };
  let best: Fixture[] = [], score = -1;
  for (let attempt = 0; attempt < (humans.length > 1 ? 200 : 1); attempt++) {
    const order = clubs.slice();
    for (let i = n - 1; i > 0; i--) { const j = rng.int(0, i); [order[i], order[j]] = [order[j]!, order[i]!]; }
    const f = build(order), s = spread(f);
    if (s > score) { best = f; score = s; }
  }
  return best;
}
