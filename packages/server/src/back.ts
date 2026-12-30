/** What happened while he was on holiday, for the page he comes back to. It is kept in the save, so that closing the game loses nothing. Plan: Simulate and Holiday (v1), section 5. */
import type { BackPlace, BackReport, FixtureView } from './protocol.ts';
import type { Did } from './jobs.ts';
import { roomOf } from './people.ts';
import type { Seat, State } from './store.ts';

export interface Away { since: string; then: BackPlace; now: BackPlace; /** where the season ended, if it did */ ended?: BackPlace; money: number; /** who was there when he left */ squad: { id: number; name: string }[]; hurt: { id: number; name: string; matches: number }[]; /** out already when he left */ before: number[]; results: FixtureView[]; did: Did[]; plan?: AwayPlan }

/** Rules kept while a manager is away in a league played together. */
export interface AwayPlan { until: string; saved: boolean; rules?: import('./protocol.ts').SimRules; early: import('./protocol.ts').StopKind[]; returned?: true }

const squadOf = (s: State, me: Seat) => { const x = s.seasons.find((q) => q.clubs.has(me.club))!; return { x, squad: x.clubs.get(me.club)!.squad }; };
const moneyOf = (s: State, me: Seat): number => s.purses.get(me.club)?.money ?? 0;
const keyOf = (f: FixtureView) => `${f.date}/${f.home}`, didKey = (d: Did) => `${d.date}/${d.job}/${d.text}`;

/** Before the first day away */
export function leaving(s: State, me: Seat, place: BackPlace): Away {
  const { x, squad } = squadOf(s, me);
  return { since: s.today, then: place, now: place, money: moneyOf(s, me), squad: squad.map((p) => ({ id: p.id, name: p.name })), hurt: [], before: squad.filter((p) => x.players.get(p.id)!.injured).map((p) => p.id), results: [], did: [...(roomOf(s, me).did ?? [])].filter((d) => d.date >= s.today) };
}
/** Record the return date and the choices made in the holiday window. */
export function planAway(a: Away, plan: AwayPlan): void { a.plan = plan; }
export const planOf = (a: Away): AwayPlan | undefined => a.plan;
export const returned = (a: Away): boolean => !!planOf(a)?.returned;
export function returnAway(a: Away): void { const plan = planOf(a); if (plan) plan.returned = true; }
/** After every day away: what could be gone by the end is written down at once. `turned`: a new season began today. */
export function dayAway(s: State, me: Seat, a: Away, place: BackPlace, mine: readonly FixtureView[], turned: boolean): void {
  if (turned) a.ended = a.now;
  a.now = place;
  const had = new Set(a.results.map(keyOf)), did = new Set(a.did.map(didKey)), { x, squad } = squadOf(s, me);
  a.results.push(...mine.filter((f) => f.score && f.date >= a.since && !had.has(keyOf(f))));
  a.did.push(...(roomOf(s, me).did ?? []).filter((d) => d.date >= a.since && !did.has(didKey(d))));
  for (const p of squad) {
    const matches = x.players.get(p.id)!.injured; if (!matches || a.before.includes(p.id)) continue;
    const known = a.hurt.find((h) => h.id === p.id);
    if (!known) a.hurt.push({ id: p.id, name: p.name, matches }); else known.matches = Math.max(known.matches, matches);
  }
}
export function report(s: State, me: Seat, a: Away, unread: BackReport['unread']): BackReport {
  const { x, squad } = squadOf(s, me), now = new Set(squad.map((p) => p.id)), then = new Set(a.squad.map((p) => p.id));
  const fee = (id: number, sold: boolean): number | undefined => (sold ? me.bids.findLast((b) => b.player === id && b.state === 'done') : me.offers.findLast((o) => o.player === id && o.state === 'done'))?.fee;
  const move = (p: { id: number; name: string }, sold: boolean) => { const paid = fee(p.id, sold); return { id: p.id, name: p.name, ...(paid !== undefined && { fee: paid }) }; };
  return {
    since: a.since, until: s.today, then: a.then, now: a.now, ...(a.ended && { ended: a.ended }), money: { then: a.money, now: moneyOf(s, me) },
    results: a.results, hurt: a.hurt.map((h) => ({ ...h, still: now.has(h.id) && x.players.get(h.id)!.injured > 0 })),
    came: squad.filter((p) => !then.has(p.id)).map((p) => move(p, false)), went: a.squad.filter((p) => !now.has(p.id)).map((p) => move(p, true)),
    did: a.did.toReversed(), unread,
  };
}
