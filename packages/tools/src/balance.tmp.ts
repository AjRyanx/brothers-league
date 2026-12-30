/** Scratch parallel whole-season balance/stat scan without full event records (faster).
 * node balance.tmp.ts <rounds> <worldFrom> <worldTo> <variant>...
 * Variant JSON: {"name":"x","over":{...},"div":1|2} — omit div for both divisions.
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { lastRound, makeWorld, pickLineup, playRound, rateTeam, startSeason, tableOf, TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';

interface Variant { name: string; over?: Partial<Tunables>; div?: 1 | 2 }
interface Job { variant: Variant; division: 1 | 2; world: number; rounds: number }
interface Tot { name: string; div: number; seasons: number; m: number; g: number; sh: number; on: number; cor: number; foul: number; off: number; pas: number; ok: number; yel: number; red: number; hw: number; dr: number; aw: number; pts1: number; pts18: number; best: number; err: number; top: number; tens: number; assists: number; tenAssists: number; assisted: number; set: number; open: number; strikers: number; sheets: number; style: Record<string, [number, number]> }

function run(job: Job): Tot {
  const K = { ...TUNED, ...(job.variant.over ?? {}) } as Tunables, seed = `season-check/${job.world}`;
  const s = startSeason(makeWorld(createRng(seed), seed), job.division), hash = seed;
  const st = { sh: 0, on: 0, foul: 0, cor: 0, off: 0, pas: 0, ok: 0 }; let yel = 0, red = 0, hw = 0, dr = 0, aw = 0, open = 0, set = 0;
  const last = Math.min(lastRound(s), job.rounds);
  while (s.round < last) for (const p of playRound(s, K, false)) {
    const sc = p.score; if (sc[0] > sc[1]) hw++; else if (sc[0] === sc[1]) dr++; else aw++;
    open += sc[0] + sc[1];
    for (const t of p.match.st) { yel += t.yel; red += t.red; for (const k of Object.keys(st) as (keyof typeof st)[]) st[k] += t[k]; }
  }
  const table = tableOf(s), n = s.clubs.size, goals = open;
  const strength = new Map([...s.clubs.values()].map((c) => [c.id, rateTeam(pickLineup(c.squad, c.system)!).overall]));
  const expected = [...strength].sort((a, b) => b[1] - a[1]).map(([id]) => id), place = (id: number) => table.findIndex((r) => r.club === id) + 1;
  const men = [...s.players.values()], style: Record<string, [number, number]> = {};
  for (const c of s.clubs.values()) { const k = c.manager.philosophy, e = style[k] ??= [0, 0]; e[0] += expected.indexOf(c.id) + 1 - place(c.id); e[1]++; }
  return {
    name: job.variant.name, div: job.division, seasons: 1, m: s.results.length, g: goals, sh: st.sh, on: st.on, cor: st.cor, foul: st.foul, off: st.off, pas: st.pas, ok: st.ok,
    yel, red, hw, dr, aw, pts1: table[0]!.points, pts18: table[17]!.points, best: place(expected[0]!) === 1 ? 1 : 0,
    err: expected.reduce((a, id, i) => a + Math.abs(place(id) - i - 1), 0) / n,
    top: Math.max(...men.map((p) => p.goals)), tens: men.filter((p) => p.goals >= 10).length,
    assists: Math.max(...men.map((p) => p.assists)), tenAssists: men.filter((p) => p.assists >= 10).length,
    assisted: (100 * men.reduce((a, p) => a + p.assists, 0)) / Math.max(1, goals),
    set, open, strikers: (100 * [...s.clubs.values()].flatMap((c) => c.squad).filter((p) => p.position === 'ST').reduce((a, p) => a + s.players.get(p.id)!.goals, 0)) / Math.max(1, goals),
    sheets: 0, style,
  };
}
function add(a: Tot, b: Tot): Tot {
  const o = { ...a, style: { ...a.style } };
  for (const k of ['m','g','sh','on','cor','foul','off','pas','ok','yel','red','hw','dr','aw','pts1','pts18','best','err','top','tens','assists','tenAssists','assisted','set','open','strikers','sheets','seasons'] as const) (o[k] as number) += b[k] as number;
  for (const [k, [v, c]] of Object.entries(b.style)) { const e = o.style[k] ??= [0, 0]; e[0] += v; e[1] += c; }
  return o;
}
function line(x: Tot): string {
  const m = x.m, s = x.seasons;
  return JSON.stringify({
    name: x.name, div: x.div, seasons: s, m,
    g: +(x.g / m).toFixed(3), sh: +(x.sh / m).toFixed(2), on: +(x.on / m).toFixed(2), cor: +(x.cor / m).toFixed(2), off: +(x.off / m).toFixed(2), foul: +(x.foul / m).toFixed(2),
    pas: +(x.pas / m).toFixed(0), pct: +(100 * x.ok / x.pas).toFixed(1), yel: +(x.yel / m).toFixed(2), red: +(x.red / m).toFixed(3),
    hw: +(100 * x.hw / m).toFixed(1), dr: +(100 * x.dr / m).toFixed(1), aw: +(100 * x.aw / m).toFixed(1),
    champ: +(x.pts1 / s).toFixed(1), p18: +(x.pts18 / s).toFixed(1), bestPct: +(100 * x.best / s).toFixed(0), err: +(x.err / s).toFixed(2),
    top: +(x.top / s).toFixed(1), tens: +(x.tens / s).toFixed(1), assists: +(x.assists / s).toFixed(1), tenAssists: +(x.tenAssists / s).toFixed(1), assisted: +(x.assisted / s).toFixed(1), strikers: +(x.strikers / s).toFixed(1),
    style: Object.fromEntries(Object.entries(x.style).map(([k, [v, c]]) => [k, +(v / c).toFixed(1)])),
  });
}
if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage(run(job)));
else {
  const args = process.argv.slice(2), rounds = Number(args[0] ?? 38), from = Number(args[1] ?? 1), to = Number(args[2] ?? 10);
  const raw = args.slice(3).flatMap((s) => (s.startsWith('@') ? readFileSync(s.slice(1), 'utf8').split('\n').filter(Boolean) : [s]));
  const variants: Variant[] = raw.map((s) => { try { return JSON.parse(s) as Variant; } catch { return { name: s }; } });
  const worlds = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const jobs: Job[] = variants.flatMap((variant) => (variant.div ? [variant.div] : [1, 2] as const).flatMap((division) => worlds.map((world) => ({ variant, division, world, rounds }))));
  const sums = new Map<string, Tot>(), start = performance.now();
  let next = 0, done = 0;
  await new Promise<void>((resolve, fail) => {
    const workers = Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => {
      const w = new Worker(new URL(import.meta.url));
      w.on('error', fail);
      w.on('message', (r: Tot) => {
        const k = `${r.name}#${r.div}`, prev = sums.get(k);
        if (prev) sums.set(k, add(prev, r)); else sums.set(k, r);
        done++;
        if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); if (done === jobs.length) resolve(); }
      });
      w.postMessage(jobs[next++]);
      return w;
    });
    void workers;
  });
  for (const v of variants) for (const d of (v.div ? [v.div] : [1, 2] as const)) { const x = sums.get(`${v.name}#${d}`); if (x) console.log(line(x)); }
  console.error(`${variants.length} variants x ${worlds.length} worlds x ${rounds} rounds in ${((performance.now() - start) / 1000).toFixed(1)} s`);
}
