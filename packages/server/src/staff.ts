/** Who knows what. A manager knows the true level of his own men, and of nobody else: for them he has an analyst and a chief scout, who can be wrong. Every message about a man goes through here, so that no true level leaves the server. Plan: Moneyball (v1), sections 6 and 7. */
import { ageAt, agreed, attrsOf, believed, daysBetween, KEY, type Levels, levelsOf, outlook, PEOPLE, type Staff, type Guess, type Season, sees, shownOf, staffOf, STAFF, stepIn, usualShape, tierOf, billOf, verdictOf, wageFor, type Post, workOf } from '@bl/engine';
import type { Attribute, Player } from '@bl/shared';
import type { Judged, NumbersView, Opinion, StaffView } from './protocol.ts';
import type { Man } from './buying.ts';
import type { Seat, State } from './store.ts';

const seasonAt = (s: State, club: number): Season => s.seasons.find((x) => x.clubs.has(club))!;
/** Until when a new man is a stranger, counted in all matches he has ever been watched in */
const strangers = (s: State, me: Seat): Record<number, number> => ((s.settings.fresh ??= {})[me.id] ??= {});
/** Plays for him, or is his and out on loan */
const his = (s: State, me: Seat, man: Man): boolean => man.club?.id === me.club || s.contracts.get(man.p.id)?.loan?.from === me.club;
/** Matches until a new man of his has shown what he can do */
export const settles = (s: State, me: Seat, man: Man): number => (his(s, me, man) ? Math.max(0, (s.settings.fresh?.[me.id]?.[man.p.id] ?? 0) - man.own.memory.seen) : 0);
/** He may see this man's true level */
export const knows = (s: State, me: Seat, man: Man): boolean => his(s, me, man) && !settles(s, me, man);
/** Somebody has joined. A man who comes home from a loan is no stranger. */
export function joins(s: State, me: Seat, id: number, seen: number): void { strangers(s, me)[id] ??= seen + STAFF.settle; }
/** Somebody has gone. `lent`: he comes back. */
export function goes(s: State, me: Seat, id: number, lent: boolean): void { if (lent) strangers(s, me)[id] ??= 0; else delete strangers(s, me)[id]; }

