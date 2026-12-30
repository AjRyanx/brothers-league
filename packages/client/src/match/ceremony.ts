/**
 * The cup lift, after a final that is watched in full: the losers walk past and take their medals, the winners climb onto a
 * stage, their captain lifts the cup, it goes from hand to hand, and the team stands for a photo. When the league is won the
 * other team stands a guard of honour, and after the photo the champions take the trophy round the ground. Won early, there
 * is only a party: the trophy waits for the last match. All of it follows from the seconds since the whistle.
 * Plan: Awards and Ceremonies (v1), steps 2 and 3. The things themselves are in trophy.ts.
 */
import type { PoseName } from '@bl/art';
import type { Reach } from './figures.ts';
import type { Shot, Spot } from './walkout.ts';

export type Part = 'medals' | 'honour' | 'party' | 'climb' | 'lift' | 'round' | 'photo' | 'lap1' | 'lap2' | 'lap3';
/** what is being celebrated */
export type Feast = 'cup' | 'title' | 'party';
/** seconds after the whistle at which each part begins */
export const FROM: Record<Part, number> = { medals: 8, honour: 8, party: 6, climb: 17, lift: 24, round: 32, photo: 37, lap1: 42, lap2: 46, lap3: 50 };
export const PLAYS: Record<Feast, { parts: Part[]; card: number }> = { cup: { parts: ['medals', 'climb', 'lift', 'round', 'photo'], card: 42 }, title: { parts: ['honour', 'climb', 'lift', 'round', 'photo', 'lap1', 'lap2', 'lap3'], card: 54 }, party: { parts: ['party'], card: 15 } };
/** the two lines of the other team, and the way between them */
export const GUARD = { near: 3.5, far: 1.0, lane: 2.25, speed: 2, gap: 0.82 };
/** three stretches of the way round: where each begins, and which way they go. Between them the picture jumps. */
const LAPS = { lap1: { x: -17, z: -26, to: [1, 0] }, lap2: { x: 41, z: -15, to: [0, 1] }, lap3: { x: 17, z: 25, to: [-1, 0] } } as const, PACE = 1.4;
const lapOf = (part: Part) => (part === 'lap1' || part === 'lap2' || part === 'lap3' ? LAPS[part] : undefined);
/** which way the champions go just now, as an angle from the side the camera of the stage is on; 0 wherever they stand still */
export const heading = (part: Part): number => { const l = lapOf(part); return l ? Math.atan2(l.to[0], l.to[1]) : 0; };
/** on the way round they walk as they stood: the captain in front with the trophy, the others behind and beside him */
function along(part: Part, of: Spot, t: number): Spot & { pose?: PoseName } {
  const l = lapOf(part)!, [hx, hz] = l.to, on = PACE * (t - FROM[part]), ahead = on + (of === SLOTS[0] ? 1.4 : (of.z - FRONT) * 0.85), aside = of.x * 0.92;
  return { x: l.x + hx * ahead - hz * aside, z: l.z + hz * ahead + hx * aside };
}
/** through the guard, one behind the other: `n` is his place in the line */
const through = (n: number, t: number, s: 1 | -1): Spot => ({ x: s * (7 + n * GUARD.gap - GUARD.speed * Math.max(0, t - FROM.honour)), z: GUARD.lane });

/** the stage, in metres from the middle of the pitch: how high its three steps are, where they end, and its ramps at both sides */
export const DECK = { low: 0.4, high: 0.85, top: 1.3, front: 0.05, step: -1.75, step2: -3.25, back: -4.75, wide: 5.4, ramp: 1.4 };
/** the two rows, and the little column before the captain on which the cup waits */
export const FRONT = -0.8, BACK = -2.45, LAST = -3.95, PLINTH = { x: 0, z: -0.32, high: 0.62 };
/** where the man stands who gives the medals, and the line that goes past him */
export const HOST: Spot = { x: 0, z: 1.15 }, QUEUE = 1.95;
const WALK = 1.25, GAP = 1.05, CLIMB = 2.4;
const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

