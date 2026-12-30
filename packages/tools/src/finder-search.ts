/**
 * Looks for tactics that win too much. Part of the tactic finder (`finder.ts`). Pure: also runs in a browser.
 *
 * Why it needs few matches: a match is judged by its chances, which say far more than its result; one model learns about every setting from every
 * match; and a tactic only gets more matches while it might still be the best. The winners are then played again in matches the search never saw,
 * because the best of many always looks better than it is.
 */
import { FILE_FORMAT, FILE_SET_PIECES, FILE_VALUES, type FilePlayer, type FileRole, IDEA_IDS, moveTo, pairUp, PATTERNS, type PresetId, READY_MADE, ROLES, rolesFor, shapeName, slotsOf, spotsOf, type TacticFile } from '@bl/engine';
import type { Position, Rng } from '@bl/shared';
import type { ImportedTeam } from './finder-export.ts';
import { type Job, type One, STYLES } from './finder-match.ts';

export type Genes = TacticFile;
type Told = Record<string, unknown>;
const NORMAL: Told = { ment: 0, width: 1, tempo: 1, pass: 1, press: 1, line: 1, compact: 1, win: 'keep', lose: 'regroup', keeperBall: 'mixed', extra: 'none', pressed: 'mixed', way: 'any', switches: 1, takeOn: 1, patience: 1, crossFrom: 'any', crossKind: 'any', crossAim: 'any', longShots: 1, backsStay: false, start: 'mid', push: 'any', trigger: 'always', marking: 'space', theirs: 'any', trap: false };
const SET_NORMAL: Told = { cor: 'mid', wideFree: 'far', directFree: 'shoot', defCorner: 'mixed', hold: 2, stayUp: 1 };
const KEYS = Object.keys(FILE_VALUES) as (keyof typeof FILE_VALUES)[], SETS = Object.keys(FILE_SET_PIECES) as (keyof typeof FILE_SET_PIECES)[];
/** Those with a middle: they also count as a line and in pairs */
const SCALES = ['ment', 'width', 'tempo', 'pass', 'press', 'line', 'compact', 'patience', 'takeOn'] as const;
const ASKS = ['shoot more', 'shoot less', 'simple', 'risk', 'wide', 'inside', 'behind', 'short', 'roam', 'hard', 'feet'] as const;
/** Left and right are the same job */
const KIND: Record<Position, string> = { GK: 'keeper', CB: 'centre-back', LB: 'full-back', RB: 'full-back', LWB: 'full-back', RWB: 'full-back', DM: 'midfielder', CM: 'midfielder', AM: 'attacking midfielder', LM: 'wide man', RM: 'wide man', LW: 'wide man', RW: 'wide man', ST: 'striker' };

/* ---- tactics: making them up and changing them ---- */
const plainRole = (pos: Position, withBall: boolean): FileRole => { const role = !withBall && pos !== 'GK' ? 'hold shape' : ({ GK: 'goalkeeper', CB: 'central defender', DM: 'central midfielder', CM: 'central midfielder', AM: 'attacking midfielder', ST: 'complete forward' } as Record<string, FileRole['role']>)[pos] ?? (/^[LR]W?B$/.test(pos) ? 'full-back' : 'winger'); const can = ROLES[role].duties; return { position: pos, role, duty: can.includes(0) ? 0 : can[0]! }; };
const anyRole = (rng: Rng, pos: Position, withBall: boolean): FileRole => { const role = rng.pick(rolesFor(pos, withBall)); return { position: pos, role, duty: rng.pick(ROLES[role].duties) }; };
/** A tactic after its shapes changed: roles that no longer exist where a man stands now become plain ones, and ideas nobody can do go */
function settle(g: Genes): Genes {
  const into = slotsOf(g.shape.withBall), out = slotsOf(g.shape.withoutBall), keep = (r: FileRole, pos: Position, withBall: boolean) => (rolesFor(pos, withBall).includes(r.role) ? { ...r, position: pos } : plainRole(pos, withBall));
  g.players.forEach((p, i) => { p.withBall = keep(p.withBall, into[i]!, true); p.withoutBall = keep(p.withoutBall, out[i]!, false); });
  g.ideas = (g.ideas ?? []).filter((x) => { const can = into.flatMap((pos, i) => (PATTERNS[x.id].positions.includes(pos) ? [i] : [])); if (typeof x.who === 'number' && !can.includes(x.who)) delete x.who; return can.length > 0; });
  g.shape.base = g.shape.withoutBall;
  return g;
}
export function plain(out = '4-4-2', into = out, style: PresetId = 'balanced'): Genes {
  const a = slotsOf(into), b = slotsOf(out);
  return { format: FILE_FORMAT, version: 1, name: 'Plain', style, shape: { base: out, withBall: into, withoutBall: out }, players: a.map((pos, slot): FilePlayer => ({ slot, withBall: plainRole(pos, true), withoutBall: plainRole(b[slot]!, false) })), instructions: { ...NORMAL } as Genes['instructions'], ideas: [], setPieces: { ...SET_NORMAL } as Genes['setPieces'] };
}
const ownStyle = (g: Genes): PresetId => { const x = g.instructions as Told; return x.press === 2 ? (x.lose === 'press' && x.width === 2 ? 'gegenpress' : 'high press') : x.ment! as number <= -0.5 && x.line === 0 ? 'low block' : x.win === 'counter' ? 'counter-attack' : x.pass === 0 ? 'possession' : 'balanced'; };

