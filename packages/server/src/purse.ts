/** Jobs with money, in the hands of the staff: contracts, offers for his men, loans and buying. Always inside the limits he set, and never with a brother. They go through the same doors as the manager himself (`renew`, `answerBid`, `lending`, `offer`), so they can do nothing he couldn't. Plan: Staff (v1), section 8. */
import { ageAt, billOf, type Club, daysBetween, endsFrom, isMonday, MONEY_JOBS, MONEY_LIMITS, type MoneyJob, type MoneyLimits, nice, placeIn, type Season, shownOf, slotsOf, TASKS, windowOn } from '@bl/engine';
import { createRng, POSITIONS } from '@bl/shared';
import { allMen, asideOf, cash, closedFor, type Letter, type Man, manOf, mindAt, offer, openNow, priceOf, seasonOf, seatOf, type Strength, waits } from './buying.ts';
import { bring, done, handOf } from './jobs.ts';
import { lending, lentBy, noLending } from './loans.ts';
import { personAt, roomOf, worthOf as goodAt } from './people.ts';
import type { JobsPage, SimRules } from './protocol.ts';
import { answerBid, clauseTerms, keepForm, renew } from './selling.ts';
import { eyesOf, thinks } from './staff.ts';
import type { Bid, Deal, Offer, Seat, State } from './store.ts';

export type MoneyAct = { is: 'renew'; player: number; wage: number; ends: string; clause: boolean } | { is: 'lend'; player: number } | { is: 'buy'; player: number; fee: number; wage: number; ends: string; clause: boolean };
/** What has to be saved and told after money moved */
export interface Moved { offers: Offer[]; deals: Deal[]; letters: Letter[] }
const none = (): Moved => ({ offers: [], deals: [], letters: [] }), onto = (a: Moved, b: Partial<Moved>): void => { a.offers.push(...(b.offers ?? [])); a.deals.push(...(b.deals ?? [])); a.letters.push(...(b.letters ?? [])); };
const clubOf = (s: State, me: Seat): Club => seasonOf(s, me.club).clubs.get(me.club)!, worth = (s: State, man: Man): number => priceOf(s, man, true).price, dice = (s: State, me: Seat, what: string) => createRng(`purse/${s.world.seed}/${me.id}/${what}`);
const later = (date: string, days: number): string => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** What he set, and for the rest something careful */
export function limitsOf(s: State, me: Seat): MoneyLimits {
  const had = roomOf(s, me).limits ?? {}, purse = s.purses.get(me.club), top = Math.max(0, ...clubOf(s, me).squad.map((p) => s.contracts.get(p.id)?.wage ?? 0));
  return { renew: had.renew ?? { wage: nice(top), years: 3, who: 'all' }, offers: had.offers ?? { share: 100, never: [] }, lend: had.lend ?? { age: 21 }, buy: had.buy ?? { one: nice(Math.max(0, purse?.money ?? 0) * 0.4), window: nice(Math.max(0, purse?.money ?? 0) * 0.6), age: 27, positions: [] } };
}
/** They are written down when a job is handed over, so that they don't move with his money */
export const fixLimits = (s: State, me: Seat, job: MoneyJob): void => { const r = roomOf(s, me); r.limits = { ...r.limits, [job]: limitsOf(s, me)[job] }; };
export function setLimits(s: State, me: Seat, job: MoneyJob, x: Record<string, unknown>): string | undefined {
  if (!MONEY_JOBS.includes(job) || !x || typeof x !== 'object') return 'Nobody can do that';
  const now = limitsOf(s, me), next = { ...now[job], ...x } as MoneyLimits[MoneyJob] & Record<string, unknown>, money = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= 1e9, wrong = 'That limit can’t be set';
  if (Object.keys(x).some((k) => !Object.hasOwn(now[job], k))) return wrong;
  if (job === 'renew' && !(money(next.wage) && MONEY_LIMITS.years.includes(next.years as number) && ['all', 'eleven', 'young'].includes(next.who as string))) return wrong;
  if (job === 'offers' && !(MONEY_LIMITS.shares.includes(next.share as number) && Array.isArray(next.never) && next.never.length <= 60 && next.never.every((id) => Number.isSafeInteger(id)))) return wrong;
  if (job === 'lend' && !MONEY_LIMITS.ages.includes(next.age as number)) return wrong;
  if (job === 'buy' && !(money(next.one) && money(next.window) && MONEY_LIMITS.oldest.includes(next.age as number) && Array.isArray(next.positions) && next.positions.every((p) => POSITIONS.includes(p)))) return wrong;
  if (job === 'offers') next.never = [...new Set(next.never as number[])].filter((id) => clubOf(s, me).squad.some((p) => p.id === id));
  const r = roomOf(s, me); r.limits = { ...r.limits, [job]: next }; r.ideas = r.ideas?.filter((i) => i.job !== job); if (r.asked) delete r.asked[job];
  // a price he named under the old limits no longer stands
  if (job === 'offers') { const { share, never } = next as unknown as MoneyLimits['offers']; for (const b of me.bids) if (b.state === 'named' && r.priced?.includes(b.id)) { const man = manOf(s, b.player); if (!man || never.includes(b.player) || (!me.listed.has(b.player) && b.named! < (worth(s, man) * share) / 100)) { b.state = 'no'; b.answered = s.today; b.text = 'You said no.'; } } }
  return undefined;
}

