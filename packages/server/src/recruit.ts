/** Looking for men by their numbers: a manager's profiles, everybody's ranks, and the five men his scout follows. What men did is for everybody to see; profiles, drafts and the scout's list go to their own manager only. Plan: Moneyball (v1), section 9. */
import { ageAt, COUNTED, daysBetween, draftFor, FIGURES, type Part, PROFILE, type SearchProfile, ranking, type RoleId, ROLES, VERDICTS, scoreOf, type Sums, WORK } from '@bl/engine';
import { type Letter, manOf, priceOf, type Man } from './buying.ts';
import type { Db } from './db.ts';
import type { FollowView, RankedMan, RecruitView } from './protocol.ts';
import { eyesOf, judgeOf, looksIn, staffOn, sureAfter, viewOn } from './staff.ts';
import { type Follow, namesOf, type Seat, type State } from './store.ts';

export const SCOUT_FOLLOWS = 3;
const SUMS = COUNTED.map((k) => `sum(${k}) AS ${k}`).join(', ');
interface Season { id: number; division: 1 | 2; matches: number; kept: boolean }
/** The two divisions of a year, and whether their matches are still kept one by one */
export function seasonsOf(db: Db, year: number): Season[] {
  return (db.prepare('SELECT id, competition_id AS division FROM seasons WHERE year = ? ORDER BY id').all(year) as { id: number; division: 1 | 2 }[]).flatMap((x): Season[] => {
    const at = db.prepare('SELECT max(round) AS last, count(*) AS n FROM match_numbers WHERE season_id = ?').get(x.id) as { last: number | null; n: number }; if (at.n) return [{ ...x, matches: at.last!, kept: true }];
    const old = (db.prepare('SELECT max(matches) AS m FROM season_numbers WHERE season_id = ?').get(x.id) as { m: number | null }).m; return old ? [{ ...x, matches: old, kept: false }] : [];
  });
}
const had = new WeakMap<Db, { key: string; men: RankedMan[] }>();
/** Everybody who played enough to be ranked, with his place among men who do the same work in his division, in whole percent and in the order of `FIGURES` */
export function rankedMen(db: Db, year: number, /** only matchdays after this one, and up to that one */ after = 0, until = 99): RankedMan[] {
  const seasons = seasonsOf(db, year), names = namesOf(db), key = `${year}/${[...names.values()].join()}/${(db.prepare('SELECT count(*) AS n, max(rowid) AS r FROM fixtures WHERE home_goals IS NOT NULL').get() as { n: number }).n}/${JSON.stringify(seasons)}`, was = had.get(db), some = after > 0 || until < 99;
  if (!some && was?.key === key) return was.men;
  const men = new Map<number, RankedMan>();
  for (const x of seasons) {
    // the club he played for last comes last
    const rows = db.prepare(x.kept ? `SELECT player_id AS id, club_id AS club, position, count(*) AS matches, ${SUMS} FROM match_numbers WHERE season_id = ?${some ? ` AND round > ${after} AND round <= ${until}` : ''} GROUP BY player_id, club_id, position ORDER BY max(round)` : `SELECT player_id AS id, club_id AS club, position, sum(matches) AS matches, ${SUMS} FROM season_numbers WHERE season_id = ? GROUP BY player_id, club_id, position`).all(x.id) as unknown as Sums[], all = ranking(rows, {}, names); if (!rows.length || (some && !x.kept)) continue;
    for (const id of all.men.keys()) {
      const n = all.of(id); if (!n || n.minutes < n.least || (men.get(id)?.minutes ?? 0) >= n.minutes) continue;
      const by = new Map(n.figures.map((f) => [f.id, f.above])); men.set(id, { id, work: n.work, division: x.division, minutes: n.minutes, matches: n.matches, above: FIGURES.map((f) => { const v = by.get(f.id); return v === undefined ? null : Math.round(v * 100); }) });
    }
  }
  const list = [...men.values()].sort((a, b) => a.id - b.id); if (!some) had.set(db, { key, men: list }); return list;
}
/** Years with numbers, the latest first */
export const yearsOf = (db: Db): number[] => (db.prepare('SELECT DISTINCT s.year FROM seasons s WHERE s.id IN (SELECT season_id FROM match_numbers UNION SELECT season_id FROM season_numbers) ORDER BY s.year DESC').all() as { year: number }[]).map((r) => r.year);
/** The season to go by, if nobody asks for one: this one after a few matches, and until then the last */
export function yearFor(db: Db, years: readonly number[], ask?: number): number | undefined {
  if (ask !== undefined && years.includes(ask)) return ask;
  const [now, last] = years; if (now === undefined || last === undefined) return now;
  return Math.max(0, ...seasonsOf(db, now).map((x) => x.matches)) >= PROFILE.early ? now : last;
}
export const profilesOf = (s: State, me: Seat): SearchProfile[] => s.settings.profiles?.[me.id] ?? [];
export function recruitOf(db: Db, s: State, me: Seat, ask?: number): RecruitView {
  const years = yearsOf(db), year = yearFor(db, years, ask), analyst = judgeOf(s, me, 'analyst');
  return {
    ...(year !== undefined && { year }), years, matches: year === undefined ? 0 : Math.max(0, ...seasonsOf(db, year).map((x) => x.matches)), men: year === undefined ? [] : rankedMen(db, year), profiles: profilesOf(s, me), follows: followsOf(s, me),
    drafts: (Object.keys(ROLES) as RoleId[]).filter((r) => !ROLES[r].out).map((role) => ({ role, ...draftFor(role, analyst, analyst.key) })),
  };
}
/** Keeps a profile, a new one if it has no number yet. Gives what is wrong with it, or all of his. */
export function keepProfile(s: State, me: Seat, x: { id?: unknown; name?: unknown; work?: unknown; parts?: unknown }): string | { id: number; all: SearchProfile[] } {
  const all = [...profilesOf(s, me)], name = String(x.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 30), work = WORK.find((w) => w === x.work), at = x.id === undefined ? -1 : all.findIndex((p) => p.id === Number(x.id));
  if (!name) return 'Give it a name'; if (!work) return 'There is no such position'; if (x.id !== undefined && at < 0) return 'That profile is gone';
  if (all.some((p, i) => i !== at && p.name.toLowerCase() === name.toLowerCase())) return 'You have a profile with that name';
  const parts = Array.isArray(x.parts) ? (x.parts as { id: unknown; w: unknown }[]).map((p): Part => ({ id: String(p?.id), w: Number(p?.w) as Part['w'] })) : [];
  const wrong = PROFILE.wrong(work, parts); if (wrong) return wrong;
  if (at < 0 && all.length >= PROFILE.kept) return `You can keep ${PROFILE.kept} profiles. Delete one first.`;
  const id = at < 0 ? Math.max(0, ...all.map((p) => p.id)) + 1 : all[at]!.id, made: SearchProfile = { id, name, work, parts }; if (at < 0) all.push(made); else all[at] = made;
  (s.settings.profiles ??= {})[me.id] = all; return { id, all };
}
export function dropProfile(s: State, me: Seat, id: number): SearchProfile[] {
  const all = profilesOf(s, me).filter((p) => p.id !== id), task = s.settings.scout?.[me.id]; (s.settings.profiles ??= {})[me.id] = all;
  if (task?.profile === id) { const { profile: _, ...rest } = task; s.settings.scout![me.id] = rest; } return all;
}
/** How well everybody fits the profile his scouts go by on Mondays */
export function fitting(db: Db, s: State, me: Seat): { name: string; of: Map<number, number> } | undefined {
  const p = profilesOf(s, me).find((q) => q.id === s.settings.scout?.[me.id]?.profile), year = p && yearFor(db, yearsOf(db)); if (!p) return undefined;
  return { name: p.name, of: new Map((year === undefined ? [] : rankedMen(db, year)).filter((m) => m.work === p.work).flatMap((m) => { const v = scoreOf(p.parts, m.above); return v === undefined ? [] : [[m.id, v] as const]; })) };
}

