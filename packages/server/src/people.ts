/** The people who work for each manager: who they are, and what they have done for him so far. How good they are never leaves the server: he sees their name, their past and their record. Plan: Staff (v1), step 1. (What they think of players is in staff.ts.) */
import { type Rung, stepIn, ATTR_NAME, ATTRS, daysBetween, kindsOf, LOOKBACK, ageAt, believes, COACHING, type Coaches, firstPeople, isCoach, monthsLeft, type StaffJob, JOB_NAME, JOBS, payOff, PEOPLE, type Person, shownOf, tierOf } from '@bl/engine';
import type { Look } from '@bl/art';
import { createRng, type Player, type Unit, UNIT_OF } from '@bl/shared';
import type { PersonView, StaffPage } from './protocol.ts';
import { type Man, manOf } from './buying.ts';
import { feels } from './ambition.ts';
import { againOf, marketOf, openMarket } from './hiring.ts';
import type { Backroom, Saying, Seat, Start, State } from './store.ts';
import { eyesOf, judgeOf, knows, settles, thinks } from './staff.ts';
import { judged } from './lookback.ts';

/** The names messages are signed with. The scout's was shorter from the start, and faces depend on it. */
export const SIGNS: Record<StaffJob, string> = { ...JOB_NAME, scout: 'Scout' };
/** Which face belongs to a job. The host's people keep the faces they had before there were seats. */
export const faceKey = (s: State, me: Seat, sign: string): string => `${s.world.seed}/${me.id === 1 ? '' : `${me.id}/`}${sign}`;
export const RECORD = { /** matches before a record says anything */ least: 5, /** points of overall that count as a change */ step: 1, /** the oldest of the youth coach's men */ young: 21, /** new men until the scout's and the analyst's record says anything */ sayings: 3 };
const clubFor = (s: State, me: Seat) => s.world.clubs.find((c) => c.id === me.club)!, seasonAt = (s: State, me: Seat) => s.seasons.find((x) => x.clubs.has(me.club))!;
export const roomOf = (s: State, me: Seat): Backroom => s.settings.staff![me.id]!;
/** Who has a post. Nobody, if he was sent away or his contract ended. */
export const holder = (r: Backroom, job: StaffJob): Person | undefined => r.people.find((p) => p.job === job);
/** Who does the work: whoever has the post, else the assistant, else anybody who is there */
export const personAt = (s: State, me: Seat, job: StaffJob): Pick<Person, 'name' | 'job'> => ((r) => holder(r, job) ?? holder(r, 'assistant') ?? r.people[0] ?? { name: 'The club secretary', job })(roomOf(s, me));
/** Whose face goes with a message: whoever had the post on that day */
export function faceOf(s: State, me: Seat, sign: string, date?: string): string {
  const job = JOBS.find((j) => SIGNS[j] === sign), r = s.settings.staff?.[me.id]; if (!job || !r) return faceKey(s, me, sign);
  const then = date === undefined ? undefined : r.faces?.find((f) => f.job === job && date < f.until), now = then ? undefined : holder(r, job) ?? r.people.find((p) => p.name === personAt(s, me, job).name);
  return then?.key ?? now?.key ?? faceKey(s, me, now ? SIGNS[now.job] : sign);
}
/** When somebody began, and with whom: what his record is measured from */
export const startOf = (r: Backroom, job: StaffJob): Start => r.starts?.[job] ?? { since: r.since, matches: 0, began: r.began };
/** How good the coaching is now: a new coach's work tells in full after some matches */
export function worthOf(r: Backroom, job: StaffJob): number { const p = holder(r, job), a = startOf(r, job), t = Math.min(1, (r.matches - a.matches) / PEOPLE.settles); return !p ? PEOPLE.cover : a.from === undefined ? p.quality : a.from + (p.quality - a.from) * t; }
/** A post has changed hands, or is empty. `old`: who had it. The record of the new one begins here. */
export function installed(s: State, me: Seat, job: StaffJob, old?: Person): void {
  const r = roomOf(s, me), a = startOf(r, job), from = old ? (a.from === undefined ? old.quality : a.from + (old.quality - a.from) * Math.min(1, (r.matches - a.matches) / PEOPLE.settles)) : PEOPLE.cover;
  (r.starts ??= {})[job] = { since: s.today, matches: r.matches, began: {}, from };
  if (job === 'assistant') r.picked = [0, 0, 0]; if (job === 'physio') r.hurt = [0, 0, 0]; if (r.report) r.report.men = r.report.men.filter((c) => c.by !== job); if (job === 'scout' || job === 'analyst') r.said = (r.said ?? []).filter((c) => c.by !== job);
  note(s, me); coach(s);
}

