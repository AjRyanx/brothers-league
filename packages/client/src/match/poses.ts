/** The ways people stand when they are looked at: the manager of the main menu, the players of the menus, and everybody on the line-up cards. Whoever stays on the screen keeps one of them until he is seen again. */
import type { Still } from './motion.ts';
import type { Grip } from './touch.ts';

type Side = 'L' | 'R';
type Three = readonly [number, number, number];
/** a hand from the middle of his chest, in metres to his left, up and to the front; where the elbow, the fingers and the palm point */
interface Hand { at: Three; elbow: Three; along: Three; palm: Three }
interface Stance { L: Hand; R: Hand; /** both hands, or his left and his right */ fist: number | readonly [number, number]; /** the forearm that lies in front of the other */ over?: Side; /** a hand that holds the other arm: how far down it, and the wrist from there */ grips?: Partial<Record<Side, Grip>>; straight?: NonNullable<Still['straight']>; shrug?: NonNullable<Still['shrug']>; /** the middle of the ball he holds, from the middle of his chest */ ball?: Three; /** where he looks: [seconds into it, to his left, down], again and again after `every` seconds */ looks?: { every: number; at: readonly Three[] } }
export interface Moment { still: Still; over?: Side; grips: Partial<Record<Side, Grip>>; /** where his head turns, in radians: to his left, and down */ look: readonly [number, number]; /** how much of his weight is on his left leg, from -1 to 1 */ weight: number; /** how full his chest is, from -1 to 1 */ breath: number }

