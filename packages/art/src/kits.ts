/** Kits: four for every club, twelve patterns, and the rule that decides who changes. */
import { createRng } from '@bl/shared';
import { apart, contrast, mix, textOn } from './colour.ts';

export const KIT_PATTERNS = ['plain', 'stripes', 'hoops', 'halves', 'sash', 'pinstripes', 'chevron', 'sleeves', 'centre stripe', 'quarters', 'fade', 'check'] as const;
export type KitPattern = (typeof KIT_PATTERNS)[number];
export interface Kit { pattern: KitPattern; shirt: string; second: string; sleeve: string; shorts: string; sock: string; number: string; collar: string }
export interface Kits { home: Kit; away: Kit; third: Kit; keeper: Kit }
export type Wears = keyof Kits;
/** The pattern in a figure's own coordinates: a shirt from x 16 to 48 and y 50 to 93 */
export function patternSvg(k: Kit): string {
  const c = k.second, bars = (xs: number[], w: number) => xs.map((x) => `<path d="M${x} 48h${w}v46h${-w}z" fill="${c}"/>`).join('');
  switch (k.pattern) {
    case 'stripes': return bars([19.5, 29.5, 39.5], 5);
    case 'pinstripes': return bars([19, 23.2, 27.4, 31.6, 35.8, 40, 44.2], 0.9);
    case 'centre stripe': return bars([27.5], 9);
    case 'hoops': return [54, 66, 78, 90].map((y) => `<path d="M14 ${y}h36v6H14z" fill="${c}"/>`).join('');
    case 'halves': return `<path d="M32 48h18v46H32z" fill="${c}"/>`;
    case 'quarters': return `<path d="M32 48h18v23H32zM14 71h18v23H14z" fill="${c}"/>`;
    case 'sash': return `<path d="M17 50h9l22 36v9h-6z" fill="${c}"/>`;
    case 'chevron': return `<path d="M14 58l18 13 18-13v8L32 79 14 66z" fill="${c}"/>`;
    case 'fade': return Array.from({ length: 11 }, (_, i) => `<path d="M14 ${50 + i * 4}h36v4.2H14z" fill="${c}" opacity="${(i * 0.09).toFixed(2)}"/>`).join('');
    case 'check': return Array.from({ length: 24 }, (_, i) => [i % 4, Math.floor(i / 4)] as const).filter(([x, y]) => (x + y) % 2).map(([x, y]) => `<path d="M${16 + x * 8} ${50 + y * 7.4}h8v7.4h-8z" fill="${c}"/>`).join('');
    default: return '';
  }
}
/** How much of the shirt the second colour covers */
const COVER: Record<KitPattern, number> = { plain: 0, stripes: 0.47, hoops: 0.5, halves: 0.5, sash: 0.24, pinstripes: 0.2, chevron: 0.2, sleeves: 0.1, 'centre stripe': 0.28, quarters: 0.5, fade: 0.42, check: 0.5 };
/** The colour a shirt has from far away */
export const looksLike = (k: Kit): string => mix(k.shirt, k.second, COVER[k.pattern]);
/** Two shirts clash below this difference, for anybody's eyes */
export const CLASH = 26;
export const kitDistance = (a: Kit, b: Kit): number => Math.min(apart(looksLike(a), looksLike(b)), apart(a.shirt, b.shirt) + (a.pattern === b.pattern ? 0 : 12));
const NEUTRAL_AWAY = ['#ffffff', '#1a1d24', '#f2c230', '#87c5ea', '#e8632b', '#2f8f6b', '#6b3fa0'], KEEPERS = ['#2fa57a', '#f08a1d', '#8a7ad0', '#d9dd3a', '#e85d9e', '#4a4f5a', '#35b5d8'];
const best = <T>(items: readonly T[], score: (x: T) => number): T => items.reduce((a, b) => (score(b) > score(a) + 1e-9 ? b : a));
function build(shirt: string, second: string, pattern: KitPattern, shorts: string, sock: string): Kit {
  const base = pattern === 'plain' || pattern === 'sleeves' ? shirt : mix(shirt, second, COVER[pattern] > 0.4 ? 0.5 : 0.1);
  return { pattern, shirt, second, sleeve: pattern === 'sleeves' ? second : shirt, shorts, sock, collar: second, number: contrast(second, base) >= 2.6 ? second : textOn(base) };
}
export function makeKits(key: string, [a, b]: readonly [string, string]): Kits {
  const rng = createRng(`kit/${key}`), second = contrast(a, b) < 1.25 ? textOn(a) : b, pattern = rng.pick([...KIT_PATTERNS, 'plain', 'stripes', 'sleeves'] as const);
  const home = build(a, second, pattern, rng.next() < 0.6 ? second : a, rng.next() < 0.5 ? a : second);
  // the away shirt is the club's other colour where that is different enough, otherwise a neutral one
  const away = best([second, ...NEUTRAL_AWAY], (c) => Math.min(60, kitDistance(home, build(c, a, 'plain', c, c))) + (c === second ? 18 : c === '#ffffff' ? 6 : 0)), awayKit = build(away, contrast(away, a) > 1.4 ? a : textOn(away), rng.pick(['plain', 'plain', 'chevron', 'pinstripes', 'sleeves'] as const), away, away);
  const third = best(NEUTRAL_AWAY, (c) => Math.min(...[home, awayKit].map((k) => kitDistance(k, build(c, a, 'plain', c, c))))), thirdKit = build(third, textOn(third), 'plain', third, third);
  const keeper = best(KEEPERS, (c) => Math.min(...[home, awayKit, thirdKit].map((k) => kitDistance(k, build(c, c, 'plain', c, c)))) + rng.next() * 6);
  return { home, away: awayKit, third: thirdKit, keeper: build(keeper, textOn(keeper), 'plain', mix(keeper, '#101318', 0.35), keeper) };
}
/** What the away side wears against a home kit: its own home kit if it can, then away, then third */
export function awayChoice(home: Kits, away: Kits): Wears {
  const order = (['home', 'away', 'third'] as const).map((w) => [w, kitDistance(home.home, away[w])] as const);
  return (order.find(([, d]) => d >= CLASH) ?? best(order, (x) => x[1]))[0];
}
/** Keepers change too: from their own team, the other team and each other */
export function keeperKit(own: Kit, other: Kit, first: Kit, not?: Kit): Kit {
  const all = [first, ...KEEPERS.map((c) => build(c, textOn(c), 'plain', mix(c, '#101318', 0.35), c))], worst = (k: Kit) => Math.min(...[own, other, ...(not ? [not] : [])].map((x) => kitDistance(k, x)));
  return worst(first) >= CLASH ? first : best(all, worst);
}
const SHIRT = 'M30 12L42 8Q50 16 58 8L70 12L92 30L80 44L72 37V92H28V37L20 44L8 30Z';
let uid = 0;
/** A kit laid flat */
export function kitSvg(k: Kit, width: number, label = 'Kit'): string {
  const i = `k${uid++}`;
  return `<svg class="kit" width="${width}" height="${Math.round(width * 1.5)}" viewBox="0 0 100 150" role="img" aria-label="${label}"><clipPath id="${i}"><path d="M28 9H72V92H28Z"/></clipPath><path d="${SHIRT}" fill="${k.sleeve}"/><path d="M28 12.500L42 8Q50 16 58 8L72 12.500V92H28Z" fill="${k.shirt}"/><g clip-path="url(#${i})"><g transform="translate(6 -90) scale(1.375 1.96)">${patternSvg(k)}</g></g><path d="M42 8Q50 16 58 8L55 6Q50 11 45 6Z" fill="${k.collar}"/><path d="${SHIRT}" fill="none" stroke="#0004" stroke-width="1.5"/><path d="M30 98H70L74 126H53L50 112L47 126H26Z" fill="${k.shorts}" stroke="#0004" stroke-width="1.5"/><path d="M31 132h13v16H31zM56 132h13v16H56z" fill="${k.sock}" stroke="#0004"/></svg>`;
}
