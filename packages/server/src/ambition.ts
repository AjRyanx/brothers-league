/** People who move and people who want something: taking staff from other clubs and brothers, computer clubs that come for a manager's people, requests, and head coaches who are sacked in summer. How good somebody is, and what he would take, never leave the server. It changes the league it is given. Saving belongs to game.ts. Plan: Staff (v1), step 6. */
import { AMBITION, believes, type Club, coachOf, comesBack, compensation, daysBetween, type Employer, freePerson, goesUp, headAgain, headCoach, HIRING, isCoach, JOB_NAME, JOBS, moveFor, monthAfter, type OldHead, payOff, peopleOf, type Person, retires, sackings, safeUntil, shownOf, staffEnds, type StaffJob, staffWage, stayFor, tableOf, takes, windowOn } from '@bl/engine';
import { createRng } from '@bl/shared';
import { cash, dayName, seasonOf } from './buying.ts';
import { employer, leave, mostFor, pack, pay, short, signsAgain, type StaffLetter, tell } from './hiring.ts';
import { judged } from './lookback.ts';
import { against, holder, installed, roomOf, SIGNS, startOf, usual } from './people.ts';
import type { OtherView, StaffAskView } from './protocol.ts';
import type { Backroom, Seat, StaffOffer, State, Wish } from './store.ts';

const post = (job: StaffJob) => JOB_NAME[job].toLowerCase(), later = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10), he = (p: { g: 'm' | 'f' }) => (p.g === 'f' ? 'she' : 'he'), him = (p: { g: 'm' | 'f' }) => (p.g === 'f' ? 'her' : 'him'), his = (p: { g: 'm' | 'f' }) => (p.g === 'f' ? 'her' : 'his'), cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
const seatOf = (s: State, club: number): Seat | undefined => s.seats.find((h) => h.club === club), clubName = (s: State, id: number): string => s.world.clubs.find((c) => c.id === id)!.name;
/** Who asks, as people say it: a brother by his name */
const asker = (s: State, club: number): string => seatOf(s, club)?.name ?? clubName(s, club);

/* ---- who works where ---- */
/** The eight people of any club at home. Those of a computer club come from the seed until one of them changes. */
export function peopleAt(s: State, club: number): Person[] {
  const seat = seatOf(s, club); if (seat) return roomOf(s, seat).people;
  return s.settings.clubStaff?.[club] ?? peopleOf(s.world, s.world.clubs.find((c) => c.id === club)!).map((p) => ({ ...p, key: `${s.world.seed}/club/${club}/${p.job}` }));
}
const manAt = (s: State, club: number, job: StaffJob): Person | undefined => peopleAt(s, club).find((p) => p.job === job);
/** From now on this club's people are written down */
const freeze = (s: State, club: number): Person[] => ((s.settings.clubStaff ??= {})[club] ??= peopleAt(s, club));
/** The same club stands in the world and in its season */
const both = (s: State, club: number): Club[] => [...new Set([s.world.clubs.find((c) => c.id === club)!, ...s.seasons.flatMap((x) => (x.clubs.has(club) ? [x.clubs.get(club)!] : []))])];
/** Somebody new at a computer club. A coach changes what its men are taught. */
function place(s: State, club: number, p: Person): void {
  const all = freeze(s, club), old = all.find((q) => q.job === p.job); s.settings.clubStaff![club] = JOBS.flatMap((j) => (j === p.job ? [p] : all.filter((q) => q.job === j)));
  if (!isCoach(p.job)) return; const by = p.quality - (old?.quality ?? p.quality), unit = ({ attack: 'Attack', defence: 'Defence', keepers: 'Keeper' } as const)[p.job];
  for (const c of both(s, club)) { const t = c.manager.teaches; c.manager = { ...c.manager, teaches: { ...t, [unit]: Math.max(0, Math.min(1, p.quality)), ...(p.job !== 'keepers' && { Midfield: Math.max(0, Math.min(1, t.Midfield + by / 2)) }) } }; }
}
/** Without a club from today */
function free(s: State, club: number, p: Person): void { const m = s.settings.market!, { since: _, firm: __, signed: ___, sore: ____, doubt: _____, promise: ______, ...rest } = p, rng = createRng(`left/${s.world.seed}/${m.next}`); m.people.push({ ...rest, id: m.next++, key: p.key ?? `${s.world.seed}/club/${club}/${p.job}`, until: monthAfter(s.today.slice(0, 7), rng.int(3, 6)) }); }
/** A computer club takes the best known of those without one */
function fill(s: State, club: number, job: StaffJob): void {
  const m = s.settings.market!, style = both(s, club)[0]!.manager.philosophy, rng = createRng(`fill/${s.world.seed}/${club}/${job}/${s.today}`), one = m.people.filter((p) => p.job === job).map((p) => ({ p, v: p.renown + (isCoach(job) ? believes(p.style, style) * 0.7 : 0) + rng.next() })).sort((a, b) => b.v - a.v)[0]?.p ?? freePerson(s.world, m.next++, job, s.today.slice(0, 7), new Set(m.people.map((p) => p.name)));
  m.people = m.people.filter((p) => p !== one); const { id: _, until: __, firm: ___, ...rest } = one;
  place(s, club, { ...rest, wage: staffWage(job, one.renown), ends: staffEnds(s.today, 3), since: s.today });
}
/** What a computer club looks like to somebody who could work there */
function firm(s: State, club: number): Employer {
  const x = seasonOf(s, club), t = tableOf(x), i = t.findIndex((r) => r.club === club);
  return { seat: -club, style: x.clubs.get(club)!.manager.philosophy, staff: peopleAt(s, club), ...(x.division === 2 ? { place: 0.9 } : x.round >= 5 && { place: i / Math.max(1, t.length - 1) }) };
}
const at = (s: State, club: number): Employer => ((h) => (h ? employer(s, h) : firm(s, club)))(seatOf(s, club));
const yearsThere = (s: State, club: number, p: Person): number => { const from = p.since ?? (seatOf(s, club) ? roomOf(s, seatOf(s, club)!).since : undefined); return from === undefined ? 3 : Math.floor(daysBetween(from, s.today) / 365); };
const lostOf = (s: State, club: number): number => (s.settings.lost ?? []).filter((l) => l.club === club && daysBetween(l.date, s.today) < 100).length;

