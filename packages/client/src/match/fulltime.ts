/** After the final whistle: the winners celebrate, the losers sink to the grass, and both teams thank the fans. After a draw they shake hands. It follows from the seconds since it began, on each screen by itself. The result has been saved before any of it. */
import { POSES, type PoseName } from '@bl/art';
import { FRAME, type LiveStart } from '@bl/server/protocol';
import { type Feast, FROM, heading, HOST, type Part, place, PLAYS, raised, view } from './ceremony.ts';
import { Clock, type Pageant, type Presentation, type Shot, type Spot, STEP } from './walkout.ts';

/** `card`: the result and the player of the match. Behind it the teams go on clapping. */
export type Closing = 'joy' | 'gloom' | 'hands' | 'thanks' | 'card' | Part;
const WON: [number, Closing][] = [[0, 'joy'], [3.4, 'gloom'], [5.4, 'thanks'], [8, 'card']], DRAWN: [number, Closing][] = [[0, 'hands'], [4.4, 'thanks'], [8, 'card']];
/** after a final the cup is lifted before the card comes, and champions have their own: see ceremony.ts. Champions may have lost the match, so there is nobody to be gloomy with. */
const FEASTS = Object.fromEntries((Object.keys(PLAYS) as Feast[]).map((f): [Feast, [number, Closing][]] => { const { parts, card } = PLAYS[f]; return [f, [...(f === 'cup' ? WON.filter(([, p]) => p !== 'card') : [[0, 'joy'] as [number, Closing]]), ...parts.map((p): [number, Closing] => [FROM[p], p]), [card, 'card']]]; })) as Record<Feast, [number, Closing][]>;
export const closingAt = (t: number, drawn: boolean, how: Presentation, feast?: Feast): Closing => (how === 'full' ? (feast ? FEASTS[feast] : drawn ? DRAWN : WON).findLast(([from]) => Math.max(0, t) >= from)![1] : 'card');
const isPart = (s: Closing): s is Part => s in FROM;
export const endClock = new Clock();

