/**
 * Does the same player really look different in different clubs? Checks the targets of Emergent Player Quality 12.
 * npm run conditions          6 players at 10 clubs each, over ten full seasons, about a minute and a half
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type Club, CONDITIONS, inConditions, lastRound, makePlayer, makeWorld, ovrOf, pickLineup, playMatch, playRound, slotsOf, startSeason, tacticsFor, teamSheet, type World } from '@bl/engine';
import { createRng, type Player } from '@bl/shared';

type Job = { kind: 'move'; step: number } | { kind: 'striker'; shift: number; from: number; to: number };
export interface Move { kind: 'move'; player: number; club: number; name: string; over: number; ovr: number; goals: number; apps: number; low: string; clubs: [number, number][]; differs: number; swing: number; low1: number; high1: number }
interface Shots { kind: 'striker'; shift: number; goals: number; n: number }
const WORLD_SEED = 'conditions', POSITIONS = ['ST', 'CM', 'CB', 'ST', 'AM', 'DM'] as const;
const newWorld = () => makeWorld(createRng(WORLD_SEED), WORLD_SEED), middle = (w: World) => w.clubs.filter((c) => c.division === 1).slice(4, 14);
/** the player tested is a starter from a mid-table club, one for each position in the list */
const subject = (w: World, n: number): { p: Player; home: Club } => { const home = middle(w)[(n * 3) % 10]!; return { home, p: home.squad.filter((p) => p.position === POSITIONS[n] && p.potential < p.ability + 6).sort((a, b) => b.ability - a.ability)[0] ?? home.squad.find((p) => p.position === POSITIONS[n])! }; };

