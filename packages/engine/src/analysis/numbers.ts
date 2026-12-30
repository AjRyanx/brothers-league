/** What every man did in a match, counted from the event record alone, so nothing here can disagree with what was played. Whatever a number says about a man, this is all it rests on. Plan: Moneyball (v1), section 5. */
import type { Position } from '@bl/shared';
import { slotsOf } from '../match/formations.ts';
import type { RoleId } from '../match/roles.ts';
import type { Actor, Match, MatchRecord, Side } from '../match/types.ts';

/** Sums over a match, so that matches can be added up. The save has a column for each, under the same name: a new one needs a migration. */
export const COUNTED = [
  'minutes', 'goals', 'assists', 'yellows', 'reds', /** covered */ 'metres',
  /** crosses are passes too. `rated`: all but throw-ins, goal kicks and the like, `expected`: how many of those an ordinary man would have brought to a teammate, see `usual`, `rated_ok`: how many he did */ 'passes', 'passes_ok', 'rated', 'rated_ok', 'expected', /** ten metres or more towards their goal */ 'forward', 'into_box', 'crosses', 'crosses_ok',
  /** passes that led to a shot, and how good those chances were */ 'chances', 'xa',
  'duels', 'past', /** the ball lost: a pass that did not arrive, or a duel */ 'lost',
  /** penalties are shots too */ 'shots', 'on_target', 'xg', 'penalties', 'penalty_goals', /** chances at the end of moves he had a part in */ 'moves_xg',
  'tackles', 'tackles_won', /** in their last third or just before it */ 'won_high', 'cut_out', 'clears', 'headed', 'fouls', 'fouled', /** opponents who got past him */ 'passed_by',
  /** what his actions added to the chance of a goal, and what they cost. See `WORTH`. */ 'gain', 'cost',
  /** a goalkeeper's: shots at his goal that he had to deal with, how many he stopped, and how many goals they were worth */ 'faced', 'saves', 'faced_xg', 'claims', 'claims_bad', 'sweeps',
] as const;
export type Counted = (typeof COUNTED)[number];
export interface Numbers extends Record<Counted, number> {
  id: number; side: Side; /** where he stood with the ball at the end, and his role there */ position: Position; role?: RoleId; /** or he came on */ started: boolean; rating: number;
  /** where he did it: his passes and duels, and where he won the ball. Six parts of the pitch from his own goal to theirs, each from the left to the right. */ on_ball: number[]; won_at: number[];
  /** every shot: how far from his own goal line and from the left in metres, how good the chance was, and whether it went in */ shot_list: [x: number, y: number, q: number, goal: 0 | 1][];
}
/** How likely a goal is while a team has the ball here: the chances of the next ten actions of the same move, over 600 matches of this engine on 29 December 2026. Twelve parts from the own goal to theirs; from the wing to the middle. It is not measured again when the balance changes, so that numbers of different seasons can be compared. */
export const WORTH: readonly (readonly [wing: number, half: number, middle: number])[] = [[0.003, 0.006, 0.003], [0.004, 0.005, 0.006], [0.005, 0.006, 0.006], [0.007, 0.008, 0.006], [0.008, 0.008, 0.009], [0.008, 0.009, 0.009], [0.01, 0.01, 0.009], [0.01, 0.011, 0.011], [0.011, 0.013, 0.014], [0.014, 0.016, 0.024], [0.025, 0.032, 0.109], [0.016, 0.069, 0.31]];
export const PAST = /** beating a man is worth this share of the place where it happens */ 0.3;
/** The chance that an ordinary man brings this ball to a teammate: how far, how pressed he is, how free the other one is, how clear the way, and from where. Nothing about how good he is, or he would only be compared with himself. From 37,500 passes and crosses in 48 matches of 29 December 2026; in 16 others it said 82% and 81% arrived. Like `WORTH` it is not measured again. */
export function usual(e: MatchRecord): number | undefined {
  const f = e.factors ?? {}, on = Number(f.pressure ?? 0), of = (z: number) => 1 / (1 + Math.exp(-z));
  if (e.action === 'cross') return f.crossing === undefined ? undefined : of(-0.348 - 0.953 * on + 0.0644 * Number(f.inBox ?? 0) - (f.low ? 0.585 : 0) - (f.cut ? 0.263 : 0) + (f.beaten ? 0.261 : 0));
  if (f.distance === undefined || !e.from) return undefined;
  const d = Number(f.distance) / 10, x = e.team ? 105 - e.from[0] : e.from[0];
  return of(3.358 - 0.919 * d - 0.043 * d * d - 2.006 * on + 0.2238 * Math.min(10, Number(f.marked ?? 5)) + 1.099 * Number(f.lane ?? 1) - (f.through ? 1.684 : 0) - (2.44 * x) / 105 + 0.437 * on * d);
}
const part = (v: number, whole: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor((v / whole) * n)));
type Spot = [x: number, y: number];
const worth = ([x, y]: Spot): number => WORTH[part(x, 105, 12)]![[0, 1, 2, 1, 0][part(y, 68, 5)]!]!;
/** the same place, seen by the other side */
const turned = ([x, y]: Spot): Spot => [105 - x, 68 - y];
const inBox = ([x, y]: Spot): boolean => x > 88.5 && Math.abs(y - 34) < 20.16;
const zone = ([x, y]: Spot): number => part(x, 105, 6) * 3 + part(y, 68, 3);
const PENALTY = 2, r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Everybody who played, in the order of `P` and `gone`. The record must still be there. */
export function numbersOf(m: Pick<Match, 'rec' | 'P' | 'gone' | 'T'>): Numbers[] {
  const until = new Map<string, number>(), key = (t: Side, num: number) => `${t}/${num}`, minute = (e: MatchRecord) => Math.min(90, Math.floor(e.s / 60) + 1);
  for (const e of m.rec) if (e.action === 'sub' && e.second !== undefined) until.set(key(e.team, e.second), minute(e)); else if (e.action === 'card' && e.outcome !== 'yellow') until.set(key(e.team, e.who!), minute(e));
  const men = new Map<string, Numbers>(), out: Numbers[] = [];
  for (const a of [...m.P, ...m.gone]) {
    if (a.q.id === undefined) continue;
    const n = { ...Object.fromEntries(COUNTED.map((k) => [k, 0])), id: a.q.id, side: a.t, ...jobOf(m, a), started: !a.came, rating: r3(a.rt), on_ball: Array<number>(18).fill(0), won_at: Array<number>(18).fill(0), shot_list: [] } as unknown as Numbers;
    n.minutes = Math.max(0, (until.get(key(a.t, a.num)) ?? 90) - a.came); n.goals = a.g; n.assists = a.a; n.metres = Math.round(a.km);
    men.set(key(a.t, a.num), n); out.push(n);
  }
  const him = (t: Side, num: number | undefined) => (num === undefined ? undefined : men.get(key(t, num)));
  /** at the feet he was meant for, or of another teammate. An opponent may have touched it on the way: then the record calls it intercepted, by a man of the same team. */
  const arrived = (e: MatchRecord): boolean => e.outcome === 'complete' || e.outcome === 'won' || (e.outcome === 'intercepted' && !him((1 - e.team) as Side, e.second) && !!him(e.team, e.second));
  // whoever began in goal, until he is changed or sent off
  const inGoal: (Numbers | undefined)[] = [0, 1].map((t) => { const a = [...m.P, ...m.gone].find((q) => q.t === t && q.slot === 0 && !q.came); return a && him(a.t, a.num); });
  let from = 0;
  const move = (end: number) => {
    // everybody who had a part in a move that ended in chances
    for (const t of [0, 1] as const) {
      let q = 0; const part = new Set<Numbers>();
      for (let i = from; i < end; i++) { const e = m.rec[i]!, n = e.team === t ? him(t, e.who) : undefined; if (!n) continue; if (e.action === 'shot') { q += e.q ?? 0; part.add(n); } else if ((e.action === 'pass' || e.action === 'cross') && arrived(e)) part.add(n); }
      if (q) for (const n of part) n.moves_xg += q;
    }
    from = end;
  };
  m.rec.forEach((e, i) => {
    if (e.spell !== m.rec[from]?.spell) move(i);
    if (e.action === 'sub') { const on = him(e.team, e.who), off = him(e.team, e.second); if (on && (inGoal[e.team] ? inGoal[e.team] === off : on.position === 'GK')) inGoal[e.team] = on; return; }
    const n = him(e.team, e.who); if (!n) return;
    const seen = (p: Spot): Spot => (e.team ? turned(p) : p), at = e.from && seen(e.from), to = e.to && seen(e.to), them = (1 - e.team) as Side;
    switch (e.action) {
      case 'pass': case 'cross': {
        if (!at) break;
        const ok = arrived(e), end = to ?? at;
        n.passes++; n.on_ball[zone(at)]!++;
        if (ok) n.passes_ok++;
        if (e.action === 'cross') { n.crosses++; if (ok) n.crosses_ok++; }
        const p = e.outcome === 'open' ? undefined : usual(e); if (p !== undefined) { n.rated++; n.expected += p; if (ok) n.rated_ok++; }
        if (ok) {
          if (end[0] - at[0] >= 10) n.forward++;
          if (inBox(end) && !inBox(at)) n.into_box++;
          const more = worth(end) - worth(at); if (more > 0) n.gain += more; else n.cost -= more;
        } else if (e.outcome !== 'open') {
          // nobody has it wrong when the half ends while the ball is on its way
          const gone = worth(at) + (e.outcome === 'intercepted' ? worth(turned(end)) : 0); n.lost++; n.cost += gone;
          const who = e.outcome === 'intercepted' ? him(them, e.second) : undefined; if (who) { who.cut_out++; who.gain += gone; won(who, turned(end)); }
        }
        break;
      }
      case 'dribble': {
        if (!at || (e.outcome !== 'past' && e.outcome !== 'lost')) break;
        n.duels++; n.on_ball[zone(at)]!++;
        if (e.outcome === 'past') { n.past++; n.gain += worth(at) * PAST; const beaten = him(them, e.second); if (beaten) { beaten.passed_by++; beaten.cost += worth(at) * PAST; } }
        else { n.lost++; n.cost += worth(at) + worth(turned(at)); }
        break;
      }
      case 'shot': {
        const q = e.q ?? 0, goal = e.outcome === 'goal', target = goal || e.outcome === 'save';
        n.shots++; n.xg += q; if (target) n.on_target++; if (at) n.shot_list.push([Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10, r3(q), goal ? 1 : 0]);
        if (e.factors?.kind === PENALTY) { n.penalties++; if (goal) n.penalty_goals++; }
        const mate = him(e.team, e.second); if (mate) { mate.chances++; mate.xa += q; }
        const k = target ? inGoal[them] : undefined; if (k) { k.faced++; k.faced_xg += q; if (!goal) k.saves++; }
        break;
      }
      // the record says where the man with the ball was, and that is where it was won
      case 'tackle': n.tackles++; if (e.outcome === 'won') { n.tackles_won++; if (at) { n.gain += worth(at) + worth(turned(at)); won(n, at); } } break;
      case 'clear': n.clears++; if (e.outcome === 'header') n.headed++; break;
      case 'foul': { n.fouls++; const f = him(them, e.second); if (f) f.fouled++; break; }
      case 'card': if (e.outcome !== 'red') n.yellows++; if (e.outcome !== 'yellow') { n.reds++; if (inGoal[e.team] === n) inGoal[e.team] = undefined; } break;
      case 'claim': if (e.outcome === 'caught' || e.outcome === 'punched') n.claims++; else n.claims_bad++; break;
      case 'sweep': n.sweeps++; break;
    }
  });
  move(m.rec.length);
  for (const n of out) for (const k of COUNTED) n[k] = r3(n[k]);
  return out;
}
function won(n: Numbers, at: Spot): void { n.won_at[zone(at)]!++; if (at[0] >= 65) n.won_high++; }
function jobOf(m: Pick<Match, 'T'>, a: Actor): { position: Position; role?: RoleId } {
  const tac = m.T[a.t]!.tac, role = (tac.rolesIn ?? tac.roles)?.[a.slot] as RoleId | undefined;
  return { position: slotsOf(tac.formIn ?? tac.form)[a.slot]!, ...(role && { role }) };
}