const code = (p: PoseName) => POSES.indexOf(p) + 1, smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
/** places around the man in the middle, seen from the camera: nobody stands in front of him */
const AROUND: [number, number][] = [[0, 0], [-1.05, -0.5], [1.1, -0.45], [-0.45, -1.35], [0.75, -1.5], [-2.1, 0.05], [2.2, 0.1], [-1.9, -1.6], [2.1, -1.8], [-3.2, -0.9], [3.3, -1]];
/** how they show it */
const JOY: PoseName[] = ['celebrate', 'fist', 'celebrate', 'hop', 'applaud', 'celebrate', 'fist', 'celebrate', 'hop', 'applaud', 'celebrate'];
/** the losers in the picture, and what they do. The others stay where the whistle found them. */
const LOST: [number, number, PoseName][] = [[-0.6, 0.4, 'sunk'], [1.5, -1.4, 'despair'], [-2.5, -1.9, 'sunk'], [2.6, 0.3, 'sunk'], [-4, -0.3, 'despair'], [0.1, -4.4, 'sunk'], [3.7, -4, 'despair']];
/** pairs who shake hands after a draw, the captains in front */
const PAIRS: [number, number][] = [[0, 0], [-3.1, -1.6], [3.2, -1.9], [-1.3, -4.4], [1.9, -5.1], [-5.8, -4.2], [6, -4.6], [-4.2, -7.4], [4.5, -8], [0.2, -8.2], [-8.4, -7]];
export interface Whistle { /** 0 or 1, none after a draw */ winner: 0 | 1 | undefined; /** who is the middle of it: numbers from 0 to 21, one for each team */ first: readonly [number, number]; /** sent off */ off: readonly boolean[]; /** the winners' captain at kick-off, who lifts the cup whether or not he is still on the pitch */ lifter?: number; /** a final has been won, or the league: the winners get the cup, or the trophy */ feast?: Feast; /** this screen's manager has lost the final */ lost?: boolean; /** everybody at the champions' club */ company?: NonNullable<LiveStart['squads']>[number] }
export class FullTime implements Pageant {
  /** where each man comes in his team, the one in the middle first */ readonly order: number[]; #w: Whistle; /** the middle of the winners, and of the losers */ readonly joy: Spot; readonly gloom: Spot;
  constructor(w: Whistle) {
    this.#w = w; const side = w.winner === 1 ? 1 : -1;
    this.joy = { x: side * 12, z: 5 }; this.gloom = { x: side * -13, z: 5 };
    this.order = Array.from({ length: 22 }, () => 99);
    for (const t of [0, 1] as const) { let k = 0; const all = Array.from({ length: 11 }, (_, i) => t * 11 + i).filter((i) => !w.off[i]); for (const i of [w.first[t], ...all.filter((x) => x !== w.first[t] && x % 11), ...all.filter((x) => x !== w.first[t] && x % 11 === 0)]) if (all.includes(i)) this.order[i] = k++; }
  }
  /** the part of the cup lift that is on, if this is one. Its photo stays behind the card. */
  part(scene: Closing): Part | undefined { const f = this.#w.feast; return !f ? undefined : isPart(scene) ? scene : scene !== 'card' ? undefined : f === 'party' ? 'party' : 'photo'; }
  /** the side the winners come from */
  get side(): 1 | -1 { return this.#w.winner === 1 ? 1 : -1; }
  won(i: number): boolean { return this.#won(i); }
  #won(i: number): boolean { return this.#w.winner === (i < 11 ? 0 : 1); }
  /** when he is with the others */
  #there(k: number): number { return k < 3 ? 0.35 + k * 0.25 : 0.7 + k * 0.16; }
  /** Where man `i` is, and what he does. `last`: where the match left him. */
  man(i: number, scene: Closing, t: number, last: Spot): Spot & { pose?: PoseName } {
    const k = this.order[i]!, home = i < 11, side = home ? -1 : 1;
    if (k > 10) return last;
    const part = this.part(scene);
    if (part) return place(k, this.#won(i), part, t, this.side);
    if (scene === 'thanks' || scene === 'card') {
      // they walk a few steps towards the stand, clapping
      const row = k % 3, from = this.#w.winner === undefined ? 4.4 : 5.4, went = Math.max(0, Math.min(2.6, t - from)), go = went < 1.9 ? went : 1.9 + (went - 1.9) - ((went - 1.9) ** 2) / 1.4;
      return { x: side * (0.9 + (k % 11) * 0.47 + 0.25 * Math.sin(i * 5.3)), z: 4.5 - row * 1.55 + 0.4 * Math.sin(i * 2.9) + go * 1.15, pose: (i * 5) % 7 ? 'thanks' : 'applaud' };
    }
    if (scene === 'hands') {
      const [px, pz] = PAIRS[k]!, meets = 0.3 + k * 0.17, far = 0.5 + 1.5 * (1 - smooth((t - meets + 1.1) / 1.1)) + /* and on to the next one */ 0.5 * smooth((t - meets - 2.2) / 0.9);
      return { x: px + side * far, z: pz, ...(t > meets - 0.15 && t < meets + 2.1 ? { pose: 'shake' as const } : {}) };
    }
    if (this.#won(i)) {
      const [ax, az] = AROUND[k]!, there = scene === 'gloom' ? 0 : this.#there(k), left = Math.max(0, there - t) * 4.2, dir = Math.atan2(az - 1.2, ax || 0.4);
      return { x: this.joy.x + ax + Math.cos(dir) * left, z: this.joy.z + az + Math.sin(dir) * left, ...(left < 2.4 && { pose: left > 0 ? 'celebrate' as const : JOY[(k + i) % JOY.length]! }) };
    }
    const spot = LOST[k];
    if (spot && scene === 'gloom') return { x: this.gloom.x + spot[0], z: this.gloom.z + spot[1], pose: spot[2] };
    // out of the winners' picture
    const dx = last.x - this.joy.x, x = Math.abs(dx) < 13 && last.z > -22 ? this.joy.x + (this.joy.x < 0 ? 13 + Math.abs(dx) * 0.6 : -13 - Math.abs(dx) * 0.6) : last.x, inLost = scene === 'gloom' && Math.abs(x - this.gloom.x) < 9 && last.z > -9 ? -14 : 0;
    return { x, z: last.z + inLost, pose: k % 2 ? 'despair' : 'sunk' };
  }
  referee(scene: Closing): Spot { const part = this.part(scene); if (part) return part === 'medals' ? HOST : /* out of the team's picture */ { x: this.side * -11.5, z: 0.8 }; return scene === 'hands' ? { x: 1.5, z: -11 } : { x: 0, z: -9 }; }
  eyes(i: number, scene: Closing, at: Spot): Spot {
    const part = this.part(scene);
    if (part === 'honour') return i < 22 && !this.#won(i) ? { x: at.x, z: 2.25 } : { x: at.x - this.side * 10, z: at.z };
    if (part && heading(part)) return { x: at.x + Math.sin(heading(part)) * 10, z: at.z + Math.cos(heading(part)) * 10 };
    if (part && !this.#won(i) && this.#sits(part)) return { x: at.x * 0.8, z: at.z - 12 };
    if (part) return i < 22 && !this.#won(i) ? { x: at.x + this.side * 4, z: at.z + 1.5 } : { x: at.x * 0.7, z: 40 };
    if (scene === 'thanks' || scene === 'card' || i > 21) return { x: at.x * 0.7, z: 45 };
    if (scene === 'hands') return { x: at.x + (i < 11 ? 30 : -30), z: at.z + 1 };
    if (this.#won(i)) return this.order[i] ? { x: this.joy.x + (this.joy.x - at.x) * 0.2, z: this.joy.z + 4 } : { x: at.x, z: 40 };
    return { x: at.x + (this.joy.x < 0 ? -2 : 2), z: at.z + 9 };
  }
  /** under the cup lift only those are seen who are part of it: the losers go once they have their medals */
  hidden(): boolean { return false; }
  gone(i: number, scene: Closing): boolean { const part = this.part(scene); return !!part && (this.order[i]! > 10 || (part !== 'medals' && part !== 'honour' && !this.#won(i) && !this.#sits(part))); }
  /** he is one of the beaten, sitting on the grass while the others lift the cup */
  sits(i: number, scene: Closing): boolean { const part = this.part(scene); return !!part && !this.#won(i) && this.#sits(part) && this.order[i]! <= 10; }
  #sits(part: Part): boolean { return this.#w.feast === 'cup' && (part === 'lift' || part === 'round'); }
  /** how high what he stands on is */
  up(scene: Closing, at: Spot): number { const part = this.part(scene); return part && part !== 'medals' && part !== 'honour' && part !== 'party' ? raised(at) : 0; }
  frame(n: number, scene: Closing, last: Int16Array): Int16Array {
    const f = new Int16Array(FRAME.size), t = n / STEP;
    for (let i = 0; i < 22; i++) {
      const p = this.man(i, scene, t, { x: last[i * 2]! / 100 - 52.5, z: last[i * 2 + 1]! / 100 - 34 }); f[i * 2] = Math.round((p.x + 52.5) * 100); f[i * 2 + 1] = Math.round((p.z + 34) * 100);
      if (p.pose) f[49 + (i >> 1)]! |= i % 2 ? code(p.pose) << 8 : code(p.pose);
    }
    // the ball lies at the side, where nobody needs it
    for (const at of [44, FRAME.path, FRAME.path + 3, FRAME.path + 6]) { f[at] = 5250; f[at + 1] = 300; }
    f[48] = -1;
    return f;
  }
  shot(scene: Closing, t: number): Shot {
    const part = this.part(scene); if (part) return view(part, t, this.side, this.#w.lost);
    if (scene === 'joy') { const u = smooth(t / 3.6); return { eye: [this.joy.x + 1.6 - 1.2 * u, 1.75, this.joy.z + 9.6 - 1.7 * u], look: [this.joy.x, 1.12, this.joy.z - 0.5], fov: 30 }; }
    if (scene === 'gloom') { const u = smooth((t - 3.4) / 2.4); return { eye: [this.gloom.x - 1.2 + 1.1 * u, 1.45, this.gloom.z + 9.2 - 0.9 * u], look: [this.gloom.x, 0.78, this.gloom.z - 0.5], fov: 33 }; }
    if (scene === 'hands') { const u = smooth(t / 4.4); return { eye: [1.6 - 1.6 * u, 1.75, 9.6 - 1.3 * u], look: [0, 1.05, -0.5], fov: 30 }; }
    const u = smooth((t - 4.4) / 4); return { eye: [0, 2.3 - 0.2 * u, 19.2 - 1.2 * u], look: [0, 1.35, 4], fov: 35 };
  }
}
