/** Before the kick-off: the teams come out of the tunnel, are introduced, shake hands and take their places. It all follows from the seconds since they began, so every screen shows the same. The match knows nothing of it. */
import { POSES } from '@bl/art';
import type { LiveStart } from '@bl/server/protocol';
import { FRAME } from '@bl/server/protocol';

/** How much of it somebody wants to see. `short`: only the line-ups. */
export type Presentation = 'full' | 'short' | 'off';
const KEY = 'bl-presentation';
/** Kept once for playing alone and once for playing together. Everybody sees all of it until he chooses something else. */
export const presentationSetting = {
  get: (together: boolean): Presentation => { try { const v = localStorage.getItem(together ? `${KEY}-together` : KEY); return v === 'short' || v === 'off' ? v : 'full'; } catch { return 'full'; } },
  set: (v: Presentation, together: boolean): void => { try { localStorage.setItem(together ? `${KEY}-together` : KEY, v); } catch { /* only for now then */ } },
};
/** `wait`: he has seen what he wants to see, and somebody else has not */
export type Scene = 'out' | 'home' | 'away' | 'shake' | 'places' | 'wait';
/** The introduction of a team: when the first one begins, and how long each takes, in seconds. `LIVE.walkOut` on the server is the whole of it. */
export const CARDS = { from: 6, each: 14 }, /** with only the whole team on one card */ SHORT_CARD = 4;
const MEET = CARDS.from + 2 * CARDS.each, PART = MEET + 2;
/** The clock runs out here, and the match begins */
export const LENGTH = PART + 2;
const FULL: [number, Scene][] = [[0, 'out'], [CARDS.from, 'home'], [CARDS.from + CARDS.each, 'away'], [MEET, 'shake'], [PART, 'places']], SHORT: [number, Scene][] = [[0, 'home'], [SHORT_CARD, 'away'], [2 * SHORT_CARD, 'wait']];
export const sceneAt = (t: number, how: Presentation): Scene => (how === 'off' ? 'wait' : (how === 'short' ? SHORT : FULL).findLast(([from]) => Math.max(0, t) >= from)![1]);

