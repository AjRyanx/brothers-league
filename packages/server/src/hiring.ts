/** The staff market for each manager: offers, answers the next morning, letting somebody go, contracts that end, and the staff budget. It changes the league it is given. Saving belongs to game.ts. Plan: Staff (v1), step 2. */
import { asks, carried, daysBetween, type Employer, type Freed, HIRING, JOB_NAME, JOBS, monthAfter, monthsLeft, nextStaffBudget, payOff, type Person, staffEnds, type StaffJob, staffOf, stockMarket, tableOf, takes } from '@bl/engine';
import { createRng } from '@bl/shared';
import { cash, dayName, type Letter } from './buying.ts';
import { faceKey, holder, installed, roomOf, SIGNS } from './people.ts';
import type { FreeView, StaffPage } from './protocol.ts';
import type { Backroom, Seat, StaffMove, StaffOffer, State } from './store.ts';
import { costOf } from './ambition.ts';

/** Signed by the assistant if nobody else is named */
export type StaffLetter = Letter & { sender?: string };
const he = (p: { g: 'm' | 'f' }) => (p.g === 'f' ? 'she' : 'he'), him = (p: { g: 'm' | 'f' }) => (p.g === 'f' ? 'her' : 'him'), cap = (t: string) => t[0]!.toUpperCase() + t.slice(1), post = (job: StaffJob) => JOB_NAME[job].toLowerCase();
export const wagesOf = (r: Backroom): number => r.people.reduce((a, p) => a + p.wage, 0);
/** A league from before there was a budget gets the part of it that belongs to the months still to come */
export function openMarket(s: State): boolean {
  let any = false;
  for (const me of s.seats) { const r = roomOf(s, me); if (!r.money) { r.money = { budget: HIRING.budget, left: Math.round((HIRING.budget * monthsLeft(s.today)) / 12) }; any = true; } }
  if (!s.settings.market) { s.settings.market = { month: '', next: 1, people: [] }; restock(s, s.today); any = true; }
  return any;
}
function restock(s: State, date: string): void { stockMarket(s.settings.market!, s.world, date.slice(0, 7), new Set([...s.seats.map((h) => h.name), ...s.seats.flatMap((h) => roomOf(s, h).people.map((p) => p.name))])); }
/** An offer to somebody new, and not a new contract for the one who has the post */
export const isNew = (o: StaffOffer): boolean => o.person !== undefined || o.from !== undefined;
export function employer(s: State, me: Seat): Employer {
  const x = s.seasons.find((q) => q.clubs.has(me.club))!, t = tableOf(x), i = t.findIndex((r) => r.club === me.club);
  return { seat: me.id, style: me.sheet.style, staff: roomOf(s, me).people, ...(x.division === 2 ? { place: 0.9 } : x.round >= 5 && { place: i / Math.max(1, t.length - 1) }) };
}
/** The most he can pay for a post in a year: what the others earn is taken off, and what he has offered for other posts. A year's budget must pay a year's wages, and what is left must last until June. `again`: the man who is there signs again, so nobody is paid off. */
export function mostFor(s: State, me: Seat, job: StaffJob, again = false, /** what his club gets */ price = 0): number {
  const r = roomOf(s, me), m = monthsLeft(s.today), others = JOBS.filter((j) => j !== job).map((j) => ({ o: r.offers?.find((q) => q.job === j), p: holder(r, j) })), year = others.reduce((a, { o, p }) => a + (o?.wage ?? p?.wage ?? 0), 0), off = (p?: Person) => (p ? payOff(p, s.today) : 0);
  const gone = others.reduce((a, { o, p }) => a + (o && isNew(o) ? off(p) + costOf(s, o) : 0), 0) + (again ? 0 : off(holder(r, job))) + price;
  const scouting = s.settings.scoutingAllocation?.[me.id] ?? r.people.filter((q) => q.job === 'scout' || q.job === 'analyst').reduce((n, q) => n + q.wage, 0), scoutJob = job === 'scout' || job === 'analyst', samePool = (j?: StaffJob) => !!j && (j === 'scout' || j === 'analyst') === scoutJob, poolUsed = others.reduce((a, { o, p }) => a + (samePool(o?.job ?? p?.job) ? (o?.wage ?? p?.wage ?? 0) : 0), 0), pool = scoutJob ? scouting : Math.max(0, r.money!.budget - scouting);
  return Math.max(0, Math.floor(Math.min(r.money!.budget - year, pool - poolUsed, ((r.money!.left - gone - (year * m) / 12) * 12) / m) / 5000) * 5000);
}
/** He can sign again in the last year of his contract */
const canRenew = (s: State, p: Pick<Person, 'ends'>): boolean => daysBetween(s.today, p.ends) <= 366;
/** An offer to somebody without a club, or a new contract for the one who has the post. He answers the next morning. Gives what is wrong with it. */
export function offerStaff(s: State, me: Seat, a: { person?: number; job: StaffJob; wage: number; years: number }): string | undefined {
  const r = roomOf(s, me), p = a.person === undefined ? holder(r, a.job) : s.settings.market!.people.find((q) => q.id === a.person);
  if (!p) return a.person === undefined ? 'Nobody has that post' : 'Somebody else has hired this one';
  if (![1, 2, 3].includes(a.years)) return 'A contract runs for one, two or three years';
  if (!Number.isFinite(a.wage) || a.wage < HIRING.least || a.wage > HIRING.most) return `A wage is between ${cash(HIRING.least)} and ${cash(HIRING.most)} a year`;
  if (a.person !== undefined && (p as Freed).was?.includes(me.id)) return `${p.name} has worked for you before and won’t come back`;
  if (a.person === undefined && !canRenew(s, p)) return `${p.name} can sign again in the last year of the contract`;
  const job = p.job, most = mostFor(s, me, job, a.person === undefined), wage = Math.round(a.wage);
  if (wage > most) return `Your staff budget allows ${cash(most)} a year for this post`;
  const ends = a.person === undefined ? `${Number(p.ends.slice(0, 4)) + a.years}-06-30` : staffEnds(s.today, a.years);
  r.offers = [...(r.offers ?? []).filter((o) => o.job !== job), { job, ...(a.person !== undefined && { person: a.person }), wage, years: a.years, ends, made: s.today }];
  return undefined;
}
export function backStaff(s: State, me: Seat, job: StaffJob): void { const r = roomOf(s, me); r.offers = (r.offers ?? []).filter((o) => o.job !== job); }

