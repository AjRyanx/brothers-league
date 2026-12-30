/** Looking back: whether the analyst and the scout were right, and in which way they are usually wrong. Pure. Plan: Moneyball (v1), section 7. */
import type { Player } from '@bl/shared';
import { type Club, WORLD } from '../world/generate.ts';
import { lucky } from '../world/money.ts';
import type { PlayerSeason } from '../world/season.ts';

/** What sort of man somebody is, for finding out what a judge always gets wrong */
export const HABITS = { second: 'men from Division 2', young: 'men of 22 and younger', old: 'men of 30 and older', big: 'men from big clubs', small: 'men from small clubs', scorers: 'men who score more than others there', quick: 'quick and strong men' } as const;
export type Habit = keyof typeof HABITS;
export const LOOKBACK = {
  /** matches after which a signing, a profile and a word about somebody else's man are judged */ after: 12,
  /** in bars: a word this near was right */ right: 0.5,
  /** men until a pattern is looked for, how many of one kind, what share of them wrong the same way */ judged: 10, kind: 5, share: 0.6,
  /** and how unlikely it has to be by chance: so many times the usual spread. With 2 a third of all patterns were nothing but chance. */ sure: 2.8,
  /** points that count as too high or too low */ off: 1,
};
export function kindsOf(p: Player, o: PlayerSeason, age: number, club: Club | undefined): Habit[] {
  const body = (p.attributes.pace + p.attributes.strength) / 2 - (WORLD.athleticLevel + p.ability) / 2 + 2, size = club && club.division < 3 ? (WORLD.starters[club.division as 1 | 2](club.reputation) - WORLD.starters[club.division as 1 | 2](60)) / 8 : 0;
  return [...(club?.division === 2 ? ['second' as const] : []), ...(age <= 22 ? ['young' as const] : age >= 30 ? ['old' as const] : []), ...(size > 0.35 ? ['big' as const] : size < -0.35 ? ['small' as const] : []), ...(lucky(p, o) > 0.1 ? ['scorers' as const] : []), ...(p.position !== 'GK' && body > 3 ? ['quick' as const] : [])];
}
export interface Pattern { kind: Habit; high: boolean; n: number; of: number }
/** What he always gets wrong, once there are enough to say so. `miss`: how far above the truth he was. */
export function patternOf(all: readonly { kinds: readonly Habit[]; miss: number }[]): Pattern | undefined {
  if (all.length < LOOKBACK.judged) return undefined;
  let best: (Pattern & { by: number }) | undefined;
  const mean = (v: readonly { miss: number }[]) => v.reduce((a, m) => a + m.miss, 0) / Math.max(1, v.length), about = (v: readonly { miss: number }[]) => { const m = mean(v); return v.reduce((a, q) => a + (q.miss - m) ** 2, 0); };
  for (const kind of Object.keys(HABITS) as Habit[]) {
    const those = all.filter((m) => m.kinds.includes(kind)), rest = all.filter((m) => !m.kinds.includes(kind)); if (those.length < LOOKBACK.kind || rest.length < 3) continue;
    const apart = mean(those) - mean(rest), spread = Math.sqrt(((about(those) + about(rest)) / (all.length - 2)) * (1 / those.length + 1 / rest.length)), high = apart > 0, n = those.filter((m) => (high ? m.miss >= LOOKBACK.off : m.miss <= -LOOKBACK.off)).length, by = Math.abs(apart) / (spread || 1);
    if (by >= LOOKBACK.sure && n / those.length >= LOOKBACK.share && (!best || by > best.by)) best = { kind, high, n, of: those.length, by };
  }
  if (!best) return undefined; const { by: _, ...p } = best; return p;
}
