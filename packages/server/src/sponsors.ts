/** Sponsor deals: the shirt, the kit maker and the name of the ground. A manager signs his own. Plan: Club Finances (v1), section 5.
 *  The rule for the numbers: what the three pay at the start is what the books paid as "Sponsors" before, plus a part that left the TV line, so the total is the same, and a club that ends where it was expected and takes the safe offer is offered the same again. */
import { type Cup, INCOME, isFinal, LEAGUE, monthOf, nice, type Season, shownOf, tableOf } from '@bl/engine';
import { SPONSORS } from '@bl/art';
import { createRng } from '@bl/shared';
import { roomOf } from './people.ts';
import type { SponsorsView } from './protocol.ts';
import type { Seat, State } from './store.ts';
import { seatsOf } from './works.ts';

export const SLOTS = ['shirt', 'maker', 'ground'] as const;
export type Slot = (typeof SLOTS)[number];
export const MAKERS = ['ARDENT', 'KESTO', 'VELOX', 'TALLIS'] as const;
const GROUND_FIRMS = ['Northgale', 'Voltara', 'Meridian', 'Halcyon', 'Copperleaf', 'Sundial', 'Bluefin', 'Pinehurst'], GROUND_KINDS = ['Arena', 'Park', 'Stadium'];
export const SPONSOR = {
  share: { shirt: 0.5, maker: 0.33, ground: 0.17 } as const,
  /** of what is safe: a year. `top` comes for the top half, `final` for a cup final, `down` today */ bonus: { year: 0.6, top: 0.75, final: 0.5, years: 2 }, long: { year: 0.85, down: 1, years: 4 }, safe: { years: 2 },
  /** whoever signs nothing keeps his partner for one season at this much of the safe offer */ unsigned: 0.8,
  /** what a place better than expected is worth, and how far firms go */ place: 0.04, least: 0.6, most: 1.6, final: 1.1, up: 3,
  /** a point that your three best show above those of a usual club */ stars: 0.015, starsMost: 0.15,
  /** share of the tickets sold in the first season of a new name for the ground */ renamed: 0.93,
};
/** `firm`: of the ground, its new name, or nothing for the old one. `down`: paid on signing. `ends`: a 30 June. */
export interface SponsorDeal { kind: 'safe' | 'bonus' | 'long' | 'old'; firm: string; year: number; top?: number; final?: number; down?: number; ends: string }
export interface SponsorSlot { now: SponsorDeal; /** to choose from */ offers?: SponsorDeal[]; /** signed, from 1 July */ next?: SponsorDeal }
/** `base`: what firms paid a year when the deals began. `rank`: where he was expected to finish then, in that `division`. `renamed`: the season the ground's new name is new. */
export interface Sponsorship { base: number; rank: number; division: number; renamed?: number; slots: Record<Slot, SponsorSlot> }

export const sponsorshipOf = (s: State, me: Seat): Sponsorship | undefined => s.settings.sponsors?.[me.id];
/** What the three deals pay in a year. Nothing before there are any: then the books work it out as they used to. */
export const sponsorsOf = (s: State, me: Seat): number | undefined => ((x) => x && SLOTS.reduce((n, k) => n + x.slots[k].now.year, 0))(sponsorshipOf(s, me));
/** The share of the tickets he sells: a new name keeps some away */
export const turnout = (s: State, me: Seat): number => (sponsorshipOf(s, me)?.renamed === s.world.year ? SPONSOR.renamed : 1);
export const groundName = (s: State, club: number, was: string): string => ((me) => (me && sponsorshipOf(s, me)?.slots.ground.now.firm) || was)(s.seats.find((h) => h.club === club));
/** His shirts carry the firm he signed, and the sign of his kit maker */
export function wearSponsors(s: State): void {
  for (const me of s.seats) {
    const x = sponsorshipOf(s, me), kits = s.kits.get(me.club); if (!x || !kits) continue;
    const sponsor = x.slots.shirt.now.firm, maker = Math.max(0, (MAKERS as readonly string[]).indexOf(x.slots.maker.now.firm)), wear = <T extends object>(k: T): T => ({ ...k, sponsor, maker });
    s.kits.set(me.club, { home: wear(kits.home), away: wear(kits.away), third: wear(kits.third), keeper: wear(kits.keeper) });
  }
}