type Change = (g: Genes, rng: Rng) => void;
const personal: Change = (g, rng) => { const p = g.players[rng.int(1, 10)]!; if (p.instructions && rng.next() < 0.4) delete p.instructions; else p.instructions = [rng.pick(ASKS)]; };
const idea: Change = (g, rng) => { const id = rng.pick(IDEA_IDS), at = g.ideas!.findIndex((x) => x.id === id); if (at >= 0) g.ideas!.splice(at, 1); else g.ideas!.push({ id, often: rng.next() < 0.7 }); };
const role: Change = (g, rng) => { const p = g.players[rng.int(0, 10)]!, withBall = rng.next() < 0.5, key = withBall ? 'withBall' : 'withoutBall'; p[key] = anyRole(rng, slotsOf(g.shape[key])[p.slot]!, withBall); };
const setting: Change = (g, rng) => { const k = rng.pick(KEYS); (g.instructions as Told)[k] = rng.pick(FILE_VALUES[k] as readonly unknown[]); };
const goes: Change = (g, rng) => { const p = g.players[rng.int(1, 10)]!; if (p.goes !== undefined && rng.next() < 0.4) delete p.goes; else p.goes = rng.int(0, 3) as 0; };
const piece: Change = (g, rng) => { const k = rng.pick(SETS); (g.setPieces as Told)[k] = rng.pick(FILE_SET_PIECES[k] as readonly unknown[]); };
const shape: Change = (g, rng) => { const to = rng.pick(READY_MADE); if (rng.next() < 0.5) g.shape.withBall = pairUp(g.shape.withoutBall, to); else { g.shape.withoutBall = to; g.shape.withBall = pairUp(to, g.shape.withBall); } settle(g); };
const nudge: Change = (g, rng) => { const key = rng.next() < 0.6 ? 'withBall' : 'withoutBall'; g.shape[key] = moveTo(g.shape[key], rng.int(1, 10), rng.int(1, 5) * 10 + rng.int(1, 5)); settle(g); };
/** each as often as it has something to offer */
const CHANGES: [Change, number][] = [[setting, 34], [role, 24], [idea, 9], [personal, 9], [goes, 9], [nudge, 7], [piece, 4], [shape, 4]];
const TOTAL = CHANGES.reduce((a, [, w]) => a + w, 0);
export function changed(g: Genes, rng: Rng, times: number, lockShape = false): Genes {
  const out = structuredClone(g);
  const pool = lockShape ? CHANGES.filter(([fn]) => fn !== shape && fn !== nudge) : CHANGES;
  const total = pool.reduce((a, [, w]) => a + w, 0);
  for (let i = 0; i < times; i++) { let roll = rng.next() * total; pool.find(([, w]) => (roll -= w) < 0)![0](out, rng); }
  return out;
}
/** Two good ones together: the shapes and men of one, and each instruction from either */
function crossed(a: Genes, b: Genes, rng: Rng): Genes {
  const out = structuredClone(a), told = out.instructions as Told, set = out.setPieces as Told;
  for (const k of KEYS) if (rng.next() < 0.5) told[k] = (b.instructions as Told)[k];
  for (const k of SETS) if (rng.next() < 0.5) set[k] = (b.setPieces as Told)[k];
  if (rng.next() < 0.5) out.ideas = structuredClone(b.ideas);
  return settle(out);
}
function madeUp(rng: Rng, lockShape?: string): Genes {
  const out = lockShape ?? rng.pick(READY_MADE), g = plain(out, lockShape ? lockShape : (rng.next() < 0.4 ? out : pairUp(out, rng.pick(READY_MADE)))), told = g.instructions as Told, set = g.setPieces as Told;
  for (const k of KEYS) if (rng.next() < 0.6) told[k] = rng.pick(FILE_VALUES[k] as readonly unknown[]);
  for (const k of SETS) if (rng.next() < 0.6) set[k] = rng.pick(FILE_SET_PIECES[k] as readonly unknown[]);
  for (const p of g.players) { if (rng.next() < 0.6) p.withBall = anyRole(rng, p.withBall.position as Position, true); if (rng.next() < 0.6) p.withoutBall = anyRole(rng, p.withoutBall.position as Position, false); if (p.slot && rng.next() < 0.2) p.instructions = [rng.pick(ASKS)]; if (p.slot && rng.next() < 0.2) p.goes = rng.int(0, 3) as 0; }
  for (let n = rng.int(0, 3); n > 0; n--) idea(g, rng);
  return settle(g);
}
/** What goes to the match and into the download: only what differs from normal is worth a line, and the style the team learns fits the way it plays */
export function fileOf(g: Genes, name = 'Found', notes?: string, lockStyle?: string): string {
  const f = structuredClone(g); f.name = name; f.style = (lockStyle as Genes['style']) || ownStyle(g); if (notes) f.notes = notes; else delete f.notes;
  return JSON.stringify(f);
}