/* ---- offers for people who have a club ---- */
/** What the club gets that loses him. None, if he is not the man of the offer any more. */
export function costOf(s: State, o: StaffOffer): number { const p = o.from === undefined ? undefined : manAt(s, o.from, o.job); return p && p.name === o.name ? compensation(p, s.today) : 0; }
/** Everybody who wants this man, with what he asks of each and whether that is enough */
interface Suitor { club: number; seat?: Seat; offer?: StaffOffer; wage: number; years: number; ends: string; made: string; until: string; wants: number; yes: boolean }
function suitors(s: State, club: number, job: StaffJob): Suitor[] {
  const p = manAt(s, club, job); if (!p) return []; const there = yearsThere(s, club, p), key = `${club}/${p.name}`;
  const own = s.seats.flatMap((h) => (roomOf(s, h).offers ?? []).filter((o) => o.from === club && o.job === job && o.name === p.name).map((o) => ({ club: h.club, seat: h, offer: o, wage: o.wage, years: o.years, ends: o.ends, made: o.made, until: o.until! })));
  const firms = (s.settings.courts ?? []).filter((c) => c.job === job && c.name === p.name && seatOf(s, club)?.id === c.seat).map((c) => ({ club: c.club, wage: c.wage, years: c.years, ends: c.ends, made: c.made, until: c.until }));
  return [...own, ...firms].map((q): Suitor => { const wants = moveFor(p, at(s, q.club), q.years, there).wage; return { ...q, wants, yes: q.wage >= takes(s.world.seed, key, at(s, q.club).seat, wants, false, p.wage) }; });
}
const best = (s: State, all: readonly Suitor[]): Suitor | undefined => all.filter((q) => q.yes).sort((a, b) => b.wage / b.wants - a.wage / a.wants || createRng(`tie/${s.world.seed}/${a.club}`).next() - createRng(`tie/${s.world.seed}/${b.club}`).next())[0];
/** What would keep him, for as many years as he is offered */
const keepsFor = (s: State, club: number, p: Person, q: Suitor): number => stayFor(p, at(s, club), q.years, q.wage, q.wants);
/** Why nobody can take this man now */
export function shut(s: State, me: Seat, club: number, p: Person, away: ReadonlySet<number>): string | undefined {
  const seat = seatOf(s, club), safe = safeUntil(p, s.today);
  return !windowOn(s.today) ? 'Other clubs’ staff can only be taken while the transfer window is open' : seat && away.has(seat.id) ? `${seat.name} is away, and nobody can take ${his(seat)} people then` : safe ? `${p.name} has just signed there, and can’t be taken before ${dayName(safe)}` : lostOf(s, club) >= AMBITION.most ? `${asker(s, club)} ${seat ? 'has' : 'have'} lost two of their people already in this window` : undefined;
}
/** An offer to somebody who works for another club. Gives what is wrong with it. */
export function offerAway(s: State, me: Seat, a: { from: number; job: StaffJob; wage: number; years: number }, away: ReadonlySet<number>): string | undefined {
  const club = s.world.clubs.find((c) => c.id === a.from); if (!club || club.division === 3 || a.from === me.club || !JOBS.includes(a.job)) return 'Nobody there can be taken';
  const p = manAt(s, a.from, a.job); if (!p) return 'Nobody has that post there'; const no = shut(s, me, a.from, p, away); if (no) return no;
  if (![1, 2, 3].includes(a.years)) return 'A contract runs for one, two or three years';
  if (!Number.isFinite(a.wage) || a.wage < HIRING.least || a.wage > HIRING.most) return `A wage is between ${cash(HIRING.least)} and ${cash(HIRING.most)} a year`;
  if ((p as { was?: number[] }).was?.includes(me.id)) return `${p.name} has worked for you before and won’t come back`;
  const r = roomOf(s, me), most = mostFor(s, me, a.job, false, compensation(p, s.today)), wage = Math.round(a.wage); if (wage > most) return `Your staff budget allows ${cash(most)} a year for ${him(p)}, after what ${his(p)} club gets`;
  // a better offer does not give his club more time
  const old = r.offers?.find((o) => o.job === a.job && o.from === a.from && o.name === p.name);
  r.offers = [...(r.offers ?? []).filter((o) => o.job !== a.job), { job: a.job, from: a.from, name: p.name, wage, years: a.years, ends: staffEnds(s.today, a.years), made: old?.made ?? s.today, until: old?.until ?? later(s.today, AMBITION.days) }];
  return undefined;
}
/** The people of all other clubs at home who have this post */
export function othersFor(s: State, me: Seat, job: StaffJob, away: ReadonlySet<number>, view: (p: Person, key: string) => Pick<OtherView, 'look' | 'age' | 'style' | 'fits'>): OtherView[] {
  const mine = at(s, me.club);
  return s.world.clubs.filter((c) => c.division !== 3 && c.id !== me.club).flatMap((c): OtherView[] => {
    const p = manAt(s, c.id, job); if (!p) return []; const there = yearsThere(s, c.id, p), seat = seatOf(s, c.id), a = moveFor(p, mine, 2, there), key = p.key ?? (seat ? `${s.world.seed}/${seat.id === 1 ? '' : `${seat.id}/`}${SIGNS[job]}` : ''), no = (p as { was?: number[] }).was?.includes(me.id) ? `${p.name} has worked for you before and won’t come back` : shut(s, me, c.id, p, away), price = compensation(p, s.today);
    return [{ club: c.id, ...(seat && { brother: seat.name }), job, name: p.name, g: p.g, nationality: p.nationality, renown: p.renown, past: p.past, ...view(p, key), asks: [1, 2, 3].map((y) => moveFor(p, mine, y, there).wage) as [number, number, number], pulls: a.pulls, ...(a.friend && { friend: a.friend }), price, most: mostFor(s, me, job, false, price), ...(no && { shut: no }) }];
  }).sort((a, b) => Number(!!b.brother) - Number(!!a.brother) || b.renown - a.renown || a.club - b.club);
}
/** He changes clubs. His old one gets the money, and a computer club finds somebody else the same day. */
function move(s: State, from: number, p: Person, q: Suitor): void {
  const seller = seatOf(s, from), price = compensation(p, s.today), job = p.job; let rest: Person;
  if (seller) { rest = pack(s, seller, p); pay(s, seller, -price); installed(s, seller, job, p); } else { freeze(s, from); const { since: _, firm: __, signed: ___, sore: ____, ...r } = p; rest = { ...r, past: [{ club: from, years: Math.max(1, yearsThere(s, from, p)) }, ...p.past].slice(0, 3) }; }
  const next: Person = { ...rest, wage: q.wage, ends: q.ends, since: s.today };
  if (q.seat) {
    const r = roomOf(s, q.seat), old = holder(r, job); pay(s, q.seat, price); if (old) { pay(s, q.seat, payOff(old, s.today)); leave(s, q.seat, old); tell(s, q.seat, old, 'sacked'); }
    r.people = JOBS.flatMap((j) => (j === job ? [next] : r.people.filter((o) => o.job === j))); installed(s, q.seat, job, old);
  } else { const old = manAt(s, q.club, job); place(s, q.club, next); if (old) free(s, q.club, old); }
  if (!seller) fill(s, from, job);
  tell(s, { club: q.club }, p, 'taken', from); s.settings.lost = [...(s.settings.lost ?? []).filter((l) => daysBetween(l.date, s.today) < 100), { club: from, date: s.today }];
}
interface Morning { letters: StaffLetter[]; /** something has to be saved */ changed: boolean; /** somebody coaches other men now */ moved: boolean }
/** Offers for people who have a club. Whoever offers too little hears it the next morning, the others when his club has had its three days. On 1 July nothing is decided. */
export function settleMoves(s: State, away: ReadonlySet<number>): Morning {
  const out: Morning = { letters: [], changed: false, moved: false }, date = s.today;
  const drop = (club: number, job: StaffJob, name: string, only?: Suitor) => { for (const h of s.seats) { const r = roomOf(s, h); if (r.offers && (!only || only.seat === h)) r.offers = r.offers.filter((o) => !(o.from === club && o.job === job && o.name === name)); } s.settings.courts = (s.settings.courts ?? []).filter((c) => !(c.job === job && c.name === name && seatOf(s, club)?.id === c.seat && (!only || only.club === c.club))); out.changed = true; };
  const say = (h: Seat | undefined, job: StaffJob, subject: string, body: string, sender?: string) => { if (h) out.letters.push({ to: h.id, subject, body, link: `staff/${job}`, ...(sender && { sender }) }); };
  const all = [...s.seats.flatMap((h) => (roomOf(s, h).offers ?? []).filter((o) => o.from !== undefined).map((o) => ({ club: o.from!, job: o.job, name: o.name! }))), ...(s.settings.courts ?? []).map((c) => ({ club: s.seats.find((h) => h.id === c.seat)!.club, job: c.job, name: c.name }))], each = [...new Map(all.map((a) => [`${a.club}/${a.job}/${a.name}`, a])).values()].sort((a, b) => a.club - b.club || JOBS.indexOf(a.job) - JOBS.indexOf(b.job));
  for (const { club, job, name } of each) {
    const seller = seatOf(s, club), p = manAt(s, club, job), wanting = s.seats.filter((h) => roomOf(s, h).offers?.some((o) => o.from === club && o.job === job && o.name === name)), why = !p || p.name !== name ? `${name} is no longer there.` : seller && away.has(seller.id) ? `${seller.name} is away, and nobody can take ${his(seller)} people then.` : safeUntil(p, date) ? `${name} has signed a new contract there.` : lostOf(s, club) >= AMBITION.most ? `They have lost two of their people already in this window, and nobody else may go.` : undefined;
    if (why) { for (const h of wanting) say(h, job, `${name} isn’t coming`, why); drop(club, job, name); continue; }
    for (const q of suitors(s, club, job)) {
      if (q.made >= date) continue; const price = compensation(p!, date);
      if (!q.yes) { say(q.seat, job, `${name} says no`, `${cap(he(p!))} won’t come for ${cash(q.wage)}. For ${q.years === 1 ? 'one year' : `${q.years} years`} ${he(p!)} wants ${cash(q.wants)} a year.`); if (q.seat) say(seller, job, `${q.seat.name} wanted ${name}`, `${q.seat.name} offered me ${cash(q.wage)} a year. I said no, and I stay.`, SIGNS[job]); drop(club, job, name, q); }
      else if (q.seat && q.wage > mostFor(s, q.seat, job, false, price)) { say(q.seat, job, `No new ${post(job)}`, short(s, q.seat, q.offer!, false, price), 'Owner'); drop(club, job, name, q); }
    }
    const left = suitors(s, club, job), q = best(s, left); if (!q || !left.some((o) => o.yes && (o.until <= date || (seller && roomOf(s, seller).going?.includes(job) && o.made < date)))) continue;
    // a computer club sometimes offers him more
    const keeps = seller ? 0 : keepsFor(s, club, p!, q);
    if (!seller && keeps <= p!.wage * AMBITION.keepsFor && createRng(`keeps/${s.world.seed}/${club}/${name}/${q.until}`).next() < AMBITION.keeps) {
      freeze(s, club); signsAgain(manAt(s, club, job)!, keeps, staffEnds(date, 3), date); for (const o of left) say(o.seat, job, `${name} stays where ${he(p!)} is`, `${clubName(s, club)} now pay ${him(p!)} ${cash(keeps)} a year. That was better than your offer.`); drop(club, job, name); continue;
    }
    const price = compensation(p!, date), old = q.seat && holder(roomOf(s, q.seat), job), gone = old ? payOff(old, date) : 0; drop(club, job, name); move(s, club, p!, q); out.moved = true;
    say(q.seat, job, `${name} is your new ${post(job)}`, `I start today and stay until ${dayName(q.ends)} ${q.ends.slice(0, 4)}. ${asker(s, club)} got ${cash(price)} for me${old ? `, and ${old.name} has left with ${cash(gone)}. Both` : '. That'} came from your staff budget.`, SIGNS[job]);
    say(seller, job, `${name} has gone to ${asker(s, q.club)}`, `${asker(s, q.club)} paid ${cash(price)} for ${him(p!)}. It is in your staff budget. You need a new ${post(job)}.`, 'Owner');
    for (const o of left) if (o !== q) say(o.seat, job, `${name} goes to ${asker(s, q.club)}`, `${asker(s, q.club)} wanted ${him(p!)} too, and ${he(p!)} liked that offer better.`);
  }
  for (const h of s.seats) { const r = roomOf(s, h); if (r.going?.length) r.going = r.going.filter((j) => suitors(s, h.club, j).some((q) => q.yes)); }
  return out;
}
/** A computer club has a hole and thinks of one of his people: at most once in a window, and never while he is away */
export function comeFor(s: State, away: ReadonlySet<number>): boolean {
  const date = s.today, w = windowOn(date); if (!w) return false; let any = false; const summer = w.name === 'summer';
  for (const me of s.seats) {
    const r = roomOf(s, me), rng = createRng(`comes/${s.world.seed}/${w.from}/${me.id}`), day = later(summer ? `${date.slice(0, 4)}-07-04` : w.from, rng.int(1, summer ? 24 : 12)); if (r.courted === w.from || date < day) continue;
    r.courted = w.from; any = true; /* nobody has heard of people who have not worked for him yet */ if (!r.matches || away.has(me.id) || date > w.to || lostOf(s, me.club) >= AMBITION.most) continue;
    const men = r.people.filter((p) => !safeUntil(p, date) && !suitors(s, me.club, p.job).length), chance = AMBITION.comes[summer ? 0 : 1] + (men.some((p) => p.sore) ? AMBITION.comes[2] : 0); if (!men.length || rng.next() >= chance) continue;
    const drawn = (list: Person[], weigh: (p: Person) => number) => { let n = rng.next() * list.reduce((a, p) => a + weigh(p), 0); return list.find((p) => (n -= weigh(p)) < 0) ?? list[0]!; }, p = drawn(men, (q) => q.renown ** 2 * (q.sore ? 3 : 1));
    const clubs = s.world.clubs.filter((c) => c.division !== 3 && !seatOf(s, c.id)), club = rng.pick(clubs), years = rng.int(2, 3), wants = moveFor(p, firm(s, club.id), years, yearsThere(s, me.club, p)).wage;
    (s.settings.courts ??= []).push({ seat: me.id, job: p.job, name: p.name, club: club.id, wage: Math.min(HIRING.most, Math.round((wants * (1 + rng.next() * 0.12)) / 5000) * 5000), years, ends: staffEnds(date, years), made: date, until: later(date, AMBITION.days) });
  }
  return any;
}

