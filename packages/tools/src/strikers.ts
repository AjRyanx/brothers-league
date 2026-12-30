/** Strikers: what they do without the ball, how they finish, and whether each habit does what it says. npm run strikers -- [matches] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createMatch, type RunKind, STRIKES, stylesFor, type Tunables } from '@bl/engine';
import { createRng, type Playstyle, STRIKER_TRAITS, type Trait } from '@bl/shared';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

export interface Told { runs: Record<string, number>; strikes: Record<string, number>; ends: Record<string, number>; alone: Record<string, number>; shots: number; goals: number; xg: number; all: number; scored: number; passes: number; held: number; far: number; n: number }
/** Plays matches between ordinary teams. The strikers of the home side can be given a playstyle or a trait. */
export function strikers(n: number, K: Tunables, give: { style?: Playstyle; trait?: Trait } = {}, key = 's'): Told {
  const o: Told = { runs: {}, strikes: {}, ends: {}, alone: {}, shots: 0, goals: 0, xg: 0, all: 0, scored: 0, passes: 0, held: 0, far: 0, n }, add = (l: Record<string, number>, k: string) => { l[k] = (l[k] ?? 0) + 1; };
  for (let i = 0; i < n; i++) {
    const home = realTeam(createRng(`${key}/${i}/a`), 70, { form: '4-4-2' }), away = realTeam(createRng(`${key}/${i}/b`), 70, { form: '4-4-2' });
    for (const p of home.xi) if (p.pos === 'ST') Object.assign(p, { traits: give.trait ? [give.trait] : [], ...(give.style && { style: give.style }) });
    const m = createMatch({ home, away, seed: 7919 * (i + 1), neutral: true }, K); let last: (RunKind | undefined)[] = [], rec = 0;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; }
      for (const p of m.P) if (p.t === 0 && p.role === 'ST') { const k = m.going[p.i]; if (k && k !== last[p.i]) add(o.runs, k); }
      last = m.going.map((k, i) => (m.P[i]!.role === 'ST' ? (k as RunKind) : undefined));
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!; if (e.action === 'shot') { o.all++; if (e.outcome === 'goal') o.scored++; }
        if (e.team !== 0) continue; const p = m.team(0).find((q) => q.num === e.who); if (p?.role !== 'ST') continue;
        if (e.action === 'pass') o.passes++; if (e.factors?.holds) o.held++; if (e.action === 'round') add(o.alone, 'round');
        if (e.action !== 'shot' || (e.factors!.kind ?? 0) > 1) continue;
        o.shots++; o.xg += e.q!; add(o.ends, e.outcome); if (e.outcome === 'goal') o.goals++; if (e.factors!.distance! > 17) o.far++;
        add(o.strikes, e.factors!.kind === 1 ? 'header' : STRIKES[e.factors!.strike ?? 0]!); if (e.factors!.alone) add(o.alone, STRIKES[e.factors!.strike ?? 0]!);
      }
    }
  }
  return o;
}
/** the number that a habit is about */
export const OWN_NUMBER: Record<(typeof STRIKER_TRAITS)[number], (o: Told) => number> = {
  'places his shots': (o) => (o.strikes.placed ?? 0) / o.shots, 'hits it hard': (o) => (o.strikes.driven ?? 0) / o.shots, 'curls it': (o) => ((o.strikes.curl ?? 0) + (o.strikes.outside ?? 0)) / o.shots, 'chips the keeper': (o) => (o.strikes.chip ?? 0) / o.n, 'rounds the keeper': (o) => (o.alone.round ?? 0) / o.n,
  'shoots first time': (o) => ((o.strikes['first time'] ?? 0) + (o.strikes.stretch ?? 0)) / o.shots, 'tries overhead kicks': (o) => (o.strikes.overhead ?? 0) / o.n, 'attacks the near post': (o) => (o.runs.near ?? 0) / o.n, 'peels off to the far post': (o) => (o.runs.far ?? 0) / o.n, 'runs the channels': (o) => (o.runs.channel ?? 0) / o.n, 'holds the ball up': (o) => (o.held + (o.runs.short ?? 0)) / o.n,
};
type Job = [name: string, give: { style?: Playstyle; trait?: Trait }];
if (!isMainThread && workerData?.strikers) parentPort!.on('message', ({ job, n, K }: { job: Job; n: number; K: Tunables }) => parentPort!.postMessage({ name: job[0], o: strikers(n, K, job[1]) }));
else if (import.meta.main) {
  const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 40), K = trial(), per = (l: Record<string, number>, by: number) => Object.entries(l).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / by).toFixed(2)}`).join(', ');
  const tell = (name: string, o: Told) => console.log(`\n${name}\n  shots ${(o.shots / n).toFixed(2)}, goals ${(o.goals / n).toFixed(2)}, xG ${(o.xg / n).toFixed(2)}, from afar ${((100 * o.far) / o.shots).toFixed(0)}%, passes ${(o.passes / n).toFixed(1)}, held up ${(o.held / n).toFixed(2)} | match: ${(o.all / n).toFixed(1)} shots, ${(o.scored / n).toFixed(2)} goals\n  runs: ${per(o.runs, n)}\n  strikes %: ${per(o.strikes, o.shots / 100)}`);
  const jobs: Job[] = [['no habits', {}], ...(process.argv.includes('short') ? [] : [...stylesFor('ST').map((style): Job => [style, { style }]), ...STRIKER_TRAITS.map((trait): Job => [trait, { trait }])])], all = new Map<string, Told>(), left = [...jobs];
  // one process for each, a few at a time: the computer has other things to do
  await Promise.all(Array.from({ length: Math.min(5, availableParallelism() - 2, jobs.length) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { strikers: true } }), next = () => { const job = left.shift(); if (job) w.postMessage({ job, n, K }); else { void w.terminate(); done(); } };
    w.on('error', fail); w.on('message', (r: { name: string; o: Told }) => { all.set(r.name, r.o); next(); }); next();
  })));
  const base = all.get('no habits')!; for (const k of ['no habits', ...stylesFor('ST')]) if (all.has(k)) tell(k, all.get(k)!);
  console.log(); for (const t of STRIKER_TRAITS) { const o = all.get(t); if (!o) continue; const a = OWN_NUMBER[t](base), b = OWN_NUMBER[t](o); console.log(`${b > a * 1.25 ? 'ok  ' : 'WEAK'} ${t.padEnd(28)} ${a.toFixed(3)} to ${b.toFixed(3)}   shots ${(o.shots / n).toFixed(1)}, goals ${(o.goals / n).toFixed(2)}`); }
}