/* ---- offers for his men ---- */
/** His own transfer rules while time is being simulated. Never saved. */
export const simRules = new WeakMap<Seat, SimRules>();
/** What the assistant says to an offer from another club. None: it isn't his to answer. */
function says(s: State, me: Seat, b: Bid): { answer: 'yes' | 'no' | number; why: string } | undefined {
  const man = manOf(s, b.player); if (b.state !== 'open' || !man || man.club?.id !== me.club) return undefined;
  if (b.kind !== 'list' && b.kind !== 'ask') return undefined;
  if (wakes.has(me) && big(s, me, b)) return undefined;
  const { share, never } = limitsOf(s, me).offers, listed = me.listed.get(b.player), /* a price he put on the list himself is his limit for that man */ least = listed ?? (worth(s, man) * share) / 100, x = seasonOf(s, me.club), q = goodAt(roomOf(s, me), 'assistant');
  const rules = simRules.get(me);
  if (rules) {
    if (me.listed.has(b.player) && !rules.listed) return { answer: 'no', why: 'You said not to sell him now.' };
    if (!me.listed.has(b.player)) { if (rules.offers === 'hold') return undefined; if (rules.offers === 'no') return { answer: 'no', why: 'You said to turn offers down.' }; }
  }
  if (never.includes(b.player)) return { answer: 'no', why: 'You never sell him.' };
  if (!me.listed.has(b.player) && (me.sheet.xi.includes(b.player) || placeIn(man.club, x, man.p, shownOf(man.p, man.own.memory)).place === 0)) return { answer: 'no', why: 'We need him in the team.' };
  if (b.fee < least) { const price = Math.max(Math.ceil(least / 1000) * 1000, b.fee + 1000); return price <= b.fee * MONEY_LIMITS.more ? { answer: price, why: `It is too little, but they may pay ${cash(price)}.` } : { answer: 'no', why: listed ? `You want ${cash(listed)}.` : `That is less than ${share}% of his value.` }; }
  // a poor one holds some men for better than they are. That only ever makes him say no.
  if (!listed && b.fee < least * (1 + Math.abs(dice(s, me, `dear/${b.player}/${s.world.year}`).normal(0, 1)) * MONEY_LIMITS.dear * (1 - q))) return { answer: 'no', why: 'I think he is worth more.' };
  return { answer: 'yes', why: 'We can do without him, and the money is good.' };
}
/** Offers for a loan of a youngster belong to the Head of Youth */
const young = (s: State, me: Seat, b: Bid): boolean => { const man = manOf(s, b.player); return b.kind === 'loan' && b.state === 'open' && man?.club?.id === me.club && ageAt(man.p, s.world.year) <= limitsOf(s, me).lend.age; };
/** Somebody else answers this one, so nobody has to tell the manager */
export const handled = (s: State, me: Seat, b: Bid): boolean => { const r = roomOf(s, me); return young(s, me, b) ? handOf(r, 'lend') === 'he' || simRules.get(me)?.offers === 'no' : (simRules.has(me) || handOf(r, 'offers') === 'he') && !!says(s, me, b); };
export function answerOffers(s: State, me: Seat): Moved {
  const out = none();
  for (const b of [...me.bids]) {
    if (b.state !== 'open' || !handled(s, me, b)) continue;
    const loan = b.kind === 'loan', turned = loan && simRules.get(me)?.offers === 'no', club = s.world.clubs.find((c) => c.id === b.club)!.name, say = loan ? { answer: turned ? 'no' as const : 'yes' as const, why: '' } : says(s, me, b)!, got = answerBid(s, me, b.id, say.answer), by = loan ? 'youth' as const : 'assistant' as const, job = loan ? 'lend' as const : 'offers' as const;
    // what can't be done today is a no: he needs the men, or the window has closed
    if (typeof got === 'string') { answerBid(s, me, b.id, 'no'); done(s, me, job, by, `${club} wanted ${b.name}. I said no. ${got}`, `player/${b.player}`); continue; }
    if (typeof say.answer === 'number') { const r = roomOf(s, me); r.priced = [...(r.priced ?? []), b.id].slice(-30); }
    onto(out, got);
    done(s, me, job, by, turned ? `${club} wanted ${b.name} on loan. I said no.` : loan ? `${b.name} plays for ${club} until 30 June.` : say.answer === 'yes' ? (got.deals.length ? `${b.name} is sold to ${club} for ${cash(b.fee)}.` : `${club} can’t pay for ${b.name} any more.`) : say.answer === 'no' ? `${club} offered ${cash(b.fee)} for ${b.name}. I said no. ${say.why}` : `${club} offered ${cash(b.fee)} for ${b.name}. I asked for ${cash(say.answer)}.`, got.deals.length ? 'deals' : `player/${b.player}`);
  }
  return out;
}
/** Where he only prepares it, his advice stands beside the offer */
export const adviceOn = (s: State, me: Seat): Record<number, { yes: boolean; why: string }> => (handOf(roomOf(s, me), 'offers') !== 'ask' ? {} : Object.fromEntries(me.bids.flatMap((b) => { const v = says(s, me, b); return v ? [[b.id, { yes: v.answer === 'yes', why: v.why }]] : []; })));

