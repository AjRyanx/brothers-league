import { makeWorld, startSeason, pickLineup, rateTeam } from '@bl/engine';
import { createRng } from '@bl/shared';
for (const division of [1,2] as const) {
  const cnt: Record<string, number> = {};
  let ratingSum = 0, n = 0;
  for (let w=1; w<=20; w++) {
    const seed=`season-check/${w}`, s=startSeason(makeWorld(createRng(seed),seed),division);
    for (const c of s.clubs.values()) { cnt[c.manager.philosophy]=(cnt[c.manager.philosophy]??0)+1; const l=pickLineup(c.squad,c.system); if(l) {ratingSum+=rateTeam(l).overall; n++;} }
  }
  console.log('DIV',division,'avg team rating',(ratingSum/n).toFixed(1),JSON.stringify(cnt));
}
