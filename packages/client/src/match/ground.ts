/** The ground: four stands of their own size, corners, crowd, goals, boards, lights and the town around it */
import type { ClubView } from '@bl/server/protocol';
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, PointsMaterial, SRGBColorSpace, InstancedMesh, Matrix4, type Object3D } from 'three';
import { type Climate, climateOf } from './climate.ts';
import { Crowd } from './crowd.ts';
import { Net } from './net.ts';
import { Shapes } from './shapes.ts';
import { paint } from './sky.ts';
import { dusk, spilled } from './shade.ts';
import { BigScreen, Boards, DUGOUT, inkOn, posts, type Told } from './side.ts';
import type { Light } from './sun.ts';
import { buildStands, roofOf } from './stands.ts';
import { town } from './town.ts';

/** Harrow Bay's trees through the year: green, then red and gold in autumn, then bare */
const LEAF = ['#5f9a58', '#6aa552', '#4d8a5a', '#6d9c48', '#58904f', '#7aa750', '#8bb25a'], FALL = ['#d98a35', '#c65a33', '#e0b03f', '#b9472f', '#cf7a3a', '#e3c04a', '#c98a3a'];
const mix = (a: string, b: string, w: number) => `#${new Color(a).lerp(new Color(b), w).getHexString()}`;
const leaf = (k: number, m: number): string => (m === 8 ? mix(LEAF[k]!, FALL[k]!, 0.4) : m === 9 || m === 10 ? FALL[k]! : m === 3 || m === 4 ? mix(LEAF[k]!, '#a9d65c', 0.3) : m === 2 ? mix(LEAF[k]!, '#b7c766', 0.35) : LEAF[k]!);
/** the fields around the ground, by month: Harrow Bay's colours and how much of them */
const FIELDS: readonly ([string, number] | null)[] = [['#a8a678', 0.55], ['#a8a678', 0.5], ['#a3b56c', 0.3], ['#93c765', 0.2], ['#8fca66', 0.2], null, ['#b5b962', 0.22], ['#c2b662', 0.3], ['#b3ad5e', 0.3], ['#b79f57', 0.4], ['#a6935f', 0.5], ['#a8a678', 0.5]];
const lum = (c: Color) => c.r * 0.21 + c.g * 0.72 + c.b * 0.07;
export interface Ground { group: Group; /** what throws the ground's big shadow */ casts: BufferGeometry[]; /** where its floodlights are */ beams: Points; crowd: Crowd; nets: Net[]; flags: { cloth: Group; side: 0 | 1; beat: number; wave: { value: number } }[]; /** the ground at another hour */ light: (l: Light) => void; /** the camera sits above the south stand, so most of it is only there for replays */ south: (whole: boolean) => void; /** with rails, steel and the shadows under those beside the pitch */ fine: (yes: boolean) => void; /** what the big screen says, where there is one */ tells: (t: Told) => void; update: (dt: number) => void }
/** The way out of the dressing rooms, in metres from the middle of the pitch. `gap`: half of the opening in the boards. */
export const TUNNEL = { half: 1.9, high: 2.55, front: -38.6, back: -48.4, gap: 2.6 };
const SOUTH = new Set([2, 5, 6]);
/** Words on a strip: club and ground names on the boards and the roof */
function strip(parts: readonly { text: string; back: string; ink: string; wide: number }[], tall: number, k: number): CanvasTexture {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, all = parts.reduce((a, p) => a + p.wide, 0);
  c.width = Math.round(all * k); c.height = Math.round(tall * k);
  let at = 0;
  for (const p of parts) {
    x.fillStyle = p.back; x.fillRect(at * k, 0, p.wide * k + 1, c.height);
    x.fillStyle = p.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${tall * k * 0.68}px system-ui, sans-serif`;
    x.fillText(p.text.toUpperCase(), (at + p.wide / 2) * k, c.height * 0.54, p.wide * k * 0.92);
    at += p.wide;
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function ground(club: ClubView, away: readonly [string, string], full: number, month = 7, sky: Climate = climateOf(undefined), guest = 'AWAY', /** the home side on the big screen: its name and the shirt it wears today */ host = { short: club.short, colour: club.colours[0] }): Ground {
  const group = new Group(), home = club.colours, grey = new Color('#20262f'), seat = (w: number) => `#${new Color(home[0]).lerp(grey, w).getHexString()}`, crowd = new Crowd({ home, away, full, coats: sky.coats, hoods: sky.hoods, umbrellas: sky.umbrellas, seats: club.id % 3 === 0 ? [seat(0.22), seat(0.55)] : club.id % 3 === 1 ? [seat(0.28), mix(home[1], '#20262f', 0.42)] : [seat(0.3), seat(0.42)] }), flags: Ground['flags'] = [];
  const casts: BufferGeometry[] = [], beamsAt: number[] = [], lit = spilled(new MeshLambertMaterial({ vertexColors: true })), bright = new MeshBasicMaterial({ vertexColors: true }), /** the town takes its light from the sky alone, so it darkens by itself */ outside = new MeshLambertMaterial({ vertexColors: true }), windows = new MeshBasicMaterial({ vertexColors: true, transparent: true }), grass = new MeshLambertMaterial(), tarmac = new MeshLambertMaterial();
  const mesh = (s: Shapes, m: MeshLambertMaterial | MeshBasicMaterial, to: Group) => { if (!s.empty) to.add(new Mesh(s.geometry(), m)); };
  /* snow lies on whatever looks up */
  const snow = sky.lying > 0.1, white = (c: string) => mix(c, '#f4f8fc', Math.min(1, sky.lying * 1.1));
  /* the stands */
  const parts = new Map<number, { solid: Shapes; glow: Shapes; fine: Shapes; group: Group }>(), of = (k: number) => { let p = parts.get(k); if (!p) parts.set(k, (p = { solid: new Shapes(), glow: new Shapes(), fine: new Shapes(), group: new Group() })); return p; };
  const roofs = [['#cdd4da', '#c2cad1'], ['#4e5660', '#434b54'], ['#c9c3b8', '#bab4a9'], [mix('#cdd4da', home[0], 0.16), mix('#c2cad1', home[0], 0.16)]] as const;
  const baseRoof = roofs[club.id % roofs.length]!, roof = snow ? ([white(baseRoof[0]), white(baseRoof[1])] as const) : baseRoof;
  const seatPair: [string, string] = club.id % 3 === 0 ? [seat(0.22), seat(0.55)] : club.id % 3 === 1 ? [seat(0.28), mix(home[1], '#20262f', 0.42)] : [seat(0.3), seat(0.42)];
  const fascia = club.id % 2 ? seat(0.2) : home[0], steel = club.id % 3 === 1 ? '#3e454e' : '#eef1f3', design = (club.id % 4) as 0 | 1 | 2 | 3;
  const style = { seats: seatPair, aisle: '#c9ced2', roof, fascia, steel, design };
  const { seats, joined } = buildStands(club.stands, of, style, undefined, /* the players come out of the main stand, between the dugouts */ { half: TUNNEL.half + 0.18, high: TUNNEL.high + 0.2 });
  // what is left of the south stand while the camera is above it
  const low = buildStands([1, 1, 1, 1], () => of(8), style, (k) => k === 2).seats[2]!;
  seats[8] = low;
  seats.forEach((list, k) => { if (list?.length) of(k).group.add(crowd.add(k, list)); });
  // big grounds have their lights on the roof, either along N/S or on corner gantries
  if (club.stands[0] === 4) {
    if (design === 2) {
      for (const [k, z] of [[0, -1], [2, 1]] as const) if (club.stands[k]! >= 3) { const { glow: gl, solid: sl } = of(k), r = roofOf(club.stands[k]!); gl.place.identity(); sl.place.identity(); for (const x of [-42, 42]) { sl.box(8.5, 3.2, 0.4, steel, x, r.y + 2.8, z * 43.6); gl.box(7.4, 2.2, 0.35, '#fffbe8', x, r.y + 2.8, z * 43.3); beamsAt.push(x, r.y + 2.8, z * 42.6); } }
    } else {
      for (const [k, z] of [[0, -1], [2, 1]] as const) if (club.stands[k]! >= 3) { const { glow } = of(k), r = roofOf(club.stands[k]!); glow.place.identity(); for (let x = -45; x <= 45; x += 9) { glow.box(5.4, 1.1, 0.3, '#fffbe8', x, r.y + 2.2, z * 43.4); beamsAt.push(x, r.y + 2.2, z * 42.7); } }
    }
  }
  const thin: Object3D[] = [];
  for (const [k, p] of parts) { mesh(p.solid, lit, p.group); if (k !== 8 && !p.solid.empty) casts.push((p.group.children.at(-1) as Mesh).geometry); mesh(p.glow, bright, p.group); if (!p.fine.empty) { mesh(p.fine, lit, p.group); thin.push(p.group.children.at(-1)!); } group.add(p.group); }
  const south = (whole: boolean) => { for (const [k, p] of parts) if (k === 8) p.group.visible = !whole; else if (SOUTH.has(k)) p.group.visible = whole; };
  south(false);
  /* everything that stands still */
  const solid = new Shapes(), glow = new Shapes();
  // four masts where the lights are not on the roof: classic box masts, slim twin-bank towers, or angled pylons
  const top = roofOf(club.stands[0]), mast = club.id % 3 === 0 ? '#8b959d' : club.id % 3 === 1 ? '#3e454e' : mix('#59636f', home[0], 0.25);
  if (club.stands[0] < 4) for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const h = (design === 1 ? 22 : 19) + club.stands[0] * 4, X = x * (joined.some(Boolean) ? 88 : 66), Z = z * (joined.some(Boolean) ? 70 : 52);
    solid.box(design === 2 ? 0.5 : 0.7, h, design === 2 ? 0.5 : 0.7, mast, X, h / 2, Z); beamsAt.push(X, h + 1.4, Z - z * 0.9);
    if (design === 2) {
      for (const s of [-1, 1]) { solid.box(3.2, 2.2, 0.4, '#47505c', X + s * 2.1, h + 1.1, Z + z * 0.4); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) glow.box(1.1, 0.85, 0.3, '#fffbe8', X + s * 2.1 - 0.65 + i * 1.3, h + 0.6 + j * 1, Z - z * 0.05); }
    } else {
      solid.box(6.2, 4.2, 0.4, '#59636f', X, h + 1.6, Z + z * 0.4);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) glow.box(1.2, 1, 0.3, '#fffbe8', X - 2.25 + i * 1.5, h + 0.3 + j * 1.3, Z - z * 0.05);
    }
  }
  // while they build at a stand: a crane behind its end, with its arm along the roof
  if (club.site !== undefined) {
    const long = club.site % 2 === 0, out = (club.site === 0 || club.site === 3 ? -1 : 1) * (long ? 68 : 84), at = (w: number, h: number, d: number, c: string, along: number, y: number) => (long ? solid.box(w, h, d, c, along, y, out) : solid.box(d, h, w, c, out, y, along)), yellow = '#e2a91f';
    at(1.5, 42, 1.5, yellow, 24, 21); at(46, 1.1, 1.1, yellow, 8, 42.6); at(4.5, 2.6, 2, '#6d737a', 29, 41.6); at(2, 2.2, 1.9, '#d7dde2', 24, 40.4); at(0.18, 15, 0.18, '#3a3f45', -6, 34.6); at(3.4, 1, 1.4, '#8b7a63', -6, 26.8);
  }
  let screen: BigScreen | undefined; const shining: MeshBasicMaterial[] = [];
  // scoreboard / big screen behind the west or east goal on some grounds
  if (club.id % 2 === 1) {
    const sx = club.id % 4 === 1 ? -1 : 1, lv = club.stands[sx < 0 ? 3 : 1]!, on = lv >= 2, sy = on ? roofOf(lv).y + 5.4 : 9, X = sx * (on ? 64 : 69);
    solid.box(0.5, 4.6, 11.2, '#252b34', X, sy, 0); for (const z of [-3.6, 3.6]) solid.box(0.35, on ? 4.4 : sy, 0.35, '#3b444f', X + sx * 0.35, on ? sy - 3.2 : sy / 2, z);
    screen = new BigScreen([host, { short: guest, colour: away[0] }]); const face = new Mesh(new PlaneGeometry(10.4, 4), new MeshBasicMaterial({ map: screen.map })); face.position.set(X - sx * 0.27, sy, 0); face.rotation.y = -sx * Math.PI / 2; group.add(face); shining.push(face.material as MeshBasicMaterial);
  }
  for (const x of [-1, 1]) for (const [w, h, d, y, z] of /* 7.32 by 2.44 metres between posts and under the bar, which are 12 cm thick */ [[0.12, 2.44, 0.12, 1.22, -3.72], [0.12, 2.44, 0.12, 1.22, 3.72], [0.12, 0.12, 7.56, 2.5, 0]] as const) solid.box(w, h, d, '#ffffff', x * 52.5, y, z);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { solid.box(0.05, 1.5, 0.05, '#f4f4f4', x * 52.5, 0.75, z * 34); solid.box(0.4, 0.28, 0.03, z < 0 ? home[0] : home[1], x * 52.5 + 0.22, 1.36, z * 34); }
  for (const x of [-1, 1]) for (let i = 0; i < 8; i++) solid.box(0.2, 0.9, 8, '#2a313b', x * 57.4, 0.45, -28 + i * 8);
  for (const x of [-1, 1]) solid.box(52 - TUNNEL.gap, 0.9, 0.2, '#2a313b', x * (26 + TUNNEL.gap / 2), 0.45, -37.52);
  {
    // The tunnel: inner clearance stays fixed for walkout.ts, while its outside architecture varies per club.
    const { half: w, high: h, front, back } = TUNNEL, long = front - back, parts = 7, each = long / parts, night = new Color('#07090c'), at = (c: string, k: number) => `#${new Color(c).lerp(night, Math.min(1, 0.3 + (k / (parts - 1)) * 0.66)).getHexString()}`, roof = snow ? white('#59636f') : '#59636f', trim = design === 1 ? '#3b424c' : '#eef1f3';
    for (let k = 0; k < parts; k++) {
      const z = front - (k + 0.5) * each;
      for (const x of [-1, 1]) { solid.box(0.04, 1.15, each, at(home[0], k), x * (w - 0.02), 0.575, z); solid.box(0.05, 0.1, each, at(home[1], k), x * (w - 0.025), 1.2, z); solid.box(0.04, h - 1.25, each, at('#c9ced4', k), x * (w - 0.02), 1.25 + (h - 1.25) / 2, z); }
      solid.box(w * 2, 0.04, each, at('#a9b0b8', k), 0, h - 0.02, z); solid.box(w * 2, 0.02, each, at('#3b424c', k), 0, 0.004, z);
      if (k < 5) for (const x of [-0.95, 0.95]) glow.box(0.16, 0.03, each * 0.62, `#${new Color('#fff6dc').lerp(night, k * 0.17).getHexString()}`, x, h - 0.05, z);
    }
    solid.box(w * 2, h, 0.1, '#07090c', 0, h / 2, back);
    // outside: 4 distinct tunnel portals (0: flat arch, 1: pitched gable, 2: ribbed concertina canopy, 3: brick/concrete pillars)
    const wallCol = design === 3 ? '#7c5646' : home[0], pillarW = design === 3 ? 0.55 : 0.34;
    for (const x of [-1, 1]) { solid.box(0.18, h, long, wallCol, x * (w + 0.09), h / 2, front - long / 2); solid.box(pillarW, h + 0.04, 0.44, trim, x * (w + pillarW / 2 - 0.04), h / 2, front + 0.02); }
    if (design === 1) {
      solid.box(w * 2 + 0.5, 0.18, long, roof, 0, h + 0.12, front - long / 2);
      solid.box(w * 1.25, 0.22, long, roof, 0, h + 0.3, front - long / 2);
      solid.box(w * 2 + 0.9, 0.62, 0.34, home[0], 0, h + 0.36, front + 0.05);
    } else if (design === 2) {
      for (let r = 0; r < 4; r++) solid.box(w * 2 + 0.44, 0.14, 0.7, r % 2 ? home[1] : home[0], 0, h + 0.16, front + 0.4 - r * 1.1);
      solid.box(w * 2 + 0.9, 0.72, 0.34, home[0], 0, h + 0.36, front + 0.05);
    } else {
      solid.box(w * 2 + 0.36, 0.2, long, roof, 0, h + 0.1, front - long / 2);
      solid.box(w * 2 + 0.9, 0.78, 0.34, home[0], 0, h + 0.36, front + 0.05);
      solid.box(w * 2 + 1, 0.08, 0.5, snow ? white(trim) : trim, 0, h + 0.79, front + 0.03);
    }
    // the mat they walk on, from the way out to the grass
    solid.box(w * 2 - 0.5, 0.02, -37.3 - front, design === 2 ? home[0] : '#343b45', 0, 0.004, (front - 37.3) / 2);
  }
  for (let i = 0; i < 13; i++) solid.box(8, 0.9, 0.2, '#2a313b', -48 + i * 8, 0.45, 38.6);
  // two dugouts in front of the main stand (varied roof/backing per club)
  const dugRoof = design === 2 ? home[0] : design === 3 ? '#59636f' : '#dfe5ea', dugBack = design === 3 ? '#7b838b' : '#9fb4c4', dugSeat = club.id % 2 ? seat(0.2) : home[1];
  for (const x of [-9, 9]) { solid.box(7, 0.15, 1.6, dugRoof, x, 2.2, -39.6); solid.box(7, 2.1, 0.15, dugBack, x, 1.1, -40.4); for (let i = 0; i < DUGOUT.seats; i++) { const X = x + (i - (DUGOUT.seats - 1) / 2) * 0.88; solid.box(0.56, 0.12, 0.5, dugSeat, X, 0.52, DUGOUT.z - 0.02); solid.box(0.56, 0.86, 0.12, dugSeat, X, 0.9, DUGOUT.z - 0.36, 0.05); } solid.box(7, 0.14, 1.5, '#454d57', x, 0.07, -39.65); for (const e of [-3.5, 3.5]) solid.box(0.12, 2.1, 1.5, dugBack, x + e, 1.1, -39.7); }
  /* the town: city blocks around a big club, streets with houses around the others, and a park beside some */
  let n = 77 + club.id * 13; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  const dim = new Color('#6f8a5f'), far_ = (c: string) => `#${new Color(c).lerp(dim, 0.12).getHexString()}`, around = town(club.capacity > 32000 ? 'city' : club.id % 3 === 0 ? 'park' : 'suburb', club.id, { month, snow: snow ? sky.lying : 0, leaf, far: far_, white }, outside);
  const land = new Mesh(new PlaneGeometry(900, 900), grass); land.rotation.x = -Math.PI / 2; land.position.y = -0.1; group.add(land);
  // tarmac under the stands
  const yard = new Mesh(new PlaneGeometry(197, 157), tarmac); yard.rotation.x = -Math.PI / 2; yard.position.y = -0.05; group.add(yard);
  /* words */
  const say = (w: number, h: number, t: CanvasTexture, x: number, y: number, z: number) => { const m = new Mesh(new PlaneGeometry(w, h), spilled(new MeshLambertMaterial({ map: t }))); m.position.set(x, y, z); group.add(m); };
  const place = club.name.split(' ')[0]!;
  const boards = new Boards([{ text: club.name, back: home[0], mark: home[1] }, { text: `${place} Bakery`, back: '#f1ece0', mark: '#c98a3a' }, { text: 'Brothers League', back: '#1d3a6e' }, { text: `${place} Motors`, back: '#20262f', mark: '#d8dde2' }, { text: club.ground, back: home[1], mark: home[0] }, { text: 'Respect the referee', back: '#f4f6f8', mark: '#2d6b45' }, { text: `${place} Building Supplies`, back: '#2d6b45' }, { text: 'Season tickets on sale', back: home[0] }],
    [{ from: [-52, -37.4], to: [-TUNNEL.gap, -37.4], cells: 4 }, { from: [TUNNEL.gap, -37.4], to: [52, -37.4], cells: 4 }, { from: [57.28, -32], to: [57.28, 32], cells: 5 }, { from: [-57.28, 32], to: [-57.28, -32], cells: 5 }, { from: [52, 38.48], to: [-52, 38.48], cells: 8 }], club.stands[0]! >= 1); group.add(boards.mesh);
  say(TUNNEL.half * 2 + 0.8, 0.6, strip([{ text: club.name, back: home[0], ink: inkOn(home[0]), wide: TUNNEL.half * 2 + 0.8 }], 0.6, 190), 0, TUNNEL.high + 0.36, TUNNEL.front + 0.23);
  if (club.stands[0] >= 2) say(40, 1.3, strip([{ text: club.ground, back: home[0], ink: inkOn(home[0]), wide: 40 }], 1.3, 40), 0, top.y + 0.7, -42 - (club.stands[0] === 2 ? 2.6 : 1.2) + 0.32);
  /* flags in both ends, and among the away fans */
  const wave = (x: number, y: number, z: number, side: 0 | 1, c: string) => {
    // a pole in his hands, and cloth in both colours that runs in waves away from it
    const cloth = new Group(), pair = side ? away : home, kind = flags.length % 4, ripple = { value: 0 }, p = document.createElement('canvas'), w = (p.width = 192), h = (p.height = 128), g = p.getContext('2d')!, other_ = c === pair[0] ? pair[1] : pair[0];
    g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = other_;
    if (kind === 0) g.fillRect(0, h / 3, w, h / 3); else if (kind === 1) { g.fillRect(w * 0.42, 0, w * 0.16, h); g.fillRect(0, h * 0.4, w, h * 0.2); } else if (kind === 2) { g.fillRect(w / 2, 0, w / 2, h / 2); g.fillRect(0, h / 2, w / 2, h / 2); } else { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 58px system-ui, sans-serif'; g.fillStyle = inkOn(c); g.fillText(side ? 'AWAY' : club.short, w / 2, h * 0.54, w * 0.86); }
    const map = new CanvasTexture(p); map.colorSpace = SRGBColorSpace; const m = new MeshLambertMaterial({ map, side: DoubleSide });
    m.onBeforeCompile = (s) => { s.uniforms.ripple = ripple; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float ripple; varying float vFold;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat far_ = position.x / 2.2, way = position.x * 3.6 - ripple * 2.4 + position.y * 0.8; transformed.z += sin(way) * 0.17 * far_; transformed.y -= far_ * far_ * 0.18; vFold = cos(way) * far_;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFold;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + 0.24 * vFold;'); };
    m.customProgramCacheKey = () => 'flag';
    const sheet = new Mesh(new PlaneGeometry(2.2, 1.45, 14, 4).translate(1.1, 2.75, 0), m), pole = new Mesh(new CylinderGeometry(0.018, 0.022, 2.6, 6).translate(0, 2.2, 0), new MeshLambertMaterial({ color: '#d8d2c2' }));
    cloth.add(sheet, pole); cloth.position.set(x, y, z); cloth.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(cloth); flags.push({ cloth, side, beat: rnd() * 9, wave: ripple });
  };
  for (const [k, side, count] of [[3, 0, 7], [1, 0, 4], [1, 1, 4]] as const) { const list = seats[k]!.filter((s) => (k === 1 ? (side ? s.along > 14 : s.along < 5) : true)); for (let i = 0; i < count && list.length; i++) { const s = list[Math.floor(rnd() * list.length)]!; wave(s.x, s.y, s.z, side, (side ? away : home)[i % 2]!); } }
  // what they have painted hangs on the wall in front of them
  const hang = (x: number, z: number, wide: number, text: string, back: string) => { const m = new Mesh(new PlaneGeometry(wide, 0.8), spilled(new MeshLambertMaterial({ map: strip([{ text, back, ink: inkOn(back), wide }], 0.8, 70) }))); m.position.set(x * 59.3, 1.06, z); m.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(m); };
  if (club.stands[3]! > 0) { hang(-1, -13, 9, `Pride of ${club.name.split(' ')[0]!}`, home[0]); hang(-1, 12, 7.5, `${club.ground} end`, inkOn(home[0]) === '#ffffff' ? '#f4f1ea' : home[1]); }
  if (club.stands[1]! > 0) { hang(1, -10, 8, `Always ${club.short}`, home[1]); hang(1, 21, 8, 'Here for the away days', away[0]); }
  /* who works beside the pitch */
  const works = posts(club.stands[0]!); group.add(crowd.beside(works));
  for (const p of works) if (p.kind === 'photo') { const c = Math.sin(p.turn), s = Math.cos(p.turn), at = (d: number) => [p.x + c * d, p.z + s * d] as const; for (const [d, w, h, y, colour] of [[0.05, 0.42, 0.42, 0.21, '#59636f'], [0.42, 0.2, 0.16, 1.08, '#14171c'], [0.6, 0.12, 0.12, 1.07, '#d8d6cf'], [0.74, 0.16, 0.16, 1.07, '#14171c'], [0.55, 0.03, 1, 0.5, '#14171c']] as const) { const [X, Z] = at(d); solid.box(w, h, w, colour, X, y, Z); } }
  // where the managers may stand
  for (const x of [-DUGOUT.x, DUGOUT.x]) { for (let i = -4.3; i <= 4.31; i += 0.86) solid.box(0.45, 0.012, 0.07, '#eef1ee', x + i, 0.004, -35.2); for (const e of [-4.5, 4.5]) for (let z = -37; z < -35.2; z += 0.6) solid.box(0.07, 0.012, 0.32, '#eef1ee', x + e, 0.004, z); }
  mesh(solid, lit, group); casts.push((group.children.at(-1) as Mesh).geometry); mesh(glow, bright, group); for (const s of around.sides) { mesh(s.solid, outside, group); mesh(s.rooms, windows, group); if (!s.small.empty) { mesh(s.small, outside, group); thin.push(group.children.at(-1)!); } } group.add(...around.trees);
  const nets = ([-1, 1] as const).map((x) => { const net = new Net(x); group.add(net.mesh, net.frame); return net; });
  /* the glare around a floodlight */
  const halo = document.createElement('canvas'); halo.width = halo.height = 128; { const x = halo.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, a] of [[0, 1], [0.08, 0.62], [0.2, 0.24], [0.45, 0.07], [1, 0]] as const) g.addColorStop(at, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const many = club.stands[0] === 4 && design !== 2, beams = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(beamsAt, 3)), new PointsMaterial({ map: new CanvasTexture(halo), color: '#fff6e0', size: (many ? 16 : 36) * (1 + sky.haze * 0.7 + sky.rain * 0.3), blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 })); beams.renderOrder = 5; group.add(beams);
  const streetlights = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(around.lamps, 3)), new PointsMaterial({ map: (beams.material as PointsMaterial).map, color: '#ffc98a', size: 13, blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); streetlights.renderOrder = 5; group.add(streetlights);
  // a soft shadow under everybody who stands or sits on the grass
  const under = new InstancedMesh(new PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(halo), color: '#000', transparent: true, depthWrite: false, opacity: 0.75 }), works.length); works.forEach((p, i) => under.setMatrixAt(i, new Matrix4().makeTranslation(p.x, p.y + 0.012, p.z))); under.computeBoundingSphere(); group.add(under); thin.push(under);
  const off = new Color('#a9b6c0'), on = new Color('#ffffff'), stone = new Color(far_('#8a8f92'));
  const light = (l: Light) => {
    crowd.tint(paint(new Color(), l.crowd).lerp(on, 0.7 * l.lamps)); paint(outside.color, l.town); paint(grass.color, l.land); const f = FIELDS[month]; if (f) { const c = new Color(f[0]); grass.color.lerp(c.multiplyScalar(lum(grass.color) / lum(c)), f[1]); } tarmac.color.copy(stone).multiply(outside.color); if (snow) { const c = new Color('#e9eff6').multiply(outside.color); grass.color.lerp(c, sky.lying * 0.95); tarmac.color.lerp(c, sky.lying * 0.6); }
    boards.light(l.lamps); for (const m of shining) m.color.setScalar(0.92 - 0.2 * l.lamps);
    bright.color.copy(off).lerp(on, Math.min(1, l.lamps * 4)); windows.opacity = Math.min(1, l.lamps * 1.8); windows.visible = l.lamps > 0; streetlights.visible = l.lamps > 0.05; (streetlights.material as PointsMaterial).opacity = Math.min(0.9, l.lamps * 1.4); dusk.value = l.lamps * Math.min(1, Math.max(0, 1.15 - l.power / 2.5)); beams.visible = l.lamps > 0.05; (beams.material as PointsMaterial).opacity = l.lamps * (0.35 + 0.65 * dusk.value) * (many ? 0.6 : 1);
  };
  // everything here can lie in the shadow of the stands
  group.traverse((o) => { if (o instanceof Mesh && o.material instanceof MeshLambertMaterial) o.receiveShadow = true; });
  return { group, casts, beams, crowd, nets, flags, south, light, fine: (yes) => { for (const o of thin) o.visible = yes; }, tells: (t) => screen?.shows(t), update: (dt) => boards.update(dt) };
}
