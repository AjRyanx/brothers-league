/** In the box: does the man on the ball shoot when he can, or does he pass and dribble a chance away? npm run box -- [matches] [show=5] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type Actor, createMatch, type Match, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { between } from './premier.ts';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

type Sums = Record<string, number>;
const GOAL = 105, POST = 3.66;
/** He sees the goal: at most 14 m out, in front of it, nobody but the keeper between him and the posts, and nobody on top of him. Worked out from where people stand, not from what the match thinks of it. */
export function seesGoal(m: Match, p: Actor): boolean {
  const X = p.t ? GOAL - p.x : p.x, d = Math.hypot(GOAL - X, p.y - 34);
  if (d > 14 || Math.abs(p.y - 34) > (GOAL - X) * 1.1 + 2) return false;
  for (const z of m.team((1 - p.t) as 0 | 1)) {
    if (z.off || z.role === 'GK') continue;
    if (Math.hypot(z.x - p.x, z.y - p.y) < 1) return false;
    const u = ((z.t ? z.x : GOAL - z.x) - X) / Math.max(0.5, GOAL - X);
    if (u > 0 && u < 1 && z.y > p.y + (34 - POST - p.y) * u - 0.4 && z.y < p.y + (34 + POST - p.y) * u + 0.4) return false;
  }
  return true;
}
const inside = (p: Actor) => (p.t ? 105 - p.x : p.x) > 88.5 && Math.abs(p.y - 34) < 20.16;
export function box(from: number, to: number, K: Tunables, show = 0): Sums {
  const o: Sums = {}, add = (k: string, v = 1) => { o[k] = (o[k] ?? 0) + v; };
  for (let i = from; i < to; i++) {
    const m = createMatch({ home: realTeam(createRng(`b/${i}/a`), 70), away: realTeam(createRng(`b/${i}/b`), 70), seed: 15485863 * (i + 1) % 2147483647, neutral: true }, K);
    /** the man who has it in their box, since when, and since when he could see the goal */
    let who = null as Actor | null, since = 0, saw = -1, rec = 0, path = 0, x = 0, y = 0, touches = 0, first = false, open = null as { t: number; until: number } | null;
    let def = null as Actor | null, defSince = 0;
    const end = (how: string) => {
      if (!who) return; const secs = m.t - since, kind = who.role === 'ST' ? 'striker' : who.role === 'WG' ? 'wide man' : who.role === 'CM' ? 'midfielder' : 'defender';
      add('spells'); add(`ends ${how}`); add('secs', secs); if (secs > 3) add('over 3 s');
      if (saw >= 0) { add('sights'); add(`sight ${how}`); add(`${kind} sights`); add('sight secs', m.t - saw); if (how === 'shot') { add(`${kind} shots`); add('to shot', m.t - saw); } if (how === 'pass') open = { t: who.t, until: m.t + 4 };
        if (show && how !== 'shot' && (o.shown ?? 0) < show) { add('shown'); console.log(`match ${i} ${Math.floor(m.t / 60)}' ${kind} at ${(who.t ? 105 - x : x).toFixed(0)},${y.toFixed(0)}: ${how} after ${secs.toFixed(2)} s, saw the goal for ${(m.t - saw).toFixed(2)} s, ran ${path.toFixed(0)} m`); } }
      who = null; saw = -1;
    };
    while (!m.over) {
      m.step(); if (m.brk) { who = null; m.second(); continue; }
      let ended = '';
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!;
        if (e.action === 'shot') {
          add('shots'); add('xg', e.q ?? 0); if (e.outcome === 'goal') add('goals'); if (e.outcome === 'goal' || e.outcome === 'save') add('on target');
          const X = e.team ? 105 - e.from![0] : e.from![0]; if (X > 88.5 && Math.abs(e.from![1] - 34) < 20.16) { add('shots inside'); add('xg inside', e.q ?? 0); if ((e.factors?.kind ?? 0) === 0) add('feet inside'); if (e.factors?.strike === 7 || e.factors?.strike === 8) add('first time inside'); } else add('shots outside');
          if (open && open.t === e.team && m.t <= open.until) { add('pass led to shot'); add('pass led to xg', e.q ?? 0); open = null; }
        }
        if (who && e.team === who.t && e.who === who.num) { if (e.action === 'shot') ended = 'shot'; else if (e.action === 'pass' || e.action === 'cross') ended ||= 'pass'; else if (e.action === 'dribble' && e.outcome !== 'kept') add('duels in the box'); else if (e.action === 'round' && e.outcome !== 'past') ended ||= 'lost'; }
      }
      if (open && m.t > open.until) open = null;
      const p = m.ball.own >= 0 ? m.P[m.ball.own]! : null;
      if (ended) end(ended); else if (who && p !== who) end(m.stopped() ? 'stopped' : 'lost');
      else if (who && !inside(who)) end('walked out');
      if (p && !who && !m.stopped() && p.role !== 'GK' && inside(p) && !ended) { who = p; since = m.t; saw = -1; path = 0; x = p.x; y = p.y; }
      if (who) { path += Math.hypot(who.x - x, who.y - y); x = who.x; y = who.y; if (saw < 0 && seesGoal(m, who)) saw = m.t; }
      // the other end: a defender with the ball in his own box and somebody close
      const D = p && p.role !== 'GK' && (p.t ? 105 - p.x : p.x) < 16.5 && Math.abs(p.y - 34) < 20.16 ? p : null;
      if (def && D !== def) { add('own box'); add('own box secs', m.t - defSince); const near = m.ball.own >= 0 && m.P[m.ball.own]!.t !== def.t; if (near) add('own box lost'); def = null; }
      if (D && !def && !m.stopped()) { def = D; defSince = m.t; }
    }
    add('matches'); for (const t of [0, 1] as const) { add('pas', m.st[t].pas); add('ok', m.st[t].ok); }
  }
  return o;
}
if (!isMainThread) parentPort!.on('message', ({ from, to, K, show }: { from: number; to: number; K: Tunables; show: number }) => parentPort!.postMessage(box(from, to, K, show)));
else if (import.meta.main) {
  const args = process.argv.slice(2), n = Number(args.find((a) => /^\d+$/.test(a)) ?? 200), show = Number(args.find((a) => a.startsWith('show='))?.slice(5) ?? 0), K = trial(args.filter((a) => !a.startsWith('show='))), o: Sums = {}, k = Math.min(5, availableParallelism() - 1);
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); w.on('error', fail); w.on('message', (r: Sums) => { for (const [a, v] of Object.entries(r)) o[a] = (o[a] ?? 0) + v; void w.terminate(); done(); });
    w.postMessage({ from: Math.floor((i * n) / k), to: Math.floor(((i + 1) * n) / k), K, show: Math.ceil(show / k) });
  })));
  const s = (a: string) => o[a] ?? 0, pc = (a: string, b: string) => (100 * s(a)) / Math.max(1, s(b)); let bad = 0;
  const check = (name: string, v: number, lo: number, hi: number) => { const ok = v >= lo && v <= hi; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${name.padEnd(52)}${v.toFixed(2).padStart(7)}   wanted ${lo} to ${hi}`); };
  const tell = (name: string, v: number) => console.log(`     ${name.padEnd(52)}${v.toFixed(2).padStart(7)}`);
  console.log(`He sees the goal, ${(s('sights') / n).toFixed(1)} times a match:`);
  check('he shoots, %', pc('sight shot', 'sights'), 75, 96);
  check('he passes, %', pc('sight pass', 'sights'), 2, 15);
  check('he dribbles it away or is caught, %', pc('sight lost', 'sights') + pc('sight walked out', 'sights') + pc('sight stopped', 'sights'), 0, 12);
  check('seconds until he shoots', s('to shot') / s('sight shot'), 0, 0.9);
  tell('his passes that led to a shot, %', pc('pass led to shot', 'sight pass'));
  for (const r of ['striker', 'wide man', 'midfielder', 'defender']) tell(`${r}: he shoots, %  (${(s(`${r} sights`) / n).toFixed(1)} a match)`, pc(`${r} shots`, `${r} sights`));
  console.log(`\nEvery time on the ball in their box, ${(s('spells') / n).toFixed(1)} a match:`);
  for (const e of ['shot', 'pass', 'lost', 'stopped', 'walked out']) tell(`${e}, %`, pc(`ends ${e}`, 'spells'));
  tell('seconds on the ball', s('secs') / s('spells')); tell('longer than 3 s, %', pc('over 3 s', 'spells')); tell('duels a match', s('duels in the box') / n);
  console.log('\nOwn box, a defender on the ball:'); tell('times a match', s('own box') / n); tell('seconds', s('own box secs') / s('own box')); tell('lost to an opponent, %', pc('own box lost', 'own box'));
  console.log('\nThe match:'); tell('goals', s('goals') / n); tell(`shots (Premier League ${between('shots').join(' to ')})`, s('shots') / n); tell('shots inside the box, %', pc('shots inside', 'shots')); tell('first time, % of shots with the foot inside', pc('first time inside', 'feet inside')); tell('chance quality a shot', s('xg') / s('shots')); tell('chance quality a match', s('xg') / n); tell('on target, %', pc('on target', 'shots')); tell('passes completed, %', pc('ok', 'pas'));
  if (bad) process.exitCode = 1;
}
