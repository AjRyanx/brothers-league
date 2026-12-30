/** Is the plan working? Read from the event record alone: how often each idea and setting was tried, how far it came, and what it cost. It never says that a setting won the match: nobody can know how it would have gone otherwise. */
import type { IdeaId } from '../match/attack.ts';
import { startOf } from '../match/defend.ts';
import type { MatchRecord, Side, Tactics } from '../match/types.ts';
import { chanceAt } from './chances.ts';

export const SETTINGS = ['keeper short', 'keeper long', 'win it back', 'break fast', 'press high', 'switches', 'take men on', 'crosses', 'long shots', 'offside trap'] as const;
export type SettingId = (typeof SETTINGS)[number];
export type PlanKey = IdeaId | SettingId;
/** One try: where it began and ended, on the pitch as the record has it, and whether it came off */
export interface Try { minute: number; from: [number, number]; to: [number, number]; ok: boolean }
/** `came`: tries that came off. `made` and `cost` are in goals' worth, `sq` the sum of the squares of each try's difference: how much it varies. */
export interface PlanRow { key: PlanKey; /** A, B or C, when he used more than one plan */ plan?: string; tries: number; came: number; shots: number; goals: number; against: number; conceded: number; made: number; cost: number; sq: number; list: Try[] }
/** One thing he could change, and what that costs him */
export interface Tip { what: 'full-back' | 'behind' | 'keeper'; /** squad number of the full-back */ who?: number; side?: 'left' | 'right'; n: number; of: number }
/** What a chance goes back to: his own plan, or a price he chose to pay */
export interface Credit { yours?: PlanKey; price?: 'full-back' | 'offside trap' | 'high line' | 'keeper short'; who?: number }
/** What the settings of this side were in each version of them, and which slot a squad number plays in */
export interface Told { side: Side; /** which plan each version belongs to */ plan?: readonly string[]; tac: readonly Tactics[]; slotOf: (num: number) => number | undefined; /** how far each slot goes near their goal, 0 to 3 */ far: readonly (readonly number[])[]; /** the slots of the left and the right back with the ball, if there are any */ backs: readonly (readonly [number | undefined, number | undefined])[] }

