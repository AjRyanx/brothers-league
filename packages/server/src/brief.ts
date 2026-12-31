/** The brief: a manager says where he wants a man, and his scout brings five who suit how the team plays. Plan: Recruitment Clarity (v2), step 1. */
import { ageAt, billOf, daysBetween, himself, likesKind, partnerIn, shownOf, slotsOf, windowOn, type RoleId } from '@bl/engine';
import { createRng, type Player, type Position } from '@bl/shared';
import { FIGURES } from '@bl/engine';
import { waits, asideOf, manOf, type Man, mindAt, priceOf, seasonOf, type Strength } from './buying.ts';
import type { BriefAsk, BriefMan, BriefView, Judged } from './protocol.ts';
import { eyesOf, forLater, habits, judgeOf, looksIn, ownLevel, staffOn, viewOn, weeksOn } from './staff.ts';
import { numbersFor, type Tip, type Seat, type State } from './store.ts';
import type { Db } from './db.ts';
import { SCOUT_FOLLOWS } from './recruit.ts';

const MOST = 3, FIVE = 5, /** a list is made anew after so many days */ FRESH = 7;
const DEFAULT: BriefAsk[] = [{ at: 'weak1' }, { at: 'weak2' }, { at: 'weak3' }];
// Window focus: when briefs are partially set, remaining positions filled with weakest
// to always total MOST. Positions from base formation only.
const RUNG = { star: 0, starter: 1, squad: 2, backup: 3, not: 4 } as const;

