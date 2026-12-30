/** The player of the match: the highest rating of both teams, and what he did for it. Only for the ending on the screens, it is never saved. */
import { type Actor, type Match, measurePlayer } from '@bl/engine';
import type { Best } from './protocol.ts';

/** somebody who came on for the last minutes did not decide it */
const ENOUGH = 25;
const many = (n: number, one: string, more = `${one}s`): [number, string] => [n, n === 1 ? one : more];
export function bestOf(m: Match): Best {
  const all = [...m.P, ...m.gone], long = all.filter((a) => !a.came || (m.half > 2 ? 120 : 90) - a.came >= ENOUGH), him = long.reduce((a, b) => (b.rt > a.rt || (b.rt === a.rt && b.g > a.g) ? b : a));
  return { id: him.q.id!, side: him.t ? 1 : 0, rating: Math.round(him.rt * 10) / 10, did: whatHeDid(m, him).slice(0, 2) };
}
function whatHeDid(m: Match, a: Actor): [number, string][] {
  const x = measurePlayer(m, a.t, a.num), him = [] as [number, string][], them = m.st[1 - a.t]!, played = !m.gone.includes(a) && !a.came;
  if (a.g) him.push(many(a.g, 'goal'));
  if (a.a) him.push(many(a.a, 'assist'));
  // every shot on target that did not go in was his
  if (a.role === 'GK') { const saves = them.on - m.score[1 - a.t]!; if (played && saves > 0) him.push(many(saves, 'save')); }
  else {
    const won = many(x.won, 'tackle won', 'tackles won'), shots = many(x.shots, 'shot');
    for (const did of a.role === 'ST' || a.role === 'WG' || a.g ? [shots, won] : [won, shots]) if (did[0]) him.push(did);
  }
  if (x.passes) him.push([Math.round((x.completed / x.passes) * 100), '% passes']);
  return him;
}
