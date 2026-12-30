/** Moving freely: men who change places while the team attacks, and three instructions for one man: run behind them, come short, roam free. */
import type { Tactics } from './types.ts';

/** Two slots whose men change places. When one leaves his, the other takes it, until the attack is over. */
export type Pair = [number, number];
/** the instructions that only mean something to a man who goes forward */
export const FREE = ['behind', 'short', 'roam'] as const;
/** The men he changes places with */
export const partnersOf = (tac: Pick<Tactics, 'swaps'>, slot: number): number[] => (tac.swaps ?? []).flatMap(([a, b]) => (a === slot ? [b] : b === slot ? [a] : []));
/** How he comes short: metres from his own goal line and from the left touchline. Near their box he stops doing it. */
export function comeShort(x: number, y: number, ball: number, across: number): [number, number] {
  const u = Math.max(0, Math.min(1, (84 - ball) / 10));
  return [x - Math.max(0, Math.min(13, (x - ball - 8) * 0.6)) * u, y + Math.max(-9, Math.min(9, (across - y) * 0.3)) * u];
}
/** Everything wrong with the pairs. Never trusts what it is given. */
export function swapProblems(swaps: unknown): string[] {
  if (swaps === undefined) return [];
  const slot = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) < 11;
  const ok = Array.isArray(swaps) && swaps.length <= 45 && swaps.every((p) => Array.isArray(p) && p.length === 2 && slot(p[0]) && slot(p[1]) && p[0] !== p[1]) && new Set(swaps.map((p) => [...p].sort((a, b) => a - b).join())).size === swaps.length;
  return ok ? [] : ['Unknown men who change places'];
}