export function briefFor(s: State, me: Seat, strong: Strength, change?: BriefAsk[], db?: Db, track = true): BriefView {
  const x = seasonOf(s, me.club), club = x.clubs.get(me.club)!, slots = slotsOf(me.sheet.base), eyes = eyesOf(s, me);
  const eleven = elevenOf(s, me);
  const level = (id: number): number => { const m = manOf(s, id)!; return ownLevel(s, me, m, shownOf(m.p, m.own.memory), eyes).ovr; };
  const weakest = [...new Set([...eleven].sort((a, b) => level(a.q.id) - level(b.q.id)).map((e) => e.at))].slice(0, MOST), positions = [...new Set(slots)];
  const purse = s.purses.get(me.club)!, aside = asideOf(me), money = purse.money - aside.money, room = purse.wages - billOf(club, s.contracts) - aside.wages;

  const had = s.settings.briefs?.[me.id] ?? [];
  const num = (v: unknown): number | undefined => (Number(v) > 0 ? Number(v) : undefined);
  const asked: BriefAsk[] = (() => {
    let src = change ?? (had.length ? had : DEFAULT);
    // ensure exactly MOST positions: fill with weakest if fewer than MOST
    while (src.length < MOST) {
      const i = src.length;
      src.push({ at: `weak${i + 1}` });
    }
    return src.slice(0, MOST).map((b) => {
      const at = /^(weak[123]|any)$/.test(String(b.at)) || positions.includes(b.at as Position) ? String(b.at) : 'weak1', price = num(b.price), wage = num(b.wage), age = num(b.age);
      return { at, ...(price && { price }), ...(wage && { wage }), ...(age && { age }), ...((b.where === 'home' || b.where === 'abroad') && { where: b.where }) };
    });
  })();

  const men: Man[] = [...x.clubs.values(), ...s.seasons.filter((q) => q !== x).flatMap((q) => [...q.clubs.values()])].filter((c) => c.id !== me.club).flatMap((c) => c.squad.map((p) => manOf(s, p.id)!)).concat([...s.free.values()])
    .filter((m) => s.contracts.get(m.p.id)?.loan?.from !== me.club);
  const sense = judgeOf(s, me, 'scout'), taken = new Set<number>(), analystTaken = new Set<number>();
  const suits = fitter(s, me, eleven);
  const made = asked.map((b, i) => {
    const old = had[i], same = old && old.at === b.at && old.price === b.price && old.wage === b.wage && old.age === b.age && old.where === b.where && (Date.parse(s.today) - Date.parse(old.made)) / 864e5 < FRESH;
    const places: Position[] = b.at === 'any' ? positions : positions.includes(b.at as Position) ? [b.at as Position] : [weakest[Number(b.at.slice(4)) - 1] ?? weakest[0]!];
    // The selectors say “Any” when no explicit limit is set. Do not quietly
    // turn that into the club's remaining transfer or wage budget: it makes
    // the scout report claim candidates exceed a limit the manager never set.
    const most = b.price ?? Number.POSITIVE_INFINITY, pay = b.wage ?? Number.POSITIVE_INFINITY;
    const fits = (m: Man): Position | undefined => places.find((at) => m.p.position === at) ?? places.find((at) => (m.p.learned[at] ?? 0) >= 0.9);
    let dear = 0;
    const all = men.flatMap((m) => {
      const at = fits(m), age = ageAt(m.p, s.world.year); if (!at || taken.has(m.p.id) || (b.age && age > b.age) || (b.where && (b.where === 'abroad') !== !!m.abroad)) return [];
      const view = viewOn(s, me, m, eyes), later = b.where === 'abroad' && forLater(view, age); if (RUNG[view.step] > 1 && !later) return [];
      const fit = suits(m, at); if (fit.v < 0) return [];
      const price = priceOf(s, m, false); if (price.price > most || price.wants > pay) { dear++; return []; }
      return [{ m, at, age, price, fit, later, score: (later ? 0.5 - RUNG[view.could!] : 1 - RUNG[view.step]) * 3 + fit.v * 2 + view.sure * 0.5 - (price.price / Math.max(1, most)) - price.wants / Math.max(1, pay) }];
    }).sort((a, c) => c.score - a.score || a.m.p.id - c.m.p.id);
    const observed = all.filter((q) => habits(s, me, q.m, eyes) || q.later);
    const comes = (m: Man) => mindAt(s, me, m, strong).comes;
    let picked: typeof all;
    if (same) picked = old.men.flatMap((id) => observed.filter((q) => q.m.p.id === id));
    else {
      // five to choose between: the best two, then the cheapest and the youngest worth having, then the next best
      const willing = observed.slice(0, 60).filter((q) => comes(q.m)), cheap = [...willing].sort((a, c) => a.price.price - c.price.price), young = b.where === 'abroad' ? willing.filter((q) => q.later) : [...willing].sort((a, c) => a.age - c.age);
      const some = new Set<(typeof all)[number]>(willing.slice(0, 2));
      for (const list of b.where === 'abroad' ? [young, young, cheap] : [cheap, young]) { const q = list.find((q) => !some.has(q)); if (q) some.add(q); }
      for (const q of willing) { if (some.size >= FIVE) break; some.add(q); }
      picked = [...some].sort((a, c) => c.score - a.score);
    }
    for (const q of picked) taken.add(q.m.p.id);
    const analystPicked = db ? men.flatMap((m) => {
      const at = fits(m), age = ageAt(m.p, s.world.year); if (!at || analystTaken.has(m.p.id) || (b.age && age > b.age) || (b.where && (b.where === 'abroad') !== !!m.abroad)) return [];
      const price = priceOf(s, m, false); if (price.price > most || price.wants > pay || m.abroad) return [];
      const numbers = numbersFor(db, m.p.id, { team: true }); if (!numbers) return [];
      const opinions = staffOn(s, me, m, numbers, (id) => FIGURES.find((q) => q.id === id)?.name ?? id, eyes); if (!opinions.analyst) return [];
      const view = viewOn(s, me, m, eyes), fit = suits(m, at);
      return [{ m, at, age, price, numbers, analyst: opinions.analyst, scout: opinions.scout, scoutWatched: habits(s, me, m, eyes), view, fit }];
    }).sort((a, c) => RUNG[a.analyst.step] - RUNG[c.analyst.step] || c.analyst.sure - a.analyst.sure || c.numbers.matches - a.numbers.matches || a.m.p.id - c.m.p.id).slice(0, FIVE) : [];
    for (const q of analystPicked) analystTaken.add(q.m.p.id);
    // behind the five stands the analyst's long list: the quicker the scout, the longer
    const long = all.filter((q) => !observed.includes(q)).slice(0, 10 + Math.round(10 * sense.attrs!.speed!));
    return { b, picked, analystPicked, long, dear };
  });

  // Only the scout list can update knowledge or assignments. Analyst reads are observational.
  if (track) {
    const looked = ((s.settings.looked ??= {})[me.id] ??= []); for (const q of made.flatMap((r) => r.picked)) if (!looked.includes(q.m.p.id)) looked.push(q.m.p.id);
    (s.settings.briefs ??= {})[me.id] = made.map(({ b, picked, long }, i) => ({ ...b, long: long.map((q) => q.m.p.id), made: had[i] && had[i].at === b.at && had[i].men.join() === picked.map((q) => q.m.p.id).join() ? had[i].made : s.today, men: picked.map((q) => q.m.p.id) }));
  }
  const scoutLists = made.map((r) => [...r.picked, ...r.long].map((q) => q.m.p.id));
  if (!windowOn(s.today)) {
    const broad = positions.map((at) => men.filter((m) => m.p.position === at || (m.p.learned[at] ?? 0) >= 0.9).sort((a, b) => a.p.id - b.p.id).map((m) => m.p.id));
    scoutLists.push(...broad);
  }
  if (track) watch(s, me, scoutLists);
  const watching = new Set((s.settings.watching?.[me.id] ?? []).map((f) => f.player)), after = eyesOf(s, me), followed = new Set((s.settings.follows?.[me.id] ?? []).map((f) => f.player)), starred = new Set(s.settings.shortlisted?.[me.id] ?? []), userWatched = new Set(s.settings.userWatched?.[me.id] ?? []);
  return { positions, weakest, room, places: Math.max(0, SCOUT_FOLLOWS - new Set([...followed, ...watching]).size), userPlaces: Math.max(0, 5 - userWatched.size), briefs: made.map(({ b, picked, analystPicked, long, dear }) => ({ ...b, dear, heard: long.map(({ m, age, price }) => ({ id: m.p.id, name: m.p.name, position: m.p.position, age, price: price.price })), ...(!picked.length && { rationale: dear ? `${dear} players fit, but their price or wage is over this brief's limit.` : long.length ? `The scout has heard of ${long.length} possible players, but has not watched them enough to recommend them yet.` : 'The scout found no available players who fit this position, age, and affordability brief.' }), analystMen: analystPicked.map(({ m, age, price, numbers, analyst, scout, scoutWatched, fit }): BriefMan => ({ id: m.p.id, name: m.p.name, position: m.p.position, age, ...(m.club && { club: m.club.id }), view: { tier: analyst.tier, step: analyst.step, sure: analyst.sure }, scout, scoutWatched, analyst, numbers: { year: numbers.year, division: numbers.division, matches: numbers.matches, figures: numbers.figures.map((f) => ({ id: f.id, rank: f.rank, of: f.of, above: f.above })) }, price: price.price, wants: price.wants, suits: fit.v >= 0.4 ? 'yes' : 'partly', why: '', risk: '', followed: followed.has(m.p.id), starred: starred.has(m.p.id), userWatched: userWatched.has(m.p.id), stage: habits(s, me, m, after) ? 'known' : 'watched', watching: watching.has(m.p.id) })), men: picked.map(({ m, at, age, price, fit }): BriefMan => {
    const view = viewOn(s, me, m, after), { why, risk } = advice(s, me, m, view, fit, room, after, b.where === 'abroad');
    const stats = db && !m.abroad ? numbersFor(db, m.p.id, { team: true }) : null, opinions = staffOn(s, me, m, stats, (id) => FIGURES.find((q) => q.id === id)?.name ?? id, after);
    return { id: m.p.id, name: m.p.name, position: m.p.position, age, ...(m.club && { club: m.club.id }), ...(m.abroad && { abroad: m.abroad.country }), view, scout: opinions.scout, scoutWatched: habits(s, me, m, after), ...(opinions.analyst && { analyst: opinions.analyst }), ...(stats && { numbers: { year: stats.year, division: stats.division, matches: stats.matches, figures: stats.figures.map((f) => ({ id: f.id, rank: f.rank, of: f.of, above: f.above })) } }), price: price.price, wants: price.wants, suits: fit.v >= 0.4 ? 'yes' : 'partly', why, risk, followed: followed.has(m.p.id), starred: starred.has(m.p.id), userWatched: userWatched.has(m.p.id), stage: habits(s, me, m, after) ? 'known' : 'watched', watching: watching.has(m.p.id) };
  }) })) };
}