/** How often this club has met the others this season, and his own men's levels: worked out once for many men */
export interface Eyes { team: Levels; met: Map<number, number> }
export function eyesOf(s: State, me: Seat): Eyes {
  const x = seasonAt(s, me.club), met = new Map<number, number>();
  for (const r of x.results) { const other = r.home === me.club ? r.away : r.away === me.club ? r.home : undefined; if (other !== undefined) met.set(other, (met.get(other) ?? 0) + 1); }
  return { team: levelsOf(x.clubs.get(me.club)!, x), met };
}
/** Days until his scout is sure of a man he follows: 7 for a great one, 10 for an ordinary one, 14 for a poor one */
export const sureAfter = (s: State, me: Seat): number => Math.floor(14 - 7 * judgeOf(s, me, 'scout').attrs!.speed!);
/** and until he is fairly sure */
const fairAfter = (sure: number): number => Math.round(sure * 0.3);
/** How many good looks he has had at a man he has followed for so long: one, then three, then one a week */
export const looksIn = (s: State, me: Seat, days: number): number => { const sure = sureAfter(s, me); return days >= sure ? 3 + Math.floor((days - sure) / 7) : days >= fairAfter(sure) ? 1 : 0; };
/** Looks from following him, now and before */
export function weeksOn(s: State, me: Seat, id: number): number { const f = s.settings.follows?.[me.id]?.find((q) => q.player === id), w = f ? undefined : s.settings.watching?.[me.id]?.find((q) => q.player === id); return (s.settings.watched?.[me.id]?.[id] ?? 0) + (f ? looksIn(s, me, daysBetween(f.since, s.today)) : 0) + (w ? looksIn(s, me, daysBetween(w.since, s.today)) : 0); }
/** He was on a list the scout brought, so he has had one look */
const listed = (s: State, me: Seat, id: number): boolean => !!s.settings.looked?.[me.id]?.includes(id);
/** Matches the scout has seen of him: against us, some of the others, and more when we asked about him */
function watched(s: State, me: Seat, man: Man, e: Eyes): number {
  const own = his(s, me, man), near = man.x?.division === seasonAt(s, me.club).division;
  return (own ? 3 : 0) + weeksOn(s, me, man.p.id) + (man.club ? e.met.get(man.club.id) ?? 0 : 0) + Math.floor(Math.min(40, man.own.memory.seen) / (near ? 13 : 20)) + (me.tips.some((t) => t.player === man.p.id) ? 2 : 0) + (me.offers.some((o) => o.player === man.p.id) ? 1 : 0);
}
/** The one who judges men for him: how good he is, his weakness, and the key his mistakes hang on. An empty post is covered, badly. */
export function judgeOf(s: State, me: Seat, post: Post): Staff & { key: string } {
  const r = s.settings.staff?.[me.id], p = r?.people.find((q) => q.job === post), own = staffOf(s.world.seed, me.id, post);
  const who = { post, quality: !r ? own.quality : p?.quality ?? PEOPLE.cover, blind: p?.blind ?? own.blind }, key = p?.key ?? `${s.world.seed}/${me.id}`;
  return { ...who, key, attrs: attrsOf(key, who) };
}
/** What each of the two thinks, in points. This never leaves the server. */
function minds(s: State, me: Seat, man: Man, e: Eyes): { analyst?: Guess; scout: Guess; seen: number } {
  const age = ageAt(man.p, s.world.year), seen = watched(s, me, man, e), ask = (post: Post, n: number) => sees(judgeOf(s, me, post), judgeOf(s, me, post).key, man.p, man.own, age, n, man.club, !!man.abroad), analyst = ask('analyst', man.own.memory.seen + (s.settings.past?.[man.p.id] ?? 0));
  const scout = ask('scout', seen)!, looks = weeksOn(s, me, man.p.id), by = looks >= 3 ? 2 : looks >= 1 || listed(s, me, man.p.id) ? 1 : 0;
  return { ...(analyst && { analyst }), scout: { ...scout, sure: Math.max(scout.sure, by) as Guess['sure'] }, seen };
}
/** For the records of the two. It never leaves the server either. */
export const thinks = (s: State, me: Seat, man: Man, e = eyesOf(s, me)): { analyst?: Guess; scout: Guess } => minds(s, me, man, e);
/** The scout's own number, for the names he brings on Mondays */
export const scoutLevel = (s: State, me: Seat, man: Man, e = eyesOf(s, me)): number => minds(s, me, man, e).scout.level;
/** What he counts as in sums that everybody sees, while nobody knows him yet */
export const guessed = (s: State, me: Seat, man: Man, e = eyesOf(s, me)): number => { const m = minds(s, me, man, e); return agreed([...(m.analyst ? [m.analyst] : []), m.scout])!.level; };
/** The analyst and the scout are far from each other about him */
const apart = (m: { analyst?: Guess; scout: Guess }): boolean => !!m.analyst && Math.abs(m.analyst.level - m.scout.level) > 6;
/** Not good enough yet, but young enough to become it here */
export const forLater = (v: Judged, age: number): boolean => age <= 21 && v.step !== 'star' && v.step !== 'starter' && (v.could === 'star' || v.could === 'starter');
/** What he would be in this team, in a word */
export function viewOn(s: State, me: Seat, man: Man, e = eyesOf(s, me)): Judged {
  const { p, own } = man, shown = shownOf(p, own.memory), sure = knows(s, me, man), m = sure ? undefined : minds(s, me, man, e), both = m ? agreed([...(m.analyst ? [m.analyst] : []), m.scout])! : { level: shown, sure: 2 as const }, step = stepIn(e.team, p, both.level), age = ageAt(p, s.world.year);
  const [lo, hi] = outlook(s.world.seed, p, own.memory, age), could = age <= 25 ? stepIn(e.team, p, both.level + Math.max(0, (lo + hi) / 2 - shown)) : step;
  const seen = { tier: tierOf(both.level), step, sure: both.sure, ...(could !== step && { could }) };
  if (sure) return seen;
  const mine = seasonAt(s, me.club).clubs.get(me.club)!, aside = me.offers.filter((o) => o.state === 'open' || o.state === 'asked').reduce((a, o) => a + o.wage + (o.also?.wage ?? 0), 0);
  const wants = wageFor(believed(s.world.seed, p, own, age, man.club), age), room = s.purses.get(me.club)!.wages - billOf(mine, s.contracts) - aside, said = verdictOf(step, both.sure, age, wants, room);
  // a talent for later is worth a look, and once they know him a risk, but no man to leave
  const verdict = said === 3 && wants <= room && forLater(seen, age) ? (both.sure < 2 ? 1 : 2) : said;
  // when the two disagree, nobody signs him yet
  return { ...seen, verdict: verdict === 0 && apart(m!) ? 1 : verdict };
}
const round1 = (v: number): number => Math.round(v * 10) / 10;
/** A number for one of his own men: `true_` once he knows him, and until then what his staff think */
export const ownLevel = (s: State, me: Seat, man: Man, true_: number, e?: Eyes): { ovr: number; guess?: true } => (knows(s, me, man) ? { ovr: round1(true_) } : { ovr: Math.round(guessed(s, me, man, e)), guess: true });
/** A number for his own men, and a word for everybody */
export const levelFor = (s: State, me: Seat, man: Man, e?: Eyes): { ovr?: number; guess?: true; view: Judged } => ({ ...(his(s, me, man) && ((q) => ({ ...q, ovr: Math.round(q.ovr) }))(ownLevel(s, me, man, shownOf(man.p, man.own.memory), e))), view: viewOn(s, me, man, e) });

