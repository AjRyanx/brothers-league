/** People drawn from their look: portraits, full figures, and frames for the pitch. One look, one person, everywhere. */
import { contrast } from './colour.ts';
import type { Look } from './looks.ts';
import { type Kit, patternSvg } from './kits.ts';
import { avatar, body, drawOn, figure, type HarrowPerson, OUTFITS, PARTS, partSvg, pen, poseOf, type Pose as Places, PX, svgPen } from './harrow.js';

export type Clothes = Kit | 'tracksuit' | 'suit' | 'shirt' | 'jumper';
export type Mood = 'happy' | 'smile' | 'calm' | 'flat' | 'tense' | 'angry' | 'tired' | 'sad';
export interface Person { id: number; look: Look; age: number; g?: 'm' | 'f'; number?: number; name?: string; clothes?: Clothes; /** club colours, for a tracksuit */ colours?: readonly [string, string]; mood?: Mood; /** a goalkeeper's gloves */ gloves?: string }
const kitName = (k: Kit) => `kit ${Object.values(k).join('/')}`;
function outfit(p: Person): string {
  const c = p.clothes ?? 'tracksuit';
  if (typeof c === 'object') {
    const name = kitName(c);
    OUTFITS[name] ??= { n: 'Football kit', tag: 'sport', q: 0, neck: 'crew', sl: 'short', bot: 'shorts', bc: c.shorts, fix: c.shirt, trim: c.pattern === 'plain' || c.pattern === 'sleeves' ? c.collar : undefined, sock: c.sock, sleeve: c.sleeve, pat: patternSvg(c), numc: c.number, numb: ['plain', 'sleeves'].includes(c.pattern) ? undefined : c.number === c.second ? c.shirt : c.second };
    return name;
  }
  if (c !== 'tracksuit') {
    const shade = { suit: ['#232a36', '#3a3f4a', '#2c3a52', '#4a3f38'], shirt: ['#e8edf2', '#bcd0e4', '#dfe5df'], jumper: ['#3f5a4a', '#5a3344', '#33475c', '#6b5a3c'] }[c], tone = shade[p.id % shade.length]!, tie = c === 'suit' ? p.colours?.find((x) => contrast(x, '#ffffff') > 1.6) : undefined, own = `${c} ${tone}${tie ? ` ${tie}` : ''}`;
    OUTFITS[own] ??= { ...OUTFITS[c]!, fix: tone, ...(c === 'suit' && { bc: tone, tie }) };
    return own;
  }
  const [a, b] = p.colours ?? ['#3d4652', '#ffffff'], name = `track ${a}${b}`;
  OUTFITS[name] ??= { ...OUTFITS.track!, fix: a, bc: '#22262e', trim: b };
  return name;
}
const asHarrow = (p: Person): HarrowPerson => ({ id: p.id, g: p.g ?? 'm', age: p.age, mood: 60, wt: p.look.build, num: p.number, name: p.name, look: { ...p.look, nat: p.look.hair, top: 1, fit: outfit(p) } });
/** Head and shoulders. Made for 34, 44 and 96 pixels. */
export const portrait = (p: Person, size: number): string => avatar(asHarrow(p), size, p.mood ?? 'smile');
export const fullBody = (p: Person, height: number): string => figure(asHarrow(p), height, p.mood ?? 'smile');

