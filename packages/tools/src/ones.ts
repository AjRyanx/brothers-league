/** One against one: does the keeper come out, and does the man with the ball do something sensible? npm run ones -- [matches] [show=8] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createMatch, FINISHES, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { trial } from './trial.ts';
import { realTeam } from './teams.ts';

/** one moment: metres from goal and from the middle, his speed, how far the keeper is off his line, between the two, to the nearest defender */
type Moment = [d: number, side: number, speed: number, out: number, apart: number, chased: number];
export interface One { match: number; minute: number; way: Moment[]; end: string; q: number; tries: string }
function run(from: number, to: number, K: Tunables): One[] {
  const all: One[] = [];
  for (let i = from; i < to; i++) {
    const m = createMatch({ home: realTeam(createRng(`f/${i}/a`), 70), away: realTeam(createRng(`f/${i}/b`), 70), seed: 104729 * (i + 1), neutral: true }, K);
    let now = null as (One & { by: number }) | null, rec = 0;
    while (!m.over) {
      m.step();
      if (m.brk) { now = null; m.second(); continue; }
      const own = m.ball.own, p = own >= 0 ? m.P[own]! : null, news = m.rec.slice(rec); rec = m.rec.length;
      if (now) {
        const him = m.P[now.by]!, shot = news.find((e) => e.action === 'shot' && e.team === him.t && e.who === him.num);
        const end = shot ? shot.outcome : own === now.by ? '' : news.find((e) => (e.action === 'pass' || e.action === 'cross') && e.team === him.t) ? 'passed' : p && p.t !== him.t ? (p.role === 'GK' ? 'keeper took it' : 'tackled') : m.stopped() ? (news.some((e) => e.outcome === 'foul') ? 'fouled' : 'stopped') : 'ball lost';
        if (end) { if (now.way.length > 1 || shot) all.push({ match: now.match, minute: now.minute, way: now.way, end, q: shot?.p ?? 0, tries: shot?.factors?.finish === undefined ? '' : FINISHES[shot.factors.finish]! }); now = null; }
      }
      if (!p || p.role === 'GK') continue;
      const X = p.t ? 105 - p.x : p.x, d = Math.hypot(105 - X, p.y - 34), foes = m.team((1 - p.t) as 0 | 1).filter((z) => !z.off), k = foes.find((z) => z.role === 'GK');
      if (!k) continue;
      // alone: nobody can get across to his way to the goal before him, at a run of 7 metres a second for everybody
      const gx = p.t ? 0 : 105, cut = foes.some((z) => { if (z === k) return false; const off = Math.hypot(z.x - p.x, z.y - p.y), ahead = p.t ? p.x - z.x : z.x - p.x; if (now ? ahead > 0.6 && off < 3 : off < 1.5 || (ahead > -1 && off < 4)) return true; for (let go = 2; go < d - 4; go += 2) if (Math.max(0, Math.hypot(p.x + ((gx - p.x) * go) / d - z.x, p.y + ((34 - p.y) * go) / d - z.y) - 1) < go - (now ? 2 : 0.5)) return true; return false; }), alone = d < 35 && !cut && Math.abs(p.y - 34) < (105 - X) * 1.9 + 3 && (now !== null || d > 7);
      if (alone && !now) now = { by: p.i, match: i, minute: m.minute(), way: [], end: '', q: 0, tries: '' };
      if (!now) continue;
      if (!alone && d > 6) { all.push({ match: i, minute: now.minute, way: now.way, end: 'caught up', q: 0, tries: '' }); now = null; continue; }
      now.way.push([d, Math.abs(p.y - 34), Math.hypot(p.vx, p.vy), p.t ? k.x : 105 - k.x, Math.hypot(k.x - p.x, k.y - p.y), Math.min(...foes.filter((z) => z !== k).map((z) => Math.hypot(z.x - p.x, z.y - p.y)))]);
    }
  }
  return all;
}
if (!isMainThread) parentPort!.on('message', ({ from, to, K }: { from: number; to: number; K: Tunables }) => parentPort!.postMessage(run(from, to, K)));
else {
  const args = process.argv.slice(2), show = Number(args.find((a) => a.startsWith('show='))?.slice(5) ?? 0), rest = args.filter((a) => !a.startsWith('show=')), n = Number(rest.find((a) => /^\d+$/.test(a)) ?? 300), K = trial(rest), k = Math.min(6, availableParallelism() - 1), all: One[] = [];
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); w.on('error', fail);
    w.on('message', (r: One[]) => { all.push(...r); void w.terminate(); done(); });
    w.postMessage({ from: Math.floor((i * n) / k), to: Math.floor(((i + 1) * n) / k), K });
  })));
  const mid = (v: number[], q = 0.5) => [...v].sort((a, b) => a - b)[Math.floor(q * (v.length - 1))] ?? NaN, of = (v: One[], f: (o: One) => boolean) => ((100 * v.filter(f).length) / Math.max(1, v.length)).toFixed(0) + '%', SHOTS = ['goal', 'save', 'wide', 'post', 'block'];
  const tell = (name: string, v: One[]) => {
    const shots = v.filter((o) => SHOTS.includes(o.end)), last = (o: One) => o.way.at(-1)!;
    console.log(`\n${name}: ${(v.length / n).toFixed(2)} a match (${v.length})`);
    console.log('  how they end:', [...new Set(v.map((o) => o.end))].map((e) => `${e} ${of(v, (o) => o.end === e)}`).join(', '));
    console.log(`  of the shots: scored ${of(shots, (o) => o.end === 'goal')}, saved ${of(shots, (o) => o.end === 'save')}, off target ${of(shots, (o) => o.end === 'wide' || o.end === 'post')}, blocked ${of(shots, (o) => o.end === 'block')}`);
    for (const [what, j] of [['metres from goal at the shot', 0], ['keeper off his line at the shot', 3], ['keeper to striker at the shot', 4], ['nearest defender at the shot', 5]] as const) console.log(`  ${what.padEnd(34)}${[0.1, 0.5, 0.9].map((q) => mid(shots.map((o) => last(o)[j]), q).toFixed(1).padStart(6)).join('')}   (one in ten, typical, nine in ten)`);
    console.log(`  keeper furthest off his line      ${[0.1, 0.5, 0.9].map((q) => mid(v.map((o) => Math.max(...o.way.map((w) => w[3]))), q).toFixed(1).padStart(6)).join('')}`);
    const f = [...new Set(shots.map((o) => o.tries))].filter(Boolean); if (f.length) console.log('  finishes:', f.map((x) => { const y = shots.filter((o) => o.tries === x); return `${x} ${of(shots, (o) => o.tries === x)} (scored ${of(y, (o) => o.end === 'goal')})`; }).join(', '));
  };
  all.sort((a, b) => a.match - b.match || a.minute - b.minute);
  tell('Alone with the keeper', all);
  tell('Clean through: from 16 metres or more', all.filter((o) => o.way[0]![0] > 16));
  for (const o of all.filter((x) => x.way[0]![0] > 16).slice(0, show)) { console.log(`\nmatch ${o.match}, minute ${o.minute}: ${o.end} ${o.tries} (chance ${o.q.toFixed(2)})\n  from goal  aside  speed  keeper out  apart  defender`); for (const w of o.way.filter((_, j) => j % 2 === 0 || j === o.way.length - 1)) console.log(' ', w.map((x) => x.toFixed(1).padStart(7)).join(' ')); }
}
