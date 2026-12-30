/** The town around the ground: streets with houses, gardens, trees, lamps and parked cars. A big club plays among city blocks, some small ones beside a park. Nothing here moves. */
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { Shapes } from './shapes.ts';

/** Streets, in metres from the middle of the pitch: those that run east and west, and those that cross them */
export const STREETS = { along: [84, 132, 180, 228], across: [104, 168, 232], half: 3.4, /** with its pavements */ all: 5.6 };
export type Place = 'city' | 'suburb' | 'park';
/** Where nothing may stand: the club's own land, and the way the camera looks from the south */
export const kept = (x: number, z: number, by = 0): boolean => (Math.abs(x) < 98.5 + by && Math.abs(z) < 78.5 + by) || (z > 40 && z < 122 && Math.abs(x) < 78 + by);
const onStreet = (x: number, z: number, by: number): boolean => STREETS.along.some((s) => Math.abs(Math.abs(z) - s) < STREETS.all + by) || STREETS.across.some((s) => Math.abs(Math.abs(x) - s) < STREETS.all + by);
export interface Tree { x: number; z: number; tall: number; kind: 'round' | 'wide' | 'fir'; turn: number; k: number }
export interface House { x: number; z: number; /** which way its front looks */ front: 1 | -1; wide: number; deep: number; floors: number; block: boolean; wall: number; tile: number; /** joined to the next one */ row: boolean }
export interface Car { x: number; z: number; across: boolean; k: number }
export interface Plan { houses: House[]; trees: Tree[]; cars: Car[]; lamps: [number, number][] }
const EDGE = 262;
/** Who lives where. Pure sums. */
export function planOf(place: Place, seed: number): Plan {
  let n = 77 + seed * 13; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647, city = place === 'city', out: Plan = { houses: [], trees: [], cars: [], lamps: [] };
  const far = (x: number, z: number) => Math.hypot(x, z * 1.1) > EDGE, tree = (x: number, z: number, tall: number, fir = 0.1) => { if (!kept(x, z, 4) && !far(x, z)) { const q = rnd(); out.trees.push({ x, z, tall, kind: q < fir ? 'fir' : q < 0.6 ? 'round' : 'wide', turn: rnd() * 6.283, k: Math.floor(rnd() * 7) }); } };
  const green = new Map<string, boolean>(), isPark = (x: number, z: number) => { const key = `${STREETS.across.findIndex((s) => Math.abs(x) < s)}${x > 0}${STREETS.along.findIndex((s) => Math.abs(z) < s)}${z > 0}`; let v = green.get(key); if (v === undefined) green.set(key, (v = rnd() < (place === 'park' ? 0.62 : city ? 0.1 : 0.16))); return v; };
  for (const s of STREETS.along) for (const north of [-1, 1] as const) for (const side of [-1, 1] as const) {
    const street = s * north;
    for (let x = -EDGE; x < EDGE; ) {
      const block = city, joined = block ? 1 : rnd() < 0.35 ? 2 : rnd() < 0.6 ? 4 : 1, wall = Math.floor(rnd() * 7), tile = Math.floor(rnd() * 5), deep = block ? 12 + rnd() * 3 : 7.4 + rnd() * 1.4, floors = block ? 3 + Math.floor(rnd() * 3) + (Math.hypot(x, street) > 165 && rnd() < 0.35 ? 4 + Math.floor(rnd() * 8) : 0) : 2, z = street + side * (STREETS.all + (block ? 0.6 : 3.6) + deep / 2);
      for (let i = 0; i < joined; i++) {
        const wide = block ? 13 + rnd() * 9 : joined > 1 ? 5.6 : 8 + rnd() * 2.4, mid = x + wide / 2; x += wide;
        if (kept(mid, z, wide / 2 + 1) || far(mid, z) || isPark(mid, z) || STREETS.across.some((a) => Math.abs(Math.abs(mid) - a) < STREETS.all + wide / 2 + 0.5)) continue;
        out.houses.push({ x: mid, z, front: side === 1 ? -1 : 1, wide, deep, floors, block, wall, tile, row: i + 1 < joined });
        // a tree in the garden behind it
        if (!block && rnd() < 0.42) tree(mid + (rnd() - 0.5) * 4, z + side * (deep / 2 + 4 + rnd() * 2.5), 4 + rnd() * 4, 0.2);
      }
      x += block ? (rnd() < 0.3 ? 5 : 0.4) : 2.6 + rnd() * 2;
    }
    for (let x = -EDGE + 5; x < EDGE; x += 9) { const z = street + side * (STREETS.half + 1.5); if (STREETS.across.some((a) => Math.abs(Math.abs(x) - a) < STREETS.all + 2)) continue; if (rnd() < 0.4) tree(x, z, 6 + rnd() * 4, 0); if (!kept(x, street) && !far(x, z) && rnd() < 0.5) out.cars.push({ x: x + 4.5, z: street + side * (STREETS.half - 1.05), across: false, k: Math.floor(rnd() * 8) }); }
  }
  for (const s of STREETS.along) for (const north of [-1, 1]) for (let x = -EDGE + 14; x < EDGE; x += 28) if (!kept(x, s * north) && !far(x, s * north)) out.lamps.push([x, s * north + STREETS.half + 0.7]);
  for (const s of STREETS.across) for (const e of [-1, 1]) for (let z = -EDGE + 10; z < EDGE; z += 28) if (!far(s * e, z)) out.lamps.push([s * e + STREETS.half + 0.7, z]);
  // trees in the parks, and a few wherever there is room
  for (let i = 0; i < 900; i++) { const x = (rnd() - 0.5) * 2 * EDGE, z = (rnd() - 0.5) * 2 * EDGE; if (Math.abs(z) > 78 && !onStreet(x, z, 2) && isPark(x, z) && rnd() < 0.62) tree(x, z, 7 + rnd() * 7, 0.12); else if (Math.abs(z) < 78 && Math.abs(x) > 110 && !onStreet(x, z, 1.5) && rnd() < 0.5) tree(x, z, 6 + rnd() * 6); }
  // a match day: the car park is full
  for (const e of [-1, 1]) { for (let x = -90; x <= 90; x += 2.7) if (Math.abs(x) > 6 && (e < 0 || Math.abs(x) > 80) && rnd() < 0.86) out.cars.push({ x, z: e * 74.6, across: true, k: Math.floor(rnd() * 8) }); for (let z = -66; z <= 66; z += 2.7) if (Math.abs(z) > 6 && rnd() < 0.86) out.cars.push({ x: e * 94.6, z, across: false, k: Math.floor(rnd() * 8) }); }
  return out;
}
const WALLS = ['#a5644c', '#b98d70', '#d9cdb6', '#9c6f58', '#c9b79c', '#e2dccf', '#8f5a48'], BLOCKS = ['#a07460', '#b9b2a6', '#c9bca6', '#8d9299', '#a9a49b', '#8f6553', '#d3cdc1'], TILES = ['#7a4a3c', '#5b5f68', '#8a5c48', '#49505a', '#6b4438'], CARS = ['#e8eaec', '#1f2328', '#8d949c', '#7c1f22', '#23405f', '#c3c7cb', '#3a4148', '#2f5a48'], DOORS = ['#2f4a3a', '#7c2a2a', '#2c3e58', '#e6e3da', '#3a3230'], ROOMS = ['#ffd98c', '#ffe2ad', '#ffc870', '#ffd98c', '#cfe2ff'];
/** Leaves from a few round heaps, darker below and inside. One metre tall, on a trunk that begins at the ground. */
function crown(kind: Tree['kind'], fine = true): BufferGeometry {
  const at: number[] = [], out: number[] = [], shade: number[] = [], p = new Vector3(), n = new Vector3(), mid = new Vector3(0, 0.62, 0);
  const add = (g: BufferGeometry, at0: Vector3, size: Vector3, rough: number) => { const a = (g.index ? g.toNonIndexed() : g).getAttribute('position'); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); const j = 1 + rough * (Math.sin(p.x * 9.1 + at0.x * 40) * Math.sin(p.y * 8.3 + at0.y * 30) * Math.sin(p.z * 9.7 + at0.z * 50)); n.copy(p).normalize(); p.multiplyScalar(j).multiply(size).add(at0); at.push(p.x, p.y, p.z); n.lerp(p.clone().sub(mid).normalize(), 0.45).normalize(); out.push(n.x, n.y, n.z); const s = 0.6 + 0.4 * Math.min(1, Math.max(0, (p.y - 0.25) / 0.6)) + (j - 1) * 0.5; shade.push(s, s, s); } };
  if (kind === 'fir') for (let i = 0; i < 4; i++) add(new ConeGeometry(1, 1, 9), new Vector3(0, 0.3 + i * 0.185, 0), new Vector3(0.235 - i * 0.048, 0.36 - i * 0.02, 0.235 - i * 0.048), 0);
  else { const wide = kind === 'wide' ? 1.25 : 1, ball = new IcosahedronGeometry(1, fine ? 1 : 0); for (const [x, y, z, r] of [[0, 0.66, 0, 0.27], [0.17, 0.55, 0.06, 0.19], [-0.15, 0.56, 0.1, 0.2], [0.02, 0.52, -0.18, 0.19], [-0.05, 0.82, -0.03, 0.17]] as const) add(ball, new Vector3(x * wide, y, z * wide), new Vector3(r * wide, r * 0.92, r * wide), 0.3); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from(out), 3)); g.setAttribute('color', new BufferAttribute(Float32Array.from(shade), 3)); return g;
}
/** The same tree in winter: only its branches */
function bare(deep = 3): BufferGeometry {
  const s = new Shapes(), up = new Vector3(0, 1, 0); let n = 99; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  const grow = (from: Vector3, way: Vector3, long: number, thick: number, left: number) => {
    const to = from.clone().addScaledVector(way, long), q = new Quaternion().setFromUnitVectors(up, way), ring = (c: Vector3, r: number) => [0, 1, 2].map((i) => new Vector3(Math.cos(i * 2.094) * r, 0, Math.sin(i * 2.094) * r).applyQuaternion(q).add(c).toArray() as [number, number, number]), a = ring(from, thick), b = ring(to, thick * 0.55);
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; s.face([a[j]!, a[i]!, b[i]!, b[j]!], left ? '#ffffff' : '#d8d8d8'); }
    if (left) { const twigs = left === deep ? 4 : 3; for (let i = 0; i < twigs; i++) { const t = (i / twigs) * 6.283 + rnd(); grow(from.clone().addScaledVector(way, long * (0.62 + 0.38 * rnd())), way.clone().add(new Vector3(Math.cos(t), 0.25, Math.sin(t)).multiplyScalar(0.62 + 0.3 * rnd())).normalize(), long * (0.6 + 0.16 * rnd()), thick * 0.5, left - 1); } }
  };
  grow(new Vector3(), up.clone(), 0.36, 0.022, deep); return s.geometry();
}
export interface Look { month: number; /** 0 to 1 */ snow: number; leaf: (k: number, month: number) => string; far: (c: string) => string; white: (c: string) => string }
/** One side of the ground. The graphics card skips the sides that are behind the camera. */
export interface Side { /** what always stands there */ solid: Shapes; /** windows with somebody at home */ rooms: Shapes; /** what the lowest level leaves out */ small: Shapes }
export interface Town { sides: Side[]; trees: Mesh[]; lamps: number[] }
const sideOf = (x: number, z: number): number => (Math.abs(z) * 1.3 > Math.abs(x) ? (z < 0 ? 0 : 1) : x < 0 ? 2 : 3);
export function town(place: Place, seed: number, look: Look, m: MeshLambertMaterial): Town {
  const plan = planOf(place, seed), streets: Side = { solid: new Shapes(), rooms: new Shapes(), small: new Shapes() }, sides: Side[] = [0, 1, 2, 3].map(() => ({ solid: new Shapes(), rooms: new Shapes(), small: new Shapes() })), lamps: number[] = [], { far, white } = look, snow = look.snow > 0.1; let n = 7 + seed * 31; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  /* streets */
  const flat = (s: Shapes, x0: number, x1: number, z0: number, z1: number, y: number, c: string) => s.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], c), { half, all } = STREETS, road = snow ? white('#5a6067') : '#5a6067', path = snow ? white('#a3a7a8') : '#a3a7a8', L = 290;
  for (const s of STREETS.along) for (const e of [-1, 1]) { flat(streets.solid, -L, L, s * e - all, s * e + all, -0.07, path); flat(streets.solid, -L, L, s * e - half, s * e + half, -0.035, road); for (let x = -L; x < L; x += 9) flat(streets.small, x, x + 3.5, s * e - 0.08, s * e + 0.08, -0.01, '#d9dcdc'); }
  for (const s of STREETS.across) for (const e of [-1, 1]) { flat(streets.solid, s * e - all, s * e + all, -L, L, -0.062, path); flat(streets.solid, s * e - half, s * e + half, -L, L, -0.03, road); for (let z = -L; z < L; z += 9) flat(streets.small, s * e - 0.08, s * e + 0.08, z, z + 3.5, -0.01, '#d9dcdc'); }
  /* houses */
  const glass = far('#4b5a69'), frame = far('#eceae4');
  for (const h of plan.houses) {
    const w = h.wide / 2, d = h.deep / 2, floor = h.block ? 3.3 : 2.7, tall = h.floors * floor + (h.block ? 0.9 : 0.2), wall = far((h.block ? BLOCKS : WALLS)[h.wall]!), roof = far(TILES[h.tile]!), top = snow ? white(roof) : roof;
    const { solid, rooms, small } = sides[sideOf(h.x, h.z)]!; for (const s of [solid, rooms, small]) s.place.makeRotationY(h.front === 1 ? 0 : Math.PI).setPosition(h.x, 0, h.z);
    const pane = (x: number, y: number, wide: number, high: number, back: boolean) => { const o = d + 0.05, z = back ? -o : o, q = (k: number, e: number) => (back ? [[x + wide / 2 + e, y - e, z - k], [x - wide / 2 - e, y - e, z - k], [x - wide / 2 - e, y + high + e, z - k], [x + wide / 2 + e, y + high + e, z - k]] : [[x - wide / 2 - e, y - e, z + k], [x + wide / 2 + e, y - e, z + k], [x + wide / 2 + e, y + high + e, z + k], [x - wide / 2 - e, y + high + e, z + k]]) as [number, number, number][]; if (!h.block) small.face(q(0, 0.1), frame); solid.face(q(0.04, 0), glass); if (rnd() < (h.block ? 0.34 : 0.45)) rooms.face(q(0.1, 0), ROOMS[Math.floor(rnd() * 5)]!); };
    if (h.block) {
      solid.face([[-w, 0, d], [w, 0, d], [w, tall, d], [-w, tall, d]], wall); solid.face([[w, 0, -d], [-w, 0, -d], [-w, tall, -d], [w, tall, -d]], wall); solid.face([[-w, 0, -d], [-w, 0, d], [-w, tall, d], [-w, tall, -d]], wall); solid.face([[w, 0, d], [w, 0, -d], [w, tall, -d], [w, tall, d]], wall);
      solid.face([[-w, tall - 0.5, d], [w, tall - 0.5, d], [w, tall - 0.5, -d], [-w, tall - 0.5, -d]], snow ? white('#7d8388') : '#7d8388'); solid.box(h.wide + 0.4, 0.35, h.deep + 0.4, far('#d9d4c9'), 0, tall - 0.18, 0); if (snow) solid.box(h.wide + 0.2, 0.1, h.deep + 0.2, white('#8a8f92'), 0, tall + 0.05, 0);
      small.box(3, 2, 3, far('#8a8f94'), w * 0.4, tall + 1, -d * 0.3); small.box(1.4, 1.2, 1.4, far('#a5a9ac'), -w * 0.5, tall + 0.6, 0);
      const bays = Math.max(3, Math.round(h.wide / 3)), step = h.wide / bays, high = h.floors > 7;
      for (const back of [false, true]) for (let f = 0; f < h.floors; f++) if (f === 0 && !back) { for (let i = 0; i < 2; i++) pane((i - 0.5) * w, 0.5, w * 0.84, 2.1, false); small.box(h.wide - 0.6, 0.45, 0.3, far(CARS[(h.wall + h.tile) % 8]!), 0, 2.95, d + 0.15); } else for (let i = 0; i < bays; i++) pane((i + 0.5) * step - w, f * floor + 0.9, high ? step * 0.82 : 1.35, high ? 1.9 : 1.7, back);
      continue;
    }
    // walls, then the roof with its ridge along the street
    const ridge = tall + 2.6, over = 0.35;
    solid.face([[-w, 0, d], [w, 0, d], [w, tall, d], [-w, tall, d]], wall); solid.face([[w, 0, -d], [-w, 0, -d], [-w, tall, -d], [w, tall, -d]], wall);
    for (const e of [-1, 1]) { const a: [number, number, number] = [e * w, 0, -e * d], b: [number, number, number] = [e * w, 0, e * d], up = (p: typeof a): typeof a => [p[0], tall, p[2]]; solid.face([b, a, up(a), up(b)], wall); solid.face([up(b), up(a), [e * w, ridge, 0]], wall); }
    const eave = tall - (over * 2.6) / d, W = w + (h.row ? 0 : 0.25);
    solid.face([[-W, eave, d + over], [W, eave, d + over], [W, ridge, 0], [-W, ridge, 0]], top); solid.face([[W, eave, -d - over], [-W, eave, -d - over], [-W, ridge, 0], [W, ridge, 0]], top);
    solid.face([[W, eave - 0.18, d + over], [W, eave, d + over], [-W, eave, d + over], [-W, eave - 0.18, d + over]].reverse() as [number, number, number][], frame);
    solid.box(0.9, 1.7, 0.7, far('#94604c'), w - 0.7, ridge + 0.2, 0); small.box(0.24, 0.35, 0.24, far('#b9714f'), w - 0.85, ridge + 1.2, 0); small.box(0.24, 0.35, 0.24, far('#b9714f'), w - 0.5, ridge + 1.2, 0);
    const door = -w * 0.55; solid.face([[door - 0.5, 0, d + 0.06], [door + 0.5, 0, d + 0.06], [door + 0.5, 2.1, d + 0.06], [door - 0.5, 2.1, d + 0.06]], far(DOORS[Math.floor(rnd() * 5)]!));
    pane(w * 0.35, 0.8, Math.min(2.2, w * 0.75), 1.4, false); for (const back of [false, true]) for (const x of [-0.5, 0.45]) { pane(x * w, 3.5, 1.15, 1.25, back); if (back) pane(x * w, 0.9, 1.4, 1.25, back); }
    // a hedge or a low wall before the garden
    small.box(h.wide - 1.6, 0.9, 0.5, snow ? white(far('#4f7d48')) : h.tile % 2 ? far('#4f7d48') : wall, 0.7, 0.45, d + 3.3);
  }
  for (const e of sides) for (const s of [e.solid, e.rooms, e.small]) s.place.identity();
  /* lamps and cars */
  for (const [x, z] of plan.lamps) { const { small } = sides[sideOf(x, z)]!; small.box(0.14, 6, 0.14, '#59626b', x, 3, z); small.box(0.3, 0.12, 0.9, '#59626b', x, 6, z - 0.35); lamps.push(x, 5.9, z - 0.6); }
  for (const c of plan.cars) { const { small } = sides[sideOf(c.x, c.z)]!, paint = CARS[c.k]!, box = (l: number, t: number, w: number, colour: string, y: number, o = 0) => (c.across ? small.box(w, t, l, colour, c.x, y, c.z + o) : small.box(l, t, w, colour, c.x + o, y, c.z)); box(4, 0.3, 1.6, '#17191c', 0.18); box(4.3, 0.55, 1.8, paint, 0.6); box(2.3, 0.5, 1.58, '#2a323b', 1.1, 0.15); box(2.05, 0.07, 1.5, snow ? white(paint) : paint, 1.38, 0.15); }
  /* trees */
  const winter = look.month === 11 || look.month < 2, trees: Mesh[] = [], turn = new Quaternion(), up = new Vector3(0, 1, 0), size = new Vector3(), at = new Vector3(), M = new Matrix4(), colour = new Color();
  // near ones are round, far ones only look it
  for (const kind of ['round', 'wide', 'fir'] as const) for (const near of [true, false]) { const naked = winter && kind !== 'fir'; let shape: BufferGeometry | undefined; for (let side = 0; side < 4; side++) {
    const list = plan.trees.filter((t) => t.kind === kind && sideOf(t.x, t.z) === side && Math.hypot(t.x, t.z) < 150 === near); if (!list.length) continue;
    const { solid } = sides[side]!, o = new InstancedMesh((shape ??= naked ? bare(near ? 3 : 2) : crown(kind, near)), m, list.length);
    list.forEach((t, i) => { const g = naked && kind === 'wide' ? 1.2 : 1; o.setMatrixAt(i, M.compose(at.set(t.x, 0, t.z), turn.setFromAxisAngle(up, t.turn), size.set(t.tall * g * (0.9 + (t.k % 3) * 0.1), t.tall, t.tall * g))); const c = far(naked ? '#6f5a4a' : kind === 'fir' ? '#3f6b4a' : look.leaf(t.k, look.month)); o.setColorAt(i, colour.set(snow ? white(c) : c)); if (!naked) solid.box(t.tall * 0.035, t.tall * 0.5, t.tall * 0.035, far('#6b4f3a'), t.x, t.tall * 0.25, t.z); });
    o.computeBoundingSphere(); trees.push(o);
  } }
  return { sides: [streets, ...sides], trees, lamps };
}
