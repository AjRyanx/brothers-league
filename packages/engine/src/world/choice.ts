/** What a person running a club decides, whether it is legal, and what it would bring out of the team. */
import { type ConditionKey, type Player, type Unit, UNIT_OF } from '@bl/shared';
import { asShape, isShape, jobsOf, pickedFor, slotsOf } from '../match/formations.ts';
import { attackProblems, castIdeas, type Far, type IdeaId, ideaFit, ideaMen, PATTERNS, whoDoes } from '../match/attack.ts';
import { startOf } from '../match/defend.ts';
import { type Duty, type RoleId, ROLES, rolesFor } from '../match/roles.ts';
import type { Ask, Formation, Shape, Tactics } from '../match/types.ts';
import { SHIFT, showingAt } from '../players/conditions.ts';
import { fitAt, overBoth, ratingIn } from '../players/ratings.ts';
import { forMatch, type Lineup, lineupProblems, pickLineup, RULES } from '../tactics/lineup.ts';
import { assignBoth, NEEDED, personalInstructions, setPieces } from '../tactics/manager.ts';
import { type Plan, type PresetId, PRESETS, tacticsProblems } from '../tactics/presets.ts';
import { explain, type Reason } from './explain.ts';
import { ovrOf, type Setting, tonight } from './memory.ts';
import { type Choice, conditionIn, edgeIn, improve, knows, plainSetting, type Season, stageOf } from './season.ts';

export type SetPieces = Required<Pick<Tactics, 'cor' | 'aim' | 'wideFree' | 'directFree' | 'defCorner' | 'stayUp'>> & Pick<Tactics, 'hold' | 'holdWho'>;
/** A team sheet as it is stored and sent: ids and settings only */
export interface Sheet { /** without the ball, and with it: for the same eleven, slot by slot */ form: Formation; formIn: Formation; /** how they line up for a kick-off, and what the eleven is picked for */ base: Formation; style: PresetId; xi: number[]; bench: number[]; captain: number; penalties: number; corners: number; plan: Plan; roles: RoleId[]; duty: Duty[]; rolesIn: RoleId[]; dutyIn: Duty[]; asks: [number, Ask[]][]; set: SetPieces; /** how far each man goes near their goal, where the manager said so himself */ far?: (Far | null)[]; /** and his own spot there */ near?: (number | null)[]; /** who takes the penalties of a shoot-out, first to last, by player id. Whoever is not in it comes after them, the best first. */ shootout?: number[] }

