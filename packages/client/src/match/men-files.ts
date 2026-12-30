/** Everything the 3D players are made of: bodies in three levels of detail, movements and pictures. It comes from the game itself, never from the internet. */
import { glovesOf, type Glove } from './gloves.ts';
import { boot } from './boot-shape.ts';
import { shoesOf, type Shoe } from './boots-real.ts';
import { BufferAttribute, BufferGeometry } from 'three';
import { INKS } from './ink.ts';
import { tailor } from './garments.ts';

export interface Touch { /** when he is at the ball, in seconds */ t: number; how: 'foot' | 'head' | 'hands' | 'hand' | 'fists' | 'body'; side: 'L' | 'R'; /** where the ball is then */ at: [number, number, number]; /** from his foot, head or hands to the ball */ off: [number, number, number]; /** which way the ball goes, against the way he looks */ dir: number }
/** A recorded movement. `q`: a turn for every bone in every picture, `x`: where his hips are. */
export interface Clip { n: number; fps: number; q: Float32Array; x: Float32Array; loop: boolean; speed: number; /** metres a second to his left */ across?: number; /** when each foot stands on the grass */ down: [string, string]; fist: number; touch?: Touch; /** only those of moves.json: when he can run on, in seconds, and whether he lies on the ground before that */ free?: [number, boolean]; /** he waits here until the match lets him go on */ hold?: number; /** how fast he comes, in metres a second */ pace?: number; /** how fast he goes on, and which way when he does (radians, to his left) */ goes?: number; out?: number; /** a way past an opponent: when and where he touches the ball (seconds, metres to his left and ahead of where he began), how far he turns, and when he is past */ ball?: [number, number, number][]; turn?: number; key?: number; /** running with the ball: when in these two steps he pushes it on, 0 to 1 */ push?: number }
/** the parts of one man */
export type Parts = Record<string, BufferGeometry>;
/** One thing that can be different about a man: which points of each part move, and how far */
export interface Axis { tall: number; heads?: Float32Array; parts: Record<string, { i: Uint16Array; d: Int16Array; s: number }> }
/** One base man, `parts` in three levels of detail (close up, normal, far away), and the ways in which others differ from him: see people.ts */
export interface Files { order: string[]; parent: number[]; /** the bones a movement turns */ driven: number[]; /** how high the hips are of the man who was recorded */ hip: number; heads: [number, number, number][]; tall: number; parts: Record<string, { levels: [BufferGeometry, BufferGeometry | undefined, BufferGeometry | undefined] }>; axes: Record<string, Axis>; /** the colour of each skin on the forehead */ tones: Record<string, [number, number, number]>; clips: Record<string, Clip>; /** more recordings of the same movement, by its name */ sets?: Record<string, string[]>; pictures: Record<string, HTMLImageElement>; /** tattoos of the arms, see ink.ts */ inks?: HTMLImageElement[]; /** real boots, see boots-real.ts */ shoes?: Shoe[]; /** real keeper gloves, see gloves.ts, and the pair of the keeper who is being made */ gloves?: Glove[]; glove?: Glove }

