/** Scratch parallel whole-season scan with tunable overrides, using oneSeason (weather + minds included).
 * node scan2.tmp.ts <division> <rounds> <worldFrom> <worldTo> <variant>...
 * A variant is JSON: {"name":"x","over":{...}} (overrides merged over TUNED)
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { TUNED, type Tunables } from '@bl/engine';
import { oneSeason, type Report } from './one-season.ts';

interface Variant { name: string; over?: Partial<Tunables>; div?: 1 | 2 }
interface Job { variant: Variant; division: 1 | 2; world: number; rounds: number }
interface Tot { name: string; division: number; m: number; g: number; sh: number; on: number; cor: number; foul: number; off: number; pas: number; ok: number; yel: number; red: number; pen: number; hw: number; dr: number; aw: number; assisted: number; setGoals: number; strikers: number; top: number; tens: number; assists: number; tenAssists: number; s: number }

function run(job: Job): Tot {
  const K = { ...TUNED, ...(job.variant.over ?? {}) } as Tunables;
  const r: Report = oneSeason({ world: job.world, division: job.division, rounds: job.rounds }, K);
  return {
    name: job.variant.name, division: job.division, m: r.played, s: 1,
    g: r.goals, sh: r.st.sh, on: r.st.on, cor: r.st.cor, foul: r.st.foul, off: r.st.off, pas: r.st.pas, ok: r.st.ok,
    yel: r.yellows, red: r.reds, pen: r.pens, hw: r.home, dr: r.draw, aw: r.away, assisted: r.assisted * r.goals, setGoals: r.setGoals * r.goals, strikers: r.strikers * r.goals, top: r.top, tens: r.tens, assists: r.assists, tenAssists: r.tenAssists,
  };
}
function add(a: Tot, b: Tot): Tot {
  const o = { ...a };
  for (const k of Object.keys(a) as (keyof Tot)[]) if (k !== 'name' && k !== 'division') (o[k] as number) += b[k] as number;
  return o;
}
function line(x: Tot): string {
  const m = x.m;
  return JSON.stringify({
    name: x.name, division: x.division, m,
    g: +(x.g / m).toFixed(3), sh: +(x.sh / m).toFixed(2), on: +(x.on / m).toFixed(2),
    cor: +(x.cor / m).toFixed(2), foul: +(x.foul / m).toFixed(2), off: +(x.off / m).toFixed(2),
    pas: +(x.pas / m).toFixed(0), passPct: +(100 * x.ok / x.pas).toFixed(1),
    yel: +(x.yel / m).toFixed(2), red: +(x.red / m).toFixed(3), pen: +(x.pen / m).toFixed(3),
    hw: +(100 * x.hw / m).toFixed(1), dr: +(100 * x.dr / m).toFixed(1), aw: +(100 * x.aw / m).toFixed(1), assisted: +(x.assisted / x.g).toFixed(1), setGoals: +(x.setGoals / x.g).toFixed(1), strikers: +(x.strikers / x.g).toFixed(1),
    top: +(x.top / x.s).toFixed(1), tens: +(x.tens / x.s).toFixed(1), assists: +(x.assists / x.s).toFixed(1), tenAssists: +(x.tenAssists / x.s).toFixed(1),
  });
}
if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage(run(job)));
else {
  const args = process.argv.slice(2), division = Number(args[0] ?? 1) as 1 | 2, rounds = Number(args[1] ?? 4), from = Number(args[2] ?? 1), to = Number(args[3] ?? 12);
  const raw = args.slice(4).flatMap((s) => (s.startsWith('@') ? readFileSync(s.slice(1), 'utf8').split('\n').filter(Boolean) : [s]));
  const variants: Variant[] = raw.map((s) => { try { return JSON.parse(s) as Variant; } catch { return { name: s }; } });
  const worlds = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const jobs: Job[] = variants.flatMap((variant) => worlds.map((world) => ({ variant, division: variant.div ?? division, world, rounds })));
  const sums = new Map<string, Tot>(), start = performance.now();
  let next = 0, done = 0;
  await new Promise<void>((resolve, fail) => {
    const workers = Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => {
      const w = new Worker(new URL(import.meta.url));
      w.on('error', fail);
      w.on('message', (r: Tot) => {
        const k = r.name;
        const prev = sums.get(k);
        if (prev) sums.set(k, add(prev, r)); else sums.set(k, r);
        done++;
        if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); if (done === jobs.length) resolve(); }
      });
      w.postMessage(jobs[next++]);
      return w;
    });
    void workers;
  });
  for (const v of variants) { const x = sums.get(v.name); if (x) console.log(line(x)); }
  console.error(`${variants.length} variants x ${worlds.length} worlds x ${rounds} rounds in ${((performance.now() - start) / 1000).toFixed(1)} s`);
}