const seasonOf = (s: State, club: number): Season => s.seasons.find((x) => x.clubs.has(club))!;
const until = (year: number, years: number): string => `${year + years}-06-30`;
/** The three offers for one deal, when `worth` is what is safe for it in a year. `from`: the season they begin with. */
function offers(s: State, me: Seat, slot: Slot, worth: number, from: number, has: string): SponsorDeal[] {
  const rng = createRng(`sponsor/${s.world.seed}/${me.id}/${from}/${slot}`);
  const names = slot === 'shirt' ? SPONSORS.filter((n) => n !== 'BROTHERS') : slot === 'maker' ? [...MAKERS] : GROUND_FIRMS.map((n) => `${n} ${rng.pick(GROUND_KINDS)}`);
  const others = names.filter((n) => n !== has), pick = () => others.splice(rng.int(0, others.length - 1), 1)[0]!;
  // the safe one is whoever is there now, so that nothing has to change
  const safe = has && has !== 'BROTHERS' ? has : pick(), v = (share: number) => nice(worth * share), B = SPONSOR.bonus, L = SPONSOR.long;
  return [
    { kind: 'safe', firm: safe, year: v(1), ends: until(from, SPONSOR.safe.years) },
    { kind: 'bonus', firm: pick(), year: v(B.year), top: v(B.top), final: v(B.final), ends: until(from, B.years) },
    { kind: 'long', firm: pick(), year: v(L.year), down: v(L.down), ends: until(from, L.years) },
  ];
}
/** Where his name says he finishes */
const rankOf = (x: Season, club: number): number => [...x.clubs.values()].sort((a, b) => b.reputation - a.reputation || a.id - b.id).findIndex((c) => c.id === club) + 1;
/** Deals for whoever has none: together what the books paid so far. Gives those who can choose their shirt at once, because no match is played yet. */
export function ensureSponsors(s: State): Seat[] {
  const open: Seat[] = [], all = (s.settings.sponsors ??= {});
  if (s.handed) return open;
  for (const me of s.seats) {
    if (all[me.id]) continue;
    const x = seasonOf(s, me.club), club = x.clubs.get(me.club)!, purse = s.purses.get(me.club)!;
    const base = monthOf({ division: x.division, capacity: club.capacity }, purse, 0, 0, 8, roomOf(s, me).money?.budget, seatsOf(s, me)).sponsors * 12 + INCOME.fromTv[x.division];
    const shirt = Math.round(base * SPONSOR.share.shirt), maker = Math.round(base * SPONSOR.share.maker), y = s.world.year, kit = s.kits.get(me.club)?.home.sponsor ?? 'BROTHERS';
    const old = (firm: string, year: number, years: number): SponsorSlot => ({ now: { kind: 'safe', firm, year, ends: until(y, years) } });
    all[me.id] = { base, rank: rankOf(x, me.club), division: x.division, slots: { shirt: old(kit, shirt, 1), maker: old(MAKERS[0], maker, 2), ground: old('', base - shirt - maker, 3) } };
    if (x.round === 0) { all[me.id]!.slots.shirt.offers = offers(s, me, 'shirt', shirt, y, kit); open.push(me); }
  }
  return open;
}
/** He takes one of the offers. Gives what is paid today. */
export function sign(s: State, me: Seat, slot: Slot, pick: number): { down: number; now: boolean; deal: SponsorDeal } | string {
  const x = sponsorshipOf(s, me), at = SLOTS.includes(slot) ? x?.slots[slot] : undefined, deal = at?.offers?.[pick];
  if (!x || !at || !deal) return 'That offer is not there';
  // while the old deal still runs, the new one waits for 1 July
  const now = at.now.ends > until(s.world.year, 0) && s.today < `${s.world.year + 1}-06-01`;
  delete at.offers;
  if (now) { if (slot === 'ground' && deal.firm !== at.now.firm) x.renamed = s.world.year; at.now = deal; }
  else at.next = deal;
  const down = deal.down ?? 0;
  if (down) { (s.settings.bankBalance ??= {})[me.id] = (s.settings.bankBalance?.[me.id] ?? 0) + down; (s.ledger ??= []).push({ club: me.club, month: s.today.slice(0, 7), tickets: 0, tv: 0, sponsors: down, prize: 0, wages: 0, staff: 0, ground: 0, balance: s.settings.bankBalance[me.id] }); }
  return { down, now, deal };
}
/** An offer for a shirt that nobody took before the first match is gone */
export function lapse(s: State): boolean {
  let any = false;
  for (const me of s.seats) { const x = sponsorshipOf(s, me); if (!x || seasonOf(s, me.club).round === 0) continue; for (const k of SLOTS) { const at = x.slots[k]; if (at.offers && at.now.ends > until(s.world.year, 0) && s.today < `${s.world.year + 1}-06-01`) { delete at.offers; any = true; } } }
  return any;
}