/* ---- the scout's list ---- */
/** Those he still follows: not a man who has joined you or stopped playing */
function live(s: State, me: Seat): { f: Follow; man: Man }[] { return (s.settings.follows?.[me.id] ?? []).flatMap((f) => { const man = manOf(s, f.player); return man && man.club?.id !== me.club ? [{ f, man }] : []; }); }
const weeks = (s: State, f: Follow): number => Math.max(0, Math.floor(daysBetween(f.since, s.today) / 7));
export const followed = (s: State, me: Seat): number[] => live(s, me).map((x) => x.f.player);
export function followsOf(s: State, me: Seat): FollowView[] {
  const eyes = eyesOf(s, me);
  const own = (s.settings.watching?.[me.id] ?? []).slice(0, Math.max(0, SCOUT_FOLLOWS - live(s, me).length)).flatMap((f) => { const man = manOf(s, f.player); return man && man.club?.id !== me.club ? [{ f, man, auto: true as const }] : []; });
  return [...live(s, me).map((x) => ({ ...x, auto: undefined })), ...own].map(({ f, man, auto }) => ({ ...(auto && { auto }), id: f.player, name: man.p.name, position: man.p.position, age: ageAt(man.p, s.world.year), look: s.looks.get(f.player)!, ...(man.club && { club: man.club.id }), ...(man.abroad && { abroad: man.abroad.country }), weeks: weeks(s, f), view: viewOn(s, me, man, eyes), scout: staffOn(s, me, man, undefined, undefined, eyes).scout, price: priceOf(s, man, false).price }));
}
/** Only the players the manager personally put on the five-slot Watch list. */
export function userWatchOf(s: State, me: Seat): FollowView[] {
  const eyes = eyesOf(s, me), since = s.settings.userWatchSince?.[me.id] ?? {};
  return (s.settings.userWatched?.[me.id] ?? []).flatMap((id) => { const man = manOf(s, id); if (!man) return []; const f = { player: id, since: since[id] ?? s.today }; return [{ id, name: man.p.name, position: man.p.position, age: ageAt(man.p, s.world.year), look: s.looks.get(id)!, ...(man.club && { club: man.club.id }), ...(man.abroad && { abroad: man.abroad.country }), weeks: weeks(s, f), view: viewOn(s, me, man, eyes), scout: staffOn(s, me, man, undefined, undefined, eyes).scout, price: priceOf(s, man, false).price }]; });
}
/** Sends him to a man every week, or calls him back. What he has seen is not forgotten. */
export function follow(s: State, me: Seat, id: number, on: boolean): string | undefined {
  const man = manOf(s, id), was = live(s, me).map((x) => x.f), him = was.find((f) => f.player === id); if (!man) return 'That player does not exist';
  if (on) {
    if (man.club?.id === me.club || s.contracts.get(id)?.loan?.from === me.club) return 'He is your own man'; if (him) return undefined;
    if (s.settings.userWatched?.[me.id]?.includes(id)) return 'He is on your personal watch list.';
    if (was.length >= SCOUT_FOLLOWS) return `Your scout can follow ${SCOUT_FOLLOWS} men. Take one off his list first.`;
    was.push({ player: id, since: s.today });
  } else if (him) { const seen = ((s.settings.watched ??= {})[me.id] ??= {}), n = looksIn(s, me, daysBetween(him.since, s.today)); if (n) seen[id] = (seen[id] ?? 0) + n; was.splice(was.indexOf(him), 1); }
  else { const auto = s.settings.watching?.[me.id] ?? [], f = auto.find((q) => q.player === id); if (f) { const seen = ((s.settings.watched ??= {})[me.id] ??= {}), n = looksIn(s, me, daysBetween(f.since, s.today)); if (n) seen[id] = (seen[id] ?? 0) + n; s.settings.watching![me.id] = auto.filter((q) => q.player !== id); } }
  (s.settings.follows ??= {})[me.id] = was; return undefined;
}
/** A separate five-player list that does not use the scout's follow slots. */
export function watchPlayer(s: State, me: Seat, id: number, on: boolean): string | undefined {
  const man = manOf(s, id); if (!man) return 'That player does not exist';
  if (on && (man.club?.id === me.club || s.contracts.get(id)?.loan?.from === me.club)) return 'He is your own man';
  const list = (s.settings.userWatched ??= {})[me.id] ??= [], at = list.indexOf(id);
  if (on && at < 0) { if (list.length >= 5) return 'Your personal watch list holds five men. Remove one first.'; follow(s, me, id, false); const watching = s.settings.watching?.[me.id] ?? [], f = watching.find((q) => q.player === id); if (f) { const seen = ((s.settings.watched ??= {})[me.id] ??= {}), n = looksIn(s, me, daysBetween(f.since, s.today)); if (n) seen[id] = (seen[id] ?? 0) + n; s.settings.watching![me.id] = watching.filter((q) => q.player !== id); } list.push(id); ((s.settings.userWatchSince ??= {})[me.id] ??= {})[id] = s.today; }
  if (!on && at >= 0) { list.splice(at, 1); delete s.settings.userWatchSince?.[me.id]?.[id]; }
  return undefined;
}
/** Once he has seen enough of a man, and says so once: one letter for all of that day */
export function reports(s: State, me: Seat): Letter[] {
  const men = live(s, me).filter(({ f }) => daysBetween(f.since, s.today) === sureAfter(s, me)), eyes = men.length ? eyesOf(s, me) : undefined, letters: Letter[] = [];
  if (men.length) { const says = men.map(({ man }) => { const o = staffOn(s, me, man, undefined, undefined, eyes).scout; return `${man.p.name}: ${VERDICTS[viewOn(s, me, man, eyes).verdict ?? 1]}. ${o.says}`; }); letters.push({ to: me.id, subject: `I know enough about ${men.map((m) => m.man.p.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}`, body: `I have followed ${men.length > 1 ? 'them' : 'him'} long enough. ${says.join(' ')} If you like, I can follow somebody else now.`, link: men.length > 1 ? 'follow' : `follow/${men[0]!.f.player}` }); }
  const personal = s.settings.userWatched?.[me.id] ?? [], since = s.settings.userWatchSince?.[me.id] ?? {}, ready = personal.filter((id) => !manOf(s, id) || (since[id] !== undefined && daysBetween(since[id]!, s.today) >= 10));
  if (ready.length) { const names = ready.map((id) => manOf(s, id)?.p.name).filter((x): x is string => !!x); s.settings.userWatched![me.id] = personal.filter((id) => !ready.includes(id)); for (const id of ready) delete since[id]; letters.push({ to: me.id, subject: names.length ? `Your watch is complete: ${names.join(', ')}` : 'A player left your watch list', body: names.length ? `You have had a good look at ${names.join(', ')}. Your personal watch slot is free again.` : 'A player you were watching is no longer available. Your personal watch slot is free again.', link: 'transfers' }); }
  return letters;
}

/** Add or remove a player from the user's shortlist (unlimited, star button, own tab, persists across windows/seasons) */
export function starPlayer(s: State, me: Seat, id: number, on: boolean): string | undefined {
  const man = manOf(s, id); if (!man) return 'That player does not exist';
  if (on) {
    const shortlisted = s.settings.shortlisted?.[me.id] ?? [];
    if (shortlisted.includes(id)) return undefined;
    shortlisted.push(id);
    s.settings.shortlisted ??= {}; s.settings.shortlisted[me.id] = shortlisted;
  } else {
    const shortlisted = s.settings.shortlisted?.[me.id] ?? [];
    const newShortlisted = shortlisted.filter((pid) => pid !== id);
    s.settings.shortlisted ??= {}; s.settings.shortlisted[me.id] = newShortlisted;
  }
  return undefined;
}