/** The scout's week: the places you don't use yourself he fills from his lists, the five of each brief first. Once he knows a man he moves on. */
function watch(s: State, me: Seat, lists: number[][]): void {
  const told = new Set([...(s.settings.follows?.[me.id] ?? []).map((f) => f.player), ...(s.settings.userWatched?.[me.id] ?? [])]), had = s.settings.watching?.[me.id] ?? [], seen = ((s.settings.watched ??= {})[me.id] ??= {});
  // the best of each brief in turn
  const order = Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => (l[i] === undefined ? [] : [l[i]]))).flat();
  const known = (id: number) => weeksOn(s, me, id) >= 3, room = Math.max(0, SCOUT_FOLLOWS - told.size);
  const stay = had.filter((f) => order.includes(f.player) && !told.has(f.player) && !known(f.player)).slice(0, room);
  // what he has seen of a man he leaves stays with him
  for (const f of had) if (!stay.includes(f)) { const n = looksIn(s, me, daysBetween(f.since, s.today)); if (n) seen[f.player] = (seen[f.player] ?? 0) + n; }
  s.settings.watching ??= {}; s.settings.watching[me.id] = stay;
  for (const id of order) if (stay.length < room && !told.has(id) && !known(id) && !stay.some((f) => f.player === id)) stay.push({ player: id, since: s.today });
}

