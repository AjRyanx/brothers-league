/** The youth squad of a manager's club: the class of each July, the two halves of a year's growth, decision day, and the boys who move up. The rules are in engine/src/world/youth.ts. Kept in `settings.youth` by seat, and sent to its own manager only. Plan: Youth Academy (v1), step 1. */
import { ageAt, ASKS, type BoyKind, type Boy, classSize, type Club, couldBe, couldPlay, dueOf, type Focus, focusesFor, freshSeason, grown, hostFor, intake, judged, left, LOOK, type LookIn, moveMan, PATH, paceOf, placeLevel, playsAt, shirtFor, stepUp, switched, TRAINING, wageFor, windowOn, WORKS, YOUTH, youthWage, acceptsApproach, approachCompensation, approachChance, APPROACH, type YouthApproach } from '@bl/engine';
import { makeLook } from '@bl/art';
import { createRng, type Player, type Position, UNIT_OF } from '@bl/shared';
import { type Letter, seasonOf } from './buying.ts';
import { holder, roomOf, worthOf } from './people.ts';
import { bring, done, handOf } from './jobs.ts';
import type { YouthView } from './protocol.ts';
import type { Deal, Seat, State } from './store.ts';
import { trainedBy } from './training.ts';
import { worksOf } from './works.ts';

/** `made`: the year of the latest July class. `mid`: the season whose January growth is done. `where` and `kind`: what is asked of the Head of Youth; `jan`: where he was looking on 1 January, which is as far as July's class can come from. `sent`: the loan window he has spoken in. */
export interface Youth { boys: Boy[]; made: number; mid?: number; where?: LookIn; kind?: BoyKind; jan?: LookIn; sent?: string; approaches?: YouthApproach[]; approached?: { year: number; clubs: number[] } }

const clubOf = (s: State, me: Seat) => seasonOf(s, me.club).clubs.get(me.club)!;
const coachOf = (s: State, me: Seat): number => worthOf(roomOf(s, me), 'youth'), headOf = (s: State, me: Seat): number => worthOf(roomOf(s, me), 'head');
/** What one of the two thinks of a boy. Each makes his own mistake, and a new man in the post makes another. */
const view = (s: State, me: Seat, b: Boy, job: 'head' | 'youth') => judged(s.world.seed, b, s.world.year, worthOf(roomOf(s, me), job), `${job}/${holder(roomOf(s, me), job)?.name ?? ''}`);
/** What the Head of Youth would do with a boy who has to be decided about */
const would = (s: State, me: Seat, b: Boy) => left(s.world.seed, b, s.world.year, headOf(s, me), clubOf(s, me), `head/${holder(roomOf(s, me), 'head')?.name ?? ''}`);
/** Ids of their own: by year and seat. The first squad of a league begins at 60, a July class at 0. */
const idFrom = (s: State, me: Seat): number => 600_000 + (s.world.year - 2026) * 1000 + me.id * 100;
const namesOf = (s: State, me: Seat, boys: readonly Boy[]): Set<string> => new Set([...clubOf(s, me).squad.map((p) => p.name), ...boys.map((b) => b.p.name)]);
export const youthOf = (s: State, me: Seat): Youth => s.settings.youth![me.id]!;
export const youthSquad = (s: Pick<State, 'settings'>, seat: number): readonly Boy[] => s.settings.youth?.[seat]?.boys ?? [];
const lookCost = (s: State, me: Seat, where: LookIn): number => Math.round((LOOK[where].cost * (seasonOf(s, me.club).division === 1 ? 1 : WORKS.second)) / 1000) * 1000;
const afterDays = (date: string, days: number): string => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
/** What the boys with a contract cost in a month, and looking further than your own area. Who borrows a boy pays half. */
export const youthMonth = (s: State, me: Seat): number => Math.round((youthSquad(s, me.id).reduce((n, b) => n + (b.pro ? (b.loan ? 0.5 : 1) : 0), 0) * youthWage(seasonOf(s, me.club).division) + lookCost(s, me, s.settings.youth?.[me.id]?.where ?? 'area')) / 12);

