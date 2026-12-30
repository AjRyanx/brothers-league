/** Clear chances: how often does each kind go in, what does the game say it was worth, and who plays the ball back from in front of goal? npm run clear -- [matches] [show=5] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createMatch, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { between } from './premier.ts';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

/** What people see: worked out from where everybody stood just before the shot, never from what the match thought of it.
 *  The ranges are what the public models and Opta's big chances say about such shots, both teams ordinary. Only the tap-in has a source: 0.93, American Soccer Analysis. */
export const KINDS = {
  'open goal': [80, 97], 'tap-in': [60, 85], 'one against one': [33, 50], 'clear, 6 to 11 m': [28, 45], 'clear, 11 to 16 m': [14, 26], 'header, up to 7 m': [14, 32],
  'keeper at his feet': [30, 60], 'men in the way, up to 11 m': [8, 20], 'men in the way, 11 to 18 m': [3, 9], 'header, further out': [2, 8], 'from afar': [2, 5],
} as const satisfies Record<string, readonly [number, number]>;
export type Kind = keyof typeof KINDS;
type Spot = { x: number; y: number; off: boolean; gk: boolean; t: number };
type Sums = Record<string, number>;
const POST = 3.66;
/** everything seen from the side that attacks towards x = 105 */
export function kindOf(x: number, y: number, foes: Spot[], header: boolean, alone: boolean): Kind {
  const dx = Math.max(0.3, 105 - x), d = Math.hypot(dx, y - 34), k = foes.find((z) => z.gk);
  let block = 0, near = 99;
  for (const z of foes) { if (z.off || z.gk) continue; const u = (z.x - x) / dx; near = Math.min(near, Math.hypot(z.x - x, z.y - y)); if (u > 0 && u < 1 && z.y > y + (34 - POST - y) * u - 0.4 && z.y < y + (34 + POST - y) * u + 0.4) block++; }
  if (header) return d <= 7 ? 'header, up to 7 m' : 'header, further out';
  if (d > 18) return 'from afar';
  // the keeper is beaten, or so far to the side that most of the goal is empty
  const u = k ? (k.x - x) / dx : -1, at = k && u > 0.05 ? y + (k.y - y) / u : 99, slant = Math.abs(y - 34) > dx * 1.1 + 2, gone = !k || k.off || u <= -0.05 || (Math.abs(at - 34) > POST + 0.9 && Math.hypot(k.x - x, k.y - y) > 2.5);
  if (gone && !block && !slant && near > 0.8 && d < 12) return 'open goal';
  if (alone) return 'one against one';
  if (!block && !slant && near > 0.8) { if (d <= 6) return k && Math.hypot(k.x - x, k.y - y) < 1.5 ? 'keeper at his feet' : 'tap-in'; if (d <= 11) return 'clear, 6 to 11 m'; if (d <= 16) return 'clear, 11 to 16 m'; }
  return d <= 11 ? 'men in the way, up to 11 m' : 'men in the way, 11 to 18 m';
}
export function clear(from: number, to: number, K: Tunables, show = 0): Sums {
  const o: Sums = {}, add = (k: string, v = 1) => { o[k] = (o[k] ?? 0) + v; };
  for (let i = from; i < to; i++) {
    const m = createMatch({ home: realTeam(createRng(`c/${i}/a`), 70), away: realTeam(createRng(`c/${i}/b`), 70), seed: (32452843 * (i + 1)) % 2147483647, neutral: true }, K); let rec = 0;
    while (!m.over) {
      const was = m.P.map((p): Spot => ({ x: p.t ? 105 - p.x : p.x, y: p.t ? 68 - p.y : p.y, off: !!p.off, gk: p.role === 'GK', t: p.t })); m.step(); if (m.brk) { m.second(); continue; }
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!; if (!e.from || (e.action !== 'shot' && e.action !== 'pass')) continue;
        const x = e.team ? 105 - e.from[0] : e.from[0], y = e.team ? 68 - e.from[1] : e.from[1], foes = was.filter((z) => z.t !== e.team).map((z) => ({ ...z, x: 105 - z.x, y: 68 - z.y }));
        if (e.action === 'shot') {
          add('shots'); add('xg', e.q!); add('p', e.p!); if (e.outcome === 'goal') add('goals'); if (e.outcome === 'goal' || e.outcome === 'save') add('on');
          const f = e.factors!; if (f.kind! > 1) { add('dead balls'); continue; }
          const k = kindOf(x, y, foes, f.kind === 1, !!f.alone); add(k); add(`${k} xg`, e.q!); add(`${k} ${e.outcome}`);
          if (show && ['open goal', 'tap-in'].includes(k) && e.outcome !== 'goal' && (o.shown ?? 0) < show) { add('shown'); console.log(`match ${i} ${Math.floor(e.s / 60)}' ${k} from ${x.toFixed(1)},${y.toFixed(1)}: ${e.outcome}, worth ${e.q!.toFixed(2)}, ${JSON.stringify(f)}`); }
        } else if (e.to && x > 90 && Math.hypot(105 - x, y - 34) < 15) {
          // from in front of goal: could he have shot, and did he turn his back on it?
          const k = kindOf(x, y, foes, false, false), back = x - (e.team ? 105 - e.to[0] : e.to[0]), could = k === 'open goal' || k === 'tap-in' || k.startsWith('clear'); add('box passes'); if (could) add('could shoot, passed'); if (back > 6) { add('played back'); if (could) add('could shoot, played back'); }
        }
      }
    }
    add('matches');
  }
  return o;
}
if (!isMainThread) parentPort!.on('message', (q: { from: number; to: number; K: Tunables; show: number }) => parentPort!.postMessage(clear(q.from, q.to, q.K, q.show)));
else if (import.meta.main) {
  const args = process.argv.slice(2), n = Number(args.find((a) => /^\d+$/.test(a)) ?? 200), show = Number(args.find((a) => a.startsWith('show='))?.slice(5) ?? 0), K = trial(args.filter((a) => !a.startsWith('show='))), o: Sums = {}, k = Math.min(5, availableParallelism() - 1);
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); w.on('error', fail); w.on('message', (r: Sums) => { for (const [a, v] of Object.entries(r)) o[a] = (o[a] ?? 0) + v; void w.terminate(); done(); });
    w.postMessage({ from: Math.floor((i * n) / k), to: Math.floor(((i + 1) * n) / k), K, show: Math.ceil(show / k) });
  })));
  const s = (a: string) => o[a] ?? 0; let bad = 0;
  console.log(`     ${'kind of chance'.padEnd(30)}a match   scored %   game said %   saved  wide  blocked   real football %`);
  for (const [name, [lo, hi]] of Object.entries(KINDS)) { const c = Math.max(1, s(name)), v = (100 * s(`${name} goal`)) / c, slack = 196 * Math.sqrt((0.25 * 0.6) / c), ok = v >= lo - slack && v <= hi + slack; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${name.padEnd(30)}${(s(name) / n).toFixed(2).padStart(6)}${v.toFixed(0).padStart(10)}${((100 * s(`${name} xg`)) / c).toFixed(0).padStart(13)}${((100 * s(`${name} save`)) / c).toFixed(0).padStart(10)}${((100 * (s(`${name} wide`) + s(`${name} post`))) / c).toFixed(0).padStart(6)}${((100 * s(`${name} block`)) / c).toFixed(0).padStart(8)}      ${lo} to ${hi}`); }
  console.log(`\nIn front of goal, a match: passes ${(s('box passes') / n).toFixed(1)}, could have shot ${(s('could shoot, passed') / n).toFixed(2)}; played back ${(s('played back') / n).toFixed(2)}, could have shot ${(s('could shoot, played back') / n).toFixed(2)}`);
  console.log(`The match: goals ${(s('goals') / n).toFixed(2)} (Premier League ${between('goals').join(' to ')}), shots ${(s('shots') / n).toFixed(1)} (${between('shots').join(' to ')}), on target ${(s('on') / n).toFixed(1)} (${between('onTarget').join(' to ')}), chances ${(s('xg') / n).toFixed(2)}`);
  if (bad) process.exitCode = 1;
}
