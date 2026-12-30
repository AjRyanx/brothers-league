/** What each manager's coaches work on: the focus of each, the three men he gives his time to, what he said in January, and men who could be back early. The rules are in the engine, `world/training.ts`. How good a coach or the physio is never leaves the server. Plan: Staff (v1), step 3. */
import { ageAt, awaits, courseOf, type Course3, earlyBack, type Focus, FOCUSES, focusFor, foretold, isTrainer, LEAGUE, type PlayerSeason, shownOf, type StaffJob, TASKS, teachingAt, type Trained, type Trainer, trainerOf, TRAINERS, TRAINING, type Turn, TURN, usualOut } from '@bl/engine';
import type { Player, Unit } from '@bl/shared';
import type { StaffLetter } from './hiring.ts';
import { against, personAt, roomOf, SIGNS, startOf, usual, worthOf } from './people.ts';
import type { MatchReport, TrainingPage } from './protocol.ts';
import type { Seat, State } from './store.ts';
import { worksOf } from './works.ts';

const clubFor = (s: State, me: Seat) => s.world.clubs.find((c) => c.id === me.club)!, seasonAt = (s: State, me: Seat) => s.seasons.find((x) => x.clubs.has(me.club))!, ageOf = (s: State, p: Player) => ageAt(p, s.world.year), lent = (s: State, p: Player) => !!s.contracts.get(p.id)?.loan;
/** Whose man he is */
export const hisTrainer = (s: State, p: Player): Trainer => trainerOf(p, ageOf(s, p));
/** Men who learn a habit from this coach */
export const pupils = (s: State, me: Seat, job: Trainer): number[] => clubFor(s, me).squad.filter((p) => me.lessons.has(p.id) && hisTrainer(s, p) === job).map((p) => p.id);
/** The men a coach gives his time to. As long as the manager has chosen nobody he picks them himself: the youngest who play. */
export function special(s: State, me: Seat, job: Trainer): { men: number[]; own: boolean } {
  const chosen = roomOf(s, me).special?.[job], busy = pupils(s, me, job), x = seasonAt(s, me), room = Math.max(0, TRAINING.men - busy.length), his = clubFor(s, me).squad.filter((p) => hisTrainer(s, p) === job && !lent(s, p) && !busy.includes(p.id));
  if (chosen) return { men: chosen.filter((id) => his.some((p) => p.id === id)).slice(0, room), own: true };
  return { men: his.map((p) => ({ p, v: ageOf(s, p) - Math.min(10, x.players.get(p.id)!.apps) * 0.4 })).sort((a, b) => a.v - b.v || a.p.id - b.p.id).slice(0, room).map((q) => q.p.id), own: false };
}
/** How good the coaching is that each of his men gets, 0 to 1. The youth coach has a half share in the youngest. */
export function teachesHim(s: State, me: Seat, p: Player): Record<Unit, number> {
  const t = teachingAt(s.world, clubFor(s, me), me.sheet.style); if (hisTrainer(s, p) !== 'youth') return t;
  const y = worthOf(roomOf(s, me), 'youth'); return Object.fromEntries(Object.entries(t).map(([u, v]) => [u, (v + y) / 2])) as Record<Unit, number>;
}
/** What a coach works on: what the manager chose, or what he thinks fits when training is left to him */
export const focusOf = (s: State, me: Seat, job: Trainer): Focus => ((r) => r.focus?.[job] ?? ((r.jobs?.training ?? TASKS.training.first) === 'he' ? focusFor(me.sheet.style, job) : 'all'))(roomOf(s, me));
export const trainedBy = (s: State, me: Seat): Trained => ({ teaches: teachingAt(s.world, clubFor(s, me), me.sheet.style), youth: worthOf(roomOf(s, me), 'youth'), academy: worksOf(s, me.id).academy, focus: Object.fromEntries(TRAINERS.map((j) => [j, focusOf(s, me, j)])), special: new Set(TRAINERS.flatMap((j) => special(s, me, j).men)) });
/** By club, for the summer */
export const trainedAll = (s: State): Map<number, Trained> => new Map(s.seats.map((me) => [me.club, trainedBy(s, me)]));