/** On holiday, and to be fetched for a big offer: the staff leave it for him. A key man is one of his saved eleven, and big is what he is worth or more. */
export const wakes = new WeakSet<Seat>();
export const big = (s: State, me: Seat, b: Bid): boolean => { const man = manOf(s, b.player); return !!man && b.kind !== 'loan' && !me.listed.has(b.player) && me.sheet.xi.includes(b.player) && b.fee >= worth(s, man); };

/* ---- contracts ---- */
/** Those whose contract ends next, whom he may keep and would: the best first. The others he lets go, and says so once. */
function contracts(s: State, me: Seat, strong: Strength): { sign: { act: Extract<MoneyAct, { is: 'renew' }>; name: string; years: number }[]; lets: { id: number; name: string; ends: string; why: string }[] } {
  const L = limitsOf(s, me).renew, club = clubOf(s, me), x = seasonOf(s, me.club), q = goodAt(roomOf(s, me), 'assistant'), sign: (ReturnType<typeof contracts>['sign'][number] & { v: number })[] = [], lets: ReturnType<typeof contracts>['lets'] = [], ending = club.squad.filter((p) => { const c = s.contracts.get(p.id)!; return !c.next && !c.loan && c.ends <= `${s.world.year + 1}-06-30`; });
  for (const p of ending) {
    const f = keepForm(s, me, p.id, strong), age = ageAt(p, s.world.year); if (typeof f === 'string' || f.closed || f.offer?.brother) continue;
    if ((L.who === 'eleven' && ![...me.sheet.xi, ...me.sheet.bench].includes(p.id)) || (L.who === 'young' && age > MONEY_LIMITS.young)) continue;
    const shown = shownOf(p, x.players.get(p.id)!.memory) + dice(s, me, `keep/${p.id}/${s.world.year}`).normal(0, 1) * MONEY_LIMITS.off * (1 - q), at = placeIn(club, x, p, shown), short = club.squad.length - ending.length < MONEY_LIMITS.keeps;
    if (at.place === 2 && age > 21 && !short) { lets.push({ id: p.id, name: p.name, ends: f.ends, why: 'He is not good enough for a new one.' }); continue; }
    const clause = f.asksClause, wage = clause ? f.wantsWith : f.wantsWithout, may = endsFrom(s.today).slice(0, Math.min(L.years, age >= 32 ? 2 : age >= 29 ? 3 : 4)), ends = f.options.filter((e) => may.includes(e)).at(-1);
    if (!ends) continue;
    if (wage > L.wage) { lets.push({ id: p.id, name: p.name, ends: f.ends, why: `He wants ${cash(wage)} a month, more than you allow.` }); continue; }
    if (wage > f.room) { lets.push({ id: p.id, name: p.name, ends: f.ends, why: `He wants ${cash(wage)} a month, and we have too little left for wages.` }); continue; }
    sign.push({ act: { is: 'renew', player: p.id, wage, ends, clause }, name: p.name, years: may.indexOf(ends) + 1, v: shown + (f.offer ? 100 : 0) });
  }
  return { sign: sign.sort((a, b) => b.v - a.v || a.act.player - b.act.player), lets };
}

