/** A coach teaches one man one habit, over weeks, and it can fail. The first, small kind of training (Wing Play, step 6). The outcome comes from the seed, so asking again on the same day changes nothing. */
import { createRng, type Player, type Trait, UNIT_OF } from '@bl/shared';
import { TRAITS } from '../match/roles.ts';
import { canHave } from '../players/conditions.ts';
import type { Profile } from '../tactics/manager.ts';

export interface Lesson { player: number; trait: Trait; began: string; ends: string }
export interface Course { trait: Trait; weeks: number; chance: number }
export const LESSONS = { /** habits one man can have */ traits: 3, /** men one coach works with at the same time, those without a habit too (training.ts) */ men: 3 };
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Everything he could learn, the most promising first. What he is good at, his age and the coach decide how long it takes and how likely it is. */
export function coursesFor(p: Player, age: number, coach: Pick<Profile, 'teaches'>): Course[] {
  if (p.traits.length >= LESSONS.traits) return [];
  const teach = coach.teaches[UNIT_OF[p.position]] - 0.5, old = age - 24;
  return (Object.keys(TRAITS) as Trait[]).filter((t) => t !== 'avoids his weaker foot' && !p.traits.includes(t) && canHave(p, t)).map((trait) => {
    const needs = TRAITS[trait].needs, fit = needs.length ? needs.reduce((n, k) => n + p.attributes[k], 0) / needs.length - p.ability : 0;
    return { trait, weeks: Math.round(cl(9 + old * 0.35 - teach * 6 - fit * 0.1, 5, 14)), chance: cl(0.6 + fit * 0.03 + teach * 0.5 - old * 0.025, 0.1, 0.95) };
  }).sort((a, b) => b.chance - a.chance || (a.trait < b.trait ? -1 : 1));
}
/** Has he got it, now that the weeks are over? */
export const learns = (seed: string, l: Lesson, chance: number): boolean => createRng(`lesson/${seed}/${l.player}/${l.trait}/${l.began}`).next() < chance;
