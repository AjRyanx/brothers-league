/** Making chances: who goes how far when the attack reaches their goal, and the ideas a team attacks with. The match, the pitch on the Team page and the table all ask this file, so they cannot disagree. */
import type { Position } from '@bl/shared';
import { placesOf, slotsOf } from './formations.ts';
import type { Building } from './build.ts';
import type { RoleId } from './roles.ts';
import type { Group, Skill, SquadPlayer, Tactics } from './types.ts';

/** 0 stays back, 1 supports behind the ball, 2 joins in at their box, 3 goes into the box */
export type Far = 0 | 1 | 2 | 3;
export type IdeaId = 'overlap' | 'underlap' | 'cut-back' | 'through ball' | 'one-two' | 'free the winger' | 'target man' | 'late runners';
/** One idea: `who` is the slot of the man it is for, or `any` for anyone on the pitch. Without `mine` the assistant picked him, and picks again when men change places. */
export interface Idea { id: IdeaId; often: boolean; who?: number; mine?: boolean; any?: boolean }
/** How attacks end, on top of how they start. Everything left out is normal. */
export interface Finishing extends Building {
  /** 0 shoot and cross early, 1 normal, 2 work it into the box */
  patience?: 0 | 1 | 2;
  crossFrom?: 'early' | 'any' | 'line';
  crossKind?: 'high' | 'low' | 'cut' | 'any';
  crossAim?: 'near' | 'far' | 'any';
  /** 0 seldom, 1 normal, 2 often */
  longShots?: 0 | 1 | 2;
  /** the style keeps both full-backs at home. An idea or the manager's own word comes first. */
  backsStay?: boolean;
}
const BACKS: Position[] = ['RB', 'LB', 'RWB', 'LWB'], WIDE: Position[] = ['RM', 'LM', 'RW', 'LW'], MIDDLE: Position[] = ['CM', 'AM', 'DM'];
export const PATTERNS: Record<IdeaId, { positions: Position[]; /** what he needs, most important first */ needs: (Skill | 'cro')[]; /** how far it takes him */ far?: Far; /** the least he must go forward for it to work */ least: Far; /** whether "Anyone" (any eligible player on the pitch) is allowed */ allowAny?: boolean; /** settings it cannot do without */ holds?: Finishing }> = {
  overlap: { positions: [...BACKS, 'RM', 'LM'], needs: ['pac', 'cro', 'sta'], far: 2, least: 2 },
  underlap: { positions: [...BACKS, ...MIDDLE], needs: ['pac', 'pas', 'sta'], far: 2, least: 2 },
  'cut-back': { positions: [...WIDE, ...BACKS], needs: ['pac', 'tec', 'cro'], least: 2, allowAny: true, holds: { crossFrom: 'line', crossKind: 'cut' } },
  'through ball': { positions: ['ST', ...WIDE, 'AM', 'CM'], needs: ['pac', 'sho'], least: 2, allowAny: true },
  'one-two': { positions: ['AM', 'CM', 'DM', 'ST', ...WIDE, ...BACKS], needs: ['tec', 'pas'], least: 1, allowAny: true },
  'free the winger': { positions: [...WIDE, 'RWB', 'LWB'], needs: ['tec', 'pac'], least: 1, allowAny: true, holds: { switches: 2 } },
  'target man': { positions: ['ST', 'AM'], needs: ['str', 'tec'], least: 2, holds: { pressed: 'over' } },
  'late runners': { positions: [...MIDDLE, 'RWB', 'LWB', 'RM', 'LM'], needs: ['sho', 'sta'], far: 3, least: 3 },
};
export const IDEA_IDS = Object.keys(PATTERNS) as IdeaId[];
type Told = Pick<Tactics, 'form' | 'formIn' | 'roles' | 'rolesIn' | 'duty' | 'dutyIn' | 'far' | 'near' | 'ideas' | 'backsStay'>;
/** How far a man goes when nobody says anything: his role decides */
export function usualFar(pos: Position, group: Group, high: number, role: RoleId | undefined, duty: number, roleFar = 1): Far {
  const far = (r: RoleId | undefined, d: number): Far => {
    if (group === 'GK' || group === 'DC' || r === 'anchor') return 0;
    if (group === 'FB') return d < 0 ? 0 : d > 0 ? 2 : 1;
    if (group === 'ST') return r === 'deep-lying forward' ? 2 : 3;
    if (group === 'WG') return d < 0 || r === 'wide playmaker' ? 1 : r === 'inside forward' ? 3 : 2;
    if (d < 0) return pos === 'DM' ? 0 : 1;
    return r === 'box-to-box' || r === 'attacking midfielder' ? 3 : high > 0.38 ? 2 : 1;
  };
  if (roleFar >= 1) return far(role, duty);
  const base = far(undefined, 0), full = far(role, duty);
  // "go forward" and "stay back" are the manager's own words: they always count for one step, however little a role weighs
  const asked = Math.sign(full - base) * (duty && roleFar > 0 ? 1 : 0), told = (full - base) * Math.max(0, roleFar);
  return (base + (Math.abs(told) < 1 && asked ? asked : Math.round(told))) as Far;
}
/** What a spot near their goal means for how far he goes */
export const farOfSpot = (spot: number): Far => ([0, 1, 1, 2, 3] as const)[Math.floor(spot / 10) - 1] ?? 1;
/** Where the 25 spots near their goal are, in metres from his own goal line and from the left touchline */
export const nearSpot = (spot: number): [number, number] => [[46, 62, 74, 85, 95][Math.floor(spot / 10) - 1]!, [6, 20, 34, 48, 62][(spot % 10) - 1]!];
export interface Task { far: Far; /** what decided it: his role, the manager, an idea, or the rule that two men stay */ why: 'role' | 'you' | 'rule' | 'style' | IdeaId; /** what his role would have him do */ usual: Far; /** he is one of the last row, on the defensive line. Others who stay stand in front of it. */ row: boolean; /** he keeps to it strictly: somebody said so, or his role is one that comes inside */ firm: boolean }
/** Who does what when you attack near their goal, slot by slot */
export function whoDoes(tac: Told, roleFar = 1, ideaShape = 1): Task[] { const roles = tac.rolesIn || tac.roles; return tasks(tac, roleFar, ideaShape).map((j, i) => ({ ...j, firm: j.why !== 'role' || roles?.[i] === 'inverted full-back' || roles?.[i] === 'wide playmaker' })); }
function tasks(tac: Told, roleFar: number, ideaShape: number): Omit<Task, 'firm'>[] {
  const form = tac.formIn || tac.form, places = placesOf(form), slots = slotsOf(form), roles = tac.rolesIn || tac.roles, duty = tac.dutyIn || tac.duty;
  const jobs = places.map(([group, high], i): Omit<Task, 'firm'> => {
    const usual = usualFar(slots[i]!, group, high, roles?.[i], duty?.[i] ?? 0, roleFar), row = group === 'DC' || (group === 'FB' && roles?.[i] !== 'inverted full-back'), spot = tac.near?.[i], own = i ? tac.far?.[i] : undefined;
    if (i && spot) return { far: farOfSpot(spot), why: 'you', usual, row };
    if (own !== undefined && own !== null) return { far: own, why: 'you', usual, row };
    const idea = ideaShape > 0 ? tac.ideas?.find((x) => x.who === i && PATTERNS[x.id].far !== undefined && PATTERNS[x.id].far! > usual) : undefined;
    return idea ? { far: PATTERNS[idea.id].far!, why: idea.id, usual, row } : tac.backsStay && group === 'FB' && usual ? { far: 0, why: 'style', usual, row } : { far: usual, why: 'role', usual, row };
  });
  // at least two stay back, whatever anybody says: the deepest, and first those the manager has not told anything else
  const order = places.map(([, high], i) => ({ i, high })).slice(1).sort((a, b) => Number(jobs[a.i]!.why === 'you') - Number(jobs[b.i]!.why === 'you') || a.high - b.high || a.i - b.i);
  for (const { i } of order) { if (jobs.slice(1).filter((j) => j.far === 0).length >= 2) break; if (jobs[i]!.far) jobs[i] = { ...jobs[i]!, far: 0, why: 'rule' }; }
  return jobs;
}
/** Metres from the own goal to the last row while the team has the ball. Only the defensive line and the place of the ball decide it. */
export const lastRow = (line: number, ball: number): number => 15.5 + ball / 3 + (line - 1) * 8.5 * Math.max(0.35, Math.min(1, (ball - 5) / 28));
/** Those who stay but are no defenders stand this far in front of the last row */
export const IN_FRONT = 9;
/** How well he suits an idea: the average of what it needs, the first counting double */
export function ideaFit(q: Pick<SquadPlayer, 's' | 'cro'>, id: IdeaId): number { const v = PATTERNS[id].needs.map((k) => (k === 'cro' ? (q.cro ?? q.s.pas) : q.s[k])); return (v.reduce((a, b) => a + b, 0) + v[0]!) / (v.length + 1); }
/** The slots that could do it, from where they stand with the ball, best first */
export function ideaMen(tac: Told, id: IdeaId, men: readonly Pick<SquadPlayer, 's' | 'cro'>[]): number[] {
  const slots = slotsOf(tac.formIn || tac.form);
  return slots.flatMap((p, i) => (PATTERNS[id].positions.includes(p) ? [i] : [])).sort((a, b) => ideaFit(men[b]!, id) - ideaFit(men[a]!, id) || a - b);
}
/** Gives every idea its man. A man (or "anyone") the manager chose is kept while he stands where the job is. Two ideas share a man only when there is nobody else. */
export function castIdeas(tac: Told, men: readonly Pick<SquadPlayer, 's' | 'cro'>[]): Idea[] {
  const ideas = tac.ideas ?? [], slots = slotsOf(tac.formIn || tac.form), can = (x: Idea) => !!x.mine && ((x.any && !!PATTERNS[x.id].allowAny) || (x.who !== undefined && PATTERNS[x.id].positions.includes(slots[x.who]!))), taken = new Set(ideas.filter((x) => can(x) && x.who !== undefined).map((x) => x.who!)), goes = whoDoes(tac);
  return ideas.map((x) => {
    if (can(x)) return x;
    const all = ideaMen(tac, x.id, men), free = all.filter((i) => !taken.has(i));
    // somebody whose role takes him far enough for it, unless the idea itself sends him
    const who = free.find((i) => PATTERNS[x.id].far !== undefined || goes[i]!.far >= PATTERNS[x.id].least) ?? free[0] ?? all[0]; if (who !== undefined) taken.add(who);
    return { id: x.id, often: x.often, ...(who !== undefined && { who }) };
  });
}
/** The settings that count: an idea holds what it needs, the first one chosen wins, then the manager's own */
export function finishingOf(tac: Finishing & Pick<Tactics, 'ideas'>, ideaShape = 1): Required<Finishing> & { by: Partial<Record<keyof Finishing, IdeaId>> } {
  const out = { patience: tac.patience ?? 1, crossFrom: tac.crossFrom ?? 'any', crossKind: tac.crossKind ?? 'any', crossAim: tac.crossAim ?? 'any', longShots: tac.longShots ?? 1, keeperBall: tac.keeperBall ?? 'mixed', extra: tac.extra ?? 'none', pressed: tac.pressed ?? 'mixed', way: tac.way ?? 'any', switches: tac.switches ?? 1, takeOn: tac.takeOn ?? 1, backsStay: !!tac.backsStay, by: {} as Partial<Record<keyof Finishing, IdeaId>> };
  if (ideaShape > 0) for (const x of tac.ideas ?? []) if (x.often) for (const [k, v] of Object.entries(PATTERNS[x.id].holds ?? {}) as [keyof Finishing, never][]) if (!out.by[k]) { out[k] = v; out.by[k] = x.id; }
  return out;
}
/** Everything wrong with these choices. Never trusts what it is given. */
export function attackProblems(x: Finishing & { ideas?: unknown; far?: unknown; near?: unknown }): string[] {
  const out: string[] = [], slot = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) < 11, one = (v: unknown, of: readonly unknown[]) => v === undefined || of.includes(v), list = (v: unknown, ok: (e: unknown) => boolean) => v === undefined || (Array.isArray(v) && v.length <= 11 && v.every((e) => e === null || e === undefined || ok(e)));
  if (!one(x.backsStay, [true, false]) || !one(x.patience, [0, 1, 2]) || !one(x.longShots, [0, 1, 2]) || !one(x.crossFrom, ['early', 'any', 'line']) || !one(x.crossKind, ['high', 'low', 'cut', 'any']) || !one(x.crossAim, ['near', 'far', 'any'])) out.push('Unknown choice for making chances');
  const ideas = x.ideas as Idea[] | undefined;
  const key = (i: Idea) => `${i.id}:${i.any ? 'any' : i.who ?? ''}`;
  if (ideas !== undefined && (!Array.isArray(ideas) || ideas.length > IDEA_IDS.length * 10 || ideas.some((i) => !i || typeof i !== 'object' || !Object.hasOwn(PATTERNS, i.id) || typeof i.often !== 'boolean' || (i.any !== undefined && typeof i.any !== 'boolean') || (i.any && !PATTERNS[i.id].allowAny) || (i.any && i.who !== undefined) || (i.who !== undefined && !slot(i.who))) || new Set(ideas.map(key)).size !== ideas.length)) out.push('Unknown attacking idea');
  if (!list(x.far, (v) => [0, 1, 2, 3].includes(v as number))) out.push('Unknown choice in Who does what');
  if (!list(x.near, (v) => v === 0 || (Number.isInteger(v) && (v as number) >= 11 && (v as number) <= 55 && (v as number) % 10 >= 1 && (v as number) % 10 <= 5))) out.push('Unknown spot near their goal');
  const spots = Array.isArray(x.near) ? x.near.filter(Boolean) : []; if (new Set(spots).size !== spots.length) out.push('Two men have the same spot near their goal');
  return out;
}
