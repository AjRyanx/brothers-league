/** Centre-backs: carrying the ball out, going with a striker who comes short or passing him on, and what the partner does meanwhile. Pure rules, the match asks them. Attributes are given as they are, 0 to 100, or `reads` from 0 to 1. Plan: Every Position 5 and 6. */
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** What it is worth to him to take it forward himself. `likes`: his playstyle. An ordinary man neither looks for it nor avoids it: composure and dribbling decide. With an opponent close it is worth less than nothing. */
export function carries(s: { likes: number; cool: number; feet: number; /** metres free in front of him */ ahead: number; /** team-mates who stay behind him */ behind: number; /** metres from his own goal */ x: number }): number {
  if (s.x < 14 || s.x > 80 || (s.x > 44 && s.behind < 2)) return 0;
  const nerve = cl((s.cool + s.feet) / 2 - 60, -25, 25);
  return (0.034 * s.likes + 0.0006 * nerve) * cl((s.ahead - 3.5) / 4.5, -0.6, 1);
}
/** How much more he looks forward than an ordinary centre-back: passing first, then vision */
export const looksUp = (passing: number, vision: number): number => cl(passing * 0.65 + vision * 0.35 - 70, -22, 22) * 0.0026;
export interface Short {
  /** metres he has come in front of their line */ front: number;
  /** the other centre-back is away already */ alone: boolean;
  /** a midfielder is there to take him */ helped: boolean;
  /** 0 to 1 */ reads: number;
  /** -1 to 1: his playstyle, his job and how the team marks */ likes: number;
}
/** Is it right to go with him? Not when the partner is gone, not when somebody else has him, and not all the way into midfield. */
export const shouldGo = (s: Pick<Short, 'front' | 'alone' | 'helped'>): boolean => !s.alone && !s.helped && s.front < 12;
/** How likely he is to go with a striker who comes short. A man who reads the game does what is right, another one does what he likes. */
export const goesWith = (s: Short): number => cl(0.42 + (shouldGo(s) ? 1 : -1) * (0.04 + 0.4 * s.reads) + s.likes * (0.42 - 0.12 * s.reads), 0.02, 0.98);
/** How much of the covering a man does when his partner has left: 1 is all of it. A man who wants his own duel does little of it. */
export const dropsIn = (likes: number, reads: number): number => cl(0.55 + 0.45 * reads - 1.1 * Math.max(0, likes) + 0.15 * Math.max(0, -likes), 0.1, 1);