const KIND = { position: [Float32Array, 3, false], normal: [Int8Array, 4, true], uv: [Float32Array, 2, false], uv1: [Float32Array, 2, false], skinIndex: [Uint8Array, 4, false], skinWeight: [Uint8Array, 4, true], mask: [Uint8Array, 4, true] } as const;
type Where = [at: number, length: number];
const picture = async (name: string, folder = 'men'): Promise<HTMLImageElement> => {
  const r = await fetch(`/${folder}/${name}`), im = new Image();
  if (!r.ok) throw new Error(`${folder}/${name}: ${r.status}`);
  const url = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.png') ? 'image/png' : 'image/webp' }));
  im.src = url;
  try { await im.decode(); } finally { URL.revokeObjectURL(url); }
  return im;
};
const recordings = (all: Record<string, Omit<Clip, 'q' | 'x'> & { q: Where; x: Where }>, bin: ArrayBuffer): Record<string, Clip> => Object.fromEntries(Object.entries(all).map(([n, c]) => [n, { ...c, q: Float32Array.from(new Int16Array(bin, c.q[0], c.q[1]), (v) => v / 32767), x: new Float32Array(bin, c.x[0], c.x[1]) }]));
/** The second collection of movements, out of moves.json and moves.bin. One that was made for other bones is of no use. */
export function more<F extends Pick<Files, 'order' | 'driven' | 'clips'>>(f: F, j: any, bin: ArrayBuffer): F & Pick<Files, 'sets'> {
  if ((j.driven as string[]).join() !== f.driven.map((i) => f.order[i]).join()) return f;
  return { ...f, clips: { ...f.clips, ...recordings(j.clips, bin) }, sets: j.sets as Record<string, string[]> };
}
/** Bodies and movements out of men.json and men.bin */
export function unpack(j: any, bin: ArrayBuffer): Omit<Files, 'pictures'> {
  const order = j.order as string[];
  const parts = Object.fromEntries(Object.entries(j.parts as Record<string, Record<string, Where> & { levels: (Where | null)[] }>).map(([n, p]) => {
    const all = Object.entries(KIND).flatMap(([k, [A, size, norm]]) => (p[k] ? [[k, new BufferAttribute(new A(bin, p[k][0], p[k][1]), size, norm)] as const] : []));
    return [n, { levels: p.levels.map((w) => { if (!w) return undefined; const g = new BufferGeometry(); for (const [k, a] of all) { g.setAttribute(k, a); /* cloth.ts and boots.ts know a place on the clothes by where it is on the base man */ if (k === 'position' && (n === 'shirt' || n === 'shorts' || n === 'boots')) g.setAttribute('home', a); } return g.setIndex(new BufferAttribute(new Uint16Array(bin, w[0], w[1]), 1)); }) as Files['parts'][string]['levels'] }];
  }));
  const axes = Object.fromEntries(Object.entries(j.axes as Record<string, { tall: number; heads?: Where; parts: Record<string, { i: Where; d: Where; s: number }> }>).map(([n, a]) => [n, { tall: a.tall, ...(a.heads && { heads: new Float32Array(bin, ...a.heads) }), parts: Object.fromEntries(Object.entries(a.parts).map(([k, d]) => [k, { i: new Uint16Array(bin, ...d.i), d: new Int16Array(bin, ...d.d), s: d.s }])) }]));
  const clips = recordings(j.clips, bin);
  return boot(tailor({ order, parent: j.parent, driven: (j.driven as string[]).map((n) => order.indexOf(n)), hip: j.hip, heads: j.heads, tall: j.tall, parts, axes, tones: j.tones, clips }));
}
const fetched = async (n: string): Promise<Response> => { const r = await fetch(`/men/${n}`); if (!r.ok) throw new Error(`men/${n}: ${r.status}`); return r; };
/** Without them the men wear the painted boots of boots.ts */
async function shoes(): Promise<Shoe[] | undefined> {
  try {
    const [j, bin] = await Promise.all(['boots.json', 'boots.bin'].map((n) => fetch(`/boots/${n}`)));
    if (!j!.ok || !bin!.ok) throw new Error(`boots: ${j!.status} ${bin!.status}`);
    return await Promise.all(shoesOf(await j!.json(), await bin!.arrayBuffer()).map(async (s) => ({ ...s, picture: await picture(`${s.id}.jpg`, 'boots') })));
  } catch (e) { console.warn('the boots could not be loaded', e); return undefined; }
}
/** Without them the keepers wear plain ones */
async function gloves(): Promise<Glove[] | undefined> {
  try {
    const [j, bin] = await Promise.all(['gloves.json', 'gloves.bin'].map((n) => fetch(`/gloves/${n}`)));
    if (!j!.ok || !bin!.ok) throw new Error(`gloves: ${j!.status} ${bin!.status}`);
    return await Promise.all(glovesOf(await j!.json(), await bin!.arrayBuffer()).map(async (g) => ({ ...g, picture: await picture(`${g.id}.jpg`, 'gloves') })));
  } catch (e) { console.warn('the gloves could not be loaded', e); return undefined; }
}
/** Without them every arm is bare */
async function inks(): Promise<HTMLImageElement[] | undefined> {
  try { return await Promise.all(Array.from({ length: INKS }, (_, n) => picture(`${n}.jpg`, 'ink'))); } catch (e) { console.warn('the tattoos could not be loaded', e); return undefined; }
}
async function load(): Promise<Files> {
  const get = fetched, both = (n: string) => Promise.all([get(`${n}.json`).then((r) => r.json()), get(`${n}.bin`).then((r) => r.arrayBuffer())]), [[j, bin], moves] = await Promise.all([both('men'), both('moves')]);
  const pictures = Object.fromEntries(await Promise.all(Object.entries(j.pictures as Record<string, string>).map(async ([k, f]) => [k, await picture(f)] as const)));
  // the muscles and veins of arms and legs, laid out like the skins: see design/body-mod-concept/muscle.mjs
  return { ...more(unpack(j, bin), ...moves), pictures: { ...pictures, muscle: await picture('muscle.png') }, shoes: await shoes(), gloves: await gloves(), inks: await inks() };
}
let job: Promise<Files> | undefined;
/** Loads them once. If it goes wrong, the next match tries again. */
export const menFiles = (): Promise<Files> => (job ??= load().catch((e: unknown) => { job = undefined; throw e; }));

