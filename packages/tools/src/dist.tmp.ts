import { makeWorld, startSeason, pickLineup, rateTeam } from '@bl/engine';
import { createRng } from '@bl/shared';
for (const division of [1, 2] as const) {
  const gaps: number[][] = []; const means: number[] = [], sds: number[] = [];
  for (let w = 1; w <= 10; w++) {
    const seed = `season-check/${w}`, s = startSeason(makeWorld(createRng(seed), seed), division);
    const st = [...s.clubs.values()].map((c) => rateTeam(pickLineup(c.squad, c.system)!).overall).sort((a, b) => b - a);
    gaps.push(st.map((x) => x - st[0]!)); means.push(st.reduce((a, b) => a + b, 0) / 20);
    sds.push(Math.sqrt(st.reduce((a, x) => a + (x - means.at(-1)!) ** 2, 0) / 20));
  }
  console.log('DIV', division, 'mean', (means.reduce((a, b) => a + b) / 10).toFixed(2), 'sd within', (sds.reduce((a, b) => a + b) / 10).toFixed(2));
  console.log('avg gaps by rank', gaps[0]!.map((_, i) => (gaps.reduce((a, g) => a + g[i]!, 0) / 10).toFixed(2)).join(' '));
}
