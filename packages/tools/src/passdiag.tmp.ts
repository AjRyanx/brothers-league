/** Scratch: where do passes come from. node passdiag.tmp.ts [rounds] [worlds] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { lastRound, makeWorld, playRound, startSeason, type Match } from '@bl/engine';
import { createRng } from '@bl/shared';

interface Job { world: number; division: 1 | 2; rounds: number }
interface Res {
  key: string;
  n: number;
  st: { pas: number; ok: number; sh: number; cor: number; off: number; foul: number };
  act: Record<string, number>;
  pass: {
    total: number;
    cross: number;
    outcome: Record<string, number>;
    zone: Record<string, number>;
    zoneOk: Record<string, number>;
    dist: Record<string, number>;
    press: Record<string, number>;
    long: number;
    longOk: number;
    byRole: Record<string, number>;
  };
  spells: { n: number; passes: number; passesOk: number };
  finalThirdEntry: number;
  completed: number;
  byRound: Record<string, { n: number; pas: number; ok: number; sh: number; g: number; cor: number; off: number; cross: number }>;
}

function run(job: Job): Res {
  const seed = `season-check/${job.world}`, s = startSeason(makeWorld(createRng(seed), seed), job.division);
  const r: Res = {
    key: `${job.division}/${job.world}`,
    n: 0,
    st: { pas: 0, ok: 0, sh: 0, cor: 0, off: 0, foul: 0 },
    act: {},
    pass: { total: 0, cross: 0, outcome: {}, zone: {}, zoneOk: {}, dist: {}, press: {}, long: 0, longOk: 0, byRole: {} },
    spells: { n: 0, passes: 0, passesOk: 0 },
    finalThirdEntry: 0,
    completed: 0,
    byRound: {},
  };
  const last = Math.min(lastRound(s), job.rounds);
  while (s.round < last) {
    const rd = String(s.round + 1);
    const br = r.byRound[rd] = { n: 0, pas: 0, ok: 0, sh: 0, g: 0, cor: 0, off: 0, cross: 0 };
    for (const m of playRound(s, undefined, true) as { match: Match }[]) {
      r.n++;
      br.n++; br.pas += m.match.st[0].pas + m.match.st[1].pas; br.ok += m.match.st[0].ok + m.match.st[1].ok; br.sh += m.match.st[0].sh + m.match.st[1].sh;
      br.g += m.match.score[0] + m.match.score[1]; br.cor += m.match.st[0].cor + m.match.st[1].cor; br.off += m.match.st[0].off + m.match.st[1].off;
      for (const t of m.match.st) {
        r.st.pas += t.pas; r.st.ok += t.ok; r.st.sh += t.sh; r.st.cor += t.cor; r.st.off += t.off; r.st.foul += t.foul;
      }
      for (const e of m.match.rec) {
        r.act[e.action] = (r.act[e.action] ?? 0) + 1;
        if (e.action !== 'pass' && e.action !== 'cross') continue;
        const P = r.pass;
        P.total++;
        if (e.action === 'cross') { P.cross++; br.cross++; }
        P.outcome[e.outcome] = (P.outcome[e.outcome] ?? 0) + 1;
        const fx = e.from ? (e.team === 0 ? e.from[0] : 105 - e.from[0]) : 0;
        const z = fx < 35 ? 'own' : fx < 70 ? 'mid' : 'fin';
        P.zone[z] = (P.zone[z] ?? 0) + 1;
        if (e.outcome === 'complete') P.zoneOk[z] = (P.zoneOk[z] ?? 0) + 1;
        const d = e.factors?.distance ?? 0;
        const dz = d < 10 ? '0-10' : d < 18 ? '10-18' : d < 27 ? '18-27' : '27+';
        P.dist[dz] = (P.dist[dz] ?? 0) + 1;
        if (e.factors?.through) P.dist['through'] = (P.dist['through'] ?? 0) + 1;
        const pr = e.factors?.pressure ?? 0;
        const pz = pr < 0.25 ? 'free' : pr < 0.6 ? 'near' : 'pressed';
        P.press[pz] = (P.press[pz] ?? 0) + 1;
        if (d > 27 || e.factors?.through) { P.long++; if (e.outcome === 'complete') P.longOk++; }
      }
    }
  }
  let cur = -1, cp = 0, cok = 0;
  for (const m of [] as Match[]) void m;
  return r;
}
if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage(run(job)));
else {
  const rounds = Number(process.argv[2] ?? 5), worlds = Number(process.argv[3] ?? 2);
  const jobs: Job[] = [];
  for (let w = 1; w <= worlds; w++) for (const division of [1, 2] as const) jobs.push({ world: w, division, rounds });
  const out: Res[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url));
    w.on('error', fail);
    const send = () => { const i = next++; if (i < jobs.length) { w.once('message', (r: Res) => { out[i] = r; send(); }); w.postMessage(jobs[i]); } else { void w.terminate(); done(); } };
    send();
  })));
  for (const division of [1, 2]) {
    const rs = out.filter((x) => x.key.startsWith(`${division}/`));
    const sum = (f: (r: Res) => number) => rs.reduce((a, r) => a + f(r), 0);
    const n = sum((r) => r.n);
    const merge = (pick: (r: Res) => Record<string, number>) => { const o: Record<string, number> = {}; for (const r of rs) for (const [k, v] of Object.entries(pick(r))) o[k] = (o[k] ?? 0) + v; return o; };
    const fmt = (o: Record<string, number>, d = 1) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / n).toFixed(d)}`).join(', ');
    console.log(`\n=== D${division}: ${n} matches`);
    console.log(`st pas ${(sum((r) => r.st.pas) / n).toFixed(0)} ok ${(100 * sum((r) => r.st.ok) / sum((r) => r.st.pas)).toFixed(1)}% sh ${(sum((r) => r.st.sh) / n).toFixed(1)} cor ${(sum((r) => r.st.cor) / n).toFixed(2)} off ${(sum((r) => r.st.off) / n).toFixed(2)} foul ${(sum((r) => r.st.foul) / n).toFixed(2)}`);
    console.log(`actions/match: ${fmt(merge((r) => r.act))}`);
    const pr = (f: (p: Res['pass']) => number) => (sum((r) => f(r.pass)) / n).toFixed(2);
    const pmerge = (pick: (p: Res['pass']) => Record<string, number>, d = 2) => { const o: Record<string, number> = {}; for (const r of rs) for (const [k, v] of Object.entries(pick(r.pass))) o[k] = (o[k] ?? 0) + v; return Object.entries(o).map(([k, v]) => `${k} ${(v / n).toFixed(d)}`).join(', '); };
    console.log(`passes/match total ${pr((p) => p.total)} cross ${pr((p) => p.cross)} long ${pr((p) => p.long)} longOk ${(100 * sum((r) => r.pass.longOk) / Math.max(1, sum((r) => r.pass.long))).toFixed(1)}%`);
    console.log(` outcome: ${pmerge((p) => p.outcome)}`);
    console.log(` zone from: ${pmerge((p) => p.zone)}`);
    console.log(` zone from ok: ${pmerge((p) => p.zoneOk)}`);
    console.log(` dist: ${pmerge((p) => p.dist)}`);
    console.log(` pressure: ${pmerge((p) => p.press)}`);
    for (const [k, b] of Object.entries(rs[0]!.byRound).sort((a, c) => Number(a[0]) - Number(c[0])))
      console.log(`  r${k.padStart(2)} n${b.n} pas ${(b.pas / b.n).toFixed(0)} ok ${(100 * b.ok / b.pas).toFixed(1)}% g ${(b.g / b.n).toFixed(2)} sh ${(b.sh / b.n).toFixed(1)} cor ${(b.cor / b.n).toFixed(2)} off ${(b.off / b.n).toFixed(2)} cross ${(b.cross / b.n).toFixed(1)}`);
  }
}