const squadOf = (s: Season, id: number) => s.clubs.get(id)!.squad;
function makeSheet(l: Lineup, style: PresetId, plan: Plan): Sheet {
  const jobs = assignBoth(l.xi, l, plan), p = setPieces(l, plan);
  const told = { form: l.form, formIn: l.formIn ?? l.form, ...plan, ...jobs };
  return { form: l.form, formIn: l.formIn ?? l.form, base: l.base ?? l.form, style, xi: l.xi.map((q) => q.id), bench: l.bench.map((q) => q.id), captain: l.captain, penalties: l.penalties, corners: l.corners, plan: { ...plan, ideas: castIdeas(told, l.xi.map((p) => forMatch(p))).filter((i) => i.who !== undefined || plan !== PRESETS[style].plan) }, ...jobs, asks: [...personalInstructions(l)], set: { cor: p.cor!, aim: p.aim!, wideFree: p.wideFree!, directFree: p.directFree!, defCorner: p.defCorner!, stayUp: p.stayUp! } };
}
export const settingsOf = (x: Sheet): Tactics => ({ form: x.form, formIn: x.formIn, base: x.base, patience: 1, longShots: 1, crossFrom: 'any', crossKind: 'any', crossAim: 'any', backsStay: false, keeperBall: 'mixed', extra: 'none', pressed: 'mixed', way: 'any', switches: 1, takeOn: 1, start: startOf(x.plan), push: 'any', trigger: 'always', marking: 'space', theirs: 'any', trap: false, ...x.plan, high: x.plan.high, deep: x.plan.deep, watch: x.plan.watch ?? [], extraWho: x.plan.extraWho, extraWho2: x.plan.extraWho2, leads: x.plan.leads, swaps: x.plan.swaps ?? [], ideas: x.plan.ideas ?? [], far: x.far ?? [], near: x.near ?? [], roles: x.roles, duty: x.duty, rolesIn: x.rolesIn, dutyIn: x.dutyIn, ...x.set, taker: x.corners, pen: x.penalties, pens: [x.penalties, ...x.xi.map((_, i) => i).slice(1).filter((i) => i !== x.penalties)].slice(0, 5), ...(x.shootout?.length && { shootout: x.shootout }), sp: 50 });
/** What the assistant would do: the strongest eleven for the shape, looked at together, in the club's style */
export function assistantSheet(s: Season, id: number, as: Formation | Shape = s.bosses.get(id)!.system, style: PresetId = s.bosses.get(id)!.system.preset, plan: Plan = PRESETS[style].plan): Sheet {
  const { form, formIn = form, base = form } = asShape(as), c = s.clubs.get(id)!, l = pickLineup(c.squad, { form, formIn, base }, edgeIn(s, c, style));
  if (!l) throw new Error(`${c.name} cannot field eleven players`);
  const setting = (x: Lineup): Setting => { return plainSetting(s, id, { lineup: x, tactics: { form, formIn, base, ...plan, ...assignBoth(x.xi, x, plan) }, asks: new Map(), style }, nextStage(s, id)); };
  return makeSheet(improve(l, setting, edgeIn(s, c, style), (p) => s.players.get(p)!.memory), style, plan);
}
/** Picks the strongest eleven and bench for the base formation, keeping all tactics, roles, duties, ideas, set pieces and personal instructions untouched */
export function assistantPlayers(s: Season, id: number, x: Sheet): Sheet {
  const c = s.clubs.get(id)!, l = pickLineup(c.squad, { form: x.form, formIn: x.formIn, base: x.base }, edgeIn(s, c, x.style));
  if (!l) throw new Error(`${c.name} cannot field eleven players`);
  const setting = (y: Lineup): Setting => plainSetting(s, id, { lineup: y, tactics: { form: x.form, formIn: x.formIn, base: x.base, ...x.plan, roles: x.roles, duty: x.duty, rolesIn: x.rolesIn, dutyIn: x.dutyIn }, asks: new Map(x.asks), style: x.style }, nextStage(s, id));
  const best = improve(l, setting, edgeIn(s, c, x.style), (p) => s.players.get(p)!.memory), xi = best.xi.map((q) => q.id);
  const slotOf = (oldSlot: number, fallback: number) => { const idx = xi.indexOf(x.xi[oldSlot]!); return idx >= 0 ? idx : fallback; };
  return { ...x, xi, bench: best.bench.map((q) => q.id), captain: slotOf(x.captain, best.captain), penalties: slotOf(x.penalties, best.penalties), corners: slotOf(x.corners, best.corners) };
}
/** After men change places, each keeps the roles his new positions allow */
export function fixRoles(s: Season, id: number, x: Sheet): Sheet {
  const squad = squadOf(s, id), xi = x.xi.map((p) => squad.find((q) => q.id === p)!), wish = assignBoth(xi, x, x.plan);
  const fix = (form: Formation, withBall: boolean, roles: RoleId[], duty: Duty[], role2: RoleId[], duty2: Duty[]) => {
    const slots = slotsOf(form), ok = (i: number) => rolesFor(slots[i]!, withBall).includes(roles?.[i]!), out = slots.map((_, i) => (ok(i) ? roles[i]! : role2[i]!));
    return { roles: out, duty: slots.map((_, i) => (ok(i) && ROLES[out[i]!].duties.includes(duty?.[i]!) ? duty[i]! : ROLES[out[i]!].duties.includes(duty2[i]!) ? duty2[i]! : ROLES[out[i]!].duties[0]!)) };
  };
  const out = fix(x.form, false, x.roles, x.duty, wish.roles, wish.duty), into = fix(x.formIn, true, x.rolesIn, x.dutyIn, wish.rolesIn, wish.dutyIn);
  const next = { ...x, ...out, rolesIn: into.roles, dutyIn: into.duty };
  return { ...next, plan: { ...x.plan, ideas: castIdeas(settingsOf(next), xi.map((p) => forMatch(p))) } };
}
/** Who could do each idea from where he stands with the ball, best first, and how well: his level at it against the average of the team */
export function ideaChoices(s: Season, id: number, x: Sheet): Record<IdeaId, { slot: number; suits: number }[]> {
  const squad = squadOf(s, id), men = x.xi.map((p) => forMatch(squad.find((q) => q.id === p)!)), told = settingsOf(x), keys = Object.keys(PATTERNS) as IdeaId[];
  return Object.fromEntries(keys.map((k) => { const level = men.slice(1).reduce((a, q) => a + ideaFit(q, k), 0) / 10; return [k, ideaMen(told, k, men).map((slot) => ({ slot, suits: Math.round(ideaFit(men[slot]!, k) - level) }))]; })) as Record<IdeaId, { slot: number; suits: number }[]>;
}
/** Get forward and Hold back are now places in Who does what */
function oneTable(x: Sheet): Sheet {
  if (!x.asks.some(([, a]) => a.includes('forward') || a.includes('hold'))) return x;
  const jobs = whoDoes(settingsOf(x)), far: (Far | null)[] = jobs.map((_, i) => x.far?.[i] ?? null);
  for (const [i, a] of x.asks) if (i > 0 && far[i] === null) { if (a.includes('forward')) far[i] = Math.min(3, jobs[i]!.far + 1) as Far; else if (a.includes('hold')) far[i] = Math.max(0, jobs[i]!.far - 1) as Far; }
  return { ...x, far, asks: x.asks.flatMap(([i, a]): [number, Ask[]][] => { const rest = a.filter((q) => q !== 'forward' && q !== 'hold'); return rest.length ? [[i, rest]] : []; }) };
}
/** The closest job without the ball to a role from before there were two formations */
const BEFORE: Partial<Record<RoleId, RoleId>> = { 'ball-winner': 'press', 'pressing forward': 'lead the press', anchor: 'screen', goalkeeper: 'goalkeeper', 'sweeper keeper': 'sweeper keeper' };
/** A team sheet saved before there were three formations uses the one it had for the others */
export function wholeSheet(y: Sheet): Sheet {
  // where the first man goes to the ball was part of pressing
  const z = y.plan.start ? y : { ...y, plan: { ...y.plan, start: startOf(y.plan) } };
  // for a day Gegenpress asked for something that does not exist when they press you
  const x = !z.plan.pressed || ['through', 'mixed', 'over'].includes(z.plan.pressed) ? z : { ...z, plan: { ...z.plan, pressed: 'over' as const } };
  if (x.formIn && x.rolesIn && x.dutyIn) return oneTable(x.base ? x : { ...x, base: x.form });
  const slots = slotsOf(x.form);
  return oneTable({ ...x, formIn: x.form, base: x.form, rolesIn: x.roles, dutyIn: x.duty, roles: x.roles.map((r, i) => { const job = BEFORE[r] ?? 'hold shape'; return ROLES[job].positions.includes(slots[i]!) ? job : 'hold shape'; }), duty: x.duty.map((d, i) => (slots[i] === 'CB' || slots[i] === 'GK' ? 0 : d)) });
}
export function choiceOf(s: Season, id: number, x: Sheet): Choice {
  const squad = squadOf(s, id), find = (p: number) => squad.find((q) => q.id === p)!;
  return { lineup: { form: x.form, formIn: x.formIn, base: x.base, xi: x.xi.map(find), bench: x.bench.map(find), penalties: x.penalties, corners: x.corners, captain: x.captain }, tactics: settingsOf(x), asks: new Map(x.asks), style: x.style };
}
const ASKS = new Set(['shoot more', 'shoot less', 'simple', 'risk', 'wide', 'inside', 'forward', 'hold', 'hard', 'feet', 'behind', 'short', 'roam']);
/** Everything wrong with a team sheet, in plain words. Never trusts what it is given. */
export function sheetProblems(s: Season, id: number, x: Sheet): string[] {
  const squad = squadOf(s, id), ids = new Set(squad.map((p) => p.id)), out: string[] = [], slot = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 11;
  if (!x || typeof x !== 'object' || !isShape(x.form) || !isShape(x.formIn) || !isShape(x.base) || !Object.hasOwn(PRESETS, x.style)) return ['Unknown shape or style'];
  if (!Array.isArray(x.xi) || !Array.isArray(x.bench) || x.xi.length !== 11 || [...x.xi, ...x.bench].some((p) => !ids.has(p))) return ['The team needs eleven players from your squad'];
  if (![x.captain, x.penalties, x.corners, x.set?.aim].every(slot)) out.push('The captain and the set-piece takers must be in the team');
  if ([x.roles, x.duty, x.rolesIn, x.dutyIn].some((l) => !Array.isArray(l) || l.length !== 11) || !Array.isArray(x.asks) || !x.plan) return ['The tactics are incomplete'];
  const c = choiceOf(s, id, x);
  out.push(...attackProblems({ far: x.far, near: x.near }), ...lineupProblems(c.lineup, squad, conditionIn(s)), ...tacticsProblems(c.tactics));
  if (!['counter', 'keep'].includes(x.plan.win) || !['press', 'regroup'].includes(x.plan.lose)) out.push('Unknown instruction for winning or losing the ball');
  for (const [form, roles, duty, withBall] of [[x.form, x.roles, x.duty, false], [x.formIn, x.rolesIn, x.dutyIn, true]] as const)
    slotsOf(form).forEach((pos, i) => { const r = roles[i]!; if (!rolesFor(pos, withBall).includes(r)) out.push(`${r} is not a role for ${pos} ${withBall ? 'with' : 'without'} the ball`); else if (!ROLES[r].duties.includes(duty[i]!)) out.push(`${r} cannot have that duty`); });
  if (!['near', 'far', 'mid', 'short', 'keeper', 'edge'].includes(x.set.cor) || !['far', 'near', 'short'].includes(x.set.wideFree) || !['shoot', 'layoff'].includes(x.set.directFree) || !['man', 'zonal', 'mixed'].includes(x.set.defCorner) || ![0, 1, 2].includes(x.set.stayUp) || ![0, 1, 2, 3].includes(x.set.hold ?? 2) || !(x.set.holdWho === undefined || (Array.isArray(x.set.holdWho) && x.set.holdWho.length <= 3 && x.set.holdWho.every((n) => n === 0 || slot(n))))) out.push('Unknown set-piece choice');
  if (x.shootout !== undefined && (!Array.isArray(x.shootout) || x.shootout.length > squad.length || !x.shootout.every(Number.isInteger) || new Set(x.shootout).size !== x.shootout.length)) out.push('Unknown order for the penalties');
  for (const a of x.asks) if (!Array.isArray(a) || !slot(a[0]) || !Array.isArray(a[1]) || new Set(a[1].map((q) => JSON.stringify(q))).size !== a[1].length || a[1].length > ASKS.size || a[1].some((q) => typeof q === 'string' ? !ASKS.has(q) : !slot(q?.mark))) out.push('Unknown personal instruction');
  return out;
}
/** Replaces players who cannot play, and leaves everything else alone */
export function repair(s: Season, id: number, x: Sheet): { sheet: Sheet; changes: string[] } {
  const squad = squadOf(s, id), c = s.clubs.get(id)!, of = conditionIn(s), edge = edgeIn(s, c), out = (p: number) => { const q = squad.find((z) => z.id === p); return !q || of(q).injured || of(q).suspended; }, changes: string[] = [], jobs = pickedFor(x), xi = x.xi.slice(), bench = x.bench.filter((p) => !out(p));
  const spare = () => squad.filter((p) => !out(p.id) && !xi.includes(p.id)), name = (p: number) => squad.find((q) => q.id === p)?.name ?? 'A player';
  xi.forEach((p, i) => {
    if (!out(p)) return;
    const best = spare().toSorted((a, b) => ratingIn(b, jobs[i]!) + (edge(b).edge ?? 0) + (bench.includes(b.id) ? 1 : 0) - ratingIn(a, jobs[i]!) - (edge(a).edge ?? 0) - (bench.includes(a.id) ? 1 : 0))[0];
    if (!best) return;
    changes.push(`${best.name} for ${name(p)}`);
    xi[i] = best.id;
    if (bench.includes(best.id)) bench.splice(bench.indexOf(best.id), 1);
  });
  const rest = spare().filter((p) => !bench.includes(p.id)).sort((a, b) => b.ability - a.ability), keeper = rest.find((p) => p.position === 'GK');
  if (keeper && !bench.some((p) => squad.find((q) => q.id === p)!.position === 'GK') && bench.length < RULES.bench) bench.push(keeper.id);
  for (const p of rest) if (bench.length < RULES.bench && !bench.includes(p.id) && p.position !== 'GK') bench.push(p.id);
  return { sheet: fixRoles(s, id, { ...x, xi, bench }), changes };
}
/** How big the club's next match is */
export function nextStage(s: Season, id: number): number {
  const f = s.fixtures.find((x) => x.round > s.round && (x.home === id || x.away === id));
  return f ? stageOf(s, f.home, f.away) : 0.5;
}
export interface Tonight { player: number; /** what he should show in this position, counting how well he knows it */ level: number; /** what he shows in each formation: without the ball, with it, and in the base one. The first two make his level. */ levels: [number, number, number]; /** the same on an ordinary day */ usual: number; /** 1 is natural, 0.72 is out of place */ fit: number; energy: number; reasons: Reason[] }
export interface TeamTonight { players: Tonight[]; overall: number; usual: number; units: Record<Unit, number>; /** how well the players suit the style, against their own level */ style: number; /** 0 to 1: how well the team knows the style and each formation, without the ball and with it */ settled: [number, number] }
/** What this team would bring in its next match. The lineup screen shows exactly this. */
export function teamTonight(s: Season, id: number, x: Sheet): TeamTonight {
  const c = choiceOf(s, id, x), b = s.bosses.get(id)!, known = knows(b, { preset: x.style, form: x.form, formIn: x.formIn }), setting = { ...plainSetting(s, id, c, nextStage(s, id)), tenure: (known[0] + known[1]) / 2 }, jobs = jobsOf(x), slots = slotsOf(x.base);
  const players = tonight(setting).map((d, i): Tonight => { const p = c.lineup.xi[i]!, job = jobs[i]!, at = (shift: number) => (pos: (typeof job)[0]) => showingAt(p, shift, pos) * fitAt(p, pos); return { player: p.id, level: overBoth(job, at(d.shift)), levels: [at(d.shift)(job[0]), at(d.shift)(job[1]), at(d.shift)(slots[i]!)], usual: overBoth(job, at(SHIFT.ordinary)), fit: overBoth(job, (pos) => fitAt(p, pos)), energy: s.players.get(p.id)!.energy, reasons: explain(s, p, d.scores) }; });
  const mean = (v: number[]) => v.reduce((a, q) => a + q, 0) / Math.max(1, v.length), unit = (u: Unit) => mean(players.filter((_, i) => UNIT_OF[slots[i]!] === u).map((p) => p.level)), field = c.lineup.xi.slice(1);
  return { players, overall: mean(players.map((p) => p.level)), usual: mean(players.map((p) => p.usual)), units: { Keeper: unit('Keeper'), Defence: unit('Defence'), Midfield: unit('Midfield'), Attack: unit('Attack') }, style: mean(field.map((p) => mean(NEEDED[x.style].map((k) => p.attributes[k])) - p.ability)), settled: [Math.min(1, known[0] / 14), Math.min(1, known[1] / 14)] };
}
/** What stands behind a player's level: the strongest pull for him and against him */
export const mainReason = (r: readonly Reason[]): { against?: Reason; for?: Reason } => ({ against: r[0] && r[0].pull < -0.15 ? r[0] : undefined, for: r.at(-1) && r.at(-1)!.pull > 0.15 ? r.at(-1) : undefined });
export const conditionName: Record<ConditionKey, string> = { role: 'His role', style: 'The way you play', coach: 'Coaching', people: 'The players around him', confidence: 'Confidence' };
/** The team strength everybody sees: recent level of the strongest eleven */
export const clubOvr = (s: Season, id: number): number => { const c = s.clubs.get(id)!, l = pickLineup(c.squad, s.bosses.get(id)!.system)!; return l.xi.reduce((a, p) => a + ovrOf(p, s.players.get(p.id)!.memory), 0) / 11; };