/* ---- frames for the match ---- */
export const POSES = ['stand', 'walk', 'run', 'kick', 'header', 'tackle', 'slide', 'throw', 'dive', 'catch', 'celebrate', 'injured', 'shoot', 'knees', 'fist', 'plane', 'despair'] as const;
export type PoseName = (typeof POSES)[number];
/** One picture of the match sheet: a pose, how far through it from 0 to 1, and whether he is seen from behind */
export interface Frame { pose: PoseName; at: number; back: boolean }
type Spot = [number, number];
/** One key drawing of a movement: hips, ankles, hands, tilt of the upper body, lean of the whole body in radians, and how far it sinks */
interface Key { hip: Spot; a: [Spot, Spot]; h: [Spot, Spot]; rot?: number; lean?: number; sink?: number; /** arms at full stretch */ reach?: number }
const UP: Key = { hip: [32, 92], a: [[27.5, 139.5], [36.8, 138]], h: [[19.5, 88], [44.5, 87]] };
/** Movements that begin and end. The pictures between the key drawings are worked out from them. */
const KEYS: Partial<Record<PoseName, Key[]>> = {
  // a pass: a short swing with the inside of the foot
  kick: [{ hip: [32, 92], rot: 0.08, a: [[29, 139.5], [19, 128]], h: [[23, 80], [47, 76]] }, { hip: [32, 91.5], rot: 0.02, a: [[29, 139.5], [43, 136]], h: [[15, 78], [48, 80]] }, { hip: [32.5, 91.5], rot: -0.06, a: [[29, 139.5], [51, 128]], h: [[13, 76], [49, 82]] }, { ...UP, hip: [33, 92] }],
  // a shot: a long back-swing, arms wide, and the leg follows through high
  shoot: [{ hip: [31, 93], rot: 0.2, a: [[30, 139.5], [9, 116]], h: [[22, 66], [55, 68]] }, { hip: [32, 91.5], rot: 0.1, a: [[29, 139.5], [40, 136]], h: [[11, 70], [51, 74]] }, { hip: [33, 90.5], rot: -0.16, a: [[29, 139.5], [59, 112]], h: [[10, 66], [47, 80]] }, { hip: [34, 89], rot: -0.2, a: [[30, 137], [60, 104]], h: [[9, 68], [46, 82]] }, { hip: [34, 92], rot: 0.04, a: [[28, 139.5], [46, 134]], h: [[15, 82], [48, 82]] }],
  header: [{ hip: [32, 97], rot: 0.06, a: [[26, 139.5], [39, 138]], h: [[14, 92], [46, 94]] }, { hip: [32, 91], rot: -0.14, a: [[24, 132], [36, 138]], h: [[2, 66], [60, 62]] }, { hip: [32, 92], rot: 0.2, a: [[21, 130], [39, 137]], h: [[8, 84], [58, 78]] }, { hip: [32, 96], rot: 0.08, a: [[26, 139.5], [39, 138]], h: [[12, 82], [52, 80]] }],
  tackle: [{ hip: [30, 95], rot: 0.1, a: [[21, 139], [46, 137]], h: [[8, 80], [54, 78]] }, { hip: [28, 101], rot: 0.24, a: [[15, 138], [62, 137]], h: [[4, 84], [56, 82]] }],
  throw: [{ ...UP, rot: -0.16, h: [[18, 32], [30, 30]] }, { ...UP, rot: -0.06, h: [[25, 26], [41, 25]] }, { hip: [33, 92], rot: 0.14, a: [[24, 138.5], [39, 138.5]], h: [[47, 38], [55, 40]] }],
  slide: [{ hip: [32, 92], lean: -0.6, sink: 12, a: [[42, 134], [32, 139]], h: [[12, 78], [50, 70]] }, { hip: [32, 92], lean: -1.05, sink: 28, a: [[44, 130], [33, 139]], h: [[10, 74], [52, 68]] }, { hip: [32, 92], lean: -1.12, sink: 30, a: [[46, 128], [31, 138]], h: [[9, 78], [50, 64]] }],
  // drawn upright: the match view turns him towards the ball. See dive.ts for the times these belong to.
  dive: [
    { hip: [32, 92], sink: 12, a: [[24, 127], [41, 128]], h: [[14, 82], [54, 78]] },
    { hip: [32, 92], sink: 12, reach: 1.4, a: [[22, 129], [41, 121]], h: [[14, 34], [52, 30]] },
    { hip: [32, 92], sink: 12, reach: 1.8, a: [[21, 131], [38, 127]], h: [[17, 5], [48, 3]] },
    { hip: [32, 92], sink: 12, reach: 1.8, a: [[23, 130], [43, 121]], h: [[19, 5], [46, 3]] },
    { hip: [32, 92], sink: 12, reach: 1.8, a: [[24, 131], [48, 113]], h: [[22, 7], [43, 6]] },
    { hip: [32, 92], sink: 12, a: [[24, 127], [47, 113]], h: [[16, 66], [52, 64]] },
    { hip: [32, 92], sink: 12, a: [[24, 127], [41, 128]], h: [[14, 82], [54, 78]] },
  ],
  catch: [{ hip: [32, 97], rot: 0.08, a: [[23, 139.5], [42, 138.5]], h: [[44, 62], [51, 63]] }, { hip: [32, 94], rot: 0.05, a: [[25, 139.5], [40, 138.5]], h: [[29, 72], [41, 71]] }, { hip: [32, 93], rot: 0.08, a: [[26, 139.5], [39, 138.5]], h: [[30, 73], [42, 72]] }],
  injured: [{ hip: [28, 112], rot: 0.38, a: [[20, 140], [45, 139]], h: [[38, 118], [46, 122]] }, { hip: [28, 113], rot: 0.46, a: [[20, 140], [45, 139]], h: [[40, 121], [47, 124]] }],
  despair: [{ ...UP, rot: -0.04, h: [[21, 40], [43, 39]] }, { hip: [32, 97], rot: 0.12, a: [[25, 139.5], [39, 138.5]], h: [[22, 42], [44, 41]] }],
  // these go round and round until he has had enough
  celebrate: [{ hip: [32, 95], a: [[25, 139.5], [39, 138.5]], h: [[2, 44], [62, 42]] }, { hip: [32, 91], a: [[22, 132], [42, 130]], h: [[4, 24], [60, 22]] }, { hip: [32, 91], a: [[26, 134], [39, 136]], h: [[10, 20], [54, 18]] }],
  knees: [{ hip: [30, 120], rot: -0.14, a: [[13, 140], [17, 141]], h: [[-10, 74], [72, 72]] }, { hip: [30, 120], rot: -0.24, a: [[13, 140], [17, 141]], h: [[-8, 58], [68, 54]] }],
  fist: [{ hip: [32, 94], rot: 0.08, a: [[24, 139.5], [41, 138.5]], h: [[14, 84], [52, 74]] }, { hip: [32, 92], rot: -0.06, a: [[24, 139.5], [41, 138.5]], h: [[12, 82], [68, 30]] }],
};
/** seconds from the first key drawing to the last. The others repeat. */
export const LASTS: Partial<Record<PoseName, number>> = { kick: 0.42, shoot: 0.6, header: 0.55, tackle: 0.4, throw: 0.4, slide: 0.35, dive: 1.5, catch: 0.35, despair: 0.5 };
const steps = (n: number) => Array.from({ length: n }, (_, i) => i / n), pictures = (pose: PoseName, n: number, sides: readonly boolean[] = [false]): Frame[] => sides.flatMap((back) => (LASTS[pose] ? Array.from({ length: n }, (_, i) => i / (n - 1)) : steps(n)).map((at) => ({ pose, at, back }))), BOTH = [false, true];
export const FRAMES: readonly Frame[] = [
  ...pictures('stand', 1, BOTH), ...pictures('walk', 6, BOTH), ...pictures('run', 8, BOTH), ...pictures('kick', 4, BOTH), ...pictures('shoot', 5, BOTH), ...pictures('header', 3, BOTH), ...pictures('tackle', 2, BOTH), ...pictures('throw', 2, BOTH), ...pictures('celebrate', 3, BOTH), ...pictures('despair', 2, BOTH),
  ...pictures('slide', 3), ...pictures('dive', 7, BOTH), ...pictures('catch', 3), ...pictures('injured', 1), ...pictures('knees', 2), ...pictures('fist', 3), ...pictures('plane', 6),
];
/** where each pose's pictures are in the sheet, seen from the front and from behind */
const WHERE = new Map(POSES.map((pose) => { const own = FRAMES.map((f, i) => [f, i] as const).filter(([f]) => f.pose === pose), of = (back: boolean) => own.filter(([f]) => f.back === back).map(([, i]) => i), front = of(false), rear = of(true); return [pose, [front, rear.length ? rear : front] as const]; }));
export const frameFor = (pose: PoseName, step: number, back: boolean): number => { const own = WHERE.get(pose)![back ? 1 : 0]; return own[Math.floor((((step % 1) + 1) % 1) * own.length)]!; };
const between = (a: number, b: number, u: number) => a + (b - a) * u, spot = (a: Spot, b: Spot, u: number): Spot => [between(a[0], b[0], u), between(a[1], b[1], u)];
/** The drawing part of the way through a movement */
export function keyAt(f: Frame): Key | undefined {
  const keys = KEYS[f.pose];
  if (!keys) return undefined;
  const once = LASTS[f.pose] !== undefined, t = f.at * (once ? keys.length - 1 : keys.length), i = Math.min(Math.floor(t), keys.length - 1), a = keys[i]!, b = keys[once ? Math.min(i + 1, keys.length - 1) : (i + 1) % keys.length]!, u = t - i;
  return { hip: spot(a.hip, b.hip, u), a: [spot(a.a[0], b.a[0], u), spot(a.a[1], b.a[1], u)], h: [spot(a.h[0], b.h[0], u), spot(a.h[1], b.h[1], u)], rot: between(a.rot ?? 0, b.rot ?? 0, u), lean: between(a.lean ?? 0, b.lean ?? 0, u), sink: between(a.sink ?? 0, b.sink ?? 0, u), reach: between(a.reach ?? 1, b.reach ?? 1, u) };
}
/** Where the hips, hands and feet are. Standing, walking and running are Harrow Bay's; the football ones are new. */
export function placesFor(f: Frame, id: number): Places {
  const turn = 2 * Math.PI, o = { id, back: f.back };
  if (f.pose === 'stand') return poseOf('idle', (f.at * turn) / 1.8, o);
  if (f.pose === 'walk') return poseOf('walk', (f.at * turn) / 7.5, o);
  if (f.pose === 'run') return poseOf('run', (f.at * turn) / 11, o);
  if (f.pose === 'plane') return { ...poseOf('run', (f.at * turn) / 11, o), rot: 0.06, h: [[-14, 58 + 8 * Math.sin(f.at * turn)], [78, 56 - 8 * Math.sin(f.at * turn)]] };
  const k = keyAt(f)!;
  return { ...poseOf('idle', 0, { id: 3, back: f.back }), stiff: undefined, hip: k.hip, a: k.a, h: k.h, rot: k.rot!, reach: k.reach };
}
/** The turn of the whole body, for dives and slides */
const tip = (f: Frame): { lean: number; sink: number; /** keeps a lying man in the middle of his place */ across: number } | undefined => { const k = keyAt(f); return k?.lean || k?.sink ? { lean: k.lean!, sink: k.sink!, across: -18 * Math.sin(k.lean!) } : undefined; };
/** One frame as a picture on its own, for tests and still pictures */
export function frameSvg(p: Person, f: Frame): string {
  const h = asHarrow(p), D = svgPen();
  D.parts = partSvg(h);
  body(D, h, { ...placesFor(f, p.id), glove: p.gloves }, {});
  const l = tip(f), t = l ? ` transform="translate(${l.across} ${l.sink}) rotate(${(l.lean * 180) / Math.PI} 32 92)"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CELL.x} ${CELL.y} ${CELL.w} ${CELL.h}"><defs><linearGradient id="lsh"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#0c1028" stop-opacity="0"/><stop offset="1" stop-color="#0c1028" stop-opacity=".24"/></linearGradient></defs><g${t}>${D.s}</g></svg>`;
}
/** The box around a frame, in a figure's coordinates. The feet stand at (32, 143). A man lying down needs two places side by side. */
export const CELL = { x: -40, y: 4, w: 144, h: 146 };
/** how far the hips of a diving man are below the middle of his place */
export const DIVE_HIP = 92 + 12 - (CELL.y + CELL.h / 2);
const SLOT = 72, SLOTS = 14, WIDE = new Set<PoseName>(['celebrate', 'knees', 'plane']);
/** where every frame is in the match sheet, and how big the sheet is */
export const ATLAS = (() => { let i = 0; const at = FRAMES.map((f) => { const n = tip(f)?.lean || WIDE.has(f.pose) ? 2 : 1; if ((i % SLOTS) + n > SLOTS) i += SLOTS - (i % SLOTS); const p = { x: (i % SLOTS) * SLOT, y: Math.floor(i / SLOTS) * CELL.h, w: n * SLOT }; i += n; return p; }); return { at, w: SLOTS * SLOT, h: Math.ceil(i / SLOTS) * CELL.h }; })();
const SHEET = { w: 192, h: 142 };
/** The parts of a person as one picture. Limbs are drawn over it for each frame. */
export function sheetSvg(p: Person): string {
  const parts = partSvg(asHarrow(p));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET.w * PX}" height="${SHEET.h * PX}" viewBox="0 0 ${SHEET.w} ${SHEET.h}">${(Object.entries(PARTS) as [string, number[]][]).map(([k, [x, y, w, h, o]]) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 ${o} ${w} ${h}">${parts[k]}</svg>`).join('')}</svg>`;
}
/** What the match view needs from a canvas, so that this package needs no browser types */
export interface Canvas2D { save(): void; restore(): void; setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void; translate(x: number, y: number): void; rotate(a: number): void; scale(x: number, y: number): void }
/** Draws one frame with its cell's top left corner at (x, y), `k` pixels to a unit. `w` is the width of its place. */
export function drawFrame(c: Canvas2D, sheet: unknown, p: Person, f: Frame, x: number, y: number, k: number, w = CELL.w): void {
  const h = asHarrow(p), l = tip(f);
  c.save();
  c.setTransform(k, 0, 0, k, x - (32 - w / 2) * k, y - CELL.y * k);
  if (l) { c.translate(32 + l.across, 92 + l.sink); c.rotate(l.lean); c.translate(-32, -92); }
  drawOn(c);
  body(Object.assign(Object.create(pen) as object, { im: sheet }), h, { ...placesFor(f, p.id), glove: p.gloves }, {});
  drawOn(null);
  c.restore();
}
