/**
 * Balances the match by itself: plays whole seasons, learns which number moves what, tries small changes together and keeps what brings the leagues closer to the Premier League
 * (`premier.ts`) without spoiling what a tactic does. It never changes the game: it writes a report, and `use` puts the numbers in.
 * npm run balance                 until you stop it with Ctrl+C. Start it again and it carries on
 * npm run balance -- until=07:30  or hours=8: ready by then, the proof and the report included
 * npm run balance -- quick        a few short leagues, only to see that everything works
 * npm run balance -- report       the last report again
 * npm run balance -- use          writes the numbers it found into tunables.ts
 * npm run balance -- new          forgets the last run and starts from the numbers in the game
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, setPriority } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { TUNED, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { averages, better, type Goal, goalsFrom, isRight, knobs, learn, measured, type Pair, propose, right, scoreOf, tidy, type Values, writeIn } from './balance-sums.ts';
import { type Job, oneSeason, type Report } from './one-season.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url)), words = process.argv.slice(2), said = (k: string) => words.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1);
interface Plan { quick: boolean; code: string; from: Values; begun: string }
/** Runs in the project: takes a copy of the code, so that nobody's work on the game during the night gets into it, and starts the copy */
async function start(): Promise<void> {
  const root = resolve(HERE, '../../..'), quick = words.includes('quick'), dir = join(root, 'balance', quick ? 'quick' : 'run'), plan = join(dir, 'plan.json'), tunables = join(root, 'packages/engine/src/match/tunables.ts');
  const wrong = words.filter((w) => !['quick', 'report', 'use', 'new'].includes(w) && !/^(hours|until)=/.test(w)); if (wrong.length) { console.log(`I do not know "${wrong[0]}". Look at the top of packages/tools/src/balance.ts.`); process.exitCode = 1; return; }
  if (words.includes('report')) { console.log(existsSync(join(dir, 'report.md')) ? readFileSync(join(dir, 'report.md'), 'utf8') : 'There is no report yet.'); return; }
  if (words.includes('use')) {
    const file = join(dir, 'best.json'); if (!existsSync(file)) { console.log('Nothing to put in: it has not found anything better yet.'); return; }
    const { from, to } = JSON.parse(readFileSync(file, 'utf8')) as { from: Values; to: Values }, r = writeIn(readFileSync(tunables, 'utf8'), from, to);
    if (r.not.length) { console.log(`I changed nothing. These numbers are no longer what they were when the balancing began: ${r.not.join(', ')}. Run it again on the game as it is now.`); process.exitCode = 1; return; }
    copyFileSync(tunables, join(dir, 'tunables-before.ts')); writeFileSync(tunables, r.text); console.log(`${r.done.length} numbers changed in tunables.ts. The old file is ${join(dir, 'tunables-before.ts')}.`); return;
  }
  const code = hashOf(root), old = existsSync(plan) ? (JSON.parse(readFileSync(plan, 'utf8')) as Plan) : undefined;
  if (!old || old.code !== code || words.includes('new')) {
    // an older run is put aside, never thrown away
    if (existsSync(dir)) { renameSync(dir, `${dir}-${new Date().toISOString().replace(/[:.]/g, '-')}`); if (old && !quick) console.log('The game has changed since the last run (or you asked for a new one). I start again from its present numbers.'); }
    for (const p of ['engine', 'shared', 'tools']) { mkdirSync(join(dir, 'code/packages', p), { recursive: true }); cpSync(join(root, 'packages', p, 'src'), join(dir, 'code/packages', p, 'src'), { recursive: true }); copyFileSync(join(root, 'packages', p, 'package.json'), join(dir, 'code/packages', p, 'package.json')); }
    mkdirSync(join(dir, 'code/node_modules/@bl'), { recursive: true }); for (const p of ['engine', 'shared', 'tools']) symlinkSync(`../../packages/${p}`, join(dir, 'code/node_modules/@bl', p)); writeFileSync(join(dir, 'code/package.json'), '{ "type": "module" }');
    writeFileSync(plan, JSON.stringify({ quick, code, from: Object.fromEntries(Object.entries(TUNED).filter(([, v]) => typeof v === 'number')) as Values, begun: new Date().toISOString() } satisfies Plan));
  } else { cpSync(join(root, 'packages/tools/src'), join(dir, 'code/packages/tools/src'), { recursive: true }); console.log('I carry on where I stopped.'); }
  const child = spawn(process.execPath, [join(dir, 'code/packages/tools/src/balance.ts'), ...words], { stdio: 'inherit', env: { ...process.env, BL_BALANCE: dir } });
  // Ctrl+C reaches the child too, and that one tidies up
  process.on('SIGINT', () => undefined); process.on('SIGTERM', () => child.kill('SIGTERM'));
  process.exitCode = await new Promise<number>((done) => child.on('exit', (c) => done(c ?? 1)));
}
function hashOf(root: string): string {
  const h = createHash('sha256'), files = ['engine', 'shared'].flatMap((p) => (readdirSync(join(root, 'packages', p, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => join(root, 'packages', p, 'src', f)));
  for (const f of files.sort()) h.update(f.slice(root.length)).update(readFileSync(f)); return h.digest('hex');
}

/** Time is up, or Ctrl+C */
class Stop extends Error {}
async function work(dir: string): Promise<void> {
  const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8')) as Plan, { quick, from } = plan, size = quick ? { base: 2, pairs: 6, trial: 2, proof: 2, effects: 2, rounds: 2, turns: 1 } : { base: 12, pairs: 72, trial: 20, proof: 30, effects: 50, rounds: undefined, turns: 99 };
  const say = (t: string) => { const l = `${new Date().toTimeString().slice(0, 5)}  ${t}`; console.log(l); appendFileSync(join(dir, 'log.txt'), `${l}\n`); };
  const list = knobs(from), cores = Math.max(1, availableParallelism() - 1), end = said('hours') ? Date.now() + Number(said('hours')) * 3.6e6 : said('until') ? clock(said('until')!) : Infinity;
  if (Number.isNaN(end)) { console.log('Say it like this: hours=8 or until=07:30'); process.exitCode = 1; return; }
  // the Mac stays awake as long as this runs. With the lid shut it sleeps all the same.
  if (process.platform === 'darwin') spawn('caffeinate', ['-i', '-s', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => undefined).unref();
  setPriority(10);

  // every season that was played is kept, so that a stop costs nothing but the seasons being played just then
  const file = join(dir, 'seasons.jsonl'), kept = new Map<string, Report | null>(); let half = false;
  if (existsSync(file)) for (const l of readFileSync(file, 'utf8').split('\n')) if (l) try { const x = JSON.parse(l) as { k: string; r: Report | null }; kept.set(x.k, x.r); } catch { half = true; }
  if (half) appendFileSync(file, '\n');
  const all = (v: Values) => ({ ...TUNED, ...v }) as Tunables, keyOf = (v: Values, j: Job) => `${createHash('sha256').update(JSON.stringify(list.map((k) => v[k.key]))).digest('hex').slice(0, 16)}/${j.world}/${j.division}`;
  let stopped = false, pace = 0, played = 0; const live = new Set<Worker>(), helpers = new Set<ReturnType<typeof spawn>>(), cancel = new Set<() => void>();
  const halt = () => { stopped = true; for (const c of [...cancel]) c(); for (const h of helpers) h.kill(); };
  process.on('SIGINT', () => { if (stopped) process.exit(1); say('Stopping. What was played is kept.'); halt(); }); process.on('SIGTERM', halt);

  /** Plays these seasons, or takes them from the file. A crash or a match that never ends gives null. */
  async function seasons(what: string, jobs: { v: Values; j: Job }[], till = Infinity): Promise<(Report | null)[]> {
    const todo = [...new Map(jobs.filter((x) => !kept.has(keyOf(x.v, x.j))).map((x) => [keyOf(x.v, x.j), x])).entries()], begun = Date.now(); let next = 0, done = 0, told = Date.now(), over = false;
    if (todo.length) say(`${what}: ${todo.length} seasons`);
    if (todo.length && stopped) throw new Stop();
    const timer = Number.isFinite(till) ? setTimeout(() => { over = true; for (const c of [...cancel]) c(); }, Math.max(0, Math.min(till - Date.now(), 2 ** 31 - 1))) : undefined;
    await Promise.all(Array.from({ length: Math.min(cores, todo.length) }, async () => {
      let w: Worker | undefined, used = 0;
      while (next < todo.length && !stopped && !over) {
        const [k, x] = todo[next++]!, at = Date.now(); if (!w || used++ > 12) { if (w) { live.delete(w); await w.terminate(); } w = new Worker(new URL(import.meta.url)); live.add(w); w.on('error', () => undefined); used = 0; } const me: Worker = w;
        const r = await new Promise<Report | null | undefined>((ok) => {
          const got = (m: Report) => end_(m), broke = (e: unknown) => { say(`A season broke: ${String(e).slice(0, 160)}`); end_(null); }, gone = () => end_(null), long = setTimeout(() => { say('A season took more than 45 minutes. I leave it out.'); end_(null); }, 45 * 60e3);
          // only my own listeners: Node keeps some of its own on a worker, and without them it falls silent
          const end_ = (v: Report | null | undefined) => { clearTimeout(long); me.off('message', got).off('error', broke).off('exit', gone); cancel.delete(drop); ok(v); }, drop = () => end_(undefined);
          cancel.add(drop); me.on('message', got).on('error', broke).on('exit', gone); me.postMessage({ job: x.j, K: all(x.v) });
        });
        if (!r) { live.delete(me); void me.terminate(); w = undefined; } if (r === undefined) break;
        kept.set(k, r); appendFileSync(file, `${JSON.stringify({ k, r })}\n`); done++; played++; pace = pace ? pace * 0.9 + (Date.now() - at) * 0.1 : Date.now() - at;
        if (Date.now() - told > 600e3) { told = Date.now(); say(`   ${done} of ${todo.length}, about ${Math.ceil((((Date.now() - begun) / done) * (todo.length - done)) / 60e3)} minutes to go`); }
      }
      if (w) { live.delete(w); await w.terminate(); }
    })); clearTimeout(timer);
    if (jobs.some((x) => !kept.has(keyOf(x.v, x.j)))) throw new Stop();
    return jobs.map((x) => kept.get(keyOf(x.v, x.j))!);
  }
  const leagues = (first: number, n: number): Job[] => Array.from({ length: n }, (_, i) => ({ world: first + (i >> 1), division: i % 2 ? 2 : 1, ...(size.rounds && { rounds: size.rounds }) }));
  /** the pairs of leagues that both sides finished */
  const both = (a: (Report | null)[], b: (Report | null)[]): [Report[], Report[]] => { const ok = a.flatMap((x, i) => (x && b[i] && !x.problems.length && !b[i]!.problems.length ? [i] : [])); return [ok.map((i) => a[i]!), ok.map((i) => b[i]!)]; };

  /** What every tactic does with these numbers, by `effects.ts`: the ones that no longer do what they promise, and the best and the worst style */
  const fx = join(dir, 'effects.json'), seen: Record<string, { bad: string[]; /** how much each does */ does: Record<string, number>; styles?: [number, number] }> = existsSync(fx) ? JSON.parse(readFileSync(fx, 'utf8')) : {};
  async function effects(v: Values, n: number, till: number, only: string[] = []): Promise<(typeof seen)[string]> {
    const k = `${keyOf(v, { world: 0, division: 1 })}/${n}/${only.join('|')}`; if (seen[k]) return seen[k]!; if (stopped || Date.now() > till) throw new Stop();
    const text = await new Promise<string>((ok, no) => {
      const c = spawn(process.execPath, [join(HERE, 'effects.ts'), String(n), only.map((s) => `^${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).join('|'), ...list.map((q) => `${q.key}=${v[q.key]}`)], { stdio: ['ignore', 'pipe', 'inherit'] }); let t = ''; helpers.add(c);
      const timer = Number.isFinite(till) ? setTimeout(() => c.kill(), Math.min(till - Date.now(), 2 ** 31 - 1)) : undefined; c.stdout!.on('data', (d) => { t += d; }); c.on('exit', (code, sig) => { clearTimeout(timer); helpers.delete(c); if (sig || stopped) no(new Stop()); else ok(t); });
    });
    const rows = [...text.matchAll(/^(ok  |MISS) (.+?)\s+(-?[\d.]+) ->\s+(-?[\d.]+)/gm)], s = text.match(/averages ([\d.]+) to ([\d.]+)/); if (!rows.length) throw new Error(`effects.ts said nothing useful: ${text.slice(0, 300)}`);
    seen[k] = { bad: rows.filter((r) => r[1] === 'MISS').map((r) => r[2]!), does: Object.fromEntries(rows.map((r) => [r[2]!, Number(r[4]) - Number(r[3])])), ...(s && { styles: [Number(s[1]), Number(s[2])] as [number, number] }) }; writeFileSync(fx, JSON.stringify(seen)); return seen[k]!;
  }
  /** Which tactics the change would spoil: they do less than half of what they do today. A few matches can say so by luck, so those are played again, four times as often, with both. */
  async function spoiled(old: Values, to: Values, till: number): Promise<string[]> {
    say('Does every tactic still do what it promises?');
    const few = quick ? ['line: height', 'tempo: passes a minute', 'width: metres', 'passing: length'] : [], a = await effects(old, size.effects, till, few), b = await effects(to, size.effects, till, few), lost = b.bad.filter((x) => !a.bad.includes(x)), out: string[] = [];
    if (lost.length) { const p = await effects(old, size.effects * 4, till, lost), q = await effects(to, size.effects * 4, till, lost); out.push(...lost.filter((x) => p.does[x]! > 0 && !(q.does[x]! >= p.does[x]! / 2))); }
    if (a.styles && b.styles && !quick) { const gap = (s: [number, number]) => Math.max(1 - s[0], s[1] - 1.8, 0); if (gap(b.styles) > gap(a.styles) + 0.1) out.push(`the five styles (${b.styles[0]} to ${b.styles[1]} points a match, 1.00 to 1.80 wanted)`); }
    return out;
  }

  let best: Values = { ...from }, goals: Goal[] = [], today: number[] = [], finished = false; const story: string[] = [], pairs: Pair[] = []; let guess: { goal: Goal; v: number }[] = [];
  const proofTime = () => (pace ? (2 * size.proof * pace) / cores + pace : 0) * 1.15, until = () => end - proofTime();
  try {
    say(`${list.length} numbers may move. ${cores} seasons at a time.${Number.isFinite(end) ? ` Ready by ${new Date(end).toTimeString().slice(0, 5)}.` : ' Stop me with Ctrl+C.'}`);
    const now = (await seasons('The game as it is', leagues(1000, size.base).map((j) => ({ v: from, j })), until())).filter((r): r is Report => !!r); goals = goalsFrom(now); today = averages(goals, now);
    say(`Today ${right(goals, today)} of ${goals.length} numbers are right, score ${scoreOf(goals, today).toFixed(2)} (0 is perfect)`);
    let reach = 2;
    for (let turn = 0; turn < size.turns && reach > 0.3; turn++) {
      const rng = createRng(`balance/${turn}`), jobs: { v: Values; j: Job }[] = [], z: number[][] = [];
      // the same leagues twice, every number moved up or down at random, and then the other way round
      leagues(10_000 + turn * 1000, size.pairs).forEach((j) => {
        const up: Values = { ...best }, down: Values = { ...best }; z.push(list.map((k) => { const s = rng.next() < 0.5 ? -1 : 1, at = (d: number) => tidy(Math.max(k.lo, Math.min(k.hi, best[k.key]! + d * k.step))); up[k.key] = at(s); down[k.key] = at(-s); return (up[k.key]! - down[k.key]!) / k.step; })); jobs.push({ v: up, j }, { v: down, j });
      });
      const rs = await seasons(`Round ${turn + 1}, learning what each number does`, jobs, until()), fine: Report[] = [];
      z.forEach((d, i) => { const a = rs[2 * i], b = rs[2 * i + 1]; if (!a || !b) return; fine.push(a, b); const y = measured(goals, b); pairs.push({ z: d, d: measured(goals, a).map((v, g) => v - y[g]!) }); });
      const here = averages(goals, fine), effect = learn(pairs, list.length, goals.length, quick), room = list.map((k) => [(k.lo - best[k.key]!) / k.step, (k.hi - best[k.key]!) / k.step] as const), step = propose(goals, here, effect, room, reach);
      const to = (part: number): Values => ({ ...best, ...Object.fromEntries(list.flatMap((k, i) => (Math.abs(step[i]! * part) < 0.1 ? [] : [[k.key, tidy(best[k.key]! + step[i]! * part * k.step)]]))) }), tries = [to(1), to(0.5)], field = leagues(500_000 + turn * 1000, size.trial);
      if (list.every((k) => tries[0]![k.key] === best[k.key])) { reach /= 2; story.push(`Round ${turn + 1}: no change looked worth trying.`); say(story.at(-1)!); continue; }
      guess = goals.map((goal, g) => ({ goal, v: here[g]! + step.reduce((a, s, i) => a + s * effect[g]![i]!, 0) }));
      const got = await seasons(`Round ${turn + 1}, trying ${list.filter((k) => tries[0]![k.key] !== best[k.key]).length} changes together, whole and half`, [best, ...tries].flatMap((v) => field.map((j) => ({ v, j }))), until()), cut = (i: number) => got.slice(i * field.length, (i + 1) * field.length);
      const gains = tries.map((v, i) => { const [a, b] = both(cut(0), cut(i + 1)); return { v, broke: a.length < field.length * 0.9, ...better(goals, a, b, () => rng.next()) }; }).sort((a, b) => b.by - a.by); let took = false;
      for (const g of gains) {
        if (g.broke || (g.by <= g.luck && !quick)) continue;
        const bad = await spoiled(best, g.v, until()); if (bad.length) { story.push(`Round ${turn + 1}: a change that brought the numbers closer was turned down, because it spoiled ${bad.join(', ')}.`); say(story.at(-1)!); continue; }
        best = g.v; took = true; story.push(`Round ${turn + 1}: kept. The score fell by ${g.by.toFixed(2)} (luck alone: about ${g.luck.toFixed(2)}).`); say(story.at(-1)!); writeFileSync(join(dir, 'best.json'), JSON.stringify({ from, to: best, proven: false }, null, 1)); break;
      }
      if (!took) { reach /= 2; story.push(`Round ${turn + 1}: nothing kept. Smaller steps from here.`); say(story.at(-1)!); }
    }
    finished = true; say('Smaller steps bring nothing more. The rest is not in these numbers.');
  } catch (e) { if (!(e instanceof Stop)) throw e; }
  if (!goals.length) { say('Not even the first seasons are ready. Start it again and it carries on.'); return; }

  const changed = list.filter((k) => best[k.key] !== from[k.key]); let proof: [Report[], Report[]] | undefined, luck = 0, by = 0;
  if (changed.length && !stopped) try {
    const f = leagues(900_000, size.proof), r = await seasons('The proof: old and new numbers in leagues it has never seen', [from, best].flatMap((v) => f.map((j) => ({ v, j }))), end + 20 * 60e3); proof = both(r.slice(0, f.length), r.slice(f.length));
    const rng = createRng('balance/proof'); ({ by, luck } = better(goals, ...proof, () => rng.next()));
  } catch (e) { if (!(e instanceof Stop)) throw e; }
  const sure = !!proof && by > 2 * luck; if (changed.length) writeFileSync(join(dir, 'best.json'), JSON.stringify({ from, to: best, proven: sure }, null, 1));

  // the report, in words
  const [was, is] = proof ? [averages(goals, proof[0]), averages(goals, proof[1])] : [today, undefined], n = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)), out: string[] = [`# Balance, ${new Date().toLocaleString('en-GB')}`, ''];
  if (quick) out.push('**This was only a quick try with a few short leagues. The numbers mean nothing.**', '');
  if (!changed.length) out.push(`It has not kept any change yet. ${right(goals, today)} of ${goals.length} numbers are right today.`);
  else if (!proof) out.push(`${changed.length} numbers would change, but the proof in new leagues is not done. Start it again to finish it.`);
  else out.push(`${sure ? 'The new numbers are better, also in leagues it had never seen.' : 'In new leagues the gain could be luck. Better let it run longer before you use it.'} Right before: ${right(goals, was)} of ${goals.length}. Right now: ${right(goals, is!)}. Score ${scoreOf(goals, was).toFixed(2)} to ${scoreOf(goals, is!).toFixed(2)} (0 is perfect).`);
  out.push('', finished ? 'It is finished: smaller steps bring nothing more.' : 'It is not finished. Start it again and it carries on.', '', '| | wanted | before |' + (is ? ' new |' : '') + ' |', '|---|---|---|' + (is ? '---|' : '') + '---|');
  goals.forEach((g, i) => { const v = is ?? was; out.push(`| ${g.name}, division ${g.division} | ${n(g.want - g.slack)} to ${n(g.want + g.slack)}${g.keep ? ' (as it was)' : ''} | ${n(was[i]!)} |${is ? ` ${n(is[i]!)} |` : ''} ${isRight(g, v[i]!) ? 'right' : is && isRight(g, was[i]!) ? '**was right**' : 'off'} |`); });
  if (changed.length) { out.push('', '## What would change', '', '| number | what it is | now | new |', '|---|---|---|---|'); for (const k of changed) out.push(`| ${k.key} | ${k.what} | ${from[k.key]} | ${best[k.key]} |`); }
  if (is) { const left = goals.filter((g, i) => !isRight(g, is[i]!) && !g.keep), edge = list.filter((k) => best[k.key]! <= k.lo * 1.03 || best[k.key]! >= k.hi * 0.97); if (left.length) out.push('', '## Still off', '', `These numbers cannot repair, or not yet. If they stay here when it is finished, the fault is in what the men decide: ${left.map((g) => `${g.name} (division ${g.division})`).join(', ')}.`); if (edge.length) out.push('', `As far as they may go: ${edge.map((k) => k.key).join(', ')}.`); }
  else if (guess.length) out.push('', `Expected after the last try: ${guess.filter((x) => isRight(x.goal, x.v)).length} of ${goals.length} right.`);
  if (story.length) out.push('', '## What it did', '', ...story.map((s) => `- ${s}`)); out.push('', `${kept.size} seasons so far, ${played} of them this time.`, ''); if (changed.length && sure) out.push('Put the numbers in the game: `npm run balance -- use`', '');
  writeFileSync(join(dir, 'report.md'), out.join('\n')); say(`Report: ${join(dir, 'report.md')}`); console.log(`\n${out.slice(2, 5).filter(Boolean).join('\n')}`);
}
/** The next time it is this late */
function clock(t: string): number { const [h, m] = t.split(':').map(Number); if (!(h! >= 0 && h! < 24) || Number.isNaN(m)) return Number.NaN; const d = new Date(); d.setHours(h!, m ?? 0, 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); return d.getTime(); }

// last, because it needs everything above
if (!isMainThread) parentPort!.on('message', ({ job, K }: { job: Job; K: Tunables }) => parentPort!.postMessage(oneSeason(job, K)));
else await (process.env.BL_BALANCE ? work(process.env.BL_BALANCE) : start());
