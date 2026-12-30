/** The sums behind `balance.ts`: how far a league is from the Premier League, what each setting moves, and which small changes together bring it closer. No files and no matches in here. */
import type { Report } from './one-season.ts';
import { between, type Measure, usual } from './premier.ts';

export type Values = Record<string, number>;
/** a setting the balancer may move: one step, and how far it may ever go */
export interface Knob { key: string; what: string; step: number; lo: number; hi: number }
/** something to get right: what is wanted, and how far from it still counts as right */
export interface Goal { key: string; name: string; division: 1 | 2; want: number; slack: number; weight: number; /** not from the Premier League: it only has to stay as it was */ keep?: true }

const about = (key: string, what: string, now: number, part = 0.08): Knob => ({ key, what, step: Math.abs(now) * part, lo: now * 0.55, hi: now * 1.7 });
/** Never moved: what a chance is worth once a man has it. Goals come down with fewer chances, never with worse finishing. Lowering these once made clear chances hopeless. */
const FINISHING = new Set(['openness', 'onTarget', 'headerFactor', 'crampShot', 'crampHead', 'alone', 'aloneTarget']);
/**
 * What it may move: how often things succeed and how often they are tried. Never how men stand, run, mark or hold the line, never the ball, the referee's rules, or what a tactic, a trait or a playstyle does.
 */
export const knobs = (now: Values): Knob[] => ([
  ['skillSpread', 'how much a better player gains'], ['openness', 'how much room attacks get'], ['onTarget', 'shots on target'], ['headerFactor', 'headers'], ['passError', 'passes that go astray'], ['interception', 'passes that are cut out'],
  ['foulRate', 'fouls'], ['booking', 'yellow cards'], ['straightRed', 'straight red cards', 0.2], ['bookedCare', 'care of a booked man'], ['boxCaution', 'care in the own box', 0.03], ['takeOnFoul', 'fouls on a man who goes past'], ['airFoul', 'fouls in the air'],
  ['blockCorner', 'corners from blocked shots'], ['saveCorner', 'corners from saves', 0.05], ['crossCorner', 'corners from crosses'], ['headCorner', 'corners from headers'], ['tackleCorner', 'corners from tackles'], ['seesOffside', 'passers who see an offside', 0.2],
  ['bodyBlock', 'shots blocked by a body'], ['throughBalls', 'balls behind the defence'], ['slips', 'seeing a man who runs behind'], ['breakaways', 'speed of breaks'], ['breakBonus', 'looking forward on a break'], ['boxTackle', 'tackles in the box'], ['attention', 'marking a dangerous man'],
  ['crampShot', 'shots with a man close'], ['crampHead', 'headers with a man close'], ['sharpFind', 'finding the best man'], ['sharpShot', 'the best man shoots'], ['crossing', 'how often they cross'], ['takeOns', 'how often they take a man on'], ['takeOnChance', 'how often that works', 0.05], ['takeOnBox', 'taking a man on in the box'], ['takeOnPacked', 'taking a man on in a crowd'],
  ['rangeBoost', 'power from far'], ['haste', 'how soon they play it'], ['directness', 'how much forward counts'], ['pressError', 'mistakes under pressure'], ['alone', 'chances alone with the keeper'], ['aloneTarget', 'on target when alone'], ['unselfish', 'passing where a man could shoot'], ['homeBoost', 'playing at home', 0.005],
] as [string, string, number?][]).filter(([k]) => typeof now[k] === 'number' && now[k] && !FINISHING.has(k)).map(([k, what, part]) => k === 'homeBoost' ? { ...about(k, what, now[k]!, part), lo: 1.01, hi: 1.08 } : { ...about(k, what, now[k]!, part), ...(['saveCorner', 'takeOnChance', 'boxCaution', 'onTarget'].includes(k) && { hi: Math.min(0.97, now[k]! * 1.7) }) })
  // these two may be nothing, so they have ranges of their own
  .concat([{ key: 'shotReluctance', what: 'waiting for a better shot', step: 0.004, lo: 0, hi: 0.09 }, { key: 'longShotReluctance', what: 'waiting instead of shooting from far', step: 0.002, lo: 0, hi: 0.04 }].filter((k) => k.key in now));

