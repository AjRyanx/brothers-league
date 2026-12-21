/** What a stand looks like at each level, from a grass bank to three tiers. Plan: Club Depth Systems 2. Everything is built with its front at z = 0 and its back towards -z. */
import { Matrix4 } from 'three';
import type { Shapes } from './shapes.ts';

/** a row is this deep, and seats are this far apart */
export const ROW = 0.95, SEAT = 0.95;
interface Tier { rows: number; /** height of the first row's floor */ y: number; /** how far back it begins */ back: number; rise: number }
interface Look { tiers: Tier[]; roof: 'none' | 'posts' | 'wide'; /** people stand here all the time */ terrace: boolean; boxes: boolean }
const LEVELS: readonly Look[] = [
  { tiers: [{ rows: 3, y: 0.25, back: 0.6, rise: 0.4 }], roof: 'none', terrace: true, boxes: false },
  { tiers: [{ rows: 7, y: 0.5, back: 0, rise: 0.42 }], roof: 'none', terrace: true, boxes: false },
  { tiers: [{ rows: 14, y: 0.55, back: 0, rise: 0.5 }], roof: 'posts', terrace: false, boxes: false },
  { tiers: [{ rows: 11, y: 0.55, back: 0, rise: 0.48 }, { rows: 10, y: 8.4, back: 8.6, rise: 0.62 }], roof: 'wide', terrace: false, boxes: false },
  { tiers: [{ rows: 11, y: 0.55, back: 0, rise: 0.48 }, { rows: 8, y: 9.6, back: 8.6, rise: 0.6 }, { rows: 9, y: 16.6, back: 14.4, rise: 0.7 }], roof: 'wide', terrace: false, boxes: true },
];
export interface Seat { x: number; y: number; z: number; turn: number; /** along the stand, 0 in the middle */ along: number; row: number; terrace: boolean }
export interface Style { seats: [string, string]; aisle: string }
const last = (l: Look) => l.tiers.at(-1)!, end = (t: Tier) => t.back + t.rows * ROW;
export const roofOf = (level: number): { y: number; depth: number } => { const l = LEVELS[level]!, t = last(l); return { y: t.y + t.rows * t.rise + 4.6, depth: end(t) + 1 }; };
/** One straight piece. `wide` gives its length so far from the front: the same everywhere for a stand, growing for a corner. Returns its seats. */
export function buildStand(level: number, wide: (back: number) => number, put: Matrix4, turn: number, solid: Shapes, glow: Shapes, style: Style, corner = false, bare = false): Seat[] {
  const look = LEVELS[level]!, seats: Seat[] = [], e = put.elements;
  solid.place.copy(put); glow.place.copy(put);
  if (level === 0) { const w = wide(0); solid.face([[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, 1.7, -4], [-w / 2, 1.7, -4]], '#4f8a4d'); solid.box(w, 0.06, 0.06, '#e8ecef', 0, 1, 0.4); for (let x = -w / 2; x <= w / 2; x += 3) solid.box(0.06, 1, 0.06, '#e8ecef', x, 0.5, 0.4); }
  else solid.box(wide(0), 0.95, 0.12, '#dfe3e6', 0, 0.48, 0.5);
  for (const [k, t] of look.tiers.entries()) {
    if (k) { const w = wide(t.back); solid.box(w, 1.5, 0.3, style.seats[0], 0, t.y - 0.1, -t.back + 0.62); solid.box(w, 0.5, end(t) - t.back, '#5d6672', 0, t.y - 0.6, -(t.back + end(t)) / 2, t.rows * t.rise); }
    for (let i = 0; i < t.rows; i++) {
      const back = t.back + i * ROW, w = wide(back), y = t.y + i * t.rise, high = k ? 0.8 : y, z = -back;
      if (level) solid.box(w, high, ROW, look.terrace ? (i % 2 ? '#9aa1a6' : '#8b9298') : style.seats[i % 2]!, 0, y - high / 2, z);
      const paths: number[] = [];
      if (!look.terrace) for (let x = -Math.floor(w / 2 / 13.5) * 13.5; x <= w / 2; x += 13.5) if (!corner) { paths.push(x); solid.box(1, 0.06, ROW, style.aisle, x, y + 0.02, z); }
      const n = Math.floor((w - 0.4) / SEAT);
      for (let j = 0; j < n; j++) {
        const x = (j - (n - 1) / 2) * SEAT;
        if (paths.some((p) => Math.abs(p - x) < 0.85)) continue;
        seats.push({ x: e[0]! * x + e[8]! * z + e[12]!, y: y + (level ? 0 : 0.35), z: e[2]! * x + e[10]! * z + e[14]!, turn, along: x, row: (k ? look.tiers.slice(0, k).reduce((a, b) => a + b.rows, 0) : 0) + i, terrace: look.terrace });
      }
    }
    // the wall behind the lower tier, with glass boxes in the biggest stands
    const next = look.tiers[k + 1];
    if (next) { const y = t.y + t.rows * t.rise, h = next.y - y - 0.5, w = wide(end(t)); solid.box(w, h, 0.3, '#3b434e', 0, y + h / 2, -end(t)); if (look.boxes && k === 0) { const n = Math.max(2, Math.round(w / 4)), each = w / n; for (let i = 0; i < n; i++) glow.box(each - 0.5, 1.3, 0.1, ['#e8c78a', '#d9b377', '#8f7f68', '#e3bd80', '#6d6a68'][(i * 7 + (i >> 2)) % 5]!, -w / 2 + (i + 0.5) * each, y + h / 2 + 0.1, -end(t) + 0.3); } }
  }
  if (level === 0) return seats;
  const t = last(look), back = end(t), top = t.y + t.rows * t.rise, w = wide(back);
  if (look.roof === 'none' || bare) { solid.box(w, top + 1.2, 0.3, '#7b838b', 0, (top + 1.2) / 2, -back - 0.1); return seats; }
  const roof = roofOf(level), front = look.roof === 'posts' ? 2.6 : 1.2, depth = back - front + 0.8, at = -(front + depth / 2);
  solid.box(w, roof.y - 0.6, 0.4, '#59636f', 0, (roof.y - 0.6) / 2, -back - 0.6);
  // a wide roof is shorter at the front of a corner, so it is laid in strips
  const strips = corner ? 4 : 1;
  for (let i = 0; i < strips; i++) { const d = depth / strips, near = front + i * d, lift = (near - front) * -0.07; solid.box(wide(near + d) + (corner ? 0 : 1), 0.4, d, i % 2 ? '#c2cad1' : '#cdd4da', 0, roof.y + 0.8 + lift, -(near + d / 2), -d * 0.07); }
  solid.box(wide(front) + (corner ? 0.4 : 1), 1.3, 0.25, style.seats[0], 0, roof.y + 0.7, -front + 0.15);
  if (look.roof === 'posts') for (let x = -w / 2 + 1; x <= w / 2; x += (w - 2) / 6) solid.box(0.28, roof.y, 0.28, '#e6eaed', x, roof.y / 2, -back * 0.45);
  else if (!corner) for (let x = -w / 2 + 6; x <= w / 2 - 5; x += (w - 12) / 8) { solid.box(0.35, 0.35, depth, '#eef1f3', x, roof.y + 1.5, at, -depth * 0.07); solid.box(0.35, 4, 0.35, '#eef1f3', x, roof.y + 1.6, -back - 0.6); }
  return seats;
}
export interface Stands { seats: Seat[][]; joined: boolean[] }
const CORNER = 6, HALF = 54, END = 36;
/** All four stands and the corners between them. Sides: 0 north, 1 east, 2 south, 3 west; corner k lies between side k and the next. `only` says which to build. */
export function buildStands(levels: readonly number[], shapes: (part: number) => { solid: Shapes; glow: Shapes }, style: Style, only: (part: number) => boolean = () => true): Stands {
  const seats: Seat[][] = [], joined = [0, 1, 2, 3].map((k) => levels[k]! >= 3 && levels[(k + 1) % 4]! >= 3), spin = (turn: number, x: number, z: number, out: number) => new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeTranslation(0, 0, -out));
  for (let k = 0; k < 4; k++) {
    const turn = (-k * Math.PI) / 2, long = k % 2 ? END * 2 : HALF * 2, small = levels[k]! < 2 && k % 2 === 0;
    if (only(k)) { const s = shapes(k); seats[k] = buildStand(levels[k]!, () => (small ? 74 : long), spin(turn, 0, 0, k % 2 ? HALF + CORNER : END + CORNER), turn, s.solid, s.glow, style); }
    if (!joined[k] || !only(4 + k)) continue;
    const s = shapes(4 + k), parts = 4, angle = Math.PI / 2 / parts, level = Math.min(levels[k]!, levels[(k + 1) % 4]!), cx = k < 2 ? HALF : -HALF, cz = k === 0 || k === 3 ? -END : END;
    seats[4 + k] = Array.from({ length: parts }, (_, i) => { const t = turn - angle * (i + 0.5); return buildStand(level, (back) => 2 * (CORNER + back + ROW / 2) * Math.tan(angle / 2), spin(t, cx, cz, CORNER), t, s.solid, s.glow, style, true); }).flat();
  }
  return { seats, joined };
}