const hand = (at: Three, elbow: Three, along: Three, palm: Three): Hand => ({ at, elbow, along, palm });
const swap = ([x, y, z]: Three): Three => [-x, y, z];
/** the same for the other side */
const other = (h: Hand): Hand => hand(swap(h.at), swap(h.elbow), swap(h.along), swap(h.palm));
/** all four fingers */
const FLAT = [2, 3, 4, 5];
const DOWN = hand([0.25, -0.5, 0.05], [0.9, 0, -0.8], [0.03, -1, 0.12], [-1, 0, -0.15]), HIP = hand([0.23, -0.25, -0.03], [1, 0.1, -0.5], [-0.15, -0.5, 0.85], [-1, 0, -0.15]), TIPS = hand([-0.115, 0.12, 0.27], [-1, -0.7, 0], [0.75, 0.65, 0], [0.4, -0.4, -0.8]), OPEN = hand([-0.53, 0.08, 0.14], [-0.3, -1, -0.4], [-0.9, 0.3, 0.3], [0, 0.75, 0.65]), LOW = hand([-0.2, -0.12, 0.27], [-1, -0.4, -0.4], [0.2, 0.75, 0.6], [0.6, 0.35, -0.7]), OUT = hand([-0.48, -0.12, 0.22], [-0.4, -1, -0.5], [-0.75, 0.1, 0.6], [0.35, 0.9, 0.2]), PALM = hand([-0.15, -0.05, 0.31], [-0.7, -1, -0.3], [-0.55, 0.25, 0.8], [0, 1, 0.1]), GUTS = hand([-0.14, 0, 0.27], [-0.8, -1, -0.1], [0.12, 1, 0.1], [0.5, 0, -1]), HIGH = hand([-0.205, 0.26, 0.16], [-0.8, -0.7, 0.1], [0, 1, 0], [0.4, 0, 1]), HEAD = hand([-0.1, 0.29, -0.07], [-1, 0.15, 0.5], [0.85, 0.3, -0.3], [0.2, 0, 1]), THANKS = hand([-0.045, 0.01, 0.24], [-1, -0.8, 0], [-0.03, 1, 0.12], [1, 0, 0]), HOLDS = hand([-0.14, -0.13, 0.24], [-1, -0.6, -0.2], [0.15, 0.5, 0.85], [1, 0, 0]), CLAP = hand([0.03, -0.1, 0.3], [1, -0.8, -0.2], [0, 0.5, 0.85], [-1, 0, 0]);
const STANCES = {
  folded: { R: hand([-0.03, -0.12, 0.17], [-0.8, -1, -0.25], [1, -0.2, -0.25], [0, 0, -1]), L: hand([-0.1, -0.08, 0.23], [0.8, -1, -0.1], [-1, 0.2, -0.35], [0.3, 0, -1]), fist: 0.1, over: 'L', grips: { L: { on: 0.8, off: [0.1, 0, 0.07] } } },
  hips: { L: HIP, R: other(HIP), fist: -0.15 },
  oneHip: { L: HIP, R: other(DOWN), fist: -0.05 },
  clasped: { R: hand([-0.03, -0.36, 0.225], [-0.6, 0, -1], [0.75, -0.6, 0.1], [0.1, 0.1, -1]), L: hand([0.05, -0.34, 0.26], [0.6, 0, -1], [-0.75, -0.6, 0.1], [-0.1, 0.1, -1]), fist: 0.35, over: 'L' },
  behind: { L: hand([0.07, -0.36, -0.2], [1, 0, -0.7], [-0.8, -0.55, 0], [0, 0, 1]), R: hand([-0.07, -0.33, -0.24], [-1, 0, -0.7], [0.8, -0.55, 0], [0, 0, 1]), fist: 0.35 },
  thinks: { L: hand([-0.12, -0.2, 0.2], [1, -0.7, 0], [-1, 0.15, -0.2], [0.1, 0.35, -1]), R: hand([-0.09, 0.115, 0.25], [-0.3, -1, 0.3], [0.25, 0.9, -0.3], [0.35, 0.1, -1]), fist: 0.4, over: 'L', grips: { L: { on: 0.97, off: [0.09, -0.015, 0.06] } }, looks: { every: 13, at: [[0, 0, 0.02], [4, -0.3, 0.14], [9, 0, 0.02]] } },
  /** hands together, and now and then he claps */
  claps: { L: CLAP, R: other(CLAP), fist: -0.25 },
  /** he sees to his sleeve */
  cuff: { L: hand([0, -0.13, 0.31], [1, -0.7, -0.2], [-0.9, 0.05, 0.3], [0, -0.3, -1]), R: hand([0, -0.1, 0.35], [-1, -0.6, -0.1], [0.85, -0.1, -0.3], [0, -0.4, -1]), fist: 0.55, looks: { every: 11, at: [[0, 0, 0], [3.5, 0.02, 0.3], [6.5, 0, 0]] } },
  // only for photos: on a card of four men little more than head and chest is seen, so the hands are up there
  fist: { L: DOWN, R: hand([-0.13, -0.02, 0.3], [-0.8, -1, -0.1], [0.35, 0.9, 0.1], [0.3, 0, -1]), fist: [0.05, 0.95] },
  badge: { L: DOWN, R: hand([-0.03, 0, 0.27], [-1, -0.6, 0.25], [1, 0.3, -0.12], [0, 0, -1]), fist: 0.05 },
  raised: { L: DOWN, R: hand([-0.2, 0.18, 0.26], [-0.5, -1, 0], [0, 1, 0.1], [0.6, 0, -1]), fist: [0.05, 0.95] },
  guts: { L: other(GUTS), R: GUTS, fist: 0.95 },
  arms: { L: other(HIGH), R: HIGH, fist: 0.95, shrug: { L: 0.35, R: 0.35 } },
  one: { L: DOWN, R: hand([-0.155, 0.1, 0.27], [-0.6, -1, 0], [0.05, 1, 0.05], [0.1, 0, 1]), fist: [0.05, 0.95], straight: { R: [2] } },
  cross: { L: hand([-0.09, 0.03, 0.235], [0.8, -1, 0], [-0.75, 0.65, -0.15], [0.1, 0, -1]), R: hand([0.09, 0.02, 0.185], [-0.8, -1, 0], [0.75, 0.65, -0.15], [-0.1, 0, -1]), fist: 0, over: 'L' },
  hush: { L: DOWN, R: hand([-0.08, 0.096, 0.265], [-0.9, -1, 0.1], [0.1, 1, 0.03], [0.85, 0, -0.5]), fist: [0.05, 0.95], straight: { R: [2] } },
  ear: { L: DOWN, R: hand([-0.14, 0.2, 0.05], [-1, -0.7, 0.1], [0.05, 1, 0.1], [0.6, 0, 1]), fist: [0.05, -0.1] },
  head: { L: other(HEAD), R: HEAD, fist: 0.1, shrug: { L: 0.1, R: 0.1 } },
  neck: { L: DOWN, R: hand([-0.11, 0.2, -0.05], [-1, 0.4, 0.7], [0.8, 0.25, -0.5], [0.3, 0, 1]), fist: 0.1, shrug: { R: 0.1 } },
  salute: { L: DOWN, R: hand([-0.245, 0.32, 0.14], [-1, -0.5, 0.1], [0.8, 0.6, -0.05], [0.35, -0.6, 0.45]), fist: [0.05, 0], straight: { R: FLAT }, shrug: { R: 0.3 } },
  thumb: { L: DOWN, R: hand([-0.15, -0.02, 0.33], [-1, -0.8, 0], [0.9, 0.05, 0.35], [0.3, 0, -1]), fist: [0.05, 0.95], straight: { R: [1] } },
  wave: { L: DOWN, R: hand([-0.195, 0.16, 0.24], [-0.6, -1, 0], [-0.1, 1, 0.05], [0.1, 0, 1]), fist: [0.05, -0.1], straight: { R: FLAT } },
  thanks: { L: other(THANKS), R: THANKS, fist: 0, straight: { L: FLAT, R: FLAT } },
  palm: { L: hand([0.1, -0.08, 0.27], [1, -0.7, -0.1], [-0.85, 0.5, 0.1], [-0.4, -0.1, -1]), R: hand([-0.12, -0.05, 0.31], [-1, -0.7, -0.1], [1, 0.05, 0], [0, 0, -1]), fist: [0, 0.95] },
  ball: { L: other(HOLDS), R: HOLDS, fist: -0.2, ball: [0, -0.08, 0.31] },
  onHand: { L: DOWN, R: hand([-0.14, -0.1, 0.26], [-0.5, -1, -0.2], [-0.1, 0.35, 1], [0, 1, -0.3]), fist: [0.05, -0.25], ball: [-0.155, 0.05, 0.37] },
  side: { L: DOWN, R: other(DOWN), fist: 0.05 },
  face: { L: DOWN, R: hand([-0.035, 0.16, 0.255], [-0.9, -1, 0.1], [0.06, 1, 0], [0.1, 0, -1]), fist: [0.05, -0.1], straight: { R: FLAT } },
  tips: { L: other(TIPS), R: TIPS, fist: 0.95, straight: { L: [2], R: [2] } },
  archer: { L: hand([0.5, 0.08, 0.2], [0.3, -1, -0.3], [1, 0.12, 0.1], [0, -0.3, 1]), R: hand([-0.02, 0.05, 0.27], [-1, -0.1, 0], [1, 0.1, 0], [0, 0, -1]), fist: [0.95, 0.95], straight: { L: [2] } },
  open: { L: other(OPEN), R: OPEN, fist: -0.05, straight: { L: FLAT, R: FLAT } },
  own: { L: DOWN, R: hand([-0.12, -0.05, 0.26], [-1, -0.7, 0], [1, 0.12, -0.04], [0, 0, -1]), fist: [0.05, 0.95], straight: { R: [2] } },
  lean: { L: other(LOW), R: LOW, fist: 0.95 },
  roar: { L: other(OUT), R: OUT, fist: 0.95 },
  hugs: { L: hand([0.07, -0.13, 0.33], [1, -0.5, -0.2], [-0.75, 0.1, 0.6], [-0.65, 0, -0.75]), R: hand([-0.22, -0.17, 0.21], [-1, -0.5, -0.4], [0.05, 0.25, 1], [1, 0.2, 0]), fist: -0.15, ball: [-0.08, -0.11, 0.3] },
  palms: { L: other(PALM), R: PALM, fist: -0.1, straight: { L: FLAT, R: FLAT } },
  me: { L: hand([0.14, -0.12, 0.26], [0.5, -1, -0.2], [0.1, 0.35, 1], [0, 1, -0.3]), R: hand([-0.23, 0.2, 0.2], [-1, -0.2, 0], [0.85, 0.35, 0], [0, 0, 1]), fist: [-0.25, 0.95], straight: { R: [1] }, shrug: { R: 0.2 }, ball: [0.155, 0.03, 0.37] },
  toss: { L: DOWN, R: hand([-0.17, -0.06, 0.29], [-0.6, -1, -0.2], [-0.05, 0.75, 0.7], [0, 0.7, -0.7]), fist: [0.05, -0.2], ball: [-0.235, 0.25, 0.33] },
  shows: { L: hand([0.18, -0.06, 0.26], [1, -0.8, 0], [-0.65, 0.75, -0.1], [-0.1, 0, -1]), R: hand([-0.08, -0.02, 0.265], [-1, -0.7, 0.1], [1, 0.3, -0.1], [0, 0, -1]), fist: [0.45, 0], straight: { R: FLAT } },
} satisfies Record<string, Stance>;
export type StanceName = keyof typeof STANCES;
/** One way to stand. `flip`: left and right are swapped. */
export interface Act { is: StanceName; flip?: boolean }
/** One photo. `look`: where his head turns, in radians: to his left, down, and leaning to his right shoulder */
export type Photo = Still & { act: Act; look?: Three; /** his arms are spread, and need a wider picture */ wide?: boolean };
const LOOKS: NonNullable<Stance['looks']> = { every: 16, at: [[0, 0, 0], [4.5, -0.4, 0.03], [7, 0, 0], [11, 0.36, 0.03], [13, 0, 0]] }, /** seconds for the head to turn */ TURNS = 1;
/** his arms away from his body, to measure him */
export const HANGS: Still = { yaw: 0, fist: 0, hands: { L: { at: [0.42, -0.4, 0.05], elbow: [0.5, 0, -1] }, R: { at: [-0.42, -0.4, 0.05], elbow: [-0.5, 0, -1] } } };

