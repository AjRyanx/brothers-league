/** Moves a 3D player the way the match says: legs that fit his speed, a recorded movement for everything he does,
 *  feet that stay where they stand, and foot, head or hands that meet the ball. */
import type { Reach } from './figures.ts';
import { type Bone, Matrix4, Quaternion, Vector3 } from 'three';
import { type PoseName, SIZES, SWING } from '@bl/art';
import { FRAME } from '@bl/server/protocol';
import type { Strike } from '@bl/engine';
import type { Man } from './man.ts';
import type { Clip, Files, Touch } from './men-files.ts';

/** The slowest the match is shown is still this much faster than life, so movements are too */
export const TEMPO = 1.7;
/** steps before he strikes it: from when he looks where it will go, and until when. Then his eyes are back on the ball. */
export const LOOKUP = { from: 7, to: 2.2 };
/** Where the man with the ball looks just before he passes or shoots: the way it will go, as `Say.target`. `ahead`: the frame on the screen and the ones to come, each with how many steps on it is. `u`: how far the picture is past the first. Only for the eye: the match has long decided. */
export function target(ahead: readonly (readonly [Int16Array | undefined, number])[], i: number, u: number): number | undefined {
  if (ahead[0]?.[0]?.[48] !== i) return undefined;
  for (const [f, k] of ahead) {
    if (f?.[FRAME.kick] !== i + 1) continue;
    const left = k + SWING.strike - f[FRAME.kick + 2]! / 100 - u, angle = f[FRAME.kick + 1]! / 100;
    return left > LOOKUP.to && left <= LOOKUP.from ? Math.atan2(Math.cos(angle), Math.sin(angle)) : undefined;
  }
  return undefined;
}
const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const wrap = (a: number) => a - TAU * Math.round(a / TAU), ease = (dt: number, fast: number) => 1 - Math.exp(-dt * fast);
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), E = new Vector3(), F = new Vector3(), G = new Vector3(), H = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), q4 = new Quaternion(), M = new Matrix4();
/** turns a step ahead (z) and to the left (x) into the way he looks */
const turned = (x: number, z: number, a: number, o: Vector3, y = 0): Vector3 => o.set(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a));

