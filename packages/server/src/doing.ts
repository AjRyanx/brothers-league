/** What each of the eight is busy with today, and with which men. Everything here can also be read on another page. */
import { ageAt, FOCUS, isTrainer, type StaffJob, tierName } from '@bl/engine';
import type { Look } from '@bl/art';
import { manOf } from './buying.ts';
import { roomOf } from './people.ts';
import type { DoingView } from './protocol.ts';
import type { Seat, State } from './store.ts';
import { focusOf, pupils, special } from './training.ts';

export const DOING = { /** men on a card */ most: 4, /** energy below this is tired, as on the Team page */ tired: 78, /** matches before a rating says anything */ rated: 2 };
const many = (n: number): string => `${n} ${n === 1 ? 'match' : 'matches'}`;
export function doing(s: State, me: Seat, job: StaffJob): DoingView {
  const x = s.seasons.find((q) => q.clubs.has(me.club))!, { squad } = x.clubs.get(me.club)!, r = roomOf(s, me);
  const pick = (list: { id: number; note: string }[]): DoingView['men'] => list.slice(0, DOING.most).flatMap(({ id, note }) => { const m = manOf(s, id); return m ? [{ id, name: m.p.name, position: m.p.position, age: ageAt(m.p, s.world.year), look: JSON.parse(JSON.stringify(s.looks.get(id))) as Look /* as the file has it, where there is no -0 */, note, ...(m.club && { club: m.club.id }) }] : []; });
  const all = (title: string, list: { id: number; note: string }[], none: string): DoingView => ({ title, none, men: pick(list), more: Math.max(0, list.length - DOING.most) });
  if (isTrainer(job)) { const habit = pupils(s, me, job), f = focusOf(s, me, job); return { ...all('Extra training', [...habit.map((id) => ({ id, note: 'learns a habit' })), ...special(s, me, job).men.map((id) => ({ id, note: `${ageAt(squad.find((p) => p.id === id)!, s.world.year)} years` }))], 'Nobody gets extra training'), works: FOCUS[f].name }; }
  if (job === 'physio') {
    const own = squad.map((p) => ({ id: p.id, o: x.players.get(p.id)! })), hurt = own.filter((q) => q.o.injured).sort((a, b) => a.o.injured - b.o.injured); if (hurt.length) return all('Injured', hurt.map((q) => ({ id: q.id, note: `out ${many(q.o.injured)}` })), '');
    return all('Tired', own.filter((q) => q.o.energy < DOING.tired).sort((a, b) => a.o.energy - b.o.energy).map((q) => ({ id: q.id, note: `energy ${Math.round(q.o.energy)}` })), 'Nobody is injured or tired');
  }
  if (job === 'scout') return all('Follows', [...new Set([...(s.settings.watching?.[me.id] ?? []), ...(s.settings.follows?.[me.id] ?? [])].map((f) => f.player))].map((id) => ({ id, note: ((c) => c?.name ?? 'no club')(manOf(s, id)?.club) })), 'Follows nobody');
  if (job === 'analyst') return all('Last spoke about', (r.said ?? []).filter((c) => c.by === 'analyst' && manOf(s, c.player)).reverse().map((c) => ({ id: c.player, note: tierName(c.said) })), 'Has spoken about nobody yet');
  // the assistant: men who are fit and not in the eleven, those with the best ratings first
  const rated = squad.flatMap((p) => { const o = x.players.get(p.id)!; return me.sheet.xi.includes(p.id) || o.injured || o.banned || o.recent.length < DOING.rated ? [] : [{ id: p.id, v: o.recent.reduce((a, b) => a + b, 0) / o.recent.length }]; }).sort((a, b) => b.v - a.v);
  return all('Not in your eleven', rated.map((q) => ({ id: q.id, note: `rating ${q.v.toFixed(1)}` })), 'Nobody outside your eleven has played enough');
}
