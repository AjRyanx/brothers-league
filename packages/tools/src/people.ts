/** Every playstyle in every role it can have: are they different men, does none of them stand somewhere else, and is none simply better? npm run people -- [matches] [position] [setting=value]. 16 matches (about a minute) are enough to tell them apart; ask for more to compare what they bring. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createMatch, habitsOf, NEUTRAL, type RoleId, rolesFor, slotsOf, STRIKES, stylesFor, type Tunables } from '@bl/engine';
import { createRng, type Playstyle, type Position } from '@bl/shared';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

type Box = { pos: Position; role: RoleId; style?: Playstyle };
/** what he does in one match, each number for itself */
type Match = Record<string, number>;
const FORM = { ST: '4-4-2', RW: '4-3-3' } as Partial<Record<Position, '4-4-2' | '4-3-3'>>;
/** a full-back shows what he is when his manager lets him join in */
/** a wide man shows it on the side where his good foot is the inside one, as the cutter needs it, and on both wings */
const BOTH: Partial<Record<Position, Position>> = { RM: 'LM', RW: 'LW' };
const FAR = { RB: 2 } as Partial<Record<Position, 0 | 1 | 2 | 3>>;
function watch(b: Box, n: number, K: Tunables): Match[] {
  const form = FORM[b.pos] ?? '4-4-2', out: Match[] = [];
  for (let i = 0; i < n; i++) {
    const home = realTeam(createRng(`people/${i}/a`), 70, { form }), away = realTeam(createRng(`people/${i}/b`), 70, { form }), roles = [...(home.tac.roles ?? [])], who = new Set<number>(), o: Match = {}, add = (k: string, v = 1) => { o[k] = (o[k] ?? 0) + v; };
    const places = slotsOf(form), far = [...(home.tac.far ?? new Array(11).fill(undefined))];
    home.xi.forEach((p, slot) => { if (places[slot] === b.pos || places[slot] === BOTH[b.pos]) { who.add(slot); if (FAR[b.pos] !== undefined) far[slot] = FAR[b.pos]; roles[slot] = b.role; Object.assign(p, { traits: [], style: b.style, ...(BOTH[b.pos] && { weak: 3, foot: places[slot] === b.pos ? 'left' : 'right' }) }); } }); home.tac = { ...home.tac, roles, ...(FAR[b.pos] !== undefined && { far }) };
    const m = createMatch({ home, away, seed: 7919 * (i + 1), neutral: true }, K), last: unknown[] = [], was: number[] = []; let rec = 0, tick = 0;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); continue; }
      for (const s of BOTH[b.pos] ? who : []) { const p = m.P[s]!, o_ = m.ball.own; if (p.off) continue; if (p.run > (was[s] ?? 0) + 0.5) add('runs'); was[s] = p.run; if (o_ > 10 && Math.hypot(p.x - m.ball.x, p.y - m.ball.y) < 3) add('closes', 0.25); if (o_ === s) add('on the ball', 0.25); }
      for (const s of who) { const g = m.going[s]; if (g && g !== last[s]) add(`run ${g}`); last[s] = g; }
      if (++tick % 4 === 0 && !m.stopped() && m.ball.own >= 0 && m.ball.own < 11 && m.ball.x > 50) for (const s of who) if (!m.P[s]!.off) { add('height', m.P[s]!.x); add('seen'); }
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!; if (e.team === 0 && e.action === 'shot') add('team xg', e.q!); if (e.team !== 0 || !m.team(0).some((p) => who.has(p.slot) && p.num === e.who)) continue;
        if (e.action === 'pass' || e.action === 'dribble' || e.action === 'tackle' || e.action === 'cross') add(e.action); if (e.action === 'run') add('past'); if (e.action === 'pass' && Math.abs(e.to![1] - 34) < Math.abs(e.from![1] - 34) - 4) add('inside'); if (e.action === 'cross' && e.from![0] < 78) add('early'); if (e.factors?.holds) add('held'); const x = e.factors ?? {}; if (e.action === 'pass' && x.through) add('through'); if (e.action === 'dribble') { if (x.stand) add('stands'); if (x.inside === 1 || x.move === 2) add('cuts in'); if (x.move === 1) add('knocks'); if (x.move !== undefined) add('duels'); if (x.line) add('line'); }
        if (e.action === 'shot') { add('shots'); add('xg', e.q!); if (e.outcome === 'goal') add('goals'); if (e.factors!.distance! > 17) add('far shots'); add(e.factors!.kind === 1 ? 'header' : STRIKES[e.factors!.strike ?? 0]!); }
      }
    }
    o.height = (o.height ?? 0) / (o.seen || 1); delete o.seen; out.push(o);
  }
  return out;
}
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
/** the same matches with one man and with the other: how sure is it that they differ, and by how much */
function apart(a: Match[], b: Match[], k: string): { sure: number; by: number } { const d = a.map((m, i) => (m[k] ?? 0) - (b[i]![k] ?? 0)), by = mean(d), sd = Math.sqrt(mean(d.map((v) => (v - by) ** 2)) / d.length); return { sure: Math.abs(by) / (sd || 1), by }; }
if (!isMainThread && workerData?.people) parentPort!.on('message', ({ at, box, n, K }: { at: number; box: Box; n: number; K: Tunables }) => parentPort!.postMessage({ at, o: watch(box, n, K) }));
else if (import.meta.main) {
  const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 16), K = trial(process.argv.slice(2).filter((a) => a.includes('='))), wrong: string[] = [], only = process.argv.slice(2).filter((a) => /^[A-Z]{2,3}$/.test(a));
  // nobody but the manager moves a man: the place of every role is the same with every playstyle
  const boxes: Box[] = (['GK', 'CB', 'RB', 'DM', 'CM', 'AM', 'RM', 'RW', 'ST'] as Position[]).flatMap((pos) => { const styles = stylesFor(pos); if (only.length && !only.includes(pos)) return []; return styles.length ? rolesFor(pos, true).flatMap((role): Box[] => [{ pos, role }, ...styles.map((style) => ({ pos, role, style }))]) : []; });
  for (const b of boxes) for (const k of ['push', 'hold', 'drop', 'wide', 'late', 'across'] as const) if (habitsOf(b.role, [], b.style, b.pos)[k] !== habitsOf(b.role)[k]) wrong.push(`${b.role} + ${b.style}: stands somewhere else (${k}, usually ${NEUTRAL[k]})`);
  const all: Match[][] = [], left = boxes.map((box, at) => ({ at, box, n, K }));
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism() - 3) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { people: true } }), next = () => { const j = left.shift(); if (j) w.postMessage(j); else { void w.terminate(); done(); } };
    w.on('error', fail); w.on('message', (r: { at: number; o: Match[] }) => { all[r.at] = r.o; next(); }); next();
  })));
  const keys = [...new Set(all.flat().flatMap((m) => Object.keys(m)))].filter((k) => k !== 'goals' && k !== 'xg' && k !== 'team xg'), show = ['goals', 'xg', 'shots', 'far shots', 'pass', 'held', 'dribble', 'tackle', 'height', 'past', 'cross', 'early', 'inside', 'run short', 'run line', 'run channel', 'run spot'].concat(boxes.some((b) => BOTH[b.pos]) ? ['duels', 'stands', 'knocks', 'cuts in', 'line', 'through', 'runs', 'closes', 'on the ball', 'team xg'] : []), v = (i: number, k: string) => mean(all[i]!.map((m) => m[k] ?? 0));
  console.log(''.padEnd(38), show.map((k) => k.replace('run ', '').padStart(9)).join(''));
  boxes.forEach((b, i) => console.log(`${b.role}${b.style ? ` + ${b.style}` : ''}`.padEnd(38), show.map((k) => v(i, k).toFixed(k === 'xg' || k === 'goals' || k === 'team xg' ? 2 : 1).padStart(9)).join('')));
  let closest = { sure: Infinity, name: '' };
  boxes.forEach((a, i) => boxes.forEach((b, j) => {
    if (j <= i || a.pos !== b.pos || a.role !== b.role) return;
    const best = keys.map((k) => ({ k, ...apart(all[i]!, all[j]!, k) })).sort((x, y) => y.sure - x.sure)[0]!, name = `${a.role}: ${a.style ?? 'none'} and ${b.style ?? 'none'}`;
    if (best.sure < closest.sure) closest = { sure: best.sure, name: `${name} (${best.k} ${best.by.toFixed(1)})` };
    if (best.sure < 4) wrong.push(`${name} play the same`);
  }));
  // better than having none, by what it brings: chances, not luck. One wide man shoots and the other sets up, so for them it is what the team has.
  boxes.forEach((b, i) => { if (!b.style) return; const none = boxes.findIndex((x) => x.role === b.role && !x.style), k = BOTH[b.pos] ? 'team xg' : 'xg', x = apart(all[i]!, all[none]!, k); if (x.sure > 3 && Math.abs(x.by) > 0.25 * v(none, k)) wrong.push(`${b.role} + ${b.style}: ${x.by > 0 ? 'clearly better' : 'clearly worse'} in front of goal (xG ${v(i, k).toFixed(2)} against ${v(none, k).toFixed(2)})`); });
  console.log(`\nmost alike: ${closest.name}, ${closest.sure.toFixed(1)} times the noise`); console.log(wrong.length ? `\nWRONG\n${wrong.join('\n')}` : '\nok: every one is somebody else, stands where his role says, and none is simply better'); process.exitCode = wrong.length ? 1 : 0;
}