/* ---- the model: what each thing a tactic can say is worth ---- */
/** Everything about a tactic as names and amounts. `=` a choice, `*` two scales together. */
export function traitsOf(g: Genes): Map<string, number> {
  const out = new Map<string, number>(), add = (k: string, v = 1) => out.set(k, (out.get(k) ?? 0) + v), told = g.instructions as Told, set = g.setPieces as Told;
  for (const k of KEYS) if (told[k] !== NORMAL[k]) add(`${k}=${String(told[k])}`);
  for (const k of SETS) if (set[k] !== undefined && set[k] !== SET_NORMAL[k]) add(`set ${k}=${String(set[k])}`);
  const at = SCALES.map((k) => (k === 'ment' ? (told[k] as number) : (told[k] as number) - 1));
  for (let i = 0; i < SCALES.length; i++) for (let j = i + 1; j < SCALES.length; j++) if (at[i]! * at[j]!) add(`${SCALES[i]}*${SCALES[j]}`, at[i]! * at[j]!);
  add(`without the ball=${shapeName(g.shape.withoutBall)}`); add(`with the ball=${shapeName(g.shape.withBall)}`);
  for (const [key, label] of [['withBall', 'with'], ['withoutBall', 'without']] as const) for (const s of spotsOf(g.shape[key])) add(`men ${label} row ${Math.floor(s / 10)}`, 0.5);
  for (const p of g.players) {
    const a = KIND[p.withBall.position as Position], b = KIND[p.withoutBall.position as Position];
    add(`${a}: ${p.withBall.role}`, 0.6); if (p.withBall.duty) add(`${a}: ${p.withBall.duty > 0 ? 'attack' : 'defend'}`, 0.5);
    if (p.withoutBall.role !== 'hold shape') add(`${b}, without the ball: ${p.withoutBall.role}`, 0.6); if (p.withoutBall.duty) add(`${b}, without the ball: ${p.withoutBall.duty > 0 ? 'higher' : 'deeper'}`, 0.5);
    if (p.goes !== undefined) add(`${a}: goes ${p.goes}`, 0.6);
    for (const q of p.instructions ?? []) add(`${a}: told "${String(q)}"`, 0.6);
  }
  for (const x of g.ideas ?? []) add(`idea: ${x.id}`, x.often ? 1 : 0.5);
  return out;
}
/** Ridge regression: every trait is worth nothing until matches say otherwise */
export class Model {
  names = new Map<string, number>(); #rows: { at: [number, number][]; n: number; sum: number }[] = []; weights: Float64Array = new Float64Array(0); #inv?: Float64Array[]; middle = 0;
  /** `noise`: how much one match varies. `size`: how much one trait is usually worth. */
  noise: number; size: number;
  constructor(noise: number, size: number) { this.noise = noise; this.size = size; }
  row(g: Genes) { const at = [...traitsOf(g)].map(([k, v]): [number, number] => { let i = this.names.get(k); if (i === undefined) this.names.set(k, (i = this.names.size)); return [i, v]; }), r = { at, n: 0, sum: 0 }; this.#rows.push(r); return r; }
  /** the same for a tactic that has not played: traits nobody has tried count for nothing */
  guess(g: Genes): number { let v = this.middle; for (const [k, x] of traitsOf(g)) { const i = this.names.get(k); if (i !== undefined && i < this.weights.length) v += this.weights[i]! * x; } return v; }
  of(r: { at: [number, number][] }): number { let v = this.middle; for (const [i, x] of r.at) if (i < this.weights.length) v += this.weights[i]! * x; return v; }
  /** Rows count by how sure they are: even an endlessly tested tactic says little about its parts, since they also work together (`apart`) */
  learn(apart: number): void {
    const d = this.names.size + 1, A = Array.from({ length: d }, () => new Float64Array(d)), b = new Float64Array(d), s2 = this.noise ** 2;
    for (const r of this.#rows) if (r.n) {
      const w = 1 / (s2 / r.n + apart ** 2), y = r.sum / r.n, all = [[d - 1, 1] as [number, number], ...r.at];
      for (const [i, x] of all) { b[i]! += w * x * y; const Ai = A[i]!; for (const [j, z] of all) Ai[j]! += w * x * z; }
    }
    for (let i = 0; i < d; i++) A[i]![i]! += i === d - 1 ? 1e-6 : 1 / this.size ** 2;
    // Cholesky: A = L L'
    for (let i = 0; i < d; i++) { const Li = A[i]!; for (let j = 0; j <= i; j++) { const Lj = A[j]!; let s = Li[j]!; for (let k = 0; k < j; k++) s -= Li[k]! * Lj[k]!; Li[j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / Lj[j]!; } }
    this.#inv = A;
    const x = this.#solve(b); this.middle = x[d - 1]!; this.weights = x.slice(0, d - 1);
  }
  #solve(b: Float64Array): Float64Array {
    const L = this.#inv!, d = L.length, x = Float64Array.from(b);
    for (let i = 0; i < d; i++) { let s = x[i]!; const Li = L[i]!; for (let k = 0; k < i; k++) s -= Li[k]! * x[k]!; x[i] = s / Li[i]!; }
    for (let i = d - 1; i >= 0; i--) { let s = x[i]!; for (let k = i + 1; k < d; k++) s -= L[k]![i]! * x[k]!; x[i] = s / L[i]![i]!; }
    return x;
  }
  /** What a trait is worth, and how unsure that is */
  worth(name: string): { v: number; se: number } | undefined { const i = this.names.get(name); if (i === undefined || i >= this.weights.length) return undefined; const e = new Float64Array(this.#inv!.length); e[i] = 1; return { v: this.weights[i]!, se: Math.sqrt(Math.max(0, this.#solve(e)[i]!)) }; }
}

/* ---- what matches add up to ---- */
export interface Sum { n: number; y: number; y2: number; pts: number; pts2: number; w: number; d: number; l: number; gf: number; ga: number; xf: number; xa: number; energy: number; /** by the style of the opponent: matches and value */ by: [number, number][] }
export const nothing = (): Sum => ({ n: 0, y: 0, y2: 0, pts: 0, pts2: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, xf: 0, xa: 0, energy: 0, by: STYLES.map(() => [0, 0]) });
/** The value of one match, in goals: mostly the chances, a little the result, because a tactic can also be good at taking them */
export const valueOf = (o: One): number => 0.8 * (o.xf - o.xa) + 0.2 * (o.gf - o.ga);
export function count(s: Sum, o: One): void {
  const y = valueOf(o), p = o.gf > o.ga ? 3 : o.gf === o.ga ? 1 : 0; s.n++; s.y += y; s.y2 += y * y; s.pts += p; s.pts2 += p * p; s[p === 3 ? 'w' : p ? 'd' : 'l']++; s.gf += o.gf; s.ga += o.ga; s.xf += o.xf; s.xa += o.xa; s.energy += o.energy; const b = s.by[o.style]!; b[0]++; b[1] += y;
}
export const mean = (s: Sum): number => s.y / Math.max(1, s.n);
export const unsure = (s: Sum): number => (s.n < 2 ? 9 : Math.sqrt(Math.max(0, s.y2 / s.n - mean(s) ** 2) / (s.n - 1)));
export const points = (s: Sum): { v: number; se: number } => { const v = s.pts / Math.max(1, s.n); return { v, se: s.n < 2 ? 9 : Math.sqrt(Math.max(0, s.pts2 / s.n - v * v) / (s.n - 1)) }; };

/* ---- the search ---- */
export type Phase = 'look' | 'climb' | 'final' | 'proof' | 'why' | 'done';
/** When each part of the time is over */
const ENDS: [Phase, number][] = [['look', 0.22], ['climb', 0.62], ['final', 0.7], ['proof', 0.88], ['why', 1]];
export const SAYS: Record<Phase, string> = { look: 'Trying very different tactics', climb: 'Improving the best ones', final: 'Choosing the winners', proof: 'Proving them in new matches', why: 'Finding out what does it', done: 'Done' };
interface Cand { g: Genes; text: string; row: ReturnType<Model['row']>; s: Sum; out: number; next: number }
interface Trial { key: string; text?: string; gap: number; s: Sum; next: number; weight: number }
export interface Task { id: number; job: Job }
export interface Winner { file: Genes; name: string; proof: Sum; /** what the search thought of it, before the proof */ thought: number; /** points of rating that better players would need to do the same */ worth: number; worthSe: number; verdict: string }
export interface Part { what: string; /** how much of its value goes when this is put back to normal, in goals a match */ loss: number; se: number }
export interface Found { winners: Winner[]; parts: Part[]; rewards: { name: string; v: number; se: number }[]; /** AI managers with players 8 better */ better: Sum; matches: number; tactics: number; seconds: number; gap: number }
export interface Options { seconds: number; gap?: number; seed: number; /** at most this many, three if not said */ winners?: number; rng: Rng; /** optional imported real squad */ team?: ImportedTeam; /** optional locked shape or style */ lock?: { shape?: string; style?: string } }
/** matches in one task: one against every style of play */
export const BATCH = STYLES.length;
export const PROOF_FROM = 1_000_000, BETTER = 8;
/** How much a tactic differs from the sum of its parts, in goals. And what one part is usually worth. */
/** fewer matches than this prove nothing: a slow computer gets fewer winners and a little more time instead */
const LEAST = { proof: 96, better: 72, why: 48 };
const APART = 0.2, PART = 0.12, NOISE = 1.4;

const partsOf = (g: Genes): [string, (x: Genes) => void][] => {
  const told = g.instructions as Told, out: [string, (x: Genes) => void][] = [];
  for (const k of KEYS) if (told[k] !== NORMAL[k]) out.push([`${k}=${String(told[k])}`, (x) => { (x.instructions as Told)[k] = NORMAL[k]; }]);
  if (g.shape.withBall !== g.shape.withoutBall) out.push(['shape with the ball', (x) => { x.shape.withBall = x.shape.withoutBall; settle(x); }]);
  if (g.shape.withoutBall !== '4-4-2') out.push(['shape without the ball', (x) => { x.shape.withoutBall = pairUp(x.shape.withBall, '4-4-2'); settle(x); }]);
  out.push(['roles with the ball', (x) => { for (const p of x.players) p.withBall = plainRole(p.withBall.position as Position, true); }], ['jobs without the ball', (x) => { for (const p of x.players) p.withoutBall = plainRole(p.withoutBall.position as Position, false); }]);
  if (g.players.some((p) => p.instructions)) out.push(['personal instructions', (x) => { for (const p of x.players) delete p.instructions; }]);
  if (g.players.some((p) => p.goes !== undefined)) out.push(['who goes forward', (x) => { for (const p of x.players) delete p.goes; }]);
  if (g.ideas?.length) out.push(['attacking ideas', (x) => { x.ideas = []; }]);
  if (SETS.some((k) => (g.setPieces as Told)[k] !== SET_NORMAL[k])) out.push(['set pieces', (x) => { x.setPieces = { ...SET_NORMAL } as Genes['setPieces']; }]);
  return out;
};
/** How many things two tactics say differently, out of about forty */
export function apart(a: Genes, b: Genes): number { const x = traitsOf(a), y = traitsOf(b); let n = 0; for (const k of new Set([...x.keys(), ...y.keys()])) if (!k.includes('*') && Math.abs((x.get(k) ?? 0) - (y.get(k) ?? 0)) > 0.3) n++; return n; }

export class Search {
  phase: Phase = 'look'; matches = 0; refused = 0; model = new Model(NOISE, PART); /** proved or being proved */ proofs: Trial[] = []; better: Trial = { key: 'better', gap: BETTER, s: nothing(), next: PROOF_FROM, weight: 0.8 }; whys: Trial[] = [];
  #o: Options; #pool: Cand[] = []; #seen = new Set<string>(); #tasks = new Map<number, { c?: Cand; t?: Trial; n: number }>(); #id = 0; #since = 0; #chosen: Cand[] = []; #finalists: Cand[] = []; #age = 0;
  constructor(o: Options) { this.#o = o; }
  get tactics(): number { return this.#pool.filter((c) => c.s.n).length; }
  /** Best guess of a tactic's value and how unsure it is: its own matches, leaning on the model while they are few */
  #think(c: Cand): { v: number; se: number } { const own = NOISE ** 2 / Math.max(1e-9, c.s.n), prior = (APART * 1.3) ** 2, w = c.s.n ? prior / (prior + own) : 0; return { v: w * mean(c.s) + (1 - w) * this.model.of(c.row), se: Math.sqrt(c.s.n ? (prior * own) / (prior + own) : prior) }; }
  leaders(n: number): { g: Genes; v: number; se: number; n: number }[] { return this.#pool.filter((c) => c.s.n >= BATCH).map((c) => ({ g: c.g, ...this.#think(c), n: c.s.n })).sort((a, b) => b.v - a.v).slice(0, n); }
  #enter(g: Genes): Cand | undefined {
    const text = fileOf(g, 'Found', undefined, this.#o.lock?.style); if (this.#seen.has(text)) return undefined; this.#seen.add(text);
    const c: Cand = { g, text, row: this.model.row(g), s: nothing(), out: 0, next: 0 }; this.#pool.push(c); return c;
  }
  #start(): Genes {
    const { rng } = this.#o, lockShape = this.#o.lock?.shape;
    if (rng.next() < 0.55) return madeUp(rng, lockShape);
    const out = lockShape ?? rng.pick(READY_MADE), g = plain(out, lockShape ? lockShape : (rng.next() < 0.5 ? out : pairUp(out, rng.pick(READY_MADE))));
    return changed(g, rng, rng.int(8, 22), Boolean(lockShape));
  }
  #child(): Genes {
    const { rng } = this.#o, lockShape = Boolean(this.#o.lock?.shape), top = this.#pool.filter((c) => c.s.n).map((c) => ({ c, v: this.#think(c).v })).sort((a, b) => b.v - a.v).slice(0, 16), one = () => top[Math.floor(rng.next() ** 1.6 * top.length)]!.c.g;
    if (!top.length) return this.#start();
    // many are thought of, one is played: the model says which looks best, and a little luck keeps them different
    let best: Genes | undefined, most = -Infinity;
    for (let i = 0; i < 50; i++) { const g = changed(rng.next() < 0.25 ? crossed(one(), one(), rng) : one(), rng, rng.int(1, 5), lockShape), v = this.model.guess(g) + rng.normal(0, 0.07); if (v > most) { most = v; best = g; } }
    return best!;
  }
  /** `done` is the part of the time that is over, from 0 to 1 */
  #move(done: number): void {
    const now = ENDS.find(([, e]) => done < e)?.[0] ?? 'done';
    if (now === this.phase || this.phase === 'done') return;
    if (this.phase === 'proof' && (this.better.next - PROOF_FROM < LEAST.better || this.proofs.some((p) => p.next - PROOF_FROM < LEAST.proof))) return;
    const order = ENDS.map(([p]) => p as Phase), was = order.indexOf(this.phase), is = now === 'done' ? order.length : order.indexOf(now);
    for (let i = was + 1; i <= is; i++) {
      this.phase = order[i] ?? 'done';
      this.model.learn(APART);
      if (this.phase === 'final') this.#finalists = this.#pool.filter((c) => c.s.n).map((c) => ({ c, v: this.#think(c).v })).sort((a, b) => b.v - a.v).slice(0, 10).map((x) => x.c);
      if (this.phase === 'proof') this.#choose(this.matches / Math.max(0.01, done));
      if (this.phase === 'why') this.#ask((this.matches / Math.max(0.01, done)) * Math.max(0, 1 - done));
    }
  }
  /** `all`: the matches this computer will manage in the whole time */
  #choose(all: number): void {
    const many = Math.max(1, Math.min(this.#o.winners ?? 3, Math.floor((all * 0.18 - LEAST.better) / LEAST.proof)));
    const from = (this.#finalists.length ? this.#finalists : this.#pool).map((c) => ({ c, ...this.#think(c) })).sort((a, b) => b.v - a.v);
    for (const least of [12, 6, 0]) for (const { c } of from) if (this.#chosen.length < many && !this.#chosen.includes(c) && this.#chosen.every((d) => apart(c.g, d.g) >= least)) this.#chosen.push(c);
    this.proofs = this.#chosen.map((c, i) => ({ key: `winner ${i}`, text: c.text, gap: this.#o.gap ?? 0, s: nothing(), next: PROOF_FROM, weight: 1 }));
  }
  #first(): number { let b = 0; this.proofs.forEach((p, i) => { if (mean(p.s) > mean(this.proofs[b]!.s)) b = i; }); return b; }
  /** `left`: the matches there is still time for */
  #ask(left: number): void {
    const g = this.#chosen[this.#first()]?.g; if (!g) return;
    this.whys = partsOf(g).map(([what, put]) => { const x = structuredClone(g); put(x); return { x, what, gain: this.model.guess(g) - this.model.guess(x) }; }).sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain)).slice(0, Math.min(10, Math.floor(left / LEAST.why))).map(({ x, what }) => ({ key: what, text: fileOf(x), gap: this.#o.gap ?? 0, s: nothing(), next: PROOF_FROM, weight: 1 }));
  }
  #give(from: { next: number; text?: string }, as: { c?: Cand; t?: Trial }, gap: number): Task { const id = this.#id++, job: Job = { ...(from.text !== undefined && { tactic: from.text }), from: from.next, n: BATCH, gap, ...(this.#o.team ? { team: this.#o.team } : {}) }; from.next += BATCH; if (as.c) as.c.out++; this.#tasks.set(id, { ...as, n: BATCH }); return { id, job }; }
  next(done: number): Task | undefined {
    this.#move(done);
    const { rng } = this.#o, gap = this.#o.gap ?? 0;
    if (this.phase === 'done') return undefined;
    if (this.phase === 'proof' || this.phase === 'why') {
      const all = this.phase === 'proof' ? [...this.proofs, this.better] : this.whys, t = all.reduce<Trial | undefined>((a, b) => (!a || (b.next - PROOF_FROM) / b.weight < (a.next - PROOF_FROM) / a.weight ? b : a), undefined);
      return t && this.#give(t, { t }, t.gap);
    }
    if (this.phase === 'final') { const c = this.#finalists.map((q) => ({ q, ...this.#think(q) })).sort((a, b) => b.v + 1.2 * b.se / (1 + b.q.out) - a.v - (1.2 * a.se) / (1 + a.q.out))[0]?.q; if (c) return this.#give(c, { c }, gap); }
    if (this.phase === 'climb') {
      if (this.#since > 150) { this.model.learn(APART); this.#since = 0; }
      if (rng.next() < 0.5) {
        // another look at one that may be the best
        const c = this.#pool.filter((q) => q.s.n && !q.out && q.s.n < 150).map((q) => { const t = this.#think(q); return { q, v: t.v + 0.8 * t.se }; }).sort((a, b) => b.v - a.v)[0]?.q;
        if (c) return this.#give(c, { c }, gap);
      }
    }
    for (let i = 0; i < 20; i++) { const c = this.#enter(this.phase === 'climb' ? this.#child() : this.#start()); if (c) return this.#give(c, { c }, gap); }
    return undefined;
  }
  /** What came of a task. No result: the game does not accept that tactic. */
  done(id: number, res: One[] | undefined): void {
    const x = this.#tasks.get(id); if (!x) return; this.#tasks.delete(id);
    if (x.c) x.c.out--;
    if (!res) { this.refused++; if (x.c) this.#pool.splice(this.#pool.indexOf(x.c), 1); return; }
    this.matches += res.length; this.#since += res.length;
    if (x.c) for (const o of res) { count(x.c.s, o); x.c.row.n++; x.c.row.sum += valueOf(o); } else for (const o of res) count(x.t!.s, o);
  }
  result(seconds: number): Found {
    this.model.learn(APART);
    const used = new Set<string>(), gap = this.#o.gap ?? 0;
    const winners = this.#chosen.map((c, i): Winner => { const proof = this.proofs[i]!.s, [worth, worthSe] = inRating(proof, this.better.s, gap); let name = nameOf(c.g); for (let n = 2; used.has(name); n++) name = `${nameOf(c.g).slice(0, 29 - String(n).length)} ${n}`; used.add(name); return { file: c.g, name, proof, thought: this.#think(c).v, worth, worthSe, verdict: verdict(worth, worthSe) }; }).filter((w) => w.proof.n).sort((a, b) => mean(b.proof) - mean(a.proof));
    const top = this.proofs[this.#first()]?.s ?? nothing();
    const parts = this.whys.filter((w) => w.s.n >= BATCH).map((w): Part => ({ what: w.key, loss: mean(top) - mean(w.s), se: Math.hypot(unsure(top), unsure(w.s)) })).sort((a, b) => b.loss - a.loss);
    const rewards = [...this.model.names.keys()].filter((k) => !k.includes('*') && !k.startsWith('men ')).flatMap((name) => { const w = this.model.worth(name); return w && Math.abs(w.v) > 2 * w.se ? [{ name, ...w }] : []; }).sort((a, b) => Math.abs(b.v) / b.se - Math.abs(a.v) / a.se).slice(0, 24).sort((a, b) => b.v - a.v);
    return { winners, parts, rewards, better: this.better.s, matches: this.matches, tactics: this.tactics, seconds, gap };
  }
}
/** Goals a match as points of rating, by what players 8 points better bring. That yardstick is measured too, so its own doubt counts. */
export function inRating(s: Sum, better: Sum, gap: number): [worth: number, se: number] { const slope = Math.max(0.02, mean(better) / BETTER), all = mean(s) / slope; return [all - gap, Math.hypot(unsure(s) / slope, (all * unsure(better)) / BETTER / slope)]; }
/** In words. Only what the proof is sure of counts, so a lucky one is never called broken. */
export function verdict(worth: number, se: number): string { const sure = worth - 1.64 * se; return sure >= 8 ? 'Broken' : sure >= 4 ? 'Overpowered' : sure >= 1.5 ? 'Strong' : worth + 1.64 * se < -1.5 ? 'Weak' : worth >= 3 ? 'Promising, not proved' : se > 2.5 ? 'Not sure yet' : 'Fair'; }
export function nameOf(g: Genes): string { const a = shapeName(g.shape.withBall), b = shapeName(g.shape.withoutBall); return `${ownStyle(g)} ${a === b ? a : `${b} > ${a}`}`.replace(/^./, (c) => c.toUpperCase()).slice(0, 30); }
/** Slots as the file says them, for people */
export const lineOf = (p: FilePlayer): string => `${p.withBall.position} ${p.withBall.role}${p.withBall.duty ? (p.withBall.duty > 0 ? ' (attack)' : ' (defend)') : ''} / ${p.withoutBall.role}${p.goes !== undefined ? `, goes ${['stays back', 'supports', 'joins in', 'into the box'][p.goes]}` : ''}${p.instructions?.length ? `, ${p.instructions.join(', ')}` : ''}`;
