/** "Is it working?": a manager's own plan in the event record, in words. Nothing here may ever go to anybody but that manager. */
import { type Credit, creditAt, type Match, PLAN_NAMES, type PlanRow, planRows, planTip, type Side, slotsOf, type Tactics, type Told, verdict, whoDoes } from '@bl/engine';
import type { IdeaRecord, Mark, MatchReport, WorkingRow, WorkingView } from './protocol.ts';

const BACKS = [['LB', 'LWB'], ['RB', 'RWB']];
/** `plans`: his settings, one for each time he changed them */
export function toldOf(m: Match, side: Side, plans: readonly Tactics[], letters?: readonly string[]): Told {
  const slots = new Map([...m.gone, ...m.P].filter((p) => p.t === side).map((p) => [p.num, p.slot]));
  return { side, ...(letters && { plan: letters }), tac: plans, slotOf: (num) => slots.get(num), far: plans.map((t) => whoDoes(t).map((j) => j.far)), backs: plans.map((t) => { const at = slotsOf(t.formIn ?? t.form), find = (k: 0 | 1) => { const i = at.findIndex((p) => BACKS[k]!.includes(p)); return i < 0 ? undefined : i; }; return [find(0), find(1)] as const; }) };
}
const nameOf = (m: Match, side: Side, num?: number) => [...m.gone, ...m.P].find((p) => p.t === side && p.num === num)?.n ?? 'your full-back';
/** The small line under a chance */
export function markOf(m: Match, i: number, told: Told): Mark | undefined {
  const c: Credit = creditAt(m.rec, i, told); if (c.yours) return { text: `Your idea: ${PLAN_NAMES[c.yours].toLowerCase()}`, good: true };
  const text = c.price === 'full-back' ? `They got in behind ${nameOf(m, told.side, c.who)}, who was forward` : c.price === 'offside trap' ? 'They beat your offside trap' : c.price === 'high line' ? 'They got in behind your high line' : c.price === 'keeper short' ? 'You lost it while building short' : undefined;
  return text === undefined ? undefined : { text, good: false };
}
/** the same idea, in several plans or matches, as one row */
const together = (rows: readonly PlanRow[]): PlanRow => rows.reduce((a, r) => ({ key: a.key, tries: a.tries + r.tries, came: a.came + r.came, shots: a.shots + r.shots, goals: a.goals + r.goals, against: a.against + r.against, conceded: a.conceded + r.conceded, made: a.made + r.made, cost: a.cost + r.cost, sq: a.sq + r.sq, list: [] }));
/** What each idea and setting has done this season, most used first. The verdict is about his latest matches with it, as in a report. */
export function recordOf(reports: readonly MatchReport[]): IdeaRecord[] {
  const keys = [...new Set(reports.flatMap((r) => r.working?.rows.filter((q) => q.tries).map((q) => q.key) ?? []))];
  return keys.map((key) => { const each = reports.flatMap((r) => { const all = r.working?.rows.filter((q) => q.key === key && q.tries) ?? []; return all.length ? [together(all)] : []; }), { list: _, ...sum } = together(each); return { ...sum, name: PLAN_NAMES[key], matches: each.length, verdict: each.length < 2 ? 'Too early to say' : verdict(each.slice(-LAST)) } satisfies IdeaRecord; }).sort((a, b) => b.matches - a.matches || b.tries - a.tries);
}
const round = (v: number) => Math.round(v * 10) / 10, LAST = 5;
/** `before`: his reports of this season, the latest last. `counts`: whether this match counts for what is said about the idea. While it is played, it does not. */
export function workingOf(m: Match, rec: Match['rec'], told: Told, before: readonly MatchReport[], counts: boolean): WorkingView {
  const rows = planRows(rec, told), now = told.tac.at(-1)!, blank = (key: PlanRow['key']): PlanRow => ({ key, tries: 0, came: 0, shots: 0, goals: 0, against: 0, conceded: 0, made: 0, cost: 0, sq: 0, list: [] });
  const used = new Set(told.plan).size > 1, latest = used ? told.plan!.at(-1) : undefined;
  for (const i of now.ideas ?? []) if (!rows.some((r) => r.key === i.id && r.plan === latest)) rows.push({ ...blank(i.id), ...(latest && { plan: latest }) });
  const ideas = new Set<string>((now.ideas ?? []).map((i) => i.id)), said = rows.sort((a, b) => (a.plan ?? '').localeCompare(b.plan ?? '') || Number(ideas.has(b.key)) - Number(ideas.has(a.key)) || b.tries - a.tries).map((r): WorkingRow => {
    const past = before.flatMap((x) => { const all = x.working?.rows.filter((q) => q.key === r.key && q.tries) ?? []; return all.length ? [together(all)] : []; }), mine = rows.filter((q) => q.key === r.key && q.tries), all = [...past, ...(counts && mine.length ? [together(mine)] : [])].slice(-LAST);
    return { ...r, name: PLAN_NAMES[r.key], past: { matches: all.length, tries: all.reduce((a, q) => a + q.tries, 0) }, verdict: all.length < 2 ? 'Too early to say' : verdict(all) };
  });
  const t = planTip(rec, told), them = t && `${t.n} of their ${t.of} good chances`, tip = !t ? undefined : t.what === 'full-back' ? `${them} came down your ${t.side}. Your ${t.side} back often goes forward. You could tell him to stay back. Then you have one man fewer on that side in attack.` : t.what === 'behind' ? `${them} came from balls in behind your defence. You could bring the defensive line back. Then there is more room in front of it.` : `${them} came after a ball lost while you built short. Your keeper could mix it with long balls. Then you give the ball away more often, but further from your goal.`;
  const shots = (t: Side) => round(rec.reduce((a, e) => a + (e.action === 'shot' && e.team === t ? e.q ?? 0 : 0), 0));
  return { rows: said, ...(tip && { tip }), done: { tries: rows.reduce((a, r) => a + r.tries, 0), came: rows.reduce((a, r) => a + r.came, 0) }, chances: [shots(told.side), shots((1 - told.side) as Side)] };
}