const per = (f: (r: Report) => number) => (r: Report) => f(r) / r.played, share = (f: (r: Report) => number) => (r: Report) => (100 * f(r)) / r.played;
/** what counts from the Premier League, how to read it from a season, and its weight */
const REAL: [Measure, string, (r: Report) => number, number][] = [
  ['goals', 'goals a match', per((r) => r.goals), 2], ['shots', 'shots a match', per((r) => r.st.sh), 1.5], ['onTarget', 'shots on target a match', per((r) => r.st.on), 1], ['passes', 'passes a match', per((r) => r.st.pas), 1], ['completed', 'passes completed, %', (r) => (100 * r.st.ok) / r.st.pas, 1],
  ['corners', 'corners a match', per((r) => r.st.cor), 1], ['offsides', 'offsides a match', per((r) => r.st.off), 1], ['fouls', 'fouls a match', per((r) => r.st.foul), 1], ['yellows', 'yellow cards a match', per((r) => r.yellows), 1], ['reds', 'red cards a match', per((r) => r.reds), 0.7], ['penalties', 'penalties a match', per((r) => r.pens), 0.7],
  ['homeWins', 'home wins, %', share((r) => r.home), 0.7], ['draws', 'draws, %', share((r) => r.draw), 0.7], ['awayWins', 'away wins, %', share((r) => r.away), 0.7], ['champion', 'points of the champions', (r) => r.points[0]!, 1], ['eighteenth', 'points of the 18th club', (r) => r.points[17]!, 0.5],
  ['topScorer', 'goals of the top scorer', (r) => r.top, 0.7], ['tenGoals', 'men with 10 goals', (r) => r.tens, 0.5], ['topAssists', 'most assists of one man', (r) => r.assists, 0.5], ['tenAssists', 'men with 10 assists', (r) => r.tenAssists, 0.3], ['assisted', 'goals somebody set up, %', (r) => r.assisted, 0.5], ['setGoals', 'goals from set pieces, %', (r) => r.setGoals, 0.7], ['cleanSheets', 'clean sheets a match', per((r) => r.sheets), 0.7], ['bestDefence', 'most clean sheets of one club', (r) => r.bestSheets, 0.3],
];
const PLAY: [keyof Report['play'], string][] = [['crosses', 'crosses a match'], ['duels', 'men taken on a match'], ['tackles', 'tackles a match'], ['far', 'shots from far a match']];
const READ = new Map<string, (r: Report) => number>([...REAL.map(([k, , f]) => [k, f] as const), ...PLAY.map(([k]) => [k, per((r: Report) => r.play[k])] as const), ['metres', (r: Report) => r.play.metres / r.st.sh], ['strikers', (r: Report) => r.strikers], ['surprise', (r: Report) => r.error]]);
export const read = (g: Goal, r: Report): number => READ.get(g.key)!(r);
export const mean = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
/** The goals, from the Premier League. `today`: seasons as the game is now, for what only has to stay as it is. */
export function goalsFrom(today: readonly Report[]): Goal[] {
  return ([1, 2] as const).flatMap((division) => {
    const now = today.filter((r) => r.division === division); if (!now.length) return [];
    const stays = (key: string, name: string): Goal => { const want = mean(now.map((r) => READ.get(key)!(r)).filter(Number.isFinite)); return { key, name, division, want, slack: want * 0.2, weight: 0.4, keep: true }; };
    return [...REAL.map(([key, name, , weight]): Goal => { const [lo, hi] = between(key); return { key, name, division, want: usual(key), slack: Math.max((hi - lo) / 2, usual(key) * 0.04), weight }; }),
      { key: 'strikers', name: 'goals by strikers, %', division, want: 47.5, slack: 12.5, weight: 0.4 }, { key: 'surprise', name: 'places between strength and finish', division, want: 2.75, slack: 1.75, weight: 0.4 },
      ...PLAY.map(([k, name]) => stays(k, name)), stays('metres', 'how far out they shoot, metres')];
  });
}
/** Every goal in this season, whatever its division: a number moves much the same in both, and so both teach us */
export const measured = (goals: readonly Goal[], r: Report): number[] => goals.map((g) => read(g, r));
export const averages = (goals: readonly Goal[], rs: readonly Report[]): number[] => goals.map((g) => mean(rs.filter((r) => r.division === g.division).map((r) => read(g, r)).filter(Number.isFinite)));
const off = (g: Goal, v: number) => Math.abs(v - g.want) / g.slack;
/** inside the range counts little, far outside counts straight on, so that one hopeless number does not decide everything */
export const penalty = (g: Goal, v: number): number => { const e = off(g, v); return g.weight * (e < 2 ? e * e : 4 * e - 4); };
export const scoreOf = (goals: readonly Goal[], v: readonly number[]): number => goals.reduce((a, g, i) => a + penalty(g, v[i]!), 0) / goals.reduce((a, g) => a + g.weight, 0);
export const right = (goals: readonly Goal[], v: readonly number[]): number => goals.filter((g, i) => off(g, v[i]!) <= 1).length;
export const isRight = (g: Goal, v: number): boolean => off(g, v) <= 1;