export function setFocus(s: State, me: Seat, job: StaffJob, focus?: Focus): string | undefined {
  if (isTrainer(job) && focus === undefined) { delete roomOf(s, me).focus?.[job]; return undefined; }
  if (!isTrainer(job) || !focus || !FOCUSES[job].includes(focus)) return 'Nobody can work on that';
  (roomOf(s, me).focus ??= {})[job] = focus; return undefined;
}
/** `on` undefined: the coach of this man, or of `job`, chooses himself again */
export function setSpecial(s: State, me: Seat, a: { player?: number; job?: StaffJob; on?: boolean }): string | undefined {
  const r = roomOf(s, me), p = clubFor(s, me).squad.find((q) => q.id === a.player);
  if (a.on === undefined) { if (!a.job || !isTrainer(a.job)) return 'Nobody trains there'; if (r.special) delete r.special[a.job]; return undefined; }
  if (!p) return 'He doesn’t play for you'; if (lent(s, p)) return 'He is on loan';
  const job = hisTrainer(s, p), now = special(s, me, job).men;
  if (!a.on) { (r.special ??= {})[job] = now.filter((id) => id !== p.id); return undefined; }
  if (me.lessons.has(p.id)) return 'He is learning a habit, and gets that time already'; if (now.includes(p.id)) return undefined;
  if (now.length + pupils(s, me, job).length >= TRAINING.men) return `${personAt(s, me, job).name} has ${TRAINING.men} men already`;
  (r.special ??= {})[job] = [...now, p.id]; return undefined;
}
/** Is there room for one more who learns a habit? A coach who chose his men himself makes room. */
export function roomFor(s: State, me: Seat, p: Player): boolean { const job = hisTrainer(s, p), at = special(s, me, job); return pupils(s, me, job).length + (at.own ? at.men.filter((id) => id !== p.id).length : 0) < TRAINING.men; }

