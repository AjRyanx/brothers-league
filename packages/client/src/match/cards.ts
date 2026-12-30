/** The line-up cards: which players stand on which card, how each of them stands, and when each card comes. */
import { slotsOf, spotsOf, placesOf } from '@bl/engine';
import type { LiveStart } from '@bl/server/protocol';
import type { Photo } from './poses.ts';
import type { Sitter } from './portrait.ts';
import { CARDS, type Presentation, SHORT_CARD } from './walkout.ts';

export type Part = 'club' | 'keeper' | 'defenders' | 'midfielders' | 'forwards' | 'team';
export const PARTS: readonly Part[] = ['club', 'keeper', 'defenders', 'midfielders', 'forwards', 'team'];
export const WORDS: Partial<Record<Part, string>> = { keeper: 'Goalkeeper', defenders: 'Defenders', midfielders: 'Midfielders', forwards: 'Forwards' };
/** seconds after a team's introduction began */
const FROM: readonly number[] = [0, 2.2, 4, 6.3, 8.5, 10.6];
/** Which card is up, `t` seconds after his team's introduction began. Short shows only the whole team. */
export const partAt = (t: number, how: Presentation): Part => (how === 'short' ? 'team' : PARTS[Math.max(0, FROM.findLastIndex((x) => t >= x))]!);
/** when a team's introduction begins */
export const cardsFrom = (side: 0 | 1, how: Presentation): number => (how === 'short' ? side * SHORT_CARD : CARDS.from + side * CARDS.each);

/** The eleven in lines, each from left to right as they attack. Everybody is in exactly one. */
export function linesOf(form: string): Record<'keeper' | 'defenders' | 'midfielders' | 'forwards', number[]> {
  const slots = slotsOf(form), at = placesOf(form), out = { keeper: [] as number[], defenders: [] as number[], midfielders: [] as number[], forwards: [] as number[] };
  slots.forEach((s, i) => out[s === 'GK' ? 'keeper' : /B$/.test(s) ? 'defenders' : s === 'ST' || s === 'LW' || s === 'RW' ? 'forwards' : 'midfielders'].push(i));
  // five in midfield and one man in front: the two outside stand with him
  if (out.midfielders.length > 4 && out.forwards.length < 2) { const wide = out.midfielders.filter((i) => slots[i] === 'LM' || slots[i] === 'RM'); out.midfielders = out.midfielders.filter((i) => !wide.includes(i)); out.forwards.push(...wide); }
  // a shape of his own may have no striker: whoever plays furthest forward is on that card, so that none is empty
  const mid = out.midfielders.sort((a, b) => at[a]![1] - at[b]![1]); if (!out.forwards.length) out.forwards.push(...mid.splice(mid.length > 5 ? -2 : -1)); if (!out.defenders.length) out.defenders.push(...mid.splice(0, 2));
  for (const l of Object.values(out)) l.sort((a, b) => at[a]![2] - at[b]![2]);
  return out;
}
/** How far from the top, in percent: five even rows, so that nobody covers the name of the man in front of him */
export const downOf = (form: string, i: number): number => { const s = spotsOf(form)[i - 1]; return i === 0 ? 83 : s === undefined ? 3.5 + ((0.73 - placesOf(form)[i]![1]) / 0.56) * 61 : 3.5 + (5 - Math.floor(s / 10)) * 15.4 - (s % 10 === 1 || s % 10 === 5 ? 2 : 0); };

