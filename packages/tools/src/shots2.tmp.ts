import { makeWorld, startSeason, playRound, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
const over = JSON.parse(process.argv[2] ?? '{}') as Partial<Tunables>;
const K = { ...TUNED, ...over } as Tunables;
for (const division of [1,2] as const) {
  const seed='season-check/1', s=startSeason(makeWorld(createRng(seed),seed),division);
  const b: Record<string,{n:number,g:number,q:number,sho:number,kp:number,xg:number,on:number}> = {};
  const add=(k:string,f:any,r:any)=>{const e=b[k]??={n:0,g:0,q:0,sho:0,kp:0,xg:0,on:0}; e.n++; e.q+=f.q??0; e.sho+=f.shooting??0; e.kp+=f.keeper??0; e.xg+=r.q??0; if(r.outcome==='goal')e.g++; if(r.outcome==='goal'||r.outcome==='save')e.on++;};
  while(s.round<4) for(const m of playRound(s,K,true)) for(const e of m.match.rec) if(e.action==='shot') {
    const f=e.factors??{};
    const kind = f.kind===1?'header':f.kind===2?'pen':f.kind===3?'fk':(f.distance??0)>17.5?'long':f.alone?'aloneBox':'box';
    add('all',f,e); add(kind,f,e);
  }
  console.log('DIV',division);
  for(const [k,v] of Object.entries(b).sort()) console.log(k.padEnd(10),'n',(v.n/80).toFixed(1),'conv',(v.g/v.n*100).toFixed(1)+'%','sho',(v.sho/v.n).toFixed(1),'kp',(v.kp/v.n).toFixed(1),'q',(v.q/v.n).toFixed(3),'xg',(v.xg/v.n).toFixed(3));
}
