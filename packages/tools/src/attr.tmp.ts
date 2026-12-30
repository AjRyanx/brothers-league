import { makeWorld, startSeason, pickLineup } from '@bl/engine';
import { createRng } from '@bl/shared';
for (const division of [1, 2] as const) {
  let sho=0, fin=0, kpRef=0, kpPos=0, pos=0, n=0, keepN=0, defN=0, tack=0;
  for (let w=1; w<=10; w++) {
    const seed=`season-check/${w}`, s=startSeason(makeWorld(createRng(seed),seed), division);
    for (const c of s.clubs.values()) {
      const l=pickLineup(c.squad,c.system); if(!l) continue;
      for (let i=0;i<l.xi.length;i++) {
        const p=l.xi[i]!, a=p.attributes;
        if (p.position==='GK') { kpRef+=a.reflexes; kpPos+=a.positioning; keepN++; n++; }
        else { sho+=a.shooting; fin+=a.finishing; pos+=a.positioning; tack+=a.tackling; n++; defN++; }
      }
    }
  }
  console.log('DIV',division,'shooting',(sho/defN).toFixed(1),'finishing',(fin/defN).toFixed(1),'positioning out',(pos/defN).toFixed(1),'tackling',(tack/defN).toFixed(1),'GK reflex',(kpRef/keepN).toFixed(1),'GK pos',(kpPos/keepN).toFixed(1));
}