type Slot = { q: Player; at: Position; role: RoleId | undefined };
/** His eleven, each in his place of the base formation */
function elevenOf(s: State, me: Seat): Slot[] {
  const club = seasonOf(s, me.club).clubs.get(me.club)!, slots = slotsOf(me.sheet.base);
  return me.sheet.xi.flatMap((id, i) => { const q = club.squad.find((z) => z.id === id); return q ? [{ q, at: slots[i]!, role: me.sheet.rolesIn[i] }] : []; });
}
/** How a man would suit in a place, as the scout sees it: his way of playing, the men beside him and the role there */
function fitter(s: State, me: Seat, eleven: Slot[]) {
  const sense = judgeOf(s, me, 'scout');
  return (m: Man, at: Position) => {
    const e = eleven.find((q) => q.at === at), as = { ...m.p, position: at }, mate = partnerIn(as, eleven.filter((q) => q !== e).map((q) => ({ ...q.q, position: q.at })));
    const own = !!e?.role && himself(at, m.p.style, e.role), v = likesKind(me.sheet.style, as) + (mate?.v ?? 0) * 0.5 + (own ? 0.5 : 0) + createRng(`suits/${sense.key}/${m.p.id}`).normal(0, 1) * 0.6 * (1 - sense.attrs!.sense!);
    return { v, own, mate, e };
  };
}
/** One reason for him and one against */
function advice(s: State, me: Seat, m: Man, view: Judged, fit: ReturnType<ReturnType<typeof fitter>>, room: number, eyes: ReturnType<typeof eyesOf>, /** the list says already that nobody has numbers from abroad */ told = false): { why: string; risk: string } {
  const age = ageAt(m.p, s.world.year), wants = priceOf(s, m, false).wants, rival = fit.e?.q.name, two = staffOn(s, me, m, undefined, undefined, eyes);
  const rung = RUNG[view.step], first = forLater(view, age) ? `${rival ? `Behind ${rival} for now` : 'Not ready yet'}, but he could become ${view.could === 'star' ? 'one of your best' : 'a starter here'}.` : rung < 2 ? (rival ? `Better than ${rival}, I think.` : 'You have nobody there yet.') : rival ? `Not as good as ${rival}.` : 'Not good enough for your team.';
  const why = first + (fit.own ? ' He is most himself in the role you have there.' : fit.mate && fit.mate.v > 0 ? ` With ${fit.mate.man.name}: ${fit.mate.why}.` : '');
  const risk = two.analyst && Math.abs(RUNG[two.analyst.step] - RUNG[two.scout.step]) > 1 ? 'Your analyst and your scout disagree about him.' : wants > room ? 'He wants more wages than you have left.' : age >= 31 ? `At ${age} he has not long left.` : m.abroad && !told && view.sure < 2 ? 'Nobody has numbers on him. You only have my word.' : m.x?.division === 2 && seasonOf(s, me.club).division === 1 ? 'He has only played in Division 2.' : wants > room * 0.75 ? 'His wage takes most of what you have left.' : view.sure === 0 ? 'I am not sure about him yet.' : age <= 21 ? 'He is young, and may need time.' : 'I see no big risk.';
  return { why, risk };
}
/** The same two lines for his card, in the place he would take */
export function adviceOf(s: State, me: Seat, m: Man): { why: string; risk: string } {
  const eleven = elevenOf(s, me), used = slotsOf(me.sheet.base), at = used.includes(m.p.position) ? m.p.position : used.find((q) => (m.p.learned[q] ?? 0) >= 0.9) ?? m.p.position, eyes = eyesOf(s, me);
  const club = seasonOf(s, me.club).clubs.get(me.club)!, aside = asideOf(me), room = s.purses.get(me.club)!.wages - billOf(club, s.contracts) - aside.wages;
  return advice(s, me, m, viewOn(s, me, m, eyes), fitter(s, me, eleven)(m, at), room, eyes);
}

