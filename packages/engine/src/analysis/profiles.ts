/** What a manager looks for in men's numbers: a few figures, each with a weight. Everybody who does that work gets a score from 0 to 100 for it. Plan: Moneyball (v1), section 9. */
import { createRng } from '@bl/shared';
import type { RoleId } from '../match/roles.ts';
import type { Staff } from '../world/opinion.ts';
import { ENOUGH, FIGURES, type FigureId, fits, type FigureKind, KEY, type Work } from './figures.ts';

/** some, much, very much */
export type Weight = 1 | 2 | 3;
export interface Part { id: FigureId; w: Weight }
export interface SearchProfile { id: number; name: string; work: Work; parts: Part[] }
const at = new Map<FigureId, number>(FIGURES.map((f, i) => [f.id, i])), kindOf = (id: FigureId): FigureKind | undefined => FIGURES[at.get(id) ?? -1];
/** In percent and in the order of `FIGURES`: how many of the men who do the same work are not better. Null: too little to say. */
export type Above = readonly (number | null)[];
export const PROFILE = {
  /** figures in a profile */ least: 3, most: 6, /** profiles one manager keeps */ kept: 12, /** men his scout follows at a time */ follows: 5,
  /** before this many matchdays last season says more */ early: 4, /** the scouts bring nobody on Mondays with a lower score */ good: 60,
  /** What is wrong with it, or nothing */
  wrong(work: Work, parts: readonly Part[]): string | undefined {
    if (parts.length < PROFILE.least || parts.length > PROFILE.most) return `A profile needs ${PROFILE.least} to ${PROFILE.most} numbers`;
    if (new Set(parts.map((p) => p.id)).size < parts.length) return 'Each number counts once';
    return parts.every((p) => { const f = kindOf(p.id); return !!f && fits(f, work) && [1, 2, 3].includes(p.w); }) ? undefined : 'One of these numbers makes no sense for that position';
  },
};
/** How well he fits: the average of his places, each by its weight. None if we know too little about half of it. */
export function scoreOf(parts: readonly Part[], above: Above): number | undefined {
  let sum = 0, has = 0, all = 0;
  for (const p of parts) { const v = above[at.get(p.id)!]; all += p.w; if (v !== null && v !== undefined) { sum += v * p.w; has += p.w; } }
  return has * 2 > all ? Math.round(sum / has) : undefined;
}
export const aboveIn = (above: Above, id: FigureId): number | undefined => above[at.get(id)!] ?? undefined;
/** How much two men who do the same work play alike, 0 to 100. Only figures that say something after a season count, for the rest is luck. Two men picked blindly come out near 40, the nearest of a whole division near 70 (measured). */
export function alike(work: Work, a: Above, b: Above): number | undefined {
  let sum = 0, n = 0;
  FIGURES.forEach((f, i) => { const x = a[i], y = b[i], need = ENOUGH[work][f.id] ?? 99; if (need > 30 || !fits(f, work) || x === null || y === null || x === undefined || y === undefined) return; const w = KEY[work].includes(f.id) ? 2 : 1; sum += Math.abs(x - y) * w; n += w; });
  return n ? Math.max(0, Math.round(100 - (1.7 * sum) / n)) : undefined;
}
/** How soon a figure means something: matches, or nothing if it is mostly luck for years */
/** 0: from the first day */
export const soonFor = (work: Work, id: FigureId): number | undefined => { const n = id === 'team' ? 0 : ENOUGH[work][id] ?? 99; return n > 50 ? undefined : n; };

