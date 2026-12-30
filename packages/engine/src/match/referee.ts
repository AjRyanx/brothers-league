/**
 * The referee's rulebook: Laws of the Game 2026/27 (Laws 5 and 12), with the Premier League's high threshold for a foul.
 * Pure: he sees what happened in a challenge and says what the Laws make of it. No luck in here, so the same challenge always gets the same decision.
 */
export interface Challenge {
  /** `hold`: he pulls or pushes and does not go for the ball. `air`: in a duel for a high ball. */
  how: 'tackle' | 'hold' | 'air' | 'keeper';
  /** how hard he goes in and how late he is, from 0 (hardly a touch) to 1 and more */
  force: number;
  /** where, seen by the side that is fouled: metres from its own goal line, and across the pitch */
  X: number; y: number;
  /** what he stops: 0 nothing much, 1 a promising attack, 2 an obvious chance to score */
  chance: 0 | 1 | 2;
  /** fouls of his since the last card he saw */
  earlier: number;
}
export interface Limits { /** below this it is normal contact, and play goes on */ fair: number; reckless: number; excess: number; /** the foul that makes it persistent: 4 is the fourth */ persist: number }
export type Why = 'dangerous' | 'chance' | 'reckless' | 'promising' | 'persistent';
export interface Ruling { foul: boolean; penalty: boolean; card: 0 | 1 | 2; why?: Why; /** reckless whatever else it was: that card is shown even when a goal follows */ reckless: boolean }

export const inBox = (X: number, y: number): boolean => X > 105 - 16.5 && Math.abs(y - 34) < 20.16;

export function judge(c: Challenge, at: Limits): Ruling {
  const penalty = inBox(c.X, c.y), reckless = c.force >= at.reckless, plays = c.how !== 'hold', say = (card: 0 | 1 | 2, why?: Why): Ruling => ({ foul: true, penalty, card, reckless, ...(why && { why }) });
  if (c.force < at.fair) return { foul: false, penalty: false, card: 0, reckless: false };
  // excessive force, or a danger to the other man: serious foul play
  if (c.force >= at.excess) return say(2, 'dangerous');
  // an obvious chance: red. Only a yellow when there is a penalty for it and he went for the ball
  if (c.chance === 2) return say(penalty && plays ? 1 : 2, 'chance');
  if (reckless) return say(1, 'reckless');
  // a promising attack: yellow, unless there is a penalty for it and he went for the ball
  if (c.chance === 1 && !(penalty && plays)) return say(1, 'promising');
  if (c.earlier + 1 >= at.persist) return say(1, 'persistent');
  return say(0);
}
/** The card once advantage was played. The attack went on, so nothing was stopped. New for 2026/27: nobody is booked for an obvious chance when the goal is scored all the same. */
export function afterAdvantage(r: Ruling, goal: boolean): Ruling {
  if (r.why === 'chance') return r.reckless ? { ...r, card: 1, why: 'reckless' } : { ...r, card: goal ? 0 : 1 };
  return r.why === 'promising' ? { ...r, card: 0 } : r;
}
/** Does he let play go on? Never in the box, where the penalty is worth more, and not when somebody has to go, unless a goal is on. */
export const mayPlayOn = (r: Ruling, c: Challenge, sentOff: boolean): boolean => !r.penalty && r.why !== 'dangerous' && (!sentOff || c.chance === 2) && (c.chance > 0 || c.X > 60);

/** what a card was for, in words that go after "booked for" */
export const REASONS: Record<Why, (him: string) => string> = {
  dangerous: (h) => `a dangerous tackle on ${h}`, chance: (h) => `denying ${h} a clear chance`, reckless: (h) => `a reckless foul on ${h}`,
  promising: (h) => `stopping a promising attack by ${h}`, persistent: () => 'one foul too many',
};
