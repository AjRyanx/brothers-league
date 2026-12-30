/** What one side did in a match, counted the same way whatever its settings were, so that two matches can be put beside each other. Read from the event record alone. */
import type { MatchRecord, Side } from '../match/types.ts';
import { chanceAt } from './chances.ts';

/** how often, and how often it came off */
export type Tally = [tries: number, came: number];
/** as the team that attacks sees it */
export type Sides = [left: number, middle: number, right: number];
export interface Counts {
  /** the ball won near their goal */ high: number;
  /** the ball lost in their half, and won back within 7 seconds */ again: Tally;
  /** the ball won in the own half or around halfway, and their last third reached within 10 seconds */ breaks: Tally;
  /** the ball lost near the own goal */ low: number;
  /** passes from the keeper, and those that reached a man */ keeper: Tally;
  switches: Tally; crosses: Tally; /** going past a man with the ball */ duels: Tally;
  /** shots from outside the box, and those on target or in */ far: Tally;
  /** what their crosses, balls in behind and corners came to */ theirCrosses: Tally; behind: number; offside: number;
  /** corners, and shots from them */ corners: Tally; theirCorners: Tally;
  /** shots in open play by the side they came from: his own by his left and right, theirs by his left and right too */ from: Sides; against: Sides;
}
const up = (t: Side, x: number) => (t ? 105 - x : x);
const reached = (e: MatchRecord) => e.outcome === 'complete' || (e.action === 'cross' && e.outcome === 'won');
/** 0 left, 1 middle, 2 right, as side `t` looks up the pitch */
const lane = (t: Side, y: number): 0 | 1 | 2 => (Math.abs(y - 34) < 11 ? 1 : (y < 34) === (t === 0) ? 0 : 2);
/** `keeper`: whether this squad number of his is in goal */
export function countsOf(rec: readonly MatchRecord[], t: Side, keeper: (num: number) => boolean): Counts {
  const c: Counts = { high: 0, again: [0, 0], breaks: [0, 0], low: 0, keeper: [0, 0], switches: [0, 0], crosses: [0, 0], duels: [0, 0], far: [0, 0], theirCrosses: [0, 0], behind: 0, offside: 0, corners: [0, 0], theirCorners: [0, 0], from: [0, 0, 0], against: [0, 0, 0] };
  const put = (l: Tally, ok: boolean) => { l[0]++; if (ok) l[1]++; };
  const later = (i: number, secs: number, is: (q: MatchRecord) => boolean) => { const e = rec[i]!; for (let k = i + 1; k < rec.length && rec[k]!.half === e.half && rec[k]!.s - e.s <= secs; k++) if (is(rec[k]!)) return rec[k]; return undefined; };
  /** nobody was given the ball: it was won */
  const open = (i: number) => !rec.slice(Math.max(0, i - 2), i + 2).some((q) => q.action === 'restart');
  const held = (i: number) => { const e = rec[i]!; for (let k = i - 1; k >= 0; k--) if (rec[k]!.action === 'spell') return rec[k]!.half === e.half && rec[k]!.team !== e.team && (rec[k]!.secs ?? 0) >= 4 && (e.secs ?? 0) >= 1.5; return false; };
  let corner: { of: Side; hit: boolean } | undefined;
  rec.forEach((e, i) => {
    const mine = e.team === t;
    if (e.action === 'restart') { corner = e.outcome === 'corner' ? { of: e.team, hit: false } : undefined; if (corner) (mine ? c.corners : c.theirCorners)[0]++; }
    if (!e.from) return;
    const x = up(t, e.from[0]), long = e.to ? Math.abs(e.to[1] - e.from[1]) : 0;
    if (e.action === 'shot') {
      if (corner && corner.of === e.team && e.factors?.set && !corner.hit) { corner.hit = true; (mine ? c.corners : c.theirCorners)[1]++; }
      if (e.factors?.set || !e.to) return;
      if (mine && (e.factors?.distance ?? 0) > 18) put(c.far, e.outcome === 'goal' || e.outcome === 'save');
      // where the last ball came from, or else where he shot from
      const path = chanceAt(rec, i, String).path, last = path.findLast((p) => p.what === 'pass' || p.what === 'cross');
      (mine ? c.from : c.against)[lane(t, (last ?? path.at(-1)!).from[1])]++;
    } else if (e.action === 'spell') {
      if (!open(i)) return;
      if (mine) { if (x > 62) c.high++; if (x < 60 && held(i)) { const there = later(i, 10, (q) => (q.team === t && !!q.from && (q.action === 'pass' || q.action === 'cross' || q.action === 'dribble' || q.action === 'shot') && up(t, q.from[0]) > 70) || (q.team !== t && q.action === 'spell')); put(c.breaks, there?.team === t); } }
      else if (held(i)) { if (x < 35) c.low++; if (x > 52.5) put(c.again, ((q) => q?.action === 'spell')(later(i, 7, (q) => (q.action === 'spell' && q.team === t) || q.action === 'restart'))); }
    } else if (e.action === 'pass' && e.to) {
      if (mine) { if (keeper(e.who ?? -1) && x < 18) put(c.keeper, reached(e)); if (long > 28) put(c.switches, reached(e)); }
      else { if (e.outcome === 'offside') c.offside++; if (e.factors?.through && e.outcome === 'complete') c.behind++; }
    } else if (e.action === 'cross') put(mine ? c.crosses : c.theirCrosses, reached(e));
    else if (e.action === 'dribble' && mine && e.factors?.move !== undefined && e.outcome !== 'kept') put(c.duels, e.outcome === 'past');
  });
  return c;
}