const played = (cup: Cup | undefined, club: number): boolean => !!cup?.results.some((r) => isFinal(r.round) && (r.home === club || r.away === club));
/** What his best men are worth to a firm, against those of a usual club of his division */
function stars(x: Season, club: number): number {
  const top = (id: number) => { const c = x.clubs.get(id)!, v = c.squad.map((p) => shownOf(p, x.players.get(p.id)!.memory)).sort((a, b) => b - a).slice(0, 3); return v.reduce((a, b) => a + b, 0) / v.length; };
  const all = [...x.clubs.keys()].map(top).sort((a, b) => a - b), usual = all[Math.floor(all.length / 2)]!;
  return 1 + Math.max(-SPONSOR.starsMost, Math.min(SPONSOR.starsMost, (top(club) - usual) * SPONSOR.stars));
}
export interface Bonus { top: number; final: number }
/** 1 June, the season over: the bonuses he earned, and offers for the deals that run out */
export function juneSponsors(s: State, me: Seat): { bonus: Bonus; open: Slot[] } {
  const x = sponsorshipOf(s, me), bonus: Bonus = { top: 0, final: 0 }, open: Slot[] = [];
  if (!x) return { bonus, open };
  const season = seasonOf(s, me.club), club = season.clubs.get(me.club)!, place = tableOf(season).findIndex((r) => r.club === me.club) + 1, final = played(season.cup, me.club) || played(season.euro, me.club), y = s.world.year;
  const up = x.division === 2 && season.division === 2 && place <= 3, built = seatsOf(s, me).seats;
  // what firms think of him now
  const form = Math.max(SPONSOR.least, Math.min(SPONSOR.most, 1 + SPONSOR.place * ((season.division === x.division ? x.rank : LEAGUE.clubs) - place)));
  const worth = x.base * form * (final ? SPONSOR.final : 1) * (up ? SPONSOR.up : season.division < x.division ? SPONSOR.up : 1) * (1 + (built / club.capacity) * 0.5) * stars(season, me.club);
  for (const slot of SLOTS) {
    const at = x.slots[slot];
    if (at.now.top && place <= LEAGUE.clubs / 2) bonus.top += at.now.top;
    if (at.now.final && final) bonus.final += at.now.final;
    if (at.now.ends <= until(y, 1) && !at.next) { at.offers = offers(s, me, slot, worth * SPONSOR.share[slot], y + 1, at.now.firm); open.push(slot); }
  }
  return { bonus, open };
}
/** 1 July: what was signed begins, and what ran out unsigned goes on for a season */
export function turnSponsors(s: State): { me: number; kept: Slot[] }[] {
  const out: { me: number; kept: Slot[] }[] = [], y = s.world.year;
  for (const me of s.seats) {
    const x = sponsorshipOf(s, me); if (!x) continue;
    const kept: Slot[] = [];
    for (const slot of SLOTS) {
      const at = x.slots[slot];
      if (at.next) { if (slot === 'ground' && at.next.firm !== at.now.firm) x.renamed = y; at.now = at.next; }
      else if (at.now.ends <= until(y, 0)) {
        const safe = at.offers?.[0];
        at.now = { kind: 'old', firm: at.now.firm, year: safe ? nice(safe.year * SPONSOR.unsigned) : at.now.year, ends: until(y, 1) };
        if (safe) kept.push(slot);
      }
      delete at.next; delete at.offers;
    }
    if (kept.length) out.push({ me: me.id, kept });
  }
  return out;
}
export function sponsorsView(s: State, me: Seat): SponsorsView | null {
  const x = sponsorshipOf(s, me); if (!x) return null;
  return { price: { now: 'normal', locked: true, levels: [] }, slots: SLOTS.map((slot) => ({ slot, ...x.slots[slot] })), ground: seasonOf(s, me.club).clubs.get(me.club)!.ground, year: sponsorsOf(s, me)!, unsigned: SPONSOR.unsigned };
}
