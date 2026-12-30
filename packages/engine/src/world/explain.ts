/** Why a player shows what he shows, in plain words. Every sentence rests on something that happened. Plan: Emergent Player Quality 7. */
import { type ConditionKey, type Player, UNIT_OF } from '@bl/shared';
import { CONDITIONS, needIn, reasons, type Scores } from '../players/conditions.ts';
import { type Memory, understanding } from './memory.ts';
import type { Season } from './season.ts';

export interface Reason { condition: ConditionKey; /** points against an ordinary day */ pull: number; text: string }
const pct = (v: number) => `${Math.round(Math.abs(v - 1) * 100)}%`;
/** `s` is one match's conditions, or an average over several */
export function explain(season: Season, p: Player, s: Scores): Reason[] {
  const m = season.players.get(p.id)!.memory, club = [...season.clubs.values()].find((c) => c.squad.includes(p))!, boss = season.bosses.get(club.id)!;
  return reasons(p.needs, s).map(({ condition, pull }) => ({ condition, pull, text: say(condition, pull >= 0) }));
  function say(c: ConditionKey, good: boolean): string {
    const need = needIn(p.needs, c), jobs = new Set(m.jobs).size, mate = m.partner === undefined ? undefined : club.squad.find((q) => q.id === m.partner), bond = mate ? Math.round(understanding(season.pairs, p.id, mate.id)) : 0;
    // nothing has happened yet, so nothing may be claimed
    if (!m.seen && c === 'role' && need !== 'freedom') return good ? 'the job suits his strengths' : 'the job he is given does not suit his strengths';
    if (!m.seen && (c === 'confidence' || need === 'the ball' || need === 'space' || need === 'backing')) return 'he has not played yet this season';
    if (need === 'freedom') return good ? 'his job lets him go forward' : 'his job keeps him tied down';
    if (c === 'role') return good ? `a settled job: ${m.jobs.at(-1)?.split('/')[1] ?? 'the same role'}${jobs > 1 ? ` in ${m.jobs.filter((j) => j === m.jobs.at(-1)).length} of his last ${m.jobs.length} starts` : ' every week'}` : jobs > 1 ? `${jobs} different jobs in his last ${m.jobs.length} starts` : 'the job he is given does not suit his strengths';
    if (need === 'the ball') return m.ball >= 1 === good && pct(m.ball) !== '0%' ? `${pct(m.ball)} ${good ? 'more' : 'less'} of the ball than usual for his position` : good ? 'plenty of the ball over the season' : 'too little of the ball over the season';
    if (need === 'space') return good ? 'teammates play him into space often' : 'he is rarely played into space';
    if (c === 'style') return good ? `the club's style (${boss.system.preset}) suits his strengths` : `the club's style (${boss.system.preset}) asks for things he is not strong at`;
    if (need === 'backing') return good ? 'his manager keeps picking him after poor matches' : m.trust < 0.45 ? 'he was left out after poor matches' : 'he does not feel his manager’s backing yet';
    if (c === 'coach') return good ? `a coach who is good with the ${UNIT_OF[p.position].toLowerCase()}` : boss.tenure < 10 ? 'a new system that is still being learned' : `a coach who is weaker with the ${UNIT_OF[p.position].toLowerCase()}`;
    if (need === 'a leader') return good ? 'a strong leader beside him' : 'no real leader near him';
    if (c === 'people') return good ? `he and ${mate?.name ?? 'the men around him'} know each other's game${mate ? ` (${bond} of 100)` : ''}` : `he hardly knows the men around him${mate ? ` (closest: ${mate.name}, ${bond} of 100)` : ''}`;
    if (need === 'the big stage') return good ? 'plenty of big matches' : 'too few matches that mean something';
    return good ? 'he is playing better than expected, and knows it' : 'his matches have gone worse than expected';
  }
}
/** His conditions averaged over the matches he has played */
export function usualScores(m: Memory): Scores {
  const out = { ...m.scores };
  if (m.history.length) for (const c of CONDITIONS) out[c] = m.history.reduce((a, h) => a + h.scores[c], 0) / m.history.length;
  return out;
}
