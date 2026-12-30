/** How a chance came about, read from the event record alone. It names only what is in the record: a cross is called a cross because somebody crossed. */
import type { MatchRecord, ShotResult, Side } from '../match/types.ts';

export const KINDS = ['high cross', 'low cross', 'cut-back', 'through ball', 'switch', 'one-two', 'past his man', 'rebound', 'ordinary pass', 'on his own'] as const;
export type Kind = (typeof KINDS)[number];
export const SET_KINDS = ['corner', 'free kick', 'throw-in', 'penalty'] as const;
export type ChanceKind = Kind | (typeof SET_KINDS)[number];
/** One arrow. `s` is the match second it began. The home side attacks towards x = 105. */
export interface Step { what: 'pass' | 'cross' | 'run' | 'shot'; from: [number, number]; to: [number, number]; s: number }
export interface Chance { team: Side; who: number; result: ShotResult; kind: ChanceKind; /** match second */ s: number; from: [number, number]; /** how good it was, 0 to 1 */ q: number; header?: boolean; /** the move, up to the shot */ path: Step[]; /** in words, without what became of it */ how: string }

/** Metres towards the goal this team attacks, and to the middle of the pitch */
const up = (e: MatchRecord, x: number) => (e.team ? 105 - x : x), aside = (y: number) => Math.abs(y - 34);
/** left, right or the middle, as the team that attacks sees it */
const flank = (team: Side, y: number): 'left' | 'right' | 'middle' => (aside(y) < 11 ? 'middle' : (y < 34) === (team === 0) ? 'left' : 'right');
const on = (team: Side, y: number) => { const f = flank(team, y); return f === 'middle' ? 'in the middle' : `on the ${f}`; }, off = (team: Side, y: number) => { const f = flank(team, y); return f === 'middle' ? 'from the middle' : `from the ${f}`; };
const arrives = (e: MatchRecord) => e.outcome === 'complete' || (e.action === 'cross' && e.outcome === 'won');