/* ---- loans ---- */
function spare(s: State, me: Seat): { id: number; name: string }[] {
  const { age } = limitsOf(s, me).lend, club = clubOf(s, me), x = seasonOf(s, me.club), q = goodAt(roomOf(s, me), 'head'), w = windowOn(s.today), room = Math.min(MONEY_LIMITS.lent - lentBy(s, me.club).length, club.squad.length - MONEY_LIMITS.stay) - me.lending.size;
  if (!w || !openNow(s) || room <= 0) return [];
  return club.squad.filter((p) => ageAt(p, s.world.year) <= age && !me.lending.has(p.id) && !me.listed.has(p.id) && ![...me.sheet.xi, ...me.sheet.bench].includes(p.id) && placeIn(club, x, p, shownOf(p, x.players.get(p.id)!.memory)).place > 0 && !noLending(s, me, manOf(s, p.id)!) && dice(s, me, `spare/${w.from}/${p.id}`).next() < MONEY_LIMITS.sees + (1 - MONEY_LIMITS.sees) * q)
    .sort((a, b) => x.players.get(a.id)!.apps - x.players.get(b.id)!.apps || String(b.born).localeCompare(String(a.born)) || a.id - b.id).slice(0, room).map((p) => ({ id: p.id, name: p.name }));
}