/** The Monday names: the best man on each brief whom he has not named lately. There is one list of names in the game, this one. */
export function names(s: State, me: Seat, date: string, strong: Strength, cost = { fee: 0, wage: 0 }): Tip[] {
  const view = briefFor(s, me, strong), taken = new Set(me.tips.filter((t) => daysBetween(t.date, date) < 60).map((t) => t.player));
  for (const o of me.offers) if (waits(o)) taken.add(o.player);
  const out: Tip[] = [];
  for (const q of view.briefs) {
    const m = q.men.find((x) => x.view.verdict !== 3 && !taken.has(x.id));
    if (m) { taken.add(m.id); out.push({ date, player: m.id, why: m.why }); } else cost.fee += q.dear;
  }
  // in the order a save gives them back
  return out.sort((a, b) => a.player - b.player);
}

/** The analyst brings one data-backed name from each brief during a window. This never enters scout follow or watch lists. */
export function analystNames(s: State, me: Seat, date: string, strong: Strength, db: Db): Tip[] {
  const view = briefFor(s, me, strong, undefined, db, false), recent = new Set((s.settings.analystTips?.[me.id] ?? []).filter((t) => daysBetween(t.date, date) < 60).map((t) => t.player)), out: Tip[] = [];
  for (const q of view.briefs) {
    const m = q.analystMen.find((x) => !recent.has(x.id));
    if (m) { recent.add(m.id); out.push({ date, player: m.id, why: `The numbers say ${m.analyst!.step.toLowerCase()} for ${m.position}.` }); }
  }
  return out;
}