/* ---- what they want ---- */
/** What he has done well, if anybody can see it */
function proud(s: State, me: Seat, p: Person): string | undefined {
  const r = roomOf(s, me), { matches, began } = startOf(r, p.job); if (r.matches - matches < AMBITION.matches) return undefined;
  if (isCoach(p.job)) {
    const x = seasonOf(s, me.club), all = usual(s), units = p.job === 'keepers' ? ['GK'] : undefined, men = x.clubs.get(me.club)!.squad.filter((q) => began[q.id] !== undefined && (units ? q.position === 'GK' : p.job === 'attack' ? /ST|W$|M$/.test(q.position) : /B$|M$/.test(q.position))), by = men.map((q) => against(all, q, shownOf(q, x.players.get(q.id)!.memory)) - began[q.id]!), up = by.filter((v) => v >= 1).length, down = by.filter((v) => v <= -1).length;
    return up >= Math.max(units ? 1 : 4, men.length * 0.3) && up > down * 1.5 ? `${up} of my ${men.length} men have gained on the rest of the league.` : undefined;
  }
  if (p.job === 'assistant') { const [w, d, l] = r.picked; return w + d + l >= 5 && w > l * 1.5 ? `I picked ${w + d + l} teams, and we won ${w} of those matches.` : undefined; }
  if (p.job === 'physio') { const [n, out, usually] = r.hurt; return n >= 4 && usually !== undefined && out < usually * 0.85 ? `Our injured men are back sooner than usual: after ${Math.round((out / n) * 10) / 10} matches, and not ${Math.round((usually / n) * 10) / 10}.` : undefined; }
  if (p.job === 'scout' || p.job === 'analyst') { const j = judged(s, me, p.job); return j.n >= 6 && j.right / j.n >= 0.6 ? `I was right about ${j.right} of ${j.n} men.` : undefined; }
  return undefined;
}
/** Points from the first matches after this day. None before there were enough of them. */
function pointsSince(s: State, me: Seat, date: string, when: (round: number, home: number) => string): number | undefined {
  const got = seasonOf(s, me.club).results.filter((q) => (q.home === me.club || q.away === me.club) && when(q.round, q.home) > date).slice(0, AMBITION.proof); if (got.length < AMBITION.proof) return undefined;
  return got.reduce((n, q) => { const d = (q.score[0] - q.score[1]) * (q.home === me.club ? 1 : -1); return n + (d > 0 ? 3 : d ? 0 : 1); }, 0);
}
/** Every morning: requests nobody answered, a promise that is due, doubts, and on some Mondays a new request. Whoever is away is asked nothing. */
export function wishes(s: State, away: ReadonlySet<number>, when: (round: number, home: number) => string): Morning {
  const out: Morning = { letters: [], changed: false, moved: false }, date = s.today, monday = new Date(`${date}T12:00:00Z`).getUTCDay() === 1, season = date.slice(5) >= '09-15' || date.slice(5) < '05-15';
  for (const me of s.seats) {
    const r = roomOf(s, me), say = (p: Person, subject: string, body: string) => out.letters.push({ to: me.id, subject, body, link: `staff/${p.job}`, sender: SIGNS[p.job] });
    for (const w of [...(r.wishes ?? [])]) if (w.until < date) { if (!away.has(me.id)) grant(s, me, w, 'no'); r.wishes = r.wishes!.filter((q) => q !== w); out.changed = true; }
    if (away.has(me.id)) continue;
    for (const p of r.people) {
      if (p.promise && date.slice(5) >= '06-01' && date.slice(5) < '07-01' && Number(date.slice(0, 4)) >= p.promise.year && !r.wishes?.some((w) => w.job === p.job)) { add(r, { job: p.job, is: 'promised', wage: p.promise.wage, made: date, until: `${date.slice(0, 4)}-06-30` }); delete p.promise; out.changed = true; }
      if (p.doubt && !p.doubt.won && !p.sore && isCoach(p.job)) {
        if (believes(p.style, me.sheet.style) !== -1) { delete p.doubt; out.changed = true; continue; }
        const n = pointsSince(s, me, p.doubt.date, when); if (n === undefined) continue; out.changed = true;
        if (n >= AMBITION.points) { p.doubt.won = true; say(p, `${p.name} has come round`, `${n} points from ${AMBITION.proof} matches. It is not my football, but it works. I am with you.`); }
        else { p.sore = 'football'; say(p, `${p.name} still doubts`, `${n} points from ${AMBITION.proof} matches. I still don’t believe in the way we play. If another club calls, I will listen.`); }
      }
      const [yes, no] = r.heed?.[p.job] ?? [0, 0]; if (no >= AMBITION.noes && no > yes * 3 && !p.sore) { p.sore = 'ignored'; delete r.heed![p.job]; out.changed = true; say(p, `${p.name} feels ignored`, `I brought you ${no + yes} ideas, and you wanted ${yes ? (yes === 1 ? 'one' : yes) : 'none'} of them. If another club calls, I will listen.`); }
    }
    const year = s.world.year, had = r.wished?.year === year ? r.wished : undefined;
    if (!monday || !season || windowOn(date) || r.wishes?.length || (had && (had.n >= AMBITION.wishes || daysBetween(had.last, date) < AMBITION.gap))) continue;
    const found = [...r.people].map((p): { p: Person; w: Omit<Wish, 'id' | 'made' | 'until'> } | undefined => {
      if (p.sore || p.promise) return undefined;
      if (isCoach(p.job) && !p.doubt && believes(p.style, me.sheet.style) === -1 && r.matches - startOf(r, p.job).matches >= AMBITION.doubts) return { p, w: { job: p.job, is: 'football' } };
      const why = safeUntil(p, date) ? undefined : proud(s, me, p); return why ? { p, w: { job: p.job, is: 'raise', why, wage: Math.min(HIRING.most, Math.round((p.wage * AMBITION.raise) / 5000) * 5000) } } : undefined;
    }).filter((q) => q !== undefined).sort((a, b) => Number(b.w.is === 'football') - Number(a.w.is === 'football') || createRng(`wish/${s.world.seed}/${date}/${a.p.name}`).next() - createRng(`wish/${s.world.seed}/${date}/${b.p.name}`).next())[0];
    if (!found) continue; add(r, { ...found.w, made: date, until: later(date, 13) }); r.wished = { year, n: (had?.n ?? 0) + 1, last: date, id: r.wished!.id }; out.changed = true;
  }
  return out;
}
function add(r: Backroom, w: Omit<Wish, 'id'>): void { const id = (r.wished?.id ?? 0) + 1; r.wished = { year: 0, n: 0, last: '', ...r.wished, id }; r.wishes = [...(r.wishes ?? []), { ...w, id }]; }
/** What becomes of a request. Gives what is wrong with the answer. */
function grant(s: State, me: Seat, w: Wish, say: string): string | undefined {
  const r = roomOf(s, me), p = holder(r, w.job); if (!p) return undefined;
  if (w.is === 'football') { if (say === 'go') { leave(s, me, p); tell(s, me, p, 'left'); installed(s, me, w.job, p); return undefined; } p.doubt = { date: s.today }; return undefined; }
  if (say === 'yes') { const most = mostFor(s, me, w.job, true); if (w.wage! > most) return `Your staff budget allows ${cash(most)} a year for this post`; const next = staffEnds(s.today, 2); signsAgain(p, w.wage!, next > p.ends ? next : p.ends, s.today); return undefined; }
  if (say === 'june' && w.is === 'raise') { p.promise = { wage: w.wage!, year: Number(s.today.slice(0, 4)) + (s.today.slice(5) >= '06-01' ? 1 : 0) }; return undefined; }
  if (say !== 'no') return 'That is no answer'; p.sore = w.is === 'promised' ? 'broken' : 'refused'; return undefined;
}
/** His answer at the Continue button: to somebody who wants something, or whom another club wants */
export function answerAsk(s: State, me: Seat, id: string, say: string): string | undefined {
  const [kind, key] = id.split('/'), r = roomOf(s, me);
  if (kind === 'wish') { const w = r.wishes?.find((q) => q.id === Number(key)); if (!w || w.until < s.today) return 'That is no longer open'; const wrong = grant(s, me, w, say); if (!wrong) r.wishes = r.wishes?.filter((q) => q !== w); return wrong; }
  const job = key as StaffJob, p = holder(r, job), q = p && best(s, suitors(s, me.club, job)); if (kind !== 'wanted' || !p || !q) return 'That is no longer open';
  if (say === 'go') { r.going = [...new Set([...(r.going ?? []), job])]; return undefined; }
  if (say !== 'keep') return 'That is no answer';
  const wage = keepsFor(s, me.club, p, q), most = mostFor(s, me, job, true); if (wage > most) return `Your staff budget allows ${cash(most)} a year for this post`;
  // the others hear the next morning that he has signed
  const next = staffEnds(s.today, q.years); signsAgain(p, wage, next > p.ends ? next : p.ends, s.today); r.going = r.going?.filter((j) => j !== job); s.settings.courts = (s.settings.courts ?? []).filter((c) => !(c.seat === me.id && c.job === job)); return undefined;
}
/** Whoever stands at his Continue button because of himself. `loses`: he goes if nobody says anything. */
export function asksOf(s: State, me: Seat): Omit<StaffAskView, 'face'>[] {
  const r = roomOf(s, me);
  const wanted = r.people.flatMap((p): Omit<StaffAskView, 'face'>[] => {
    const all = suitors(s, me.club, p.job).filter((q) => q.yes), q = best(s, all); if (!q || r.going?.includes(p.job)) return []; const who = asker(s, q.club), keeps = keepsFor(s, me.club, p, q), most = mostFor(s, me, p.job, true), price = compensation(p, s.today), can = keeps <= most;
    return [{ id: `wanted/${p.job}/${q.club}/${q.wage}`, job: p.job, name: p.name, short: `${who} want${q.seat ? 's' : ''} ${p.name}`, title: `${who} want${q.seat ? 's' : ''} me. Do I stay?`, text: `${who} offer${q.seat ? 's' : ''} me ${cash(q.wage)} a year. For ${cash(keeps)} I would stay. Now I have ${cash(p.wage)}.${can ? '' : ` Your staff budget allows only ${cash(most)}.`}`, facts: [['You would get', cash(price)]], quiet: `Say nothing, and ${p.name} goes on ${dayName(q.until)}.`, until: q.until, loses: p.name, answers: [...(can ? [{ name: `Pay ${cash(keeps)} a year`, say: 'keep', best: true as const }] : []), { name: `Let ${him(p)} go for ${cash(price)}`, say: 'go' }] }];
  });
  return [...wanted, ...(r.wishes ?? []).flatMap((w): Omit<StaffAskView, 'face'>[] => {
    const p = holder(r, w.job); if (!p || w.until < s.today) return []; const one = { id: `wish/${w.id}`, job: w.job, name: p.name, until: w.until }, can = w.wage === undefined || w.wage <= mostFor(s, me, w.job, true), broke = can ? '' : ' Your staff budget can’t pay that now.', yes = can ? [{ name: `Pay ${cash(w.wage ?? 0)} a year`, say: 'yes', best: true as const }] : [];
    if (w.is === 'football') return [{ ...one, short: `${p.name} has doubts`, title: 'I no longer believe in the way we play.', text: `It is the opposite of my football, so the men learn less from me. Give me ${AMBITION.proof} matches: with ${AMBITION.points} points I am with you. Or let me go now, and you owe me nothing.`, quiet: `Say nothing, and ${he(p)} waits for the results.`, answers: [{ name: 'Wait for the results', say: 'wait', best: true as const }, { name: `Let ${him(p)} go`, say: 'go' }] }];
    if (w.is === 'promised') return [{ ...one, short: `${p.name} remembers`, title: 'You promised me a new contract.', text: `${cash(w.wage!)} a year, you said. Now I have ${cash(p.wage)}.${broke}`, quiet: `Say nothing, and ${he(p)} takes it as a broken promise.`, answers: [...yes, { name: 'No', say: 'no' }] }];
    return [{ ...one, short: `${p.name} wants more`, title: `Can we talk about my contract?`, text: `${w.why} I would like ${cash(w.wage!)} a year. Now I have ${cash(p.wage)}.${broke}`, quiet: `Say nothing, and ${he(p)} takes it as a no.`, answers: [...yes, { name: 'I promise it for June', say: 'june' }, { name: 'No', say: 'no' }] }];
  })];
}
/** How somebody feels, in a sentence. Only his own manager reads it. */
export const feels = (p: Person): string | undefined => (p.sore ? { ignored: 'Feels that nobody listens.', refused: 'Is unhappy with the contract.', broken: 'Has not forgotten a broken promise.', football: 'Does not believe in your football.' }[p.sore] + ' Easier for other clubs to take.' : p.promise ? `Was promised ${cash(p.promise.wage)} a year for June.` : p.doubt && !p.doubt.won ? `Doubts your football, and waits for the results.` : undefined);

