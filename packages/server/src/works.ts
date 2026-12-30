/** The academy and the ground of a manager's club: what can be built, what it costs, and the day it is finished. The numbers are in engine/src/world/works.ts. Computer clubs build nothing: they have no books. */
import { groundName } from './sponsors.ts';
import { academyCost, academyUpkeep, closedSeats, fills, INCOME, LEAGUE, monthsLater, noWorks, type Project, SIDE_NAME, SIDES, type StandSide, standCost, WORKS, type Works } from '@bl/engine';
import { asideOf, cash, type Letter, seasonOf } from './buying.ts';
import type { WorksView } from './protocol.ts';
import { type Seat, standLevel, type State } from './store.ts';

export const worksOf = (s: Pick<State, 'settings'>, seat: number): Works => s.settings.works?.[seat] ?? noWorks();
const clubOf = (s: State, me: Seat) => seasonOf(s, me.club).clubs.get(me.club)!;
/** Seats added and seats closed, for the books */
export const seatsOf = (s: State, me: Seat): { seats: number; closed: number } => { const w = worksOf(s, me.id); return { seats: w.seats, closed: closedSeats(w, clubOf(s, me).capacity) }; };
/** How big each stand is, with what was built. `works`: of the club's manager, if it has one. */
export const standsOf = (capacity: number, w?: Works): [number, number, number, number] => SIDES.map((q) => Math.min(WORKS.top, standLevel(capacity - (w?.seats ?? 0), q) + (w?.built[q] ?? 0))) as [number, number, number, number];
/** What stands in the way of it, or what it costs and brings */
function plan(s: State, me: Seat, what: Project): { cost: number; seats?: number; closed?: string } {
  const w = worksOf(s, me.id), c = clubOf(s, me), money = s.purses.get(me.club)!.money - asideOf(me).money, reserve = s.settings.academyReserve?.[me.id] ?? 0, dear = (cost: number, from = money) => (from < cost ? `${cash(cost)}. You don’t have enough allocated money.` : undefined);
  if (what === 'academy') { const cost = academyCost(c.division, w.academy), why = cost === undefined ? 'It is as good as it can be.' : w.now.some((n) => n.what === 'academy') ? 'They are building already.' : dear(cost, reserve); return { cost: cost ?? 0, ...(why && { closed: why }) }; }
  const available = money - reserve;
  const level = standsOf(c.capacity, w)[SIDES.indexOf(what)]!, seats = WORKS.seats[level] ?? 0, cost = standCost(c.division, seats), other = w.now.find((n) => n.what !== 'academy');
  const why = !seats ? 'As big as it can be.' : c.capacity + seats > WORKS.most ? `No ground here may hold more than ${WORKS.most.toLocaleString('en-GB')}.` : other ? 'One stand at a time.' : dear(cost, available);
  return { cost, seats, ...(why && { closed: why }) };
}
export function worksView(s: State, me: Seat): WorksView {
  const w = worksOf(s, me.id), c = clubOf(s, me), levels = standsOf(c.capacity, w), all = plan(s, me, 'academy');
  // a year at the place in the middle of the table, against what a seat costs to keep
  const brings = (seats: number) => Math.round((seats * (fills(LEAGUE.clubs / 2) * INCOME.ticket[c.division] * (LEAGUE.rounds / 2) - INCOME.ground[c.division])) / 1e4) * 1e4;
  return { academy: { level: w.academy, top: WORKS.academy.length + 1, upkeep: academyUpkeep(c.division, w.academy), next: academyUpkeep(c.division, w.academy + 1), cost: all.cost, ...(all.closed && { closed: all.closed }) }, ground: groundName(s, c.id, c.ground), capacity: c.capacity, shut: closedSeats(w, c.capacity), stands: SIDES.map((side, i) => { const p = plan(s, me, side); return { side, name: SIDE_NAME[side], level: levels[i]!, seats: p.seats ?? 0, cost: p.cost, brings: brings(p.seats ?? 0), ...(p.closed && { closed: p.closed }) }; }), money: s.purses.get(me.club)!.money - asideOf(me).money, now: w.now.map((n) => ({ what: n.what, began: n.began, ends: n.ends, ...(n.seats && { seats: n.seats }) })), months: [WORKS.months, WORKS.opens] };
}
/** Orders it, and pays at once. Gives what is wrong, or nothing. */
export function build(s: State, me: Seat, what: Project): string | undefined {
  if (what !== 'academy' && !SIDES.includes(what)) return 'That can’t be built';
  const p = plan(s, me, what); if (p.closed) return p.closed;
  const w = structuredClone(worksOf(s, me.id)), purse = s.purses.get(me.club)!;
  w.now.push({ what, began: s.today, ends: monthsLater(s.today, what === 'academy' ? WORKS.opens : WORKS.months), cost: p.cost, ...(p.seats && { seats: p.seats }) }); (s.settings.works ??= {})[me.id] = w;
  s.purses.set(me.club, { ...purse, money: purse.money - p.cost });
  if (what === 'academy') (s.settings.academyReserve ??= {})[me.id] = Math.max(0, (s.settings.academyReserve?.[me.id] ?? 0) - p.cost);
  (s.ledger ??= []).push({ club: me.club, month: s.today.slice(0, 7), tickets: 0, tv: 0, sponsors: 0, prize: 0, wages: 0, staff: 0, ground: 0, building: p.cost });
  return undefined;
}
/** What is finished by today */
export function worksDone(s: State, date: string): { letters: Letter[]; stands: { club: number; capacity: number; side: StandSide; level: number }[] } {
  const letters: Letter[] = [], stands: ReturnType<typeof worksDone>['stands'] = [];
  for (const me of s.seats) { const w = s.settings.works?.[me.id]; if (!w) continue; for (const n of w.now.filter((q) => q.ends <= date)) {
    w.now = w.now.filter((q) => q !== n);
    if (n.what === 'academy') { w.academy++; letters.push({ to: me.id, subject: 'The new academy is open', body: `It is level ${w.academy} now. You will see it in July: the youngsters who come from now on can become better, and one of them may be something special.`, link: 'books' }); continue; }
    w.seats += n.seats!; w.built[n.what] = (w.built[n.what] ?? 0) + 1; let capacity = 0, level = 0;
    // the club stands in the world and in its season
    for (const c of new Set([s.world.clubs.find((q) => q.id === me.club)!, clubOf(s, me)])) { c.capacity += n.seats!; capacity = c.capacity; }
    level = standsOf(capacity, w)[SIDES.indexOf(n.what)]!; stands.push({ club: me.club, capacity, side: n.what, level });
    letters.push({ to: me.id, subject: `The ${SIDE_NAME[n.what].toLowerCase()} is finished`, body: `${n.seats!.toLocaleString('en-GB')} more seats, so ${groundName(s, me.club, clubOf(s, me).ground)} holds ${capacity.toLocaleString('en-GB')} now. The better we play, the more of them are sold.`, link: 'books' });
  } }
  return { letters, stands };
}