/* ---- January, and July after it ---- */
/** In January every coach says what will become of his men. Once a season, and only while it is January. */
export function january(s: State, date: string): StaffLetter[] {
  const year = s.world.year; if (date < `${year + 1}-01-05` || date > `${year + 1}-01-31`) return [];
  const elapsed = Math.floor((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${year}-07-01T12:00:00Z`)) / 86_400_000), weeks = Math.max(0, TURN.weeks - Math.floor(elapsed / 7));
  const letters: StaffLetter[] = [];
  for (const me of s.seats) {
    const r = roomOf(s, me), x = seasonAt(s, me), t = trainedBy(s, me); if (r.report?.year === year) continue;
    r.report = { year, men: clubFor(s, me).squad.filter((p) => !lent(s, p)).map((p) => {
      const by = hisTrainer(s, p), o: PlayerSeason = x.players.get(p.id)!, apps = Math.round((o.apps / Math.max(1, x.round)) * LEAGUE.rounds);
      return { player: p.id, by, says: foretold(`${s.world.seed}/${year}/${p.id}/${personAt(s, me, by).name}`, awaits(s.world, me.club, p, apps, t, weeks), worthOf(r, by)) };
    }) };
    const up = r.report.men.filter((m) => m.says > 0).length, down = r.report.men.filter((m) => m.says < 0).length, name = (id: number) => clubFor(s, me).squad.find((p) => p.id === id)!.name, first = r.report.men.filter((m) => m.says > 0).slice(0, 3).map((m) => name(m.player));
    const list = first.join(', ').replace(/, ([^,]*)$/, ' and $1'), good = !up ? 'They see nobody who will be better by July.' : up <= 3 ? `They expect ${list} to be better by July.` : `They expect ${up} men to be better by July, among them ${list}.`;
    letters.push({ to: me.id, link: 'staff/training', subject: 'What your coaches expect of your men', body: `${good} ${down ? `${down === 1 ? 'One is' : `${down} are`} losing ground.` : 'Nobody is losing ground.'} You can still change what they work on.` });
  }
  return letters;
}
/** July: what really became of them */
export function outcome(s: State, grew: Turn['grew']): void { for (const me of s.seats) for (const m of roomOf(s, me).report?.men ?? []) { const g = grew.get(m.player); if (g && m.found === undefined) m.found = courseOf(g[1] - g[0]); } }

/* ---- back one match early ---- */
const keyOf = (s: State, me: Seat, id: number) => `${s.world.seed}/${s.world.year}/${id}/${seasonAt(s, me).players.get(id)!.apps}`;
/** A good man who misses one more match after a longer injury. One at a time, the best of them. */
export function nearlyBack(s: State, me: Seat): { player: number; name: string; what: string; waits: boolean } | undefined {
  const x = seasonAt(s, me), { squad } = clubFor(s, me), best = [...squad].sort((a, b) => shownOf(b, x.players.get(b.id)!.memory) - shownOf(a, x.players.get(a.id)!.memory)).slice(0, 14);
  const p = best.find((q) => { const o = x.players.get(q.id)!; return o.injured === 1 && !o.banned && usualOut(o.injury) >= TRAINING.early.from; }); if (!p) return undefined;
  return { player: p.id, name: p.name, what: x.players.get(p.id)!.injury!, waits: earlyBack(keyOf(s, me, p.id), worthOf(roomOf(s, me), 'physio')).waits };
}
/** He may play. Whether that was right shows after the match. */
export function playsEarly(s: State, me: Seat, id: number): string | undefined {
  const n = nearlyBack(s, me); if (n?.player !== id) return 'He can’t play yet';
  const o = seasonAt(s, me).players.get(id)!, { wrong } = earlyBack(keyOf(s, me, id), 0); o.injured = 0;
  roomOf(s, me).early = { player: id, wrong, what: n.what }; return undefined;
}
/** After his next match. If he played and was not ready, he is hurt again. */
export function setback(s: State, me: Seat, r: MatchReport): StaffLetter | undefined {
  const room = roomOf(s, me), e = room.early; if (!e) return undefined; delete room.early;
  const m = r.players.find((p) => p.id === e.player), o = seasonAt(s, me).players.get(e.player); if (!m || !m.minutes || m.injured || !o || !e.wrong) return undefined;
  o.injured = Math.max(2, Math.round(usualOut(e.what) * TRAINING.early.again)); o.injury = e.what;
  return { to: me.id, sender: SIGNS.physio, subject: `${m.name} is hurt again`, body: `He came back too early. It is ${e.what} again, and he misses the next ${o.injured} matches.`, link: `player/${m.id}` };
}

/** The Training page. Only for him. */
export function trainingPage(s: State, me: Seat, known: (p: Player) => boolean): TrainingPage {
  const x = seasonAt(s, me), { squad } = clubFor(s, me), r = roomOf(s, me), all = usual(s), style = me.sheet.style, report = r.report;
  return { style, most: TRAINING.men, young: TRAINING.young, ...(report && { report: report.year }), coaches: TRAINERS.map((job) => {
    const at = special(s, me, job), who = personAt(s, me, job), a = startOf(r, job), said = report?.men.filter((m) => m.by === job && m.found !== undefined) ?? [];
    const men = squad.filter((p) => hisTrainer(s, p) === job).map((p) => {
      const o = x.players.get(p.id)!, shown = shownOf(p, o.memory), lesson = me.lessons.get(p.id), m = report?.men.find((q) => q.player === p.id), sure = known(p), began = a.began[p.id];
      return { id: p.id, name: p.name, position: p.position, age: ageOf(s, p), apps: o.apps, ...(sure && { ovr: Math.round(shown * 10) / 10 }), ...(sure && began !== undefined && r.matches - a.matches >= 5 && { change: Math.round((against(all, p, shown) - began) * 10) / 10 }), special: at.men.includes(p.id), ...(lesson && { habit: lesson.trait }), ...(lent(s, p) && { loan: true as const }), ...(m && { says: m.says as Course3, ...(m.found !== undefined && { found: m.found }) }) };
    }).sort((p, q) => +(q.special || !!q.habit) - +(p.special || !!p.habit) || p.age - q.age || p.id - q.id);
    return { job, name: who.name, covers: who.job !== job, focus: focusOf(s, me, job), ...((r.jobs?.training ?? TASKS.training.first) === 'he' && { chose: r.focus?.[job] === undefined ? 'he' as const : 'me' as const }), suits: focusFor(style, job), own: at.own, men, ...(said.length && { right: [said.filter((m) => m.found === m.says).length, said.length] as [number, number] }) };
  }) };
}