/** places in the two rows, the captain's first: the others in the order in which they stand beside him */
const SLOTS: Spot[] = [...[0, -0.95, 0.95, -1.9, 1.9].map((x) => ({ x, z: FRONT })), ...[-0.48, 0.48, -1.45, 1.45, -2.42, 2.42].map((x) => ({ x, z: BACK }))];
export const slot = (k: number): Spot => SLOTS[k]!;
/** where the rest of the club stands: round the eleven and behind them. The first place is the manager's. */
export const REST: Spot[] = [...[2.85, -2.85, 3.8, -3.8, 4.75, -4.75].map((x) => ({ x, z: FRONT })), ...[3.38, -3.38, 4.35, -4.35].map((x) => ({ x, z: BACK })), ...[0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5].map((x) => ({ x, z: LAST }))];
const ALL = [...SLOTS, ...REST];

/** how high the ground is under him: on the steps, on a ramp, or on the grass */
export function raised(at: Spot): number {
  if (at.z > DECK.front || at.z < DECK.back) return 0;
  return (at.z > DECK.step ? DECK.low : at.z > DECK.step2 ? DECK.high : DECK.top) * Math.max(0, Math.min(1, (DECK.wide + DECK.ramp - Math.abs(at.x)) / DECK.ramp));
}

/** Where a man of the team is. `k`: his place in it, the captain 0. `s`: the side the winners come from, -1 or 1. */
export function place(k: number, won: boolean, part: Part, t: number, s: 1 | -1): Spot & { pose?: PoseName } {
  // while the others lift it the men who lost a final sit on the grass, far off: no picture of the winners has them in it
  if (!won && (part === 'lift' || part === 'round')) return { ...sits(k), pose: 'sunk' };
  if (!won && part === 'honour') return { x: -5.4 + Math.floor(k / 2) * 2.15 + (k % 2) * 0.4, z: k % 2 ? GUARD.far : GUARD.near, pose: 'applaud' };
  if (!won) {
    // past the man with the medals, one behind the other, from the other side
    return { x: s * (-1.2 - k * GAP + WALK * Math.max(0, Math.min(FROM.climb, t) - FROM.medals)), z: QUEUE };
  }
  if (part === 'medals') return { x: s * (8.5 + (k % 6) * 0.9), z: -1.2 - Math.floor(k / 6) * 1.3, pose: 'applaud' };
  if (part === 'honour') return through(k, t, s);
  if (part === 'party') return { x: slot(k).x * 1.25, z: slot(k).z + 2, ...pose(k, part, t) };
  if (lapOf(part)) return along(part, slot(k), t);
  return part === 'climb' ? walksUp(slot(k), t, s) : { ...slot(k), ...pose(k, part, t) };
}
/** where man `k` of a beaten team sits: behind every camera that looks at the stage */
export const sits = (k: number): Spot => ({ x: (k - 5) * 0.95, z: 24 + ((k * 2) % 3) * 1.1 });
/** each row walks in from the side, and who goes farthest goes first */
function walksUp(to: Spot, t: number, s: 1 | -1): Spot {
  const row = ALL.filter((p) => p.z === to.z).map((p) => p.x * s).sort((a, b) => a - b), q = row.indexOf(to.x * s);
  return { x: s * Math.max(to.x * s, DECK.wide + DECK.ramp + 0.2 + q * 0.75 - CLIMB * (t - FROM.climb)), z: to.z };
}
/** The one in place `n` of the rest: a man of the squad who is not on the pitch, or in place 0 the manager. None of them is there before the stage is climbed. */
export function rest(n: number, part: Part, t: number, s: 1 | -1): (Spot & { pose?: PoseName }) | undefined {
  if (part === 'medals') return undefined;
  const to = REST[n]!; if (part === 'climb') return walksUp(to, t, s);
  if (part === 'honour') return through(11 + n, t, s);
  if (part === 'party') return { x: to.x * 1.25, z: to.z + 2, ...pose(11 + n, part, t) };
  if (lapOf(part)) return along(part, to, t);
  return { ...to, ...(n === 0 ? (part === 'photo' || (part === 'lift' && t < FROM.lift + RAISE) ? {} : { pose: 'applaud' as const }) : pose(11 + n, part, t)) };
}
/** what the men around the cup do */
function pose(k: number, part: Part, t: number): { pose?: PoseName } {
  if (part === 'lift') {
    if (t < FROM.lift + RAISE) return {};
    // beside the captain nobody throws his arms about: the cup is there
    return { pose: k === 0 ? 'stand' : k < 3 ? 'applaud' : (['celebrate', 'hop', 'fist'] as const)[k % 3]! };
  }
  if (part === 'party') return { pose: (['celebrate', 'hop', 'fist', 'celebrate', 'applaud'] as const)[k % 5]! };
  if (part === 'round') return k === 0 || k === 1 || k === 3 ? {} : { pose: (['applaud', 'fist', 'celebrate', 'applaud'] as const)[k % 4]! };
  return k > 4 && k % 3 === 0 ? { pose: 'fist' } : {};
}

