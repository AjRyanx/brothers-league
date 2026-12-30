/** Badges built from parts: 8 shapes, 10 patterns, 30 symbols. All original. */
import { createRng } from '@bl/shared';
import { contrast, textOn } from './colour.ts';

export const SHAPES_OF_BADGE = {
  shield: 'M10 8H90V58Q90 92 50 112Q10 92 10 58Z', circle: 'M50 14A45 45 0 1 1 49.9 14Z', hexagon: 'M50 6L94 30V88L50 112L6 88V30Z', crest: 'M50 6Q70 18 92 16Q96 78 50 112Q4 78 8 16Q30 18 50 6Z',
  pennant: 'M12 8H88V84L50 112L12 84Z', square: 'M20 8H80Q92 8 92 20V98Q92 110 80 110H20Q8 110 8 98V20Q8 8 20 8Z', diamond: 'M50 4L96 59L50 114L4 59Z', oval: 'M50 5C78 5 88 30 88 59S78 113 50 113S12 88 12 59S22 5 50 5Z',
} as const;
export type BadgeShape = keyof typeof SHAPES_OF_BADGE;
export const BADGE_PATTERNS = {
  plain: '', halves: 'M50 0H100V120H50Z', quarters: 'M50 0H100V59H50ZM0 59H50V120H0Z', stripes: 'M14 0h12v120H14zM38 0h12v120H38zM62 0h12v120H62zM86 0h12v120H86z', band: 'M0 86H100V99H0Z', chevron: 'M0 104L50 70L100 104V120H0Z',
  sash: 'M0 8L0 34L100 112V86Z', chief: 'M0 0H100V28H0Z', cross: 'M42 0H58V120H42ZM0 51H100V67H0Z', border: 'M0 0H100V120H0ZM50 20C28 20 20 38 20 59S28 98 50 98S80 80 80 59S72 20 50 20Z',
} as const;
export type BadgePattern = keyof typeof BADGE_PATTERNS;
const ring = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const spokes = (n: number, r0: number, r1: number, w: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, u = [Math.sin(a), -Math.cos(a)] as const, v = [Math.cos(a), Math.sin(a)] as const, q = (r: number, s: number) => `${(50 + u[0] * r + v[0] * s).toFixed(1)} ${(59 + u[1] * r + v[1] * s).toFixed(1)}`; return `M${q(r0, -w)}L${q(r1, -w * 0.35)}L${q(r1, w * 0.35)}L${q(r0, w)}z`; }).join('');
const starPoints = (n: number, r: number, k: number) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * 2 * Math.PI, q = i % 2 ? r * k : r; return `${(50 + Math.sin(a) * q).toFixed(1)} ${(59 - Math.cos(a) * q).toFixed(1)}`; }).join('L') + 'z';
/** Each symbol sits in the middle of a badge, about 52 wide around (50, 59) */
export const SYMBOLS = {
  tree: 'M50 30l18 24H58l14 18H55v14H45V72H28l14-18H32z', waves: 'M20 42q7.500-9 15 0t15 0 15 0 15 0v8q-7.500 9-15 0t-15 0-15 0-15 0zM20 57q7.500-9 15 0t15 0 15 0 15 0v8q-7.500 9-15 0t-15 0-15 0-15 0zM20 72q7.500-9 15 0t15 0 15 0 15 0v8q-7.500 9-15 0t-15 0-15 0-15 0z', ship: 'M47 30h5v32h-5zM54 34l20 26H54zM45 38v22H28zM26 66h48l-9 16H35z',
  mountain: 'M22 82l20-38 10 16 8-12 18 34z', crown: 'M26 44l12 14 12-22 12 22 12-14-5 34H31z', gear: `${spokes(8, 14, 27, 8)}${ring(50, 59, 19)}${ring(50, 59, 8)}`,
  gull: 'M22 48q16-12 28 6 12-18 28-6-16 0-24 18l-4 14-4-14q-8-18-24-18z', gate: 'M28 38h8v6h8v-6h12v6h8v-6h8v46H60V68a10 10 0 0 0-20 0v16H28z',
  anchor: `${ring(50, 37, 7)}${ring(50, 37, 3)}M47 43h6v7h10v6H53v20q10-1 13-10l-5 1 8-12 8 13-5-1q-5 16-22 18q-17-2-22-18l-5 1 8-13 8 12-5-1q3 9 13 10V56H37v-6h10z`, lighthouse: 'M43 42h14l5 42H38zM41 36h18v5H41zM44 28h12v7H44zM22 26l18 5v3l-18 3zM78 26l-18 5v3l18 3z', tower: 'M30 32h9v7h7v-7h8v7h7v-7h9v14l-6 6v32H57V72a7 7 0 0 0-14 0v12H36V52l-6-6z',
  bridge: 'M20 52h60v8h-4v20h-8V74a8 8 0 0 0-16 0v6h-4v-6a8 8 0 0 0-16 0v6h-8V60h-4zM28 44h5v8h-5zM47 44h5v8h-5zM66 44h5v8h-5z', star: starPoints(5, 29, 0.42), sun: `${spokes(12, 17, 29, 4)}${ring(50, 59, 14)}`,
  acorn: 'M48 31h4v8q18 1 20 13H28q2-12 20-13zM31 56h38q0 20-19 31Q31 76 31 56z', rose: [0, 1, 2, 3, 4].map((i) => ring(50 + Math.sin(i * 1.2566) * 15, 59 - Math.cos(i * 1.2566) * 15, 11)).join(''), key: `${ring(50, 41, 13)}${ring(50, 41, 6)}M46.500 53h7v33h-7zM53 70h11v6H53zM53 79h8v6h-8z`,
  hammers: 'M30 36l12-6 6 11-4 2 26 40-7 5-26-41-4 2zM70 36l-12-6-5 9 5 9 9-1zM47 56l-17 27 7 5 15-24z', wheat: 'M48 40h4v46h-4zM50 28q6 6 0 14q-6-8 0-14zM46 52q-12-1-13-12q12 0 13 12zM54 52q12-1 13-12q-12 0-13 12zM46 65q-12-1-13-12q12 0 13 12zM54 65q12-1 13-12q-12 0-13 12zM46 78q-12-1-13-12q12 0 13 12zM54 78q12-1 13-12q-12 0-13 12z',
  fish: `M22 59q16-19 38-10l16-10-4 20 4 20-16-10q-22 9-38-10z${ring(34, 56, 2.6)}`, bull: 'M22 34q2 14 14 14q14-5 28 0q12 0 14-14q8 16-8 23l-4 4q-2 17-9 26H43q-7-9-9-26l-4-4q-16-7-8-23zM41 60l6 5-6 2zM59 60l-6 5 6 2z', wolf: 'M28 30l13 12h18l13-12 2 26-9 9-10 22H45L35 65l-9-9zM38 54l8 5-7 3zM62 54l-8 5 7 3zM46 76h8l-4 5z',
  fox: 'M24 34l16 9h20l16-9-4 26-22 27-22-27zM37 55l8 5-8 1zM63 55l-8 5 8 1zM50 72l-5 5 5 5 5-5z', owl: `M30 32l10 6h20l10-6v32q0 20-20 23q-20-3-20-23z${ring(41, 53, 7.5)}${ring(59, 53, 7.5)}${ring(41, 53, 3)}${ring(59, 53, 3)}M50 60l4 6-4 5-4-5z`, arrow: 'M50 28l18 20H56v30l8 9H53v-6h-6v6H36l8-9V48H32z',
  flame: 'M52 28q3 14 13 22t6 22q-4 14-21 15q-17-1-21-15q-2-12 9-22q0 8 5 9q-1-17 9-31zM50 62q-9 8-7 15q2 6 7 6t7-6q2-7-7-15z', bell: `M46 32h8v5q15 4 15 23v12l6 8H25l6-8V60q0-19 15-23z${ring(50, 84, 5)}`, wheel: `${ring(50, 59, 28)}${ring(50, 59, 21)}${spokes(8, 5, 23, 2.4)}`,
  horseshoe: 'M30 34h11l-3 24a12 13 0 0 0 24 0l-3-24h11l4 26a24 25 0 0 1-48 0z', windmill: 'M45 58h10l5 28H40zM50 56l-5-5 14-25 9 6zM50 56l5-5 25 14-6 9zM50 56l5 5-3 3-7-3zM50 56l-5 5-25-14 6-9z',
} as const;
export type BadgeSymbol = keyof typeof SYMBOLS;
export interface Badge { shape: BadgeShape; pattern: BadgePattern; symbol: BadgeSymbol; colours: [string, string]; founded?: number }
/** Symbols that fit a club's town or nickname. The first word found wins. */
const FITS: [RegExp, BadgeSymbol[]][] = [
  [/harbour|quay/i, ['ship', 'anchor']], [/coldwater|tidewell/i, ['waves', 'lighthouse']], [/greywater|colne/i, ['fish', 'waves']], [/millbridge|marlow/i, ['bridge', 'wheel']], [/ironbridge/i, ['hammers', 'gear']], [/northwick/i, ['gear', 'hammers']], [/saltmarsh/i, ['gull']], [/skelby/i, ['fish', 'ship']],
  [/ashmere|harrowgate|forest/i, ['tree']], [/oakhampton/i, ['acorn', 'tree']], [/highmoor|blackrock/i, ['mountain']], [/upton|carrow|moor|heath/i, ['horseshoe', 'mountain']], [/westgate/i, ['gate']], [/kingsholt/i, ['crown']], [/dunmore/i, ['tower']], [/ravensworth/i, ['owl', 'tower']], [/beacon/i, ['flame']], [/thornbury|whitcombe/i, ['rose']], [/larkfield/i, ['sun', 'gull']],
  [/fallowfield/i, ['wheat']], [/hollins/i, ['windmill']], [/stonebeck/i, ['hammers', 'arrow']], [/ferndown/i, ['fox']], [/brackenford/i, ['bull']], [/redcliffe/i, ['lighthouse', 'gull']], [/lynton/i, ['wolf', 'star']], [/wexcombe/i, ['bell']], [/eastleigh/i, ['ship']], [/pennard/i, ['key', 'horseshoe']], [/silverdale/i, ['star', 'arrow']], [/penhallow/i, ['hammers', 'key']], [/severn/i, ['anchor']], [/amberley/i, ['wheel', 'sun']], [/drayford/i, ['bull', 'horseshoe']],
];
/** The symbol must stand out from the badge behind it */
export const readable = (b: Badge): boolean => contrast(b.colours[0], b.colours[1]) >= 1.9;
export const same = (a: Badge, b: Badge) => a.shape === b.shape && a.symbol === b.symbol && a.colours[0] === b.colours[0];
/** A badge somebody put together himself. Nothing where it is not one. */
export function cleanBadge(b: Badge | undefined): Badge | undefined {
  if (!b || !Object.hasOwn(SHAPES_OF_BADGE, b.shape) || !Object.hasOwn(BADGE_PATTERNS, b.pattern) || !Object.hasOwn(SYMBOLS, b.symbol) || !Array.isArray(b.colours) || b.colours.length !== 2 || !b.colours.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) return undefined;
  return { shape: b.shape, pattern: b.pattern, symbol: b.symbol, colours: [b.colours[0], b.colours[1]] };
}
/** One badge for each club, never two alike */
export function makeBadges(clubs: readonly { name: string; colours: readonly [string, string] }[], key: string): Badge[] {
  const out: Badge[] = [], symbols = Object.keys(SYMBOLS) as BadgeSymbol[], shapes = Object.keys(SHAPES_OF_BADGE) as BadgeShape[], used = new Map<BadgeSymbol, number>();
  for (const c of clubs) {
    const rng = createRng(`badge/${key}/${c.name}`), fits = FITS.find(([r]) => r.test(c.name))?.[1] ?? [rng.pick(symbols)], symbol = fits.reduce((a, b) => ((used.get(b) ?? 0) < (used.get(a) ?? 0) ? b : a));
    const second = contrast(c.colours[0], c.colours[1]) >= 1.9 ? c.colours[1] : textOn(c.colours[0]);
    let badge: Badge;
    do badge = { shape: rng.pick(shapes), pattern: rng.pick(['plain', 'plain', ...(Object.keys(BADGE_PATTERNS) as BadgePattern[])]), symbol, colours: [c.colours[0], second], founded: rng.int(1874, 1921) }; while (out.some((b) => same(b, badge)));
    used.set(symbol, (used.get(symbol) ?? 0) + 1);
    out.push(badge);
  }
  return out;
}
let uid = 0;
/** Patterns that run behind the symbol get a plain disc, so it can always be read */
export const BUSY: BadgePattern[] = ['halves', 'quarters', 'stripes', 'sash', 'cross'];
export function badgeSvg(b: Badge, width: number, name = ''): string {
  const i = `b${uid++}`, [a, c] = b.colours, d = SHAPES_OF_BADGE[b.shape], small = width < 30, pattern = small && b.pattern !== 'halves' && b.pattern !== 'plain' ? 'plain' : b.pattern, grow = small ? 1.18 : BUSY.includes(b.pattern) ? 0.92 : 1;
  return `<svg class="badge" width="${width}" height="${Math.round(width * 1.18)}" viewBox="0 0 100 118" role="img" aria-label="${name ? `${name} badge` : 'Badge'}"><clipPath id="${i}"><path d="${d}"/></clipPath><g clip-path="url(#${i})"><rect width="100" height="118" fill="${a}"/><path d="${BADGE_PATTERNS[pattern]}" fill="${c}" fill-rule="evenodd"/>${BUSY.includes(pattern) || pattern === 'border' ? `<circle cx="50" cy="59" r="33" fill="${a}"${pattern === 'border' ? '' : ` stroke="${c}" stroke-width="4"`}/>` : ''}<path transform="translate(${(50 * (1 - grow)).toFixed(1)} ${(59 * (1 - grow)).toFixed(1)}) scale(${grow})" d="${SYMBOLS[b.symbol]}" fill="${c}" fill-rule="evenodd"/></g><path d="${d}" fill="none" stroke="${a}" stroke-width="8"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${small ? 5 : 3}"/><path d="${d}" fill="none" stroke="#0003" stroke-width="1"/></svg>`;
}
