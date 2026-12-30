/** Scratch: per-philosophy match stats over first rounds: node stylepass.tmp.ts [rounds] [worlds] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { lastRound, makeWorld, playRound, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';

interface Job { world: number; division: 1 | 2; rounds: number }
interface Res { division: number; n: number; by: Record<string, { n: number; pas: number; ok: number; sh: number; g: number; pts: number; cor: number; off: number }> }

function run(job: Job): Res {
  const seed = `season-check/${job.world}`, s = startSeason(makeWorld(createRng(seed), seed), job.division);
  const r: Res = { division: job.division, n: 0, by: {} };
  const last = Math.min(lastRound(s), job.rounds);
  while (s.round < last) for (const p of playRound(s, undefined, false)) {
    r.n++;
    for (const t of [0, 1] as const) {
      const id = t ? p.away : p.home, ph = s.clubs.get(id)!.manager.philosophy;
      const b = r.by[ph] ??= { n: 0, pas: 0, ok: 0, sh: 0, g: 0, pts: 0, cor: 0, off: 0 };
      b.n++; b.pas += p.match.st[t].pas; b.ok += p.match.st[t].ok; b.sh += p.match.st[t].sh; b.g += p.score[t]; b.cor += p.match.st[t].cor; b.off += p.match.st[t].off;
      b.pts += p.score[t] > p.score[1 - t] ? 3 : p.score[t] === p.score[1 - t] ? 1 : 0;
    }
  }
  return r;
}
if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage(run(job)));
else {
  const rounds = Number(process.argv[2] ?? 4), worlds = Number(process.argv[3] ?? 4);
  const jobs: Job[] = []; for (let w = 1; w <= worlds; w++) for (const division of [1, 2] as const) jobs.push({ world: w, division, rounds });
  const out: Res[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism() - 1) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); w.on('error', fail);
    const send = () => { const i = next++; if (i < jobs.length) { w.once('message', (x: Res) => { out[i] = x; send(); }); w.postMessage(jobs[i]); } else { void w.terminate(); done(); } };
    send();
  })));
  for (const d of [1, 2]) {
    const rs = out.filter((x) => x.division === d), agg: Res['by'] = {}; let n = 0;
    for (const r of rs) { n += r.n; for (const [k, v] of Object.entries(r.by)) { const a = agg[k] ??= { n: 0, pas: 0, ok: 0, sh: 0, g: 0, pts: 0, cor: 0, off: 0 }; for (const f of Object.keys(a) as (keyof typeof a)[]) a[f] += v[f]; } }
    console.log(`\nD${d} (${n} matches)`);
    for (const [k, v] of Object.entries(agg).sort((a, b) => b[1].pas / b[1].n - a[1].pas / a[1].n))
      console.log(`${k.padEnd(15)} n=${String(v.n).padStart(3)} pas ${(v.pas / v.n).toFixed(0)} ok ${(100 * v.ok / v.pas).toFixed(1)}% sh ${(v.sh / v.n).toFixed(1)} g ${(v.g / v.n).toFixed(2)} pts ${(v.pts / v.n).toFixed(2)} cor ${(v.cor / v.n).toFixed(2)} off ${(v.off / v.n).toFixed(2)}`);
  }
}