/** seconds into the lift: he takes the cup, holds it, and then it goes up */
export const TAKE = 1.2, RAISE = 3.7;
/**
 * The cup: who has it, how far it is up (0 before his chest, 1 over his head), and while it changes hands, who gets it and how
 * far it has got. `by` is none while it still stands on its column.
 */
export function cupAt(part: Part, t: number): { by?: number; to?: number; mix: number; up: number } {
  const u = t - FROM[part];
  if (part === 'medals' || part === 'climb' || part === 'honour' || part === 'party') return { mix: 0, up: 0 };
  if (lapOf(part)) return { by: 0, mix: 1, up: 1 };
  if (part === 'lift') {
    if (u < TAKE) return { mix: 0, up: 0 };
    return { by: 0, mix: smooth((u - TAKE) / 0.8), up: u < RAISE ? 0 : smooth((u - RAISE) / 0.55) - 0.1 * Math.max(0, Math.sin((u - RAISE - 0.9) * 5.2)) * (u > RAISE + 0.9 ? 1 : 0) };
  }
  if (part === 'round') {
    // to the man beside him, who lifts it, and on to the next
    if (u < 0.6) return { by: 0, mix: 1, up: 1 - smooth(u / 0.6) };
    if (u < 1.3) return { by: 0, to: 1, mix: smooth((u - 0.6) / 0.7), up: 0 };
    if (u < 2.9) return { by: 1, mix: 1, up: smooth((u - 1.3) / 0.5) * (1 - smooth((u - 2.3) / 0.6)) };
    if (u < 3.6) return { by: 1, to: 3, mix: smooth((u - 2.9) / 0.7), up: 0 };
    return { by: 3, mix: 1, up: smooth((u - 3.6) / 0.5) };
  }
  return { by: 0, mix: 1, up: 0.08 };
}

/** how high the foot of the cup is above his feet, and how far in front of him, for a man of size 1 */
export const hold = (up: number): { y: number; z: number } => ({ y: 0.92 + 0.93 * up, z: 0.4 - 0.27 * up });
/** where its handles are, from its foot: see the cups in trophy.ts */
export const HANDLE = { x: 0.19, y: 0.27 };
/** His hands on the two handles of a cup whose foot is at `foot`. He looks along z, so his left is towards +x. `one`: only the hand on that side. */
export function onCup(foot: readonly [number, number, number], size: number, up: number, one?: 'L' | 'R', /** which way he looks */ face = 0): { L?: Reach; R?: Reach } {
  const c = Math.cos(face), n = Math.sin(face), turn = (x: number, y: number, z: number): [number, number, number] => [x * c + z * n, y, z * c - x * n];
  const of = (s: 1 | -1): Reach => { const [x, y, z] = turn(s * HANDLE.x * size, (HANDLE.y - 0.05) * size, -0.02); return { at: [foot[0] + x, foot[1] + y, foot[2] + z], elbow: turn(s, -0.7 + 0.8 * up, -0.1), palm: [turn(0, 1, 0.25), turn(-s, 0, 0.15)] }; };
  return { ...(one !== 'R' && { L: of(1) }), ...(one !== 'L' && { R: of(-1) }) };
}

