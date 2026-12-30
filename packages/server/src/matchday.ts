/** The money of a matchday: the ticket price and who comes for it, shirts sold, and TV in three parts. Plan: Club Finances (v1), sections 6 and 7.
 *  The rule for the numbers: a middle club in an ordinary season at the normal price gets what one TV line and the old gate brought. */
import { type Club, priced, fills, INCOME, LEAGUE, type Memory, type Season, shownOf, tableOf, type Where } from '@bl/engine';
import { createRng } from '@bl/shared';
import { turnout } from './sponsors.ts';
import type { Seat, State } from './store.ts';

export const PRICES = ['cheap', 'normal', 'dear'] as const;
export type TicketPrice = (typeof PRICES)[number];
export const MATCHDAY = {
  /** what a visitor pays, against the normal */ price: { cheap: 0.75, normal: 1, dear: 1.3 } as const,
  /** a cheap ground is full whatever happens */ cheap: 0.98,
  /** empty seats when the price is dear: always, for each of the last five lost, and from first place to last */ dear: { always: 0.06, loss: 0.04, place: 0.1 },
  /** more come for one of the four biggest names, a few less for anybody else; and for a cup tie */ big: 0.06, small: -0.015, cup: 0.03,
  /** shirts sold in a year by a usual club, the share of it that its men bring, and what a full cheap ground adds */ shirts: { 1: 2e6, 2: 0.15e6, 3: 2e6 } as Record<Where, number>, stars: 0.3, cheapShirts: 1.25, winning: 0.04,
  /** TV, a year: the equal share, what first place gets, and a match shown live */ equal: { 1: 4e6, 2: 0.33e6, 3: 4e6 } as Record<Where, number>, place: { 1: 3.3e6, 2: 0.28e6, 3: 3.3e6 } as Record<Where, number>, live: { 1: 170e3, 2: 14e3, 3: 170e3 } as Record<Where, number>,
  /** how likely a match is shown, and how much more with a big side on the pitch */ shown: 0.18, shownBig: 0.3,
};
priced(MATCHDAY, { shirts: { 1: 20e6, 2: 1.5e6, 3: 20e6 }, equal: { 1: 27e6, 2: 3.3e6, 3: 27e6 }, place: { 1: 22e6, 2: 2.8e6, 3: 22e6 }, live: { 1: 1.1e6, 2: 140e3, 3: 1.1e6 } });
/** One match of his club in league or cup, no final: a final is played on neutral ground. `month`: when. */
export interface MyMatch { round: number; home: number; away: number; month: string; cup: boolean }

export const priceOf = (s: State, me: Seat): TicketPrice => s.settings.price?.[me.id] ?? 'normal';
/** The price is set before the first match, for the whole season */
export function setPrice(s: State, me: Seat, x: Season, level: TicketPrice): string | undefined {
  if (!PRICES.includes(level)) return 'That is not a price';
  if (x.round > 0) return 'The season has begun: the price stays until next summer';
  (s.settings.price ??= {})[me.id] = level;
  return undefined;
}
/** The four biggest names of a division, or a side among the first four before this round */
function big(x: Season, club: number, round: number): boolean {
  if ([...x.clubs.values()].sort((a, b) => b.reputation - a.reputation || a.id - b.id).findIndex((c) => c.id === club) < 4) return true;
  const before = x.results.filter((r) => r.round < round);
  return before.length >= (x.clubs.size / 2) * 6 && tableOf({ ...x, results: before }).findIndex((r) => r.club === club) < 4;
}
/** Of his last five before this round, how many he lost. Matches not yet played count as a side in his place usually does, so an estimate never assumes he loses none. */
export function lost(x: Season, club: number, round: number): number {
  const last = x.results.filter((r) => r.round < round && (r.home === club || r.away === club)).sort((a, b) => b.round - a.round).slice(0, 5);
  return last.filter((r) => (r.home === club ? r.score[0] < r.score[1] : r.score[1] < r.score[0])).length + (5 - last.length) * (0.15 + (0.5 * (standing(x, club) - 1)) / (LEAGUE.clubs - 1));
}
/** Where he stands. A table of a few matches says little, so until then his name does. */
export const standing = (x: Season, club: number): number => 1 + (x.round >= 6 ? tableOf(x).findIndex((r) => r.club === club) : [...x.clubs.values()].sort((a, b) => b.reputation - a.reputation || a.id - b.id).findIndex((c) => c.id === club));
/** The share of the seats that are taken. `losses`: in the last five. */
export function crowdShare(price: TicketPrice, place: number, losses: number, visitors: boolean, cup: boolean): number {
  const usual = Math.min(1, 0.8 + 0.16 * (1 - place / LEAGUE.clubs)), D = MATCHDAY.dear;
  const base = price === 'cheap' ? MATCHDAY.cheap : price === 'dear' ? usual - D.always - D.loss * losses - (D.place * (place - 1)) / (LEAGUE.clubs - 1) : usual;
  return Math.max(0.2, Math.min(1, base + (visitors ? MATCHDAY.big : MATCHDAY.small) + (cup ? MATCHDAY.cup : 0)));
}
/** The share for one match at this club's ground. A computer club asks the normal price. */
export function shareAt(s: State, x: Season, home: number, away: number, round: number, cup: boolean): number {
  const me = s.seats.find((h) => h.club === home);
  return crowdShare(me ? priceOf(s, me) : 'normal', standing(x, home), lost(x, home, round), big(x, away, round), cup) * (me ? turnout(s, me) : 1);
}
/** Whether it is shown live. The same for both sides, and the same when asked again. */
export const live = (s: State, x: Season, f: MyMatch): boolean => !f.cup && createRng(`tv/${s.world.seed}/${s.world.year}/${f.round}/${f.home}`).next() < MATCHDAY.shown + MATCHDAY.shownBig * (Number(big(x, f.home, f.round)) + Number(big(x, f.away, f.round)));