const GOOD: Partial<Record<Attribute, string>> = { pace: 'He is quick', acceleration: 'He is quick off the mark', strength: 'He is strong', stamina: 'He never gets tired', jumping: 'He jumps high', heading: 'He is good in the air', passing: 'He passes well', firstTouch: 'His first touch is good', dribbling: 'He is good on the ball', crossing: 'He crosses well', shooting: 'He shoots well from distance', finishing: 'He finishes well', tackling: 'He tackles well', positioning: 'He reads the game', workRate: 'He works hard', aggression: 'He goes in hard', vision: 'He sees the pass', composure: 'He stays calm', leadership: 'The others follow him', reflexes: 'His reflexes are good', handling: 'He holds what he reaches', distribution: 'He starts attacks well', aerial: 'He is good at crosses' };
const POOR: Partial<Record<Attribute, string>> = { pace: 'he is slow', acceleration: 'he needs time to get going', strength: 'he is easy to push aside', stamina: 'he tires early', jumping: 'he hardly gets off the ground', heading: 'he is weak in the air', passing: 'his passing is poor', firstTouch: 'the ball jumps off his foot', dribbling: 'he is clumsy on the ball', crossing: 'his crosses find nobody', shooting: 'he should not shoot from distance', finishing: 'he misses good chances', tackling: 'he is late in tackles', positioning: 'he is often in the wrong place', workRate: 'he does not work much', aggression: 'he pulls out of tackles', vision: 'he does not see the pass', composure: 'he gets nervous', reflexes: 'his reflexes are slow', handling: 'he drops balls', distribution: 'his kicks go astray', aerial: 'he stays on his line at crosses' };
/** His best and his worst side, for a man of his kind and level */
function sides(p: Player): string {
  const shape = usualShape(p.position, p.ability), rows = (Object.keys(GOOD) as Attribute[]).filter((k) => shape[k] > -9 && (p.position === 'GK') === (k === 'reflexes' || k === 'handling' || k === 'distribution' || k === 'aerial' || (p.position === 'GK' && k === 'composure'))).map((k) => ({ k, v: p.attributes[k] - p.ability - shape[k] })).sort((a, b) => b.v - a.v), top = rows[0]!, low = rows.filter((r) => POOR[r.k]).at(-1)!;
  return `${top.v > 3 ? GOOD[top.k]! : 'Nothing about him stands out'}${low.v < -4 ? `, but ${POOR[low.k]!}` : ''}.`;
}
const place = (n: number): string => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
/** The two numbers that say most about him, of those that count in his position: true, and only those with enough matches behind them */
function numbers(n: NumbersView | null, key_: readonly string[], name: (id: string) => string): string {
  const rows = (n?.figures ?? []).filter((f) => key_.includes(f.id) && f.rank !== undefined && f.of >= 6 && f.trust !== 'little').map((f) => ({ f, v: (f.rank! - 1) / Math.max(1, f.of - 1) })).sort((a, b) => a.v - b.v), top = rows[0], low = rows.at(-1);
  if (!top) return 'His numbers rest on too few matches to say more.';
  const say = (q: typeof top) => `${name(q.f.id)}: ${place(q.f.rank!)} of ${q.f.of}`;
  return `${say(top)}${low && low !== top && low.v >= 0.6 ? `. ${say(low)}` : ''}.`;
}
/** Both opinions side by side, with what each has to go by */
export function staffOn(s: State, me: Seat, man: Man, stats?: NumbersView | null, name: (id: string) => string = String, e = eyesOf(s, me)): StaffView {
  const m = minds(s, me, man, e), seen = m.seen + (listed(s, me, man.p.id) ? 1 : 0), say = (q: Guess, seen: number, says: string): Opinion => ({ tier: tierOf(q.level), step: stepIn(e.team, man.p, q.level), sure: q.sure, seen, says }), n = settles(s, me, man);
  return { ...(m.analyst && { analyst: say(m.analyst, man.own.memory.seen + (s.settings.past?.[man.p.id] ?? 0), stats === undefined ? '' : numbers(stats, KEY[workOf(man.p.position)], name)) }), scout: say(m.scout, seen, seen ? sides(man.p) : 'I have not seen him yet. This is what I hear.'), ...(n && { settles: n }) };
}
/** The scout has seen him, so his habits are known */
export const habits = (s: State, me: Seat, man: Man, e = eyesOf(s, me)): boolean => his(s, me, man) || watched(s, me, man, e) > 0;
/** What the world thinks of him: who counts as a big name */
export const fameOf = (s: State, man: Man): number => believed(s.world.seed, man.p, man.own, ageAt(man.p, s.world.year), man.club);