/** which of the winners' places has his medal, and which of the losers' */
export const medalled = (k: number, won: boolean, part: Part, t: number, s: 1 | -1): boolean => (won ? part !== 'medals' && part !== 'honour' && part !== 'party' : part !== 'honour' && (part !== 'medals' || place(k, false, part, t, s).x * s > 0.05));
/** the man before the one who gives the medals just now, if any: where he is */
export function atHost(men: number, t: number, s: 1 | -1): Spot | undefined {
  for (let k = 0; k < men; k++) { const p = place(k, false, 'medals', t, s); if (Math.abs(p.x) < 0.45) return p; }
  return undefined;
}

export function view(part: Part, t: number, s: 1 | -1, /** this screen's manager has lost the final */ lost = false): Shot {
  const u = t - FROM[part], l = lapOf(part);
  // his men by themselves on the grass, with their backs to the far stand
  if (lost && part === 'round') { const v = smooth(u / 5); return { eye: [-2.4 + 1.8 * v, 1.5, 17.2 + 0.9 * v], look: [-0.3 + 0.3 * v, 0.6, 25], fov: 36 }; }
  if (l) {
    // ahead of them and towards the middle of the pitch, going backwards as they come: the stand is behind them
    const [hx, hz] = l.to, on = PACE * u, x = l.x + hx * on, z = l.z + hz * on, far = Math.hypot(x, z) || 1, inx = -x / far, inz = -z / far;
    return { eye: [x + hx * 7.5 + inx * 4.5, 2.7, z + hz * 7.5 + inz * 4.5], look: [x - hx * 0.3, 1.45, z - hz * 0.3], fov: 37 };
  }
  if (part === 'honour') { const v = smooth(u / 9); /* from the end of the lane: they come towards it between the two lines */ return { eye: [-s * (14 - 2 * v), 3.3, 4.6 - v], look: [s * 0.5, 0.9, GUARD.lane], fov: 28 }; }
  if (part === 'party') { const v = smooth(u / 9); return { eye: [2.4 - 3.4 * v, 2.2 + 0.8 * v, 11 + 4 * v], look: [0, 1.3, 0], fov: 32 }; }
  if (part === 'medals') { const v = smooth(u / 9); /* from the side they leave by, so that the man with the medals is seen past them */ return { eye: [s * (6.4 - 1.2 * v), 3.2, 7.4 - 0.4 * v], look: [s * 0.3, 1.05, 1.5], fov: 27 }; }
  if (part === 'climb') { const v = smooth(u / 7); return { eye: [s * (4.5 - 3.5 * v), 3.4, 15.5], look: [s * (2.2 - 2.2 * v), 1.6, -2.2], fov: 34 }; }
  if (part === 'lift') {
    // near him while he waits, and back as it goes up, so that everybody is seen
    const v = smooth((u - RAISE + 0.1) / 1.4);
    return { eye: [0.5 - 0.5 * v, 1.75 + 1.05 * v, 5.6 + 11 * v], look: [0, 1.72 + 0.25 * v, -0.9 - 1.3 * v], fov: 30 + 3 * v };
  }
  if (part === 'round') { const v = smooth(u / 5); return { eye: [-0.3 - 0.9 * v, 2.3, 8.2 + 0.8 * v], look: [-0.5 - 0.7 * v, 1.8, -1.2], fov: 32 }; }
  return { eye: [0, 3, 15.5], look: [0, 1.75, -2.2], fov: 27 };
}