const part = (text: string): Part[] => text.split(' ').map((t) => { const [id, w] = t.split(':') as [string, string]; return { id, w: Number(w) as Weight }; });
/** What a good analyst looks at for each role. The name of his club counts very much in all of them: measured over six leagues, a score without it buys worse men than goals and the name of the club do, and with it better ones. `npm run recruit` measures it. */
export const DRAFTS: Partial<Record<RoleId, { work: Work; parts: Part[] }>> = {
  goalkeeper: { work: 'GK', parts: part('team:3 claims:3 kept:2 sweeps:2 dropped:1') }, 'sweeper keeper': { work: 'GK', parts: part('team:3 sweeps:3 claims:2 kept:2 arrived:1') },
  'central defender': { work: 'CB', parts: part('team:3 tackled:3 beaten:3 cut:2 harder:1') }, 'ball-playing defender': { work: 'CB', parts: part('team:3 harder:3 ahead:3 tackled:2 beaten:1') },
  'full-back': { work: 'FB', parts: part('team:3 tackled:3 beaten:2 cut:2 ahead:1') }, 'wing-back': { work: 'FB', parts: part('team:3 chances:3 past:2 xa:2 tackled:1') }, 'inverted full-back': { work: 'FB', parts: part('team:3 harder:3 ahead:2 cut:2 tackled:1') },
  anchor: { work: 'DM', parts: part('team:3 beaten:3 tackled:2 harder:2 cut:1') }, 'ball-winner': { work: 'DM', parts: part('team:3 tackled:3 high:2 beaten:2 tackles:2') }, 'deep playmaker': { work: 'DM', parts: part('team:3 harder:3 ahead:3 lost:2 forwards:1') },
  'box-to-box': { work: 'CM', parts: part('team:3 harder:3 past:2 tackles:2 shots:1') }, 'central midfielder': { work: 'CM', parts: part('team:3 harder:3 ahead:2 tackled:2 beaten:1') }, 'advanced playmaker': { work: 'CM', parts: part('team:3 past:3 chances:2 harder:2 box:1') },
  'attacking midfielder': { work: 'AM', parts: part('team:3 chances:3 xa:2 xg:2 past:1') },
  winger: { work: 'WG', parts: part('team:3 past:3 chances:2 duel:2 xa:1') }, 'inside forward': { work: 'WG', parts: part('team:3 xg:3 shots:2 past:2 duel:1') }, 'wide playmaker': { work: 'WG', parts: part('team:3 chances:3 harder:3 duel:1 xa:1') },
  'target forward': { work: 'ST', parts: part('team:3 xg:3 chances:2 harder:2 shots:1') }, poacher: { work: 'ST', parts: part('team:3 xg:3 shots:3 target:1') }, 'complete forward': { work: 'ST', parts: part('team:3 xg:3 past:2 chances:2 shots:1') }, 'pressing forward': { work: 'ST', parts: part('team:3 xg:3 high:2 shots:2 past:1') }, 'deep-lying forward': { work: 'ST', parts: part('team:3 harder:3 chances:2 past:2 xg:1') },
};
/** Figures that sound right and say little, for each weakness an analyst may have. Measured over three leagues of twelve matchdays: shots on target, crosses and goals above expected have nothing to do with how good a man is, and clearances speak against him. */
const TEMPTING: Record<string, readonly FigureId[]> = { goals: ['finish', 'assists', 'target'], team: ['assists', 'passes', 'clears'], division: ['fouled', 'clears', 'crosses'], early: ['target', 'finish', 'crossed'] }, SAVED: readonly FigureId[] = ['saved', 'passes', 'ahead'];
/** An analyst's first draft for a role. Whoever is blind to the team leaves the club out first. The best leaves it as it should be. The worse he is, the more figures give way to ones that only sound right, always the same ones. */
export function draftFor(role: RoleId, who: Staff, key: string): { work: Work; parts: Part[] } {
  const good = DRAFTS[role]!, parts = good.parts.map((p) => ({ ...p })), rng = createRng(`draft/${key}/${role}`);
  const swaps = Math.round((1 - who.quality) * 2), bait = [...new Set([...(good.work === 'GK' ? SAVED : TEMPTING[who.blind] ?? []), ...(good.work === 'GK' ? [] : ['metres', 'finish'])])].filter((id) => fits(kindOf(id)!, good.work) && !parts.some((p) => p.id === id));
  for (let i = 0; i < swaps && bait.length; i++) { const last = who.blind === 'team' ? (i ? parts.length - i : 0) : parts.length - 1 - i, id = i ? bait.splice(rng.int(0, bait.length - 1), 1)[0]! : bait.shift()!; if (last < 1 && who.blind !== 'team') break; parts[last] = { id, w: i ? 1 : 2 }; }
  return { work: good.work, parts };
}
