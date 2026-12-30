/** The market slowly learns. Twice a year it looks at which signings turned out better than everybody thought, and from then on it pays more for what those men had in common. Pure. Plan: Moneyball (v1), section 8. */
import { createRng } from '@bl/shared';
import { DRAFTS, type Above, scoreOf } from '../analysis/profiles.ts';
import { FIGURES, type FigureId, fits, type Work } from '../analysis/figures.ts';

/** By figure: points of level the market adds for the man who is best at it, and takes from the one who is worst. Never below 0: what nobody wants gets cheap by itself, because the money stays the same */
export type Fashion = Record<FigureId, number>;
/** A signing that can be judged. `more`: points he turned out better than the market believed. `weight`: how much the others look at it. */
export interface Bought { work: Work; above: Above; more: number; weight: number }
export const FASHION = {
  /** figures that get dearer at a time */ at: 5, /** points for a figure if every good signing were best at it */ step: 0.55, /** what stays from last time. A trick nobody uses any more is cheap again after two to three seasons. */ keep: 0.75,
  /** how much more the good signings must have of it than ordinary ones */ common: 0.15, /** so many ordinary signings stand against every finding */ doubt: 3,
  /** a signing that turned out this many points better than believed counts double, and one that much worse not at all */ good: 4,
  /** points for one figure, and for one man, at the most */ most: 1.5, man: 4,
  /** signings with that figure until something is learned from them */ least: 5, /** a manager's signing is watched more closely than a computer club's */ manager: 5,
  /** matches until a signing is judged */ after: 10,
  /** a figure worth this much is news, until it is worth less than `cold` */ hot: 0.2, cold: 0.1, /** and this is much more */ much: 0.6,
  /** clubs that buy by numbers. They see a man more clearly, a high score draws them, and they look for the same men as a manager with a good profile. */ clubs: 4, eyes: 0.7, score: 2, draws: 65, /** and the chance that one of them bids for such a man too */ bids: 0.2,
};
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), side = (v: number) => (v - 50) / 50, KINDS_ = FIGURES.map((f, i) => ({ f, i, id: f.id as string }));
/** What the market believes about a man because of his numbers */
export function fashionOf(now: Fashion, work: Work, above: Above): number {
  let sum = 0; for (const { f, i, id } of KINDS_) { const v = above[i], t = now[id]; if (t && v !== null && v !== undefined && fits(f, work)) sum += t * side(v); }
  return cl(sum, -FASHION.man, FASHION.man);
}
/**
 * Looks back at the signings: what did the good ones have in common that ordinary ones do not have? The others copy it. How good one man turns out is mostly chance (about 3 points either way, and
 * a good profile brings half a point), so results alone teach nothing. They only decide how much a signing is copied: when a kind of man no longer beats his price, it goes out of fashion.
 */
export function learn(was: Fashion, all: readonly Bought[]): Fashion {
  const now: Fashion = {}; for (const [id, v] of Object.entries(was)) if (v * FASHION.keep >= 0.03) now[id] = v * FASHION.keep;
  if (all.length < FASHION.least) return now;
  const usual = all.reduce((a, b) => a + b.more, 0) / all.length, found: [string, number][] = [];
  for (const { f, i, id } of KINDS_) {
    let good = 0, size = 0, plain = 0, men = 0, n = 0;
    for (const b of all) { const v = b.above[i]; if (v === null || v === undefined || !fits(f, b.work)) continue; const w = b.weight * cl(1 + (b.more - usual) / FASHION.good, 0, 2); good += w * side(v); size += w; n++; if (b.weight === 1) { plain += side(v); men++; } }
    const common = (good - (size * plain) / (men + FASHION.doubt)) / (size + FASHION.doubt); if (n >= FASHION.least && common >= FASHION.common) found.push([id, common]);
  }
  for (const [id, v] of found.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, FASHION.at)) now[id] = Math.min(FASHION.most, (now[id] ?? 0) + v * FASHION.step);
  return now;
}
/** What clubs pay for, for the news: a figure comes in when it is worth something, and goes out when hardly anything is left */
export const hotIn = (was: readonly string[], now: Fashion): string[] => Object.keys(now).filter((id) => now[id]! >= (was.includes(id) ? FASHION.cold : FASHION.hot)).sort();
/** The clubs that buy by numbers, four of all computer clubs, the same as long as the league lives */
export function dataClubs(seed: string, clubs: readonly number[], managers: ReadonlySet<number>): number[] {
  return clubs.map((id) => ({ id, by: createRng(`numbers/${seed}/${id}`).next() })).sort((a, b) => a.by - b.by).filter((c) => !managers.has(c.id)).slice(0, FASHION.clubs).map((c) => c.id).sort((a, b) => a - b);
}
/** What such a club makes of a man: his score in the profile he fits best */
export const bestScore = (work: Work, above: Above): number | undefined => { const all = Object.values(DRAFTS).flatMap((d) => { const v = d.work === work ? scoreOf(d.parts, above) : undefined; return v === undefined ? [] : [v]; }); return all.length ? Math.max(...all) : undefined; };
/** The men a figure points to, for the news: clubs pay more for … */
export const MEN: Record<string, string> = {
  forwards: 'men who move their team forward', metres: 'men who run a lot', passes: 'men who pass a lot', arrived: 'men whose passes arrive', harder: 'men who find the hard pass', ahead: 'men who pass forward', box: 'men who pass into the box', lost: 'men who rarely lose the ball',
  chances: 'men who make chances', xa: 'men who make good chances', assists: 'men with many assists', part: 'men who have a part in every attack', crosses: 'men who cross a lot', crossed: 'men whose crosses arrive', past: 'men who go past opponents', duel: 'men who win their dribbles', fouled: 'men who win free kicks',
  shots: 'men who shoot a lot', target: 'men who hit the target', xg: 'men who get good shots', goals: 'goalscorers', finish: 'men who score from little', tackles: 'ball-winners', tackled: 'men who win their tackles', cut: 'men who cut out passes', high: 'men who win the ball high', clears: 'men who clear the ball',
  heads: 'men who are strong in the air', beaten: 'men who are hard to get past', fouls: 'men who rarely foul', kept: 'keepers who keep goals out', saved: 'keepers who save much', faced: 'keepers with little to do', claims: 'keepers who take crosses', dropped: 'keepers who drop nothing', sweeps: 'keepers who come out', team: 'men from big clubs',
};
