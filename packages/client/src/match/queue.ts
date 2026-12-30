/** Which graphic is on the screen during a match. One at a time, the most important first. No drawing and no clock in here. */
import type { LiveEvent, LiveNow, LivePlayer } from '@bl/server/protocol';

export type GraphicKind = 'goal' | 'red' | 'inj' | 'sub' | 'yel' | 'elsewhere';
export interface Elsewhere { home: number; away: number; score: [number, number]; name: string; minute: number }
export interface Graphic { key: number; kind: GraphicKind; /** more than one if they belong together: two substitutions, or two men booked */ events: LiveEvent[]; other?: Elsewhere; /** when it was asked for */ at: number }
export interface Showing { current?: Graphic & { since: number }; waiting: Graphic[]; count: number }

/** real milliseconds: how long each stays, how long at least when something more important waits, and how long one waits before it is dropped */
export const STAYS: Record<GraphicKind, number> = { goal: 4500, red: 4000, inj: 3500, sub: 3500, yel: 3000, elsewhere: 3000 }, LEAST = 2500, WAITS = 10_000;
const ORDER: readonly GraphicKind[] = ['goal', 'red', 'inj', 'sub', 'yel', 'elsewhere'], rank = (g: Graphic) => ORDER.indexOf(g.kind);
export const nothing: Showing = { waiting: [], count: 0 };

export function ask(s: Showing, kind: GraphicKind, event: LiveEvent | undefined, now: number, other?: Elsewhere): Showing {
  // two of a kind are shown together: also one that comes while the first is on the screen, which then stays longer
  if (event && kind !== 'goal' && kind !== 'elsewhere') {
    const same = (g: Graphic) => g.kind === kind && g.events[0]!.side === event.side && g.events.length < 5, add = <T extends Graphic>(g: T): T => ({ ...g, events: [...g.events, event] });
    if (s.current && same(s.current)) return { ...s, current: { ...add(s.current), since: now } };
    const i = s.waiting.findIndex(same);
    if (i >= 0) return { ...s, waiting: s.waiting.map((g, k) => (k === i ? add(g) : g)) };
  }
  return { ...s, count: s.count + 1, waiting: [...s.waiting, { key: s.count + 1, kind, events: event ? [event] : [], at: now, ...(other && { other }) }] };
}
/** What is on the screen at this moment. Gives the same object back when nothing changed. */
export function step(s: Showing, now: number): Showing {
  const waiting = s.waiting.filter((g) => now - g.at <= WAITS), next = waiting.reduce<Graphic | undefined>((a, b) => (a && rank(a) <= rank(b) ? a : b), undefined), c = s.current;
  if (c) {
    const age = now - c.since, over = age >= STAYS[c.kind], urgent = !!next && rank(next) < rank(c);
    // a goal never waits: the score has changed
    if (!over && !(urgent && (next!.kind === 'goal' || age >= LEAST))) return waiting.length === s.waiting.length ? s : { ...s, waiting };
  } else if (!next) return waiting.length === s.waiting.length ? s : { ...s, waiting };
  return { count: s.count, waiting: waiting.filter((g) => g !== next), ...(next && { current: { ...next, since: now } }) };
}
/** While the clock stands still what waits gets no older. What was on the screen is over: it must not come back after the break. */
export const held = (s: Showing, by: number): Showing => ({ count: s.count, waiting: s.waiting.map((g) => ({ ...g, at: g.at + by })) });

const KINDS: Record<string, GraphicKind> = { goal: 'goal', red: 'red', inj: 'inj', sub: 'sub', yel: 'yel' };
/** the graphic an event gets, if any. What happened minutes ago is old news to somebody who has just come. */
export const kindOf = (e: LiveEvent, minute: number): GraphicKind | undefined => (e.player === undefined || e.minute < minute - 1 ? undefined : KINDS[e.kind]);

/** Why somebody was carded, in a few words */
export function cardReason(e: LiveEvent, him?: string): string {
  const on = him ? ` on ${him}` : '';
  switch (e.why) {
    case 'dangerous': return `dangerous tackle${on}`;
    case 'chance': return him ? `denied ${him} a clear chance` : 'denied a clear chance';
    case 'reckless': return `reckless foul${on}`;
    case 'promising': return him ? `stopped ${him} on the attack` : 'stopped a promising attack';
    case 'persistent': return 'too many fouls';
    default: return him ? `foul${on}` : '';
  }
}
export interface Fact { value: string; label: string }
export const ordinal = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** The most interesting thing about a goal, if there is one */
export function special(e: LiveEvent): Fact | undefined {
  const s = e.score, n = e.nth ?? 1;
  if (!s) return undefined;
  const mine = s[e.side], his = s[1 - e.side]!, was = (e.side ? [his, mine - 1] : [mine - 1, his]).join(' – ');
  if (n === 3) return { value: 'Hat-trick', label: '3 goals today' };
  if (n > 3) return { value: String(n), label: 'goals today' };
  if (e.minute >= 80 && mine === his + 1) return { value: 'Late lead', label: `it was ${was}` };
  if (mine === his) return { value: 'Equaliser', label: `it was ${was}` };
  if (n === 2) return { value: '2', label: 'goals today' };
  if ((e.metres ?? 0) >= 25) return { value: `${e.metres} m`, label: 'from goal' };
  if (e.how !== 'penalty' && e.chance && e.chance <= 1 / 12) return { value: `1 in ${Math.round(1 / e.chance)}`, label: 'chance' };
  return undefined;
}
/** Three things about a goal: the most interesting one, his season, and who set it up. Something else takes the place of one that is missing. */
export function goalFacts(e: LiveEvent, who: LivePlayer, second?: string): Fact[] {
  const best = special(e), season = who.goals + (e.nth ?? 1), out: Fact[] = [];
  if (best) out.push(best);
  out.push(season === 1 ? { value: 'First', label: 'this season' } : { value: String(season), label: 'this season' });
  if (second) out.push({ value: second, label: 'set it up' });
  if (e.how) out.push({ value: { header: 'Header', penalty: 'Penalty', 'free kick': 'Free kick' }[e.how], label: `from ${e.metres} m` });
  else if (best?.label !== 'from goal') out.push({ value: `${e.metres} m`, label: 'from goal' });
  return out.slice(0, 3);
}
/** One thing about the man with a chance */
export function chanceFact(who: LivePlayer, today: number, setUp: number, /** he plays for a club abroad: we have not seen his season */ abroad?: string): string {
  const goals = who.goals + today, assists = who.assists + setUp;
  if (goals) return `${goals} ${goals === 1 ? 'goal' : 'goals'} this season${today ? `, ${today} today` : ''}`;
  if (assists) return `${assists} ${assists === 1 ? 'assist' : 'assists'} this season`;
  if (abroad && !who.apps) return `Plays for ${abroad}`;
  return who.apps ? `${ordinal(who.apps + 1)} match this season` : 'First match this season';
}
/** Goals in other matches of this division since the last news. A brother's match has its own line already. */
export function goalsElsewhere(was: LiveNow['others'] | undefined, now: LiveNow['others'], matches: readonly { division: number; home: number; away: number }[], division: number | undefined, brothers: ReadonlySet<number>): Elsewhere[] {
  return now.flatMap((o, i) => { const f = matches[i], b = was?.[i]?.score; return !f || !b || !o.score || !o.last || f.division !== division || brothers.has(f.home) || o.score[0] + o.score[1] <= b[0] + b[1] ? [] : [{ home: f.home, away: f.away, score: o.score, name: o.last.name, minute: o.last.minute }]; });
}