/** What this team did just before the shot, newest first. It ends where the other team had the ball. */
function before(rec: readonly MatchRecord[], i: number): { mine: MatchRecord[]; again: boolean } {
  const s = rec[i]!, mine: MatchRecord[] = [];
  for (let k = i - 1; k >= 0 && s.s - rec[k]!.s < 14 && mine.length < 24; k--) {
    const e = rec[k]!; if (e.half !== s.half || e.action === 'restart' || (e.team !== s.team && (e.action === 'pass' || e.action === 'cross') && e.outcome === 'complete')) break;
    if (e.action === 'shot' && e.team === s.team && s.s - e.s < 6) return { mine, again: true };
    if (e.team === s.team) mine.push(e);
  }
  return { mine, again: false };
}
/** The move behind a shot from open play. The most telling thing counts. */
export function kindOf(rec: readonly MatchRecord[], i: number): Kind | null {
  const s = rec[i]!; if (s.factors?.set || !s.from) return null;
  const { mine, again } = before(rec, i); if (again) return 'rebound';
  const balls = mine.filter((e) => e.action === 'pass' || e.action === 'cross'), last = balls[0], ago = (e: MatchRecord) => s.s - e.s;
  if (last && ago(last) < 6 && last.who === s.second) {
    const X = up(s, last.from![0]), to = up(s, s.from[0]);
    if (last.factors?.cut || (last.action === 'pass' && X > 92 && aside(last.from![1]) > 7 && to < X - 2 && aside(s.from[1]) < 14)) return 'cut-back';
    if (last.action === 'cross') return last.factors?.low ? 'low cross' : 'high cross';
    if (last.factors?.through) return 'through ball';
  }
  if (balls.some((e) => e.factors?.through && e.outcome === 'complete' && e.second === s.who && ago(e) < 9)) return 'through ball';
  const past = mine.find((e) => e.action === 'dribble' && e.outcome === 'past' && ago(e) < 6);
  if (past && (past.who === s.who || past.who === s.second)) return 'past his man';
  if (last && balls[1] && ago(balls[1]) < 7 && balls[1].who === s.who && balls[1].second === last.who && last.second === s.who) return 'one-two';
  if (balls.some((e) => ago(e) < 9 && e.action === 'pass' && e.to && Math.abs(e.to[1] - e.from![1]) > 28 && aside(e.to[1]) > 12 && e.outcome === 'complete')) return 'switch';
  return last && ago(last) < 6 ? 'ordinary pass' : 'on his own';
}
/** The restart a shot from a set piece goes back to */
function restartOf(rec: readonly MatchRecord[], i: number): MatchRecord | undefined {
  const s = rec[i]!; for (let k = i - 1; k >= 0 && rec[k]!.half === s.half; k--) if (rec[k]!.action === 'restart') return rec[k]!.team === s.team ? rec[k] : undefined;
  return undefined;
}
/** The balls that led to him, one after the other, as long as each was received by the man who did the next thing */
function chain(rec: readonly MatchRecord[], i: number): MatchRecord[] {
  const s = rec[i]!, out: MatchRecord[] = []; let who = s.who;
  for (const e of before(rec, i).mine) {
    if (e.action !== 'pass' && e.action !== 'cross') continue;
    if (!arrives(e) || e.second !== who || out.length === 5) break;
    out.unshift(e); who = e.who;
  }
  return out;
}
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
function pathOf(rec: readonly MatchRecord[], i: number, balls: MatchRecord[], restart: MatchRecord | undefined): Step[] {
  const s = rec[i]!, path: Step[] = [];
  // a corner or a long throw that nobody passed on
  if (!balls.length && restart?.from && s.factors?.set && s.factors.kind !== 2 && s.factors.kind !== 3) { const at = rec.find((e, k) => k < i && e.seq > restart.seq && (e.action === 'set piece' || e.action === 'cross') && e.team === s.team); path.push({ what: 'cross', from: restart.from, to: s.from!, s: at?.s ?? restart.s }); }
  balls.forEach((e, k) => {
    const next = balls[k + 1]?.from ?? s.from!, last = k === balls.length - 1, /* a cross is meant for a place, and met where it is met */ to = !e.to || (last && e.action === 'cross') ? next : e.to;
    path.push({ what: e.action as 'pass' | 'cross', from: e.from!, to, s: e.s });
    if (far(to, next) > 3) path.push({ what: 'run', from: to, to: next, s: Math.min(balls[k + 1]?.s ?? s.s, e.s + far(e.from!, to) / 14) });
  });
  return [...path, { what: 'shot', from: s.from!, to: s.to!, s: s.s }];
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** The chance behind the shot at place `i` of the record. `name`: what a squad number of his team is called. */
export function chanceAt(rec: readonly MatchRecord[], i: number, name: (num: number) => string): Chance {
  const s = rec[i]!, f = s.factors ?? {}, team = s.team, set = !!f.set, restart = set ? restartOf(rec, i) : undefined, balls = chain(rec, i), last = balls.at(-1), { mine } = before(rec, i), words: string[] = [];
  // a run that an idea of his manager's asked for, by the man who shoots or who gave him the ball
  const idea = mine.find((e) => e.action === 'idea' && s.s - e.s < 9 && ((e.outcome === 'overlap' || e.outcome === 'underlap') && last ? e.who === last.who && s.s - last.s < 6 && up(s, last.from![0]) > up(s, e.from![0]) + 5 : e.outcome === 'late runners' && e.who === s.who));
  const from = s.from!, metres = Math.round(f.distance ?? 0), kind: ChanceKind = f.kind === 2 ? 'penalty' : f.kind === 3 ? 'free kick' : set ? (restart?.outcome === 'corner' ? 'corner' : restart?.outcome === 'throw' ? 'throw-in' : 'free kick') : kindOf(rec, i)!;
  const by = last ? name(last.who!) : '';
  if (kind === 'penalty') words.push('penalty'); else if (f.kind === 3) words.push(`free kick, straight at goal from ${metres} m`);
  else {
    if (set) { const taken = restart && rec.slice(0, i).findLast((e) => e.seq > restart.seq && e.action === 'set piece' && e.team === team); words.push(`${kind} ${off(team, restart?.from?.[1] ?? 34)}${taken?.who === undefined ? '' : ` by ${name(taken.who)}`}`); }
    else {
      // how they came to the ball, if that was only just now
      const at = rec.findLastIndex((e, k) => k < i && e.action === 'spell' && e.team === team), won = rec[at], quiet = won && won.half === s.half && !rec.slice(Math.max(0, at - 2), i).some((e) => e.action === 'restart'), ago = won ? s.s - won.s : 99;
      if (quiet && won.from && kind !== 'rebound') { const X = up(s, won.from[0]); if (X > 65 && ago < 10) words.push('ball won high up'); else if (X < 48 && ago < 14) words.push('quick break'); }
    }
    const past = mine.find((e) => e.action === 'dribble' && e.outcome === 'past' && s.s - e.s < 6 && (e.who === s.who || e.who === last?.who)), beat = past && `${name(past.who!)} past his man ${on(team, past.from![1])}`, ends = last && s.s - last.s < 6 ? last : undefined;
    if (kind === 'rebound') words.push('first to the rebound');
    else {
      const beaten = !!beat && past.who !== s.who; if (beaten) words.push(beat);
      if (idea && idea.outcome !== 'late runners' && !beaten) words.push(`${idea.outcome} by ${name(idea.who!)}`);
      if (kind === 'switch') { const e = mine.find((e) => e.action === 'pass' && e.to && e.outcome === 'complete' && Math.abs(e.to[1] - e.from![1]) > 28 && aside(e.to[1]) > 12 && s.s - e.s < 9)!; words.push(`switched to the ${flank(team, e.to![1])} by ${name(e.who!)}`); }
      if (kind === 'one-two') words.push(`one-two with ${by || name(s.second!)}`);
      else if (kind === 'cut-back' && ends) words.push(beaten ? 'who pulls it back' : idea && idea.who === last!.who ? 'pulled back' : `pulled back ${off(team, ends.from![1])} by ${by}`);
      else if (ends?.action === 'cross') words.push(beaten ? `who ${ends.factors?.low ? 'drives it low across goal' : 'crosses'}` : idea && idea.who === last!.who ? (ends.factors?.low ? 'low cross' : 'cross') : `${ends.factors?.low ? 'low cross' : 'cross'} ${off(team, ends.from![1])} by ${by}`);
      else if (kind === 'through ball') { const e = balls.findLast((e) => e.factors?.through) ?? mine.find((e) => e.factors?.through && e.outcome === 'complete')!; words.push(`ball in behind from ${name(e.who!)}`); }
      else if (ends && !(kind === 'switch' && words.at(-1)!.endsWith(`by ${by}`))) words.push(beaten ? 'who finds him' : idea && idea.who === last!.who ? 'pass to him' : `pass from ${by}`);
      if (beat && past.who === s.who) words.push(`past his man ${on(team, past.from![1])}`);
      // he brought it in from the wing himself
      const came = f.inside && !(beat && past.who === s.who) ? mine.find((e) => e.action === 'dribble' && e.factors?.inside && e.who === s.who && s.s - e.s < 9) : undefined, side = came && flank(team, came.from![1]);
      if (came) words.push(side === 'middle' ? 'coming inside' : `coming inside from the ${side}`);
      else if (kind === 'on his own' && !ends && !beat) words.push('on his own');
    }
    if (idea?.outcome === 'late runners') words.push('arriving late');
    words.push(f.kind === 1 ? 'header' : metres > 20 ? `${f.curl ? 'curled ' : ''}shot from ${metres} m` : f.alone ? 'alone with the keeper' : f.curl ? 'curled shot' : 'shot');
  }
  return { team, who: s.who!, result: s.outcome as ShotResult, kind, s: s.s, from, q: s.q ?? 0, ...(f.kind === 1 && { header: true }), path: pathOf(rec, i, balls, restart), how: cap(words.join(', ')) };
}
/** Every shot of a match */
export const chances = (rec: readonly MatchRecord[], name: (team: Side, num: number) => string): Chance[] => rec.flatMap((e, i) => (e.action === 'shot' && e.from && e.to ? [chanceAt(rec, i, (n) => name(e.team, n))] : []));