/** What the men of each part of a team show on average, in all clubs together. Everybody's level drifts over a season, so a man is measured against the others. */
export function usual(s: State): Record<Unit, number> {
  const sum: Record<Unit, [number, number]> = { Keeper: [0, 0], Defence: [0, 0], Midfield: [0, 0], Attack: [0, 0] };
  for (const x of s.seasons) for (const c of x.clubs.values()) for (const p of c.squad) { const u = sum[UNIT_OF[p.position]]; u[0] += shownOf(p, x.players.get(p.id)!.memory); u[1]++; }
  return Object.fromEntries(Object.entries(sum).map(([k, [v, n]]) => [k, v / Math.max(1, n)])) as Record<Unit, number>;
}
export const against = (all: Record<Unit, number>, p: Player, shown: number): number => Math.round((shown - all[UNIT_OF[p.position]]) * 10) / 10;
/** Writes down what a man shows today, for those nobody has written down yet, and forgets those who have gone */
function note(s: State, me: Seat): void {
  const x = seasonAt(s, me), r = roomOf(s, me), all = usual(s), { squad } = x.clubs.get(me.club)!, here = new Set(squad.map((p) => p.id)), every = [r.began, ...Object.values(r.starts ?? {}).map((a) => a.began)];
  for (const p of squad) { const own = x.players.get(p.id)!; if (every.every((b) => b[p.id] !== undefined) || !knows(s, me, { p, club: x.clubs.get(me.club)!, x, own })) continue; const v = against(all, p, shownOf(p, own.memory)); for (const b of every) b[p.id] ??= v; }
  for (const b of every) for (const id of Object.keys(b)) if (!here.has(Number(id))) delete b[Number(id)];
}
/** Somebody has joined: what the scout and the analyst say about him is kept, to see later who was right */
export function remember(s: State, me: Seat, man: Man | undefined): void {
  const r = roomOf(s, me); if (!man || !settles(s, me, man) || r.said?.some((c) => c.player === man.p.id && !c.other)) return;
  // from now on he can be judged sooner, and from close by
  r.said = (r.said ?? []).filter((c) => c.player !== man.p.id || c.found !== undefined); write(s, me, man);
}
/** He has said something about a man who plays for somebody else: his name on a Monday, an offer, or three weeks of watching. He is judged on that too, once the man has been seen in more matches. Gives whether anything is new. */
export function heard(s: State, me: Seat): boolean {
  const r = roomOf(s, me), own = new Set(me.tips.filter((t) => daysBetween(t.date, s.today) <= 2).map((t) => t.player)), ids = new Set([...own, ...me.offers.filter((o) => o.state === 'open' || o.state === 'asked').map((o) => o.player), ...(s.settings.follows?.[me.id] ?? []).filter((f) => daysBetween(f.since, s.today) >= 21).map((f) => f.player)]); let any = false;
  for (const id of ids) { const man = manOf(s, id); if (!man || man.club?.id === me.club || r.said?.some((c) => c.player === id)) continue; write(s, me, man, true, own.has(id)); any = true; }
  return any;
}
/** Two men of the club they have just watched, drawn by lot. Only men he picked himself would make every scout look bad: he brings those he rates too high. */
function watchedOn(s: State, me: Seat): void {
  const x = seasonAt(s, me), last = x.results.findLast((q) => q.home === me.club || q.away === me.club), r = roomOf(s, me); if (!last) return;
  const club = x.clubs.get(last.home === me.club ? last.away : last.home)!, rng = createRng(`watched/${s.world.seed}/${me.id}/${s.today}`), men = club.squad.filter((p) => x.players.get(p.id)!.apps > 0 && !r.said?.some((c) => c.player === p.id)).map((p) => ({ p, by: rng.next() })).sort((a, b) => a.by - b.by);
  for (const { p } of men.slice(0, 2)) write(s, me, { p, club, x, own: x.players.get(p.id)! }, true);
}
function write(s: State, me: Seat, man: Man, other = false, tip = false): void {
  const r = roomOf(s, me), m = thinks(s, me, man), team = eyesOf(s, me).team, kinds = kindsOf(man.p, man.own, ageAt(man.p, s.world.year), man.club);
  for (const by of ['scout', 'analyst'] as const) { const g = m[by]; if (g && holder(r, by)) (r.said ??= []).push({ player: man.p.id, name: man.p.name, position: man.p.position, by, said: tierOf(g.level), buy: good(stepIn(team, man.p, g.level)), level: g.level, kinds, ...(other && { other: true as const, seen: man.own.memory.seen }), ...(tip && by === 'scout' && { tip: true as const }) }); }
}
/** Sign him, or leave him */
const good = (step: Rung): boolean => step === 'star' || step === 'starter';
/** Once he knows a new man himself, he sees who was right about him */
function judge(s: State, me: Seat): void {
  const x = seasonAt(s, me), r = roomOf(s, me), club = x.clubs.get(me.club)!; if (!r.said?.some((c) => c.found === undefined)) return;
  const team = eyesOf(s, me).team, found = (c: Saying, shown: number): Saying => { const { level, seen: _, ...rest } = c; return { ...rest, was: good(stepIn(team, { id: c.player, position: c.position }, shown)), found: tierOf(shown), ...(level !== undefined && { miss: Math.round((level - shown) * 10) / 10 }) }; };
  r.said = r.said.flatMap((c) => { if (c.found !== undefined) return [c]; if (c.other) { const man = manOf(s, c.player); return !man ? [] : [man.own.memory.seen >= (c.seen ?? 0) + LOOKBACK.after ? found(c, shownOf(man.p, man.own.memory)) : c]; } const p = club.squad.find((q) => q.id === c.player); if (!p) return []; const own = x.players.get(p.id)!; return [knows(s, me, { p, club, x, own }) ? found(c, shownOf(p, own.memory)) : c]; });
  // the last 60 of each are enough
  for (const by of ['scout', 'analyst'] as const) { const old = r.said.filter((c) => c.by === by && c.found !== undefined).slice(0, -60); if (old.length) r.said = r.said.filter((c) => !old.includes(c)); }
}
/** Tells the league who coaches whom */
const coach = (s: State): void => { s.world.coaches = new Map(s.seats.map((me) => { const r = roomOf(s, me); return [me.club, Object.fromEntries(COACHING.map((j) => [j, { quality: worthOf(r, j), style: holder(r, j)?.style ?? 'balanced' }])) as Coaches]; })); s.world.physios = new Map(s.seats.map((me) => [me.club, worthOf(roomOf(s, me), 'physio')])); };
/** Gives everybody who has none his eight people, and tells the league who the coaches are. Gives whether somebody new has come. */
export function meetPeople(s: State): boolean {
  const all = (s.settings.staff ??= {}), taken = new Set([...s.seats.map((h) => h.name), ...Object.values(all).flatMap((r) => r.people.map((p) => p.name))]); let came = false;
  for (const me of s.seats) if (!all[me.id]) {
    came = true;
    all[me.id] = { since: s.today, matches: 0, began: {}, picked: [0, 0, 0], hurt: [0, 0, 0], head: true, people: firstPeople(s.world, me.club, seasonAt(s, me).bosses.get(me.club)!.system.preset, Object.fromEntries(JOBS.map((j) => [j, faceKey(s, me, SIGNS[j])])) as Record<StaffJob, string>, taken) };
    note(s, me);
  }
  // a league from before there was a Head of Youth: an ordinary one comes, and the budget grows by about what one costs
  for (const me of s.seats) { const r = all[me.id]!; if (r.head) continue;
    came = true; r.head = true; if (holder(r, 'head')) continue;
    const keys = Object.fromEntries(JOBS.map((j) => [j, faceKey(s, me, SIGNS[j])])) as Record<StaffJob, string>;
    r.people.push(firstPeople(s.world, me.club, seasonAt(s, me).bosses.get(me.club)!.system.preset, keys, new Set(taken)).find((p) => p.job === 'head')!);
    taken.add(r.people.at(-1)!.name);
    if (r.money) { r.money.budget += PEOPLE.wage.head; r.money.left += Math.round((PEOPLE.wage.head * monthsLeft(s.today)) / 12); }
  }
  if (openMarket(s)) came = true;
  coach(s);
  return came;
}
/** After one of his matches. `picked`: the assistant chose the team, because he was away. `hurt`: for how many matches each injured man is out. */
export function workedOn(s: State, me: Seat, m: { result: number; picked: boolean; /** how long each man who was hurt is out, and how long that usually takes */ hurt: readonly (readonly [number, number])[] }): void {
  const r = roomOf(s, me); r.matches++;
  if (m.picked && holder(r, 'assistant')) r.picked[m.result > 0 ? 0 : m.result < 0 ? 2 : 1]++;
  for (const [n, usually] of m.hurt) { r.hurt[2] = (r.hurt[2] ?? r.hurt[1]) + usually; r.hurt[0]++; r.hurt[1] += n; }
  note(s, me); judge(s, me); watchedOn(s, me); coach(s);
}
/** Whom a coach teaches */
const teaches = (job: StaffJob, p: Player): boolean => ((u) => (job === 'keepers' ? u === 'Keeper' : job === 'attack' ? u === 'Attack' || u === 'Midfield' : job === 'defence' && (u === 'Defence' || u === 'Midfield')))(UNIT_OF[p.position]);
export function staffPage(s: State, me: Seat, look: (key: string) => Look): StaffPage {
  const r = roomOf(s, me), x = seasonAt(s, me), style = me.sheet.style, { squad } = clubFor(s, me), all = usual(s), age = (p: Pick<Person, 'born'>) => s.world.year - p.born;
  const people = r.people.map((p): PersonView => {
    const { since, matches, began } = startOf(r, p.job), again = againOf(s, me, p);
    const men = isCoach(p.job) ? squad.filter((q) => teaches(p.job, q) && began[q.id] !== undefined).map((q) => { const now = Math.round(shownOf(q, x.players.get(q.id)!.memory) * 10) / 10; return { id: q.id, name: q.name, position: q.position, ovr: now, change: Math.round((against(all, q, now) - began[q.id]!) * 10) / 10 }; }).sort((a, b) => b.change - a.change || b.ovr - a.ovr) : p.job === 'youth' ? squad.filter((q) => ageAt(q, s.world.year) <= RECORD.young).map((q) => { const o = x.players.get(q.id)!; return { id: q.id, name: q.name, position: q.position, apps: o.apps, ...(r.began[q.id] !== undefined && { ovr: Math.round(shownOf(q, o.memory) * 10) / 10 }) }; }).sort((a, b) => b.apps - a.apps || a.id - b.id) : undefined;
    return {
      job: p.job, name: p.name, g: p.g, age: age(p), nationality: p.nationality, look: look(p.key ?? faceKey(s, me, SIGNS[p.job])), renown: p.renown, wage: p.wage, ends: p.ends, past: p.past, ...((f) => f && { feels: f })(feels(p)), since, off: payOff(p, s.today), ...(again && { again }),
      ...(isCoach(p.job) && { style: p.style, fits: believes(p.style, style), early: r.matches - matches < RECORD.least }), ...(men && { men }),
      ...(p.job === 'assistant' && { picked: r.picked }), ...(p.job === 'physio' && { hurt: [r.hurt[0], r.hurt[1], r.hurt[2] ?? r.hurt[1]] as [number, number, number] }), ...((p.job === 'scout' || p.job === 'analyst') && { attrs: ((j) => ATTRS[j.post].map((a): [string, number] => [ATTR_NAME[a], Math.round(30 + 65 * j.attrs![a]!)]))(judgeOf(s, me, p.job)) }),
      ...(p.job === 'head' && { academy: { boys: s.settings.youth?.[me.id]?.boys.length ?? 0, up: (r.ups ?? []).filter((d) => d >= since).length } }),
      ...(p.job === 'scout' && { follows: (s.settings.follows?.[me.id]?.length ?? 0) + (s.settings.watching?.[me.id]?.length ?? 0) }),
      ...((p.job === 'scout' || p.job === 'analyst') && { said: (r.said ?? []).filter((c) => c.by === p.job && c.found !== undefined && !c.other).map((c) => ({ id: c.player, name: c.name, position: c.position, said: c.said, found: c.found! })).reverse(), sayings: RECORD.sayings, judged: judged(s, me, p.job) }),
    };
  });
  return { since: r.since, matches: r.matches, least: RECORD.least, step: RECORD.step, style, people, empty: JOBS.filter((j) => !holder(r, j)).map((job) => ({ job, by: personAt(s, me, job).name })), ...marketOf(s, me, (p, key) => ({ look: look(key), age: age(p), ...(isCoach(p.job) && { style: p.style, fits: believes(p.style, style) }) })) };
}
