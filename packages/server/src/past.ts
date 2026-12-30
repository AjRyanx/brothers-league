/** A new league has a past: the first half of the season before is played where nobody sees it, and what every man did in it is kept. Plan: Moneyball (v1), section 14, point 6. */
import { closeRound, COUNTED, readyMatches, startSeason, type World } from '@bl/engine';
import { Crew } from './crew.ts';

/** What one man did for one club in one position, summed */
export type PastLine = Record<(typeof COUNTED)[number], number> & { division: 1 | 2; player: number; club: number; position: string; matches: number; starts: number; ratings: number };

export async function playPast(world: World): Promise<PastLine[]> {
  // threads of its own, so that the manager's matches never wait behind these
  const crew = new Crew();
  // a copy: nothing that happens in it touches the league
  const then: World = { ...structuredClone(world), year: world.year - 1 }, lines = new Map<string, PastLine>();
  await Promise.all(([1, 2] as const).map(async (division) => {
    const x = startSeason(then, division), rounds = [...new Set(x.fixtures.map((f) => f.round))].sort((a, b) => a - b);
    for (const round of rounds) {
      const readies = readyMatches(x, x.fixtures.filter((f) => f.round === round)), played = await Promise.all(readies.map((r) => crew.play(r)));
      for (const p of closeRound(x, readies.map((ready, i) => ({ ready, match: played[i]! })))) for (const n of p.numbers) {
        const club = n.side ? p.away : p.home, key = `${n.id}/${club}/${n.position}`;
        let line = lines.get(key);
        if (!line) lines.set(key, (line = { division, player: n.id, club, position: n.position, matches: 0, starts: 0, ratings: 0, ...Object.fromEntries(COUNTED.map((k) => [k, 0])) } as PastLine));
        line.matches++; line.starts += n.started ? 1 : 0; line.ratings += n.rating; for (const k of COUNTED) line[k] += n[k];
      }
    }
  })).finally(() => crew.close());
  return [...lines.values()];
}