/* ---- his path: a mentor, a loan ---- */
const mentorOf = (s: State, me: Seat, b: Boy): Player | undefined => (b.mentor === undefined ? undefined : clubOf(s, me).squad.find((p) => p.id === b.mentor));
const clubNo = (s: State, id: number): Club => seasonOf(s, id).clubs.get(id)!;
/** Who would borrow him: a club no brother runs */
const hostsFor = (s: State, b: Boy): Club | undefined => { const ours = new Set(s.seats.map((q) => q.club)); return hostFor(b, s.seasons.flatMap((x) => [...x.clubs.values()]).filter((c) => !ours.has(c.id))); };
const host = (s: State, b: Boy): { club: string; plays: boolean } | undefined => { const c = b.loan !== undefined ? clubNo(s, b.loan) : hostsFor(s, b); return c && { club: s.world.clubs.find((q) => q.id === c.id)!.name, plays: playsAt(b, c) }; };
const paced = (s: State, me: Seat, b: Boy): number => paceOf(b, s.world.year, mentorOf(s, me, b), b.loan === undefined ? undefined : clubNo(s, b.loan));
const coachLift = (s: State, me: Seat): number => (coachOf(s, me) - 0.5) * TRAINING.youth;

/** A squad for every manager who has none: a new league, or a save from before there were any. Gives whether it made one. */
export function ensureYouth(s: State): boolean {
  let made = false;
  for (const me of s.seats) if (!s.settings.youth?.[me.id]) {
    const boys = intake(s.world.seed, `first/${me.id}`, clubOf(s, me), s.world.year, idFrom(s, me) + 60, 14, [15, 16, 16, 17, 18], worksOf(s, me.id).academy, coachLift(s, me), namesOf(s, me, []));
    (s.settings.youth ??= {})[me.id] = { boys, made: s.world.year }; made = true;
  }
  return made;
}

const said = (n: readonly string[]): string => n.join(', ').replace(/, ([^,]*)$/, ' and $1');
/** 1 January: half a year of growth, and what the youth coach saw. 1 May: what has to be decided. Gives the letters, and whether anything changed. */
export function youthDay(s: State, date: string): { letters: Letter[]; changed: boolean; resolved: { owner: number; other?: number; club?: string; name: string; went: boolean; fee: number; deal?: Deal }[] } {
  const letters: Letter[] = [], resolved: { owner: number; other?: number; club?: string; name: string; went: boolean; fee: number; deal?: Deal }[] = []; let changed = false;
  for (const me of s.seats) for (const approach of [...(youthOf(s, me).approaches ?? [])].filter((q) => q.until < date)) {
    const name = youthOf(s, me).boys.find((b) => b.p.id === approach.boy)?.p.name ?? 'The boy', result = youthAnswer(s, me, approach.id, 'decide');
    if (!result.wrong) { resolved.push({ owner: me.id, ...(result.from !== undefined && { other: result.from }), ...(result.club && { club: result.club }), name, went: !!result.went, fee: result.fee ?? 0, ...(result.deal && { deal: result.deal }) }); changed = true; }
  }
  if (date.endsWith('-01-01')) for (const me of s.seats) {
    const y = youthOf(s, me); if (y.mid === s.world.year) continue;
    const trained = trainedBy(s, me), level = worksOf(s, me.id).academy, rose: { name: string; by: number }[] = [];
    y.boys = y.boys.map((b) => { const q = grown(s.world.seed, b, s.world.year, 1, level, trained, paced(s, me, b)); rose.push({ name: b.p.name, by: q.p.ability - b.p.ability }); return q; });
    y.jan = y.where ?? 'area';
    const lost = y.boys.filter((b) => b.homesick).map((b) => b.p.name), bench = y.boys.filter((b) => b.loan !== undefined && !playsAt(b, clubNo(s, b.loan))).map((b) => b.p.name);
    y.mid = s.world.year; changed = true;
    if (!rose.length) continue;
    rose.sort((a, b) => b.by - a.by);
    const best = rose.slice(0, 3).filter((q) => q.by >= 1).map((q) => q.name), still = rose.filter((q) => q.by < 0.3).length;
    letters.push({ to: me.id, subject: 'The youngsters, half way through', body: `${best.length ? `${said(best)} ${best.length === 1 ? 'has' : 'have'} come on most.` : 'Nobody has jumped forward.'}${still ? ` ${still === 1 ? 'One boy has' : `${still} boys have`} hardly moved.` : ''}${lost.length ? ` ${said(lost)} still ${lost.length === 1 ? 'hasn’t' : 'haven’t'} settled here.` : ''}${bench.length ? ` ${said(bench)} ${bench.length === 1 ? 'is' : 'are'} not getting a game on loan.` : ''}`, link: 'academy' });
  }
  if (date.endsWith('-05-01')) for (const me of s.seats) {
    const due = youthOf(s, me).boys.filter((b) => dueOf(b, s.world.year));
    if (due.length && handOf(roomOf(s, me), 'contracts') !== 'he') letters.push({ to: me.id, subject: 'Decision day in the academy', body: `Before July you decide about ${said(due.map((b) => b.p.name))}: a contract, the first team or release. If you say nothing, I decide by what I think of them.`, link: 'academy' });
    const y = youthOf(s, me), clubs = s.seasons.flatMap((x) => [...x.clubs.values()]).filter((c) => !s.seats.some((q) => q.club === c.id) && clubSize(c) > clubSize(clubOf(s, me))).sort((a, b) => clubSize(b) - clubSize(a));
    if (!y.approaches?.length) for (const c of clubs) {
      const key = `youth-arrival/${s.world.seed}/${s.world.year}/${me.id}/${c.id}`;
      if (createRng(key).next() >= APPROACH.arrival) continue;
      const boy = y.boys.filter((b) => !b.pro && ageAt(b.p, s.world.year) >= YOUTH.sign && approachChance(b, s.world.year, clubSize(clubOf(s, me)), clubSize(c)) > 0.2).sort((a, b) => b.p.ability - a.p.ability || a.p.id - b.p.id)[0];
      if (!boy) continue;
      y.approaches = [...(y.approaches ?? []), { id: `${s.world.year}/computer/${c.id}/${boy.p.id}`, boy: boy.p.id, from: c.id, year: s.world.year, until: afterDays(date, 14) }];
      letters.push({ to: me.id, subject: `${boy.p.name} has an approach`, body: `${c.name} wants to speak to ${boy.p.name}. Decide what to promise in the Academy.`, link: 'academy' }); break;
    }
  }
  return { letters, changed, resolved };
}