/** Under the arms of a jacket one point follows the arm and the next one the chest, and the seam between them sticks out when he folds his arms. There, every point takes a share from its neighbours. */
function eased(g: BufferGeometry, order: readonly string[]): void {
  const at = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), ix = g.index!.array, B = order.length, arm = order.map((n) => /^(shoulder|upperarm)/.test(n)), chest = order.map((n) => /^spine/.test(n)), ids = new Map<string, number>(), id: number[] = [], next: Set<number>[] = [];
  // points at the same place are one point
  for (let i = 0; i < at.count; i++) { const k = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 5000)).join(); let n = ids.get(k); if (n === undefined) { ids.set(k, (n = ids.size)); next.push(new Set()); } id.push(n); }
  for (let i = 0; i < ix.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) { const m = id[ix[i + a]!]!, n = id[ix[i + b]!]!; if (m !== n) { next[m]!.add(n); next[n]!.add(m); } }
  let w = new Float32Array(ids.size * B); const own = new Set<number>(); for (let i = 0; i < at.count; i++) { if (own.has(id[i]!)) continue; own.add(id[i]!); for (let c = 0; c < 4; c++) w[id[i]! * B + si.getComponent(i, c)]! += sw.getComponent(i, c); }
  const of = (n: number, l: boolean[]): number => { let s = 0; for (let b = 0; b < B; b++) if (l[b]) s += w[n * B + b]!; return s; };
  let near = new Set<number>(); next.forEach((l, n) => { const a = of(n, arm), c = of(n, chest); for (const m of l) if (Math.abs(a - of(m, arm)) > 0.35 && Math.abs(c - of(m, chest)) > 0.3) near.add(n); });
  for (let k = 0; k < 2; k++) near = new Set([...near].flatMap((n) => [n, ...next[n]!])); if (!near.size) return;
  for (let k = 0; k < 6; k++) { const o = w.slice(); for (const n of near) for (let b = 0; b < B; b++) { let s = 0; for (const m of next[n]!) s += w[m * B + b]!; o[n * B + b] = w[n * B + b]! * 0.4 + (0.6 * s) / next[n]!.size; } w = o; }
  for (let i = 0; i < at.count; i++) { if (!near.has(id[i]!)) continue; const top = order.map((_, b) => [b, w[id[i]! * B + b]!] as const).sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((s, t) => s + t[1], 0); top.forEach(([b, v], c) => { si.setComponent(i, c, b); sw.setComponent(i, c, v / all); }); }
}
/** The managers of the main menu, made out of the same men: a suit in place of the kit, and women. Only skin that can be seen is kept: head, neck and hands. */
export function suited(f: Files, j: any, bin: ArrayBuffer, pictures: Files['pictures']): Files {
  const more = unpack({ ...j, order: f.order, driven: [], clips: {} }, bin), g = f.parts.skin!.levels[0], si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array, at = g.getAttribute('position').array, bare = f.order.map((n) => /^(neck|head|wrist|finger)/.test(n)), seen = (i: number): boolean => { let s = 0; for (let c = 0; c < 4; c++) if (bare[si[i * 4 + c]!]) s += sw[i * 4 + c]!; return s > 60 || at[i * 3 + 1]! > 1.52; }, keep: number[] = [], old = g.index!.array;
  for (const n of ['suit', 'buttoned', 'top']) { const l = more.parts[n]?.levels; if (l) for (const g of new Set(l)) if (g) eased(g, f.order); }
  for (let i = 0; i < old.length; i += 3) if (seen(old[i]!) && seen(old[i + 1]!) && seen(old[i + 2]!)) keep.push(old[i]!, old[i + 1]!, old[i + 2]!);
  const skin = new BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) skin.setAttribute(k, a); skin.setIndex(keep);
  // the boots stay: a man who stands at full length needs feet
  const { shirt: _a, shorts: _b, socks: _c, ...parts } = f.parts, axes = { ...f.axes };
  for (const [n, a] of Object.entries(more.axes)) { const was = axes[n]; axes[n] = was ? { ...was, parts: { ...was.parts, ...a.parts } } : a; }
  return { ...f, parts: { ...parts, ...more.parts, skin: { levels: [skin, skin, skin] } }, axes, pictures: { ...f.pictures, ...pictures } };
}
let suits: Promise<Files> | undefined;
export const bossFiles = (): Promise<Files> => (suits ??= (async () => {
  const [f, j, bin] = await Promise.all([menFiles(), fetched('boss.json').then((r) => r.json()), fetched('boss.bin').then((r) => r.arrayBuffer())]);
  return suited(f, j, bin, Object.fromEntries(await Promise.all(Object.entries(j.pictures as Record<string, string>).map(async ([k, n]) => [k, await picture(n)] as const))));
})().catch((e: unknown) => { suits = undefined; throw e; }));

/** Which players this computer shows. It is kept here and not in the save: each computer has its own. */
export type Players = '3d' | 'drawn';
const lookers = new Set<() => void>();
export const playersSetting = {
  /** called when the choice changes: every face and figure on the screen follows */
  watch: (f: () => void): (() => void) => { lookers.add(f); return () => { lookers.delete(f); }; },
  get: (): Players => { try { return localStorage.getItem('bl.players') === 'drawn' ? 'drawn' : '3d'; } catch { return '3d'; } },
  set: (v: Players): void => { try { localStorage.setItem('bl.players', v); } catch { /* it then lasts until the page is closed */ } lookers.forEach((f) => f()); },
};