/** A pose: a turn for every driven bone, and where the hips are */
interface Pose { q: Float32Array; h: Float32Array }
/** A lost match: he drops to his knees and bows his head, or already sits on the grass. Both are parts of other recordings. Without those he hangs his head. */
function downcast(all: Record<string, Clip>): Record<string, Clip> {
  const kneel = all['knees/dm_tu_walk_1_0_idle_guts_kneel'], falls = all['injured/fall_lowbody_0_0_180_roll_v2']; if (!kneel || !falls) return { sunk: all.despair! };
  // the end of a fall: he has turned round and sits there, looking down
  const from = Math.round(2.75 * falls.fps), n = falls.n - from, bones = falls.q.length / falls.n, x = falls.x.slice(from * 3), dx = x[0]!, dz = x[2]!; for (let i = 0; i < x.length; i += 3) { x[i]! -= dx; x[i + 2]! -= dz; }
  return { sunk: kneel, sat: { ...falls, n, q: falls.q.subarray(from * bones), x, down: [falls.down[0].slice(from), falls.down[1].slice(from)], hold: 0.37, free: [falls.free![0] - 2.75, true] } };
}
type Three = readonly [number, number, number];
/** One still moment for a picture. Hands are metres to his left, up and to the front from the middle of his chest. */
export interface Still { /** the recording it is taken from, and when in it */ clip?: string; t?: number; /** only his arms and chest are from it */ upper?: boolean; /** how far his chest is turned away, in radians */ yaw?: number; /** and how far he leans to the front */ lean?: number; /** both hands, or his left and his right */ fist?: number | readonly [number, number]; /** fingers that are straight all the same, 1 is the thumb */ straight?: Partial<Record<'L' | 'R', readonly number[]>>; /** how far a shoulder goes up with a raised arm, in radians */ shrug?: Partial<Record<'L' | 'R', number>>; hands?: Partial<Record<'L' | 'R', { at: Three; /** where the elbow points */ elbow: Three; /** where the fingers point, and the palm */ palm?: readonly [Three, Three] }>>; /** what his face does */ mood?: Record<string, number> }
interface Gait { /** metres in two steps */ stride: number; late: number }
export class Library {
  readonly n: number; readonly clips: Record<string, Clip>; readonly driven: number[]; readonly names: string[]; readonly upper: Uint8Array; readonly sets: Record<string, string[]>; #twin: number[]; #reach = new Map<string, Vector3>(); #gaits = new Map<string, Gait>();
  constructor(f: Files) {
    this.sets = { ...f.sets }; this.clips = { ...f.clips, ...downcast(f.clips) }; this.driven = f.driven; this.n = f.driven.length; this.names = f.driven.map((i) => f.order[i]!);
    this.#twin = this.names.map((n) => this.names.indexOf(n.replace(/\.(L|R)$/, (_, s) => (s === 'L' ? '.R' : '.L'))));
    this.upper = Uint8Array.from(this.names, (n) => (/^(spine|clavicle|shoulder|upperarm|lowerarm|wrist|neck|head)/.test(n) ? 1 : 0));
  }
  pose(): Pose { return { q: new Float32Array(this.n * 4), h: new Float32Array(3) }; }
  /** Adds a moment of a movement to a pose. `mirror` swaps left and right. */
  add(o: Pose, c: Clip, t: number, w: number, mirror = false, only?: Uint8Array): void {
    if (w <= 0) return;
    const raw = t * c.fps, f = c.loop ? ((raw % c.n) + c.n) % c.n : clamp(raw, 0, c.n - 1.001), a = Math.floor(f) % c.n, b = c.loop ? (a + 1) % c.n : Math.min(c.n - 1, a + 1), u = f - Math.floor(f), N = this.n, q = c.q, out = o.q;
    for (let k = 0; k < N; k++) {
      if (only && !only[k]) continue;
      const s = mirror ? this.#twin[k]! : k, i = (a * N + s) * 4, j = (b * N + s) * 4, d = q[i]! * q[j]! + q[i + 1]! * q[j + 1]! + q[i + 2]! * q[j + 2]! + q[i + 3]! * q[j + 3]! < 0 ? -u : u, m = mirror ? -1 : 1, e = k * 4;
      const x = q[i]! * (1 - u) + q[j]! * d, y = (q[i + 1]! * (1 - u) + q[j + 1]! * d) * m, z = (q[i + 2]! * (1 - u) + q[j + 2]! * d) * m, v = q[i + 3]! * (1 - u) + q[j + 3]! * d, r = out[e]! * x + out[e + 1]! * y + out[e + 2]! * z + out[e + 3]! * v < 0 ? -w : w;
      out[e]! += x * r; out[e + 1]! += y * r; out[e + 2]! += z * r; out[e + 3]! += v * r;
    }
    if (only) return;
    for (let i = 0; i < 3; i++) o.h[i]! += (c.x[a * 3 + i]! * (1 - u) + c.x[b * 3 + i]! * u) * w * (mirror && !i ? -1 : 1);
  }
  /** which way he runs at a moment of a recording, seen from the way he came */
  course(c: Clip, t: number, mirror: boolean): number { const a = this.hips(c, t - 0.2, mirror, H), x = a.x, z = a.z, b = this.hips(c, t + 0.2, mirror, H); return Math.atan2(b.x - x, b.z - z); }
  even(o: Pose): void { const q = o.q; for (let i = 0; i < q.length; i += 4) { const l = Math.hypot(q[i]!, q[i + 1]!, q[i + 2]!, q[i + 3]!) || 1; q[i]! /= l; q[i + 1]! /= l; q[i + 2]! /= l; q[i + 3]! /= l; } }
  blend(o: Pose, from: Pose, w: number): void {
    const q = o.q, p = from.q;
    for (let i = 0; i < q.length; i += 4) { const s = q[i]! * p[i]! + q[i + 1]! * p[i + 1]! + q[i + 2]! * p[i + 2]! + q[i + 3]! * p[i + 3]! < 0 ? -1 : 1; for (let k = 0; k < 4; k++) q[i + k] = p[i + k]! * (1 - w) + q[i + k]! * w * s; }
    for (let i = 0; i < 3; i++) o.h[i] = from.h[i]! * (1 - w) + o.h[i]! * w;
    this.even(o);
  }
  hips(c: Clip, t: number, mirror: boolean, o: Vector3): Vector3 { const f = clamp(t * c.fps, 0, c.n - 1.001), a = Math.floor(f), u = f - a, at = (i: number) => c.x[a * 3 + i]! * (1 - u) + c.x[a * 3 + 3 + i]! * u; return o.set(at(0) * (mirror ? -1 : 1), at(1), at(2)); }
  /** Two steps of a walk or run, and when in them his left foot stands: every one of them is played so that this comes at the same time */
  gait(name: string): Gait {
    let g = this.#gaits.get(name);
    if (!g) { const c = this.clips[name]!, d = c.down[0], on = [...d].map((v, k) => (v === '1' ? (k / c.n) * TAU : NaN)).filter((v) => !Number.isNaN(v)), mid = Math.atan2(on.reduce((n, v) => n + Math.sin(v), 0), on.reduce((n, v) => n + Math.cos(v), 0)) / TAU; g = { stride: (Math.abs(c.across || c.speed) * c.n) / c.fps, late: mid - 0.2 }; this.#gaits.set(name, g); }
    return g;
  }
  /** Where a man of this build has his foot, head or hands at the touch, seen from his hips on the grass */
  reach(man: Man, name: string, mirror: boolean): Vector3 {
    const key = `${man.key}/${name}/${mirror}`; let v = this.#reach.get(key);
    if (!v) {
      const c = this.clips[name]!, p = this.pose(), t = c.touch!, side = (t.side === 'L') !== mirror ? 'L' : 'R'; this.add(p, c, t.t, 1, mirror); this.even(p); p.h[0] = p.h[2] = 0;
      this.apply(man, p); man.group.position.set(0, 0, 0); man.group.rotation.set(0, 0, 0); man.group.scale.setScalar(1); man.group.updateMatrixWorld(true);
      v = t.how === 'hands' ? between(man, new Vector3()) : t.how === 'hand' || t.how === 'fists' ? pushes(man, t, side, new Vector3()) : spot(man.bone(t.how === 'head' ? 'head' : `ball.${side}`), new Vector3());
      this.#reach.set(key, v);
    }
    return v;
  }
  /** what was played last, so that the same recording does not come twice in a row */ #seen = new Map<string, number>(); #count = 0;
  played(play: string): void { this.#seen.set(play, ++this.#count); }
  /** Every recording of a movement, the first one last */
  all(name: string, set = name): string[] { const more = this.sets[set] ?? []; return this.clips[name] ? [...more, name] : more; }
  #ease = new Map<string, Map<string, number>>();
  /** How easy each recording of a movement looks beside the others, 1 to -1: does he have the ball close to him when he touches it, or does he stretch for it? Measured, not taken from its name. */
  #eased(set: string, list: string[]): Map<string, number> {
    let e = this.#ease.get(set);
    if (!e || e.size !== list.length) {
      const reach = (n: string) => { const c = this.clips[n]!, t = c.touch; if (!t) return 0; const h = this.hips(c, t.t, false, H); return Math.hypot(t.at[0] - h.x, t.at[2] - h.z); }, by = list.map((n): [string, number] => [n, reach(n)]).sort((a, b) => a[1] - b[1]);
      e = new Map(by.map(([n], i) => [n, by.length > 1 ? 1 - (2 * i) / (by.length - 1) : 0])); this.#ease.set(set, e);
    }
    return e;
  }
  /** One of them for each player */
  own(name: string, who: number): string { const more = this.sets[name]; return more && who % (more.length + 1) ? more[(who % (more.length + 1)) - 1]! : name; }
  /** The recording that fits this moment best: he already looks and runs that way, and the ball comes that high. Those that fit as well take turns. */
  pick(name: string, m: { yaw: number; turn: number; /** where the ball goes */ go?: number; pace?: number; /** how high the ball is, in metres */ high?: number; set?: string; /** only those of the set */ bare?: boolean; /** only as they were recorded, never mirrored */ right?: boolean; /** only those of a man who runs, or only those of one who hardly does */ runs?: boolean; /** how fast and which way he goes on */ goes?: number; out?: number; /** the foot he strikes it with */ foot?: 'L' | 'R' | undefined; /** how well it comes off: -1 poor, 0 ordinary, 1 clean */ clean?: number | undefined }): { play: string; mirror: boolean } {
    let best = Infinity, play = name, mirror = false; const list = m.bare && this.sets[m.set!] ? this.sets[m.set!]! : this.all(name, m.set), ease = m.clean === undefined ? undefined : this.#eased(m.set && this.sets[m.set] ? m.set : name, list);
    for (const [i, n] of list.entries()) {
      const c = this.clips[n]!, t = c.touch; if (m.runs !== undefined && (c.pace ?? 0) > 2.2 !== m.runs) continue;
      const dir = c.turn ?? t?.dir ?? 0, luck = ((Math.imul(m.turn * 31 + i * 7 + 11, 0x9e3779b1) >>> 0) / 2 ** 32) * 0.55;
      const cost = luck + (m.pace === undefined ? 0 : Math.min(1.2, 0.28 * Math.abs(m.pace - (c.pace ?? 2.5)))) + (m.high === undefined || !t ? 0 : 1.6 * Math.abs(m.high - t.at[1])) + (m.goes === undefined || c.goes === undefined ? 0 : Math.min(1, 0.24 * Math.abs(m.goes - c.goes))) + (ease ? NEAT * Math.abs(m.clean! - ease.get(n)!) : 0) + 0.7 * Math.exp((this.#seen.get(n) ?? -99) / 9 - this.#count / 9);
      for (const side of m.right ? [false] : [false, true]) { const off = m.go === undefined ? (side === (((m.turn >> 1) + i) % 2 === 1) ? 0 : 1) : Math.abs(wrap(m.go - (side ? -dir : dir) - m.yaw)) + (side && !dir ? 1e-3 : 0) + (m.out === undefined || !t || c.turn !== undefined ? 0 : c.out === undefined ? 0.35 : 0.6 * Math.abs(wrap(m.out - m.yaw - (side ? -c.out : c.out)))); const other = m.foot && t?.how === 'foot' && ((t.side === 'L') !== side ? 'L' : 'R') !== m.foot ? 1.4 : 0; if (cost + off + other < best) { best = cost + off + other; play = n; mirror = side; } }
    }
    return { play, mirror };
  }
  apply(man: Man, p: Pose): void { for (let k = 0; k < this.n; k++) man.bones[this.driven[k]!]!.quaternion.fromArray(p.q, k * 4); man.bones[0]!.position.set(p.h[0]!, p.h[1]! * man.lift, p.h[2]!); }
}
const spot = (b: Bone, o: Vector3): Vector3 => o.setFromMatrixPosition(b.matrixWorld), way = (b: Bone, o: Quaternion): Quaternion => o.setFromRotationMatrix(M.extractRotation(b.matrixWorld));
/** middle of what he holds, just in front of the wrists */
const between = (man: Man, o: Vector3, k = 1): Vector3 => { spot(man.bone('wrist.L'), A); spot(man.bone('wrist.R'), B); spot(man.bone('spine01'), C); o.copy(A).add(B).multiplyScalar(0.5); return o.add(C.sub(o).negate().normalize().multiplyScalar(0.09 * k)); };

/** The ball just off his palm or his two fists */
const pushes = (man: Man, t: Touch, side: 'L' | 'R', o: Vector3, k = 1): Vector3 => { if (t.how === 'fists') return between(man, o, k * 2.2); spot(man.bone(`wrist.${side}`), o); return o.add(A.copy(o).sub(spot(man.bone(`lowerarm01.${side}`), B)).normalize().multiplyScalar(Math.hypot(...t.off) * k)); };

/** What the match says about one man in one picture. Metres and real seconds; `yaw` 0 looks along z. */
export interface Say {
  x: number; z: number; vx: number; vz: number; size: number; dt: number; pose: PoseName; since: number;
  /** which player he is: everybody has his own way to run */ who?: number;
  /** `far`: metres the ball will go, `high` or along the grass. `ball`: where he strikes it. */
  strike?: { swing: number; angle: number; /** how well it comes off: -1 poor, 0 ordinary, 1 clean */ clean?: number; far?: number; high?: boolean; ball?: Vector3; /** the match says which foot */ foot?: 'L' | 'R'; /** he bends it with the inside of that foot */ curl?: boolean; /** how a shot is struck, see STRIKES */ way?: Strike }; dive?: { q: number; aim: number };
  /** a keeper on his feet meets a shot this high (metres), and holds it or not */ save?: { high: number; holds: boolean };
  /** the ball comes to him: in how many steps, and where he takes it */ takes?: { steps: number; ball: Vector3; clean?: number; /** with a man at his back: his body in between, away from him, or it runs past them both */ back?: 'atback' | 'backturn' | 'through' };
  /** he goes for the ball of another man: 1 he comes away with it, 0 he gets it away from him, -1 he misses */ tackles?: number;
  /** he takes on an opponent: how, how far he turns (radians, to his left), and steps since it was decided */ trick?: { kind: Trick; turn: number; t: number };
  /** a foul he does or suffers: how, steps since he is hit (below zero before that), a bad one, whether the other stays on his feet, and where the other is */ foul?: { does: boolean; kind: 'slide' | 'trip' | 'hold' | 'shove'; t: number; hard: boolean; stays: boolean; x: number; z: number; man?: Man };
  /** he wins the ball from an opponent's feet: in how many steps, below zero just after that, and where it is then */ wins?: { steps: number; x: number; z: number }; /** he runs with the ball: steps until his foot is at it, below zero just after that */ taps?: number; /** and which foot */ tapFoot?: 'L' | 'R'; /** all his touches that are known already, and where the ball is then */ touches?: { steps: number; foot: 'L' | 'R'; x: number; z: number }[];
  /** the nearest opponent, and whether he goes to ground for the ball */ rival?: { x: number; z: number; vx: number; vz: number; slides?: boolean };
  /** how he runs half a second from now, how in the next step, and in how many steps that begins */ next?: { vx: number; vz: number; soon?: { vx: number; vz: number }; steps: number }; /** he is near the opponent who has the ball */ press?: boolean; /** the other team has the ball, or had it last: he defends */ guards?: boolean; /** the ball has just been taken off him */ robbed?: boolean;
  /** only the referee: what he shows, `n` changes for the next sign, and which way he points */ sign?: { n: number; kind: string; go: number; holds?: boolean }; /** one of his own team has the ball */ mate?: boolean;
  /** he takes his eyes off the ball and looks over a shoulder, or lifts his head when he has it */ glance?: 1 | -1; /** he looks up to where he is about to play it, a direction on the ground: see `target` */ target?: number;
  ball: Vector3; /** metres a second */ ballSpeed: number; /** he has the ball */ owns: boolean; keeper: boolean; /** he brings the ball back in his hands */ carries?: boolean; /** he stands to attention, as before the kick-off: no stretching and no looking about */ calm?: boolean; still: boolean;
  /** 0: everything, 1: hands only at the ball, 2: he is too small to see where his feet stand */ detail: 0 | 1 | 2;
  /** his hands are held there */ reach?: { L?: Reach; R?: Reach };
}
/** Where the ball is drawn while it is in his hands or in a trick, and how much that counts. Otherwise it goes its own way, and his feet have to find it. */
export interface Held { at: Vector3; w: number; /** in his hands, not at his feet */ tight?: boolean }
/** the recorded movement for each thing a man does */
const ACTS: Partial<Record<PoseName, string>> = { kick: 'pass', shoot: 'shoot', header: 'header', throw: 'throw', tackle: 'tackle', slide: 'slide', dive: 'diveLowL', catch: 'catch', knees: 'knees', fist: 'fist', despair: 'despair', injured: 'injured', trip: 'trip', argue: 'argue', hop: 'hop', sky: 'sky', belly: 'belly', sunk: 'sunk' };
/** what he only does with his arms, while his legs go on */
const ARMS_ONLY: Partial<Record<PoseName, string>> = { celebrate: 'celebrate', plane: 'plane', ear: 'ear', applaud: 'applaud', thanks: 'applaud' };
/** Which recording fits this moment: how far the ball goes and how high it comes, and else each player his own */
/** the recordings for each way of shooting. Those that are missing look like any other shot. */
/** how much that counts beside which way he turns (1 for a radian) and what was seen last */
const NEAT = 0.45;
const STRUCK_AS: Partial<Record<Strike, string>> = { placed: 'place', driven: 'drive', chip: 'chip', poke: 'poke', outside: 'outfoot', stretch: 'stretch', overhead: 'overhead' };
/** a header with a man against him, or going back under the ball: these were recorded by themselves */
function aloft(s: Say, lib: Library): 'crowded' | 'backhead' | undefined {
  const k = s.strike!; if ((k.ball ?? s.ball).y < 1.7 * s.size) return undefined;
  if (lib.sets.crowded && s.rival && Math.hypot(s.x - s.rival.x, s.z - s.rival.z) < 1.25 * s.size && Math.hypot(s.vx, s.vz) < 2.5) return 'crowded';
  return lib.sets.backhead && s.vx * Math.cos(k.angle) + s.vz * Math.sin(k.angle) < -1.2 ? 'backhead' : undefined;
}
function fits(pose: PoseName, s: Say, turn: number, lib: Library): string {
  const k = s.strike, far = k?.far ?? 0, y = (k?.ball ?? s.ball).y / s.size, odd = turn % 2 === 1;
  if (pose === 'kick') return y > 0.45 ? 'volley' : k?.high ? (Math.abs(s.z) > 16 && Math.abs(s.x) > 24 && far < 42 ? 'cross' : 'long') : far && far < 17 ? 'short' : 'pass';
  if (pose === 'shoot') return y > 0.45 ? 'volley' : far > 21 ? 'drive' : far && far < 13 ? 'place' : 'shoot';
  if (pose === 'header') return y < 1.55 ? 'fling' : y < 1.95 ? 'nod' : y > 2.1 ? 'leap' : 'header';
  if (pose === 'throw' && s.keeper) return 'hurl';
  // he stands in the way of a man who comes at him, and reaches for the ball of one who does not
  // a shot comes at him and nobody has the ball near him: he throws himself in front of it
  if (pose === 'tackle' && lib.sets.shotblock && !s.owns && s.ballSpeed > 9 && (!s.rival || Math.hypot(s.x - s.rival.x, s.z - s.rival.z) > 1.8 * s.size)) return 'shotblock';
  if (pose === 'tackle') { const r = s.rival, v = Math.hypot(s.vx, s.vz), u = r ? Math.hypot(r.vx, r.vz) : 0; /* side by side he uses his shoulder */ if (r && lib.sets.shoulder && v > 4 && u > 4 && s.vx * r.vx + s.vz * r.vz > 0.8 * u * v && Math.hypot(s.x - r.x, s.z - r.z) < 1.6 * s.size) return 'shoulder'; return r && (s.x - r.x) * r.vx + (s.z - r.z) * r.vz > 0.15 * Math.hypot(s.x - r.x, s.z - r.z) * Math.hypot(r.vx, r.vz) && Math.hypot(r.vx, r.vz) > 0.5 ? 'block' : 'tackle'; }
  if (pose === 'sunk') return lib.clips.sat && (s.who ?? 0) % 2 ? 'sat' : 'sunk';
  if (pose === 'slide') return odd ? 'popup' : 'slide';
  if (pose === 'catch') { const h = s.save?.high ?? s.ball.y; return s.save && !s.save.holds ? (h > 3.5 && lib.sets.big ? 'big' : h > 3.5 ? 'catch' : h > 2.8 ? 'claim' : h > 2.45 ? (lib.sets.late ? 'late' : 'claim') : h > 1.95 ? 'tip' : h > 1.3 ? 'punch' : 'catch') : h > 1.7 ? 'claim' : h < 0.55 ? 'pickup' : 'catch'; }
  return ACTS[pose]!;
}
/** A way past an opponent, and what the first collection of movements has for it */
type Trick = 'feint' | 'push' | 'cut' | 'show' | 'still' | 'turnback';
const TRICKS: Record<Trick, string> = { feint: 'stepover', push: 'stopgo', cut: 'sidestep', show: 'stepover', still: 'stepover', turnback: 'sidestep' };
/** those that begin from standing */ const SLOW = new Set<string>(['still', 'turnback']);
/** What he does while he runs on: a first touch, a trick past an opponent when the match says that he takes him on, a wave for the ball. It never moves him or takes longer than the match allows. */
const TAKES = new Set(['control', 'controlrun', 'controlhigh', 'controlback', 'controlbounce', 'heavy', 'atback', 'backturn', 'through']), BALL = new Set(['stepover', 'sidestep', 'stopgo', 'feint', 'push', 'cut', 'show', 'still', 'turnback', 'over']);
/** he turns, sets off, stops, turns on the spot, or gives a sign: the recording turns him by itself */
/** what he does to get past a man: the ball is timed to these feet */
const TRICKS_ON = new Set(['feint', 'push', 'cut', 'show', 'still', 'turnback']);
/** he stays on his feet in them, so he can touch the ball before and after what they are about */ const DUELS = new Set(['tackle', 'block', 'shoulder']);
const WAYS = new Set(['turn', 'start', 'stop', 'spin', 'refpoint', 'reflow', 'refwhistle', 'refrun', 'refplay', 'refstart', 'refcard', 'refend']);
const OWN = new Set([...TAKES, ...BALL, ...WAYS, 'stagger', 'knocked', 'tugged', 'call']);
/** he holds him by the shirt this many steps before it is a foul: see CLASH in live.ts */
const HELD = 3;
/** when he can run on again, in seconds of the movement, and whether he lies on the ground before that */
const FREE: Record<string, [number, boolean]> = {
  pass: [1.2, false], shoot: [1.55, false], header: [1.25, false], throw: [1.05, false], tackle: [0.85, false], slide: [1.3, true], diveLowL: [2.6, true], catch: [1.1, false], knees: [3, true], fist: [1.2, false], despair: [3.3, false], injured: [4.4, true],
  short: [1, false], long: [1.5, false], cross: [1.2, false], volley: [1.35, false], drive: [1.5, false], place: [1.2, false], nod: [0.85, false], leap: [1.5, false], fling: [2.7, true], block: [0.85, false], popup: [1.4, true], punch: [1.5, false], claim: [1.5, false], tip: [1.6, false], late: [2.8, true], big: [1.4, false], pickup: [1.5, false], hurl: [1.55, false],
  trip: [3, true], argue: [3, false], hop: [1.8, false], sky: [1.8, false], belly: [3.2, true], control: [0.75, false], stepover: [1.1, false], sidestep: [1.35, false], stopgo: [1.6, false], call: [1.4, false],
};
/** they wait here until the match lets them go on */
const HOLD: Record<string, number> = { knees: 1.9, injured: 2.9, despair: 2.6, sky: 1.2, belly: 1.9 }, AGAIN = new Set(['hop', 'argue']);
interface Act { /** seconds the recording has waited for him */ waits?: number; /** which way he looked when he began to turn, and what the recording turns too little */ base?: number; off?: number; from?: number; /** he takes the ball on the move */ runs?: boolean; /** he has caught or parried it by now */ known?: boolean; /** how far he was a picture ago, and where the ball lay when a trick began */ was?: number; lay?: Vector3; pose: PoseName; clip: string; /** it is a foul, and he does it or suffers it */ foul?: 'does' | 'gets'; /** the recording of it */ play: string; mirror: boolean; t: number; /** the match has finished with it, he only gets back to running */ over: boolean; swing: number; /** the ball at the touch */ ball: Vector3; delta: Vector3; /** what the foot still lacked at the end */ last: Vector3; /** how high a dive goes */ aim: number; met: boolean }
interface Foot { on: boolean; /** it has left the grass early and waits for the next step */ up: boolean; lock: Vector3; gap: Vector3; step: number; from: Vector3; was: Vector3; /** where his step alone has it */ toe: Vector3; air: number; /** seconds since it came up */ free: number; /** how far his step is changed to fit his way, seen from him, and how far it was when he began something else */ fit: Vector3; old: Vector3 }
const foot = (): Foot => ({ on: false, up: false, lock: new Vector3(), gap: new Vector3(), step: 0, from: new Vector3(), was: new Vector3(NaN), toe: new Vector3(NaN), air: 0, free: 9, fit: new Vector3(), old: new Vector3() });
const REACHES = 0.992, UNDER = { L: ['upperleg02.L', 'lowerleg02.L'], R: ['upperleg02.R', 'lowerleg02.R'] } as const;
const LEGS = { L: ['upperleg01.L', 'lowerleg01.L', 'foot.L'], R: ['upperleg01.R', 'lowerleg01.R', 'foot.R'] } as const, ARMS = { L: ['upperarm01.L', 'lowerarm01.L', 'wrist.L'], R: ['upperarm01.R', 'lowerarm01.R', 'wrist.R'] } as const;
/** half the ball the movements were recorded with against the one of the match */
const BIGGER = SIZES.ball - 0.11;

export class Mover {
  readonly held: Held = { at: new Vector3(), w: 0 };
  #lib: Library; #now: Pose; #from: Pose; #fade = 1; #phase: number; #idle: number; #yaw = 0; #came = 9; #twist = 0; #look = 0; #back = false; #turning = false; #arms = 0; #armBeat = 0; #aside = 0; /** how fast he comes round just now, radians a second */ #turns = 0; #guard = 0; #bored = 0; #calm = 0; #carry = 0; #withBall = false; #shields = false; #sign = 0; #signs: 'three' | 'badge' | 'ear' | 'shake' = 'three'; #signBeat = 0; #cheer = 'celebrate'; #act: Act | undefined; #shift = new Vector3(); #feet = { L: foot(), R: foot() }; #fresh = true; #at = new Vector3(); #tilt = new Vector3(); #vel = new Vector3(); #grip = 0; #ready = 0; #hand: Record<string, { along: Vector3; palm: Vector3 }> = {}; #handOf: Man | undefined; #rest = 0; #size = 1;
  constructor(lib: Library, i: number) { this.#lib = lib; this.#now = lib.pose(); this.#from = lib.pose(); this.#phase = (i * 0.37) % 1; this.#idle = i * 0.73; this.#fidget = 4 + ((i * 5) % 17); }
  /** The picture has jumped: he comes from nowhere */
  cut(): void { this.#fresh = true; }
  get yaw(): number { return this.#yaw; }
  /** what he is doing, for tests */
  get act(): { clip: string; t: number; touch: number } | undefined { const a = this.#act; return a && { clip: a.clip, t: a.t, touch: this.#lib.clips[a.play]!.touch?.t ?? -1 }; }
  /** which recording that is, for tests */
  get plays(): string | undefined { return this.#act?.play; }
  /** how he goes just now, for the tests: his pace, and forwards, sideways, backwards or with the ball */ #pace = 0;
  get gait(): { pace: number; kind: string } { return { pace: this.#pace, kind: this.#withBall ? 'ball' : this.#back ? 'back' : this.#aside ? 'side' : 'front' }; }
  /** which feet stand on the grass and carry him, for tests */
  get stands(): { L: boolean; R: boolean } { const { L, R } = this.#feet; return { L: L.on && !L.step, R: R.on && !R.step }; }
  #begin(pose: PoseName, clip: string, mirror: boolean, t: number, ball: Vector3, play = clip): Act { this.#snap(); this.#lib.played(play); return (this.#act = { pose, clip, play, mirror, t, over: false, swing: -1, ball: ball.clone(), delta: new Vector3(), last: new Vector3(), aim: 0, met: false }); }
  #snap(): void {
    this.#sync = 2; for (const n of ['L', 'R'] as const) this.#feet[n].old.copy(this.#feet[n].fit);
    const by = this.#round(); this.#from.q.set(this.#now.q); this.#from.h.set(this.#now.h); this.#fade = 0;
    // he has turned round in this movement: that is the way he looks from now on
    if (by) { this.#yaw = wrap(this.#yaw + by); for (const n of ['L', 'R'] as const) { const o = this.#feet[n].old; turned(o.x, o.z, -by, o); } q1.fromArray(this.#from.q, 0).premultiply(q2.setFromAxisAngle(UP, -by)).toArray(this.#from.q, 0); this.#now.q.set(this.#from.q); /* another movement may begin at once */ }
  }
  /** how far a recording has turned him by itself */
  #round(): number { const a = this.#act; if (!a || !this.#lib.clips[a.play]!.free) return 0; A.set(0, 0, 1).applyQuaternion(q1.fromArray(this.#now.q, 0)); return Math.hypot(A.x, A.z) < 0.35 ? 0 : Math.atan2(A.x, A.z); }
  /** when he can run on, and whether he lies on the ground before that */
  #free(a: Act): [number, boolean] { return this.#lib.clips[a.play]!.free ?? FREE[a.clip]!; }
  /** he runs with a man beside him */ #beside = false;
  #fidget = 0; #habit = ''; /** the last sign the referee gave, and seconds since he turned */ #signed = 0; #rested = 9;
  /** he keeps his eyes on the ball and is ready to move: a keeper when it is near, and whoever is near the man who has it */
  #watches(s: Say): boolean { return s.keeper ? Math.abs(s.x) > 30 && Math.abs(s.ball.x - s.x) < 34 && !s.still && /* not while the ball lies there for a goal kick */ !(!s.owns && s.ballSpeed < 0.3 && s.ball.y < 0.3 * s.size && Math.hypot(s.ball.x - s.x, s.ball.z - s.z) < 8) : !!s.press; }
  /** How fast he may go and still keep his chest to the ball. A defender backs off and shuffles in front of it, one whose team has it only opens his body, and with the ball far away everybody just runs. */
  #faces(s: Say): number { return s.owns ? 1.5 : this.#watches(s) ? 4.2 : s.keeper || Math.hypot(s.ball.x - s.x, s.ball.z - s.z) > 32 * s.size ? 1.5 : s.guards ? 4.2 : 3.2; }
  /** the same direction, seen over the shoulder he already looks over */
  #over(to: number, now: number): number { return Math.abs(to) > 2.6 && now * to < 0 && Math.abs(now) > 0.05 ? to - Math.sign(to) * Math.PI * 2 : to; }
  /** seconds since he last changed between running, going sideways and going backwards */
  #kept = 9;
  /** a dive that the match still speaks of is over for him */
  #up = false;
  #end(): void { this.#snap(); if (this.#act?.pose === 'dive') this.#up = true; this.#act = undefined; }

  /** he has been fouled, and has begun to fall or stumble */ #struck = false;
  /** the recording he follows now, for the tests */
  get doing(): string | undefined { return this.#act && !this.#act.over ? this.#act.play : undefined; }
  step(man: Man, s: Say): void { this.#hits = undefined; this.#kicks = false; this.#step(man, s); this.#clears(man, s); }
  #step(man: Man, s: Say): void {
    if (s.strike && s.strike.swing < 0) s = { ...s, pose: 'kick' };
    // after a trick the ball is on its way to a touch, and he does not touch it before
    const sent = this.#sent; if (sent && s.owns) { const steps = (sent.all - sent.t) * 4; s = { ...s, taps: steps, tapFoot: sent.foot, ball: this.held.at.clone().setY(s.ball.y) }; }
    // he dives once: when he is up again, or has played the ball on, the rest of that dive is over
    if (!s.dive || s.dive.q < 1) this.#up = false; else if (s.strike || (this.#up && s.pose === 'dive')) { this.#up = true; if (!s.strike) s = { ...s, pose: 'stand' }; }
    // whoever fouls goes for the man and not for the ball: his foot ends at a shin
    if (s.foul?.does && s.foul.kind !== 'hold' && s.foul.t < 0.4) s = { ...s, ball: this.#shin(s) };
    // there is one way he goes in, not an ordinary tackle before it and another after it
    if (s.foul?.does && (s.pose === 'tackle' || s.pose === 'slide') && this.#act?.foul !== 'does') s = { ...s, pose: 'stand' };
    const lib = this.#lib, { clips } = lib, dt = s.dt, t1 = dt * TEMPO, v = Math.hypot(s.vx, s.vz), pace = v / (TEMPO * s.size); this.#pace = pace;
    if (this.#handOf !== man) this.#measure(man);
    const jump = this.#fresh || Math.hypot(s.x - this.#at.x, s.z - this.#at.z) > 2.5 * s.size;
    this.#at.set(s.x, 0, s.z);
    const moving = v > 0.05 ? Math.atan2(s.vx, s.vz) : this.#yaw, toBall = Math.atan2(s.ball.x - s.x, s.ball.z - s.z);
    if (jump) { this.#fresh = false; this.#act = undefined; this.#fade = 1; this.#shift.set(0, 0, 0); this.#tilt.set(0, 0, 0); this.#vel.set(s.vx, 0, s.vz); this.#twist = this.#look = this.#grip = 0; this.held.w = 0; this.#rolls = false; this.#sent = undefined; this.#feet.L = foot(); this.#feet.R = foot(); this.#yaw = pace > 0.8 ? moving : toBall; this.#back = false; this.#kept = 9; this.#aside = this.#guard = this.#bored = this.#carry = 0; }

    /* what he does */
    this.#choose(s, t1);
    const act = this.#act, clip = act && clips[act.play]!, touch = clip?.touch;

    /* which way he looks */
    let want = this.#yaw, twist = 0, fast = 9;
    if (act && OWN.has(act.clip)) { if (WAYS.has(act.clip)) { want = act.base! + act.off! * smooth((act.t - act.from!) / Math.max(0.35, (clip!.key ?? 0) - act.from!)); fast = 9; if (pace > 1.2 && act.clip !== 'spin' && act.t > (clip!.key ?? 0.35)) { /* the rest of the way to where he really goes */ want = moving; fast = 5; } } else if (act.runs) want = moving - lib.course(clip!, act.t, act.mirror); else if (TAKES.has(act.clip)) { want = Math.atan2(act.ball.x - s.x, act.ball.z - s.z) - touch!.dir * (act.mirror ? -1 : 1); fast = act.t < touch!.t ? 12 : 0; } else if (act.clip !== 'call') want = moving - (clip!.ball || clip!.pace ? lib.course(clip!, act.t, act.mirror) : 0); else fast = 0; }
    else if (act?.clip === 'grab') { /* he runs behind him and holds on */ want = pace > 1 ? moving : s.foul ? Math.atan2(s.foul.x - s.x, s.foul.z - s.z) : want; fast = 9; }
    else if (act?.foul === 'does' && s.foul && act.t < (touch?.t ?? clip!.key ?? 0) + 0.05) { want = Math.atan2(act.ball.x - s.x, act.ball.z - s.z) - (touch ? touch.dir * (act.mirror ? -1 : 1) : 0); fast = 14; }
    else if (act?.clip === 'shoulder') { /* the recording turns him to his man and back */ want = moving; fast = 9; }
    else if (act && !act.over && s.strike && touch) { want = Math.PI / 2 - s.strike.angle - touch.dir * (act.mirror ? -1 : 1); fast = act.t < touch.t ? 16 : 0; }
    else if (act?.pose === 'dive' || (act?.pose === 'catch' && !act.met)) { want = act.pose === 'dive' ? (s.x > 0 ? -1 : 1) * (Math.PI / 2) : toBall; fast = 14; }
    else if (act && !act.over) { if (act.pose === 'tackle' || act.pose === 'slide') { want = act.t < 0.5 ? toBall - (clip!.free && touch ? touch.dir * (act.mirror ? -1 : 1) : 0) : want; fast = 12; } else if (act.pose === 'knees' && act.t < 1.1) { /* he comes round as he slides */ want = toBall; fast = 5; } else fast = 0; }
    else {
      const was = this.#back, side = this.#aside;
      // whoever defends keeps them on the ball also when he has to be quick. Going away from it he backs off, and one whose team has it goes side-on.
      const most = this.#faces(s), soon = s.next ? Math.hypot(s.next.vx, s.next.vz) / (TEMPO * s.size) : pace, slow = !s.owns && pace < (was || side ? most + 0.6 : most) && (was || side || soon < most + 0.4), opens = !s.guards && !s.press && !s.keeper && pace > 1.6; this.#kept += dt;
      if (s.owns || pace > most + 1.2 || this.#kept > 0.45) {
        if (pace > (slow ? 9 : 2.2)) { this.#back = false; this.#aside = 0; } else if (pace > 0.3) {
          const by = wrap(moving - toBall), off = Math.abs(by), behind = off > (was ? 2 : 2.4);
          this.#back = behind && !(opens && slow);
          this.#aside = !this.#back && slow && off > (side ? 0.75 : 1.05) && (opens || off < (side || was ? 2.4 : 2.1)) ? (side && off > 2.6 ? side : by > 0 ? 1 : -1) : 0; if (!this.#aside && off > (was ? 1.5 : 2.1)) this.#back = true;
        }
        if (was !== this.#back || side !== this.#aside) this.#kept = 0;
      }
      if (was !== this.#back || side !== this.#aside) this.#snap();
      if (pace > 0.35) { want = this.#back ? moving + Math.PI : moving - (this.#aside * Math.PI) / 2; this.#turning = true; }
      else { const off = Math.abs(wrap(toBall - this.#yaw)); if (off > 0.7) this.#turning = true; else if (off < 0.12) this.#turning = false; if (this.#turning) want = toBall; fast = 4.5; }
      // he runs one way and turns his shoulders to the ball, less so the faster he is. With it right behind him he stays on the side he has.
      const near = !s.owns && Math.hypot(s.ball.x - s.x, s.ball.z - s.z) < 32 * s.size; twist = clamp(this.#over(wrap(toBall - this.#yaw), this.#twist), -0.65, 0.65) * (1 - (near ? 0.55 : 1) * smooth((pace - 1.6) / (near ? 3.4 : 1.4)));
      if (act) want -= this.#round();
    }
    if (act && WAYS.has(act.clip)) this.#came = 0; else if ((this.#came += dt) < 0.4 && !act) fast = Math.min(fast, 5);
    const d = wrap(want - this.#yaw), round = jump ? d : clamp(d * ease(dt, fast * 1.3), -dt * fast * 1.2, dt * fast * 1.2); this.#yaw = wrap(this.#yaw + round); this.#turns = jump || dt <= 0 ? 0 : this.#turns + (Math.abs(round) / dt - this.#turns) * ease(dt, 14);
    this.#twist += ((act ? 0 : twist) - this.#twist) * ease(dt, 7);
    const sees = !!act && WAYS.has(act.clip) && !act.clip.startsWith('ref'), aim = s.target !== undefined ? wrap(s.target - this.#yaw - this.#twist) : s.glance && !s.keeper ? (s.owns ? -s.glance * 0.7 : wrap(toBall - s.glance * 1.9 - this.#yaw - this.#twist)) : this.#over(wrap(toBall - this.#yaw - this.#twist - (sees ? this.#round() : 0)), this.#look), /* behind him: a look over his shoulder, and then where he is going */ eyes = clamp(aim, -1.25, 1.25) * (s.glance || s.target !== undefined || Math.abs(aim) < 2.2 || (this.#idle * 0.9) % 1 < 0.62 ? 1 : 0.15);
    this.#look += ((act && act.pose !== 'catch' && !sees ? 0 : eyes) - this.#look) * ease(dt, s.glance || s.target !== undefined ? 12 : 7);

    /* the legs */
    // with the ball at his feet he takes other steps. He goes over into them from how he is now, so this comes before the new pose is begun.
    const ball = s.owns && !s.keeper && !this.#back && !this.#aside && s.ball.y < 0.4 * s.size && pace > 0.8 && !!lib.sets.carryrun; if (ball !== this.#withBall) { this.#withBall = ball; if (!act && !jump) this.#snap(); }
    // slowly and with a man close by, he puts his body in between
    const shields = ball && !!lib.sets.carryguard && !!s.rival && pace < (this.#shields ? 3 : 2.4) && Math.hypot(s.rival.x - s.x, s.rival.z - s.z) < (this.#shields ? 3.2 : 2.6) * s.size; if (shields !== this.#shields) { this.#shields = shields; if (!act && !jump) this.#snap(); }
    // at a run as well, when he is level with him
    const guards_ = ball && !!lib.sets.guardrun && !!s.rival && Math.hypot(s.rival.x - s.x, s.rival.z - s.z) < 2.4 * s.size && Math.abs(wrap(Math.atan2(s.rival.x - s.x, s.rival.z - s.z) - this.#yaw)) > 1; if (guards_ !== this.#beside) { this.#beside = guards_; if (!act && !jump) this.#snap(); }
    const p = this.#now; p.q.fill(0); p.h.fill(0);
    const who = s.who ?? 0, feet = (n: string) => { const l = lib.sets[shields && n !== 'run' && n !== 'sprint' ? 'carryguard' : guards_ && n === 'run' ? 'guardrun' : `carry${n}`]!; return l[who % l.length]!; }, kind = this.#watches(s) ? (s.keeper ? 'keep' : 'near') : '', some = (...n: string[]) => { for (const x of n) { const l = lib.sets[x]; if (l) return l[who % l.length]!; } return this.#back ? 'back' : 'across'; }, walk = ball ? feet('walk') : this.#back ? (kind ? some(`${kind}back`) : lib.own('back', who)) : this.#aside ? some(`${kind}side`, 'side') : who % 2 ? 'walk2' : lib.own('walk', who >> 1), jog = ball ? feet('jog') : this.#back ? some(`${kind}back3`, 'back3') : this.#aside ? some(`${kind}side3`, 'side3') : (who >> 1) % 2 ? 'jog2' : lib.own('jog', who >> 2), run = ball ? feet('run') : who % 3 === 1 ? 'run2' : lib.own('run', who), fastest = ball ? feet('sprint') : lib.own('sprint', who), long = (n: string) => lib.gait(n).stride, slow = this.#back || this.#aside !== 0;
    const wWalk = smooth((pace - 0.12) / 0.7), wJog = slow ? smooth((pace - 2.4) / 1.4) : smooth((pace - 1.7) / 1.2), wRun = slow ? 0 : smooth((pace - 3.3) / 1.3), /* a light runner lengthens his step sooner */ wFast = smooth((pace - (run === 'run2' ? 3.8 : 5.2)) / 1.6), boost = 1 + 0.35 * clamp((pace - 4) / 5, 0, 1), steps = (b: number) => ((long(walk) * (1 - wJog) + long(jog) * wJog) * (1 - wRun) + (long(run) * (1 - wFast) + long(fastest) * wFast) * b * wRun) * man.lift * s.size, stride = steps(boost), even = ball ? /* with the ball he takes shorter steps, as many as the match counts: see `steps` in ballpath.ts */ (dt * TEMPO * Math.min(3.4, 1.4 + pace)) / 2 : Math.min(dt * 4.3, (v * dt) / stride), turn = even * this.#hurries(s, even / Math.max(t1, 1e-4));
    this.#phase = (((this.#phase + turn) % 1) + 1) % 1; this.#idle += t1 * 0.6; this.#ready += ((this.#watches(s) ? 1 : 0) - this.#ready) * ease(dt, 5);
    // he keeps his body between ball and opponent, and with the ball far away he rests his hands on his hips
    const close = s.rival ? Math.hypot(s.rival.x - s.x, s.rival.z - s.z) : 99; this.#guard += ((s.owns && !s.keeper && s.ball.y < 0.5 && close < 2.6 * s.size ? 1 : 0) - this.#guard) * ease(dt, 5); this.#bored += ((!s.keeper && who % 3 === 0 && !s.calm && pace < 0.3 && Math.hypot(s.ball.x - s.x, s.ball.z - s.z) > 32 ? 1 : 0) - this.#bored) * ease(dt, 3);
    let down: [boolean, boolean] = [true, true], still = pace < 0.3, loop = true, fist = 0; const at = (n: string) => (((this.#phase + lib.gait(n).late) % 1) + 1) % 1, secs = (n: string) => (at(n) * clips[n]!.n) / clips[n]!.fps, aside = this.#aside < 0;
    if (!act) {
      const w0 = (1 - wWalk) * (1 - this.#ready), wGuard = this.#guard, wBored = this.#bored * (1 - wGuard);
      lib.add(p, clips[s.calm ? 'stand' : lib.own('stand', who)]!, this.#idle, w0 * (1 - wGuard - wBored)); lib.add(p, clips.shield!, this.#idle, w0 * wGuard); lib.add(p, clips.hips!, this.#idle, w0 * wBored); lib.add(p, clips[s.keeper || !lib.sets.near ? lib.own('ready', who) : lib.sets.near[0]!]!, this.#idle, (1 - wWalk) * this.#ready); fist = clips.hips!.fist * w0 * wBored;
      lib.add(p, clips[walk]!, secs(walk), wWalk * (1 - wJog), aside); lib.add(p, clips[jog]!, secs(jog), wWalk * wJog * (1 - wRun), aside); lib.add(p, clips[run]!, secs(run), wWalk * wJog * wRun * (1 - wFast)); lib.add(p, clips[fastest]!, secs(fastest), wWalk * wJog * wRun * wFast);
      if (!still) { const g = wJog < 0.5 ? walk : wRun < 0.5 ? jog : wFast < 0.5 ? run : fastest, c = clips[g]!, k = Math.floor(at(g) * c.n) % c.n; down = [c.down[0][k] === '1', c.down[1][k] === '1']; if (aside) down.reverse(); /* the ball goes off his foot when the recorded man touched it */ this.#pushes = c.push === undefined ? 0.27 : c.push - lib.gait(g).late; }
      lib.even(p);
    } else {
      if (act.play === 'diveLowL') { const high = clamp((act.aim - 0.27), 0, 1); lib.add(p, clips.diveLowL!, act.t, 1 - high, act.mirror); lib.add(p, clips.diveHighL!, act.t, high, act.mirror); }
      else lib.add(p, clip!, act.t, 1, act.mirror);
      lib.even(p); const x = p.h[0]!; p.h[0] = p.h[2] = 0; if (act.clip === 'sidestep') p.h[0] = clamp(clip!.free ? x - lib.hips(clip!, 0, act.mirror, B).x : x - (act.mirror ? -1 : 1) * 0.2 * (act.t / 1.4), -0.35, 0.35); still = loop = false; fist = clip!.fist;
      const k = clamp(Math.floor(act.t * clip!.fps), 0, clip!.n - 1), [l, r] = [clip!.down[0][k] === '1', clip!.down[1][k] === '1']; down = act.mirror ? [r, l] : [l, r];
    }
    /* arms up while he runs, or stands */
    const cheer = ARMS_ONLY[s.pose] ?? (s.pose === 'despair' && !act ? 'heads' : undefined); if (cheer) this.#cheer = lib.own(cheer, who); this.#arms += ((cheer ? 1 : 0) - this.#arms) * ease(dt, 6);
    if (this.#arms > 0.01 && !act) { this.#armBeat += Math.max(Math.abs(turn), dt * 1.1); const c = clips[this.#cheer]!, w = this.#arms / (1 - this.#arms + 1e-3); lib.add(p, c, (this.#armBeat * c.n) / c.fps, w, false, lib.upper); lib.even(p); fist += (c.fist - fist) * this.#arms; }

    const habits = lib.sets.habit; if (habits && !act && !cheer) {
      // nothing to do for a while: he wipes his face, touches his hair, or tells somebody where to go
      this.#fidget -= t1; const c = clips[this.#habit], far = Math.hypot(s.ball.x - s.x, s.ball.z - s.z) / s.size;
      if (c && this.#fidget < 0) { const t = -this.#fidget, end = (c.n - 1) / c.fps, w = smooth(t / 0.4) * smooth((end - t) / 0.4); if (t >= end || s.owns || pace > 3.2) { this.#habit = ''; this.#fidget = 9 + ((who * 7 + Math.round(this.#idle)) % 26); } else if (w > 0.01) { lib.add(p, c, t, w / (1 - w + 1e-3), false, lib.upper); lib.even(p); } }
      else if (this.#fidget < 0 && !s.calm && !s.keeper && !s.owns && far > 24 && pace < 2.4) { this.#habit = habits[(who + Math.round(this.#idle)) % habits.length]!; this.#fidget = 0; }
    } else this.#habit = '';

    /* he leans into a start, a stop and a bend */
    A.set(s.vx, 0, s.vz); if (dt > 0) { const f = ease(dt, 10); B.copy(A).sub(this.#vel).multiplyScalar(f); this.#vel.add(B); B.multiplyScalar(0.02 / (dt * TEMPO * s.size)); const l = B.length(); if (l > 0.16) B.multiplyScalar(0.16 / l); this.#tilt.lerp(B, ease(dt, 6)); }
    const c = Math.cos(this.#yaw), n = Math.sin(this.#yaw), tz = this.#tilt.x * n + this.#tilt.z * c, tx = this.#tilt.x * c - this.#tilt.z * n; q2.set(tz / 2, 0, -tx / 2, 1).normalize();
    if (!act && s.pose !== 'injured') { q1.fromArray(p.q, 0).premultiply(q2); q1.toArray(p.q, 0); }
    /* chest and head to the ball */
    if (Math.abs(this.#twist) > 0.01) for (const name of ['spine04', 'spine02']) this.#swivel(p, name, this.#twist / 2);
    if (Math.abs(this.#look) > 0.01) for (const name of ['neck01', 'neck03', 'head']) this.#swivel(p, name, this.#look / 3);
    // whoever has just come into the picture has no pose before this one
    if (jump) this.#fade = 1;
    if (this.#fade < 1) { this.#fade = Math.min(1, this.#fade + t1 / 0.26); lib.blend(p, this.#from, smooth(this.#fade)); }

    /* where he is */
    const near = this.#place(man, s, t1);
    this.#fits(man, s, jump, act, clip, act ? 0 : dt > 0 ? (turn * steps(1) * wWalk) / dt : 0);
    // his hips turn to where he really runs, and his chest stays where it looks
    const by = this.#fit.by, spine = lib.names.indexOf('spine05'), hips = p.q.slice(0, 4), back = p.q.slice(spine * 4, spine * 4 + 4); if (Math.abs(by) > 0.005) { q1.fromArray(p.q, 0).premultiply(q2.setFromAxisAngle(UP, by)).toArray(p.q, 0); this.#swivel(p, 'spine05', -by); }
    lib.apply(man, p); p.q.set(hips, 0); p.q.set(back, spine * 4); man.group.position.set(s.x + this.#shift.x, 0, s.z + this.#shift.z); man.group.rotation.set(0, this.#yaw, 0); man.group.scale.setScalar(s.size);
    if (act && touch && near > 0) { const whole = touch.how === 'foot' ? 0.4 : touch.how === 'hands' ? (act.pose === 'dive' ? 1 : act.clip === 'claim' ? 0.7 : 0.2) : touch.how === 'head' ? 1 : 0.5; D.copy(act.delta).multiplyScalar(near * whole); if (touch.how === 'foot') D.y = 0; man.group.position.x += D.x; man.group.position.z += D.z; man.bones[0]!.position.y += D.y / s.size; if (act.pose === 'dive') man.bones[0]!.position.y = Math.max(0.13, man.bones[0]!.position.y); E.copy(act.delta).multiplyScalar(near * (1 - whole)); if (touch.how === 'foot') E.y = act.delta.y * near; } else E.set(0, 0, 0);
    const sign = s.pose === 'three' || s.pose === 'badge' || s.pose === 'ear' || s.pose === 'shake' ? s.pose : undefined; if (sign) this.#signs = sign; if (jump) this.#sign = 0; this.#sign += ((sign ? 1 : 0) - this.#sign) * ease(t1, 7);
    man.fist(this.#grip > 0.01 ? -0.36 * this.#grip : fist, this.#sign > 0.3 && this.#signs === 'three');
    man.group.updateMatrixWorld(true); A.set(0, 0, 1).applyQuaternion(way(man.bones[0]!, q1)); this.#legs = Math.hypot(A.x, A.z) < 0.35 ? this.#yaw : Math.atan2(A.x, A.z);
    this.#size = s.size;
    if (s.detail === 2) { const plants = this.#fit.on, swings = act && touch?.how === 'foot' && near > 0.02 ? ((touch.side === 'L') !== act.mirror ? 'L' : 'R') : undefined; for (const f of [this.#feet.L, this.#feet.R]) if (!plants) f.on = false; /* there is one man with the ball, and his feet are worth it from any distance */ if (s.owns && !s.keeper) { const tap = this.#taps(man, s); if (tap) { this.#meets(man, s); this.#hits = tap; } else this.#tap.to.set(0, 0, 0); } this.#lift(man); for (const [i, n] of (['L', 'R'] as const).entries()) if (n !== swings) if (plants ? this.#tap.w < 0.01 || this.#tap.side !== n : this.#feet[n].fit.lengthSq() + this.#feet[n].gap.lengthSq() > 1e-5) this.#foot(man, n, plants && down[i]!, still, loop, t1, false); this.#wins(man, s); if (act) this.#above(man); this.#dribble(man, s, dt); return; }
    const rest = E.clone(), kick = act && touch?.how === 'foot' && near > 0.02 ? ((touch.side === 'L') !== act.mirror ? 'L' : 'R') : undefined;
    const tap = this.#taps(man, s); if (!tap) this.#tap.to.set(0, 0, 0);
    const lying = act && this.#free(act)[1] && act.t > 0.3 && act.t < this.#free(act)[0] - 0.3;
    this.#foot(man, 'L', down[0] && kick !== 'L' && tap !== 'L' && !lying, still, loop, t1, kick === 'L'); this.#foot(man, 'R', down[1] && kick !== 'R' && tap !== 'R' && !lying, still, loop, t1, kick === 'R');
    if (tap) this.#meets(man, s); this.#hits = kick ?? tap; this.#kicks = !!kick;
    if (kick && act && touch) {
      // the last bit exactly to the ball, wherever his body has got to
      const before = touch.t - act.t, m = act.mirror ? -1 : 1, off = Math.hypot(act.delta.x, act.delta.z);
      if (before >= 0 && (act.pose === 'kick' || act.pose === 'shoot' || off > 0)) act.last.copy(act.ball).sub(turned(touch.off[0] * m, touch.off[2] + BIGGER, this.#yaw, A, BIGGER).multiplyScalar(s.size)).sub(spot(man.bone(`ball.${kick}`), B)).sub(rest).multiplyScalar(smooth(1 - before / 0.16));
      const l = act.last.length(); if (l > 0.6) act.last.multiplyScalar(0.6 / l); rest.addScaledVector(act.last, before >= 0 ? 1 : near);
    }
    if (kick && rest.lengthSq() > 1e-8) { spot(man.bone(`foot.${kick}`), F).add(rest); F.y += Math.max(0, this.#rest * s.size - 0.004 - (spot(man.bone(`ball.${kick}`), B).y + rest.y)); this.#reach(man, LEGS[kick], F); }
    this.#wins(man, s);
    if (s.detail === 0 || act) this.#above(man);
    this.#hands(man, s, act, near, t1); this.#holds(man, s, t1);
    if (this.#sign > 0.01 && !act) this.#show(man, s.size, t1);
    if (act && touch && near > 0 && (touch.how === 'hand' || touch.how === 'fists')) this.#push(man, s, act, touch, near, t1); else this.#carry = 0;
    if (this.#grip < 0.01 && !this.#carry) this.#dribble(man, s, dt);
    if (s.reach) this.#given(man, s.reach);
  }
  /** a child's hand in his, or the ball in both */
  #given(man: Man, reach: { L?: Reach; R?: Reach }): void {
    const open = !!(reach.L?.palm || reach.R?.palm); man.fist(open ? -0.36 : 0.4);
    man.group.updateMatrixWorld(true);
    for (const s of ['L', 'R'] as const) { const h = reach[s]; if (!h) continue; this.#reach(man, ARMS[s], new Vector3(...h.at)); this.#elbow(man, ARMS[s], new Vector3(...h.elbow).normalize(), 1); if (h.palm) this.#palm(man, s, new Vector3(...h.palm[0]).normalize(), new Vector3(...h.palm[1]).normalize(), 1); }
    man.group.updateMatrixWorld(true);
  }

  /** How much longer and which way his steps have to be for the grass he really covers: the recorded step fits one speed and one direction, he runs at his own */
  #fit = { k: 1, by: 0, way: 0, goes: 0, on: false }; #went = new Vector3(); #from2 = new Vector3(); #actAt = 0; #actWas: Act | undefined;
  #fits(man: Man, s: Say, jump: boolean, act: Act | undefined, clip: Clip | undefined, rate: number): void {
    const f = this.#fit, x = s.x + this.#shift.x, z = s.z + this.#shift.z, dt = s.dt;
    if (jump || dt < 1e-4) { this.#went.set(s.vx, 0, s.vz); f.k = 1; f.by = 0; f.on = false; } else this.#went.lerp(A.set((x - this.#from2.x) / dt, 0, (z - this.#from2.z) / dt), ease(dt, 25));
    this.#from2.set(x, 0, z);
    let way = this.#back ? Math.PI : (this.#aside * Math.PI) / 2, goes = rate;
    if (act) {
      // the way the recorded man went since the last picture
      const was = this.#actWas === act ? this.#actAt : act.t, lib = this.#lib, a = lib.hips(clip!, was, act.mirror, B), ax = a.x, az = a.z, b = lib.hips(clip!, act.t, act.mirror, C), l = Math.hypot(b.x - ax, b.z - az);
      goes = dt > 1e-4 ? (l * s.size) / dt : 0; way = f.way;
      // a recording does not go evenly from one picture to the next
      if (l > 1e-4) { const to = Math.atan2(b.x - ax, b.z - az); way = was === act.t || !f.on ? to : f.way + wrap(to - f.way) * ease(dt, 10); } goes = f.goes += (goes - f.goes) * (f.on ? ease(dt, 10) : 1);
    }
    else f.goes = goes;
    this.#actWas = act; this.#actAt = act?.t ?? 0;
    const v = Math.hypot(this.#went.x, this.#went.z); const plays = !!act && !!clip!.touch && !this.#free(act)[1] && (act.pose === 'kick' || act.pose === 'shoot' || TAKES.has(act.clip)); f.on = v > 0.4 && goes > 0.3 && (!act || plays || (WAYS.has(act.clip) && !act.clip.startsWith('ref'))); f.way = way;
    const by = f.on && /* a man who plays the ball keeps his hips to it */ !plays ? clamp(wrap(Math.atan2(this.#went.x, this.#went.z) - this.#yaw - way), -FIT.by, FIT.by) : 0, k = f.on ? clamp(v / goes, plays ? 0.85 : act ? 0.7 : FIT.least, plays ? 1.1 : act ? 1.3 : this.#withBall ? FIT.ball : FIT.most) : 1; f.by += (by - f.by) * ease(dt, FIT.hips); f.k += (k - f.k) * ease(dt, FIT.fast);
  }
  /** which way his hips look */ #legs = 0;
  /** the foot that is about to play the ball goes to the ball, however long his steps are */
  #plays(side: 'L' | 'R'): number { const a = this.#act, t = a && this.#lib.clips[a.play]!.touch; return !t || t.how !== 'foot' || ((t.side === 'L') !== a.mirror) !== (side === 'L') ? 1 : smooth((Math.abs(a.t - t.t) - 0.1) / 0.35); }
  /** what that means for a foot that is here */
  #fitted(toe: Vector3, side: 'L' | 'R', o: Vector3): Vector3 {
    const f = this.#fit, z = this.#size, n = this.#yaw + f.way + f.by, dx = Math.sin(n), dz = Math.cos(n), mid = (0.28 * Math.sin(f.way) * (side === 'L' ? 1 : -1) + 0.09 * Math.cos(f.way)) * z, u = ((toe.x - this.#from2.x) * dx + (toe.z - this.#from2.z) * dz - mid) * (f.k - 1), foot = this.#feet[side];
    turned(dx * u, dz * u, -this.#yaw, o);
    if (this.#fade < 1) o.lerpVectors(foot.old, o, smooth(this.#fade)); foot.fit.copy(o.multiplyScalar(this.#plays(side)));
    return turned(o.x, o.z, this.#yaw, o);
  }
  /** Which movement he is in, and how far through it */
  #choose(s: Say, t1: number): void {
    if (!s.foul) this.#struck = false;
    let a = this.#act; const pose = s.pose, lib = this.#lib, { clips } = lib, turn = ((s.who ?? 0) * 7 + Math.abs(Math.round(s.x / 3))) % 97, pace = Math.hypot(s.vx, s.vz) / (TEMPO * s.size), about = ACTS[pose] !== undefined || ARMS_ONLY[pose] !== undefined;
    if (s.foul && this.#fouls(s, s.foul, turn, pace, t1)) return; a = this.#act;
    if (a?.foul && !a.over && !OWN.has(a.clip) && a.pose === pose) { a.t = Math.min(clips[a.play]!.hold ?? 99, a.t + t1 * 0.85); return; }
    if (a && OWN.has(a.clip)) {
      // his own idea ends when the match wants something, or no longer fits
      const c = clips[a.play]!, trick = BALL.has(a.clip), ways = WAYS.has(a.clip), sign = s.sign;
      if (ways) {
        const way = Math.atan2(s.vx, s.vz), T = c.key ?? 0, m = a.mirror ? -1 : 1, begins = a.clip === 'turn' || a.clip === 'start', stops = a.clip === 'stop';
        // the recording does not run ahead of him: it goes on as he comes round, or gets going
        const early = begins && a.t < T + 0.1 && (a.waits ?? 0) < 0.9 && (a.clip === 'start' ? a.t > T - 0.12 && pace < 1 : Math.abs(lib.course(c, a.t, a.mirror)) > Math.abs(wrap(way - a.base!)) + 0.45); if (early) a.waits = (a.waits ?? 0) + t1; a.t += early ? t1 * 0.2 : t1;
        if (a.clip.startsWith('ref')) { if (sign?.n === this.#signed && sign.holds) a.t = Math.min(a.t, this.#free(a)[0] - 0.05); if (a.t >= this.#free(a)[0] || (sign && sign.n !== this.#signed) || /* he has to run on */ (!sign && pace > 2)) this.#end(); if (this.#act) return; a = undefined; }
        else {
          // he is as far round as the way he runs is
          if (a.clip === 'turn' && pace > 0.8) { const by = Math.abs(wrap(way - a.base!)); for (let k = 0; k < 2 && a.t < T + 0.2 && Math.abs(lib.course(c, a.t, a.mirror)) + 0.1 < by; k++) a.t += t1 * 0.45; }
          const wrong = begins ? pace > 0.8 && a.t > T + 0.12 && Math.abs(wrap(way - a.base! - a.off! - c.turn! * m)) > 1.1 : stops ? a.t > T + 0.3 && pace > 1.8 : pace > 0.7;
          if (about || wrong || (trick && !s.owns) || a.t >= this.#free(a)[0] || (!stops && a.clip !== 'spin' && a.t > T + 0.45) || (a.clip === 'start' && a.t > T && pace < 0.5) || (a.clip === 'turn' && a.t > T && pace < 0.5)) { this.#rested = 0; if (!about || !s.strike) this.#end(); a = undefined; } else return;
        }
      }
    }
    this.#rested += t1;
    if (s.sign && s.sign.n !== this.#signed && lib.sets[s.sign.kind]) { this.#signed = s.sign.n; const g = s.sign, { play, mirror } = lib.pick(g.kind, { yaw: this.#yaw, turn, go: g.go, pace, set: g.kind, bare: true, right: g.kind === 'refcard' }), c = clips[play]!; this.#way(g.kind, play, mirror, 0, g.go - this.#yaw - (c.turn ?? 0) * (mirror ? -1 : 1), s); return; }
    if (a && OWN.has(a.clip)) {
      const c = clips[a.play]!, trick = BALL.has(a.clip);
      if (about || (((trick && a.clip !== 'over') || (a.clip === 'over' && a.t < 0.2)) && (!s.owns || pace < (SLOW.has(a.clip) ? 0 : c.ball ? 0.5 : 1.2))) || (a.clip === 'call' && pace > 0.5)) { if (!about || !s.strike) this.#end(); a = undefined; }
      else { a.t += t1 * (trick ? clamp(pace / Math.max(1, c.pace ?? PACES[a.clip]!), 0.85, 1.5) : 1); /* he is past when the match says so */ if (trick && s.trick && c.ball) a.t = Math.max(a.was!, begun(c, s.trick.t)); a.was = a.t; if (s.takes && TAKES.has(a.clip)) { a.t = Math.max(a.t, c.touch!.t - s.takes.steps * 0.25); a.ball.copy(s.takes.ball); } if (a.t >= this.#free(a)[0] || (TAKES.has(a.clip) && !a.runs && !(c.goes! > 1.5) && a.t > c.touch!.t + 0.12 && pace > 1.2)) this.#end(); return; }
    }
    if (a && !a.over && a.pose !== s.pose) a.over = true;
    if (!a && !about && (!s.still || s.trick || s.takes)) this.#idea(s, turn, pace, t1);
    if (s.strike && ACTS[pose] && clips[ACTS[pose]!]!.touch) {
      const fresh = !a || a.over || a.swing > s.strike.swing + 1, swing = s.strike.swing;
      if (!a || fresh) {
        // with the foot, and in the way, that is nearest to how he already runs
        const run = swing < 0, name = run ? 'long' : fits(pose, s, turn, lib), at = s.strike.ball ?? s.ball, high = at.y / s.size, meant = s.strike.way && STRUCK_AS[s.strike.way], own = !run && pose === 'header' ? aloft(s, lib) : !run && meant && lib.sets[meant] && (name !== 'volley' || meant === 'overhead') ? meant : undefined, set = run ? 'goalkick' : s.keeper && pose === 'kick' ? (name === 'volley' ? 'punt' : name) : s.strike.curl && lib.sets.curl && name !== 'volley' ? 'curl' : own ? own : name, { play, mirror } = lib.pick(name, { set, ...(run && { bare: true, right: true }), ...((set === 'curl' || own) && { bare: true }), yaw: this.#yaw + this.#round(), turn, go: Math.PI / 2 - s.strike.angle, pace, foot: s.strike.foot, clean: run ? undefined : s.strike.clean, ...((pose === 'header' || name === 'volley' || name === 'hurl') && { high }), ...(own === 'overhead' && { high }) });
        a = this.#begin(pose, name, mirror, 0, s.ball, play);
      }
      const T = clips[a.play]!.touch!.t; /* a short swing is not waited for: it takes the whole time there is */ a.t = Math.max(0, swing < 2 && a.play.startsWith('goalkick/') ? T - (2 - swing) * 0.25 : swing < 2 ? T - Math.min(T, 0.5) * (1 - swing / 2) : T + (swing - 2) * 0.25); a.swing = s.strike.swing; if (a.t <= T) a.ball.copy(s.strike.ball ?? s.ball); return;
    }
    if (s.pose === 'dive' && s.dive) {
      const q = s.dive.q, mirror = s.dive.aim > 0 !== s.x > 0; if (!a || a.over) a = this.#begin('dive', ACTS.dive!, mirror, 0, s.ball, lib.sets.dive ? lib.pick('diveLowL', { set: 'dive', yaw: 0, turn, high: Math.abs(s.dive.aim) }).play : undefined);
      // what he does with the ball is known when it is there: the recordings of a catch and of a parry are alike until then
      if (q > (s.owns ? 1 : 1.6) && !a.known) { a.known = true; const other = s.owns ? a.play.replace('/gkdeflect', '/gkcatch') : a.play.replace('/gkcatch', '/gkdeflect'); if (other !== a.play && clips[other]?.touch?.t === clips[a.play]!.touch!.t) { a.play = other; this.#from.q.set(this.#now.q); this.#from.h.set(this.#now.h); this.#fade = 0; } }
      const c = clips[a.play]!, T = c.touch!.t;
      if (!c.hold) a.t = q <= 1 ? T * q : q <= 2 ? T + (q - 1) * 0.6 : T + 0.6 + (q - 2) * 1.6;
      // he lands and comes to rest in his own time, and is up when the match has him up
      else a.t = q <= 1 ? T * q ** 1.5 : q <= 2 ? Math.max(a.t, Math.min(c.hold, Math.max(T, a.t) + t1)) : Math.min(c.free![0], Math.max(a.t, T) + t1 * clamp((c.free![0] - a.t) / ((3 - q) * 0.62 + 0.02), 1, 2.4));
      a.aim = Math.abs(s.dive.aim); if (q <= 1.05) a.ball.copy(s.ball); return;
    }
    if (s.pose === 'catch') {
      // he waits for it with his hands ready, and takes it when it comes
      const name = a && !a.over ? a.clip : fits('catch', s, turn, lib), play = a && !a.over ? a.play : lib.pick(name, { yaw: 0, turn, high: Math.min(2.2, s.save?.high ?? s.ball.y) }).play, c = clips[play]!, T = c.touch!.t, far = Math.hypot(s.ball.x - s.x, s.ball.z - s.z), when = (far - 0.4) / Math.max(4, s.ballSpeed) * TEMPO;
      if (!a || a.over) { if (when > T || s.since > 0.6 && !s.owns) return; const at = c.touch!.at[0], mirror = at !== 0 && turned(at, 0, Math.atan2(s.ball.x - s.x, s.ball.z - s.z), A).dot(B.set(s.x, 0, s.z).negate()) > 0 && name === 'tip'; a = this.#begin('catch', name, mirror, Math.max(0, T - when), s.ball, play); }
      if (!a.met) { a.t = Math.max(a.t, Math.min(T, T - when)); a.ball.copy(s.ball); if (far < 0.75 || s.owns) a.met = true; } else a.t = Math.min(a.t + t1, c.touch!.how === 'hands' && !c.free ? T + 0.45 : this.#free(a)[0]);
      return;
    }
    if (a && !a.over) { if (AGAIN.has(a.clip) && a.t >= this.#free(a)[0]) a.over = true; a.t = AGAIN.has(a.clip) ? a.t + s.dt * 1.35 : Math.min(clips[a.play]!.free ? (clips[a.play]!.hold ?? 99) : (HOLD[a.clip] ?? 99), (a.pose === 'tackle' || (a.pose === 'slide' && a.foul) ? Math.max(0, (clips[a.play]!.touch?.t ?? clips[a.play]!.key ?? 0.3) - 0.27) : a.pose === 'slide' ? 0.1 : 0) + s.since * (a.pose === 'tackle' || a.pose === 'slide' ? TEMPO : 1.35)); if (a.t <= (clips[a.play]!.touch?.t ?? 0)) a.ball.copy(s.ball); }
    else if (ACTS[pose] && (!clips[ACTS[pose]!]!.touch || pose === 'tackle' || pose === 'slide') && !((pose === 'despair' || pose === 'argue') && pace > 0.7)) { const name = fits(pose, s, turn, lib), { play, mirror } = lib.pick(name, { yaw: this.#yaw + this.#round(), turn, pace, ...((pose === 'tackle' || pose === 'slide') && name !== 'shoulder' && { go: Math.atan2(s.ball.x - s.x, s.ball.z - s.z), clean: s.tackles }) }); this.#begin(pose, name, (play !== name || pose === 'sunk') && mirror, 0, s.ball, play); return; }
    if (a?.over) {
      // he gets up and runs on, quicker when the match does not wait for him
      const [free, lies] = this.#free(a), v = Math.hypot(s.vx, s.vz) / TEMPO; a.t += t1 * (lies ? 1.5 + Math.min(2.2, v * 0.5) : 1);
      if (a.t >= free || (!lies && (a.clip !== 'shoulder' || a.t > (clips[a.play]!.key ?? 0) + 0.75) && (v > 1.2 || a.t > (clips[a.play]!.touch?.t ?? clips[a.play]!.key ?? 0) + 0.45)) || a.pose === 'catch') this.#end();
    }
  }
  /** Where his shin is, or the back of the man he runs into */
  #shin(s: Say): Vector3 {
    const f = s.foul!, m = f.man, o = new Vector3(f.x, f.kind === 'shove' ? 1.3 : 0.2, f.z);
    if (m && f.kind !== 'shove') { spot(m.bone('lowerleg02.L'), A); spot(m.bone('lowerleg02.R'), B); const n = Math.hypot(A.x - s.x, A.z - s.z) < Math.hypot(B.x - s.x, B.z - s.z) ? A : B; if (Math.hypot(n.x - f.x, n.z - f.z) < 1.2) o.set(n.x, clamp(n.y, 0.12, 0.35), n.z); }
    // the foot stops short of a ball by half its size, but not of a leg
    C.set(o.x - s.x, 0, o.z - s.z); if (C.lengthSq() > 0.01) o.add(C.setLength(0.12)); return o;
  }
  /** A foul: he goes in so that he hits him at the moment the match says, and the other falls away from where that comes from. True when that is what he does now. */
  #fouls(s: Say, f: NonNullable<Say['foul']>, turn: number, pace: number, t1: number): boolean {
    const lib = this.#lib, { clips } = lib, old = this.#act, to = Math.atan2(f.x - s.x, f.z - s.z), yaw = this.#yaw + this.#round();
    if (f.does) {
      if (old?.foul === 'does' && !old.over) {
        const c = clips[old.play]!, T = c.touch?.t ?? c.key ?? 0.3, t = T + (f.t + (old.clip === 'grab' ? HELD : 0)) * 0.25;
        // he lets go once it is called
        if (old.clip === 'grab' && f.t > 1.6) { this.#end(); return true; }
        old.t = old.t < T ? Math.max(old.t, t) : Math.min(c.hold ?? 99, old.t + t1); if (old.t <= T + 0.03) old.ball.lerp(s.ball, /* the leg runs on, and he goes after it */ ease(t1, 70));
        if (old.t >= this.#free(old)[0]) this.#end(); return true;
      }
      const high = f.kind === 'shove', name = f.kind === 'hold' ? 'grab' : f.kind === 'trip' ? 'tackle' : high ? (pace > 3.4 ? 'shoulder' : 'climb') : f.hard && turn % 2 && lib.sets.scissors ? 'scissors' : 'slide', set = lib.sets[name]; if (!set || f.t > 0.4) return false;
      const { play, mirror } = lib.pick(name === 'scissors' || name === 'grab' || name === 'climb' ? set[0]! : name, { set: name, bare: true, yaw, turn, pace, ...(name !== 'grab' && name !== 'climb' && { go: to }) }), c = clips[play]!, t = (c.touch?.t ?? c.key ?? 0.3) + (f.t + (name === 'grab' ? HELD : 0)) * 0.25;
      if (t < 0) return false;
      this.#begin(f.kind === 'slide' ? 'slide' : 'tackle', name, mirror, t, s.ball, play).foul = 'does'; return true;
    }
    if (f.t < 0) { this.#struck = false; return false; }
    // he stumbles once, and to the end of it, unless he plays the ball on
    if (old?.foul === 'gets') { if (!f.stays || old.over || s.strike || f.t > 2.2) return false; old.t += t1; if (old.t >= this.#free(old)[0]) this.#end(); return true; }
    if (this.#struck || f.t > 1.5) return false;
    const low = f.kind === 'slide' || f.kind === 'trip', name = f.stays ? (low ? 'knocked' : 'tugged') : f.kind === 'hold' ? 'hauled' : f.kind === 'shove' ? (pace > 3.4 ? 'shoved' : 'airfall') : f.hard ? 'tumble' : 'felled', set = lib.sets[name];
    if (!set || (!f.stays && s.pose !== 'trip' && s.pose !== 'injured')) return false;
    const { play, mirror } = lib.pick(name, { set: name, bare: true, yaw, turn, pace, go: to, /* whose legs are taken as he stands sits down on the other, but one who runs goes on forwards */ ...((low || f.kind === 'hold') && !f.stays && { runs: pace > 1.8 }) });
    this.#struck = true; this.#begin(f.stays ? 'stand' : s.pose, name, mirror, 0, s.ball, play).foul = 'gets'; return true;
  }
  /** A first touch when the ball comes to a man who stands, something to get past an opponent in his way, an arm up for a pass */
  #idea(s: Say, turn: number, pace: number, t1: number): void {
    const { clips } = this.#lib; this.#calm = pace < 0.2 && s.mate ? this.#calm + t1 : 0;
const lib = this.#lib, next = s.next, soon = next ? Math.hypot(next.vx, next.vz) / (TEMPO * s.size) : pace, to = next && soon > 0.8 ? Math.atan2(next.vx, next.vz) : undefined, way = Math.atan2(s.vx, s.vz), turn2 = turn + Math.abs(Math.round(s.z));
    if (s.takes && !s.keeper && s.takes.steps < 1.35 && s.takes.steps > 0.35) {
      // he takes the ball the way it comes, high or low, and already goes where he wants to go next
      const b = s.takes.ball, high = b.y / s.size, runs = pace > 1.1, up = high > 0.45, from = Math.atan2(s.ball.x - s.x, s.ball.z - s.z),
        /* a touch that gets away from him, a ball that comes from behind while he runs, and one that has just come down */
        name = !up && s.takes.back && lib.sets[s.takes.back] && (s.takes.clean !== -1 || s.takes.back === 'through') ? s.takes.back : !up && s.takes.clean === -1 && lib.sets.heavy ? 'heavy' : !up && runs && pace > 2 && lib.sets.controlback && Math.abs(wrap(from - way)) > 1.7 ? 'controlback' : up && high < 1.3 && s.ball.y < b.y && lib.sets.controlbounce ? 'controlbounce' : up ? 'controlhigh' : runs ? 'controlrun' : 'control', gap = Math.hypot(b.x - s.x, b.z - s.z) / s.size;
      if ((lib.sets[name] || name === 'control') && high < 2.15 && (runs || up ? gap < 1.3 : stays(s, b))) {
        const { play, mirror } = lib.pick(name, { yaw: runs ? way : this.#yaw, turn: turn2, ...(gap > 0.2 && { go: Math.atan2(b.x - s.x, b.z - s.z) }), pace, set: name, bare: true, goes: soon, clean: s.takes.clean, ...(to !== undefined && { out: to }), ...(up && { high }) }), a = this.#begin('stand', name, mirror, Math.max(0, clips[play]!.touch!.t - s.takes.steps * 0.25), b, play); a.runs = runs; return;
      }
    }
    const far = Math.hypot(s.ball.x - s.x, s.ball.z - s.z) / s.size;
    const k = s.trick;
    if (k && s.owns && !s.keeper && !this.#back && (pace > 0.8 || (SLOW.has(k.kind) && !!this.#lib.sets[k.kind])) && s.ball.y < 0.4 * s.size) {
      const old = TRICKS[k.kind], { play, mirror } = this.#lib.pick(old, { yaw: 0, turn: turn + Math.abs(Math.round(s.z)), go: k.turn, pace, set: k.kind, bare: true }), c = clips[play]!, t = c.ball ? begun(c, k.t) : 0.12;
      // it begins in time for him to be past his man when the match says so. Too late for it, he just runs on.
      if (t < 0 || (c.ball ? t > c.key! : k.t > -1)) return;
      const a = this.#begin('stand', c.ball ? k.kind : old, mirror, t, s.ball, play); a.was = t; a.lay = this.#where(s, new Vector3()); return;
    }
    // a leg comes sliding at him, or the ball has been taken off him
    if (s.owns && !s.keeper && !s.foul && s.rival?.slides && pace > 1.8 && lib.sets.over && Math.hypot(s.rival.x - s.x, s.rival.z - s.z) < 2.3 * s.size) { const { play, mirror } = lib.pick('over', { yaw: 0, turn: turn2, pace, set: 'over', bare: true }); this.#begin('stand', 'over', mirror, 0, s.ball, play); return; }
    if (s.robbed && !s.owns && pace > 1.5 && lib.sets.stagger && this.#rested > 0.6 && turn2 % 2) { this.#rested = 0; const { play, mirror } = lib.pick('stagger', { yaw: 0, turn: turn2, pace, set: 'stagger', bare: true }); this.#begin('stand', 'stagger', mirror, 0.1, s.ball, play); return; }
    // the match knows a step ahead that he turns, sets off or stops, so he gets ready for it as a man does
    if (next && !s.still && lib.sets.turn && !this.#back && !this.#aside && this.#rested > 0.15) {
      const by = to === undefined ? 0 : wrap(to - way), one = next.soon ?? next, first = Math.hypot(one.vx, one.vz) / (TEMPO * s.size), /* he has begun to turn, to set off or to stop by the next step */ turns = first > 0.5 && Math.abs(wrap(Math.atan2(one.vx, one.vz) - way)) > 0.3 && Math.sign(wrap(Math.atan2(one.vx, one.vz) - way)) === Math.sign(by), at = (key: number) => Math.max(0, key - Math.max(0, next.steps) * 0.25);
      if (pace > 1.5 && soon > 1.3 && Math.abs(by) > 0.65 && turns) {
        /* with the ball he runs on: a recording would take it off its way */ if (!s.owns && (soon >= this.#faces(s) || Math.abs(wrap(to! - Math.atan2(s.ball.x - s.x, s.ball.z - s.z))) < 1.05)) { const { play, mirror } = lib.pick('turn', { yaw: way, turn: turn2, go: to!, pace, goes: soon, set: 'turn', bare: true }), c = clips[play]!; this.#way('turn', play, mirror, at(c.key!), to! - this.#yaw - c.turn! * (mirror ? -1 : 1), s); return; }
      }
      if (!s.owns && pace < 0.7 && soon > 2.3 && first > 0.9 && to !== undefined && (soon >= this.#faces(s) || Math.abs(wrap(to - Math.atan2(s.ball.x - s.x, s.ball.z - s.z))) < 1.05)) { const { play, mirror } = lib.pick('start', { yaw: this.#yaw, turn: turn2, go: to, goes: soon, set: 'start', bare: true }), c = clips[play]!; this.#way('start', play, mirror, at(c.key!), to - this.#yaw - c.turn! * (mirror ? -1 : 1), s); return; }
      if (!s.owns && pace > 2.2 && soon < 0.7 && first < pace * 0.7) { const look = Math.atan2(s.ball.x - s.x, s.ball.z - s.z), { play, mirror } = lib.pick('stop', { yaw: way, turn: turn2, go: look, pace, goes: soon, set: 'stop', bare: true }), c = clips[play]!; this.#way('stop', play, mirror, at(c.key!), look - this.#yaw - c.turn! * (mirror ? -1 : 1), s); return; }
    }
    if (pace < 0.25 && soon < 0.5 && !s.still && lib.sets.spin && this.#rested > 0.4 && !this.#watches(s)) { const look = Math.atan2(s.ball.x - s.x, s.ball.z - s.z); if (Math.abs(wrap(look - this.#yaw)) > 0.75 && far > 1.5) { const { play, mirror } = lib.pick('spin', { yaw: this.#yaw, turn: turn2, go: look, set: 'spin', bare: true }), c = clips[play]!; this.#way('spin', play, mirror, 0, look - this.#yaw - c.turn! * (mirror ? -1 : 1), s); return; } }
    if (this.#calm > 3 + (turn % 11) && far > 7 && far < 26) { this.#calm = -6; const { play, mirror } = this.#lib.pick('call', { yaw: 0, turn }); this.#begin('stand', 'call', mirror, 0, s.ball, play); }
  }
  #way(clip: string, play: string, mirror: boolean, t: number, off: number, s: Say): void { const a = this.#begin('stand', clip, mirror, t, s.ball, play); a.base = this.#yaw; a.off = wrap(off); a.from = t; }
  /** seconds since his last movement was over */ #loose = 0;
  /** Moves him a little so that his own movement meets the ball. Says how much the ball counts now, 0 to 1. */
  #place(man: Man, s: Say, t1: number): number {
    const a = this.#act, c = a && this.#lib.clips[a.play]!, touch = c?.touch; let near = 0; A.set(0, 0, 0);
    if (a && c && touch) {
      const T = touch.t, before = T - a.t, m = a.mirror ? -1 : 1, dive = a.pose === 'dive', timed = (a.pose === 'tackle' || a.pose === 'slide') && !a.foul;
      near = before > 0 ? smooth(1 - before / 0.34) : 1 - smooth(-before / (dive ? 0.5 : 0.26));
      const hips = this.#lib.hips(c, T, a.mirror, G);
      if (!dive && !timed) {
        // his run-up, as far as it fits: at the touch his hips are where the recorded man had them
        const run = a.play.startsWith('goalkick/'), most = (run ? 1.6 : a.foul ? 1 : 0.45) * s.size, h = this.#lib.hips(c, a.t, a.mirror, F), on = (a.over ? 0 : 1) * (before > 0 ? smooth((1 - before / (run ? 1.75 : 0.45)) * (run ? 2.5 : 1)) : 1 - smooth((-before - 0.05) / 0.6)); turned(h.x - touch.at[0] * m, h.z - touch.at[2] - (touch.how === 'foot' ? BIGGER : 0), this.#yaw, A).multiplyScalar(s.size).add(a.ball).sub(C.set(s.x, 0, s.z)); A.y = 0; const l = A.length(); if (l > most) A.multiplyScalar(most / l); A.multiplyScalar(on);
      }
      // what is still missing between his foot and the ball at that moment
      if ((before >= 0 || !a.met) && touch.how !== 'body') {
        const own = this.#lib.reach(man, a.play === 'diveLowL' && a.aim > 0.8 ? 'diveHighL' : a.play, a.mirror), shift = turned(hips.x - touch.at[0] * m, hips.z - touch.at[2] - (touch.how === 'foot' ? BIGGER : 0), this.#yaw, B).multiplyScalar(s.size).add(a.ball).sub(C.set(s.x, 0, s.z)).setY(0); if (dive || timed) shift.set(0, 0, 0); const l = shift.length(); if (l > 0.45 * s.size) shift.multiplyScalar((0.45 * s.size) / l);
        const off = touch.how === 'hands' ? D.set(0, 0, 0) : turned(touch.off[0] * m, touch.off[2] + (touch.how === 'foot' ? BIGGER : 0), this.#yaw, D, touch.off[1]); if (touch.how === 'hand' || touch.how === 'fists') off.set(0, 0, 0); if (touch.how === 'foot') off.y = BIGGER; off.multiplyScalar(s.size);
        turned(own.x, own.z, this.#yaw, E, own.y).multiplyScalar(s.size).negate().add(a.ball).sub(off).sub(shift); E.x -= s.x; E.z -= s.z; if (before <= 0 && a.pose !== 'catch') a.met = true;
        // a ball he cannot reach is not reached for
        const far = E.length(), most = timed ? 0.5 : dive ? 1.1 : 0.75; if (dive) { /* the ball flies at the goal along x: how far away it still is does not matter yet, only how far to his side */ E.x *= 1 - smooth((Math.abs(E.x) - 0.3) / 0.9); E.z *= 1 - smooth((Math.abs(E.z) - 0.8) / 0.6); if (Math.abs(E.y) > 0.9) E.y = a.aim - own.y; const l = E.length(); if (l > most) E.multiplyScalar(most / l); a.delta.lerp(E, a.t > 0.02 ? 1 - Math.exp(-t1 * 22) : 1); return near; } else if (timed && far > most) E.set(0, 0, 0); else if (far > most) E.multiplyScalar(most / far); a.delta.copy(E);
      }
    }
    // afterwards he goes back to his place little by little, not with a jerk
    this.#loose = a ? 0 : this.#loose + t1; this.#shift.lerp(A, a ? ease(t1, 22) : ease(t1, 7 * smooth(this.#loose / 0.25))); return near;
  }
  /** his hand on the other one's shirt: how much of it is there */ #clutch = 0;
  /** He has him by the shirt: his hand is where that is, whatever the other does */
  #gripped: 'L' | 'R' = 'L';
  #holds(man: Man, s: Say, t1: number): void {
    const a = this.#act, f = s.foul, on = a?.clip === 'grab' && !a.over && !!f?.man && a.t > this.#lib.clips[a.play]!.key! - 0.2 && f.t < 1.2; this.#clutch += ((on ? 1 : 0) - this.#clutch) * ease(t1, 7); if (on) this.#gripped = a!.mirror ? 'R' : 'L';
    // he lets go little by little: the hand does not spring back
    if (this.#clutch < 0.02 || !f?.man) return;
    const side = this.#gripped, arm = spot(man.bone(`upperarm01.${side}`), D), at = spot(f.man.bone('spine02'), E).add(spot(f.man.bone(`upperarm01.${side}`), F)).multiplyScalar(0.5); A.copy(arm).sub(at).setY(0); if (A.lengthSq() > 1e-4) at.addScaledVector(A.normalize(), 0.13 * s.size);
    const far = arm.distanceTo(at) / s.size; if (far > 0.75) at.sub(arm).multiplyScalar(0.75 / far).add(arm); /* no further than his arm is long */ this.#clutch *= 1 - 0.25 * clamp((far - 0.9) / 0.3, 0, 1);
    this.#reach(man, ARMS[side], spot(man.bone(`wrist.${side}`), G).lerp(at, this.#clutch)); man.fist(0.8 * this.#clutch); man.group.updateMatrixWorld(true);
  }
  /** Turns the body from one bone upwards about the vertical */
  #swivel(p: Pose, name: string, by: number): void {
    const lib = this.#lib, k = lib.names.indexOf(name); q1.identity();
    for (const n of UPWARDS) { if (n === name) break; q1.multiply(q2.fromArray(p.q, lib.names.indexOf(n) * 4)); }
    A.copy(UP).applyQuaternion(q1.conjugate()); q2.fromArray(p.q, k * 4).premultiply(q3.setFromAxisAngle(A, by)).toArray(p.q, k * 4);
  }
  /** Puts him into one still moment, at the middle of the studio */
  still(man: Man, k: Still): void {
    const lib = this.#lib, c = lib.clips[k.clip ?? 'stand'] ?? lib.clips.stand!, p = lib.pose(), yaw = k.yaw ?? 0; if (this.#handOf !== man) this.#measure(man);
    if (k.upper) { lib.add(p, lib.clips.stand!, 0.3, 1); lib.add(p, c, k.t ?? 0, 60, false, lib.upper); } else lib.add(p, c, k.t ?? 0, 1);
    lib.even(p); p.h[0] = p.h[2] = 0; lib.apply(man, p); man.group.position.set(0, 0, 0); man.group.rotation.set(0, 0, 0); man.group.scale.setScalar(1); man.group.updateMatrixWorld(true);
    // the recording may stand at an angle: what counts is his chest
    const l = spot(man.bone('upperarm01.L'), new Vector3()), r = spot(man.bone('upperarm01.R'), new Vector3()); man.group.rotation.y = yaw - Math.atan2(r.z - l.z, l.x - r.x); man.group.updateMatrixWorld(true); const fist = k.fist ?? c.fist; if (typeof fist === 'number') man.fist(fist); else man.fist(fist[1], false, fist[0]); for (const s of ['L', 'R'] as const) if (k.straight?.[s]) man.straight(s, k.straight[s]);
    const mid = spot(man.bone('spine01'), new Vector3()), to = (v: Three) => turned(v[0], v[2], yaw, new Vector3(), v[1]);
    if (k.lean) for (const n of ['spine05', 'spine03', 'spine02']) { const b = man.bone(n); b.quaternion.premultiply(q1.setFromAxisAngle(turned(1, 0, yaw, A).applyQuaternion(way(b.parent as Bone, q2).invert()), k.lean / 3)); b.updateMatrixWorld(true); }
    for (const s of ['L', 'R'] as const) if (k.shrug?.[s]) { const b = man.bone(`clavicle.${s}`); b.quaternion.premultiply(q1.setFromAxisAngle(turned(0, s === 'L' ? 1 : -1, yaw, A).applyQuaternion(way(b.parent as Bone, q2).invert()), k.shrug[s]!)); b.updateMatrixWorld(true); }
    for (const s of ['R', 'L'] as const) { const h = k.hands?.[s]; if (!h) continue; this.#reach(man, ARMS[s], to(h.at).add(mid)); this.#elbow(man, ARMS[s], to(h.elbow).normalize(), 1); if (h.palm) this.#palm(man, s, to(h.palm[0]).normalize(), to(h.palm[1]).normalize(), 1); }
    man.group.updateMatrixWorld(true);
  }
  #measure(man: Man): void {
    this.#handOf = man; const from = (n: string, top: string) => { const o = new Vector3(); let b = man.bone(n); while (b.name !== top) { o.add(b.position); b = b.parent as Bone; } return o; };
    this.#rest = man.rest; for (const s of ['L', 'R'] as const) { const a = from(`finger2-1.${s}`, `wrist.${s}`), b = from(`finger5-1.${s}`, `wrist.${s}`), along = from(`finger3-1.${s}`, `wrist.${s}`).normalize(), palm = a.cross(b).normalize().multiplyScalar(s === 'L' ? -1 : 1); palm.addScaledVector(along, -palm.dot(along)).normalize(); this.#hand[s] = { along, palm }; }
  }
  /** Lays a palm on the ball, fingers along `d` */
  #palm(man: Man, s: 'L' | 'R', d: Vector3, to: Vector3, g: number): void { const h = this.#hand[s]!, a = new Matrix4().makeBasis(h.along, h.palm, h.along.clone().cross(h.palm)), y = to.clone().addScaledVector(d, -to.dot(d)).normalize(), b = new Matrix4().makeBasis(d, y, d.clone().cross(y)), w = man.bone(`wrist.${s}`), q = q4.setFromRotationMatrix(b.multiply(a.transpose())), now = way(w, q2).slerp(q, g); w.quaternion.copy(way(w.parent as Bone, q1).invert().multiply(now)); w.updateMatrixWorld(true); }
  /** Three fingers in the air for a third goal, his right hand on the badge, behind his ear, or out to shake another */
  #show(man: Man, k: number, t1: number): void {
    this.#signBeat += t1; const g = smooth(this.#sign), at = this.#yaw + this.#twist, b = this.#signBeat, w = spot(man.bone('wrist.R'), new Vector3()), front = turned(0, 1, at, new Vector3()), left = turned(1, 0, at, new Vector3());
    if (this.#signs === 'three') {
      const to = spot(man.bone('upperarm01.R'), new Vector3()).addScaledVector(left, (-0.2 + 0.04 * Math.sin(b * 3.2)) * k).addScaledVector(front, 0.1 * k); to.y += (0.47 + 0.02 * Math.sin(b * 6.4)) * k;
      this.#reach(man, ARMS.R, w.lerp(to, g)); this.#palm(man, 'R', left.multiplyScalar(-0.1).add(UP).normalize(), front, g);
    } else if (this.#signs === 'shake') {
      // their hands meet halfway between two men who stand a metre apart, at the height of the hips
      const to = new Vector3(this.#at.x, (1.02 + 0.025 * Math.sin(b * 9)) * k, this.#at.z).addScaledVector(front, 0.42 * k).addScaledVector(left, -0.02 * k);
      this.#reach(man, ARMS.R, w.lerp(to, g)); this.#elbow(man, ARMS.R, left.clone().negate().addScaledVector(UP, -1).addScaledVector(front, -0.4), g); this.#palm(man, 'R', front.addScaledVector(UP, -0.08).normalize(), left, g);
    } else if (this.#signs === 'ear') {
      // his head turns, and the hand stays at it
      const a = at + this.#look, side = turned(-1, 0, a, new Vector3()), ahead = turned(0, 1, a, new Vector3()), to = spot(man.bone('head'), new Vector3()).addScaledVector(side, 0.17 * k).addScaledVector(ahead, 0.02 * k); to.y -= 0.03 * k;
      this.#reach(man, ARMS.R, w.lerp(to, g)); this.#elbow(man, ARMS.R, side.clone().addScaledVector(UP, 0.1).addScaledVector(ahead, -0.2), g); this.#palm(man, 'R', side.clone().multiplyScalar(-0.35).add(UP).normalize(), ahead.addScaledVector(side, -0.6).normalize(), g);
    } else {
      // he beats it twice a second
      const to = spot(man.bone('spine01'), new Vector3()).addScaledVector(left, 0.01 * k).addScaledVector(front, (0.235 + 0.05 * Math.max(0, Math.sin(b * 8))) * k); to.y += 0.03 * k;
      this.#reach(man, ARMS.R, w.lerp(to, g)); this.#elbow(man, ARMS.R, left.clone().negate().addScaledVector(front, 0.7).addScaledVector(UP, -0.5), g);
      this.#palm(man, 'R', left.addScaledVector(UP, 0.3).normalize(), front.multiplyScalar(-1), g);
    }
  }
  /** One hand, or both fists, go to the ball. A ball he throws lies in that hand until then. */
  #push(man: Man, s: Say, a: Act, touch: Touch, near: number, t1: number): void {
    const side = (touch.side === 'L') !== a.mirror ? 'L' : 'R', ball = a.t <= touch.t || !a.met, miss = pushes(man, touch, side, new Vector3(), s.size).sub(a.ball).negate(), l = miss.length(); if (!ball) miss.copy(a.last); else { if (l > 0.6 * s.size) miss.multiplyScalar((0.6 * s.size) / l); a.last.copy(miss); }
    for (const n of touch.how === 'fists' ? (['L', 'R'] as const) : [side] as const) this.#reach(man, ARMS[n], spot(man.bone(`wrist.${n}`), new Vector3()).addScaledVector(miss, near));
    if (touch.how === 'hand') man.fist(-0.3 * near);
    if (a.clip === 'hurl' && a.t <= touch.t && !a.over) { this.#carry = Math.min(1, this.#carry + t1 * 6); this.held.at.copy(s.ball).lerp(pushes(man, touch, side, new Vector3(), s.size), smooth(this.#carry)); this.held.w = 1; this.held.tight = true; this.#rolls = false; this.#grip *= Math.exp(-t1 * 14); } else { this.#carry = 0; if (a.clip === 'hurl') this.held.w = 0; }
  }
  /** Both hands around the ball while he holds it, and the ball between them */
  #hands(man: Man, s: Say, a: Act | undefined, near: number, t1: number): void {
    const T = a ? (this.#lib.clips[a.play]!.touch?.t ?? 0) : 0, high = s.ball.y > 0.75 && Math.hypot(s.ball.x - s.x, s.ball.z - s.z) < 1.3, throwing = a?.clip === 'throw' && !a.over && a.t <= T, holds = ((s.keeper && /* out of his box he has only his feet */ Math.abs(s.x) > 35.6 && Math.abs(s.z) < 20.5) || !!s.carries) && s.owns && a?.clip !== 'hurl' && !(a?.clip === 'volley' && a.t > T - 0.3) && (high || (a?.pose === 'dive' && a.t > T) || (a?.pose === 'catch' && a.met)), want = throwing || holds ? 1 : a && !a.over && (a.pose === 'catch' || a.pose === 'dive') && this.#lib.clips[a.play]!.touch!.how === 'hands' ? near : 0;
    this.#grip += (want - this.#grip) * (want > this.#grip ? ease(t1, 14) : ease(t1, 12)); if (a?.pose === 'dive' && a.t < T) this.#grip = Math.max(this.#grip, near); const g = this.#grip; if (g < 0.01) { if (!this.#rolls) this.held.w = Math.max(0, this.held.w - t1 * 5); return; }
    const k = s.size, mid = between(man, new Vector3(), k), chest = spot(man.bone('spine01'), new Vector3()); if (!a || a.pose === 'catch') { // against his chest
      const f = turned(0, 0.42 * k, this.#yaw + this.#twist, new Vector3()); f.add(chest).setY(chest.y - 0.12 * k); mid.lerp(f, a ? 0.9 * smooth((a.t - T) / 0.4) : 0.9); }
    // to the ball first, then the ball stays in his hands
    const off = D.copy(s.ball).sub(mid), l = off.length(), own = holds || throwing ? 1 : 0; if (!own || a?.pose === 'dive') { if (l > 0.7) off.multiplyScalar(0.7 / l); /* a ball he pushes away flies on without his hands */ if (a && !own) { if (a.pose === 'catch' ? a.met : a.t > T) off.copy(a.last); else a.last.copy(off); } mid.add(off); }
    this.held.at.copy(mid); this.held.tight = true; this.#rolls = false; this.held.w = own ? Math.min(1, this.held.w + t1 * 7) : Math.max(0, this.held.w - t1 * 5);
    const d = mid.clone().sub(chest).normalize(), left = spot(man.bone('wrist.L'), new Vector3()), right = spot(man.bone('wrist.R'), new Vector3()), side = new Vector3(1, 0, 0).applyQuaternion(way(man.bone('spine01'), q1)); side.addScaledVector(d, -side.dot(d)).normalize();
    for (const [n, w, sg] of [['L', left, 1], ['R', right, -1]] as const) { w.lerp(new Vector3().copy(mid).addScaledVector(side, sg * 0.165 * k).addScaledVector(d, -0.1 * k), g); w.y = Math.max(w.y, 0.05 * k); this.#reach(man, ARMS[n], w); this.#palm(man, n, d.clone().addScaledVector(side, -sg * 0.1).normalize(), side.clone().multiplyScalar(-sg), g); }
  }
  /** where the ball is, seen from him, in his own size */
  #where(s: Say, o: Vector3): Vector3 { return turned((s.ball.x - s.x) / s.size, (s.ball.z - s.z) / s.size, -this.#yaw, o); }
  /** he has just begun to run again after something else: pictures until his legs are set to the next touch */ #sync = 0;
  /** He is a little quicker or slower on his feet, so that one of them is in front when he gets to the ball. `rate`: steps of both feet a second. */
  #hurries(s: Say, rate: number): number {
    if (s.taps === undefined || s.taps < 0.15 || this.#act || rate < 0.2) return 1;
    // the match says which foot. The recorded man uses his right one, and the left is half a round later.
    const time = s.taps * 0.25, by = this.#pushes + (s.tapFoot === 'L' ? 0.5 : 0) - (this.#phase + rate * time), off = s.tapFoot ? by - Math.round(by) : by - Math.round(by * 2) / 2;
    // his legs go over into this run from another movement: they may begin it anywhere
    if (this.#sync > 0 && --this.#sync === 0 && this.#fade < 0.5) { this.#phase += off; return 1; }
    return clamp(1 + off / (rate * time), 0.72, 1.34);
  }
  /** the foot that touches the ball now, and what it still lacked */
  #tap: { side: 'L' | 'R'; w: number; to: Vector3 } = { side: 'R', w: 0, to: new Vector3() };
  /** Which foot gets to the ball, and how much of the way it goes there by itself: a moment before the touch until a moment after it */
  #taps(man: Man, s: Say): 'L' | 'R' | undefined {
    const t = this.#tap, a = this.#act, at = a && this.#lib.clips[a.play]!.touch?.t, runs = !a || WAYS.has(a.clip) || (a.foul === undefined && (TAKES.has(a.clip) || DUELS.has(a.clip)) && (at === undefined || Math.abs(a.t - at) > 0.12)), near = s.taps !== undefined && s.owns && !s.keeper && runs && /* after a trick it is on its own way again, and he runs on with it */ (!this.#rolls || !a) && s.ball.y < 0.4 * s.size ? smooth(1 - Math.abs(s.taps) / 0.55) : 0;
    if (near < 0.01) { t.w = 0; return undefined; }
    if (!t.w) { const far = (n: 'L' | 'R') => { const f = spot(man.bone(`ball.${n}`), F); return Math.hypot(f.x - s.ball.x, f.z - s.ball.z) + (this.#feet[n].on ? 0.12 * s.size : 0); }; t.side = s.tapFoot ?? (far('L') < far('R') ? 'L' : 'R'); }
    t.w = near; return t.side;
  }
  #won: { side: 'L' | 'R'; to: Vector3 } | undefined;
  /** He takes the ball off an opponent: whatever the recording does, at that moment his foot is on the ball, from the side he stands on. The ball never comes to him. */
  #wins(man: Man, s: Say): void {
    const w = s.wins; if (!w || s.keeper || (s.strike && s.strike.swing > 1)) { this.#won = undefined; return; }
    const near = smooth(1 - Math.abs(w.steps) / 0.6); if (near < 0.01) { if (w.steps < 0) this.#won = undefined; return; }
    const a = this.#act, touch = a && (a.pose === 'tackle' || a.pose === 'slide') ? this.#lib.clips[a.play]!.touch : undefined, foot = (n: 'L' | 'R') => spot(man.bone(`ball.${n}`), new Vector3()), far = (n: 'L' | 'R') => { const f = foot(n); return Math.hypot(f.x - w.x, f.z - w.z); };
    const o = (this.#won ??= { side: touch?.how === 'foot' ? ((touch.side === 'L') !== a!.mirror ? 'L' : 'R') : far('L') < far('R') ? 'L' : 'R', to: new Vector3() }), f = foot(o.side);
    if (w.steps > 0 || !o.to.lengthSq()) { const x = s.x - w.x, z = s.z - w.z, l = Math.hypot(x, z) || 1, off = (SIZES.ball + 0.07) * s.size; o.to.set(w.x + (x / l) * off - f.x, 0.06 * s.size - f.y, w.z + (z / l) * off - f.z); const m = o.to.length(); if (m > 0.8 * s.size) o.to.multiplyScalar((0.8 * s.size) / m); }
    this.#reach(man, LEGS[o.side], spot(man.bone(`foot.${o.side}`), F).addScaledVector(o.to, near)); this.#hits = o.side;
  }
  /** That foot goes to the back of the ball. After the touch it stays where it was and lets the ball go. */
  #meets(man: Man, s: Say): void {
    const t = this.#tap, f = spot(man.bone(`ball.${t.side}`), new Vector3());
    if (s.taps! > 0 || t.to.lengthSq() === 0) { t.to.copy(s.ball).sub(turned(0, SIZES.ball + 0.06, this.#yaw, A).multiplyScalar(s.size)).sub(f); t.to.y = Math.max(0, 0.05 * s.size - f.y); const l = t.to.length(); if (l > 0.7 * s.size) t.to.multiplyScalar((0.7 * s.size) / l); }
    this.#reach(man, LEGS[t.side], spot(man.bone(`foot.${t.side}`), F).addScaledVector(t.to, t.w));
  }
  /** the foot that is meant to touch the ball now */ #hits: 'L' | 'R' | undefined; #kicks = false;
  /** how far each foot is out of its way for the ball, and where it was, seen from the ball */ #aways = { L: { by: new Vector3(), was: new Vector3(NaN) }, R: { by: new Vector3(), was: new Vector3(NaN) } };
  /** how far he is out of the way of a ball that comes at his body or his head */ #swayed = new Vector3(); #flew = new Vector3(NaN);
  /** the foot he fouls with, the leg he hits, and how far his body and that foot are brought to it */ #hit: { foot: 'L' | 'R'; leg: 'L' | 'R' | undefined; body: Vector3; more: Vector3; /** when he began to go for it */ from: number } | undefined;
  /** The last bit of a foul, once both men have their pose: whatever the recordings do, at that moment his foot is on the other one's leg, or his shoulder on his body. `t`: steps since then. */
  strikes(man: Man, other: Man, f: { kind: 'slide' | 'trip' | 'hold' | 'shove'; t: number }, z: number, dt: number): void {
    if (f.kind === 'hold' || f.t < COMES || f.t > LEAVES) { this.#hit = undefined; return; }
    const act = this.#act, touch = act && this.#lib.clips[act.play]!.touch, move = (by: Vector3, w: number) => { man.group.position.addScaledVector(by, w); man.group.updateMatrixWorld(true); };
    if (f.t > STAYS) {
      // he is through, and comes back to his own way little by little
      const h = this.#hit; if (!h) return; const back = 1 - smooth((f.t - STAYS) / (LEAVES - STAYS)), leg = 1 - smooth((f.t - STAYS) / 1.2); move(h.body, back); if (leg > 0.01 && f.kind !== 'shove') this.#reach(man, LEGS[h.foot], spot(man.bone(`foot.${h.foot}`), new Vector3()).addScaledVector(h.more, leg)); this.#lift(man); return;
    }
    // before his tackle begins nobody knows which foot it will be
    if (!this.#hit && act?.foul !== 'does' && f.t < -0.3) return;
    const start = this.#hit?.from ?? Math.min(f.t, -0.3), w = smooth((f.t - start) / (-0.04 - start)), gap = new Vector3();
    if (f.kind === 'shove') {
      const h = (this.#hit ??= { foot: 'L', leg: undefined, body: new Vector3(), more: new Vector3(), from: start }); spot(other.bone('spine02'), gap).sub(spot(man.bone('spine02'), A)).setY(0); const l = gap.length(), far = l - BODIES * z; h.body.set(0, 0, 0); if (far > 0) h.body.copy(gap).multiplyScalar(Math.min(far, 0.9 * z) / l); move(h.body, w); return;
    }
    const toe = (n: 'L' | 'R') => spot(man.bone(`ball.${n}`), new Vector3()), far = (n: 'L' | 'R', k: 'L' | 'R') => toe(n).distanceTo(spot(other.bone(`foot.${k}`), new Vector3()));
    const h = (this.#hit ??= { foot: touch?.how === 'foot' ? ((touch.side === 'L') !== act!.mirror ? 'L' : 'R') : Math.min(far('L', 'L'), far('L', 'R')) < Math.min(far('R', 'L'), far('R', 'R')) ? 'L' : 'R', leg: undefined, body: new Vector3(), more: new Vector3(), from: start });
    // the leg on the side he comes from: the other one is behind it. Legs swing, so he makes up his mind late.
    const new_ = !h.leg, from = spot(man.bone('root'), new Vector3()), side = (k: 'L' | 'R') => { const q = spot(other.bone(`foot.${k}`), A).add(spot(other.bone(`lowerleg01.${k}`), B)).multiplyScalar(0.5); return Math.hypot(q.x - from.x, q.z - from.z); };
    if (new_ || f.t < DECIDES) { const l = side('L'), r = side('R'); if (new_ || Math.abs(l - r) > 0.06 * z) h.leg = l < r ? 'L' : 'R'; }
    const leg = h.leg!;
    const low = spot(other.bone(`foot.${leg}`), new Vector3()), high = spot(other.bone(`lowerleg01.${leg}`), new Vector3()).lerp(low, 0.55), want = new Vector3();
    /** what is missing from his foot to the skin of that leg, from the side he comes from */
    const missing = (): Vector3 => { const p = toe(h.foot); nearest(low, high, p, want, true); /* on his side of the leg, also when his foot is already past it */ const off = from.clone().sub(want).setY(0).setLength(1); off.y = clamp((p.y - want.y) / (0.3 * z), -0.3, 0.3); return want.add(off.setLength((LEG.foot + LEG.shin - 0.01) * z)).sub(p); };
    const body = new Vector3(), more = new Vector3(), quick = new_ ? 1 : ease(dt, 22); gap.copy(missing()); const flat = Math.hypot(gap.x, gap.z), k = flat > 1e-4 ? Math.max(0.5, 1 - (0.22 * z) / flat) : 0; body.set(gap.x * k, 0, gap.z * k); if (body.length() > 1.1 * z) body.setLength(1.1 * z); /* two men do not stand in each other: what his body may not do, his leg has to */ const hips = spot(other.bone('root'), new Vector3()), px = from.x + body.x - hips.x, pz = from.z + body.z - hips.z, apart = Math.hypot(px, pz), least = Math.min(ROOM * z, Math.max(0.3 * z, Math.hypot(from.x - hips.x, from.z - hips.z) + 0.1)); if (apart < least && apart > 0.01) { body.x += (px / apart) * (least - apart); body.z += (pz / apart) * (least - apart); } more.copy(gap).sub(body); h.body.lerp(body, quick); h.more.lerp(more, quick);
    move(h.body, w); this.#reach(man, LEGS[h.foot], spot(man.bone(`foot.${h.foot}`), new Vector3()).addScaledVector(h.more, w));
    // what his leg is too short for, his body does
    const last = smooth((f.t - DECIDES) / (-0.04 - DECIDES)), add = new Vector3(); if (last > 0) for (let i = 0; i < 4; i++) { const rest = missing().multiplyScalar(last / (i && last < 1 ? 4 : 1)); if (rest.lengthSq() < 1e-5) break; const up = rest.y; rest.y = 0; /* as far as he can still come */ const all = add.clone().add(h.body).add(rest), l = all.length(); if (l > MOVES * z) rest.add(all.multiplyScalar((MOVES * z) / l - 1)); add.add(rest); move(rest, 1); if (Math.abs(up) > 0.01 && last === 1) { h.more.y += up; this.#reach(man, LEGS[h.foot], spot(man.bone(`foot.${h.foot}`), new Vector3()).setY(spot(man.bone(`foot.${h.foot}`), A).y + up)); } }
    if (f.t > 0) h.body.add(add); if (f.t > 0.3) this.#lift(man);
  }
  /** A ball that flies past him and is not his to play does not go through his chest: he sways out of its way */
  #yields(man: Man, s: Say, ball: Vector3): void {
    const o = this.#swayed, z = s.size, was = this.#flew, vx = (ball.x - was.x) / s.dt - s.vx, vz = (ball.z - was.z) / s.dt - s.vz, v2 = vx * vx + vz * vz, x = ball.x - s.x, y = ball.z - s.z; was.copy(ball);
    let to = 0, qx = 0, qz = 0;
    if (!this.#act && !s.keeper && !this.held.w && ball.y > 0.6 * z && ball.y < 1.85 * z && v2 > 4 && v2 < 3600) {
      const when = -(x * vx + y * vz) / v2; if (when > -0.05 && when < 0.3) { qx = x + vx * when; qz = y + vz * when; const l = Math.hypot(qx, qz), need = 0.27 * z; if (l < need) { if (l < 0.01) { qx = vz; qz = -vx; } const m = Math.hypot(qx, qz); qx /= -m; qz /= -m; if (qx * o.x + qz * o.z < 0 && o.lengthSq() > 4e-4) { qx = -qx; qz = -qz; to = need + l; } else to = need - l; to *= smooth((0.3 - Math.max(0, when)) * 5); } }
    }
    // one that comes off him, comes off his skin
    if (!to && !this.#act && !s.keeper && !this.held.w && ball.y > 0.6 * z && ball.y < 1.6 * z) { const l = Math.hypot(x, y); if (l < 0.25 * z && l > 0.01) { qx = -x / l; qz = -y / l; to = 0.25 * z - l; } }
    o.lerp(C.set(qx * to, 0, qz * to), ease(s.dt, to ? 18 : 6)); if (o.lengthSq() > 1e-6) { man.group.position.add(o); man.group.updateMatrixWorld(true); }
  }
  /** No leg goes through the ball, whoever it belongs to: the ball does not give way. He sees it coming and has his foot beside its way in time. A foot that plays it stops at its skin. */
  #clears(man: Man, s: Say): void {
    const ball = this.#rolls ? this.held.at : s.ball, z = s.size; this.#yields(man, s, ball); const near = !this.held.tight && ball.y < 0.5 * z && Math.hypot(ball.x - s.x, ball.z - s.z) < 2.2 * z;
    for (const n of ['L', 'R'] as const) {
      const w = this.#aways[n]; if (!near) { w.by.set(0, 0, 0); w.was.x = NaN; continue; }
      const ankle = spot(man.bone(`foot.${n}`), new Vector3()), toe = spot(man.bone(`ball.${n}`), new Vector3()), knee = spot(man.bone(`lowerleg01.${n}`), new Vector3()), tip = toe.clone().sub(ankle).setY(0).setLength(0.03 * z).add(toe), rel = ankle.clone().add(tip).multiplyScalar(0.5).sub(ball).setY(0);
      const go = Number.isNaN(w.was.x) || s.dt < 1e-4 ? new Vector3() : rel.clone().sub(w.was).divideScalar(s.dt), v2 = go.lengthSq(); w.was.copy(rel);
      const want = new Vector3(), parts = [[ankle, tip, n === this.#hits ? (this.#kicks ? LEG.kicks : LEG.hits) : LEG.foot, false], [ankle, knee, n === this.#hits && this.#kicks ? LEG.kicks : LEG.shin, true]] as const, at = new Vector3(), q = new Vector3();
      if (n !== this.#hits && /* in a trick the ball gives way to his feet: see #dribble */ !this.#rolls && v2 > 0.05 && v2 < 3600) for (const [a, b, thick, knees] of parts) {
        nearest(a, b, ball, at, knees); at.sub(ball); const need = room(at.y, thick, z); at.y = 0; const when = -at.dot(go) / v2; if (!need || when < 0 || when > SEES) continue;
        // where it passes him by, and to which side his foot has to be. Once he has begun he does not change his mind.
        q.copy(at).addScaledVector(go, when); let l = q.length(); if (l > need + 0.02 && w.by.lengthSq() < 1e-4) continue; if (l < 0.01) { q.set(go.z, 0, -go.x); const out = turned(n === 'L' ? 1 : -1, 0, this.#yaw, new Vector3()); if (q.dot(out) < 0) q.negate(); q.setLength(1); l = 0; } else q.divideScalar(l);
        if (w.by.lengthSq() > 4e-4 && q.dot(w.by) < 0 && need + l < MOST * z) { q.negate(); l = -l; }
        const by = Math.min(0.2 * z, need - l) * smooth((1 - when / SEES) * 1.6); if (by > want.length()) want.copy(q).multiplyScalar(by);
      }
      const had = w.by.clone(); w.by.lerp(want, ease(s.dt, want.lengthSq() > w.by.lengthSq() ? 26 : 12));
      // whatever is still in the ball now has to get out
      for (let k = 0; k < 6; k++) { let most = 0; for (const [a, b, thick, knees] of parts) { const u = nearest(a, b, ball, at, knees, w.by); at.sub(ball); const need = room(at.y, thick, z); at.y = 0; const l = at.length(), in_ = (need - l) / /* the knee stays where it is: higher up a shin moves less than the ankle */ (knees ? Math.max(0.35, 1 - u) : 1); if (in_ > most + 1e-4) { most = in_; if (l > 1e-3) q.copy(at).divideScalar(l); else q.copy(rel).setLength(1); } } if (most < 1e-3) break; w.by.addScaledVector(q, most); }
      const l = w.by.length(); if (l > MOST * z) w.by.multiplyScalar((MOST * z) / l);
      // and no quicker than a leg can
      const fast = w.by.distanceTo(had), can = QUICK * z * Math.max(s.dt, 1e-3); if (fast > can) w.by.sub(had).multiplyScalar(can / fast).add(had);
      if (w.by.lengthSq() > 1e-6) this.#reach(man, LEGS[n], ankle.add(w.by));
    }
  }
  /** where the ball rolls after a trick, in seconds of the match */ #sent: { from: Vector3; to: Vector3; foot: 'L' | 'R'; t: number; all: number } | undefined;
  #rolls = false; #mix = 0; #rel = new Vector3(); #pushes = 0.27;
  /** Only in a trick does the ball follow the recording, and goes over into it and out of it without a hop. Else it is where the match has it. */
  #dribble(man: Man, s: Say, dt: number): void {
    const a = this.#act, c = a && this.#lib.clips[a.play]!, on = !!a && BALL.has(a.clip) && !!c!.ball && s.owns && s.ball.y < 0.4 && !this.#back;
    if (this.#sent && (!s.owns || s.ball.y > 0.4 || s.strike)) { this.#mix = 1; this.#rel.set(this.held.at.x - s.x, 0, this.held.at.z - s.z); this.#sent = undefined; }
    // the last touch of the trick sends it off, and from then on it rolls by itself, straight to where he touches it next
    if (on && !this.#sent && this.#rolls && a.t >= c!.ball!.at(-1)![0] && a.t < this.#free(a)[0] - 0.2) {
      const left = this.#free(a)[0] - a.t, all = (s.touches ?? []).filter((o) => o.steps > 1), to = all.find((o) => o.steps * 0.25 >= left - 0.12) ?? all.at(-1);
      if (to) this.#sent = { from: this.held.at.clone(), to: new Vector3(to.x, 0, to.z), foot: to.foot, t: 0, all: to.steps * 0.25 };
    }
    const sent = this.#sent;
    if (sent) {
      sent.t += dt * TEMPO; const now = s.touches?.find((o) => Math.hypot(o.x - sent.to.x, o.z - sent.to.z) < 0.02); if (now && now.steps > 0) sent.all = sent.t + now.steps * 0.25;
      // he is running again when he gets to it
      if (a && BALL.has(a.clip) && sent.all - sent.t < 0.35) this.#end();
      const u = clamp(sent.t / sent.all, 0, 1); this.held.at.copy(sent.from).lerp(sent.to, u * 1.22 - 0.22 * u * u).setY(s.ball.y); this.held.w = 1; this.held.tight = false; this.#mix = 0;
      if (u >= 1) { this.#sent = undefined; this.#rolls = false; this.held.w = 0; }
      return;
    }
    if (on) { if (!this.#rolls) { this.#rolls = true; this.#mix = 0; } this.#rolling(a, c!, this.#where(s, A)); turned(A.x, A.z, this.#yaw, this.#rel).multiplyScalar(s.size); }
    if (!this.#rolls) return;
    this.#mix += ((on ? 1 : 0) - this.#mix) * ease(dt, on ? 12 : 14); if (!on && this.#mix < 0.02) { this.#rolls = false; this.held.w = 0; return; }
    const at = this.held.at.copy(s.ball).lerp(C.set(s.x + this.#rel.x, s.ball.y, s.z + this.#rel.z), this.#mix); this.held.w = 1; this.held.tight = false;
    // a foot that swings by in a trick pushes it aside, it does not go through it
    if (s.detail < 2) for (const n of ['ball.L', 'ball.R']) { spot(man.bone(n), F); const up = Math.abs(F.y - at.y), need = Math.sqrt(Math.max(0, ((SIZES.ball + 0.005) * s.size) ** 2 - up * up)), x = at.x - F.x, z = at.z - F.z, l = Math.hypot(x, z); if (l < need && l > 1e-4) { at.x += (x / l) * (need - l); at.z += (z / l) * (need - l); } }
  }
  /** The ball in a trick: at his foot whenever the recorded man touched it, and in a straight line over the grass between two touches. `o` is where he would push it if he only ran, and where it is again at the end. */
  #rolling(a: Act, c: Clip, o: Vector3): void {
    const b = c.ball!, m = a.mirror ? -1 : 1, t = a.t, h = this.#lib.hips(c, t, a.mirror, B), i = b.findIndex((x) => x[0] > t), next = b[i < 0 ? b.length - 1 : i]!, last = b[i < 0 ? b.length - 1 : i - 1];
    if (!last) { /* it rolls to where he touches it first */ C.set(next[1] * m - h.x, 0, next[2] + BIGGER - h.z); const u = smooth(1 - (next[0] - t) / Math.max(0.12, Math.min(0.33, next[0]))); o.lerpVectors(a.lay ?? o, C, u); return; }
    if (i > 0) { const u = (t - last[0]) / (next[0] - last[0]); o.set((last[1] + (next[1] - last[1]) * u) * m - h.x, 0, last[2] + (next[2] - last[2]) * u + BIGGER - h.z); return; }
    // the last touch sends it on the way he goes, and he runs on to it. A push past his man goes furthest.
    const end = c.free![0], u = clamp((t - last[0]) / Math.max(0.2, end - last[0]), 0, 1), k = this.#lib.hips(c, last[0], a.mirror, B), x = last[1] * m - k.x, z = last[2] + BIGGER - k.z, go = this.#lib.course(c, t, a.mirror), far = (a.clip === 'push' ? 1.1 : 0.4) * Math.max(0.2, end - last[0]) * Math.sin(Math.PI * Math.min(1, u * 1.1)), sin = Math.sin(go), cos = Math.cos(go), ox = o.x * cos + o.z * sin, oz = o.z * cos - o.x * sin, w = smooth(u * 1.4);
    o.set(x + (ox - x) * w + sin * far, 0, z + (oz - z) * w + cos * far);
  }
  /** A man who is small in the picture does not place his feet, but they do not go into the grass either */
  #lift(man: Man): void { for (const n of ['L', 'R'] as const) { const up = this.#rest * this.#size - 0.004 - spot(man.bone(`ball.${n}`), A).y; if (up > 0) { const f = spot(man.bone(`foot.${n}`), G); f.y += up; this.#reach(man, LEGS[n], f); } } }
  #above(man: Man): void { for (const n of ['L', 'R'] as const) { const w = spot(man.bone(`wrist.${n}`), G), up = Math.max(0.055 * this.#size - w.y, 0.035 * this.#size - spot(man.bone(`finger3-3.${n}`), A).y); if (up > 0) { w.y += up; this.#reach(man, ARMS[n], w); } } }
  #foot(man: Man, side: 'L' | 'R', down: boolean, still: boolean, loop: boolean, dt: number, busy: boolean): void {
    const f = this.#feet[side], real = spot(man.bone(`ball.${side}`), new Vector3()), toe = this.#fitted(real, side, new Vector3()).add(real), want = toe.clone(), goes = this.#fit.on; let rolls = 0;
    // on the run a foot stands as long as it is down on the grass, whatever the recording says
    if (goes && !busy) { const low = toe.y < (this.#rest + (f.on ? 0.035 : 0.02)) * this.#size; const fast = dt && !Number.isNaN(f.was.x) ? Math.hypot(toe.x + f.gap.x - f.was.x, toe.z + f.gap.z - f.was.z) / dt : 9; const own = dt && !Number.isNaN(f.toe.x) ? Math.hypot(toe.x - f.toe.x, toe.z - f.toe.z) / dt : 0; down = f.on ? low && own < FIT.leaves : low && !f.up && fast < FIT.lands; if (f.on && !down) f.up = true; if (!low) f.up = false; }
    f.toe.copy(toe);
    if (!down && !goes) f.up = false; else if (f.up) down = false;
    // A man on the move stands on a foot as long as his steps fit his way (see #fits): one that is left too far behind comes up. Nor does one who turns over a standing foot, or has it on the other side of him, keep it down.
    if (down) { const at = man.group.position, a = goes ? this.#legs : this.#yaw, c = Math.cos(a), n = Math.sin(a), mine = (toe.x - at.x) * c - (toe.z - at.z) * n, held = f.on ? (f.lock.x - at.x) * c - (f.lock.z - at.z) * n : mine; const keeps = !!this.#act && (!!this.#lib.clips[this.#act.play]!.touch || TRICKS_ON.has(this.#act.clip)); if ((!keeps || goes) && ((!still && (!goes || (f.on && Math.hypot(f.lock.x - toe.x, f.lock.z - toe.z) > FIT.gap * this.#size))) || this.#turns > (goes ? 6 : TURNS) || (goes ? held * (side === 'L' ? 1 : -1) < Math.min(-FIT.over * this.#size, mine * (side === 'L' ? 1 : -1) - 0.06) : Math.abs(mine) > 0.03 && held * mine < 0.03 * Math.abs(mine)))) { down = false; f.up = true; } }
    if (down && !f.on) { f.on = true; f.step = 0; f.lock.copy(toe).add(f.gap); } if (!down && f.on) { f.on = false; f.step = 0; }
    if (f.on) { // a standing foot that is in the wrong place takes a step, it never slides there
      const other = this.#feet[side === 'L' ? 'R' : 'L'], off = Math.hypot(f.lock.x - toe.x, f.lock.z - toe.z);
      if (!f.step && ((still && !other.step && off > 0.06) || off > 0.34)) { f.step = 1e-6; f.from.copy(f.lock); }
      if (f.step) { f.step = Math.min(1, f.step + dt / 0.3); const u = smooth(f.step); f.lock.lerpVectors(f.from, toe, u); want.copy(f.lock); want.y = toe.y + 0.055 * Math.sin(Math.PI * f.step); if (f.step === 1) f.step = 0; } else { want.x = f.lock.x; want.z = f.lock.z; }
      // too far behind him for his leg: it comes off the grass now
      const leg = LEGS[side], long = man.bone(leg[1]).position.length() + man.bone(UNDER[side][0]).position.length() + man.bone(UNDER[side][1]).position.length() + man.bone(leg[2]).position.length();
      const hip = spot(man.bone(leg[0]), B), most = long * this.#size * REACHES, ankle = spot(man.bone(`foot.${side}`), F).add(A.copy(want).sub(real));
      if (!f.step && ankle.distanceTo(hip) > most) {
        // on the run he rolls over his toes as far as a foot bends, and only then it comes up
        rolls = goes ? heel(ankle, want, hip, most) : -1; if (rolls < 0) { f.on = false; f.up = true; rolls = 0; }
      }
      f.gap.copy(want).sub(toe);
      f.free = 0; } else { f.free += dt; f.gap.multiplyScalar(Math.exp(-dt * 13 * (still || !goes || this.#fade < 1 ? 1 : smooth(f.free / 0.16)))); if (f.gap.lengthSq() < 1e-7) f.gap.set(0, 0, 0); want.add(f.gap);
      // and on its way back it does not go through the other leg
      if (goes) { const at = man.group.position, c = Math.cos(this.#legs), n = Math.sin(this.#legs), mine = side === 'L' ? 1 : -1, x = ((want.x - at.x) * c - (want.z - at.z) * n) * mine, least = Math.min(((toe.x - at.x) * c - (toe.z - at.z) * n) * mine, FIT.beside * this.#size); if (x < least) { const by = (least - x) * mine * (this.#fade < 1 ? smooth(this.#fade) : 1); want.x += by * c; want.z -= by * n; } }
    }
    // while he gets up or steps aside, a foot that travels is lifted, not dragged
    const pace = dt && !Number.isNaN(f.was.x) ? Math.hypot(want.x - f.was.x, want.z - f.was.z) / dt : 0, high = (!loop || goes) && !busy && !f.on ? 0.05 * smooth((pace - 0.15) / 0.5) : 0; f.was.copy(want); f.air += (high - f.air) * (1 - Math.exp(-dt * (high > f.air ? (goes ? 22 : 40) : 16))); if (f.air > 0.002) want.y = Math.max(want.y, this.#rest * this.#size + f.air);
    want.y = Math.max(want.y, this.#rest * this.#size - 0.004); const move = A.copy(want).sub(real); if (move.lengthSq() < 1e-7 && !rolls) return; const to = spot(man.bone(`foot.${side}`), F).add(move);
    if (!rolls || !f.on) { this.#reach(man, LEGS[side], to); return; }
    // the heel comes up about the toes
    const ax = tips(to, want, spot(man.bone(LEGS[side][0]), B), new Vector3()), q = new Quaternion().setFromAxisAngle(ax, rolls); this.#reach(man, LEGS[side], to.sub(want).applyQuaternion(q).add(want));
    spin(man.bone(`foot.${side}`), q); man.bone(`foot.${side}`).updateMatrixWorld(true);
  }
  /** Turns an arm about the line from shoulder to hand until the elbow points along `to` */
  #elbow(man: Man, n: readonly [string, string, string], to: Vector3, g: number): void {
    const a = man.bone(n[0]), s = spot(a, new Vector3()), ax = spot(man.bone(n[2]), new Vector3()).sub(s).normalize(), e = spot(man.bone(n[1]), new Vector3()).sub(s); e.addScaledVector(ax, -e.dot(ax)); to.addScaledVector(ax, -to.dot(ax));
    if (e.lengthSq() < 1e-6 || to.lengthSq() < 1e-6) return;
    spin(a, q2.setFromAxisAngle(ax, g * Math.atan2(new Vector3().crossVectors(e, to).dot(ax), e.dot(to)))); a.updateMatrixWorld(true);
  }
  /** Bends an arm or a leg in its own plane until its end is at `to`; the hand or foot keeps its direction */
  #reach(man: Man, n: readonly [string, string, string], to: Vector3): void {
    const a = man.bone(n[0]), b = man.bone(n[1]), c = man.bone(n[2]), keep = way(c, q4), goal = D.copy(to); spot(a, A); spot(b, B); spot(c, C); const u = E.copy(B).sub(A), v = C.sub(B), l1 = u.length(), l2 = v.length(), d = clamp(goal.distanceTo(A), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.9995), now = u.angleTo(v), then = Math.acos(clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)), ax = B.copy(u).cross(v); if (ax.lengthSq() < 1e-7) ax.set(1, 0, 0).applyQuaternion(way(man.bones[0]!, q1)); ax.normalize();
    q2.setFromAxisAngle(ax, then - now); v.applyQuaternion(q2); spin(b, q2); u.add(v).normalize(); spin(a, q2.setFromUnitVectors(u, goal.sub(A).normalize())); a.updateMatrixWorld(true); c.quaternion.copy(way(c.parent as Bone, q1).invert().multiply(keep)); c.updateMatrixWorld(true);
  }
}
/** a step may be this much shorter or longer than it was recorded and go this far to the side (radians), how fast his hips come round for that and how fast his steps change, and how far a standing foot may be from where his step has it */
const FIT = { least: 0.5, most: 1.25, /** with the ball in front of it a foot goes less far */ ball: 1.05, by: 0.55, hips: 4.5, fast: 16, gap: 0.28, /** metres from the line he runs along */ beside: 0.01, /** how far over that line a standing foot may be, how fast a foot may still be when it is put down (metres a second of the movement), and how far his heel comes up over his toes (radians) */ over: 0.02, lands: 2.2, /** and how fast his step takes it on before it is let go */ leaves: 3, heel: 0.8 };
/** the line a foot tips over when its heel comes up towards the hip */
const tips = (ankle: Vector3, toe: Vector3, hip: Vector3, o: Vector3): Vector3 => { const x = hip.x - toe.x, z = hip.z - toe.z, l = Math.hypot(x, z) || 1; return ankle.y > toe.y - 1 ? o.set(z / l, 0, -x / l) : o.set(1, 0, 0); };
/** how far his heel has to come up (radians) for his leg to be long enough, with his toes where they are, or -1 if that is not enough */
function heel(ankle: Vector3, toe: Vector3, hip: Vector3, most: number): number {
  const ax = tips(ankle, toe, hip, new Vector3()), off = ankle.clone().sub(toe), v = new Vector3();
  for (let a = 0.04; a <= FIT.heel; a += 0.04) if (v.copy(off).applyAxisAngle(ax, a).add(toe).distanceTo(hip) <= most) return a;
  return -1;
}
/** how thick a leg is there, in metres, and how long before the ball comes he moves his foot, in seconds */
const LEG = { foot: 0.036, hits: 0.015, /* the recorded foot is at the leather, with its heel, its side or its toes */ kicks: -0.02, shin: 0.05 }, SEES = 0.16, /** how far at most, and how fast in metres a second */ MOST = 0.2, QUICK = 6;
/** a foul, in steps from the moment of the contact: when he begins to go for the leg itself, how long he is on it, and when he is back on his own way. `BODIES`: the backbones of two men who run into each other. */
const /** a man who comes round faster than this (radians a second) plants no foot, */ TURNS = 2.5, COMES = -1.6, STAYS = 0.4, LEAVES = 4, DECIDES = -0.9, /** hips to hips */ ROOM = 0.55, /** and the most a foul moves him */ MOVES = 1.35, BODIES = 0.36;
/** the point of this part of a leg that is nearest to the ball, and how far up that is. `by`: the ankle is moved so far, and the other end too unless it is the knee. */
function nearest(a: Vector3, b: Vector3, p: Vector3, out: Vector3, knees: boolean, by?: Vector3): number { const ax = a.x + (by?.x ?? 0), az = a.z + (by?.z ?? 0), dx = b.x + (knees ? 0 : (by?.x ?? 0)) - ax, dy = b.y - a.y, dz = b.z + (knees ? 0 : (by?.z ?? 0)) - az, u = clamp(((p.x - ax) * dx + (p.y - a.y) * dy + (p.z - az) * dz) / Math.max(1e-6, dx * dx + dy * dy + dz * dz), 0, 1); out.set(ax + dx * u, a.y + dy * u, az + dz * u); return u; }
/** how far from the middle of the ball it has to be, when it is this much higher or lower */
const room = (up: number, thick: number, size: number): number => Math.sqrt(Math.max(0, ((SIZES.ball + thick) * size) ** 2 - up * up));
/** the ball he takes stays on the side it comes from. If not, he lets it run past him. */
const stays = (s: Say, to: Vector3): boolean => { const ax = to.x - s.x, az = to.z - s.z, bx = s.ball.x - s.x, bz = s.ball.z - s.z, a = Math.hypot(ax, az), b = Math.hypot(bx, bz); return a > 0.25 * s.size && ax * bx + az * bz > 0.7 * a * b; };
/** How far a trick is, `t` steps after the match decided it: he is just turning past his man then */
const begun = (c: Clip, t: number): number => c.key! - 0.15 + t * 0.25;
/** metres a second in the recordings of what he does with the ball */
const PACES: Record<string, number> = { stepover: 2.2, sidestep: 3.5, stopgo: 2.2 };
const spin = (b: Bone, q: Quaternion): void => { way(b.parent as Bone, q1); b.quaternion.premultiply(q3.copy(q1).invert().multiply(q).multiply(q1)); };
const UPWARDS = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head'];