const smile = { corners: 1.2, laugh: 0.5, cheekUp: 0.45 }, grin = { corners: 2, laugh: 1, cheekUp: 0.6, browUp: 0.4 };
/** One way to stand for a photo. `like`: poses that look much the same at a glance are never next to each other on one card. */
type Pose = Photo & { like: string };
/** The ways to stand. There are more than the twenty men on the pitch who are not keepers, so nobody shares his. `wide`: only for a man who has a card to himself. */
export const STILLS: readonly Pose[] = [
  { like: 'chest', act: { is: 'fist' }, yaw: 0.1, mood: grin },
  { like: 'chest', act: { is: 'badge' }, yaw: 0.1, mood: smile },
  { like: 'chest', act: { is: 'thumb' }, yaw: -0.1, mood: grin, look: [0, 0, 0.08] },
  { like: 'folded', act: { is: 'folded' }, yaw: 0.12, look: [0, -0.08, 0] },
  { like: 'folded', act: { is: 'thinks' }, yaw: -0.2, look: [0, 0.08, 0.06], mood: { corners: 0.8 } },
  { like: 'both', act: { is: 'guts' }, yaw: 0, mood: grin },
  { like: 'both', act: { is: 'arms' }, yaw: 0, mood: grin, look: [0, -0.12, 0] },
  { like: 'middle', act: { is: 'thanks' }, yaw: 0.05, look: [0, 0.1, 0], mood: smile },
  { like: 'middle', act: { is: 'palm' }, yaw: 0.15 },
  { like: 'hand', act: { is: 'raised' }, yaw: 0.15, mood: grin },
  { like: 'hand', act: { is: 'one', flip: true }, yaw: -0.1, mood: smile },
  { like: 'hand', act: { is: 'wave' }, yaw: 0.1, mood: grin, look: [0, 0, 0.08] },
  { like: 'cross', act: { is: 'cross' }, yaw: 0, look: [0, -0.06, 0] },
  { like: 'hush', act: { is: 'hush' }, yaw: 0.1, look: [0, 0.04, 0] },
  { like: 'ear', act: { is: 'ear' }, yaw: 0.05, look: [0.16, -0.1, 0.08], mood: smile },
  { like: 'head', act: { is: 'head' }, yaw: 0, mood: smile, look: [0, -0.06, 0] },
  { like: 'head', act: { is: 'neck' }, yaw: -0.15, look: [0.2, 0.06, 0.12], mood: smile },
  { like: 'salute', act: { is: 'salute' }, yaw: 0.1, mood: smile },
  { like: 'ball', act: { is: 'onHand' }, yaw: 0, mood: smile },
  { like: 'side', act: { is: 'side' }, yaw: 0.95, look: [0, -0.04, 0] },
  { like: 'face', act: { is: 'face' }, yaw: 0.05, look: [0, 0.03, 0] },
  { like: 'middle', act: { is: 'tips' }, yaw: 0, mood: grin, look: [0, 0, 0.06] },
  { like: 'chest', act: { is: 'own' }, yaw: 0.05 },
  { like: 'both', act: { is: 'lean' }, yaw: 0, lean: 0.35, mood: grin },
  { like: 'wide', act: { is: 'roar' }, yaw: 0, wide: true, mood: grin, look: [0, -0.18, 0] },
  { like: 'ball', act: { is: 'hugs' }, yaw: 0.35 },
  { like: 'palms', act: { is: 'palms' }, yaw: 0, mood: smile, look: [0, 0, 0.14] },
  { like: 'ball', act: { is: 'me' }, yaw: 0.05 },
  { like: 'ball', act: { is: 'toss' }, yaw: 0.05, mood: smile },
  { like: 'shows', act: { is: 'shows' }, yaw: -0.1, look: [0, -0.08, 0] },
  { like: 'wide', act: { is: 'open' }, yaw: 0, wide: true, look: [0, -0.05, 0] },
  { like: 'wide', act: { is: 'archer' }, yaw: 0, wide: true, mood: smile, look: [0.25, 0, 0] },
];
/** the ways of the two keepers, whose gloves are bigger than hands */
export const GLOVED: readonly Photo[] = [{ act: { is: 'ball' }, yaw: 0.1 }, { act: { is: 'folded', flip: true }, yaw: -0.12 }, { act: { is: 'guts' }, yaw: 0, mood: grin }, { act: { is: 'hips' }, yaw: 0.1 }, { act: { is: 'open' }, yaw: 0, wide: true, look: [0, -0.05, 0] }, { act: { is: 'hugs' }, yaw: 0.3 }];
/** and of the two managers */
export const LEADS: readonly Photo[] = (['folded', 'thinks', 'claps', 'cuff'] as const).map((is) => ({ act: { is }, yaw: 0.25, mood: smile }));
/** How everybody in this match stands for his photo: no two of the players alike, and another way in the next match. The managers are at 11. */
export function stillsOf(live: Pick<LiveStart, 'players' | 'cards' | 'round'>): [Photo[], Photo[]] {
  let n = (live.round * 7919 + live.players[0].reduce((s, p) => (s * 31 + p.id) >>> 0, live.players[1][0]!.id)) >>> 0; const dice = (k: number) => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return Math.floor((n / 2 ** 32) * k); };
  const mix = <T>(l: readonly T[]): T[] => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = dice(i + 1); [o[i], o[j]] = [o[j]!, o[i]!]; } return o; };
  const cards = ([0, 1] as const).flatMap((t) => { const { keeper: _, ...lines } = linesOf(live.cards![t].base); return Object.values(lines).map((men) => ({ t, men })); });
  const out: [Photo[], Photo[]] = [[], []], gloves = mix(GLOVED), leads = mix(LEADS), left = mix(STILLS);
  // the fullest cards choose first, while there is most to choose from
  for (const { t, men } of cards.sort((a, b) => b.men.length - a.men.length)) { const used = new Set<string>(); for (const i of men) { const fits = (p: Pose) => !p.wide || men.length === 1, k = left.findIndex((p) => fits(p) && !used.has(p.like)), [p] = left.splice(k < 0 ? left.findIndex(fits) : k, 1); used.add(p!.like); out[t][i] = p!; } }
  for (const t of [0, 1] as const) { out[t][0] = gloves[t]!; out[t][11] = leads[t]!; } return out;
}
/** Whose photos a team needs, in the order in which they are seen. The manager comes first, or the head coach. */
export function sitters(live: LiveStart, side: 0 | 1, how: Presentation, tie: readonly [string, string]): { key: string; who: Sitter }[] {
  const card = live.cards?.[side]; if (!card) return [];
  const xi = live.players[side], pose = stillsOf(live)[side], order = Object.values(linesOf(card.base)).flat(), boss = card.manager, cap = Math.max(0, xi.findIndex((p) => p.id === card.captain));
  const men = (boss || how === 'short' ? order : [cap, ...order.filter((i) => i !== cap)]).map((i) => { const p = xi[i]!; return { key: `${side}/${p.id}`, who: { id: p.id, look: p.look, age: p.age, number: p.number, keeper: i === 0, captain: i === cap, clothes: i ? live.kits[side] : live.keepers[side], still: pose[i]! } }; });
  return boss && how === 'full' ? [{ key: `${side}/boss`, who: { id: boss.id, look: boss.look, age: boss.coach ?? 40, g: boss.g, clothes: { tie }, still: pose[11]! } }, ...men] : men;
}