/** Seconds since they began to come out. The server says it four times a second, and in between this clock runs by itself. */
const FASTER = 0.15;
export class Clock {
  #at = 0; #t = 0; /** seconds it still has to catch up */ #owes = 0; on = false;
  heard(t: number | undefined, now = performance.now()): void {
    if (t === undefined) { this.on = false; return; }
    // below zero they have not set off: this clock waits with the server's
    if (t < 0) { this.#t = t; this.#owes = 0; this.#at = now; this.on = true; return; }
    const own = this.t(now), off = t - own;
    // a small difference is taken up by running a little faster, never with a jump: everybody would be thrown forward. It never goes back.
    const far = !this.on || Math.abs(off) > 0.7; this.#t = far ? t : own; this.#owes = far ? 0 : Math.max(0, off); this.#at = now; this.on = true;
  }
  t(now = performance.now()): number { const gone = this.on ? (now - this.#at) / 1000 : 0; return this.#t + gone + Math.min(this.#owes, gone * FASTER); }
}
export const walkClock = new Clock();

/** pictures a second that are worked out: the match's own four, so that a second is a second of life */
export const STEP = 4;
const SPEED = 1.45, ROW = -4, CLEAR = 0.5, SHAKE = POSES.indexOf('shake') + 1, smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
export interface Shot { eye: [number, number, number]; look: [number, number, number]; fov: number }
export interface Spot { x: number; z: number }
/** Something the teams do before or after the match. It says where everybody is, and the stage shows it. */
export interface Pageant { referee(scene: string, t: number): Spot; eyes(i: number, scene: string, at: Spot): Spot | undefined; hidden(scene: string, at: Spot): boolean }
/** One walk-out. `x` and `z` are metres from the middle of the pitch, as in the stage. */
export class WalkOut implements Pageant {
  /** where each of the 22 comes in his team's line: the captain first, then the keeper, then the others */
  readonly order: number[];
  constructor(live: Pick<LiveStart, 'players' | 'cards'>) {
    this.order = ([0, 1] as const).flatMap((t) => { const ids = live.players[t].map((p) => p.id), c = Math.max(0, ids.indexOf(live.cards?.[t].captain ?? -1)); return ids.map((_, i) => (i === c ? 0 : i < c ? i + 1 : i)); });
  }
  /** Where man `i` is. `kick`: where the match has him at the kick-off. */
  man(i: number, scene: Scene, t: number, kick: Spot): Spot {
    const side = i < 11 ? -1 : 1, k = this.order[i]!;
    if (scene === 'out') return { x: side * (1.05 + 0.1 * Math.sin(i * 2.3)), z: -38.4 + SPEED * t - k * 1.5 - (k ? 0.2 * (1 + Math.sin(i * 4.1)) : 0) };
    if (scene === 'shake') return { x: side * (k ? 2.05 + (k - 1) * 0.92 : 1.15 - (1.15 - CLEAR) * smooth((t - MEET) / 0.7)), z: ROW + (k ? 0.06 * Math.sin(i * 3.7) : 0) };
    if (scene !== 'places') return kick;
    // he jogs the last metres to his place, and nobody arrives with everybody else
    const dx = -kick.x, dz = ROW - kick.z, far = Math.hypot(dx, dz) || 1, there = LENGTH - 0.25 - ((i * 7) % 11) * 0.09, left = Math.max(0, there - t), by = Math.min(far * 0.7, left < 0.6 ? 2.8 * left * left : 1.008 + 3.36 * (left - 0.6));
    return { x: kick.x + (dx / far) * by, z: kick.z + (dz / far) * by };
  }
  referee(scene: Scene, t: number): Spot { return scene === 'out' ? { x: 0, z: -38.1 + SPEED * t } : scene === 'shake' ? { x: 0, z: ROW - 1.05 } : { x: 0, z: -10.5 + 2.4 * Math.max(0, LENGTH - 0.6 - t) * 0.8 }; }
  /** where he looks, if not to the ball */
  eyes(i: number, scene: Scene, at: Spot): Spot | undefined { return scene !== 'shake' ? undefined : i < 22 && !this.order[i] ? { x: at.x + (i < 11 ? 30 : -30), z: at.z } : { x: at.x * 0.6, z: 40 }; }
  /** nobody is seen behind the end of the tunnel */
  hidden(scene: Scene, at: Spot): boolean { return scene === 'out' && at.z < -47.9; }
  /** One picture as the match would send it. `n` counts from the first one. */
  frame(n: number, scene: Scene, first: Int16Array): Int16Array {
    const f = new Int16Array(FRAME.size), t = n / STEP;
    for (let i = 0; i < 22; i++) {
      const p = this.man(i, scene, t, { x: first[i * 2]! / 100 - 52.5, z: first[i * 2 + 1]! / 100 - 34 }); f[i * 2] = Math.round((p.x + 52.5) * 100); f[i * 2 + 1] = Math.round((p.z + 34) * 100);
      if (scene === 'shake' && !this.order[i] && t >= MEET + 0.7) f[49 + (i >> 1)]! |= i % 2 ? SHAKE << 8 : SHAKE;
    }
    for (const at of [44, FRAME.path, FRAME.path + 3, FRAME.path + 6]) { f[at] = 5250; f[at + 1] = 3400; }
    f[48] = -1;
    return f;
  }
  /** The camera. None for the last seconds: then it is already the match's own. */
  shot(scene: Scene, t: number): Shot | undefined {
    if (scene === 'out') { const u = smooth(t / 6.5); return { eye: [3.1 - 1.1 * u, 1.75, -26.5 + 6.5 * u], look: [0, 0.95, -38 + 7 * u], fov: 29 }; }
    if (scene === 'shake') { const u = smooth((t - MEET) / 2.2); return { eye: [1.1 - 1.1 * u, 1.6, ROW + 9.4 - 1.6 * u], look: [0, 1.18, ROW], fov: 26 }; }
    return undefined;
  }
}
