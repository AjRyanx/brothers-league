import { makeWorld, startSeason, playRound, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
const over = JSON.parse(process.argv[2] ?? '{}') as Partial<Tunables>;
const K = { ...TUNED, ...over } as Tunables;
for (const division of [1,2] as const) {
  const seed='season-check/1', s=startSeason(makeWorld(createRng(seed),seed),division);
  const b: Record<string,{n:number,goals:number,q:number,on:number}> = {};
  const add=(k:string,r:any)=>{const e=b[k]??={n:0,goals:0,q:0,on:0}; e.n++; e.q+=r.p??0; if(r.outcome==='goal')e.goals++; if(r.outcome==='goal'||r.outcome==='save')e.on++;};
  while(s.round<4) for(const m of playRound(s,K,true)) for(const e of m.match.rec) if(e.action==='shot') {
    const f=e.factors??{};
    add(`all`, e);
    add(`kind${f.kind}`, e);
    add(f.kind===1?'header':f.kind===2?'pen':f.kind===3?'fk':(f.distance??0)>17.5?'long':'box', e);
    add(f.alone?'alone':'notalone', e);
    add((f.distance??0)>11?'far':'close', e);
    add(f.set?'set':'open', e);
  }
  console.log('DIV',division);
  for(const [k,v] of Object.entries(b).sort()) console.log(k.padEnd(12), 'n', (v.n/80).toFixed(1), 'g', (v.goals/80).toFixed(2), 'conv', (v.goals/v.n*100).toFixed(1)+'%', 'on', (v.on/v.n*100).toFixed(0)+'%', 'xG/shot', (v.q/v.n).toFixed(3));
}