/** Somebody's work for a manager is over: he takes his face, his past and his weakness with him, and nothing else */
export function pack(s: State, me: Seat, p: Person): Person {
  const r = roomOf(s, me), years = Math.round(daysBetween(p.since ?? r.since, s.today) / 365), key = p.key ?? faceKey(s, me, SIGNS[p.job]), { since: _, firm: __, signed: ___, sore: ____, doubt: _____, promise: ______, ...rest } = p;
  r.people = r.people.filter((q) => q !== p); r.wishes = r.wishes?.filter((w) => w.job !== p.job); r.going = r.going?.filter((j) => j !== p.job); if (r.heed) delete r.heed[p.job];
  (r.faces ??= []).push({ job: p.job, key, until: s.today });
  return { ...rest, key, past: years ? [{ club: me.club, years }, ...p.past].slice(0, 3) : p.past, ...((p.job === 'scout' || p.job === 'analyst') && { blind: p.blind ?? staffOf(s.world.seed, me.id, p.job).blind }) };
}
/** He is on the market from today, and does not come back to him */
export function leave(s: State, me: Seat, p: Person): void {
  const m = s.settings.market!, rng = createRng(`left/${s.world.seed}/${m.next}`), rest = pack(s, me, p);
  const { firm: _, ...person } = rest; m.people.push({ ...person, id: m.next++, key: rest.key!, until: monthAfter(s.today.slice(0, 7), rng.int(3, 6)), was: [...((p as Freed).was ?? []), me.id] });
}
/** The pay-off comes out of the staff budget, and is in the books of this month. Less than nothing: another club has paid for somebody. */
export function pay(s: State, me: Seat, much: number): void {
  if (!much) return;
  const r = roomOf(s, me), month = s.today.slice(0, 7); r.money!.left -= much; (r.aside ??= {})[month] = (r.aside[month] ?? 0) - much;
  (s.ledger ??= []).push({ club: me.club, month, tickets: 0, tv: 0, sponsors: 0, prize: 0, wages: 0, staff: much, ground: 0 });
}
export const tell = (s: State, me: Pick<Seat, 'club'>, p: Pick<Person, 'name' | 'job'>, what: StaffMove['what'], from?: number): void => { s.settings.staffNews = [{ date: s.today, club: me.club, name: p.name, job: p.job, what, ...(from !== undefined && { from }) }, ...(s.settings.staffNews ?? [])].slice(0, 12); };
/** Whoever signs is content again, and nobody can take him for a while */
export function signsAgain(p: Person, wage: number, ends: string, date: string): void { p.wage = wage; p.ends = ends; p.signed = date; delete p.firm; delete p.sore; delete p.promise; }
/** What becomes of the budget if he goes today, or why he can't */
export function dismiss(s: State, me: Seat, job: StaffJob): string | { text: string } {
  const r = roomOf(s, me), p = holder(r, job); if (!p) return 'Nobody has that post';
  const cost = payOff(p, s.today), saves = (p.wage * monthsLeft(s.today)) / 12, spare = r.money!.left - (wagesOf(r) * monthsLeft(s.today)) / 12;
  if (cost > saves && spare + saves - cost < 0) return `Sending ${p.name} away costs ${cash(cost)}, and your staff budget can’t pay that this season`;
  pay(s, me, cost); leave(s, me, p); backStaff(s, me, job); tell(s, me, p, 'sacked'); installed(s, me, job, p);
  return { text: `${p.name} has left, with ${cash(cost)}` };
}
export const short = (s: State, me: Seat, o: StaffOffer, again: boolean, price = 0): string => `You offered ${cash(o.wage)} a year, but your staff budget now allows only ${cash(mostFor(s, me, o.job, again, price))} for this post.`;
/** Offers from before today are answered. Whoever offers most, against what he asks of that club, gets him. On 1 July only new contracts: hiring waits a day for the new budget. Gives the letters, and whether somebody's staff changed. */
export function answerStaff(s: State, date: string, turn = false): { letters: StaffLetter[]; changed: boolean } {
  const letters: StaffLetter[] = [], wait = s.seats.flatMap((me) => (roomOf(s, me).offers ?? []).filter((o) => o.made < date && o.from === undefined && !(turn && o.person !== undefined)).map((o) => ({ me, o }))), done = new Set<StaffOffer>(); let changed = false;
  const say = (me: Seat, o: StaffOffer, subject: string, body: string, sender?: string) => { letters.push({ to: me.id, subject, body, link: `staff/${o.job}`, ...(sender && { sender }) }); done.add(o); };
  for (const { me, o } of wait.filter((q) => q.o.person === undefined)) {
    const p = holder(roomOf(s, me), o.job); if (!p) { done.add(o); continue; }
    if (!turn && o.wage > mostFor(s, me, o.job, true)) { say(me, o, `No new contract for ${p.name}`, short(s, me, o, true), 'Owner'); continue; }
    const wants = asks(p, employer(s, me), o.years, p.wage).wage;
    if (o.wage >= takes(s.world.seed, p.name, me.id, wants, !!p.firm, p.wage)) { signsAgain(p, o.wage, o.ends, date); say(me, o, `${p.name} has signed again`, `I stay until ${dayName(o.ends)} ${o.ends.slice(0, 4)}. Thank you.`, SIGNS[o.job]); }
    else { p.firm = true; say(me, o, `${p.name} says no`, `${cash(o.wage)} is not enough for me. I want ${cash(wants)} a year. My contract runs until ${dayName(p.ends)} ${p.ends.slice(0, 4)}.`, SIGNS[o.job]); }
  }
  // his budget may have changed since
  for (const { me, o } of wait) if (o.person !== undefined && o.wage > mostFor(s, me, o.job)) say(me, o, `No new ${post(o.job)}`, short(s, me, o, false), 'Owner');
  const ids = [...new Set(wait.filter((q) => !done.has(q.o)).flatMap((q) => (q.o.person === undefined ? [] : [q.o.person])))].sort((a, b) => a - b);
  for (const id of ids) {
    const p = s.settings.market!.people.find((q) => q.id === id), all = wait.filter((q) => q.o.person === id && !done.has(q.o)).map((q) => { const wants = p ? asks(p, employer(s, q.me), q.o.years).wage : 0; return { ...q, wants, yes: !!p && q.o.wage >= takes(s.world.seed, `free/${id}`, q.me.id, wants, p.firm?.includes(q.me.id)) }; });
    // two equal offers: the league's seed decides
    const got = p && all.filter((q) => q.yes).sort((a, b) => b.o.wage / b.wants - a.o.wage / a.wants || createRng(`tie/${s.world.seed}/${id}/${a.me.id}`).next() - createRng(`tie/${s.world.seed}/${id}/${b.me.id}`).next())[0];
    for (const q of all) if (q !== got) {
      if (!p) say(q.me, q.o, 'Too late for your new ' + post(q.o.job), 'The one you wanted has found work elsewhere.');
      else if (got) say(q.me, q.o, `${p.name} goes to ${got.me.name}`, `${got.me.name} wanted ${him(p)} too, and ${he(p)} liked that offer better.`);
      else { (p.firm ??= []).push(q.me.id); say(q.me, q.o, `${p.name} says no`, `${cap(he(p))} won’t come for ${cash(q.o.wage)}. For ${q.o.years === 1 ? 'one year' : `${q.o.years} years`} ${he(p)} wants ${cash(q.wants)} a year, and no less.`); }
    }
    if (!got) continue;
    const { me, o } = got, old = holder(roomOf(s, me), o.job), cost = old ? payOff(old, date) : 0;
    s.settings.market!.people = s.settings.market!.people.filter((q) => q !== p);
    if (old) { pay(s, me, cost); leave(s, me, old); tell(s, me, old, 'sacked'); }
    const { id: _, until: __, firm: ___, ...rest } = p!; roomOf(s, me).people = JOBS.flatMap((j) => (j === o.job ? [{ ...rest, wage: o.wage, ends: o.ends, since: date } as Person] : roomOf(s, me).people.filter((q) => q.job === j)));
    installed(s, me, o.job, old); tell(s, me, p!, 'hired'); changed = true;
    say(me, o, `${p!.name} is your new ${post(o.job)}`, `I start today and stay until ${dayName(o.ends)} ${o.ends.slice(0, 4)}.${old ? ` ${old.name} has left, with ${cash(cost)} from your staff budget.` : ''}`, SIGNS[o.job]);
  }
  for (const me of s.seats) { const r = roomOf(s, me); if (r.offers?.length) r.offers = r.offers.filter((o) => !done.has(o)); }
  return { letters, changed };
}
/** A new month: others are on the market, and in April and June you hear whose contract ends. */
export function staffMonth(s: State, date: string): { letters: StaffLetter[] } | undefined {
  const month = date.slice(0, 7), m = s.settings.market!; if (m.month === month) return undefined;
  restock(s, date);
  if (!/-(04|06)$/.test(month)) return { letters: [] };
  return { letters: s.seats.flatMap((me): StaffLetter[] => { const out = roomOf(s, me).people.filter((p) => p.ends === `${month.slice(0, 4)}-06-30`), one = out.length === 1; return !out.length ? [] : [{ to: me.id, sender: 'Owner', subject: one ? `The contract of ${out[0]!.name} ends on 30 June` : `${out.length} of your staff have contracts until 30 June`, body: `${out.map((p) => `${p.name} (${post(p.job)})`).join(', ').replace(/, ([^,]*)$/, ' and $1')} will leave if you don’t offer a new contract. ${month.endsWith('06') ? 'This is the last month.' : 'You can do that now.'}`, link: `staff/${out[0]!.job}` }]; }) };
}
/** A month's wages, out of the staff budget. Gives what is in the books. */
export function payStaff(s: State, me: Seat, month: string): number {
  const r = roomOf(s, me), paid = Math.round(wagesOf(r) / 12); r.money!.left -= paid; (r.aside ??= {})[month] = (r.aside[month] ?? 0) + Math.round(r.money!.budget / 12) - paid;
  return paid;
}
/** 1 July: a new budget, and whoever has not signed again leaves. For a manager who is away contracts go on for a year. */
export function staffYear(s: State, was: readonly { me: Seat; division: number; place: number; clubs: number; cup: boolean }[], away: ReadonlySet<number>): StaffLetter[] {
  const letters: StaffLetter[] = [];
  for (const { me, division, place, clubs, cup } of was) {
    const r = roomOf(s, me), m = r.money!, budget = s.settings.staffAllocation?.[me.id] ?? nextStaffBudget(division, place, clubs, cup), over = Math.round(carried(m.left, budget)); r.money = { budget, left: budget + over };
    const out = r.people.filter((p) => p.ends < s.today), names = (l: readonly Person[]) => l.map((p) => `${p.name} (${post(p.job)})`).join(', ').replace(/, ([^,]*)$/, ' and $1');
    if (away.has(me.id)) for (const p of out) p.ends = `${Number(s.today.slice(0, 4)) + 1}-06-30`;
    else for (const p of out) { leave(s, me, p); backStaff(s, me, p.job); tell(s, me, p, 'left'); installed(s, me, p.job, p); }
    const debt = wagesOf(r) > r.money.left ? ' Your people earn more than that, so you can’t hire anybody for now.' : '';
    letters.push({ to: me.id, sender: 'Owner', subject: `${cash(r.money.left)} for your staff`, link: 'staff', body: `${budget > HIRING.budget ? `A good season, so your staff budget is ${cash(budget)}.` : `Your staff budget is ${cash(budget)} again.`}${over > 0 ? ` ${cash(over)} from last year ${over < Math.round(m.left) ? 'come on top. More than that you can’t keep.' : 'come on top.'}` : over < 0 ? ` ${cash(-over)} of it are gone already, for last year.` : ''}${debt}${out.length ? away.has(me.id) ? ` You were away, so I gave ${names(out)} another year.` : ` ${names(out)} ${out.length === 1 ? 'has' : 'have'} left, because the contract ended.` : ''}` });
  }
  return letters;
}
/** What the market looks like to one manager. How good somebody is stays here, and so does the least he takes. */
export function marketOf(s: State, me: Seat, view: (p: Omit<Person, 'firm'>, key: string) => Pick<FreeView, 'look' | 'age' | 'fits' | 'style'>): Pick<StaffPage, 'money' | 'most' | 'offers' | 'free' | 'moves'> {
  const r = roomOf(s, me), at = employer(s, me), three = (p: Omit<Person, 'firm'>, had?: number) => [1, 2, 3].map((y) => asks(p, at, y, had).wage) as [number, number, number];
  return {
    money: { ...r.money!, wages: wagesOf(r), until: Math.round(r.money!.left - (wagesOf(r) * monthsLeft(s.today)) / 12) },
    most: Object.fromEntries(JOBS.map((j) => [j, mostFor(s, me, j)])) as Record<StaffJob, number>,
    offers: (r.offers ?? []).map(({ job, person, from, name, until, wage, ends }) => ({ job, ...(person !== undefined && { person }), ...(from !== undefined && { from }), ...(until && { until }), wage, ends, name: name ?? (person === undefined ? holder(r, job) : s.settings.market!.people.find((p) => p.id === person))?.name ?? '' })),
    free: s.settings.market!.people.map((p): FreeView => { const a = asks(p, at, 2); return { id: p.id, job: p.job, name: p.name, g: p.g, nationality: p.nationality, renown: p.renown, past: p.past, ...view(p, p.key), asks: three(p), pulls: a.pulls, ...(a.friend && { friend: a.friend }), ...(p.firm?.includes(me.id) && { firm: true as const }), ...(p.was?.includes(me.id) && { was: true as const }) }; }).sort((a, b) => JOBS.indexOf(a.job) - JOBS.indexOf(b.job) || b.renown - a.renown || a.id - b.id),
    moves: s.settings.staffNews ?? [],
  };
}
/** What he would sign again for, by years, and the most there is for it. None while his contract still runs for more than a year. */
export const againOf = (s: State, me: Seat, p: Person): { asks: [number, number, number]; most: number } | undefined => (canRenew(s, p) ? { asks: [1, 2, 3].map((y) => asks(p, employer(s, me), y, p.wage).wage) as [number, number, number], most: mostFor(s, me, p.job, true) } : undefined);
