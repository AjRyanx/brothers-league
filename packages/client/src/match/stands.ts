/** What a stand looks like at each level, from a grass bank to three tiers. Plan: Club Depth Systems 2. Everything is built with its front at z = 0 and its back towards -z. */
import { Color, Matrix4 } from 'three';
import type { Shapes } from './shapes.ts';

/** a row is this deep, and seats are this far apart */
export const ROW = 0.95, SEAT = 0.68;
const ROOF = ['#cdd4da', '#c2cad1'] as const;
interface Tier { rows: number; /** height of the first row's floor */ y: number; /** how far back it begins */ back: number; rise: number }
interface Look { tiers: Tier[]; roof: 'none' | 'posts' | 'wide'; /** people stand here all the time */ terrace: boolean; boxes: boolean }
const LEVELS: readonly Look[] = [
  { tiers: [{ rows: 3, y: 0.25, back: 0.6, rise: 0.4 }], roof: 'none', terrace: true, boxes: false },
  { tiers: [{ rows: 7, y: 0.5, back: 0, rise: 0.42 }], roof: 'none', terrace: true, boxes: false },
  { tiers: [{ rows: 14, y: 0.55, back: 0, rise: 0.5 }], roof: 'posts', terrace: false, boxes: false },
  { tiers: [{ rows: 11, y: 0.55, back: 0, rise: 0.48 }, { rows: 10, y: 8.4, back: 8.6, rise: 0.62 }], roof: 'wide', terrace: false, boxes: false },
  { tiers: [{ rows: 11, y: 0.55, back: 0, rise: 0.48 }, { rows: 8, y: 9.6, back: 8.6, rise: 0.6 }, { rows: 9, y: 16.6, back: 14.4, rise: 0.7 }], roof: 'wide', terrace: false, boxes: true },
];
export interface Seat { x: number; y: number; z: number; turn: number; /** along the stand, 0 in the middle */ along: number; row: number; terrace: boolean; /** how much daylight gets here, 1 in the open */ shade: number }
export interface Style { seats: [string, string]; aisle: string; /** other colours for the roofs, when snow lies on them */ roof?: readonly [string, string]; fascia?: string; steel?: string; /** 0: flat cantilever, 1: pitched/gable, 2: barrel arch, 3: twin-post/truss */ design?: 0 | 1 | 2 | 3 }
const last = (l: Look) => l.tiers.at(-1)!, end = (t: Tier) => t.back + t.rows * ROW;
export const roofOf = (level: number): { y: number; depth: number } => { const l = LEVELS[level]!, t = last(l); return { y: t.y + t.rows * t.rise + 4.6, depth: end(t) + 1 }; };
/** The way through a stand, in its middle: half as wide as this, and so high. What is lower than that is left out there, and nobody sits there. */
export interface Hole { half: number; high: number }
/** One straight piece. `wide` gives its length so far from the front: the same everywhere for a stand, growing for a corner. Returns its seats. */
export function buildStand(level: number, wide: (back: number) => number, put: Matrix4, turn: number, solid: Shapes, glow: Shapes, style: Style, corner = false, bare = false, hole?: Hole, /** rails and steel: thin things, which a slow computer leaves out */ fine: Shapes = solid): Seat[] {
  const look = LEVELS[level]!, seats: Seat[] = [], e = put.elements;
  solid.place.copy(put); glow.place.copy(put); fine.place.copy(put);
  /** a long piece from the ground up to `y`, with the way through left open */
  const across = (w: number, y: number, h: number, d: number, colour: string, z: number, to: Shapes = solid) => {
    if (!hole || y - h >= hole.high) { to.box(w, h, d, colour, 0, y - h / 2, z); return; }
    const side = w / 2 - hole.half; for (const x of [-1, 1]) to.box(side, h, d, colour, x * (hole.half + side / 2), y - h / 2, z);
    if (y > hole.high) to.box(hole.half * 2, y - hole.high, d, colour, 0, (y + hole.high) / 2, z);
  };
  if (level === 0) { const w = wide(0); for (const [a, b] of hole ? [[-w / 2, -hole.half], [hole.half, w / 2]] as const : [[-w / 2, w / 2]] as const) solid.face([[a, 0, 0], [b, 0, 0], [b, 1.7, -4], [a, 1.7, -4]], '#4f8a4d'); across(w, 1.03, 0.06, 0.06, '#e8ecef', 0.4); for (let x = -w / 2; x <= w / 2; x += 3) if (!hole || Math.abs(x) > hole.half) solid.box(0.06, 1, 0.06, '#e8ecef', x, 0.5, 0.4); }
  else { across(wide(0), 0.955, 0.95, 0.12, '#dfe3e6', 0.5); if (!bare) across(wide(0), 1.12, 0.05, 0.05, '#8d969e', 0.5, fine); }
  /** it gets darker towards the back under a roof, and more so under the tier above */
  const dayAt = (k: number, i: number): number => { const t = look.tiers[k]!, over = look.tiers[k + 1]; if (look.roof === 'none' || bare) return 1; const u = i / t.rows; return over ? 1 - 0.2 * u - 0.34 * Math.min(1, Math.max(0, (t.back + i * ROW - over.back + 4) / 5)) : 1 - 0.42 * u ** 1.3; };
  const dimmed = (c: string, v: number): string => `#${new Color(c).multiplyScalar(v).getHexString()}`;
  for (const [k, t] of look.tiers.entries()) {
    if (k) { const w = wide(t.back); solid.box(w, 1.5, 0.3, style.seats[0], 0, t.y - 0.1, -t.back + 0.62); solid.box(w, 0.5, end(t) - t.back, '#5d6672', 0, t.y - 0.6, -(t.back + end(t)) / 2, t.rows * t.rise);
      // a rail along the edge, and steel that carries the tier
      for (const h of [0.86, 1.06]) fine.box(w, 0.045, 0.045, '#aeb6bd', 0, t.y + h, -t.back + 0.62); const n = Math.max(1, Math.round(w / 2.7)); for (let i = 0; i <= n; i++) fine.box(0.045, 0.42, 0.045, '#aeb6bd', -w / 2 + (i * w) / n, t.y + 0.85, -t.back + 0.62);
      if (!corner) for (let x = -w / 2 + 4; x <= w / 2; x += 9) fine.box(0.3, 0.7, end(t) - t.back - 1, '#4b545f', x, t.y - 1.15, -(t.back + end(t)) / 2, t.rows * t.rise); }
    for (let i = 0; i < t.rows; i++) {
      const back = t.back + i * ROW, w = wide(back), y = t.y + i * t.rise, high = k ? 0.8 : y, z = -back;
      if (level) across(w, y, high, ROW, look.terrace ? (i % 2 ? '#9aa1a6' : '#8b9298') : /* the seats stand on it: crowd.ts */ dimmed(i % 2 ? '#737a82' : '#7b828a', dayAt(k, i)), z);
      const open = !!hole && y < hole.high;
      const paths: number[] = [];
      if (!look.terrace) for (let x = -Math.floor(w / 2 / 13.5) * 13.5; x <= w / 2; x += 13.5) if (!corner && !(open && Math.abs(x) < hole.half)) { paths.push(x); solid.box(1, 0.06, ROW, dimmed(style.aisle, dayAt(k, i)), x, y + 0.02, z); if (i < t.rows - 1 && level) fine.box(1, t.rise / 2, 0.42, dimmed(i % 2 ? '#b3b9be' : '#a9b0b6', dayAt(k, i)), x, y + t.rise / 4, z - ROW / 2 + 0.21); }
      // the way out to the kiosks: a dark door in the middle of the lower tier, at every other stair
      const doors = level >= 2 && !k && !corner && !bare ? paths.filter((x) => Math.round(Math.abs(x) / 13.5) % 2 === 1) : [], [d0, d1] = [4, 7];
      if (i === d0) for (const x of doors) { const h = 2.15, deep = (d1 - d0) * ROW; solid.box(2.1, h, deep, '#0c0f14', x, y + h / 2, z - deep / 2 + ROW / 2); for (const s of [-1, 1]) solid.box(0.14, h + 0.35, deep + 0.1, dimmed('#9aa1a8', dayAt(k, i)), x + s * 1.12, y + (h + 0.35) / 2, z - deep / 2 + ROW / 2); solid.box(2.4, 0.16, deep + 0.1, dimmed('#9aa1a8', dayAt(k, i)), x, y + h + 0.08, z - deep / 2 + ROW / 2); glow.box(0.7, 0.2, 0.04, '#3fbf6a', x, y + h - 0.16, z + ROW / 2 + 0.03); }
      const n = Math.floor((w - 0.4) / SEAT);
      for (let j = 0; j < n; j++) {
        const x = (j - (n - 1) / 2) * SEAT;
        if (open && Math.abs(x) < hole.half + 0.45) continue;
        if (paths.some((p) => Math.abs(p - x) < 0.85) || (i >= d0 && i < d1 + 1 && doors.some((p) => Math.abs(p - x) < 1.6))) continue;
        seats.push({ x: e[0]! * x + e[8]! * z + e[12]!, y, z: e[2]! * x + e[10]! * z + e[14]!, turn, along: x, row: (k ? look.tiers.slice(0, k).reduce((a, b) => a + b.rows, 0) : 0) + i, terrace: look.terrace, shade: dayAt(k, i) });
      }
    }
    // terraces have rails to lean on, each row of them beside the gaps of the last
    if (look.terrace && level) for (let i = 1; i < t.rows; i += 2) { const w = wide(t.back + i * ROW), y = t.y + i * t.rise, z = -(t.back + i * ROW) + 0.42; for (let x = -w / 2 + 2 + (i % 4 === 1 ? 0 : 2.6); x < w / 2 - 2; x += 5.2) { if (hole && Math.abs(x) < hole.half + 1.6) continue; fine.box(2.8, 0.07, 0.07, '#cfd5da', x, y + 1.08, z); for (const s of [-1, 1]) fine.box(0.07, 1.1, 0.07, '#cfd5da', x + s * 1.2, y + 0.55, z); } }
    // the wall behind the lower tier, with glass boxes in the biggest stands
    const next = look.tiers[k + 1];
    if (next) { const y = t.y + t.rows * t.rise, h = next.y - y - 0.5, w = wide(end(t)); solid.box(w, h, 0.3, '#2c333c', 0, y + h / 2, -end(t)); if (look.boxes && k === 0) { const n = Math.max(2, Math.round(w / 4)), each = w / n; for (let i = 0; i < n; i++) glow.box(each - 0.5, 1.3, 0.1, ['#e8c78a', '#d9b377', '#8f7f68', '#e3bd80', '#6d6a68'][(i * 7 + (i >> 2)) % 5]!, -w / 2 + (i + 0.5) * each, y + h / 2 + 0.1, -end(t) + 0.3); } }
  }
  if (level === 0) return seats;
  const t = last(look), back = end(t), top = t.y + t.rows * t.rise, w = wide(back);
  if (look.roof === 'none' || bare) { solid.box(w, top + 1.2, 0.3, '#7b838b', 0, (top + 1.2) / 2, -back - 0.1); return seats; }
  const roof = roofOf(level), front = look.roof === 'posts' ? 2.6 : 1.2, depth = back - front + 0.8, at = -(front + depth / 2), design = style.design ?? 0;
  // up to the roof, or the sun would draw a bright ring on the pitch
  const wall = look.roof === 'wide' ? roof.y + 0.7 : roof.y - 0.6; solid.box(w, wall, 0.4, '#454d57', 0, wall / 2, -back - 0.6);
  // roof shape depends on stadium design: flat cantilever (0), pitched/gable (1), barrel arch (2), or stepped truss (3)
  const strips = design === 1 || design === 2 || corner ? 4 : 1;
  for (let i = 0; i < strips; i++) {
    // each strip begins as high as the one before it ends, or the sun shines through
    const d = depth / strips, near = front + i * d, high = (u: number) => (design === 2 ? Math.sin(u * Math.PI) * 2.1 : design === 1 ? (1 - Math.abs(u - 0.5) * 2) * 1.9 : -0.07 * depth * u);
    const from = high(i / strips), tilt = high((i + 1) / strips) - from, lift = from;
    solid.box(wide(near + d) + (corner ? 0 : 1), 0.42, d + 0.15, (style.roof ?? ROOF)[i % 2]!, 0, roof.y + 0.8 + lift, -(near + d / 2), tilt);
  }
  // steel under the roof: frames from the back wall to the edge, and beams along it
  const under = '#59636f', low = roof.y + 0.45, /* a flat roof falls towards the back, and the steel with it */ fall = design === 1 || design === 2 ? 0 : -0.07 * depth; if (!corner) for (let n = Math.max(2, Math.round(w / 9)), i = 0; i <= n; i++) {
    const x = -w / 2 + 0.6 + (i * (w - 1.2)) / n, tall = 1.15, bays = Math.max(4, Math.round(depth / 2.4)), each = depth / bays; fine.box(0.14, 0.16, depth, under, x, low - tall, at, fall); fine.box(0.14, 0.2, depth, under, x, low, at, fall);
    for (let b = 0; b < bays; b++) { const z = -(front + (b + 0.5) * each), down = (fall * b) / bays, more = fall / bays; fine.box(0.09, 0.1, each, under, x, low + down - (b % 2 ? tall : 0) - 0.02, z, (b % 2 ? tall : -tall) + more); if (b) fine.box(0.09, tall, 0.09, under, x, low + down - tall / 2, z + each / 2); }
  }
  for (const u of [0.12, 0.38, 0.64, 0.9]) fine.box(wide(front + depth * u), 0.12, 0.12, under, 0, low + 0.12 + fall * u, -(front + depth * u));
  // loudspeakers
  if (!corner) for (let x = -w / 2 + 9; x < w / 2 - 6; x += 18) fine.box(0.7, 0.5, 0.5, '#2b323b', x, low - 1.45, -front - 1.2);
  const fasciaY = roof.y + (design === 1 ? 0.4 : 0.7), steel = style.steel ?? '#eef1f3';
  solid.box(wide(front) + (corner ? 0.4 : 1), design === 3 ? 1.7 : 1.3, 0.25, style.fascia ?? style.seats[0], 0, fasciaY, -front + 0.15);
  if (look.roof === 'posts' || (design === 3 && !corner && level === 3)) {
    const step = (w - 2) / 6;
    for (let x = -w / 2 + 1; x <= w / 2; x += step) { const from = hole && Math.abs(x) < hole.half + 0.2 ? hole.high : 0; solid.box(0.28, roof.y - from, 0.28, steel, x, (roof.y + from) / 2, -back * 0.45); }
  }
  if (look.roof !== 'posts' && !corner) {
    const archTop = design === 2 ? 2.1 : design === 1 ? 1.9 : 0;
    for (let x = -w / 2 + 6; x <= w / 2 - 5; x += (w - 12) / 8) {
      solid.box(0.35, 0.35, depth, steel, x, roof.y + 1.5 + archTop * 0.5, at, design === 0 || design === 3 ? -depth * 0.07 : 0);
      solid.box(0.38, design === 3 ? 5.6 : 4, 0.38, steel, x, roof.y + (design === 3 ? 2.4 : 1.6), -back - 0.6);
    }
  }
  return seats;
}
export interface Stands { seats: Seat[][]; joined: boolean[] }
const CORNER = 6, HALF = 54, END = 36;
/** All four stands and the corners between them. Sides: 0 north, 1 east, 2 south, 3 west; corner k lies between side k and the next. `only` says which to build. */
export function buildStands(levels: readonly number[], shapes: (part: number) => { solid: Shapes; glow: Shapes; fine?: Shapes }, style: Style, only: (part: number) => boolean = () => true, /** the players' tunnel, in the north stand */ hole?: Hole): Stands {
  const seats: Seat[][] = [], joined = [0, 1, 2, 3].map((k) => levels[k]! >= 3 && levels[(k + 1) % 4]! >= 3), spin = (turn: number, x: number, z: number, out: number) => new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeTranslation(0, 0, -out));
  for (let k = 0; k < 4; k++) {
    const turn = (-k * Math.PI) / 2, long = k % 2 ? END * 2 : HALF * 2, small = levels[k]! < 2 && k % 2 === 0;
    if (only(k)) { const s = shapes(k); seats[k] = buildStand(levels[k]!, () => (small ? 74 : long), spin(turn, 0, 0, k % 2 ? HALF + CORNER : END + CORNER), turn, s.solid, s.glow, style, false, false, k ? undefined : hole, s.fine); }
    if (!joined[k] || !only(4 + k)) continue;
    const s = shapes(4 + k), parts = 4, angle = Math.PI / 2 / parts, level = Math.min(levels[k]!, levels[(k + 1) % 4]!), cx = k < 2 ? HALF : -HALF, cz = k === 0 || k === 3 ? -END : END;
    seats[4 + k] = Array.from({ length: parts }, (_, i) => { const t = turn - angle * (i + 0.5); return buildStand(level, (back) => 2 * (CORNER + back + ROW / 2) * Math.tan(angle / 2), spin(t, cx, cz, CORNER), t, s.solid, s.glow, style, true, false, undefined, s.fine); }).flat();
  }
  return { seats, joined };
}