/* ---- head coaches ---- */
/** 1 July, before the new season is made: the clubs that did worst for their size have a new head coach, and so have those whose coach stops. He was somebody's assistant, led another club before, or had no club. */
export function newHeads(s: State, away: ReadonlySet<number>): StaffLetter[] {
  const year = s.world.year, humans = s.seats.map((h) => h.club), date = `${year + 1}-07-01`, m = s.settings.market!, rows = s.seasons.slice(0, 2).map((x) => tableOf(x).map((r) => ({ club: r.club, reputation: x.clubs.get(r.club)!.reputation }))), out = sackings(s.world.seed, year, rows, humans), stops = s.world.clubs.filter((c) => !humans.includes(c.id) && !out.includes(c.id) && ((q) => retires(s.world.seed, year, q.name, year + 1 - q.born))(coachOf(s.world, c.id))).map((c) => c.id), news: string[] = [], olds: string[] = [], letters: StaffLetter[] = [];
  // at most one of each manager's people, and never from somebody who is away
  const ready = s.seats.flatMap((h) => { const p = holder(roomOf(s, h), 'assistant'); return p && !away.has(h.id) && !safeUntil(p, s.today) && goesUp(s.world.seed, year, p.name, p.renown) ? [{ h, p }] : []; });
  // who was sent away before and still waits for a club; this summer's join them at the end
  let waiting = (s.settings.oldHeads ?? []).filter((h) => Number(date.slice(0, 4)) - Number(h.until.slice(0, 4)) <= AMBITION.waits && !retires(s.world.seed, year, h.who.name, year + 1 - h.who.born)); const sent: OldHead[] = [];
  for (const club of [...out, ...stops]) {
    const old = both(s, club)[0]!.manager, him0 = coachOf(s.world, club), gone = him0.name, stopped = stops.includes(club), one = ready.shift(), back = one ? undefined : comesBack(s.world.seed, year, club, waiting); freeze(s, club); let p: Person;
    if (!stopped) { const { who: _, creed: __, ...profile } = old; sent.push({ club, until: date, profile, who: { name: gone, g: him0.g ?? 'm', nationality: him0.nationality, born: him0.born, key: him0.key ?? '', face: him0.face ?? `${s.world.seed}/${club}${him0.key ? `/${him0.key}` : ''}` } }); }
    const line = (name: string, from: string) => void (stopped ? olds.push(`${gone} of ${clubName(s, club)} stops at ${year + 1 - him0.born}. ${name}${from} takes over.`) : news.push(`${clubName(s, club)} now have ${name}${from} in place of ${gone}.`));
    if (back) {
      waiting = waiting.filter((h) => h !== back); const now = headAgain(back, old, date); if (old.creed) { now.philosophy = old.philosophy; now.creed = old.creed; }
      for (const c of both(s, club)) c.manager = now; for (const x of s.seasons) { const b = x.bosses.get(club); if (b) b.philosophy = now.philosophy; }
      tell(s, { club }, { name: back.who.name, job: 'assistant' }, 'head'); line(back.who.name, `, who led ${clubName(s, back.club)} until July ${back.until.slice(0, 4)},`); continue;
    }
    if (one) { const price = compensation(one.p, s.today); p = pack(s, one.h, one.p); pay(s, one.h, -price); installed(s, one.h, 'assistant', one.p); letters.push({ to: one.h.id, sender: 'Owner', subject: `${p.name} is head coach of ${clubName(s, club)}`, body: `${cap(he(p))} leaves you for a club of ${his(p)} own, and will play the football ${he(p)} believes in. ${clubName(s, club)} paid ${cash(price)}, which is in your staff budget. You need a new assistant coach.`, link: 'staff/assistant' }); }
    else { const free = m.people.filter((q) => q.job === 'assistant').sort((a, b) => b.renown - a.renown || a.id - b.id)[0] ?? freePerson(s.world, m.next++, 'assistant', date.slice(0, 7), new Set(m.people.map((q) => q.name))); m.people = m.people.filter((q) => q !== free); const { firm: _, ...rest } = free; p = rest; }
    for (const c of both(s, club)) c.manager = headCoach(p.key!, p, old, date, one?.h.club);
    for (const x of s.seasons) { const b = x.bosses.get(club); if (b) b.philosophy = both(s, club)[0]!.manager.philosophy; }
    tell(s, { club }, { name: p.name, job: 'assistant' }, 'head', one?.h.club); line(p.name, one ? `, who was the assistant of ${one.h.name},` : '');
  }
  if (sent.length || waiting.length || s.settings.oldHeads) s.settings.oldHeads = [...waiting, ...sent];
  const many = news.length + olds.length;
  if (many) for (const h of s.seats) letters.push({ to: h.id, subject: many === 1 ? 'A club has a new head coach' : `${many} clubs have new head coaches`, body: [news.length ? `${news.length === 1 ? 'One' : 'Some'} did badly for ${news.length === 1 ? 'its' : 'their'} size. ${news.join(' ')}` : '', olds.join(' ')].filter(Boolean).join(' '), link: 'staff' });
  // contracts at computer clubs go on
  for (const list of Object.values(s.settings.clubStaff ?? {})) for (const q of list) if (q.ends < date) q.ends = `${Number(q.ends.slice(0, 4)) + 3}-06-30`;
  return letters;
}
