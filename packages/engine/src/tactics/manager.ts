/** How AI managers think. They see only what a human sees. Plan: AI Decision Rules 2 and 3. */
import { type Attribute, type Player, type Playstyle, type Position, type Rng, type Unit, UNIT_OF } from '@bl/shared';
import { asShape, jobsOf, slotsOf, worthIn } from '../match/formations.ts';
import { castIdeas, ideaFit } from '../match/attack.ts';
import type { Pair } from '../match/free.ts';
import { type Care, startOf } from '../match/defend.ts';
import { type Duty, mannerIn, type RoleId, ROLES, rolesFor } from '../match/roles.ts';
import { TUNED, type Tunables } from '../match/tunables.ts';
import type { Actor, Ask, Formation, Match, Shape, Side, SquadPlayer, Tactics } from '../match/types.ts';
import { fitAt, ratingIn } from '../players/ratings.ts';
import { forMatch, type Lineup, pickLineup } from './lineup.ts';
import { pairUp } from './pairs.ts';
import { type Plan, type PresetId, PRESETS, WITH_BALL } from './presets.ts';

/** Philosophy, and five habits from 0 to 1 */
export interface Profile { philosophy: PresetId; /** a Giant: he only ever plays this style, with these settings of his own */ creed?: Partial<Plan>; risk: number; thrift: number; youth: number; patience: number; loyalty: number; /** how good a teacher he is for each unit, 0 to 1. Hired coaches add to this in M5. */ teaches: Record<Unit, number>; /** who it is, if the club has changed its head coach. The first ones come from the seed. `was`: a manager's club where he was the assistant until then. */ who?: { name: string; g: 'm' | 'f'; nationality: string; born: number; key: string; since: string; was?: number; /** he led another club before, and until when */ led?: { club: number; until: string }; /** what his face hangs on, if he had it at another club */ face?: string } }
export interface System extends Shape { preset: PresetId }
/** What a scouting report on the next opponent says */
export interface Report { overall: number; last?: Shape & Partial<Plan>; /** the man everybody knows: his id, his level, and whether he has a weaker foot */ danger?: { id: number; level: number; oneFoot: boolean; wide: boolean; style?: Playstyle } }

const IDS = Object.keys(PRESETS) as PresetId[], mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const of = (p: Player, keys: readonly Attribute[]) => mean(keys.map((k) => p.attributes[k]));
/** Big clubs lean to possession and pressing, small clubs to blocks and counters. `not` is the style being given up. */
export function pickPhilosophy(rng: Rng, reputation: number, not?: PresetId): PresetId {
  const big = Math.max(0, Math.min(1, (reputation - 20) / 65)), weight: Record<PresetId, number> = { possession: 0.9 + 1.2 * big, 'high press': 0.9 + 1.0 * big, balanced: 1.7, 'counter-attack': 1.7 - 0.5 * big, 'low block': 1.5 - 0.7 * big, 'gegenpress': 0.55 + 0.9 * big }, from = IDS.filter((k) => k !== not);
  let roll = rng.next() * from.reduce((a, k) => a + weight[k], 0);
  return from.find((k) => (roll -= weight[k]) < 0) ?? 'balanced';
}
/** Nobody is good at everything: strengths and weaknesses balance out, and have nothing to do with the size of the club */
function makeTeacher(rng: Rng): Record<Unit, number> {
  const raw = [0, 0, 0, 0].map(() => rng.normal(0, 0.24)), middle = mean(raw), [Keeper, Defence, Midfield, Attack] = raw.map((v) => Math.round(Math.max(0, Math.min(1, 0.5 + v - middle * 0.7)) * 100) / 100) as [number, number, number, number];
  return { Keeper, Defence, Midfield, Attack };
}
export function makeProfile(rng: Rng, reputation: number): Profile {
  const philosophy = pickPhilosophy(rng, reputation), habit = () => Math.round(Math.max(0, Math.min(1, rng.normal(0.5, 0.22))) * 100) / 100;
  return { philosophy, risk: habit(), thrift: habit(), youth: habit(), patience: habit(), loyalty: habit(), teaches: makeTeacher(rng.stream('teaches')) };
}

