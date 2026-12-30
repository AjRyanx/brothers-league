import { makeWorld, startSeason, openRound, habitsOf, slotsOf, placesOf, whoDoes, type Tactics, type SquadPlayer } from '@bl/engine';
import { createRng } from '@bl/shared';
const keys = ['push','hold','drop','wide','late','runs','shoot','dribble','cross','simple','forward','press','across','short','tight','inside','outside','killer','gap','keep'] as const;
for (const mode of ['in','out'] as const) {
  const sum: Record<string, number> = {}, cnt: Record<string, number> = {}, far: number[] = [0,0,0,0]; let teams=0;
  for (let w=5; w<=8; w++) for (const div of [1,2] as const) {
    const s = startSeason(makeWorld(createRng(`season-check/${w}`), `season-check/${w}`), div);
    for (const r of openRound(s)) for (const t of [0,1] as const) {
      teams++;
      const tac = r.tactics[t] as Tactics, l = r.lineups[t];
      const form = mode==='in' ? (tac.formIn ?? tac.form) : tac.form, slots = slotsOf(form);
      const roles = (mode==='in' ? tac.rolesIn : tac.roles) ?? [];
      const xi = l.xi as SquadPlayer[];
      for (let i=0;i<11;i++) {
        const h = habitsOf(roles[i], xi[i]?.traits, xi[i]?.style, slots[i]);
        for (const k of keys) { const v = h[k] - (k==='wide'||k==='across' ? 1 : 0); sum[k]=(sum[k]??0)+v; cnt[k]=(cnt[k]??0)+1; }
      }
      if (mode==='in') whoDoes(tac).forEach(j=>far[j.far]++);
    }
  }
  console.log(mode, 'teams', teams, 'avg habits:', keys.map(k=>`${k} ${(sum[k]/teams).toFixed(3)}`).join(', '));
  if (mode==='in') console.log('far counts per team:', far.map(x=>(x/teams).toFixed(2)).join('/'));
}
