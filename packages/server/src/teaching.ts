/** Habits your coach teaches your men (Wing Play, step 6). The rules are in the engine, `world/learning.ts`. */
import { ageAt, coursesFor, learns, LESSONS } from '@bl/engine';
import type { Player, Trait } from '@bl/shared';
import type { Letter } from './buying.ts';
import type { PlayerCard } from './protocol.ts';
import { personAt, roomOf, SIGNS } from './people.ts';
import type { Seat, State } from './store.ts';
import { hisTrainer, roomFor, teachesHim } from './training.ts';

const DAY = 86_400_000, later = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const clubFor = (s: State, me: Seat) => s.world.clubs.find((c) => c.id === me.club)!, hisMan = (s: State, me: Seat, id: number) => clubFor(s, me).squad.find((p) => p.id === id);
const courses = (s: State, me: Seat, p: Player) => (s.contracts.get(p.id)?.loan ? [] : coursesFor(p, ageAt(p, s.world.year), { teaches: teachesHim(s, me, p) }));

export function teaching(s: State, me: Seat, p: Player): NonNullable<PlayerCard['teach']> {
  const now = me.lessons.get(p.id), all = courses(s, me, p), closed = s.contracts.get(p.id)?.loan ? 'He is on loan.' : p.traits.length >= LESSONS.traits ? `He has ${LESSONS.traits} habits. That is the most.` : !all.length ? 'There is nothing we could teach him.' : !now && !roomFor(s, me, p) ? `${personAt(s, me, hisTrainer(s, p)).name} works with ${LESSONS.men} men already.` : undefined;
  return { ...(now && { now: { trait: now.trait, weeks: Math.max(1, Math.ceil((Date.parse(now.ends) - Date.parse(s.today)) / (7 * DAY))) } }), options: all.map(({ trait, weeks, chance }) => ({ trait, weeks, hope: chance >= 0.65 ? 'good' : chance >= 0.4 ? 'even' : 'poor' })), ...(closed && !now && { closed }) };
}
/** Begins a lesson, or stops it. Gives what is wrong. */
export function teach(s: State, me: Seat, id: number, trait: Trait | null): string | undefined {
  const p = hisMan(s, me, id); if (!p) return 'He doesn’t play for you';
  if (trait === null) { me.lessons.delete(id); return undefined; }
  const t = teaching(s, me, p); if (t.now) return 'He is learning something already'; if (t.closed) return t.closed;
  const c = t.options.find((o) => o.trait === trait); if (!c) return 'He can’t learn that';
  // a coach's time is for a habit or for everything he does, not for both
  const at = roomOf(s, me).special, job = hisTrainer(s, p); if (at?.[job]) at[job] = at[job].filter((q) => q !== id);
  me.lessons.set(id, { player: id, trait: c.trait, began: s.today, ends: later(s.today, c.weeks * 7) }); return undefined;
}
export const lessonsDue = (s: State, date: string): boolean => s.seats.some((me) => [...me.lessons.values()].some((l) => l.ends <= date || !hisMan(s, me, l.player)));
/** Ends what is over: some have learned it, some have not */
export function endLessons(s: State, date: string): (Letter & { sender: string })[] {
  const letters: (Letter & { sender: string })[] = [];
  for (const me of s.seats) for (const l of [...me.lessons.values()]) {
    const p = hisMan(s, me, l.player); if (p && l.ends > date) continue;
    me.lessons.delete(l.player); if (!p) continue; // he was sold
    const c = courses(s, me, p).find((o) => o.trait === l.trait), got = !!c && learns(s.world.seed, l, c.chance);
    if (got) { p.traits = [...p.traits, l.trait]; (me.learned ??= []).push(p); }
    letters.push({ to: me.id, sender: SIGNS[hisTrainer(s, p)], link: 'squad', subject: got ? `${p.name} has learned it` : `${p.name} did not take to it`, body: got ? `He now ${l.trait}. You will see it in matches.` : `We tried for weeks, but he still plays his own way. "${l.trait[0]!.toUpperCase()}${l.trait.slice(1)}" is not for him yet. We can try again.` });
  }
  return letters;
}