/** Into the first team, with a contract of three years and more */
function moveUp(s: State, me: Seat, boy: Boy): Deal {
  const club = clubOf(s, me), p: Player = { ...boy.p, number: shirtFor(club, 0) }, age = ageAt(p, s.world.year), own = freshSeason();
  s.looks.set(p.id, lookOf(s, p));
  const q = moveMan(s.world, s.seasons, { p, own }, me.club);
  s.contracts.set(q.id, { wage: wageFor(q.ability, age), ends: `${s.world.year + 3}-06-30` });
  youthOf(s, me).boys = youthOf(s, me).boys.filter((b) => b !== boy);
  const r = roomOf(s, me); r.ups = [...(r.ups ?? []), s.today].slice(-60);
  return { p: q, own, to: me.club, fee: 0, date: s.today };
}
/** A released, ready boy can join a computer club that has room. The others leave the game. */
function signReleased(s: State, me: Seat, boy: Boy): Deal | undefined {
  if (ageAt(boy.p, s.world.year) < YOUTH.sign) return undefined;
  const managed = new Set(s.seats.map((q) => q.club)), clubs = s.seasons.flatMap((x) => [...x.clubs.values()]).filter((c) => !managed.has(c.id) && c.squad.length < 27 && boy.p.ability >= placeLevel(c) - 3).sort((a, b) => Math.abs(placeLevel(a) - boy.p.ability) - Math.abs(placeLevel(b) - boy.p.ability) || a.id - b.id), c = clubs[0];
  if (!c) return undefined;
  const p: Player = { ...boy.p, number: shirtFor(c, 0) }, own = freshSeason(), q = moveMan(s.world, s.seasons, { p, own }, c.id);
  s.contracts.set(q.id, { wage: wageFor(q.ability, ageAt(q, s.world.year)), ends: `${s.world.year + 3}-06-30` });
  s.looks.set(q.id, lookOf(s, q));
  return { p: q, own, from: me.club, to: c.id, fee: 0, date: s.today };
}
const lookOf = (s: State, p: Player) => makeLook(`${s.world.seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, s.world.year), 'm', p.attributes.strength);

const canLoan = (s: State, b: Boy): string | undefined => (b.loan !== undefined ? 'He is on loan already' : !b.pro ? 'He needs a contract first' : ageAt(b.p, s.world.year) < YOUTH.sign ? `He can be lent at ${YOUTH.sign}` : !windowOn(s.today) ? 'Loans are made in July, August and January' : !hostsFor(s, b) ? 'Nobody wants him' : undefined);
function lendBoy(s: State, me: Seat, b: Boy): void { b.loan = hostsFor(s, b)!.id; delete b.mentor; }

/** What he works on, where he plays and who looks after him */
export function youthPath(s: State, me: Seat, id: number, a: { focus?: unknown; position?: unknown; mentor?: unknown }): string | undefined {
  const y = youthOf(s, me), i = y.boys.findIndex((b) => b.p.id === id), boy = y.boys[i]; if (!boy) return 'He isn’t in your academy';
  if (a.focus !== undefined) { if (!focusesFor(boy.p).includes(a.focus as Focus)) return 'Nobody trains that'; boy.focus = a.focus as Focus; }
  if (a.mentor !== undefined) {
    if (a.mentor === null) delete boy.mentor;
    else { if (!mentorsFor(s, me, boy).some((p) => p.id === a.mentor)) return 'He can’t look after him'; boy.mentor = a.mentor as number; }
  }
  if (a.position !== undefined) { if (!couldPlay(boy.p).includes(a.position as Position)) return 'He can’t be turned into that'; y.boys[i] = switched(boy, a.position as Position, s.world.year); }
  return undefined;
}
/** Men old enough to look after him who have nobody else to look after */
const mentorsFor = (s: State, me: Seat, b: Boy): Player[] => clubOf(s, me).squad.filter((p) => ageAt(p, s.world.year) >= PATH.mentor && !youthOf(s, me).boys.some((q) => q !== b && q.mentor === p.id)).sort((x, y) => Number(UNIT_OF[y.position] === UNIT_OF[b.p.position]) - Number(UNIT_OF[x.position] === UNIT_OF[b.p.position]));
export function youthLook(s: State, me: Seat, a: { where?: unknown; kind?: unknown }): string | undefined {
  const y = youthOf(s, me);
  if (a.where !== undefined) { if (!Object.hasOwn(LOOK, a.where as string)) return 'Nobody can look there'; y.where = a.where as LookIn; }
  if (a.kind !== undefined) { if (!Object.hasOwn(ASKS, a.kind as string)) return 'Nobody can look for that'; y.kind = a.kind as BoyKind; }
  return undefined;
}

/** What the manager does with one of his boys. `moved`: he went into the first team, and has to be saved. */
export function youthAct(s: State, me: Seat, id: number, what: 'sign' | 'up' | 'release' | 'loan' | 'back'): { wrong?: string; moved?: Deal } {
  const y = youthOf(s, me), boy = y.boys.find((b) => b.p.id === id); if (!boy) return { wrong: 'He isn’t in your academy' };
  const age = ageAt(boy.p, s.world.year);
  if (what === 'sign') { if (boy.pro) return { wrong: 'He has a contract already' }; if (age < YOUTH.sign) return { wrong: `He can sign at ${YOUTH.sign}` }; boy.pro = true; return {}; }
  if (what === 'up') { if (boy.loan !== undefined) return { wrong: 'Call him back first' }; if (age < YOUTH.up) return { wrong: `He can play for the first team at ${YOUTH.up}` }; return { moved: moveUp(s, me, boy) }; }
  if (what === 'loan') { const wrong = canLoan(s, boy); if (wrong) return { wrong }; lendBoy(s, me, boy); return {}; }
  if (what === 'back') { if (boy.loan === undefined) return { wrong: 'He is here already' }; delete boy.loan; return {}; }
  if (what !== 'release') return { wrong: 'That can’t be done' };
  if (boy.loan !== undefined) return { wrong: 'Call him back first' };
  y.boys = y.boys.filter((b) => b !== boy);
  return { moved: signReleased(s, me, boy) };
}

/** Before the summer turns: the second half of the year's growth, and what nobody decided */
export function youthEnd(s: State, me: Seat): { letters: Letter[]; moved: Deal[] } {
  const y = youthOf(s, me), trained = trainedBy(s, me), level = worksOf(s, me.id).academy, moved: Deal[] = [], signed: string[] = [], up: string[] = [], gone: string[] = [];
  const back = y.boys.filter((b) => b.loan !== undefined).map((b) => b.p.name);
  y.boys = y.boys.map((b) => { const { loan, ...q } = grown(s.world.seed, b, s.world.year, 2, level, trained, paced(s, me, b)); return q; });
  for (const b of [...y.boys]) {
    if (b.pledge === 'team' && ageAt(b.p, s.world.year) >= YOUTH.up) { moved.push(moveUp(s, me, b)); up.push(b.p.name); continue; }
    const what = would(s, me, b); if (!what) continue;
    if (what === 'sign') { b.pro = true; signed.push(b.p.name); }
    else if (what === 'up') { moved.push(moveUp(s, me, b)); up.push(b.p.name); }
    else { y.boys = y.boys.filter((x) => x !== b); gone.push(b.p.name); const got = signReleased(s, me, b); if (got) moved.push(got); }
  }
  const body = [signed.length && `I gave ${said(signed)} a contract.`, up.length && `${said(up)} moved up to your squad.`, gone.length && `I let ${said(gone)} go.`, back.length && `${said(back)} ${back.length === 1 ? 'is' : 'are'} back from loan.`].filter(Boolean).join(' ');
  return { letters: body ? [{ to: me.id, subject: 'What I decided in the academy', body, link: 'academy' }] : [], moved };
}

/** Intake day, after the summer: a new class, as far as there is room. `s.world.year` is the new season's. */
export function youthIntake(s: State, me: Seat): Letter[] {
  const y = youthOf(s, me); if (y.made >= s.world.year) return [];
  const promised: string[] = [];
  for (const b of y.boys) if (b.pledge === 'contract' && !b.pro && ageAt(b.p, s.world.year) >= YOUTH.sign) { b.pro = true; delete b.pledge; promised.push(b.p.name); }
  const count = Math.min(classSize(s.world.seed, `${s.world.year}/${me.id}`), YOUTH.cap - y.boys.length);
  y.made = s.world.year;
  if (count <= 0) return [{ to: me.id, subject: 'No room for a new class', body: 'The academy is full, so nobody new came in this summer.', link: 'academy' }];
  // looking further begins to count only when it has gone on since 1 January
  const far: LookIn[] = ['area', 'country', 'abroad'], now = y.where ?? 'area', where = far.indexOf(now) <= far.indexOf(y.jan ?? now) ? now : y.jan!;
  y.boys.push(...intake(s.world.seed, `${s.world.year}/${me.id}`, clubOf(s, me), s.world.year, idFrom(s, me), count, YOUTH.ages, worksOf(s, me.id).academy, coachLift(s, me), namesOf(s, me, y.boys), where, y.kind ?? 'any'));
  return [{ to: me.id, subject: 'Intake day', body: `${count} new boys have arrived. Have a look, and turn away whoever you don’t want to keep.${promised.length ? ` As promised, ${said(promised)} ${promised.length === 1 ? 'has' : 'have'} a contract now.` : ''}`, link: 'academy' }];
}

/** A boy who fills an empty place in the summer. He leaves the academy. */
export function takeBoy(s: State, seat: number, pos: Position): Player | undefined {
  const y = s.settings.youth?.[seat], boy = y && stepUp(y.boys, pos); if (!boy) return undefined;
  y.boys = y.boys.filter((b) => b !== boy);
  return boy.p;
}

const said2 = (parts: readonly (readonly [string, readonly string[]])[]): string => parts.filter(([, n]) => n.length).map(([what, n]) => `${what} ${said(n)}`).join(', ');
/** What a yes to one of the Head of Youth's suggestions does. Whoever has gone since then is left out. */
export function youthCarry(s: State, me: Seat, a: { sign: readonly number[]; up: readonly number[]; release: readonly number[]; lend?: readonly number[]; look?: { where: LookIn; kind: BoyKind } }): Deal[] {
  const y = youthOf(s, me), moved: Deal[] = [];
  if (a.look) youthLook(s, me, a.look);
  for (const b of [...y.boys]) {
    if (a.lend?.includes(b.p.id) && !canLoan(s, b)) lendBoy(s, me, b);
    if (b.loan !== undefined) continue;
    if (a.up.includes(b.p.id)) { if (ageAt(b.p, s.world.year) >= YOUTH.up) moved.push(moveUp(s, me, b)); }
    else if (a.sign.includes(b.p.id)) b.pro = true;
    else if (a.release.includes(b.p.id)) { y.boys = y.boys.filter((x) => x !== b); const got = signReleased(s, me, b); if (got) moved.push(got); }
  }
  return moved;
}

const clubSize = (c: Club): number => c.squad.map((p) => p.ability).sort((a, b) => b - a).slice(0, 11).reduce((n, v) => n + v, 0) / 11;
/** A brother approaches one boy from his own Academy screen. The other manager sees only the incoming letter and his own staff opinions. */
export function youthApproach(s: State, me: Seat, target: number, id: number): { wrong?: string; letter?: Letter } {
  if (s.seats.length < 2) return { wrong: 'There is nobody else in this league.' };
  const other = s.seats.find((q) => q.id === target), y = youthOf(s, me), boy = other && youthOf(s, other).boys.find((b) => b.p.id === id);
  if (!other || other === me || !boy) return { wrong: 'He is not in another academy.' };
  if (boy.pro) return { wrong: 'He has signed his first contract already.' };
  const record = y.approached?.year === s.world.year ? y.approached : { year: s.world.year, clubs: [] };
  if (record.clubs.length) return { wrong: 'You have already made an approach this season.' };
  const mine = clubOf(s, me), theirs = clubOf(s, other);
  if (clubSize(mine) <= clubSize(theirs)) return { wrong: 'Your club is not bigger.' };
  const approach: YouthApproach = { id: `${s.world.year}/${me.id}/${other.id}/${id}`, boy: id, from: me.club, year: s.world.year, until: afterDays(s.today, 14) };
  const targetYouth = youthOf(s, other); (targetYouth.approaches ??= []).push(approach);
  y.approached = { year: s.world.year, clubs: [...record.clubs, other.club] };
  return { letter: { to: other.id, subject: `${boy.p.name} has an approach`, body: `${mine.name} wants to speak to ${boy.p.name}. Decide what to promise in the Academy.`, link: 'academy' } };
}
/** Promise, sign or let the boy decide now. The choice is resolved from a stable seed, then compensation is charged to the new club. */
export function youthAnswer(s: State, me: Seat, id: string, choice: 'team' | 'contract' | 'sign' | 'decide'): { wrong?: string; went?: boolean; fee?: number; from?: number; club?: string; deal?: Deal } {
  const y = youthOf(s, me), approach = y.approaches?.find((q) => q.id === id), boy = approach && y.boys.find((b) => b.p.id === approach.boy);
  if (!approach || !boy) return { wrong: 'That approach has gone.' };
  const age = ageAt(boy.p, s.world.year);
  if (choice === 'team' || choice === 'contract') {
    if (choice === 'team' && age < YOUTH.up) return { wrong: `He can promise the first team at ${YOUTH.up}.` };
    if (choice === 'team' && boy.loan !== undefined) return { wrong: 'Call him back before promising the first team.' };
    approach.promise = choice; boy.pledge = choice;
    if (choice === 'contract' && age >= YOUTH.sign) { boy.pro = true; delete boy.pledge; y.approaches = y.approaches!.filter((q) => q !== approach); }
    return {};
  }
  if (choice === 'sign') {
    if (age < YOUTH.sign) return { wrong: `He can sign at ${YOUTH.sign}.` };
    boy.pro = true; y.approaches = y.approaches!.filter((q) => q !== approach); return {};
  }
  const other = s.seats.find((q) => q.club === approach.from), destination = s.seasons.flatMap((q) => [...q.clubs.values()]).find((q) => q.id === approach.from); if (!destination) return { wrong: 'That club is no longer in this league.' };
  const ours = clubSize(clubOf(s, me)), theirs = clubSize(destination);
  const went = acceptsApproach(s.world.seed, approach, boy, ours, theirs), fee = approachCompensation(boy, s.world.year);
  y.approaches = y.approaches!.filter((q) => q !== approach);
  if (!went) return { went: false };
  const buyer = s.purses.get(destination.id), seller = s.purses.get(me.club);
  if (!buyer || !seller || buyer.money < fee) { y.approaches.push(approach); return { wrong: 'The other club cannot pay the compensation.' }; }
  buyer.money -= fee; seller.money += fee; s.purses.set(destination.id, buyer); s.purses.set(me.club, seller);
  const books = (club: number, amount: number) => ({ club, month: s.today.slice(0, 7), tickets: 0, tv: 0, sponsors: 0, prize: 0, wages: 0, staff: 0, ground: 0, academy: amount });
  (s.ledger ??= []).push(books(destination.id, fee), books(me.club, -fee));
  y.boys = y.boys.filter((b) => b !== boy);
  if (other) {
    const theirsYouth = youthOf(s, other), nextId = idFrom(s, other) + theirsYouth.boys.length, { pro: _pro, ...young } = boy;
    theirsYouth.boys.push({ ...young, p: { ...boy.p, id: nextId }, came: s.world.year });
  } else if (age >= YOUTH.sign && boy.p.ability >= placeLevel(destination) - 3) {
    const p: Player = { ...boy.p, number: shirtFor(destination, 0) }, own = freshSeason(), q = moveMan(s.world, s.seasons, { p, own }, destination.id);
    s.contracts.set(q.id, { wage: wageFor(q.ability, age), ends: `${s.world.year + 3}-06-30` }); s.looks.set(q.id, lookOf(s, q));
    return { went: true, fee, club: destination.name, deal: { p: q, own, from: me.club, to: destination.id, fee, date: s.today } };
  }
  return { went: true, fee, ...(other ? { from: other.id } : { club: destination.name }) };
}
/** Intake day, for the Head of Youth: who of the new class is not worth keeping. At most as many as leave three. */
export function intakeWork(s: State, me: Seat): void {
  const hand = handOf(roomOf(s, me), 'intake'); if (hand === 'me') return;
  const fresh = youthOf(s, me).boys.filter((b) => b.came === s.world.year), low = placeLevel(clubOf(s, me)) - 8;
  const poor = fresh.map((b) => ({ b, v: view(s, me, b, 'head').mid })).filter((q) => q.v < low).sort((a, b) => a.v - b.v).slice(0, Math.max(0, fresh.length - 3)).map((q) => q.b); if (!poor.length) return;
  const names = poor.map((b) => b.p.name), act = { is: 'youth' as const, sign: [], up: [], release: poor.map((b) => b.p.id) };
  if (hand === 'he') { youthCarry(s, me, act); done(s, me, 'intake', 'head', `From the new class I turned away ${said(names)}.`, 'academy'); }
  else bring(s, me, { until: `${s.world.year}-08-01`, quiet: 'Say nothing, and they all stay.', job: 'intake', by: 'head', short: 'The new class', title: `Shall we turn away ${said(names)}?`, text: 'I don’t see them making it with us.', yes: 'Turn them away', act });
}
/** 1 May and Mondays: decision day and call-ups, for whoever handed them over. Gives those who moved up. */
export function youthStaff(s: State, date: string): { moved: Deal[]; changed: boolean; letters: Letter[] } {
  const moved: Deal[] = [], letters: Letter[] = []; let changed = false;
  for (const me of s.seats) {
    const r = roomOf(s, me), contracts = handOf(r, 'contracts'), none = { is: 'youth' as const, sign: [], up: [], release: [] };
    // 1 May: where to look for next year, early enough to count the year after
    const looks = handOf(r, 'look');
    if (date.endsWith('-05-01') && looks !== 'me') {
      const want = wishFor(s, me), y = youthOf(s, me);
      if (want.where !== (y.where ?? 'area') || want.kind !== (y.kind ?? 'any')) {
        const what = `${LOOK[want.where].name.toLowerCase()}, ${want.kind === 'any' ? 'any kind' : ASKS[want.kind].toLowerCase()}`, act = { ...none, look: want };
        changed = true;
        if (looks === 'he') { youthCarry(s, me, act); done(s, me, 'look', 'head', `I changed where we look: ${what}.`, 'academy'); }
        else bring(s, me, { until: `${s.world.year + 1}-06-30`, quiet: 'Say nothing, and it stays as it is.', job: 'look', by: 'head', short: 'Where to look', title: 'Shall we look somewhere else?', text: `I would try this: ${what}.${lookCost(s, me, want.where) ? ` It costs ${Math.round(lookCost(s, me, want.where) / 1000)}k a year.` : ''}`, yes: 'Do that', act });
      }
    }
    // once in each window, all of them together
    const loans = handOf(r, 'boyloans'), open = windowOn(date) && `${date.slice(0, 4)}-${date.slice(5, 7) === '01' ? 1 : 7}`;
    if (loans !== 'me' && open && youthOf(s, me).sent !== open && new Date(`${date}T12:00:00Z`).getUTCDay() === 1) {
      const y = youthOf(s, me), need = placeLevel(clubOf(s, me)), go = y.boys.filter((b) => !canLoan(s, b) && b.p.ability < need - 3 && host(s, b)!.plays);
      if (go.length) {
        const act = { ...none, lend: go.map((b) => b.p.id) }, names = said(go.map((b) => b.p.name));
        changed = true; y.sent = open;
        if (loans === 'he') { youthCarry(s, me, act); done(s, me, 'boyloans', 'head', `On loan until the summer: ${names}.`, 'academy'); }
        else bring(s, me, { until: `${open.slice(0, 4)}-${open.endsWith('-1') ? '01-31' : '08-31'}`, quiet: 'Say nothing, and they stay.', job: 'boyloans', by: 'head', short: 'Academy loans', title: `Shall ${names} go on loan?`, text: `Each would get games where he goes, and grow faster.`, yes: 'Lend them', act });
      }
    }
    const calls = handOf(r, 'callups');
    if (calls !== 'me' && new Date(`${date}T12:00:00Z`).getUTCDay() === 1) {
      // who is ready now. A poor judge is off about that too.
      const need = placeLevel(clubOf(s, me)), ready = youthOf(s, me).boys.filter((b) => b.loan === undefined && ageAt(b.p, s.world.year) >= YOUTH.up && b.p.ability + (view(s, me, b, 'head').mid - b.p.potential) * 0.4 >= need).sort((a, b) => b.p.ability - a.p.ability)[0];
      if (ready) {
        const act = { is: 'youth' as const, sign: [], up: [ready.p.id], release: [] };
        if (calls === 'he') { moved.push(...youthCarry(s, me, act)); done(s, me, 'callups', 'head', `${ready.p.name} is ready. I moved him up to your squad.`, `player/${ready.p.id}`); changed = true; }
        else { bring(s, me, { until: `${s.world.year + 1}-06-30`, quiet: 'Say nothing, and he stays in the academy.', job: 'callups', by: 'head', short: `${ready.p.name} is ready`, title: `Shall ${ready.p.name} move up?`, text: 'He is good enough for your squad now. He can’t come back to the academy.', yes: 'Move him up', act }); changed = true; }
      }
    }
    if (handOf(r, 'approaches') === 'he') for (const approach of [...(youthOf(s, me).approaches ?? [])]) {
      const boy = youthOf(s, me).boys.find((b) => b.p.id === approach.boy), result = youthAnswer(s, me, approach.id, 'decide');
      if (!boy || result.wrong) continue;
      if (result.deal) moved.push(result.deal);
      changed = true;
      letters.push({ to: me.id, subject: result.went ? `${boy.p.name} has left` : `${boy.p.name} has stayed`, body: result.went ? `He chose the other club after the approach. Compensation was ${Math.round(result.fee! / 1000)}k.` : 'He chose to stay in your academy.', link: 'academy' });
      done(s, me, 'approaches', 'head', result.went ? `${boy.p.name} chose to leave after an approach.` : `${boy.p.name} chose to stay after an approach.`, 'academy');
      if (result.went && result.from !== undefined) letters.push({ to: result.from, subject: `${boy.p.name} joined your academy`, body: `He chose to join you. You paid ${Math.round(result.fee! / 1000)}k compensation.`, link: 'academy' });
    }
  }
  return { moved, changed, letters };
}

/** What the Head of Youth would ask for: further afield for a club of the first division, and the line that is clearly the weakest */
function wishFor(s: State, me: Seat): { where: LookIn; kind: BoyKind } {
  const club = clubOf(s, me), mean = (of: string) => { const men = club.squad.filter((p) => UNIT_OF[p.position] === of).map((p) => p.ability).sort((a, b) => b - a).slice(0, of === 'Keeper' ? 1 : 4); return men.reduce((n, v) => n + v, 0) / Math.max(1, men.length); };
  const lines = ([['defenders', 'Defence'], ['midfielders', 'Midfield'], ['forwards', 'Attack']] as const).map(([kind, unit]) => ({ kind, v: mean(unit) })).sort((a, b) => a.v - b.v);
  return { where: seasonOf(s, me.club).division === 1 ? 'country' : 'area', kind: lines[1]!.v - lines[0]!.v >= 3 ? lines[0]!.kind : 'any' };
}

export function youthView(s: State, me: Seat): YouthView {
  const y = youthOf(s, me), year = s.world.year, coach = holder(roomOf(s, me), 'youth')?.name, head = holder(roomOf(s, me), 'head')?.name;
  const incoming = (y.approaches ?? []).flatMap((a) => { const b = y.boys.find((q) => q.p.id === a.boy), club = s.world.clubs.find((q) => q.id === a.from); return b && club ? [{ id: a.id, player: b.p.id, name: b.p.name, age: ageAt(b.p, year), from: club.name, ...(a.promise && { promise: a.promise }) }] : []; });
  const targets = s.seats.filter((q) => q !== me).flatMap((q) => youthSquad(s, q.id).filter((b) => !b.pro).map((b) => ({ seat: q.id, club: q.club, clubName: s.world.clubs.find((c) => c.id === q.club)!.name, id: b.p.id, name: b.p.name, age: ageAt(b.p, year), position: b.p.position, could: couldBe(view(s, me, b, 'head')) })));
  const boys = y.boys.map((b) => {
    const age = ageAt(b.p, year), due = dueOf(b, year), will = would(s, me, b);
    return { id: b.p.id, name: b.p.name, age, position: b.p.position, look: lookOf(s, b.p), could: couldBe(view(s, me, b, 'head')), second: couldBe(view(s, me, b, 'youth')), pro: !!b.pro, fresh: b.came === year, sign: !b.pro && age >= YOUTH.sign, up: age >= YOUTH.up, ...(due && { due }), ...(will && { will }),
      focus: b.focus ?? 'all', positions: couldPlay(b.p), ...(mentorOf(s, me, b) && { mentor: b.mentor }), mentors: mentorsFor(s, me, b).map((p) => ({ id: p.id, name: p.name, position: p.position })),
      ...(b.loan !== undefined ? { loan: host(s, b)! } : !canLoan(s, b) && { wants: host(s, b)! }), ...(b.homesick && (b.came < year || y.mid === year) && { homesick: true as const }) };
  });
  return { boys: boys.sort((a, b) => b.could[0] + b.could[1] - a.could[0] - a.could[1] || a.age - b.age || a.id - b.id), cap: YOUTH.cap, wage: youthWage(seasonOf(s, me.club).division), ...(head && { head }), ...(coach && { coach }), level: worksOf(s, me.id).academy, top: WORKS.academy.length + 1,
    where: y.where ?? 'area', kind: y.kind ?? 'any', costs: { area: lookCost(s, me, 'area'), country: lookCost(s, me, 'country'), abroad: lookCost(s, me, 'abroad') }, incoming, targets };
}