/** What each style asks of a player */
export const NEEDED: Record<PresetId, Attribute[]> = {
  possession: ['passing', 'firstTouch', 'vision', 'composure'], 'counter-attack': ['pace', 'acceleration', 'passing'], 'high press': ['workRate', 'stamina', 'aggression'], balanced: ['passing', 'tackling', 'stamina'], 'low block': ['tackling', 'positioning', 'heading', 'strength'], 'gegenpress': ['workRate', 'stamina', 'pace', 'aggression'],
};
const WEIGHT = { Keeper: 1.1, Defence: 1, Midfield: 1, Attack: 1.1 };
/** How well a squad suits a system, before any loyalty to a style */
export function systemFit(squad: readonly Player[], s: System): number {
  const xi = pickLineup(squad, s)?.xi;
  if (!xi) return 0;
  const jobs = jobsOf(s), w = jobs.map((j) => WEIGHT[UNIT_OF[j[0]]]), rating = xi.reduce((a, p, i) => a + ratingIn(p, jobs[i]!) * w[i]!, 0) / w.reduce((a, b) => a + b, 0), team = xi.slice(1), all = Object.keys(xi[0]!.attributes) as Attribute[];
  const field = all.filter((k) => !['reflexes', 'handling', 'aerial', 'distribution'].includes(k));
  return rating + 0.12 * (mean(team.map((p) => of(p, NEEDED[s.preset]))) - mean(team.map((p) => of(p, field))));
}
/** Plan 3.1. Keeps the current system unless another is at least 8% better. */
export function chooseSystem(squad: readonly Player[], philosophy: PresetId, rng: Rng, current?: System, /** never another style than his */ only = false): System {
  let top: System | undefined, best = -1, now = -1;
  for (const preset of only ? [philosophy] : IDS) for (const form of PRESETS[preset].forms) {
    const score = systemFit(squad, { preset, form }) * (preset === philosophy ? 1.1 : 1) * (1 + (rng.next() * 2 - 1) * 0.03);
    if (current?.preset === preset && current.form === form) now = score;
    if (score > best) { best = score; top = { preset, form }; }
  }
  return withBall(squad, current && now > 0 && best < now * 1.08 ? current : top!, rng.stream('with the ball'));
}
/** What a manager thinks a second formation is worth, in rating points, before he counts how well his players know the positions */
export const IDEAS = { liking: 1.2, spread: 1 };
/** Adds a shape for when his team has the ball: a tested pair, if his players can play it. The clearest choice wins. */
export function withBall(squad: readonly Player[], s: System, rng: Rng): System {
  if (s.formIn) return s;
  const plain = systemFit(squad, s);
  let top: System = s, best = 0;
  for (const name of WITH_BALL[s.preset][s.form] ?? []) {
    const next = { ...s, formIn: pairUp(s.form, name) }, gain = systemFit(squad, next) - plain + IDEAS.liking + rng.normal(0, IDEAS.spread);
    if (gain > best) { best = gain; top = next; }
  }
  return top;
}