/** The same league twice, moved one way and the other: `z` is how far apart in steps, `d` what that changed */
export interface Pair { z: number[]; d: number[] }
/** Solves A x = b for a small, well-behaved A */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    [M[c], M[p]] = [M[p]!, M[c]!]; const row = M[c]!, d = row[c]! || 1e-12;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r]![c]! / d; if (f) for (let k = c; k <= n; k++) M[r]![k]! -= f * row[k]!; }
  }
  return M.map((r, i) => r[n]! / (r[i]! || 1e-12));
}
/** What one step of each setting does to each goal. What could as well be luck counts as nothing, unless `guess`. */
export function learn(pairs: readonly Pair[], n: number, goals: number, guess = false): number[][] {
  return Array.from({ length: goals }, (_, g) => {
    const mine = pairs.filter((p) => Number.isFinite(p.d[g])); if (mine.length < 3) return Array<number>(n).fill(0);
    const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => mine.reduce((a, p) => a + p.z[i]! * p.z[j]!, 0) + (i === j ? mine.length * 0.15 : 0))), b = Array.from({ length: n }, (_, i) => mine.reduce((a, p) => a + p.z[i]! * p.d[g]!, 0)), x = solve(A, b);
    const left = mine.reduce((a, p) => a + (p.d[g]! - p.z.reduce((s, z, i) => s + z * x[i]!, 0)) ** 2, 0) / Math.max(1, mine.length - Math.min(n, mine.length * 0.6));
    return x.map((v, i) => { const t = (v * v * A[i]![i]!) / Math.max(1e-12, left); return guess ? v : v * Math.max(0, 1 - 1.5 / Math.max(1e-9, t)); });
  });
}
/** The changes, in steps, that should bring the score down most, none further than `reach` or past `lo` and `hi`. A change must be worth it: `calm` is its price. */
export function propose(goals: readonly Goal[], now: readonly number[], effect: readonly number[][], room: readonly (readonly [number, number])[], reach: number, calm = 0.004): number[] {
  const z = room.map(() => 0), v = [...now], all = goals.reduce((a, g) => a + g.weight, 0), cost = () => goals.reduce((a, g, i) => a + penalty(g, v[i]!), 0) / all + calm * z.reduce((a, x) => a + x * x, 0);
  let best = cost();
  for (let size = reach / 2; size > reach / 40; size /= 2) for (let again = true, turn = 0; again && turn < 200; turn++) {
    again = false;
    for (let i = 0; i < z.length; i++) for (const s of [size, -size]) {
      const to = Math.max(-reach, room[i]![0], Math.min(reach, room[i]![1], z[i]! + s)), move = to - z[i]!; if (Math.abs(move) < 1e-9) continue;
      z[i]! += move; goals.forEach((_, g) => { v[g]! += effect[g]![i]! * move; }); const c = cost();
      if (c < best - 1e-9) { best = c; again = true; } else { z[i]! -= move; goals.forEach((_, g) => { v[g]! -= effect[g]![i]! * move; }); }
    }
  }
  return z;
}
/** How much lower the score of `b` is than that of `a` in the same leagues, and how sure that is: leagues are drawn again and again */
export function better(goals: readonly Goal[], a: readonly Report[], b: readonly Report[], rnd: () => number, draws = 200): { by: number; luck: number } {
  const gain = (x: number[]) => scoreOf(goals, averages(goals, x.map((i) => a[i]!))) - scoreOf(goals, averages(goals, x.map((i) => b[i]!)));
  const of = ([1, 2] as const).map((d) => a.flatMap((r, i) => (r.division === d ? [i] : []))), by = gain(a.map((_, i) => i)), l = Array.from({ length: draws }, () => gain(of.flatMap((g) => g.map(() => g[Math.floor(rnd() * g.length)]!)))), m = mean(l);
  return { by, luck: Math.sqrt(mean(l.map((v) => (v - m) ** 2))) };
}
export const tidy = (v: number): number => Number(v.toPrecision(3));
/** Writes new numbers into the text of `tunables.ts`, only in TUNED, and only where the old number still stands */
export function writeIn(text: string, from: Values, to: Values): { text: string; done: string[]; not: string[] } {
  const at = text.indexOf('export const TUNED'); if (at < 0) throw new Error('No TUNED in this file');
  let tail = text.slice(at); const done: string[] = [], not: string[] = [];
  for (const [k, v] of Object.entries(to)) { if (v === from[k]) continue; const re = new RegExp(`(\\b${k}: )(-?[\\d.]+)`), was = tail.match(re); if (!was || Number(was[2]) !== from[k]) { not.push(k); continue; } tail = tail.replace(re, `$1${v}`); done.push(k); }
  return { text: text.slice(0, at) + tail, done, not };
}
