/** Beside the pitch: advertising that changes, the big screen, and where substitutes, managers, stewards, photographers and ball boys are. They stay behind the lines, out of the way of the play. */
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { spilled } from './shade.ts';

export const inkOn = (c: string): string => { const { r, g, b } = new Color(c); return r * 0.21 + g * 0.72 + b * 0.07 > 0.3 ? '#1d2430' : '#ffffff'; };
/** Somebody beside the pitch. `turn`: 0 looks towards the south, as in the north stand. */
export interface Post { kind: 'bench' | 'boss' | 'photo' | 'ball' | 'steward'; x: number; y: number; z: number; turn: number; side: 0 | 1 }
/** where the two dugouts are, from the middle: the home team's is on the left of the picture */
export const DUGOUT = { x: 9, z: -39.75, half: 3.5, seats: 7 };
/** `hall`: how much of the far side is a real stand, from 0 to 4. A village ground has no photographers and one steward. */
export function posts(hall: number): Post[] {
  const all: Post[] = [], add = (kind: Post['kind'], x: number, z: number, turn: number, side: 0 | 1 = 0, y = 0) => all.push({ kind, x, y, z, turn, side }), E = -Math.PI / 2, W = Math.PI / 2;
  for (const side of [0, 1] as const) {
    const x = side ? DUGOUT.x : -DUGOUT.x;
    for (let i = 0; i < DUGOUT.seats; i++) add('bench', x + (i - (DUGOUT.seats - 1) / 2) * 0.88, DUGOUT.z, 0, side, 0.14);
    add('boss', x + (side ? -1.6 : 1.6), -36.15, side ? 0.15 : -0.15, side); add('boss', x + (side ? 1.3 : -1.3), -36.75, 0, side);
  }
  // photographers sit beside the goals, in front of the boards
  if (hall >= 2) for (const x of [-1, 1]) for (const z of hall >= 3 ? [-15.5, -13.8, -11.4, 11.2, 13, 14.6, 17.5] : [-13, 11.4, 13.4]) add('photo', x * 56.3, z, x > 0 ? E - z * 0.012 : W + z * 0.012);
  if (hall >= 1) for (const x of [-1, 1]) { for (const z of [-25, 25]) add('ball', x * 56.4, z, x > 0 ? E : W); add('ball', x * 30, -36.85, 0); add('ball', x * 24, 37.9, Math.PI); }
  // stewards look at the crowd, not at the match
  const some = hall >= 3 ? 1 : hall >= 2 ? 2 : 4;
  [-44, -33, -22, 22, 33, 44].forEach((x, i) => { if (i % some === 0) add('steward', x, -39.6, Math.PI); });
  for (const x of [-1, 1]) [-27, -17, 0, 17, 27].forEach((z, i) => { if (i % some === 0) add('steward', x * 58.4, z, x > 0 ? W : E); });
  return all;
}

