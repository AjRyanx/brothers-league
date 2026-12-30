/** What a manager can do with one click during a match: five quick calls, three plans, and rules that change the plan by themselves. The server and the screens both ask this file, so they cannot disagree. */
import { type Far, whoDoes } from '../match/attack.ts';
import { placesOf, slotFit } from '../match/formations.ts';
import type { SquadPlayer } from '../match/types.ts';
import { settingsOf, type Sheet } from '../world/choice.ts';
import type { Plan } from './presets.ts';
import { teamShape } from './shape.ts';

export const CALL_IDS = ['forward', 'calm', 'win', 'wide', 'out'] as const;
export type CallId = (typeof CALL_IDS)[number];
export const CALL_NAMES: Record<CallId, string> = { forward: 'Forward!', calm: 'Calm it down', win: 'Win it back', wide: 'Get it wide', out: 'See it out' };
/** What each of them asks of the cards. `Forward!` and `Get it wide` move men as well. */
export const CALLS: Record<CallId, Partial<Plan>> = {
  forward: { ment: 1 }, calm: { tempo: 0, pass: 0, patience: 2 }, win: { start: 'high', press: 2, lose: 'press', line: 2 }, wide: { width: 2, way: 'any', switches: 2 }, out: { ment: -1, tempo: 0, win: 'keep' },
};
/** Something in a call that his own hand has taken back: a setting, or a man by his slot */
export type Held = keyof Plan | `man ${number}`;
/** the sides, 0 left and 1 right, where nobody is out by the line while the team attacks */
function emptySides(x: Sheet): number[] {
  const spots = teamShape(settingsOf(x), 76, true, new Map(x.asks)).slice(1); return [0, 1].filter((k) => !spots.some((s) => s.x > 50 && (k ? s.y > 53 : s.y < 15)));
}
const at = <T>(list: readonly (T | null)[] | undefined, i: number, v: T | null): (T | null)[] => Array.from({ length: 11 }, (_, k) => (k === i ? v : (list?.[k] ?? null)));
const sent = (x: Sheet, i: number, far: Far): Sheet => ({ ...x, far: at(x.far, i, far), near: at(x.near, i, null) });
/** The plan as it is played: his own, with a quick call on top while it is on. His plan itself is never touched. */
export function called(x: Sheet, call?: CallId, off: readonly Held[] = []): Sheet {
  if (!call) return x;
  let out: Sheet = { ...x, plan: { ...x.plan, ...Object.fromEntries(Object.entries(CALLS[call]).filter(([k]) => !off.includes(k as Held))) } };
  const group = placesOf(x.formIn).map(([g]) => g), free = (i: number) => !off.includes(`man ${i}`);
  if (call === 'forward') {
    // everybody who can goes one step further, from the back to the front. A wing is never left empty, and the centre-backs and whoever guards them stay
    const now = whoDoes(settingsOf(x)), role = (i: number) => x.rolesIn[i];
    for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].sort((a, b) => Number(group[b] === 'FB') - Number(group[a] === 'FB') || a - b)) {
      const far = now[i]!.far, most = group[i] === 'FB' ? 2 : 3; if (!free(i) || group[i] === 'DC' || role(i) === 'anchor' || far >= most || (far === 0 && group[i] !== 'FB')) continue;
      const next = sent(out, i, (far + 1) as Far); if (emptySides(next).length <= emptySides(out).length) out = next;
    }
  }
  if (call === 'wide') for (const k of emptySides(out)) {
    // somebody has to be out there, or the call can't do what it says
    const spots = teamShape(settingsOf(out), 76, true, new Map(out.asks)), line = k ? 68 : 0;
    for (const s of spots.filter((q) => q.slot && group[q.slot] !== 'DC' && group[q.slot] !== 'ST' && free(q.slot) && (k ? q.y > 34 : q.y < 34)).sort((a, b) => Math.abs(a.y - line) - Math.abs(b.y - line))) {
      const had = new Map(out.asks).get(s.slot) ?? [], next = sent({ ...out, asks: [...out.asks.filter(([i]) => i !== s.slot), [s.slot, [...had.filter((a) => a !== 'inside' && a !== 'roam' && a !== 'wide'), 'wide']]] }, s.slot, group[s.slot] === 'CM' ? 1 : 2);
      if (!emptySides(next).includes(k)) { out = next; break; }
    }
  }
  return out;
}
/** What a change by hand takes out of a call that is on: his hand wins */
export function takenBack(was: Sheet, now: Sheet, call: CallId): Held[] {
  const on = called(was, call), same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), man = (x: Sheet, i: number) => [x.far?.[i], x.near?.[i], new Map(x.asks).get(i), x.rolesIn[i]];
  return [...(Object.keys(CALLS[call]) as (keyof Plan)[]).filter((k) => !same(was.plan[k], now.plan[k])), ...Array.from({ length: 11 }, (_, i) => i).filter((i) => !same(man(was, i), man(now, i)) && !same(man(was, i), man(on, i))).map((i): Held => `man ${i}`)];
}

export const PLAN_KEYS = ['A', 'B', 'C'] as const;
export type PlanLetter = (typeof PLAN_KEYS)[number];
/** "If we are losing after 75 minutes, use plan B." */
export interface Rule { when: 'losing' | 'drawing' | 'winning'; after: number; use: PlanLetter }
/** His three plans. The one that starts the match is his team sheet; the others wait here. */
export interface Plans { on: PlanLetter; names: Partial<Record<PlanLetter, string>>; others: Partial<Record<PlanLetter, Sheet>>; rules: Rule[] }
export const noPlans = (): Plans => ({ on: 'A', names: {}, others: {}, rules: [] });
/** What is wrong with these rules, in words */
export function rulesProblem(rules: readonly Rule[], plans: Plans): string | undefined {
  if (rules.length > 2) return 'Two rules at most';
  if (rules.length === 2 && rules[0]!.when === rules[1]!.when) return 'Each rule needs a case of its own';
  for (const r of rules) { if (!['losing', 'drawing', 'winning'].includes(r.when) || !Number.isInteger(r.after) || r.after < 1 || r.after > 90) return 'That rule makes no sense'; if (r.use !== plans.on && !plans.others[r.use]) return `Plan ${r.use} is empty`; }
  return undefined;
}
/** The first rule whose case has come. `lead`: goals ahead. */
export const ruleNow = (rules: readonly Rule[], minute: number, lead: number): Rule | undefined => rules.find((r) => minute >= r.after && (r.when === 'losing' ? lead < 0 : r.when === 'winning' ? lead > 0 : lead === 0));
/** Who goes where when the plan changes: everybody who has a place in it takes that, and the others the places left, each the one that suits him best. Gives player ids in slot order; the keeper stays. */
export function placesFor(x: Sheet, men: readonly { id: number; q: SquadPlayer }[]): number[] {
  const out: (number | undefined)[] = [men[0]!.id], rest = men.slice(1).filter((m) => { const s = x.xi.indexOf(m.id); if (s > 0) out[s] = m.id; return s <= 0; }), slots = Array.from({ length: 10 }, (_, i) => i + 1).filter((s) => out[s] === undefined);
  const pairs = rest.flatMap((m) => slots.map((s) => ({ id: m.id, s, fit: slotFit(m.q, x.form, s) + slotFit(m.q, x.formIn, s) }))).sort((a, b) => b.fit - a.fit || a.s - b.s || a.id - b.id);
  for (const p of pairs) if (out[p.s] === undefined && !out.includes(p.id)) out[p.s] = p.id;
  return out as number[];
}
