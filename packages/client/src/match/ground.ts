/** The ground: pitch, four stands of their own size, corners, crowd, goals, boards, lights and the town around it */
import type { ClubView } from '@bl/server/protocol';
import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { Crowd } from './crowd.ts';
import { Net } from './net.ts';
import { Shapes } from './shapes.ts';
import { paint } from './sky.ts';
import type { Light } from './sun.ts';
import { buildStands, roofOf } from './stands.ts';

/** Harrow Bay's trees through the year: green, then red and gold in autumn, then bare */
const LEAF = ['#5f9a58', '#6aa552', '#4d8a5a', '#6d9c48', '#58904f', '#7aa750', '#8bb25a'], FALL = ['#d98a35', '#c65a33', '#e0b03f', '#b9472f', '#cf7a3a', '#e3c04a', '#c98a3a'];
const mix = (a: string, b: string, w: number) => `#${new Color(a).lerp(new Color(b), w).getHexString()}`;
const leaf = (k: number, m: number): string => (m === 8 ? mix(LEAF[k]!, FALL[k]!, 0.4) : m === 9 || m === 10 ? FALL[k]! : m === 3 || m === 4 ? mix(LEAF[k]!, '#a9d65c', 0.3) : m === 2 ? mix(LEAF[k]!, '#b7c766', 0.35) : LEAF[k]!);
/** the fields around the ground, by month: Harrow Bay's colours and how much of them */
const FIELDS: readonly ([string, number] | null)[] = [['#a8a678', 0.55], ['#a8a678', 0.5], ['#a3b56c', 0.3], ['#93c765', 0.2], ['#8fca66', 0.2], null, ['#b5b962', 0.22], ['#c2b662', 0.3], ['#b3ad5e', 0.3], ['#b79f57', 0.4], ['#a6935f', 0.5], ['#a8a678', 0.5]];
const lum = (c: Color) => c.r * 0.21 + c.g * 0.72 + c.b * 0.07;
export function pitch(): Mesh {
  const c = document.createElement('canvas'), k = 12, x = c.getContext('2d')!;
  c.width = 117 * k; c.height = 80 * k;
  x.fillStyle = '#3a7a45'; x.fillRect(0, 0, c.width, c.height);
  x.translate(6 * k, 6 * k); x.scale(k, k);
  for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? '#418650' : '#4a9159'; x.fillRect(i * 7.5, 0, 7.5, 68); }
  x.strokeStyle = '#f3f7f0'; x.fillStyle = '#f3f7f0'; x.lineWidth = 0.16;
  for (const [a, b, w, h] of [[0, 0, 105, 68], [0, 13.84, 16.5, 40.32], [88.5, 13.84, 16.5, 40.32], [0, 24.84, 5.5, 18.32], [99.5, 24.84, 5.5, 18.32]] as const) x.strokeRect(a, b, w, h);
  const ring = (cx: number, r: number, fill = false) => { x.beginPath(); x.arc(cx, 34, r, 0, Math.PI * 2); if (fill) x.fill(); else x.stroke(); };
  x.beginPath(); x.moveTo(52.5, 0); x.lineTo(52.5, 68); x.stroke();
  ring(52.5, 9.15); ring(52.5, 0.25, true); ring(11, 0.2, true); ring(94, 0.2, true);
  x.save(); x.beginPath(); x.rect(16.5, 0, 72, 68); x.clip(); ring(11, 9.15); ring(94, 9.15); x.restore();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  const m = new Mesh(new PlaneGeometry(117, 80), new MeshLambertMaterial({ map: t }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
export interface Ground { group: Group; crowd: Crowd; nets: Net[]; flags: { cloth: Mesh; side: 0 | 1; beat: number }[]; /** the ground at another hour */ light: (l: Light) => void; /** the camera sits above the south stand, so most of it is only there for replays */ south: (whole: boolean) => void }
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
const inkOn = (c: string): string => { const { r, g, b } = new Color(c); return r * 0.21 + g * 0.72 + b * 0.07 > 0.3 ? '#1d2430' : '#ffffff'; };
export function ground(club: ClubView, away: readonly [string, string], full: number, month = 7): Ground {
  const group = new Group(), home = club.colours, grey = new Color('#20262f'), seat = (w: number) => `#${new Color(home[0]).lerp(grey, w).getHexString()}`, crowd = new Crowd({ home, away, full }), flags: Ground['flags'] = [];
  const lit = new MeshLambertMaterial({ vertexColors: true }), bright = new MeshBasicMaterial({ vertexColors: true }), /** the town takes its light from the sky alone, so it darkens by itself */ outside = new MeshLambertMaterial({ vertexColors: true }), windows = new MeshBasicMaterial({ vertexColors: true, transparent: true }), grass = new MeshLambertMaterial(), tarmac = new MeshLambertMaterial();
  const mesh = (s: Shapes, m: MeshLambertMaterial | MeshBasicMaterial, to: Group) => { if (!s.empty) to.add(new Mesh(s.geometry(), m)); };
  /* the stands */
  const parts = new Map<number, { solid: Shapes; glow: Shapes; group: Group }>(), of = (k: number) => { let p = parts.get(k); if (!p) parts.set(k, (p = { solid: new Shapes(), glow: new Shapes(), group: new Group() })); return p; }, style = { seats: [seat(0.3), seat(0.42)] as [string, string], aisle: '#c9ced2' };
  const { seats, joined } = buildStands(club.stands, of, style);
  // what is left of the south stand while the camera is above it
  const low = buildStands([1, 1, 1, 1], () => of(8), style, (k) => k === 2).seats[2]!;
  seats[8] = low;
  seats.forEach((list, k) => { if (list?.length) of(k).group.add(crowd.add(k, list)); });
  // big grounds have their lights on the roof. They belong to the stand, so they go when it goes.
  if (club.stands[0] === 4) for (const [k, z] of [[0, -1], [2, 1]] as const) if (club.stands[k]! >= 3) { const { glow } = of(k), r = roofOf(club.stands[k]!); glow.place.identity(); for (let x = -45; x <= 45; x += 9) glow.box(5.4, 1.1, 0.3, '#fffbe8', x, r.y + 2.2, z * 43.4); }
  for (const p of parts.values()) { mesh(p.solid, lit, p.group); mesh(p.glow, bright, p.group); group.add(p.group); }
  const south = (whole: boolean) => { for (const [k, p] of parts) if (k === 8) p.group.visible = !whole; else if (SOUTH.has(k)) p.group.visible = whole; };
  south(false);
  /* everything that stands still */
  const solid = new Shapes(), glow = new Shapes(), town = new Shapes(), rooms = new Shapes();
  // four masts where the lights are not on the roof
  const top = roofOf(club.stands[0]);
  if (club.stands[0] < 4) for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const h = 19 + club.stands[0] * 4, X = x * (joined.some(Boolean) ? 88 : 66), Z = z * (joined.some(Boolean) ? 70 : 52);
    solid.box(0.7, h, 0.7, '#8b959d', X, h / 2, Z); solid.box(6.2, 4.2, 0.4, '#59636f', X, h + 1.6, Z + z * 0.4);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) glow.box(1.2, 1, 0.3, '#fffbe8', X - 2.25 + i * 1.5, h + 0.3 + j * 1.3, Z - z * 0.05);
  }
  for (const x of [-1, 1]) for (const [w, h, d, y, z] of [[0.14, 2.44, 0.14, 1.22, -3.66], [0.14, 2.44, 0.14, 1.22, 3.66], [0.14, 0.14, 7.46, 2.44, 0]] as const) solid.box(w, h, d, '#ffffff', x * 52.5, y, z);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { solid.box(0.05, 1.5, 0.05, '#f4f4f4', x * 52.5, 0.75, z * 34); solid.box(0.4, 0.28, 0.03, home[0], x * 52.5 + 0.22, 1.36, z * 34); }
  const boards = [home[0], '#f1ece0', '#1d3a6e', '#2d6b45'];
  for (const x of [-1, 1]) for (let i = 0; i < 8; i++) solid.box(0.2, 0.9, 7.9, boards[(i + 1) % 4]!, x * 57.4, 0.45, -28 + i * 8);
  solid.box(104, 0.9, 0.2, '#2a313b', 0, 0.45, -37.52);
  for (let i = 0; i < 13; i++) solid.box(7.9, 0.9, 0.2, boards[i % 4]!, -48 + i * 8, 0.45, 38.6);
  // two dugouts in front of the main stand
  for (const x of [-9, 9]) { solid.box(7, 0.15, 1.6, '#dfe5ea', x, 2.2, -39.6); solid.box(7, 2.1, 0.15, '#9fb4c4', x, 1.1, -40.4); solid.box(6.4, 0.5, 0.6, seat(0.2), x, 0.5, -39.8); for (const e of [-3.5, 3.5]) solid.box(0.12, 2.1, 1.5, '#9fb4c4', x + e, 1.1, -39.7); }
  // the town: a small club has houses and trees behind it, a big one has a city
  let n = 77 + club.id * 13;
  const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647, city = club.capacity > 32000, wall = ['#b98d70', '#c9b79c', '#a8a49c', '#9c6f58', '#d5cfc2'], tile = ['#7a4a3c', '#5b5f68', '#8a5c48', '#49505a'], dim = new Color('#6f8a5f'), far_ = (c: string) => `#${new Color(c).lerp(dim, 0.15).getHexString()}`;
  for (let i = 0; i < 190; i++) {
    const a = rnd() * Math.PI * 2, far = 1 + rnd() * 1.1, x = Math.cos(a) * 112 * far, z = Math.sin(a) * 98 * far;
    if (z > 40 && Math.abs(x) < 70) continue;
    if (rnd() < 0.42) { const h = 5 + rnd() * 6, k = Math.floor(rnd() * LEAF.length), bare = month === 11 || month < 2; town.box(0.6, bare ? h * 0.55 : 2, 0.6, far_('#6b4f3a'), x, bare ? h * 0.27 : 1, z); if (bare) { for (const s of [-1, 1]) town.box(0.25, h * 0.35, 0.25, far_('#6f5a4a'), x + s * h * 0.12, h * 0.42, z); } else town.tip(h * 0.7, h, h * 0.7, far_(leaf(k, month)), x, 1.4, z); continue; }
    const w = 7 + rnd() * 6, d = 7 + rnd() * 5, h = city ? 9 + rnd() * rnd() * 34 : 5 + rnd() * 3;
    town.box(w, h, d, far_(wall[Math.floor(rnd() * 5)]!), x, h / 2, z);
    if (h < 14) town.tip(w + 1, 3.4, d + 1, far_(tile[Math.floor(rnd() * 4)]!), x, h, z);
    for (let q = 0; q < Math.min(8, h / 3); q++) if (rnd() < 0.6) rooms.box(1, 1.2, d + 0.12, '#ffd98c', x + (rnd() - 0.5) * (w - 2), 2 + Math.floor(rnd() * (h / 3)) * 2.8, z);
  }
  mesh(solid, lit, group); mesh(glow, bright, group); mesh(town, outside, group); mesh(rooms, windows, group);
  const land = new Mesh(new PlaneGeometry(900, 900), grass); land.rotation.x = -Math.PI / 2; land.position.y = -0.1; group.add(land);
  // tarmac under the stands
  const yard = new Mesh(new PlaneGeometry(190, 150), tarmac); yard.rotation.x = -Math.PI / 2; yard.position.y = -0.05; group.add(yard);
  /* words */
  const say = (w: number, h: number, t: CanvasTexture, x: number, y: number, z: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshLambertMaterial({ map: t })); m.position.set(x, y, z); group.add(m); };
  const cell = (text: string, back: string) => ({ text, back, ink: inkOn(back), wide: 13 }), round = [cell(club.name, home[0]), cell(club.ground, '#f1ece0'), cell('Brothers League', '#1d3a6e'), cell(club.short, home[1])];
  say(104, 0.9, strip([...round, ...round], 0.9, 38), 0, 0.45, -37.4);
  if (club.stands[0] >= 2) say(40, 1.3, strip([{ text: club.ground, back: home[0], ink: inkOn(home[0]), wide: 40 }], 1.3, 40), 0, top.y + 0.7, -42 - (club.stands[0] === 2 ? 2.6 : 1.2) + 0.32);
  /* flags in both ends, and among the away fans */
  const wave = (x: number, y: number, z: number, side: 0 | 1, c: string) => { const cloth = new Mesh(new PlaneGeometry(2.6, 1.7).translate(1.3, 2, 0), new MeshLambertMaterial({ color: c, side: DoubleSide })); cloth.position.set(x, y, z); cloth.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(cloth); flags.push({ cloth, side, beat: rnd() * 9 }); };
  for (const [k, side, count] of [[3, 0, 7], [1, 0, 4], [1, 1, 4]] as const) { const list = seats[k]!.filter((s) => (k === 1 ? (side ? s.along > 14 : s.along < 5) : true)); for (let i = 0; i < count && list.length; i++) { const s = list[Math.floor(rnd() * list.length)]!; wave(s.x, s.y, s.z, side, (side ? away : home)[i % 2]!); } }
  const nets = ([-1, 1] as const).map((x) => { const net = new Net(x); group.add(net.mesh, net.frame); return net; });
  const off = new Color('#a9b6c0'), on = new Color('#ffffff'), stone = new Color(far_('#8a8f92'));
  const light = (l: Light) => {
    crowd.tint(paint(new Color(), l.crowd)); paint(outside.color, l.town); paint(grass.color, l.land); const f = FIELDS[month]; if (f) { const c = new Color(f[0]); grass.color.lerp(c.multiplyScalar(lum(grass.color) / lum(c)), f[1]); } tarmac.color.copy(stone).multiply(outside.color);
    bright.color.copy(off).lerp(on, Math.min(1, l.lamps * 4)); windows.opacity = Math.min(1, l.lamps * 1.8); windows.visible = l.lamps > 0;
  };
  return { group, crowd, nets, flags, south, light };
}
