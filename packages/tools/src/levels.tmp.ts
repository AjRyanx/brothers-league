import { makeWorld, startSeason, openRound, whoDoes, type Tactics } from '@bl/engine';
import { createRng } from '@bl/shared';
const count=(tac:Tactics)=>{const j=whoDoes(tac), c=[0,0,0,0]; for(const x of j) c[x.far]++; return c;};
for (const variant of ['full','noRoles','noDuty','noRolesDuty'] as const) {
  const total=[0,0,0,0]; let teams=0;
  for (let w=5; w<=8; w++) for (const div of [1,2] as const) {
    const s=startSeason(makeWorld(createRng(`season-check/${w}`),`season-check/${w}`),div);
    for (const r of openRound(s)) for (const t of [0,1] as const) {
      let tac=r.tactics[t] as Tactics;
      if (variant==='noRoles'||variant==='noRolesDuty') { const o={...tac} as any; delete o.roles; delete o.rolesIn; tac=o; }
      if (variant==='noDuty'||variant==='noRolesDuty') { const o={...tac} as any; delete o.duty; delete o.dutyIn; tac=o; }
      const c=count(tac); for(let i=0;i<4;i++) total[i]+=c[i]; teams++;
    }
  }
  console.log(variant, 'far counts/team', total.map(x=>(x/teams).toFixed(2)).join(' / '));
}
