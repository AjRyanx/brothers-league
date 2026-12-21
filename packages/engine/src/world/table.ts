/** League table. Ties: points, goal difference, goals scored, head to head, then club id so that the order is always the same. */
export interface Result { round: number; home: number; away: number; score: [number, number] }
export interface TableRow { club: number; played: number; won: number; drawn: number; lost: number; scored: number; conceded: number; points: number }

const count = (clubs: readonly number[], results: readonly Result[]): Map<number, TableRow> => {
  const rows = new Map(clubs.map((club) => [club, { club, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 0 }]));
  for (const r of results)
    for (const [club, us, them] of [[r.home, r.score[0], r.score[1]], [r.away, r.score[1], r.score[0]]] as const) {
      const x = rows.get(club);
      if (!x) continue;
      x.played++; x.scored += us; x.conceded += them;
      if (us > them) { x.won++; x.points += 3; } else if (us === them) { x.drawn++; x.points++; } else x.lost++;
    }
  return rows;
};
const byRecord = (a: TableRow, b: TableRow) => b.points - a.points || b.scored - b.conceded - (a.scored - a.conceded) || b.scored - a.scored;
export function makeTable(clubs: readonly number[], results: readonly Result[]): TableRow[] {
  const rows = [...count(clubs, results).values()].sort((a, b) => byRecord(a, b) || a.club - b.club), out: TableRow[] = [];
  for (let i = 0; i < rows.length; ) {
    let j = i + 1;
    while (j < rows.length && byRecord(rows[i]!, rows[j]!) === 0) j++;
    const tied = rows.slice(i, j);
    if (tied.length > 1) {
      const ids = tied.map((r) => r.club), between = count(ids, results.filter((r) => ids.includes(r.home) && ids.includes(r.away)));
      tied.sort((a, b) => byRecord(between.get(a.club)!, between.get(b.club)!) || a.club - b.club);
    }
    out.push(...tied);
    i = j;
  }
  return out;
}
