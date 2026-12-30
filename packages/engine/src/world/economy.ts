/** Two sizes of money. A league made before the change keeps the small one, so that its books still add up. A new one has real Premier League size. Every constant that is money says here what it is at real size. */
const all: [Record<string, unknown>, Record<string, unknown>, Record<string, unknown>][] = [];
let real = false;
export function priced<T extends object>(target: T, atReal: Partial<Record<keyof T, unknown>>): void {
  const t = target as Record<string, unknown>, small = Object.fromEntries(Object.keys(atReal).map((k) => [k, t[k]]));
  all.push([t, small, atReal as Record<string, unknown>]);
  if (real) Object.assign(t, atReal);
}
export function useEconomy(to: boolean): void { if (to === real) return; real = to; for (const [t, small, big] of all) Object.assign(t, real ? big : small); }
export const realMoney = (): boolean => real;
