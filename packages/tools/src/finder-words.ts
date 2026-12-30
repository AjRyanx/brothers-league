/** What the finder found, in the words of the game's own screens. Pure. */
import { IDEA, PIECES, PLAN } from '../../client/src/words.ts';
import type { Sum } from './finder-search.ts';
import { type Genes, mean, points, traitsOf, unsure } from './finder-search.ts';

/** `press=2` as "How hard you press: Hunt" */
export function plainly(name: string): string {
  const [key, value] = name.split('=') as [string, string | undefined], idea = /^idea: (.*)$/.exec(name);
  if (idea) return `Idea: ${(IDEA as Record<string, { name?: string }>)[idea[1]!]?.name ?? idea[1]}`;
  if (key === 'backsStay') return `Full-backs: ${value === 'true' ? 'Stay back' : 'Free to go'}`;
  if (value === undefined) return name.replace(/^./, (c) => c.toUpperCase());
  const p = PLAN.find((x) => x.key === key);
  if (p) return `${p.name}: ${(p.options as readonly (readonly [unknown, string, string])[]).find((o) => String(o[0]) === value)?.[1] ?? value}`;
  const s = key.startsWith('set ') && PIECES.find((x) => x.key === key.slice(4));
  if (s) return `${s.name}: ${s.options.find((o) => String(o[0]) === value)?.[1] ?? value}`;
  return `Shape ${key}: ${value}`;
}
export const signed = (v: number, digits = 2): string => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`;
export const share = (s: Sum, k: 'w' | 'd' | 'l'): string => `${Math.round((100 * s[k]) / Math.max(1, s.n))}%`;
export const numbers = (s: Sum) => { const p = points(s); return { points: p.v, pointsSe: p.se, season: Math.round(p.v * 38), scored: s.gf / Math.max(1, s.n), conceded: s.ga / Math.max(1, s.n), made: s.xf / Math.max(1, s.n), allowed: s.xa / Math.max(1, s.n), energy: s.energy / Math.max(1, s.n), value: mean(s), valueSe: unsure(s) }; };
/** Everything about a tactic that is not normal, apart from the shapes and the men */
export const instructionsOf = (g: Genes): string[] => [...traitsOf(g).keys()].filter((k) => (k.includes('=') && !k.includes('the ball=')) || k.startsWith('idea: ')).map(plainly);