const up = (t: Side, x: number) => (t ? 105 - x : x), across = (t: Side, y: number) => (t ? 68 - y : y);
const reached = (e: MatchRecord) => e.outcome === 'complete' || (e.action === 'cross' && e.outcome === 'won');
const onBall = (e: MatchRecord) => e.action === 'pass' || e.action === 'cross' || e.action === 'dribble' || e.action === 'shot';
const good = (e: MatchRecord) => e.q ?? e.p ?? 0;
const LASTS = 14, BACK = 12;
/** What came of a try that began at place `i`: his shots while they kept the ball, and theirs straight after it was lost */
function after(rec: readonly MatchRecord[], i: number, t: Side): { mine: number[]; theirs: number[] } {
  const e = rec[i]!, mine: number[] = [], theirs: number[] = []; let lost = -1;
  for (let k = i; k < rec.length; k++) {
    const q = rec[k]!; if (q.half !== e.half) break;
    if (lost < 0) {
      if (q.s - e.s > LASTS) break;
      if (q.team === t && q.action === 'shot') mine.push(k);
      if (k > i && q.action === 'restart') break;
      if (q.team !== t && (q.action === 'spell' || (q.action === 'shot') || ((q.action === 'pass' || q.action === 'cross') && reached(q)))) lost = q.s;
    }
    if (lost >= 0) { if (q.s - lost > BACK || q.action === 'restart' || (q.team === t && q.action === 'pass' && reached(q))) break; if (q.team !== t && q.action === 'shot') theirs.push(k); }
  }
  return { mine, theirs };
}
/** The ball really changed hands at place `i`: the other team had it for a while, and it is not lost again in the same second */
function held(rec: readonly MatchRecord[], i: number): boolean { const e = rec[i]!; for (let k = i - 1; k >= 0; k--) if (rec[k]!.action === 'spell') return rec[k]!.half === e.half && rec[k]!.team !== e.team && (rec[k]!.secs ?? 0) >= 4 && (e.secs ?? 0) >= 1.5; return false; }
/** The tries of one thing, each as its place in the record, its end and whether it came off */
type Found = { i: number; /** which version of his settings was in use */ v?: number; /** where what came of it begins, if that is later */ then?: number; to?: [number, number]; ok: boolean };
function tried(rec: readonly MatchRecord[], told: Told): Map<PlanKey, Found[]> {
  const t = told.side, out = new Map<PlanKey, Found[]>(), put = (key: PlanKey, f: Found) => { f.v = v; const l = out.get(key); if (l) l.push(f); else out.set(key, [f]); }, X = (p: readonly number[]) => up(t, p[0]!);
  let v = 0;
  rec.forEach((e, i) => {
    if (e.team === t) v = Math.min(e.tac, told.tac.length - 1);
    if (!e.from) return;
    const tac = told.tac[v]!, later = (secs: number, is: (q: MatchRecord) => boolean) => { for (let k = i + 1; k < rec.length && rec[k]!.half === e.half && rec[k]!.s - e.s <= secs; k++) if (is(rec[k]!)) return rec[k]; return undefined; };
    if (e.team === t) {
      if (e.action === 'idea') {
        // a run alone is no try yet: somebody has to play the ball it is for
        const key = e.outcome as IdeaId, least = key === 'target man' ? 20 : key === 'free the winger' ? 22 : 0, ball = (q: MatchRecord) => q.team === t && (q.action === 'pass' || q.action === 'cross') && !!q.from;
        const hit = later(9, key === 'cut-back' ? (q) => ball(q) && q.who === e.who && X(q.from!) > 86 : (q) => ball(q) && q.second === e.who && !!q.to && X(q.to) > X(q.from!) - 5 && Math.hypot(q.to[0] - q.from![0], q.to[1] - q.from![1]) > least);
        if (hit) put(key, { i: rec.indexOf(hit), to: hit.to, ok: reached(hit) });
      } else if (e.action === 'pass' && e.to) {
        const long = Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]);
        if (told.slotOf(e.who ?? -1) === 0 && X(e.from) < 18 && (tac.keeperBall === 'short' ? long < 32 : tac.keeperBall === 'long' && long > 38)) {
          const half = later(20, (q) => (q.team === t && !!q.from && onBall(q) && X(q.from) > 52.5) || (q.team !== t && q.action === 'spell')); put(tac.keeperBall === 'short' ? 'keeper short' : 'keeper long', { i, to: e.to, ok: tac.keeperBall === 'long' ? reached(e) : half?.team === t });
        }
        if (tac.switches === 2 && Math.abs(e.to[1] - e.from[1]) > 28) put('switches', { i, to: e.to, ok: reached(e) });
      } else if (e.action === 'cross' && ((tac.crossKind ?? 'any') !== 'any' || (tac.crossFrom ?? 'any') !== 'any' || tac.width === 2)) put('crosses', { i, to: e.to, ok: reached(e) });
      else if (e.action === 'dribble' && tac.takeOn === 2 && e.factors?.move !== undefined && e.outcome !== 'kept') put('take men on', { i, to: later(4, (q) => q.team === t && !!q.from && onBall(q))?.from, ok: e.outcome === 'past' });
      else if (e.action === 'shot' && tac.longShots === 2 && (e.factors?.distance ?? 0) > 18 && !e.factors?.set) put('long shots', { i, to: e.to, ok: e.outcome === 'goal' || e.outcome === 'save' });
      else if (e.action === 'spell') {
        const x = X(e.from), open = !rec.slice(Math.max(0, i - 2), i + 2).some((q) => q.action === 'restart'); if (!open) return;
        if (tac.win === 'counter' && x < 60 && held(rec, i)) { const there = later(10, (q) => (q.team === t && !!q.from && onBall(q) && X(q.from) > 70) || (q.team !== t && q.action === 'spell')); put('break fast', { i, to: there?.team === t ? there.from : undefined, ok: there?.team === t }); }
        if (startOf(tac) === 'high' && x > 62) put('press high', { i, ok: true });
      }
    } else if (e.action === 'spell' && X(e.from) > 52.5 && tac.lose === 'press' && held(rec, i)) {
      // he lost it: does he win it back at once?
      if (rec.slice(Math.max(0, i - 2), i + 2).some((q) => q.action === 'restart')) return;
      const again = later(7, (q) => (q.action === 'spell' && q.team === t) || q.action === 'restart'); const ok = again?.action === 'spell'; put('win it back', { i, ...(ok && { then: rec.indexOf(again!) }), to: again?.from, ok });
    } else if (tac.trap && e.action === 'pass' && e.to && (e.outcome === 'offside' || (e.factors?.through && e.outcome === 'complete')) && X(e.to) < 60) put('offside trap', { i, to: e.to, ok: e.outcome === 'offside' });
  });
  return out;
}
const minuteOf = (e: MatchRecord) => Math.min(e.half * 45, Math.floor(e.s / 60) + 1);
/** One row for each idea and setting that was tried, most tries first */
export function planRows(rec: readonly MatchRecord[], told: Told, show = 12): PlanRow[] {
  const many = new Set(told.plan).size > 1, lists = [...tried(rec, told)].flatMap(([key, all]): [PlanKey, string | undefined, Found[]][] => (many ? [...new Set(all.map((f) => told.plan![f.v!]!))].map((p) => [key, p, all.filter((f) => told.plan![f.v!] === p)]) : [[key, undefined, all]]));
  return lists.map(([key, plan, all]) => {
    const row: PlanRow = { key, ...(plan && { plan }), tries: all.length, came: 0, shots: 0, goals: 0, against: 0, conceded: 0, made: 0, cost: 0, sq: 0, list: [] }, seen = new Set<number>();
    // a shot belongs to the latest try before it
    for (const f of all.toReversed()) {
      const a = after(rec, f.then ?? f.i, told.side), sum = (l: number[]) => l.reduce((v, k) => { if (seen.has(k)) return v; seen.add(k); return v + good(rec[k]!); }, 0), n = (l: number[], goal = false) => l.filter((k) => !seen.has(k) && (!goal || rec[k]!.outcome === 'goal')).length;
      row.shots += n(a.mine); row.goals += n(a.mine, true); row.against += n(a.theirs); row.conceded += n(a.theirs, true);
      const made = sum(a.mine), cost = sum(a.theirs); row.made += made; row.cost += cost; row.sq += (made - cost) ** 2; if (f.ok) row.came++;
    }
    const r1 = (p: readonly number[]): [number, number] => [Math.round(p[0]! * 10) / 10, Math.round(p[1]! * 10) / 10];
    row.list = all.slice(-show).map((f) => { const e = rec[f.i]!; return { minute: minuteOf(e), from: r1(e.from!), to: r1(f.to ?? e.from!), ok: f.ok }; });
    for (const k of ['made', 'cost', 'sq'] as const) row[k] = Math.round(row[k] * 10000) / 10000;
    return row;
  }).sort((a, b) => b.tries - a.tries);
}
/** What an ordinary try brings between two equal teams, in goals' worth: attacks near their goal are worth something with any plan. The second number is how much one try differs from the next, squared. Both measured with `npm run plans`, over 210 matches each. */
export const USUAL_TRY: Record<PlanKey, readonly [number, number]> = { overlap: [0.0097, 0.00419], underlap: [0.0136, 0.0064], 'cut-back': [0.0282, 0.01649], 'through ball': [0.0217, 0.00936], 'one-two': [0.0144, 0.00707], 'free the winger': [0.0041, 0.00138], 'target man': [0.0092, 0.00669], 'late runners': [0.0538, 0.01973], 'keeper short': [-0.0022, 0.00169], 'keeper long': [0.0062, 0.00571], 'win it back': [0.0015, 0.0018], 'break fast': [-0.0003, 0.00155], 'press high': [0.0251, 0.0097], switches: [0.0052, 0.00221], 'take men on': [0.0082, 0.00401], crosses: [0.0106, 0.00231], 'long shots': [0.0037, 5e-05], 'offside trap': [-0.0202, 0.00722] };
export type Verdict = 'Working' | 'Mixed' | 'Costing you' | 'Too early to say';
/** Over several matches. It needs 20 tries, and a gap that luck alone would give less than one time in five. */
export function verdict(rows: readonly PlanRow[]): Verdict {
  const n = rows.reduce((a, r) => a + r.tries, 0); if (n < 20) return 'Too early to say';
  const [usual, spread] = USUAL_TRY[rows[0]!.key], gap = rows.reduce((a, r) => a + r.made - r.cost, 0) - usual * n, /* the ordinary spread, not that of these few tries: a quiet run looks steadier than it is */ luck = 1.28 * Math.sqrt(spread * n);
  return gap > luck ? 'Working' : gap < -luck ? 'Costing you' : 'Mixed';
}
/** A chance of either side at place `i` of the record, seen by the manager of `told.side` */
export function creditAt(rec: readonly MatchRecord[], i: number, told: Told): Credit {
  const s = rec[i]!, t = told.side, v = Math.min(rec[s.team === t ? i : rec.findLastIndex((e, k) => k < i && e.team === t)]?.tac ?? 0, told.tac.length - 1), tac = told.tac[v]!; if (s.action !== 'shot' || !s.from || s.factors?.set) return {};
  if (s.team === t) {
    const mine: MatchRecord[] = []; for (let k = i - 1; k >= 0 && s.half === rec[k]!.half && s.s - rec[k]!.s < 10; k--) { const e = rec[k]!; if (e.action === 'restart' || (e.team !== t && e.action === 'pass' && reached(e))) break; if (e.team === t) mine.push(e); }
    const last = mine.find((e) => e.second === s.who && (e.action === 'pass' || e.action === 'cross')), part = new Set([s.who, last?.who]), idea = mine.find((e) => e.action === 'idea' && part.has(e.who) && (e.outcome !== 'cut-back' || (last?.who === e.who && up(t, last!.from![0]) > 86)));
    if (idea) return { yours: idea.outcome as IdeaId };
    if (last?.factors?.yours) { if (last.action === 'cross' && ((tac.crossKind ?? 'any') !== 'any' || (tac.crossFrom ?? 'any') !== 'any' || tac.width === 2)) return { yours: 'crosses' }; if (tac.switches === 2 && last.to && Math.abs(last.to[1] - last.from![1]) > 28) return { yours: 'switches' }; }
    if (tac.takeOn === 2 && mine.some((e) => e.action === 'dribble' && e.outcome === 'past' && e.factors?.yours && part.has(e.who))) return { yours: 'take men on' };
    if (tac.longShots === 2 && s.factors?.yours && (s.factors.distance ?? 0) > 18) return { yours: 'long shots' };
    const won = mine.find((e) => e.action === 'spell'), at = won && rec.indexOf(won), lost = at ? rec.slice(Math.max(0, at - 30), at).findLast((e) => e.action === 'spell' && e.team !== t && won.s - e.s < 7) : undefined;
    return tac.lose === 'press' && lost?.from && up(t, lost.from[0]) > 40 ? { yours: 'win it back' } : {};
  }
  // theirs. Only what the record shows: where the ball went, and where his own man was seen just before
  const theirs: MatchRecord[] = [], ours: MatchRecord[] = []; for (let k = i - 1; k >= 0 && s.half === rec[k]!.half && s.s - rec[k]!.s < 18; k--) (rec[k]!.team === t ? ours : theirs).push(rec[k]!);
  const spell = theirs.find((e) => e.action === 'spell'), quick = !!spell && s.s - spell.s < 13, through = theirs.find((e) => e.factors?.through && e.outcome === 'complete' && s.s - e.s < 8);
  if (quick && tac.keeperBall === 'short' && ours.some((e) => e.action === 'pass' && told.slotOf(e.who ?? -1) === 0 && e.s < spell.s && spell.s - e.s < 10) && spell.from && up(t, spell.from[0]) < 48) return { price: 'keeper short' };
  if (through && tac.trap) return { price: 'offside trap' };
  if (quick) {
    const wide = theirs.find((e) => e.s >= spell.s && e.from && onBall(e) && up(t, e.from[0]) < 45 && Math.abs(e.from[1] - 34) > 13), y = wide && across(t, wide.from![1]), slot = y === undefined ? undefined : told.backs[v]?.[y < 34 ? 0 : 1];
    if (slot !== undefined && told.far[v]![slot]! >= 2) { const seen = ours.find((e) => e.who !== undefined && told.slotOf(e.who) === slot && e.from && up(t, e.from[0]) > 60 && e.s <= spell.s + 1); if (seen) return { price: 'full-back', who: seen.who }; }
  }
  return through && tac.line === 2 ? { price: 'high line' } : {};
}
/** At most one thing worth a thought, from where their chances came. It can be wrong. */
export function planTip(rec: readonly MatchRecord[], told: Told): Tip | undefined {
  const shots = rec.flatMap((e, i) => (e.action === 'shot' && e.team !== told.side && e.from && e.to && !e.factors?.set && good(e) > 0.05 ? [i] : [])), of = shots.length; if (of < 3) return undefined;
  const credits = shots.map((i) => creditAt(rec, i, told)), v = told.tac.length - 1, most = (n: number) => n >= 2 && n / of >= 0.5;
  const flank = shots.map((i) => { const path = chanceAt(rec, i, String).path.slice(0, -1), y = path.map((p) => across(told.side, p.from[1])).filter((q) => Math.abs(q - 34) > 11); return y.length ? (y.at(-1)! < 34 ? 0 : 1) : -1; });
  for (const k of [0, 1] as const) { const n = flank.filter((f) => f === k).length, slot = told.backs[v]?.[k]; if (n >= 3 && n / of >= 0.6 && slot !== undefined && told.far[v]![slot]! >= 2) return { what: 'full-back', side: k ? 'right' : 'left', n, of, who: slot }; }
  const behind = credits.filter((c) => c.price === 'high line' || c.price === 'offside trap').length; if (most(behind)) return { what: 'behind', n: behind, of };
  const keeper = credits.filter((c) => c.price === 'keeper short').length; return most(keeper) ? { what: 'keeper', n: keeper, of } : undefined;
}
/** What each of them is called on a screen */
export const PLAN_NAMES: Record<PlanKey, string> = { overlap: 'Overlap', underlap: 'Underlap', 'cut-back': 'Cut-back', 'through ball': 'Through ball', 'one-two': 'One-two', 'free the winger': 'Free the winger', 'target man': 'Target man', 'late runners': 'Late runners', 'keeper short': 'Building short', 'keeper long': 'Keeper plays long', 'win it back': 'Winning it back at once', 'break fast': 'Quick breaks', 'press high': 'Pressing high', switches: 'Changing sides', 'take men on': 'Taking men on', crosses: 'Your crosses', 'long shots': 'Long shots', 'offside trap': 'Offside trap' };