/* ---- buying ---- */
const hisOffer = (me: Seat, id: number): Offer | undefined => me.offers.find((o) => o.id === id);
/** What the scout has spent or promised in this window */
export function spentOf(s: State, me: Seat): number { const w = windowOn(s.today); return w ? (roomOf(s, me).buys ?? []).filter((b) => b.date >= w.from).reduce((n, b) => { const o = hisOffer(me, b.offer); return n + (o && (waits(o) || o.state === 'done') ? o.fee : 0); }, 0) : 0; }
export const hisOffers = (s: State, me: Seat): number[] => (roomOf(s, me).buys ?? []).map((b) => b.offer);
/** The man who helps most for the money, if the scout and the analyst both think that he helps. Nobody of a brother's. */
function find(s: State, me: Seat, strong: Strength): { act: Extract<MoneyAct, { is: 'buy' }>; name: string; pos: string; why: string }[] {
  const L = limitsOf(s, me).buy, club = clubOf(s, me), x: Season = seasonOf(s, me.club), purse = s.purses.get(me.club)!, aside = asideOf(me), money = Math.min(L.one, L.window - spentOf(s, me), purse.money - aside.money), wages = purse.wages - billOf(club, s.contracts) - aside.wages;
  if (!openNow(s) || money < 0 || allMen(s, me.club) + aside.men >= MONEY_LIMITS.squad || me.offers.some(waits)) return [];
  const places = new Set<string>(L.positions.length ? L.positions : slotsOf(me.sheet.base)), eyes = eyesOf(s, me), tried = new Set((roomOf(s, me).buys ?? []).filter((b) => daysBetween(b.date, s.today) < MONEY_LIMITS.again).map((b) => b.player));
  const men = [...s.seasons.flatMap((y) => [...y.clubs.values()]).filter((c) => !seatOf(s, c.id)).flatMap((c) => c.squad.map((p) => p.id)), ...s.free.keys()];
  const good = men.flatMap((id) => {
    const man = manOf(s, id)!, { p } = man; if (!places.has(p.position) || tried.has(id) || ageAt(p, s.world.year) > L.age) return [];
    const price = priceOf(s, man, false).price; if (price > money) return [];
    const two = thinks(s, me, man, eyes); if (!two.analyst) return [];
    const mean = (two.scout.level + two.analyst.level) / 2, { rival } = placeIn(club, x, p, mean), least = (rival ? shownOf(rival, x.players.get(rival.id)!.memory) : strong(me.club) - 4) + MONEY_LIMITS.helps;
    return two.scout.level < least || two.analyst.level < least ? [] : [{ man, price, rival, v: mean - least - (price / Math.max(1, purse.money)) * 6 }];
  }).sort((a, b) => b.v - a.v || a.man.p.id - b.man.p.id);
  const out: ReturnType<typeof find> = [];
  for (const { man, price, rival } of good) {
    if (out.length >= 3) break; if (closedFor(s, me, man)) continue;
    const mind = mindAt(s, me, man, strong); if (!mind.comes) continue;
    const t = clauseTerms(s, man, mind.wage), wage = t.asks ? t.with : t.without; if (wage > wages) continue;
    out.push({ act: { is: 'buy', player: man.p.id, fee: price, wage, ends: endsFrom(s.today)[ageAt(man.p, s.world.year) >= 30 ? 1 : 2]!, clause: t.asks }, name: man.p.name, pos: man.p.position, why: rival ? `Your analyst and I both think he is better than ${rival.name}.` : `You have no ${man.p.position}, and your analyst likes him too.` });
  }
  return out;
}
/** What became of the offers he made himself, once for each */
export function buysTold(s: State, me: Seat): boolean {
  let some = false;
  for (const b of roomOf(s, me).buys ?? []) { const o = hisOffer(me, b.offer); if (b.told || (o && waits(o))) continue; b.told = true; some = true; if (o) done(s, me, 'buy', 'scout', o.state === 'done' ? `${o.name} is ours${o.fee ? ` for ${cash(o.fee)}` : ''}.` : `${o.name} isn’t coming. ${o.text ?? ''}`.trim(), o.state === 'done' ? `player/${o.player}` : 'deals'); }
  return some;
}