export type Change = 'direct against the press' | 'counter behind the high line' | 'wide against the block' | 'careful against a stronger team' | 'bolder against a weaker team' | 'full-back stays home' | 'somebody watches their best man';
/** A habit pushed this far from ordinary counts only when it clears a higher bar, so `k` below 1 lets fewer habits through. At 1 this is the old test. */
const prefers = (v: number, bar: number, k: number, strict = true): boolean => k >= 1 ? (strict ? v > bar : v >= bar) : (strict ? v > bar + (1 - k) * (1 - bar) : v > bar + (1 - k) * (1 - bar) + 0.001);
const avoids = (v: number, bar: number, k: number): boolean => k >= 1 ? v < bar : v < bar - (1 - k) * bar;
/** Plan 3.2: at most two changes for one opponent, and three for the club with the Crown */
export function adapt(plan: Plan, xi: readonly Player[], form: Formation, own: number, them: Report, profile: Profile, home: boolean, K: Tunables = TUNED, most = 2): { plan: Plan; changes: Change[] } {
  const out = { ...plan }, changes: Change[] = [], slots = slotsOf(form), x = them.last, unit = (u: string) => xi.filter((_, i) => UNIT_OF[slots[i]!] === u), k = Math.max(0, K.managerAdapt);
  const step = (d: number) => Math.max(-1, Math.min(1, out.ment + d)), can = () => changes.length < most, gap = k > 0 ? 8 / k : Infinity;
  if (them.overall - own >= gap) { out.ment = step(-0.5); out.compact = 2; out.line = Math.min(1, out.line) as 0 | 1; changes.push('careful against a stronger team'); }
  else if (own - them.overall >= gap && home && prefers(profile.risk, 0.3, k, false)) { out.ment = step(0.5); changes.push('bolder against a weaker team'); }
  const builders = [...unit('Defence'), ...unit('Midfield')];
  if (can() && k > 0 && x?.press === 2 && out.pass < 2 && mean(builders.map((p) => of(p, ['passing', 'composure']))) < own - 3 / k && !(plan.pass === 0 && prefers(profile.risk, 0.7, k))) { out.pass = (out.pass + 1) as 1 | 2; out.pressed = 'over'; if (out.keeperBall === 'short') out.keeperBall = 'mixed'; changes.push('direct against the press'); }
  if (can() && k > 0 && x?.line === 2 && mean(unit('Attack').map((p) => p.attributes.pace)) >= 70 + (1 - k) * 31 && (out.win !== 'counter' || out.pass < 2)) { out.win = 'counter'; out.pass = 2; changes.push('counter behind the high line'); }
  if (can() && k > 0 && x?.compact === 2 && x.line === 0 && plan.pass === 0) { out.width = 2; out.tempo = 1; changes.push('wide against the block'); }
  // their best man, if he stands out
  const d = them.danger, better = d ? d.level - Math.max(own, them.overall) : 0, standout = k > 0 ? (d?.wide && d.style ? 3 : 4) / k : Infinity;
  // a cutter is shown to his other foot, nobody stands close to a fast man or a man of tricks without help, and a wide man with a style of his own is noticed sooner
  if (can() && d && better >= standout) { const kind = d.wide ? d.style : undefined, how: Care = kind === 'cutter' && d.oneFoot ? 'weak' : kind === 'speedster' || kind === 'trickster' ? 'two' : kind ? 'close' : d.wide && d.oneFoot && prefers(profile.patience, 0.45, k) ? 'weak' : better >= 9 / k && avoids(profile.risk, 0.6, k) ? 'two' : 'close'; out.watch = [{ id: d.id, how }]; changes.push('somebody watches their best man'); }
  if (can() && k > 0 && x?.win === 'counter' && out.ment >= 0.5) changes.push('full-back stays home');
  return { plan: out, changes };
}