/** One season in which all six play for other clubs, a different one each. Ten steps take everybody round all ten clubs. */
function move({ step }: { step: number }): Move[] {
  const w = newWorld(), all = middle(w), subjects = POSITIONS.map((_, n) => subject(w, n)), names = new Set(subjects.map((x) => x.p));
  subjects.forEach(({ p }, n) => { // he swaps places with the best man they have in his position
    const there = all[(n * 3 + step) % 10]!, home = all.find((c) => c.squad.includes(p))!;
    if (there === home) return;
    const free = there.squad.filter((q) => !names.has(q) && q.position !== 'GK').sort((a, b) => b.ability - a.ability), out = free.find((q) => q.position === p.position) ?? free[0]!;
    there.squad[there.squad.indexOf(out)] = p; home.squad[home.squad.indexOf(p)] = out;
  });
  const s = startSeason(w, 1), sums = new Map<number, [number, number]>();
  let differs = 0, weeks = 0;
  while (s.round < lastRound(s)) {
    for (const g of playRound(s)) for (const t of [0, 1] as const) { const id = t ? g.away : g.home, x = sums.get(id) ?? [0, 0]; for (const v of g.shown[t]) { x[0] += v; x[1]++; } sums.set(id, x); }
    if (s.round % 4 === 0) for (const c of s.clubs.values()) {
      const form = s.bosses.get(c.id)!.system.form, a = pickLineup(c.squad, form)!, b = pickLineup(c.squad, form, (q) => ({ edge: ovrOf(q, s.players.get(q.id)!.memory) - q.ability }))!;
      weeks++; if (a.xi.some((q) => !b.xi.includes(q))) differs++;
    }
  }
  const swings = [...s.players.values()].filter((y) => y.memory.history.length > 12).map((y) => { const o = y.memory.history.map((h) => h.over); return Math.max(...o) - Math.min(...o); });
  return subjects.map(({ p }, player) => {
    const x = s.players.get(p.id)!, late = x.memory.history.filter((h) => h.round > 8), mean = (c: (typeof CONDITIONS)[number]) => late.reduce((a, h) => a + h.scores[c], 0) / Math.max(1, late.length);
    return {
      kind: 'move', player, club: (player * 3 + step) % 10, name: `${p.name}, ${p.position} (${p.needs.main}, then ${p.needs.second})`, over: late.reduce((a, h) => a + h.over, 0) / Math.max(1, late.length), ovr: ovrOf(p, x.memory), goals: x.goals, apps: x.apps, low: CONDITIONS.toSorted((a, b) => mean(a) - mean(b))[0]!,
      clubs: [...sums].map(([id, [a, n]]) => [s.bosses.get(id)!.strength, a / n]), differs: (100 * differs) / weeks, swing: swings.reduce((a, b) => a + b, 0) / swings.length, low1: Math.min(...x.memory.history.map((h) => h.over)), high1: Math.max(...x.memory.history.map((h) => h.over)),
    };
  });
}
/** The same striker in the same team, on his worst and best realistic days */
function striker({ shift, from, to }: { shift: number; from: number; to: number }): Shots {
  const form = '4-2-3-1', tac = tacticsFor('balanced', form), st = slotsOf(form).indexOf('ST');
  const team = (key: string, mine: boolean) => {
    const rng = createRng(key), make = (pos: Player['position'], i: number, level: number) => ({ ...makePlayer(rng, i, pos, level, 2026), number: i, traits: [] }), xi = slotsOf(form).map((pos, i) => make(pos, i + 1, 70)), bench = (['GK', 'CB', 'RB', 'CM', 'LM', 'ST', 'ST'] as const).map((pos, i) => make(pos, i + 12, 64));
    const l = { ...pickLineup([...xi, ...bench], form)!, xi, bench };
    return { ...teamSheet('Team', l, undefined, 60, tac), xi: xi.map((p, i) => inConditions(p, mine && i === st ? shift : -4)), bench: bench.map((p) => inConditions(p, -4)) };
  };
  let goals = 0;
  for (let i = from; i < to; i++) { const m = playMatch({ home: team(`w/${i}/a`, true), away: team(`w/${i}/b`, false), seed: 7919 * (i + 1), neutral: true }); for (const e of m.rec) if (e.action === 'shot' && e.team === 0 && e.who === st + 1) goals += e.p!; }
  return { kind: 'striker', shift, goals, n: to - from };
}
const run = (j: Job): Move[] | Shots => (j.kind === 'move' ? move(j) : striker(j));
if (!isMainThread) parentPort!.on('message', (j: Job) => parentPort!.postMessage(run(j)));
else {
  const jobs: Job[] = Array.from({ length: 10 }, (_, step): Job => ({ kind: 'move', step })), start = performance.now(), got: (Move[] | Shots)[] = [];
  for (const shift of [-8, -4, 1]) for (let i = 0; i < 900; i += 100) jobs.push({ kind: 'striker', shift, from: i, to: i + 100 });
  let next = 0, bad = 0;
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)), send = () => { const i = next++; if (i < jobs.length) { w.once('message', (r) => { got[i] = r; send(); }); w.postMessage(jobs[i]); } else { void w.terminate(); done(); } };
    w.on('error', fail); send();
  })));
  const out = got.flat();
  const say = (ok: boolean, text: string) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${text}`); }, moves = out.filter((x) => x.kind === 'move'), shots = out.filter((x) => x.kind === 'striker'), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const spreads: number[] = [], table: number[][] = [];
  POSITIONS.forEach((_, n) => {
    const mine = moves.filter((m) => m.player === n && m.apps >= 8).sort((a, b) => a.over - b.over), lo = mine[0]!, hi = mine.at(-1)!;
    spreads.push(hi.over - lo.over); table.push(moves.filter((m) => m.player === n).map((m) => m.over));
    console.log(`     ${hi.name}: ${lo.over.toFixed(1)} to ${hi.over.toFixed(1)} against an ordinary day; OVR ${lo.ovr.toFixed(0)} to ${hi.ovr.toFixed(0)}; goals ${lo.goals} in ${lo.apps} and ${hi.goals} in ${hi.apps}; worst club lacked: ${lo.low}`);
  });
  say(mean(spreads) >= 4, `the same player, worst to best of ten similar clubs, season average: ${mean(spreads).toFixed(1)} points, wanted 4 or more`);
  say(mean(moves.map((m) => m.swing)) >= 3, `best to worst match in one season: ${mean(moves.map((m) => m.swing)).toFixed(1)} points`);
  const ends = POSITIONS.map((_, n) => { const mine = moves.filter((m) => m.player === n && m.apps >= 8); return Math.max(...mine.map((m) => m.high1)) - Math.min(...mine.map((m) => m.low1)); });
  say(mean(ends) >= 8 && mean(ends) <= 11, `the same player, worst to best single match over all ten clubs: ${mean(ends).toFixed(1)} points, wanted 8 to 10`);
  let mixed = 0, pairs = 0;
  for (let a = 0; a < 10; a++) for (let b = a + 1; b < 10; b++) { const up = table.filter((r) => r[b]! > r[a]!).length; pairs++; if (up >= 1.5 && up <= 4.5) mixed++; }
  say(mixed / pairs >= 0.6, `moving between two clubs helps some players and hurts others: true for ${((100 * mixed) / pairs).toFixed(0)}% of moves, wanted 60 or more`);
  const pts = moves.flatMap((m) => m.clubs), mx = mean(pts.map((p) => p[0])), my = mean(pts.map((p) => p[1])), r = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / Math.sqrt(pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0) * pts.reduce((a, p) => a + (p[1] - my) ** 2, 0));
  say(Math.abs(r) < 0.3, `conditions follow club strength: correlation ${r.toFixed(2)}, wanted under 0.3`);
  say(mean(moves.map((m) => m.differs)) >= 25, `the strongest eleven by ability is not the one showing most: ${mean(moves.map((m) => m.differs)).toFixed(0)}% of weeks, wanted 25 or more`);
  const goals = (shift: number) => { const x = shots.filter((s) => s.shift === shift); return (38 * x.reduce((a, s) => a + s.goals, 0)) / x.reduce((a, s) => a + s.n, 0); };
  say(goals(-8) >= 9 && goals(-8) <= 13, `the same striker, wrong setup: ${goals(-8).toFixed(1)} goals a season, wanted about 11`);
  console.log(`     the same striker, ordinary setup: ${goals(-4).toFixed(1)}`);
  say(goals(1) >= 18 && goals(1) <= 22, `the same striker, right setup: ${goals(1).toFixed(1)} goals a season, wanted about 20`);
  console.log(`\n${jobs.length} jobs in ${((performance.now() - start) / 1000).toFixed(0)} s. ${bad} missed.`);
  if (bad) process.exitCode = 1;
}