/** Does it, through the manager's own doors. The limits are looked at once more, because an idea can be some days old. */
export function carryOut(s: State, me: Seat, a: MoneyAct, strong: Strength, own = false): string | Moved {
  const out = none(), r = roomOf(s, me), L = limitsOf(s, me);
  if (a.is === 'lend') { const wrong = lending(s, me, a.player, true); return wrong ?? out; }
  if (a.is === 'renew') { if (a.wage > L.renew.wage) return 'That is more than your limit'; const got = renew(s, me, a, strong); if (typeof got === 'string') return got; onto(out, got); return got.signed ? out : got.text; }
  if (a.fee > L.buy.one || spentOf(s, me) + a.fee > L.buy.window) return 'That is more than your limit';
  const got = offer(s, me, { player: a.player, fee: a.fee, wage: a.wage, ends: a.ends, clause: a.clause }, strong); if (typeof got === 'string') return got;
  if (got.made.pays || (got.made.club !== undefined && seatOf(s, got.made.club))) throw new Error('Staff never deal with a brother');
  r.buys = [...(r.buys ?? []), { offer: got.made.id, player: a.player, date: s.today, ...(!own && { told: true as const }) }].slice(-40); out.offers.push(got.made, ...(got.old ? [got.old] : [])); return out;
}
/** Mondays and the first day of a window, or when he hands a job over: contracts, loans, and a man to buy */
export function moneyDay(s: State, me: Seat, strong: Strength, only?: MoneyJob): Moved {
  const r = roomOf(s, me), out = none(), does = (job: MoneyJob) => (!only || only === job ? handOf(r, job) : 'me'), quiet = 'Say nothing, and it stays as it is.', w = windowOn(s.today), tillClose = (days: number) => { const d = later(s.today, days); return w && d > w.to ? w.to : d; };
  // in the first summer of a league there is not one number the analyst could go by
  const blank = ![...seasonOf(s, me.club).players.values()].some((o) => o.memory.seen > 0);
  const run = (a: MoneyAct): boolean => { const got = carryOut(s, me, a, strong, true); if (typeof got === 'string') return false; onto(out, got); return true; };
  const pays = does('renew'); if (pays !== 'me') {
    const c = contracts(s, me, strong);
    if (pays === 'he') { for (const { act, name } of c.sign.slice(0, MONEY_LIMITS.renews)) if (run(act)) { delete r.lets?.[act.player]; done(s, me, 'renew', 'assistant', `${name} signed until June ${act.ends.slice(0, 4)} for ${cash(act.wage)} a month.`, `player/${act.player}`); } }
    else if (c.sign[0]) { const { act, name } = c.sign[0]; bring(s, me, { until: later(s.today, 6), quiet, job: 'renew', by: 'assistant', short: `A contract for ${name}`, title: `Shall ${name} sign until June ${act.ends.slice(0, 4)}?`, text: `He would sign for ${cash(act.wage)} a month. Now he earns ${cash(s.contracts.get(act.player)!.wage)}.`, yes: 'He signs', act }, false, 7); }
    // from January on he says whom he lets go, while something can still be done about it
    if (s.today.slice(5) < '06-30' && c.lets.length) { const news = c.lets.filter((l) => r.lets?.[l.id] !== l.ends); for (const l of news.slice(0, 3)) { (r.lets ??= {})[l.id] = l.ends; done(s, me, 'renew', 'assistant', `${l.name} gets no new contract. ${l.why} It ends on 30 June.`, `player/${l.id}`); } }
  }
  const lends = does('lend'); if (lends !== 'me') {
    const men = spare(s, me);
    if (lends === 'he') { const on = men.filter((m) => run({ is: 'lend', player: m.id })); if (on.length) done(s, me, 'lend', 'head', `${on.map((m) => m.name).join(', ').replace(/, ([^,]*)$/, ' and $1')} may go on loan, to play more.`, 'deals'); }
    else if (men[0]) bring(s, me, { until: tillClose(6), quiet, job: 'lend', by: 'head', short: `A loan for ${men[0].name}`, title: `Shall we lend ${men[0].name} out?`, text: 'He hardly plays here. Clubs that need him can ask, and you still say yes or no.', yes: 'Put him on the list', act: { is: 'lend', player: men[0].id } }, false, 7);
  }
  const buys = does('buy'); if (buys !== 'me' && openNow(s)) for (const m of find(s, me, strong)) {
    if (buys === 'he') { if (!run(m.act)) continue; done(s, me, 'buy', 'scout', `I offered ${m.act.fee ? cash(m.act.fee) : 'a contract'} for ${m.name}, ${m.pos}. ${m.why}`, 'deals'); }
    else bring(s, me, { until: tillClose(6), quiet, job: 'buy', by: 'scout', short: `${m.name} could help`, title: m.act.fee ? `Shall we offer ${cash(m.act.fee)} for ${m.name}?` : `Shall we sign ${m.name}?`, text: `${m.why} ${m.pos}, ${ageAt(manOf(s, m.act.player)!.p, s.world.year)} years old. He would earn ${cash(m.act.wage)} a month.`, yes: 'Make the offer', act: m.act }, false, 7);
    break;
  }
  if (buys !== 'me' && blank && openNow(s) && !(r.did ?? []).some((d) => d.job === 'buy')) done(s, me, 'buy', 'scout', 'I buy nobody before the first matches. Your analyst has no numbers yet, and I want his opinion too.');
  if (only === 'offers' || only === 'lend') onto(out, answerOffers(s, me));
  return out;
}
export const moneyDue = (date: string): boolean => isMonday(date) || windowOn(date)?.from === date;
export function moneyView(s: State, me: Seat): JobsPage['money'] {
  const r = roomOf(s, me), w = windowOn(s.today);
  return { jobs: MONEY_JOBS.map((job) => ({ job, hand: handOf(r, job), who: personAt(s, me, TASKS[job].who[0]!).name })), limits: limitsOf(s, me), ...(w && { spent: spentOf(s, me) }), men: clubOf(s, me).squad.map((p) => ({ id: p.id, name: p.name, position: p.position })).sort((a, b) => POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position) || a.id - b.id) };
}