const ROWS = 8, ROLL = 1.1, /** seconds one advertisement stays */ STAYS = 14;
/** where the picture stands after `t` seconds: whole numbers while it rests, in between while it rolls on */
export const rolled = (t: number): number => { const n = Math.floor(t / STAYS), u = Math.min(1, Math.max(0, (t - n * STAYS - (STAYS - ROLL)) / ROLL)); return n + u * u * (3 - 2 * u); };
export interface Ad { text: string; back: string; ink?: string; mark?: string }
/** All boards are one piece with one picture: eight advertisements, one above the other. Each board shows another one, and now and then all of them roll on. */
export class Boards {
  readonly mesh: Mesh; #map: CanvasTexture; #t = 0; #moves: boolean; #m: MeshLambertMaterial;
  /** `at`: from where to where each board goes, as seen from the pitch from left to right, in metres (x, z) */
  constructor(ads: readonly Ad[], at: readonly { from: readonly [number, number]; to: readonly [number, number]; cells: number }[], moves: boolean) {
    this.#moves = moves; const c = document.createElement('canvas'), W = (c.width = 1024), h = 88, x = c.getContext('2d')!; c.height = h * ROWS;
    for (let i = 0; i < ROWS; i++) {
      const a = ads[i % ads.length]!, y = i * h, ink = a.ink ?? inkOn(a.back); x.fillStyle = a.back; x.fillRect(0, y, W, h);
      if (a.mark) { x.fillStyle = a.mark; x.beginPath(); x.moveTo(0, y); x.lineTo(150, y); x.lineTo(96, y + h); x.lineTo(0, y + h); x.fill(); x.beginPath(); x.moveTo(W - 96, y); x.lineTo(W, y); x.lineTo(W, y + h); x.lineTo(W - 150, y + h); x.fill(); }
      x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 60px system-ui, sans-serif'; x.fillText(a.text.toUpperCase(), W / 2, y + h * 0.54, W * 0.68);
    }
    this.#map = new CanvasTexture(c); this.#map.colorSpace = SRGBColorSpace; this.#map.anisotropy = 8; this.#map.wrapT = RepeatWrapping;
    const p: number[] = [], n: number[] = [], uv: number[] = [], tri: number[] = []; let k = 0;
    for (const b of at) for (let i = 0; i < b.cells; i++, k++) {
      const q = (u: number, j: 0 | 1) => b.from[j] + (b.to[j] - b.from[j]) * u, [x0, z0, x1, z1] = [q(i / b.cells, 0), q(i / b.cells, 1), q((i + 1) / b.cells, 0), q((i + 1) / b.cells, 1)], long = Math.hypot(x1 - x0, z1 - z0), f = p.length / 3, low = 1 - ((k * 3) % ROWS + 0.96) / ROWS, top = low + 0.92 / ROWS;
      p.push(x0, 0.02, z0, x1, 0.02, z1, x1, 0.9, z1, x0, 0.9, z0); for (let j = 0; j < 4; j++) n.push(-(z1 - z0) / long, 0, (x1 - x0) / long); uv.push(0, low, 1, low, 1, top, 0, top); tri.push(f, f + 1, f + 2, f, f + 2, f + 3);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(n, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(tri);
    this.#m = spilled(new MeshLambertMaterial({ map: this.#map })); if (moves) this.#m.emissiveMap = this.#map; this.mesh = new Mesh(g, this.#m);
  }
  /** screens shine by themselves, a little more in the evening. Painted boards do not. */
  light(lamps: number): void { if (this.#moves) this.#m.emissive.setScalar(0.16 + 0.1 * lamps); }
  update(dt: number): void { if (!this.#moves) return; this.#t = (this.#t + dt) % (STAYS * ROWS); this.#map.offset.y = -rolled(this.#t) / ROWS; }
}

/** What stands on the big screen */
export interface Told { score: readonly [number, number]; minute: number; /** he has just scored */ goal?: { side: 0 | 1; name: string } | undefined }
export class BigScreen {
  readonly map: CanvasTexture; #x: CanvasRenderingContext2D; #teams: readonly [{ short: string; colour: string }, { short: string; colour: string }]; #key = '';
  constructor(teams: BigScreen['teams']) { this.#teams = teams; const c = document.createElement('canvas'); c.width = 768; c.height = 294; this.#x = c.getContext('2d')!; this.map = new CanvasTexture(c); this.map.colorSpace = SRGBColorSpace; this.map.anisotropy = 8; this.shows({ score: [0, 0], minute: 0 }); }
  get teams(): readonly [{ short: string; colour: string }, { short: string; colour: string }] { return this.#teams; }
  shows(t: Told): void {
    const key = JSON.stringify(t); if (key === this.#key) return; this.#key = key;
    const x = this.#x, W = 768, H = 294; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (t.goal) { const c = this.#teams[t.goal.side].colour, ink = inkOn(c); x.fillStyle = c; x.fillRect(0, 0, W, H); x.fillStyle = ink; x.font = '900 150px system-ui, sans-serif'; x.fillText('GOAL', W / 2, 112); x.font = '700 58px system-ui, sans-serif'; x.fillText(t.goal.name, W / 2, 232, W * 0.9); }
    else {
      x.fillStyle = '#0d1420'; x.fillRect(0, 0, W, H);
      this.#teams.forEach((team, i) => { const at = i ? W - 134 : 134; x.fillStyle = team.colour; x.fillRect(at - 104, 28, 208, 78); x.fillStyle = inkOn(team.colour); x.font = '800 60px system-ui, sans-serif'; x.fillText(team.short.toUpperCase(), at, 70, 190); x.fillStyle = '#ffffff'; x.font = '900 158px system-ui, sans-serif'; x.fillText(String(t.score[i]), at, 206); });
      x.fillStyle = '#8fa0b8'; x.fillRect(W / 2 - 26, 200, 52, 12); x.fillStyle = '#f2c94c'; x.font = '800 66px system-ui, sans-serif'; x.fillText(`${t.minute}'`, W / 2, 72);
    }
    this.map.needsUpdate = true;
  }
}