const ease = (u: number): number => { const x = Math.min(1, Math.max(0, u)); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Four claps in every seven seconds: how far apart his hands are, in metres on each side */
const apart = (t: number): number => { const u = t % 7; return ease((u - 2) / 0.3) * ease((4.1 - u) / 0.3) * 0.075 * (1 - Math.cos((u - 2) * Math.PI * 2 * 2.1)); };
/** The arms of one way to stand */
export function armsOf({ is, flip }: Act, wide = 0): Pick<Moment, 'over' | 'grips'> & { hands: NonNullable<Still['hands']>; fist: Stance['fist']; straight?: NonNullable<Still['straight']>; shrug?: NonNullable<Still['shrug']>; ball?: Three } {
  const s: Stance = STANCES[is], side = (h: Hand, x: number) => ({ at: [h.at[0] + x, h.at[1], h.at[2]] as Three, elbow: h.elbow, palm: [h.along, h.palm] as const }), { L, R } = s.grips ?? {}, up = s.straight, turned = (g: Grip): Grip => ({ on: g.on, off: swap(g.off) });
  const over = flip && s.over ? (s.over === 'L' ? 'R' : 'L') : s.over, grips = flip ? { ...(R && { L: turned(R) }), ...(L && { R: turned(L) }) } : { ...(L && { L }), ...(R && { R }) };
  return { hands: { L: side(flip ? other(s.R) : s.L, wide), R: side(flip ? other(s.L) : s.R, -wide) }, fist: typeof s.fist === 'number' || !flip ? s.fist : [s.fist[1], s.fist[0]], grips, ...(over && { over }), ...(up && { straight: flip ? { ...(up.R && { L: up.R }), ...(up.L && { R: up.L }) } : up }), ...(s.shrug && { shrug: flip ? { L: s.shrug.R ?? 0, R: s.shrug.L ?? 0 } : s.shrug }), ...(s.ball && { ball: flip ? swap(s.ball) : s.ball }) };
}
/** How he stands `t` seconds after he came. `feet`: they are in the picture, so they stay where they are. */
export function momentAt(act: Act, t: number, feet: boolean): Moment {
  const { hands, fist, over, grips } = armsOf(act, act.is === 'claps' ? apart(t) : 0), { every, at } = (STANCES[act.is] as Stance).looks ?? LOOKS, u = t % every, n = at.findLastIndex((l) => u >= l[0]), to = at[n]!, from = at[(n + at.length - 1) % at.length]!, g = ease((u - to[0]) / TURNS), m = act.flip ? -1 : 1;
  const yaw = feet ? 0 : 0.09 * Math.sin(t * 0.31) + 0.03 * Math.sin(t * 0.83 + 1);
  return { still: { t: feet ? 0.5 : t * 0.7, yaw: yaw + 0.06 * m, fist, hands }, grips, ...(over && { over }), look: [m * (from[1] + (to[1] - from[1]) * g), from[2] + (to[2] - from[2]) * g], weight: Math.tanh(1.6 * Math.sin(t * 0.42)), breath: Math.sin(t * 1.55) };
}

const TURN: Record<'manager' | 'player', readonly StanceName[]> = { manager: ['folded', 'clasped', 'hips', 'thinks', 'claps', 'oneHip', 'cuff'], player: ['folded', 'hips', 'behind', 'oneHip', 'clasped'] }, count = { manager: -1, player: -1 };
/** Every time somebody comes on the screen he stands in the next way, also after the game was closed */
export function nextAct(who: 'manager' | 'player'): Act {
  const l = TURN[who], key = `bl.pose.${who}`; if (count[who] < 0) try { count[who] = Math.max(0, Number(localStorage.getItem(key)) || 0); } catch { count[who] = 0; }
  const n = count[who]++; try { localStorage.setItem(key, String(count[who] % (l.length * 2))); } catch { /* then it begins again next time */ }
  return { is: l[n % l.length]!, flip: Math.floor(n / l.length) % 2 === 1 };
}