/** What each of his men sells in shirts in a year, and what the club sells without them */
export function shirtsOf(s: State, me: Seat, x: Season, price = priceOf(s, me)): { club: number; man: (p: Parameters<typeof shownOf>[0], memory?: Memory) => number } {
  const d = x.division, base = MATCHDAY.shirts[d], shown = (p: Parameters<typeof shownOf>[0], memory = x.players.get(p.id)!.memory) => shownOf(p, memory);
  // a man is known when he stands above the sixth best of a usual club
  const sixths = [...x.clubs.values()].map((c) => c.squad.map((p) => shown(p)).sort((a, b) => b - a)[5]!).sort((a, b) => a - b), line = sixths[Math.floor(sixths.length / 2)]!;
  const pull = (p: Parameters<typeof shownOf>[0], memory?: Memory) => Math.max(0, shown(p, memory) - line) ** 1.5, sums = [...x.clubs.values()].map((c) => c.squad.reduce((a, p) => a + pull(p), 0)).sort((a, b) => a - b), usual = sums[Math.floor(sums.length / 2)]!;
  const win = Math.max(0.6, Math.min(1.6, 1 + MATCHDAY.winning * ((LEAGUE.clubs + 1) / 2 - standing(x, me.club)))) * (price === 'cheap' ? MATCHDAY.cheapShirts : 1);
  // however many known men he has, together they sell at most three usual clubs' worth
  const mine = x.clubs.get(me.club)!.squad.reduce((a, p) => a + pull(p), 0), each = Math.min(1, (3 * usual) / Math.max(1, mine));
  return { club: base * (1 - MATCHDAY.stars) * win, man: (p, memory) => (base * MATCHDAY.stars * pull(p, memory) * each) / Math.max(1, usual) * win };
}
export interface Gate { tickets: number; tv: number; tvPlace: number; tvLive: number; shirts: number }
/** One month. `ground`: its seats, those built since the league began, and those closed. `matches`: his, home and away. */
export function monthGate(s: State, me: Seat, x: Season, club: Club, ground: { capacity: number; built: number; closed: number }, matches: readonly MyMatch[], month: string, price = priceOf(s, me)): Gate {
  const d = x.division, place = standing(x, me.club), mine = matches.filter((f) => f.month === month), base = ground.capacity - ground.built, turn = turnout(s, me), usual = Math.min(1, 0.8 + 0.16 * (1 - place / LEAGUE.clubs));
  let tickets = 0;
  for (const f of mine) {
    if (f.home !== me.club) continue;
    const share = crowdShare(price, place, lost(x, me.club, f.round), big(x, f.away, f.round), f.cup) * turn;
    // new seats sell by where he stands, as they always did
    tickets += INCOME.ticket[d] * MATCHDAY.price[price] * (base * share + (ground.built * fills(place) * share) / usual - ground.closed * share);
  }
  const shirts = shirtsOf(s, me, x, price), sold = shirts.club + club.squad.reduce((a, p) => a + shirts.man(p), 0);
  return { tickets: Math.round(tickets), tv: Math.round(MATCHDAY.equal[d] / 12), tvPlace: Math.round((MATCHDAY.place[d] * (LEAGUE.clubs + 1 - place)) / LEAGUE.clubs / 12), tvLive: mine.filter((f) => live(s, x, f)).length * MATCHDAY.live[d], shirts: Math.round(sold / 12) };
}
