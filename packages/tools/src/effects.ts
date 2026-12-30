/** Does each setting do what the plan says? Every instruction against its own measure. npm run effects -- [matches] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type Ask, careFor, castIdeas, createMatch, momentPlace, standAt, type Far, type IdeaId, type Match, pairUp, type Measures, measure, measurePlayer, playMatch, PRESETS, type PresetId, tacticsFor, type RoleId, type Tactics, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';
export { trial };

const base = tacticsFor('balanced', '4-4-2');
export interface Side_ { /** how far these slots go */ far?: [number, Far][]; tac?: Partial<Tactics>; level?: number; ask?: [slot: number, Ask]; role?: [slot: number, RoleId, number?]; energy?: number; fam?: number; shift?: Record<string, number> }
/** `see`: look at both teams every second as well, which is slow */
export interface Case { a: Side_; b?: Side_; see?: true }
export type Mean = Measures & { win: number; draw: number; loss: number } & Record<`p${string}` | `a${string}` | `d${string}`, number>;
/** What only an attack shows: entries into the last third, where and how crosses come, how far out shots are, what became of each idea */
function attacking(m: Match, t: 0 | 1): Record<`a${string}`, number> {
  const mine = m.rec.filter((e) => e.team === t && e.from), X = (p: readonly number[]) => (t ? 105 - p[0]! : p[0]!), Y = (p: readonly number[]) => (t ? 68 - p[1]! : p[1]!), open = (e: (typeof mine)[number]) => !e.factors?.set, crosses = mine.filter((e) => e.action === 'cross' && open(e)), shots = mine.filter((e) => e.action === 'shot' && open(e));
  let entries = 0, inside = false, started = 0, reached = 0;
  mine.forEach((e, k) => {
    if (e.action === 'spell') inside = false; else if (X(e.from!) > 70) { if (!inside) entries++; inside = true; } else if (X(e.from!) < 60) inside = false;
    if (e.action !== 'idea') return;
    started++; if (mine.slice(k + 1, k + 12).some((z) => z.s - e.s < 7 && z.outcome === 'complete' && z.second === e.who)) reached++;
  });
  // starting and moving up: the keeper's passes, passes with an opponent close, where attacks go, duels, balls lost near the own goal, and who leads a break
  const passes = mine.filter((e) => e.action === 'pass' && e.to), gk = m.P.find((p) => p.t === t && p.slot === 0)!.num, far = (e: (typeof mine)[number]) => Math.hypot(e.to![0] - e.from![0], e.to![1] - e.from![1]) > 27, kept = passes.filter((e) => e.who === gk), tight = passes.filter((e) => (e.factors?.pressure ?? 0) > 0.3 && X(e.from!) < 70 && e.who !== gk), third = mine.filter((e) => ['pass', 'dribble', 'cross'].includes(e.action) && X(e.from!) > 66), led = m.P[t * 11 + (m.T[t].tac.leads ?? 9)]!.num;
  let breaks = 0, through = 0, lost = 0;
  m.rec.forEach((e, k) => { if (e.action !== 'spell') return; if (e.team !== t) { if (e.from && X(e.from) < 35 && m.rec[k - 1]?.action !== 'restart') lost++; return; } const run = mine.filter((z) => z.spell === e.spell && z.s - e.s <= 8); if (e.from && X(e.from) < 60 && run.some((z) => X(z.from!) > 70)) { breaks++; if (run.some((z) => z.second === led || z.who === led)) through++; } });
  const more = { gkall: kept.length, gklong: kept.filter(far).length, tall: tight.length, tlong: tight.filter(far).length, third: third.length, left: third.filter((e) => Y(e.from!) < 22.7).length, right: third.filter((e) => Y(e.from!) > 45.3).length, changed: mine.filter((e) => e.action === 'change').length, duels: mine.filter((e) => e.action === 'dribble' && e.factors?.move !== undefined).length, breaks, bythrough: through, lost, beaten: mine.filter((e) => e.action === 'dribble' && e.factors?.move !== undefined && e.outcome === 'lost').length } as Record<string, number>;
  const share = (f: (e: (typeof mine)[number]) => boolean) => crosses.filter(f).length, post = (e: (typeof mine)[number]) => Math.sign(Y(e.from!) - 34) * (Y(e.to ?? e.from!) - 34);
  return { ...Object.fromEntries(Object.entries(more).map(([k, v]) => [`a${k}`, v])), aentries: entries, ashots: shots.length, axg: shots.reduce((a, e) => a + (e.p ?? 0), 0), afar: shots.filter((e) => e.factors!.distance! > 17.5).length, across: crosses.length, aline: share((e) => X(e.from!) > 99), aearly: share((e) => X(e.from!) < 88), alow: share((e) => !!e.factors?.low), acut: share((e) => !!e.factors?.cut), ahigh: share((e) => !e.factors?.low && !e.factors?.cut), anear: share((e) => post(e) > 1), apost: share((e) => post(e) < -1), astarted: started, areached: reached, athrough: mine.filter((e) => e.factors?.through).length, aswitch: mine.filter((e) => e.action === 'pass' && e.to && Math.abs(e.to[1]! - e.from![1]!) > 28).length, aback: mine.filter((e, k) => { const z = mine[k + 1]; return e.action === 'pass' && e.outcome === 'complete' && z?.action === 'pass' && z.second === e.who && z.who === e.second && z.s - e.s < 5; }).length };
}
const HIGH = pairUp('4-4-2', '4-3-3'), DEEP = pairUp('4-4-2', '5-3-2');
/** What only defending shows, looked at once a second: how many go to the ball, how wide they stand, who stays with whom */
function watching(t: 0 | 1, K: Tunables) {
  const s: Record<string, [number, number]> = {}, put = (k: string, v: number) => { const e = (s[k] ??= [0, 0]); e[0] += v; e[1]++; }, had = new Map<number, number>(); let few = true, wide = -9, back = -9, own = -1, ownX = 0;
  return {
    play(o: Parameters<typeof createMatch>[0], K: Tunables): Match {
      const m = createMatch(o, K); let n = 0;
      while (!m.over) { m.step(); if (m.brk) m.second(); if (++n % 2 || m.stopped() || m.ball.own < 0) continue; this.see(m, n); }
      return m;
    },
    see(m: Match, n: number) {
      const c = m.P[m.ball.own]!; if (c.t === t || c.role === 'GK') { few = true; return; }
      const X = (x: number) => (t ? 105 - x : x), Y = (y: number) => (t ? 68 - y : y), bx = X(m.ball.x), by = Y(m.ball.y), tac = m.T[t]!.tac, men = m.team(t).filter((p) => !p.off && p.role !== 'GK');
      const go = men.filter((p) => { const dx = m.ball.x - p.x, dy = m.ball.y - p.y, d = Math.hypot(dx, dy); return d < 5 || (d < 18 && (p.vx * dx + p.vy * dy) / d > 1.5); }).length;
      if (Math.abs(by - 34) > 20) wide = m.t; if (own >= 0 && own !== c.i && bx > ownX + 5) back = m.t; if (own !== c.i) { own = c.i; ownX = bx; }
      if (bx > 25 && bx < 60) put('dhunters', go); if (bx > 60) put('dhigh', go);
      const near_ = Math.min(...men.map((p) => Math.hypot(p.x - m.ball.x, p.y - m.ball.y))); if (near_ > 3.5) few = true; else if (few && near_ < 2 && bx > 34) { few = false; put('dstartwide', Number(m.t - wide < 2) * 100); put('dstartback', Number(m.t - back < 2) * 100); }
      if (bx > 30 && bx < 75) { const ys = men.map((p) => Y(p.y)).sort((a, b) => a - b); put('dspread', ys.at(-2)! - ys[1]!); }
      if (n % 32 === 0 && bx > 36) for (const p of men) if (p.role !== 'ST' && Math.hypot(p.x - m.ball.x, p.y - m.ball.y) > 12) { const z = m.team(c.t).filter((q) => !q.off && q.role !== 'GK').reduce((a, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? q : a)); if (had.has(p.i)) { const q = m.P[had.get(p.i)!]!; put('dstays', Number(Math.hypot(q.x - p.x, q.y - p.y) < 6) * 100); }; had.set(p.i, z.i); } 
      const want = bx > 72 ? { high: tac.high ?? HIGH } : bx < 33 ? { deep: tac.deep ?? DEEP } : undefined; if (want) for (const p of men) { const to = momentPlace(want, p.slot, bx); if (Math.hypot((to.hu - p.hu) * 52, (to.hv - p.hv) * 46) < 7) continue; const [px, py] = standAt({ group: p.role, hu: p.hu, hv: p.hv, hold: p.habits.hold, across: p.habits.across, duty: p.duty, line: tac.line, compact: tac.compact ?? 1, front: 1, ment: tac.ment, step: K.guards ? K.lineStep : undefined }, momentPlace(want, p.slot, bx), bx, by); if (Math.hypot(p.x - m.ball.x, p.y - m.ball.y) > 14) put(bx > 72 ? 'datop' : 'ddeep', Number(Math.hypot(X(p.x) - px, Y(p.y) - py) < 8) * 100); }
      if (bx > 36 && careFor(tac.watch ?? [{ id: 10, how: 'close' }], c.q)) { const z = men.reduce((a, q) => (Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? q : a)); if (Math.hypot(z.x - c.x, z.y - c.y) < 4) { const strong = c.q.foot === 'left' ? 1 : -1; put('dshown', (Y(z.y) - by) * strong); } }
    },
    found(m: Match): Record<string, number> {
      const e = m.rec.filter((x) => x.team !== t && x.from), X = (p: readonly number[]) => (t ? 105 - p[0]! : p[0]!), acts = e.filter((x) => ['pass', 'cross', 'dribble'].includes(x.action)), late = acts.filter((x) => X(x.from!) < 42), shots = e.filter((x) => x.action === 'shot'), won = m.rec.filter((x) => x.team === t && x.from && (x.action === 'tackle') && X(x.from) > 45).length + e.filter((x) => x.outcome === 'intercepted' && x.to && X(x.to) > 45).length;
      return { ...Object.fromEntries(Object.entries(s).map(([k, [v, n]]) => [k, v / Math.max(1, n)])), dppda: acts.filter((x) => x.action === 'pass' && X(x.from!) > 45).length / Math.max(1, won), dwide: (100 * late.filter((x) => Math.abs(x.from![1] - 34) > 13).length) / Math.max(1, late.length), dcrossok: ((c) => (100 * c.filter((x) => x.outcome === 'complete').length) / Math.max(1, c.length))(e.filter((x) => x.action === 'cross' && !x.factors?.set)), dcross: e.filter((x) => x.action === 'cross' && !x.factors?.set).length, doff: m.st[(1 - t) as 0 | 1]!.off, dbig: shots.filter((x) => (x.p ?? 0) > 0.28 && !x.factors?.set).length, dshots: shots.length, dpasses: acts.filter((x) => x.action === 'pass' && X(x.from!) < 52).length, dtouches: e.filter((x) => x.who === (m.T[t]!.tac.watch?.[0]?.id ?? 10) && ['pass', 'cross', 'shot', 'dribble'].includes(x.action)).length, denergy: 100 - m.P.filter((p) => p.t === t && p.role !== 'GK').reduce((a, p) => a + p.cond / 10, 0) };
    },
  };
}
function sheet(name: string, x: Side_) {
  const s = realTeam(createRng(name), x.level ?? 70, { ...base, ...x.tac });
  if (x.role) { const roles: (RoleId | undefined)[] = [], duty: number[] = []; roles[x.role[0]] = x.role[1]; duty[x.role[0]] = x.role[2] ?? 0; s.tac.roles = roles; s.tac.duty = duty; }
  if (x.ask) s.xi[x.ask[0]]!.ask = [x.ask[1]];
  if (x.far) { s.tac.far = Array(11).fill(null); for (const [i, f] of x.far) s.tac.far[i] = f; }
  if (s.tac.ideas) s.tac.ideas = castIdeas(s.tac, s.xi);
  if (x.fam !== undefined) s.fam = x.fam;
  for (const p of s.xi) { if (x.energy) p.cond = x.energy; for (const [k, v] of Object.entries(x.shift ?? {})) p.s[k as 'pac'] = Math.max(5, Math.min(99, p.s[k as 'pac'] + v)); }
  return s;
}
function run(c: Case, from: number, to: number, K: Tunables): Record<string, number> {
  const sum: Record<string, number> = {}, add = (k: string, v: number) => (sum[k] = (sum[k] ?? 0) + v);
  for (let i = from; i < to; i++) {
    const a = sheet(`e/${i}/a`, c.a), b = sheet(`e/${i}/b`, c.b ?? {}), swap = i % 2 === 1;
    const o = { home: swap ? b : a, away: swap ? a : b, seed: 7919 * (i + 1), neutral: true }, t = swap ? 1 : 0, d = c.see && watching(t, K), m = d ? d.play(o, K) : playMatch(o, K), x = measure(m, t);
    if (d) for (const [k, v] of Object.entries(d.found(m))) add(k, v);
    for (const [k, v] of Object.entries(x)) add(k, v);
    for (const [k, v] of Object.entries(attacking(m, t))) add(k, v);
    add(x.goals > x.conceded ? 'win' : x.goals < x.conceded ? 'loss' : 'draw', 100);
    const slot = c.a.ask?.[0] ?? c.a.role?.[0] ?? c.a.far?.[0]?.[0];
    if (slot !== undefined) for (const [k, v] of Object.entries(measurePlayer(m, t, a.xi[slot]!.num))) add(`p${k}`, v);
  }
  return sum;
}
if (!isMainThread) parentPort!.on('message', ({ id, c, from, to, K }: { id: number; c: Case; from: number; to: number; K: Tunables }) => parentPort!.postMessage({ id, sum: run(c, from, to, K) }));
export async function playCases(cases: Case[], n: number, K: Tunables = trial()): Promise<Mean[]> {
  const jobs = cases.flatMap((c, id) => Array.from({ length: Math.ceil(n / 25) }, (_, k) => ({ id, c, K, from: k * 25, to: Math.min(n, (k + 1) * 25) }))), out: Record<string, number>[] = cases.map(() => ({}));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url)), send = () => { const j = jobs[next++]; if (j) w.postMessage(j); else { void w.terminate(); done(); } };
    w.on('error', fail);
    w.on('message', ({ id, sum }: { id: number; sum: Record<string, number> }) => { for (const [k, v] of Object.entries(sum)) out[id]![k] = (out[id]![k] ?? 0) + v / n; send(); });
    send();
  })));
  return out.map((o) => ({ win: 0, draw: 0, loss: 0, ...o }) as unknown as Mean);
}
if (isMainThread && process.argv[1]?.endsWith('effects.ts')) {
  const n = Number(process.argv[2] ?? 200), start = performance.now();
  const T = (tac: Partial<Tactics>): Case => ({ a: { tac } }), ask = (slot: number, a: Ask): Case => ({ a: { ask: [slot, a] } });
  const far = (slot: number, f: Far): Case => ({ a: { far: [[slot, f]] } }), idea = (id: IdeaId, often = true): Case => T({ ideas: [{ id, often }] }), of = (a: 'aline' | 'aearly' | 'alow' | 'acut' | 'ahigh' | 'anear' | 'apost') => (m: Mean) => (100 * m[a]!) / m.across!;
  const none = T({}), chances: [string, Case, Case, (m: Mean) => number, string][] = [
    ['patience: shots per 100 attacks', T({ patience: 2 }), T({ patience: 0 }), (m) => (100 * m.ashots!) / m.aentries!, ''], ['patience: what a shot is worth', T({ patience: 0 }), T({ patience: 2 }), (m) => (100 * m.axg!) / m.ashots!, 'xG/100'], ['patience, the price: shots', T({ patience: 2 }), none, (m) => m.ashots!, ''],
    ['long shots: share from outside the box', T({ longShots: 0 }), T({ longShots: 2 }), (m) => (100 * m.afar!) / m.ashots!, '%'], ['long shots, the price: worth of a shot', T({ longShots: 2 }), none, (m) => (100 * m.axg!) / m.ashots!, 'xG/100'],
    ['crosses from the goal line', T({ crossFrom: 'early' }), T({ crossFrom: 'line' }), of('aline'), '%'], ['crosses early', T({ crossFrom: 'line' }), T({ crossFrom: 'early' }), of('aearly'), '%'],
    ['high crosses', none, T({ crossKind: 'high' }), of('ahigh'), '%'], ['low crosses', none, T({ crossKind: 'low' }), of('alow'), '%'], ['pulled back', none, T({ crossKind: 'cut' }), of('acut'), '%'], ['near post', T({ crossAim: 'far' }), T({ crossAim: 'near' }), of('anear'), '%'], ['far post', T({ crossAim: 'near' }), T({ crossAim: 'far' }), of('apost'), '%'],
    ...(['overlap', 'underlap', 'cut-back', 'through ball', 'one-two', 'free the winger', 'target man', 'late runners'] as const).flatMap((id): [string, Case, Case, (m: Mean) => number, string][] => [[`${id}: often, against now and then`, idea(id, false), idea(id), (m) => m.astarted!, ''], ...(id === 'cut-back' ? [] : [[`${id}: he gets the ball`, none, idea(id), (m: Mean) => m.areached!, ''] as [string, Case, Case, (m: Mean) => number, string]])]),
    ['cut-back: pulled back', none, idea('cut-back'), of('acut'), '%'], ['through ball: balls behind them', none, idea('through ball'), (m) => m.athrough!, ''], ['free the winger: long switches', none, idea('free the winger'), (m) => m.aswitch!, ''],
    ['keeper: goes long', T({ keeperBall: 'short' }), T({ keeperBall: 'long' }), (m) => (100 * m.agklong!) / m.agkall!, '%'], ['keeper short, the price: balls lost near your goal', { a: { tac: { keeperBall: 'long' } }, b: { tac: { press: 2 } } }, { a: { tac: { keeperBall: 'short' } }, b: { tac: { press: 2 } } }, (m) => m.alost!, ''],
    ['when pressed: long balls', T({ pressed: 'through' }), T({ pressed: 'over' }), (m) => (100 * m.atlong!) / m.atall!, '%'], ['going over it, the price: accuracy', T({ pressed: 'through' }), T({ pressed: 'over' }), (m) => -m.completion, '-%'],
    ['which way: left', none, T({ way: 'left' }), (m) => (100 * m.aleft!) / m.athird!, '%'], ['which way: right', none, T({ way: 'right' }), (m) => (100 * m.aright!) / m.athird!, '%'], ['which way: middle', none, T({ way: 'middle' }), (m) => 100 - (100 * (m.aleft! + m.aright!)) / m.athird!, '%'],
    ['changing sides: often', none, T({ switches: 2 }), (m) => m.aswitch!, ''], ['changing sides: rarely', T({ switches: 0 }), none, (m) => m.aswitch!, ''], ['changing sides, the price: accuracy', none, T({ switches: 2 }), (m) => -m.completion, '-%'],
    ['taking men on: often', none, T({ takeOn: 2 }), (m) => m.aduels!, ''], ['taking men on: seldom', T({ takeOn: 0 }), none, (m) => m.aduels!, ''], ['taking men on, the price: balls lost in duels', T({ takeOn: 0 }), T({ takeOn: 2 }), (m) => m.abeaten!, ''],
    ['who leads the break: part of the fast ones', T({ win: 'counter' }), T({ win: 'counter', leads: 9 }), (m) => (100 * m.abythrough!) / m.abreaks!, '%'],
    ['changing places: how often', T({}), T({ swaps: [[5, 9]] }), (m) => m.achanged!, ''],
    ['run behind: balls behind them', ask(9, 'hard'), ask(9, 'behind'), (m) => m.athrough!, ''], ['run behind, the price: offsides', ask(9, 'hard'), ask(9, 'behind'), (m) => m.offsides, ''],
    ['come short: he has the ball more', ask(9, 'hard'), ask(9, 'short'), (m) => m.ptouches!, ''], ['come short: further back', ask(9, 'hard'), ask(9, 'short'), (m) => 105 - m.pheight! / m.ptouches!, 'm'], ['come short, the price: he shoots less', ask(9, 'short'), ask(9, 'hard'), (m) => m.pshots!, ''],
    ['roam free: he plays more passes', ask(9, 'hard'), ask(9, 'roam'), (m) => m.ppasses!, ''],
    ['inverted full-back: distance from the middle, less', { a: { role: [1, 'inverted full-back', 0] } }, { a: { role: [1, 'full-back', 0] } }, (m) => m.pwide! / m.ptouches!, 'm'], ['wide playmaker: distance from the middle, less', { a: { role: [5, 'wide playmaker', 0] } }, { a: { role: [5, 'winger', 0] } }, (m) => m.pwide! / m.ptouches!, 'm'],
  ];
  const D = (tac: Partial<Tactics>, them?: Partial<Tactics>): Case => ({ a: { tac }, ...(them && { b: { tac: them } }), see: true }), defending: typeof chances = [
    ['start at their box: passes before a duel, fewer', D({ start: 'high' }), D({ start: 'low' }), (m) => m.dppda!, ''], ['start at their box, the price: a longer team', D({ start: 'low' }), D({ start: 'high' }), (m) => m.length, 'm'],
    ['hunt: men at the ball', D({ press: 0, start: 'mid' }), D({ press: 2, start: 'mid' }), (m) => m.dhunters!, ''], ['normal, not stand off: men at the ball', D({ press: 0, start: 'mid' }), D({ press: 1, start: 'mid' }), (m) => m.dhunters!, ''], ['hunt, the price: energy', D({ press: 1, start: 'mid' }), D({ press: 2, start: 'mid' }), (m) => m.denergy!, ''],
    ['push to the side: attacks there', D({ push: 'in' }), D({ push: 'out' }), (m) => m.dwide!, '%'], ['push to the side, the price: crosses', D({ push: 'in' }), D({ push: 'out' }), (m) => m.dcross!, ''],
    ['press on a pass to the wing: starts there', D({}), D({ trigger: 'wide' }), (m) => m.dstartwide!, '%'], ['press on a mistake: starts after a pass back', D({}), D({ trigger: 'slip' }), (m) => m.dstartback!, '%'],
    ['mark men: stays with the same one', D({}), D({ marking: 'men' }), (m) => m.dstays!, '%'], ['mark near the ball: stays with the same one', D({}), D({ marking: 'near' }), (m) => m.dstays!, '%'], ['mark men, the price: big chances', D({}), D({ marking: 'men' }), (m) => m.dbig!, ''],
    ['stop crosses: fewer', D({ theirs: 'stop' }), D({}), (m) => m.dcross!, ''], ['protect the box, the price: more crosses', D({ theirs: 'stop' }), D({ theirs: 'box' }), (m) => m.dcross!, ''], ['protect the box: crosses that arrive, fewer', D({ theirs: 'box' }), D({ theirs: 'stop' }), (m) => m.dcrossok!, '%'],
    ['offside trap: caught', D({}), D({ trap: true }), (m) => m.doff!, ''], ['offside trap, the price: big chances', D({}), D({ trap: true }), (m) => m.dbig!, ''],
    ['line, without the ball: height', D({ line: 0 }), D({ line: 2 }), (m) => m.line, 'm'], ['side to side: narrower', D({ compact: 2 }), D({ compact: 0 }), (m) => m.dspread!, 'm'], ['tight, the price: crosses', D({}), D({ compact: 2 }), (m) => m.dcross!, ''],
    ['another place high up: they are there', D({}), D({ high: HIGH }), (m) => m.datop!, '%'], ['another place near your goal: they are there', D({}), D({ deep: DEEP }), (m) => m.ddeep!, '%'],
    ...(['close', 'two'] as const).map((how): (typeof chances)[number] => [`one of theirs, ${how}: fewer touches`, D({ watch: [{ id: 10, how }] }), D({}), (m) => m.dtouches!, '']), ['one of theirs, leave him: more touches', D({}), D({ watch: [{ id: 10, how: 'leave' }] }), (m) => m.dtouches!, ''], ['one of theirs, weaker foot: his strong side shut', D({}), D({ watch: [{ id: 10, how: 'weak' }] }), (m) => 5 + m.dshown!, 'm, plus 5'],
    ['the line stays where it is, whatever the mentality', D({ ment: -1 }), D({ ment: 1 }), (m) => m.line, 'm'], ['and whatever the pressing', D({ press: 0, start: 'low' }), D({ press: 2, start: 'high' }), (m) => m.line, 'm'],
  ];
  // [setting, low case, high case, what must rise from the first to the second]
  const pairs: [string, Case, Case, (m: Mean) => number, string][] = [
    ...defending,
    ['mentality: more shots', T({ ment: -1 }), T({ ment: 1 }), (m) => m.shots, 'shots'], ['mentality: more conceded', T({ ment: -1 }), T({ ment: 1 }), (m) => m.conceded, 'conceded'],
    ['width: wide receptions', T({ width: 0 }), T({ width: 2 }), (m) => m.wideReceptions, '%'], ['width: metres', T({ width: 0 }), T({ width: 2 }), (m) => m.width, 'm'],
    ['tempo: passes a minute', T({ tempo: 0 }), T({ tempo: 2 }), (m) => m.passesPerMinute, '/min'], ['tempo: tires players', T({ tempo: 0 }), T({ tempo: 2 }), (m) => -m.energy, '-energy'], ['tempo: loses accuracy', T({ tempo: 0 }), T({ tempo: 2 }), (m) => -m.completion, '-%'],
    ['passing: length', T({ pass: 0 }), T({ pass: 2 }), (m) => m.passLength, 'm'], ['passing: accuracy cost', T({ pass: 0 }), T({ pass: 2 }), (m) => -m.completion, '-%'],
    ['pressing: high pressures', T({ press: 0 }), T({ press: 2 }), (m) => m.highPressures, ''], ['pressing: high regains', T({ press: 0 }), T({ press: 2 }), (m) => m.highRegains, ''], ['pressing: tires players', T({ press: 0 }), T({ press: 2 }), (m) => -m.energy, '-energy'],
    ['line: height', T({ line: 0 }), T({ line: 2 }), (m) => m.line, 'm'], ['compactness: shorter team', T({ compact: 0 }), T({ compact: 2 }), (m) => -m.length, '-m'], ['compactness: smaller gap', T({ compact: 0 }), T({ compact: 2 }), (m) => -m.gap, '-m'],
    ['on winning it: fast breaks', T({ win: 'keep' }), T({ win: 'counter' }), (m) => m.fastBreaks, ''], ['on losing it: quick regains', T({ lose: 'regroup' }), T({ lose: 'press' }), (m) => m.quickRegains, ''],
    ['corner to the edge: shots from', T({ cor: 'keeper' }), T({ cor: 'edge' }), (m) => m.setPieceRange, 'm'],
    ['shoot more: shots', ask(9, 'shoot less'), ask(9, 'shoot more'), (m) => m.pshots!, ''], ['take risks: forward passes', ask(6, 'simple'), ask(6, 'risk'), (m) => m.pforward!, ''], ['take risks: accuracy cost', ask(6, 'simple'), ask(6, 'risk'), (m) => -(m.pcompleted! / m.ppasses!) * 100, '-%'],
    ['stay wide: distance from the middle', ask(5, 'inside'), ask(5, 'wide'), (m) => m.pwide! / m.ptouches!, 'm'], ['a midfielder goes into the box, not back: height', far(6, 0), far(6, 3), (m) => m.pheight! / m.ptouches!, 'm'], ['a centre-back goes into the box: height', far(3, 0), far(3, 3), (m) => m.pheight! / m.ptouches!, 'm'],
    ...chances,
    ['tackle hard: share won', ask(2, 'feet'), ask(2, 'hard'), (m) => (100 * m.pwon!) / m.ptackles!, '%'], ['tackle hard: fouls', ask(2, 'feet'), ask(2, 'hard'), (m) => m.pfouls!, ''],
    ['weak build-up under a high press', { a: { tac: { press: 2 } }, b: { tac: { pass: 0 }, shift: { pas: 15, vis: 15, tec: 15 } } }, { a: { tac: { press: 2 } }, b: { tac: { pass: 0 }, shift: { pas: -15, vis: -15, tec: -15 } } }, (m) => m.highRegains, 'regains'],
    ['high line against fast forwards', { a: { tac: { line: 2 } }, b: { shift: { pac: -15 } } }, { a: { tac: { line: 2 } }, b: { shift: { pac: 15 } } }, (m) => m.conceded, 'conceded'],
    ['tired team pressing', { a: { tac: { press: 2 }, energy: 55 } }, { a: { tac: { press: 2 }, energy: 100 } }, (m) => m.highRegains, 'regains'], ['well-trained team', { a: { fam: 20 } }, { a: { fam: 95 } }, (m) => 3 + m.xg - m.xgAgainst, 'chances for less against, plus 3'],
  ];
  // a second argument plays only the settings with these words in their name, and no styles against each other
  const only = process.argv[3]; if (only) pairs.splice(0, pairs.length, ...pairs.filter(([name]) => new RegExp(only).test(name)));
  const out = await playCases(pairs.flatMap((p) => [p[1], p[2]]), n);
  let bad = 0;
  // pass completion must move a whole point, everything else by 2%
  pairs.forEach(([name, , , f, unit], i) => { const lo = f(out[2 * i]!), hi = f(out[2 * i + 1]!), stay = name.startsWith('the line stays') || name.startsWith('and whatever'), ok = stay ? Math.abs(hi - lo) <= Math.abs(lo) * 0.12 : hi > lo + (unit === '-%' ? 1 : Math.abs(lo) * 0.02); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'MISS'} ${name.padEnd(38)}${lo.toFixed(2).padStart(9)} -> ${hi.toFixed(2).padStart(8)} ${unit}`); });
  if (only) process.exit(bad ? 1 : 0);
  // Symmetric paired round robin: every ordered pair is played over the same squads and seeds, so a style meets
  // both squad streams and the row against column table cannot favour the side that happened to get the better squad.
  const ids = Object.keys(PRESETS) as PresetId[], N = ids.length, duels = ids.flatMap((x) => ids.map((y): Case => ({ a: { tac: tacticsFor(x) }, b: { tac: tacticsFor(y) } }))), res = await playCases(duels, n), at = (i: number, j: number) => res[i * N + j]!;
  const P = (i: number, j: number) => (at(i, j).win * 3 + at(i, j).draw + at(j, i).loss * 3 + at(j, i).draw) / 200;
  const cellSE = (i: number, j: number) => {
    if (i === j) { const d = at(i, i).draw / 100; return Math.sqrt((d * (1 - d)) / (4 * n)); }
    const win = (at(i, j).win + at(j, i).loss) / 200, draw = (at(i, j).draw + at(j, i).draw) / 200, varP = 9 * win + draw - P(i, j) ** 2;
    return Math.sqrt(Math.max(0, varP) / (2 * n));
  };
  const averages = ids.map((_, i) => ids.reduce((a, _x, j) => a + P(i, j), 0) / N), ses = ids.map((_, i) => Math.sqrt(ids.reduce((a, _x, j) => a + cellSE(i, j) ** 2, 0)) / N), overall = averages.reduce((a, b) => a + b, 0) / N, draw = ids.reduce((a, _, i) => a + ids.reduce((b, _x, j) => b + (at(i, j).draw + at(j, i).draw) / 2, 0), 0) / (N * N);
  console.log(`\nsymmetric paired round robin, ${n} matches per ordered cell (${2 * n} per pairing), neutral, level 70\npoints per match, row against column, averaged over squad streams\n${''.padEnd(16)}${ids.map((x) => x.slice(0, 9).padStart(10)).join('')}   average    SE   goals for/against  poss%`);
  ids.forEach((x, i) => { const gf = ids.reduce((a, _x, j) => a + (at(i, j).goals + at(j, i).conceded) / 2, 0) / N, ga = ids.reduce((a, _x, j) => a + (at(i, j).conceded + at(j, i).goals) / 2, 0) / N, pos = ids.reduce((a, _x, j) => a + (at(i, j).possession + 100 - at(j, i).possession) / 2, 0) / N; console.log(`${x.padEnd(16)}${ids.map((_, j) => P(i, j).toFixed(2).padStart(10)).join('')}${averages[i]!.toFixed(2).padStart(10)}${ses[i]!.toFixed(2).padStart(6)}${(`${gf.toFixed(2)}/${ga.toFixed(2)}`).padStart(18)}${pos.toFixed(0).padStart(8)}`); });
  console.log(`\noverall mean points per team per match ${overall.toFixed(3)}; implied draw rate ${((3 - 2 * overall) * 100).toFixed(1)}%; actual draw rate ${(100 * draw).toFixed(1)}%`);
  // A style must stay near the overall mean: the range across styles and every style's distance from the mean.
  const spread = Math.max(...averages) - Math.min(...averages) <= 0.30 && Math.max(...averages.map((a) => Math.abs(a - overall))) <= 0.18;
  if (!spread) bad++;
  console.log(`${spread ? 'ok  ' : 'MISS'} style parity: averages ${Math.min(...averages).toFixed(2)} to ${Math.max(...averages).toFixed(2)} around ${overall.toFixed(2)}, wanted a range of at most 0.30 and every style within 0.18 of the mean`);
  console.log(`\n${n} matches each, ${((performance.now() - start) / 1000).toFixed(0)} s, ${bad} settings without the promised effect.`);
  if (bad) process.exitCode = 1;
}
