/** Scratch parallel scan: named tunable/tactics variants over whole prepared seasons.
 * node scan.tmp.ts <division> <rounds> <worldFrom> <worldTo> <variant> [<variant>...]
 * A variant is JSON: {"over":{...},"zero":true,"ops":[["reset",["ment",...]],["noFormIn"],...]}
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import {
  makeWorld, startSeason, openRound, playReady, teamSheet, TUNED, PRESETS, tacticsFor,
  type Ready, type Tactics, type TeamSheet, type Tunables,
} from '@bl/engine';
import { createRng } from '@bl/shared';

interface Variant { name: string; zero?: boolean; over?: Partial<Tunables>; ops?: [string, ...unknown[]][] }
interface Job { division: 1 | 2; rounds: number; worlds: number[]; variant: Variant }
interface Tot { name: string; division: number; m: number; g: number; sh: number; on: number; xg: number; cor: number; foul: number; off: number; pas: number; ok: number; pos: number; yel: number; red: number; pen: number; }

const ZERO: Partial<Tunables> = { roleHabits: 0, roleFar: 0, roleDuty: 0, dutyPush: 0, ideaOften: 0, ideaRare: 0, ideaPass: 0, ideaShape: 0 };
const SET = ['cor', 'aim', 'sp', 'wideFree', 'directFree', 'defCorner', 'stayUp', 'pens', 'pen', 'takerLeft'];
const HAB = ['trap', 'trigger', 'marking', 'theirs', 'high', 'deep'];
const ADP = ['ment', 'compact', 'line', 'pass', 'pressed', 'win', 'width', 'tempo', 'keeperBall', 'watch'];
const ROLES = ['roles', 'rolesIn', 'duty', 'dutyIn'];
const seed = (n: number) => `season-check/${n}`;

function run(job: Job): Tot {
  const { division, rounds, worlds, variant } = job;
  const over = { ...(variant.zero ? ZERO : {}), ...(variant.over ?? {}) } as Partial<Tunables>, K = { ...TUNED, ...over } as Tunables;
  const tot: Tot = { name: variant.name, division, m: 0, g: 0, sh: 0, on: 0, xg: 0, cor: 0, foul: 0, off: 0, pas: 0, ok: 0, pos: 0, yel: 0, red: 0, pen: 0 };
  for (const w of worlds) {
    const s = startSeason(makeWorld(createRng(seed(w)), seed(w)), division);
    for (let round = 0; round < rounds; round++) for (const r of openRound(s, new Map(), K)) {
      const sides = [0, 1] as const, lineups = [r.lineups[0], r.lineups[1]] as const, asksOf = [r.settings[0].asks, r.settings[1].asks] as const;
      let tac = sides.map((t) => ({ ...r.tactics[t]! })) as [Tactics, Tactics];
      let asks: [Map<number, never[]> | undefined, any] = [asksOf[0], asksOf[1]];
      const basePlan = (t: 0 | 1) => { const id = t ? r.away : r.home; return PRESETS[s.bosses.get(id)!.system.preset].plan as unknown as Record<string, unknown>; };
      const reset = (fields: string[]) => {
        tac = sides.map((t) => {
          const o = { ...tac[t]! } as Record<string, unknown>, b = basePlan(t);
          for (const k of fields) { if (b[k] === undefined) delete o[k]; else o[k] = b[k]; }
          return o as unknown as Tactics;
        }) as [Tactics, Tactics];
      };
      const del = (fields: string[]) => {
        tac = sides.map((t) => { const o = { ...tac[t]! } as Record<string, unknown>; for (const k of fields) delete o[k]; return o as unknown as Tactics; }) as [Tactics, Tactics];
      };
      for (const [op, ...args] of variant.ops ?? []) {
        if (op === 'reset') reset(args[0] as string[]);
        else if (op === 'resetHab') reset(HAB);
        else if (op === 'resetAdp') reset(ADP);
        else if (op === 'resetAll') reset([...HAB, ...ADP]);
        else if (op === 'noRoles') del(ROLES);
        else if (op === 'noIdeas') tac = sides.map((t) => ({ ...tac[t]!, ideas: [] })) as [Tactics, Tactics];
        else if (op === 'noFormIn') del(['formIn', 'base', 'rolesIn', 'dutyIn']);
        else if (op === 'noShape') { tac = sides.map((t) => { const o = { ...tac[t]!, formIn: lineups[t]!.form, base: undefined }; delete (o as Record<string, unknown>).rolesIn; delete (o as Record<string, unknown>).dutyIn; return o; }) as [Tactics, Tactics]; }
        else if (op === 'noAsks') asks = [new Map(), new Map()];
        else if (op === 'noSwaps') tac = sides.map((t) => ({ ...tac[t]!, swaps: [] })) as [Tactics, Tactics];
        else if (op === 'noSet') del(SET);
        else if (op === 'setPlan') { const fields = args[0] as Record<string, unknown>; tac = sides.map((t) => ({ ...tac[t]!, ...fields })) as [Tactics, Tactics]; }
        else if (op === 'preset') {
          tac = sides.map((t) => {
            const id = t ? r.away : r.home, l = lineups[t]!, preset = s.bosses.get(id)!.system.preset;
            return { ...tacticsFor(preset, l.form), pen: l.penalties, taker: l.corners } as Tactics;
          }) as [Tactics, Tactics];
          asks = [new Map(), new Map()];
        }
      }
      const sheets = sides.map((t) => teamSheet(r.sheets[t]!.n, lineups[t], () => ({}), 60, tac[t], asks[t] as never)) as [TeamSheet, TeamSheet];
      const ready: Ready = { ...r, weather: undefined, minds: [undefined, undefined], sheets, tactics: tac };
      const mm = playReady({ seed: ready.seed, sheets: ready.sheets, minds: ready.minds, weather: ready.weather } as Ready, K);
      for (const t of mm.st) {
        tot.sh += t.sh; tot.on += t.on; tot.xg += t.xg ?? 0; tot.cor += t.cor; tot.foul += t.foul; tot.off += t.off; tot.pas += t.pas; tot.ok += t.ok; tot.pos += t.pos; tot.yel += t.yel; tot.red += t.red;
      }
      tot.g += mm.score[0] + mm.score[1]; tot.m++;
      for (const e of mm.rec) if (e.action === 'restart' && e.outcome === 'pen') tot.pen++;
    }
  }
  return tot;
}

function line(x: Tot): string {
  const m = x.m;
  return JSON.stringify({
    name: x.name, division: x.division, m,
    g: +(x.g / m).toFixed(3), sh: +(x.sh / m).toFixed(2), on: +(x.on / m).toFixed(2), xg: +(x.xg / m).toFixed(2),
    cor: +(x.cor / m).toFixed(2), foul: +(x.foul / m).toFixed(2), off: +(x.off / m).toFixed(2),
    pas: +(x.pas / m).toFixed(0), passPct: +(100 * x.ok / x.pas).toFixed(1), pos: +(100 * x.pos / (m * 180)).toFixed(1), yel: +(x.yel / m).toFixed(2), red: +(x.red / m).toFixed(3), pen: +(x.pen / m).toFixed(3),
  });
}

if (!isMainThread) parentPort!.on('message', (job: Job) => parentPort!.postMessage(run(job)));
else {
  const args = process.argv.slice(2), division = Number(args[0] ?? 1) as 1 | 2, rounds = Number(args[1] ?? 2), from = Number(args[2] ?? 5), to = Number(args[3] ?? 8);
  const worlds = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const variants: Variant[] = args.slice(4).map((s) => { try { return JSON.parse(s) as Variant; } catch { return { name: s }; } });
  const jobs: Job[] = variants.map((variant) => ({ division, rounds, worlds, variant }));
  const out: Tot[] = new Array(jobs.length), start = performance.now();
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url)), send = () => { const i = next++; if (i < jobs.length) { worker.once('message', (r: Tot) => { out[i] = r; send(); }); worker.postMessage(jobs[i]); } else { void worker.terminate(); done(); } };
    worker.on('error', fail); send();
  })));
  for (const x of out) console.log(line(x));
  console.error(`${jobs.length} variants x ${worlds.length} worlds x ${rounds} rounds in ${((performance.now() - start) / 1000).toFixed(1)} s`);
}