/** What this coach likes when his team has not got the ball, on top of his style */
export function habitsWithout(plan: Plan, xi: readonly Player[], form: Formation, profile: Profile, K: Tunables = TUNED): Plan {
  const out = { ...plan }, slots = slotsOf(form), backs = xi.filter((_, i) => UNIT_OF[slots[i]!] === 'Defence'), level = mean(xi.map((p) => p.ability)), start = startOf(plan), k = Math.max(0, K.managerHabits);
  // stepping up together asks for men who read the game
  if (plan.line === 2 && prefers(profile.risk, 0.5, k) && mean(backs.map((p) => of(p, ['positioning', 'acceleration']))) > level - 4) out.trap = true;
  if (start === 'low' && prefers(profile.patience, 0.6, k)) out.trigger = 'wide';
  else if (start === 'mid' && plan.press > 0 && prefers(profile.patience, 0.65, k)) out.trigger = 'slip';
  if (start !== 'low' && prefers(profile.risk, 0.62, k)) out.marking = 'near';
  if (!plan.theirs && avoids(profile.risk, 0.35, k) && backs.length > 3) out.theirs = 'stop';
  // two up front when they press, five at the back when they are pushed back
  if (start === 'high' && ['4-3-3', '4-1-4-1'].includes(form) && prefers(profile.risk, 0.55, k)) out.high = pairUp(form, '4-2-4');
  if (plan.ment < 0 && avoids(profile.risk, 0.4, k) && !form.startsWith('5')) out.deep = pairUp(form, '5-3-2');
  return out;
}
/** What a plan asks for without the ball, besides holding the shape */
function jobsFor(pos: Position, plan: Plan): RoleId[] {
  if (pos === 'GK') return rolesFor(pos, false);
  const out: RoleId[] = ['hold shape'], wide = ['LM', 'RM', 'LW', 'RW'].includes(pos), deep = startOf(plan) === 'low';
  if (pos === 'DM') out.push('screen');
  if (pos === 'CB' && plan.line === 2) out.push('cover');
  if (pos === 'CB' && plan.line === 0) out.push('step out');
  if ((pos === 'CM' || pos === 'DM') && plan.press > 0) out.push('press');
  if ((pos === 'ST' || pos === 'AM' || wide) && plan.press === 2) out.push('lead the press');
  if (pos === 'ST' && plan.press === 1) out.push('lead the press');
  if (pos === 'ST' && plan.win === 'counter' && plan.press === 0) out.push('stay up');
  if (wide && deep) out.push('track back');
  return out;
}
/** One man may come inside on his side of the pitch when another keeps it wide, and only in a team that passes its way forward */
function comesInside(r: RoleId, pos: Position, slots: readonly Position[], plan: Plan, used: ReadonlyMap<RoleId, number>): boolean {
  if (r !== 'inverted full-back' && r !== 'wide playmaker') return true;
  const beside = slots.filter((s) => s !== pos && s[0] === pos[0] && (pos[0] === 'L' || pos[0] === 'R')), other = r === 'inverted full-back' ? 'wide playmaker' : 'inverted full-back';
  return plan.pass === 0 && !used.has(r) && !used.has(other) && beside.length > 0;
}
/** What it is worth that a man can be himself in a role, in points of what the role needs */
const HIMSELF = 7;
/** A role and duty for every slot in one formation: the role that suits the man, the duty that suits the plan */
export function assignRoles(xi: readonly Player[], form: Formation, plan: Plan, oneBackStays = false, withoutBall = false): { roles: RoleId[]; duty: Duty[] } {
  const slots = slotsOf(form), roles: RoleId[] = [], duty: Duty[] = [], used = new Map<RoleId, number>();
  let backs = 0, runners = 0;
  slots.forEach((pos, i) => {
    const p = xi[i]!, fits = withoutBall ? jobsFor(pos, plan) : rolesFor(pos, true);
    // two men with the same job get in each other's way
    const fits_ = withoutBall ? fits : fits.filter((r) => comesInside(r, pos, slots, plan, used)), his = !withoutBall && p.style ? mannerIn(p.style, pos) : undefined,
      // what he can do, and then what lets him be the player he is
      worth = (r: RoleId) => of(p, ROLES[r].needs) - 4 * (used.get(r) ?? 0) + (his?.role === r && his.positions.includes(pos) ? HIMSELF : 0), role = fits_.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    let want: Duty = 0;
    if (pos === 'CB' && withoutBall) want = 0;
    else if (pos === 'CB' || pos === 'DM') want = -1;
    else if (UNIT_OF[pos] === 'Defence') want = plan.ment <= -0.5 ? -1 : plan.ment >= 0.5 && ++backs <= (oneBackStays ? 1 : 2) ? 1 : 0;
    else if (pos === 'CM' && plan.ment >= 0.5) want = ++runners === 1 ? 1 : 0;
    const allowed = ROLES[role].duties;
    used.set(role, (used.get(role) ?? 0) + 1);
    roles.push(role);
    duty.push(allowed.includes(want) ? want : allowed.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)));
  });
  // behind a full-back who comes inside, the winger stays out
  roles.forEach((r, i) => { if (r === 'inverted full-back') slots.forEach((p, k) => { if (roles[k] === 'inside forward' && p[0] === slots[i]![0]) { roles[k] = 'winger'; } }); });
  return { roles, duty };
}
/** Roles and duties for both phases */
export function assignBoth(xi: readonly Player[], as: Formation | Shape, plan: Plan, oneBackStays = false): { roles: RoleId[]; duty: Duty[]; rolesIn: RoleId[]; dutyIn: Duty[] } {
  const x = asShape(as), out = assignRoles(xi, x.form, plan, oneBackStays, true), into = assignRoles(xi, x.formIn ?? x.form, plan, oneBackStays);
  return { ...out, rolesIn: into.roles, dutyIn: into.duty };
}
/** Corners, free kicks and penalties, from who can cross, head and shoot */
export function setPieces(l: Lineup, plan: Plan): Partial<Tactics> {
  const field = l.xi.map((p, i) => ({ p, i })).slice(1), rank = (f: (p: Player) => number) => field.toSorted((a, b) => f(b.p) - f(a.p) || a.i - b.i);
  const air = (p: Player) => of(p, ['heading', 'jumping', 'strength']), shot = (p: Player) => of(p, ['shooting', 'finishing', 'composure']), heads = rank(air).filter((x) => x.i !== l.corners), crosser = l.xi[l.corners]!.attributes.crossing, level = mean(field.map((x) => x.p.ability));
  const tall = mean(heads.slice(0, 4).map((x) => air(x.p))) - level, long = rank((p) => p.attributes.shooting)[0]!.p.attributes.shooting - level;
  return {
    // the usual team is about 2 below its level here: only the smallest teams keep the ball down
    cor: tall > -0.5 ? (crosser > level ? 'far' : 'keeper') : tall > -2 ? 'near' : tall > -4 ? 'mid' : long > 6 ? 'edge' : 'short', aim: heads[0]!.i, taker: l.corners, pen: l.penalties, pens: rank((p) => p.attributes.finishing + p.attributes.composure * 0.5).slice(0, 5).map((x) => x.i), sp: 50,
    wideFree: tall > -1 ? 'far' : tall > -4 ? 'near' : 'short', directFree: rank(shot)[0]!.p.attributes.shooting > level ? 'shoot' : 'layoff', defCorner: plan.press === 2 ? 'zonal' : tall > 4 ? 'man' : 'mixed', stayUp: plan.win === 'counter' ? 2 : 1,
  };
}
/** Men up front who are at home in each other's place change places, in a team that keeps the ball or goes for them. One pair, or two for a coach who takes risks. */
export function naturalPairs(l: Lineup, plan: Plan, profile: Profile): Pair[] {
  if (plan.ment < 0) return [];
  const slots = slotsOf(l.formIn ?? l.form), front = slots.flatMap((s, i) => (['ST', 'AM', 'LW', 'RW', 'LM', 'RM'].includes(s) ? [i] : [])), home = (i: number, k: number) => fitAt(l.xi[i]!, slots[k]!), out: Pair[] = [], need = profile.risk > 0.5 ? 0.85 : 0.88;
  for (const a of front) for (const b of front) if (a < b && slots[a] !== slots[b] && out.length < (profile.risk > 0.6 ? 2 : 1) && Math.min(home(a, b), home(b, a)) >= need) out.push([a, b]);
  return out;
}
/** At most five personal instructions in a team, one for a man */
export function personalInstructions(l: Lineup): Map<number, Ask[]> {
  const out = new Map<number, Ask[]>(), slots = slotsOf(l.formIn ?? l.form), level = mean(l.xi.map((p) => p.ability)), give = (i: number, a: Ask) => { if (i >= 0 && out.size < 5 && !out.has(i)) out.set(i, [a]); };
  give(l.xi.findIndex((p, i) => slots[i] === 'CB' && of(p, ['passing', 'composure']) < level - 16), 'simple');
  give(l.xi.findIndex((p, i) => ['RM', 'LM', 'RW', 'LW', 'AM'].includes(slots[i]!) && p.attributes.finishing > level + 4), 'shoot more');
  give(l.xi.findIndex((p, i) => ['CM', 'DM', 'AM'].includes(slots[i]!) && of(p, ['vision', 'passing']) > level + 9), 'risk');
  // how the men up front move without the ball
  give(l.xi.findIndex((p, i) => slots[i] === 'ST' && of(p, ['pace', 'acceleration']) > level - 3), 'behind');
  give(l.xi.findIndex((p, i) => slots[i] === 'ST' && of(p, ['passing', 'vision', 'firstTouch']) > level - 4 && of(p, ['pace', 'acceleration']) <= level - 3), 'short');
  give(l.xi.findIndex((p, i) => ['AM', 'LW', 'RW'].includes(slots[i]!) && of(p, ['vision', 'dribbling', 'firstTouch']) > level + 3), 'roam');
  return out;
}

