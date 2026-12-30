/**
 * Finds tactics that win too much, in the real match engine, against AI managers with players exactly as good.
 * npm run finder                    three minutes on most of the cores. The winners land in tactics/found, ready to load in the game
 * npm run finder -- 10              ten minutes: surer, and it finds more
 * npm run finder -- 3 gap=-5        with players 5 points worse than theirs (or better: gap=5)
 * npm run finder -- 3 cores=4       leaves the rest of the computer alone
 * npm run finder -- test=my.tactic.json [600]   how strong is this one? In 600 matches
 * npm run finder -- page            packs all of it into one file that runs in any browser, to give away
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createRng } from '@bl/shared';
import { type Job, NotLegal, type One, ours, playJob, STYLES } from './finder-match.ts';
import { check, find, type Hand } from './finder-run.ts';
import { type Found, fileOf, lineOf, SAYS, type Sum } from './finder-search.ts';
import { instructionsOf, numbers, plainly, share, signed } from './finder-words.ts';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
if (!isMainThread) parentPort!.on('message', (job: Job) => { let r: One[] | undefined; try { r = playJob(job); } catch (e) { if (!(e instanceof NotLegal)) throw e; } parentPort!.postMessage(r); });

const workers: Worker[] = [];
/** a big nursery for young objects: a match makes a great many, and cleaning up is a seventh of its time */
export const hands = (n: number): Hand[] => Array.from({ length: n }, () => { const w = new Worker(new URL(import.meta.url), { resourceLimits: { maxYoungGenerationSizeMb: 64 } }); workers.push(w); return (job) => new Promise((yes, no) => { w.once('error', no); w.once('message', (r: One[] | undefined) => { w.off('error', no); yes(r); }); w.postMessage(job); }); });
const about = (s: Sum) => { const x = numbers(s); return `${x.points.toFixed(2)} ±${(1.96 * x.pointsSe).toFixed(2)} points a match (${x.season} over 38), won ${share(s, 'w')} drew ${share(s, 'd')} lost ${share(s, 'l')}, goals ${x.scored.toFixed(2)}:${x.conceded.toFixed(2)}, chances ${x.made.toFixed(2)}:${x.allowed.toFixed(2)} xG, energy left ${x.energy.toFixed(0)}, ${s.n} matches`; };
const against = (s: Sum) => STYLES.map((k, i) => `${k} ${signed(s.by[i]![1] / Math.max(1, s.by[i]![0]))}`).join(', ');

export function report(f: Found): string {
  const out = [`${f.matches} matches with ${f.tactics} tactics in ${Math.round(f.seconds)} seconds.`, `For comparison, AI managers with players 8 points better: ${about(f.better)}`, ''];
  f.winners.forEach((w, i) => out.push(`${i + 1}. ${w.name}: ${w.verdict}. Like having players ${Math.abs(w.worth).toFixed(1)} ±${(1.96 * w.worthSe).toFixed(1)} points ${w.worth < 0 ? 'worse' : 'better'}`, `   ${about(w.proof)}`, `   Goals a match better or worse than each style: ${against(w.proof)}`, ''));
  if (f.parts.length) out.push('What does it: put back to normal in the best one, it loses this many goals a match', ...f.parts.map((p) => `   ${signed(-p.loss)} ±${(1.96 * p.se).toFixed(2)}  ${plainly(p.what)}`), '');
  out.push(f.rewards.length ? 'What the engine rewards and punishes, over every tactic tried (goals a match, the surest ones)' : 'Too few matches to say what the engine rewards in general. Give it more time.', ...f.rewards.map((r) => `   ${signed(r.v)} ±${(1.96 * r.se).toFixed(2)}  ${plainly(r.name)}`));
  return out.join('\n');
}

if (isMainThread && process.argv[1]?.endsWith('finder.ts')) {
  const words = process.argv.slice(2), said = (k: string) => words.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1), number = Number(words.find((a) => /^[\d.]+$/.test(a)) ?? NaN), gap = Number(said('gap') ?? 0), cores = Math.max(1, Number(said('cores') ?? Math.max(1, availableParallelism() - 2)));
  if (![gap, cores].every(Number.isFinite)) throw new Error('gap and cores must be numbers');
  if (words.includes('page')) { const { pack } = await import('./finder-page.ts'); console.log(await pack(said('to') ?? resolve(ROOT, '..', 'Tactic Finder.html'))); process.exit(0); }
  const file = said('test'), team = hands(cores), line = (t: string) => { if (process.stdout.isTTY) process.stdout.write(`\r\x1b[K${t.slice(0, (process.stdout.columns ?? 100) - 1)}`); };
  if (file) {
    const text = readFileSync(file, 'utf8');
    try { ours(createRng('look'), text, 70); } catch (e) { console.log(`The game does not accept ${basename(file)}: ${(e as Error).message}`); process.exit(1); }
    const c = await check(team, text, Number.isFinite(number) ? number : 600, gap, (p) => line(`${Math.round(p * 100)}%`)); line('');
    if (!c) throw new Error('The game refused it halfway');
    console.log(`${basename(file)}: ${c.verdict}. Like having players ${Math.abs(c.worth).toFixed(1)} ±${(1.96 * c.worthSe).toFixed(1)} points ${c.worth < 0 ? 'worse' : 'better'}\n   ${about(c.sum)}\n   Goals a match better or worse than each style: ${against(c.sum)}`);
  } else {
    const minutes = Number.isFinite(number) ? number : 3;
    console.log(`Looking for ${minutes} minutes on ${cores} cores.`);
    let was = '';
    const f = await find(team, { seconds: minutes * 60, gap, seed: 0, rng: createRng(said('seed') ?? String(Date.now())) }, undefined, (s, d) => { const top = s.leaders(1)[0]; line(`${Math.round(d * 100)}%  ${SAYS[s.phase]}  ${s.matches} matches, ${s.tactics} tactics${top ? `, best so far ${signed(top.v)} goals a match` : ''}`); if (!process.stdout.isTTY && s.phase !== was) { was = s.phase; console.log(`${SAYS[s.phase]} (${s.matches} matches)`); } });
    line('');
    const d = new Date(), two = (n: number) => String(n).padStart(2, '0'), folder = `tactics/found/${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}`, to = resolve(ROOT, folder), text = report(f); mkdirSync(to, { recursive: true });
    f.winners.forEach((w, i) => writeFileSync(resolve(to, `${i + 1}-${w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.tactic.json`), `${JSON.stringify(JSON.parse(fileOf(w.file, w.name, `Tactic finder: ${w.verdict}, ${numbers(w.proof).points.toFixed(2)} points a match in ${w.proof.n} matches against equal players.`)), null, 2)}\n`));
    writeFileSync(resolve(to, 'report.txt'), `${text}\n\n${f.winners.map((w) => `${w.name}\n${w.file.players.map((p) => `  ${p.slot} ${lineOf(p)}`).join('\n')}\n  ${instructionsOf(w.file).join(', ')}`).join('\n\n')}\n`);
    console.log(`${text}\n\nThe tactics are in ${folder}. Load them in the game: Team, Plan, Load a file.`);
  }
  for (const w of workers) void w.terminate();
}
