/** How the two players on Home move: the pre-match warm-up and waiting of PES ("GP Prematch Animations 2026"), put onto our men by animx/preview-source/prematch.mjs. */
import type { Man } from './man.ts';

export type Side = 'home' | 'away';
/** `q`: a turn for every driven bone in every picture, `x`: where his hips are */
interface Take { n: number; x: Float32Array; q: Int16Array }
export interface Warmup { fps: number; driven: string[]; takes: Record<string, Take> }
let job: Promise<Warmup> | undefined;
const get = async (n: string): Promise<Response> => { const r = await fetch(`/men/${n}`); if (!r.ok) throw new Error(`men/${n}: ${r.status}`); return r; };
export const warmup = (): Promise<Warmup> => (job ??= Promise.all([get('prematch.json').then((r) => r.json()), get('prematch.bin').then((r) => r.arrayBuffer())]).then(([j, bin]) => ({
  fps: j.fps as number, driven: j.driven as string[],
  takes: Object.fromEntries(Object.entries(j.clips as Record<string, { n: number; at: number }>).map(([k, { n, at }]) => [k, { n, x: new Float32Array(bin, at, n * 3), q: new Int16Array(bin, at + n * 12, n * j.driven.length * 4) }])),
})).catch((e: unknown) => { job = undefined; throw e; }));

const MOVES = ['06', '07', '08', '09', '10', '11'], /** seconds in which one movement goes over into the next */ OVER = 0.6, /** seconds he only stands between two of them */ STANDS = 6;
/** What he does in turn: one of his side's movements, then a while of standing, then the next. `from`: which one comes first. */
export function round(w: Warmup, side: Side, from: number): { take: Take; start: number; long: number }[] {
  return MOVES.flatMap((_, i) => { const own = w.takes[`${side}${MOVES[(from + i) % MOVES.length]}`]!, idle = w.takes.idle!; return [{ take: own, start: 0, long: own.n / w.fps }, { take: idle, start: ((from + i) % 3) * STANDS, long: STANDS }]; });
}
type Round = ReturnType<typeof round>;

const a = new Float32Array(4), b = new Float32Array(4);
/** the turn of bone `k` at picture `f` */
function turnAt(w: Warmup, t: Take, f: number, k: number, out: Float32Array): void {
  const i = Math.min(t.n - 1, Math.floor(f)), j = Math.min(t.n - 1, i + 1), u = f - i, n = w.driven.length * 4;
  for (let c = 0; c < 4; c++) out[c] = (t.q[i * n + k * 4 + c]! * (1 - u) + t.q[j * n + k * 4 + c]! * u) / 32767;
}
/** Poses the man as he is `since` seconds after he came. */
export function warm(w: Warmup, list: Round, man: Man, since: number): void {
  let t = since % list.reduce((s, x) => s + x.long - OVER, 0), at = 0;
  while (t >= list[at]!.long - OVER) t -= list[at++]!.long - OVER;
  const now = list[at]!, before = list[(at + list.length - 1) % list.length]!, u = since < OVER || t >= OVER ? 1 : (t / OVER) ** 2 * (3 - (2 * t) / OVER);
  // while he goes over, the one before plays out its last moments
  const f = (now.start + t) * w.fps, g = (before.start + before.long - OVER + t) * w.fps;
  for (let k = 0; k < w.driven.length; k++) {
    const q = man.bone(w.driven[k]!).quaternion; turnAt(w, now.take, f, k, a); q.fromArray(a).normalize();
    if (u < 1) { turnAt(w, before.take, g, k, b); const to = q.clone(); q.fromArray(b).normalize().slerp(to, u); }
  }
  const place = (x: Take, h: number, c: number): number => { const i = Math.min(x.n - 1, Math.floor(h)), j = Math.min(x.n - 1, i + 1); return x.x[i * 3 + c]! * (1 - (h - i)) + x.x[j * 3 + c]! * (h - i); };
  const mix = (c: number): number => (u < 1 ? place(before.take, g, c) * (1 - u) + place(now.take, f, c) * u : place(now.take, f, c));
  man.bones[0]!.position.set(mix(0), mix(1) * man.lift, mix(2));
  man.group.updateMatrixWorld(true);
}