/* ---- during the match ---- */
export interface Bench { profile: Profile; bench: readonly SquadPlayer[]; windows: number; changes: number; goals: number; reds: [number, number]; checked: number; pushed: number; log: { minute: number; what: string }[] }
export const sitOnBench = (profile: Profile, bench: readonly SquadPlayer[]): Bench => ({ profile, bench, windows: 0, changes: 0, goals: 0, reds: [0, 0], checked: 0, pushed: 0, log: [] });
const CHECKPOINTS = [30, 55, 65, 75, 85], LIMIT = { windows: 3, changes: 2 };
/** Called once a match minute. Acts at the checkpoints, and after goals, red cards and injuries. Plan 3.4. */
export function manageMatch(b: Bench, m: Match, t: Side): void {
  const minute = m.minute(), them = (1 - t) as Side, hurt = m.team(t).some((p) => p.hurt && !p.off), reds: [number, number] = [m.st[t].red, m.st[them].red], goals = m.score[0] + m.score[1], due = CHECKPOINTS.filter((c) => c <= minute).length;
  const red = reds[0] > b.reds[0] ? -1 : reds[1] > b.reds[1] ? 1 : 0;
  if (due === b.checked && !hurt && !red && goals === b.goals) return;
  b.checked = due; b.goals = goals; b.reds = reds;
  const lead = m.score[t] - m.score[them], tac = m.T[t].tac, say = (what: string) => b.log.push({ minute, what });
  const shift = (steps: number, why: string, extra: Partial<Tactics> = {}) => {
    const ment = Math.max(-1, Math.min(1, tac.ment + steps * 0.5));
    if (b.changes >= LIMIT.changes || (ment === tac.ment && !Object.keys(extra).length)) return;
    b.changes++;
    m.tactics(t, { ment, ...extra });
    say(why);
  };
  if (red === -1) shift(-1, 'a man down: safer and tighter', { compact: 2 });
  else if (red === 1) shift(1, 'a man up: bolder');
  if (lead <= -2 && minute >= 60 && b.pushed < 2) { shift(2, 'two behind: all-out'); b.pushed = 2; }
  else if (lead === -1 && minute >= 65 && b.pushed < 1) { shift(1, 'one behind: bolder'); b.pushed = 1; }
  else if (lead === 1 && minute >= 80 && b.profile.risk < 0.7 && b.pushed !== -1) { shift(-1, 'protecting a lead'); b.pushed = -1; }

  if (b.windows >= LIMIT.windows || !m.canSub(t)) return;
  const seen = new Set([...m.team(t), ...m.gone].map((p) => p.q)), left = b.bench.filter((q) => !seen.has(q)), worth = (q: SquadPlayer, slot: number, energy: number) => worthIn(q, tac, slot) * (0.72 + 0.0028 * energy);
  let made = 0;
  const swap = (slot: number, choice: SquadPlayer | undefined, why: string) => { if (choice && m.sub(t, slot, choice)) { left.splice(left.indexOf(choice), 1); made++; say(`${choice.n} on: ${why}`); } };
  const cover = (slot: number, keeper: boolean, groups?: string[]) => left.filter((q) => (q.pos === 'GK') === keeper && (!groups || groups.includes(q.pos))).toSorted((x, y) => worth(y, slot, y.cond ?? 100) - worth(x, slot, x.cond ?? 100))[0];
  for (const p of m.team(t).filter((x) => x.hurt && !x.off)) swap(p.slot, cover(p.slot, p.slot === 0), 'injury');
  // the last window is kept until late, in case of an injury
  if (minute >= 55 && (b.windows < LIMIT.windows - 1 || minute >= 75 || made)) {
    const field = () => m.team(t).filter((p) => !p.off && !p.came && p.slot > 0), at = (p: Actor) => p.sides[0];
    if (lead < 0 && minute >= 60 && m.canSub(t)) {
      const man = field().filter((p) => at(p).role === 'CM').sort((x, y) => at(x).hu - at(y).hu)[0], fresh = man && cover(man.slot, false, ['WG', 'ST']);
      if (man && fresh && !b.log.some((x) => x.what.endsWith('chasing the game')) && worth(fresh, man.slot, fresh.cond ?? 100) > worth(man.q, man.slot, man.cond) * 0.85) swap(man.slot, fresh, 'chasing the game');
    } else if (lead > 0 && minute >= 75 && b.profile.risk < 0.7 && m.canSub(t)) {
      const man = field().filter((p) => at(p).role === 'ST' || at(p).role === 'WG').sort((x, y) => x.cond - y.cond)[0], fresh = man && cover(man.slot, false, ['CM', 'FB']);
      if (man && fresh && !b.log.some((x) => x.what.endsWith('seeing it out'))) swap(man.slot, fresh, 'seeing it out');
    }
    const tired = field().filter((p) => p.cond < 60 || (p.yel > 0 && minute > 60 && p.cond < 70 && (at(p).role === 'DC' || at(p).role === 'FB'))).sort((x, y) => x.cond - y.cond);
    for (const p of tired) {
      if (made >= 3 || !m.canSub(t) || m.subs[t] >= (minute < 75 ? 4 : 5)) break;
      const fresh = cover(p.slot, false);
      if (fresh && worth(fresh, p.slot, fresh.cond ?? 100) > worth(p.q, p.slot, p.cond) * 0.93) swap(p.slot, fresh, 'tired legs');
    }
  }
  if (made) b.windows++;
}
/** Every tactical choice for one match */
export function prepare(l: Lineup, system: System, profile: Profile, own: number, them: Report, home: boolean, K: Tunables = TUNED, /** changes he may make for this opponent */ most = 2): { tactics: Tactics; asks: Map<number, Ask[]>; changes: Change[] } {
  const { plan, changes } = adapt(habitsWithout({ ...PRESETS[system.preset].plan, ...profile.creed }, l.xi, l.form, profile, K), l.xi, l.form, own, them, profile, home, K, most), jobs = assignBoth(l.xi, l, plan, changes.includes('full-back stays home'));
  // a second man takes the corners from the left
  const set = setPieces(l, plan), left = l.xi.reduce((a, p, i) => (i && i !== set.taker && i !== set.aim && (a < 0 || p.attributes.crossing > l.xi[a]!.attributes.crossing) ? i : a), -1);
  // his ideas, each with the man it suits best. Long balls to a striker who cannot win them are no idea.
  const men = l.xi.map((p) => forMatch(p)), told = { form: l.form, formIn: l.formIn ?? l.form, ...plan, ...jobs };
  const ideas = castIdeas(told, men).filter((x) => x.who !== undefined && (x.id !== 'target man' || ideaFit(men[x.who]!, x.id) > mean(men.slice(1).map((q) => ideaFit(q, x.id)))));
  return { tactics: { ...told, ideas, ...set, ...(left > 0 && { takerLeft: left }), swaps: naturalPairs(l, plan, profile) }, asks: personalInstructions(l), changes };
}
