/** Does the weather do what the plan promises, and is it fair? Plan: Calendar and Weather (v1), section 5. npm run weather -- [matches] [only=rain,mud] [styles or styles=possession,...] [setting=value] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type MatchElements, playMatch, type PresetId, PRESETS, type Tactics, tacticsFor, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { usual } from './premier.ts';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

const calm = { deg: 14, wind: 3, wet: 0, mud: 0, lying: 0 };
export const DAYS: Record<string, Omit<MatchElements, 'blows'>> = {
  dry: { sky: 'sun', ...calm }, rain: { sky: 'rain', ...calm, deg: 9, wind: 6, wet: 0.75 }, storm: { sky: 'storm', ...calm, deg: 8, wind: 18, wet: 1 }, mud: { sky: 'cloud', ...calm, deg: 8, mud: 1, wet: 0.3 },
  snow: { sky: 'snow', ...calm, deg: -3, wind: 5, wet: 0.3, mud: 0.1, lying: 0.9 }, wind: { sky: 'cloud', ...calm, wind: 18 }, heat: { sky: 'sun', ...calm, deg: 31 }, 'mud + storm': { sky: 'storm', ...calm, deg: 7, wind: 18, wet: 1, mud: 0.9 }, fog: { sky: 'fog', ...calm, deg: 4, wind: 1, wet: 0.3 },
};
/** two ways to play that the weather should tell apart: quick and short along the grass, or long */
const PASSERS = 'quick v direct', sides = (style?: string): [Partial<Tactics>, Partial<Tactics>] => (style === PASSERS ? [{ ...tacticsFor('balanced'), pass: 0, tempo: 2 }, { ...tacticsFor('balanced'), pass: 2 }] : style ? [tacticsFor(style as PresetId), tacticsFor('balanced')] : [{}, {}]);
type Sums = Record<string, number>;
interface Job { day: string; from: number; to: number; K: Tunables; style?: string }
function run({ day, from, to, K, style }: Job): Sums {
  const s: Sums = {}, add = (k: string, v = 1) => { s[k] = (s[k] ?? 0) + v; };
  for (let i = from; i < to; i++) {
    // the team with the style plays at home and away in turn. The wind comes from everywhere.
    const rng = createRng(`weather/${i}`), t = style && i % 2 ? 1 : 0, [mine, theirs] = sides(style), a = realTeam(rng.stream('a'), 70, mine), b = realTeam(rng.stream('b'), 70, theirs);
    const m = playMatch({ home: t ? b : a, away: t ? a : b, seed: rng.stream('match').int(1, 2 ** 31 - 1), neutral: true, weather: { ...DAYS[day]!, blows: rng.stream('wind').next() * Math.PI * 2 } }, K), d = m.score[t] - m.score[1 - t]!;
    add('n'); add(d > 0 ? 'w' : d ? 'l' : 'd'); add('goals', m.score[0] + m.score[1]); add('xg', m.st[t].xg); add('xga', m.st[1 - t]!.xg);
    for (const x of m.st) { add('shots', x.sh); add('on', x.on); add('pas', x.pas); add('ok', x.ok); }
    add('mine', m.st[t].pas); add('mineOk', m.st[t].ok);
    const men = m.P.filter((p) => p.role !== 'GK' && !p.came); add('energy', men.reduce((q, p) => q + p.cond, 0) / men.length); add('km', men.reduce((q, p) => q + p.km, 0) / men.length / 1000);
    for (const e of m.rec) {
      if (e.action === 'slip') add('slips');
      if (e.action === 'spill') add('spills');
      if (e.action === 'shot' && e.outcome === 'save') add('saves');
      if (e.action === 'set piece') add('pieces');
      if (e.action === 'shot' && e.factors!.kind === 1) add(e.factors!.set ? 'headers' : 'crossHeads');
      if (e.action === 'cross') add('crosses');
      if (e.action === 'pass' && e.factors?.distance) { const long = e.factors.distance > 27 ? 'long' : 'short'; add(long); if (e.outcome === 'complete') add(`${long}Ok`); }
    }
  }
  return s;
}
if (!isMainThread) parentPort!.on('message', (j: Job) => parentPort!.postMessage(run(j)));
else {
  const args = process.argv.slice(2), n = Number(args.find((a) => /^\d+$/.test(a)) ?? 2000), only = args.find((a) => a.startsWith('only='))?.slice(5).split(','), asked = args.find((a) => a.startsWith('styles='))?.slice(7).split(','), K = trial(args.filter((a) => !/^(only|styles)=/.test(a))), days = Object.keys(DAYS).filter((d) => !only || d === 'dry' || only.includes(d)), size = 25;
  const styles = args.some((a) => a.startsWith('styles')) ? [PASSERS, ...Object.keys(PRESETS)].filter((k) => k !== 'balanced' && (asked === undefined || asked.includes(k))) : [undefined], rows = styles.flatMap((style) => days.map((day) => ({ day, style, s: {} as Sums }))), jobs: { row: number; job: Job }[] = [];
  rows.forEach((r, row) => { for (let i = 0; i < n; i += size) jobs.push({ row, job: { day: r.day, style: r.style, from: i, to: Math.min(n, i + size), K } }); });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 2)) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); let row = 0;
    const send = () => { const j = jobs[next++]; if (j) { row = j.row; w.postMessage(j.job); } else { void w.terminate(); done(); } };
    w.on('error', fail); w.on('message', (s: Sums) => { for (const [k, x] of Object.entries(s)) rows[row]!.s[k] = (rows[row]!.s[k] ?? 0) + x; send(); }); send();
  })));
  const v = (s: Sums, k: string, of = 'n', x = 1) => (x * (s[k] ?? 0)) / (s[of] || 1), f = (y: number, d = 1, w = 7) => y.toFixed(d).padStart(w);
  if (styles[0]) {
    console.log('expected goals of each style against a balanced team, per match, and what the weather does to it');
    console.log(`${'style'.padEnd(18)}${days.map((d) => d.padStart(8)).join('')}`);
    for (const st of styles) { const of = rows.filter((r) => r.style === st), edge = (s: Sums) => v(s, 'xg') - v(s, 'xga'), base = edge(of[0]!.s); console.log(`${st!.padEnd(18)}${of.map((r, i) => (i ? `${edge(r.s) - base >= 0 ? '+' : ''}${(edge(r.s) - base).toFixed(2)}` : edge(r.s).toFixed(2)).padStart(8)).join('')}   passes ${of.map((r) => v(r.s, 'mineOk', 'mine', 100).toFixed(0)).join(' ')}`); }
    process.exit(0);
  }
  console.log('             win1  draw  win2 | goals  shots on goal | pass%  short   long  head% cross%| spill% slips | energy   km');
  for (const { day, s } of rows) console.log(`${day.padEnd(11)}${f(v(s, 'w', 'n', 100), 1, 6)}${f(v(s, 'd', 'n', 100), 1, 6)}${f(v(s, 'l', 'n', 100), 1, 6)} |${f(v(s, 'goals'), 2, 6)}${f(v(s, 'shots'))}${f(v(s, 'on'))} |${f(v(s, 'ok', 'pas', 100), 1, 6)}${f(v(s, 'shortOk', 'short', 100))}${f(v(s, 'longOk', 'long', 100))}${f(v(s, 'headers', 'pieces', 100))}${f(v(s, 'crossHeads', 'crosses', 100))} |${f(v(s, 'spills', 'saves', 100))}${f(v(s, 'slips'))} |${f(v(s, 'energy'))}${f(v(s, 'km'), 2)}`);
  let bad = 0; const say = (ok: boolean, text: string) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${text}`); }, of = (d: string) => rows.find((r) => r.day === d)?.s, dry = of('dry')!, slack = 196 * Math.sqrt(0.73 / n) * 1.25; console.log();
  for (const { day, s } of rows) { say(Math.abs(v(s, 'w', 'n', 100) - v(s, 'l', 'n', 100)) < slack, `${day}: neither side is favoured`); /* bad weather may cost or bring more than a season ever moves */ const lo = usual('goals') - 0.5, hi = usual('goals') + 0.4; say(v(s, 'goals') >= lo && v(s, 'goals') <= hi, `${day}: ${v(s, 'goals').toFixed(2)} goals a match, wanted ${lo.toFixed(1)} to ${hi.toFixed(1)}`); }
  const more = (day: string, k: string, base: string, x: number, name: string) => { const s = of(day); if (s) { const now = v(s, k, base), was = v(dry, k, base); say(x > 1 ? now >= was * x : now <= was * x, `${day}: ${name}, ${now.toFixed(3)} against ${was.toFixed(3)}`); } };
  more('rain', 'spills', 'saves', 1.25, 'keepers spill more shots'); more('rain', 'shortOk', 'short', 0.99, 'first touches are harder'); { const s = of('rain'); if (s) say(v(s, 'slips') > 0.5 && v(s, 'slips') < 8, `rain: defenders slip ${v(s, 'slips').toFixed(1)} times a match`); }
  for (const d of ['mud', 'snow']) { more(d, 'energy', 'n', 0.97, 'legs are more tired at the end'); more(d, 'km', 'n', 0.98, 'everyone covers less ground'); }
  more('snow', 'longOk', 'long', 0.95, 'fewer long balls arrive'); more('wind', 'longOk', 'long', 0.95, 'fewer long balls arrive'); more('wind', 'headers', 'pieces', 0.97, 'fewer corners and free kicks find a head'); more('wind', 'crossHeads', 'crosses', 0.97, 'fewer crosses find a head'); more('heat', 'energy', 'n', 0.98, 'legs are more tired at the end');
  { const s = of('fog'); if (s) say(['goals', 'shots', 'pas', 'ok', 'spills', 'long', 'w'].every((k) => s[k] === dry[k]), 'fog changes nothing at all'); }
  console.log(`\n${n} matches in each, ${bad} missed.`);
}
