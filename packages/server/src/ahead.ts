/** The look ahead to 1 June: what a club will have if it signs nothing new, by the same rules that write its books every month. Plan: Club Finances (v1), step 1. */
import { youthMonth } from './youth.ts';
import { type MyMatch, monthGate } from './matchday.ts';
import { academyUpkeep, billOf, type Club, closedSeats, interestOn, juneMoney, LEAGUE, leftOf, MONEY, monthOf, type Season, tableOf } from '@bl/engine';
import { roomOf } from './people.ts';
import { SLOTS, sponsorshipOf, sponsorsOf } from './sponsors.ts';
import type { AheadView } from './protocol.ts';
import type { Seat, State } from './store.ts';
import { worksOf } from './works.ts';

const after = (m: string): string => { const [y, k] = m.split('-').map(Number) as [number, number]; return k === 12 ? `${y + 1}-01` : `${y}-${String(k + 1).padStart(2, '0')}`; };
/** `homes`: the month of every match it plays at home this season, finals left out. `past`: what it had at the end of the months that are over. None from 1 June on: next season's matches aren't known yet. */
export function lookAhead(s: State, me: Seat, x: Season, club: Club, matches: readonly MyMatch[], past: { month: string; money: number }[]): AheadView | undefined {
  const year = s.world.year, last = `${year + 1}-05`, purse = s.purses.get(me.club)!, bank = s.settings.bankBalance?.[me.id] ?? 0;
  if (purse.year > year || s.today >= `${year + 1}-06-01`) return undefined;
  const months: string[] = [];
  // the same start as the books: the month after the last one in them. Before the first, the month it is now: they begin with that one.
  for (let m = s.paid ? after(s.paid) : s.today.slice(0, 7); m <= last; m = after(m)) months.push(m);
  const table = tableOf(x).findIndex((r) => r.club === me.club) + 1, byName = [...x.clubs.values()].sort((a, b) => b.reputation - a.reputation || a.id - b.id).findIndex((c) => c.id === me.club) + 1;
  // a table of a few matches says little, so until then the club's name does
  const place = x.round >= 6 ? table : byName, best = Math.max(1, place - 4), worst = Math.min(LEAGUE.clubs, place + 4);
  const bill = billOf(club, s.contracts), staff = roomOf(s, me).money!.budget, works = worksOf(s, me.id);
  const deals = sponsorshipOf(s, me), top = deals ? SLOTS.reduce((n, k) => n + (deals.slots[k].now.top ?? 0), 0) : 0;
  const run = (at: number) => {
    const come = { tickets: 0, tv: 0, shirts: 0, sponsors: 0, wages: 0, staff: 0, ground: 0, academy: 0, interest: 0 };
    let money = purse.money + bank;
    const line = months.map((month) => {
      const done = works.now.filter((n) => n.ends.slice(0, 7) < month), now = works.now.filter((n) => !done.includes(n)), more = done.reduce((a, n) => a + (n.seats ?? 0), 0), capacity = club.capacity + more, academy = works.academy + done.filter((n) => n.what === 'academy').length;
      const got = monthOf({ division: x.division, capacity }, purse, bill, 0, at, staff, { seats: works.seats + more, closed: closedSeats({ ...works, now }, capacity) }, sponsorsOf(s, me));
      Object.assign(got, monthGate(s, me, x, club, { capacity, built: works.seats + more, closed: closedSeats({ ...works, now }, capacity) }, matches, month));
      got.academy = Math.round(academyUpkeep(club.division, academy) / 12) + youthMonth(s, me); got.interest = interestOn(money);
      for (const k of Object.keys(come) as (keyof typeof come)[]) come[k] += got[k] ?? 0;
      come.tv += (got.tvPlace ?? 0) + (got.tvLive ?? 0);
      money += leftOf(got);
      return { month, money };
    });
    // 1 June, as `junePurses` does it: the prize comes, and in the bottom two a share goes
    const moved = x.division === 2 && at <= 3 ? ('up' as const) : undefined, prize = juneMoney(moved ? 1 : x.division, moved ? LEAGUE.clubs : at, moved), cut = x.division === 1 && at > LEAGUE.clubs - 2 ? Math.round(Math.max(0, money + prize) * MONEY.cut) : 0;
    // and what the deals pay for the top half. A cup final is not counted on.
    const bonus = at <= LEAGUE.clubs / 2 ? top : 0;
    return { line, come, money, prize: prize + bonus, june: money + prize + bonus - cut };
  };
  const mid = run(place), all = Array.from({ length: worst - best + 1 }, (_, i) => run(best + i));
  // what comes in in a whole season, against what the men earn in it
  const ground = { capacity: club.capacity, built: works.seats, closed: 0 }, season = [...new Set(matches.map((f) => f.month))].map((m) => monthGate(s, me, x, club, ground, matches, m)), usual = monthGate(s, me, x, club, ground, matches, '');
  const income = season.reduce((a, g) => a + g.tickets + g.tvLive, 0) + (usual.tv + usual.tvPlace + usual.shirts) * 12 + (sponsorsOf(s, me) ?? 0) + mid.prize;
  return {
    past, next: mid.line, before: mid.money, june: mid.june, low: Math.min(...all.map((r) => r.june)), high: Math.max(...all.map((r) => r.june)), places: [best, worst],
    come: mid.come, prize: [Math.min(...all.map((r) => r.prize)), Math.max(...all.map((r) => r.prize))], share: (bill * 12) / Math.max(1, income), today: purse.money + bank,
  };
}
