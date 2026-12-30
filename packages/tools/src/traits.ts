/** Every habit with the ball: does a man who has it do more of it, and is he no better at it? The same matches with and without. npm run traits -- [matches] [setting=value] ['only this trait'] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { assistantSheet, choiceOf, createMatch, GROUP_OF, makeWorld, openRound, slotsOf, startSeason, STRIKES, type TeamSheet, TUNED, type Tunables } from '@bl/engine';
import { BALL_TRAITS, createRng, TRAIT_NAMES, type Trait } from '@bl/shared';
import { trial } from './trial.ts';

export type Counts = Record<string, number>;
export interface Give { trait?: Trait; /** dots of the weaker foot */ weak?: 1 | 2 | 3 | 4 | 5; /** the side of his good foot is the inside, or the outside */ opposite?: boolean; who?: 'WG' | 'CM' | 'FB' | 'ST' | 'DC' }
/** Plays league matches in which the men of one line, on both sides, have this one trait and no other. Everybody else has none. */
export function habits(n: number, K: Tunables, give: Give = {}): Counts {
  const o: Counts = {}, add = (k: string, by = 1) => { o[k] = (o[k] ?? 0) + by; }, who = give.who ?? 'WG';
  const world = startSeason(makeWorld(createRng('habits'), 'habits'), 1, [10]), ready = openRound(world, new Map([[10, choiceOf(world, 10, assistantSheet(world, 10))]]));
  for (let i = 0; i < n; i++) {
    const g = ready[i % ready.length]!, line = (s: TeamSheet, slot: number) => { const pos = slotsOf(s.tac.form)[slot]!; return GROUP_OF[pos] !== who ? {} : { weak: give.weak ?? 3, traits: give.trait ? [give.trait] : [], ...(give.opposite !== undefined && { foot: pos.startsWith('R') === give.opposite ? 'left' as const : 'right' as const }) }; };
    const plain = (s: TeamSheet): TeamSheet => ({ ...s, xi: s.xi.map((q, slot) => ({ ...q, traits: [], style: undefined, ...line(s, slot) })), ...(s.bench && { bench: s.bench.map((q) => ({ ...q, traits: [], style: undefined })) }) });
    const m = createMatch({ home: plain(g.sheets[0]), away: plain(g.sheets[1]), seed: g.seed + i * 977 }, K), mine = (p: { role: string }) => p.role === who;
    let rec = 0, last: unknown, running: number[] = [];
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; }
      const f = m.ball.f;
      if (f && f !== last && f.foot) { const p = m.player(f.by); if (mine(p)) { const good = p.q.foot === 'left' ? -1 : 1; add('kicks'); if (p.q.foot !== 'both' && f.foot !== good) add('other foot'); if (f.k === 'cross') { add('crosses'); if (f.curl) add('bent crosses'); if (Math.abs((p.t ? 105 - f.x0 : f.x0)) < 88) add('early crosses'); } if (f.k === 'pass' && p.run > (running[p.i] ?? 0) + 0.5) add('plays and goes'); } }
      last = f;
      for (const p of m.P) if (mine(p)) running[p.i] = p.run;
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!; if (e.action === 'shot') { add('all shots'); if (e.outcome === 'goal') add('all goals'); }
        if (e.team > 1) continue; const p = m.team(e.team).find((q) => q.num === e.who); if (!p || !mine(p)) continue; const x = e.factors ?? {};
        if (e.action === 'pass') { add('passes'); if (e.outcome === 'complete' || e.outcome === 'to') add('passes there'); if (x.through) { add('through'); if (e.p) add('through p', e.p); } const d = e.to && e.from ? Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]) : 0; if (d > 28) add('long passes'); if (d < 16) add('short passes'); }
        if (e.action === 'shot' && (x.kind ?? 0) < 1) { add('shots'); add('xg', e.q ?? 0); if (e.outcome === 'goal') add('goals'); if ((x.distance ?? 0) > 18) add('shots from afar'); add(`strike ${STRIKES[x.strike ?? 0]}`); }
        if (e.action === 'dribble') {
          if (x.move !== undefined) { add('duels'); add('chance', e.p ?? 0); if (e.outcome === 'past' || e.outcome === 'fouled' || e.outcome === 'held') add('past'); add(['feint past', 'knocked past', 'cut in'][x.move]!); if (x.stood) add('stood first'); if (x.trick) add('trick'); }
          if (x.inside) add('inside'); if (x.line) add('to the line'); if (x.stand) add('stands'); if (x.shield) add('shields'); if (x.back) add('turns back');
        }
        if (e.action === 'tackle') add('tackles');
      }
    }
  }
  for (const k of Object.keys(o)) o[k] = o[k]! / n;
  return o;
}
const of = (o: Counts, k: string) => o[k] ?? 0, share = (a: string, b: string) => (o: Counts) => of(o, a) / Math.max(0.01, of(o, b));
/** What each habit is about: the number that has to move, and in which direction */
export const OWN: Partial<Record<Trait, { give: Give; what: string; own: (o: Counts) => number; less?: true }>> = {
  'cuts inside': { give: { opposite: true }, what: 'comes inside', own: (o) => of(o, 'inside') + of(o, 'cut in') }, 'goes outside': { give: { opposite: false }, what: 'to the goal line', own: (o) => of(o, 'to the line') },
  'knocks it past his man': { give: {}, what: 'knocked past', own: (o) => of(o, 'knocked past') }, 'stops his man first': { give: {}, what: 'stands him up', own: (o) => of(o, 'stands') }, 'takes him on again': { give: {}, what: 'duels', own: (o) => of(o, 'duels') },
  'tries tricks': { give: {}, what: 'feints', own: (o) => of(o, 'feint past') }, 'crosses early': { give: {}, what: 'early crosses', own: (o) => of(o, 'early crosses') }, 'looks for the killer pass': { give: {}, what: 'through balls', own: (o) => of(o, 'through') },
  'plays one-twos': { give: {}, what: 'plays it and goes', own: (o) => of(o, 'plays and goes') }, 'avoids his weaker foot': { give: { weak: 1 }, what: 'uses the other foot', own: share('other foot', 'kicks'), less: true },
  'curls it': { give: { opposite: true }, what: 'bent balls', own: (o) => of(o, 'bent crosses') + of(o, 'strike curl') + of(o, 'strike outside') }, 'hits it hard': { give: {}, what: 'driven shots', own: share('strike driven', 'shots') },
  'likes to dribble': { give: {}, what: 'duels', own: (o) => of(o, 'duels') }, 'shoots from distance': { give: {}, what: 'shots from afar', own: (o) => of(o, 'shots from afar') }, 'plays short passes': { give: { who: 'CM' }, what: 'short passes', own: share('short passes', 'passes') }, 'plays long balls': { give: { who: 'CM' }, what: 'long passes', own: share('long passes', 'passes') },
};
type Job = { name: string; give: Give };
if (!isMainThread && workerData?.habits) parentPort!.on('message', ({ job, n, K }: { job: Job; n: number; K: Tunables }) => parentPort!.postMessage({ name: job.name, o: habits(n, K, job.give) }));
else if (import.meta.main) {
  const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 40), only = process.argv.slice(2).filter((a) => a in OWN) as Trait[], K = trial(process.argv.slice(2).filter((a) => a.includes('='))), all = new Map<string, Counts>();
  const list = [...BALL_TRAITS, 'curls it', 'hits it hard', ...TRAIT_NAMES].filter((t, i, l) => t in OWN && l.indexOf(t) === i && (!only.length || only.includes(t as Trait))) as Trait[], key = (g: Give) => JSON.stringify(g), jobs: Job[] = [...new Set(list.map((t) => key(OWN[t]!.give)))].map((k) => ({ name: k, give: JSON.parse(k) as Give }));
  for (const t of list) jobs.push({ name: t, give: { ...OWN[t]!.give, trait: t } });
  await Promise.all(Array.from({ length: Math.min(5, availableParallelism() - 2, jobs.length) }, () => new Promise<void>((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { habits: true } }), next = () => { const job = jobs.shift(); if (job) w.postMessage({ job, n, K }); else { void w.terminate(); done(); } }; w.on('error', fail); w.on('message', (r: { name: string; o: Counts }) => { all.set(r.name, r.o); next(); }); next(); })));
  for (const t of list) {
    const x = OWN[t]!, base = all.get(key(x.give))!, o = all.get(t)!, a = x.own(base), b = x.own(o), good = x.less ? b < a * 0.75 : b > a * 1.25, v = (k: string) => `${k} ${of(base, k).toFixed(1)}>${of(o, k).toFixed(1)}`;
    console.log(`${good ? 'ok  ' : 'WEAK'} ${t.padEnd(26)} ${x.what} ${a.toFixed(2)} to ${b.toFixed(2)} (${((b / a - 1) * 100).toFixed(0)}%) | past ${(100 * share('past', 'duels')(base)).toFixed(0)}>${(100 * share('past', 'duels')(o)).toFixed(0)}% ${v('duels')} ${v('shots')} xg ${of(base, 'xg').toFixed(2)}>${of(o, 'xg').toFixed(2)} ${v('crosses')} | ${v('all shots')} goals ${of(base, 'all goals').toFixed(2)}>${of(o, 'all goals').toFixed(2)}`);
  }
}
