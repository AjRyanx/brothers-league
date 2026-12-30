/**
 * The cut of shirt and shorts. The bodies come with a loose T-shirt; here it is made into a football shirt once, when the men are loaded:
 * smoother, close to the waist, a shorter hem that the thighs do not drag about, and twice as fine for close up.
 * Every step only mixes the old points with each other, so the same mix carries bones and body shapes along, and every man is still fitted.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { cage } from './drape.ts';
import type { Axis, Files } from './men-files.ts';

/** a new point as so much of each old one */
type Row = Map<number, number>;
const mixed = (rows: readonly Row[], terms: readonly (readonly [number, number])[]): Row => { const o: Row = new Map(); for (const [i, k] of terms) for (const [j, w] of rows[i]!) o.set(j, (o.get(j) ?? 0) + w * k); return o; };
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** points that lie on the same spot become one, and the faces of every level are told */
function welded(g: BufferGeometry): { from: number[]; to: Uint16Array } {
  const p = g.getAttribute('position').array, at = new Map<string, number>(), from: number[] = [], to = new Uint16Array(p.length / 3);
  for (let i = 0; i < to.length; i++) { const k = `${Math.round(p[i * 3]! * 1e5)},${Math.round(p[i * 3 + 1]! * 1e5)},${Math.round(p[i * 3 + 2]! * 1e5)}`; let n = at.get(k); if (n === undefined) { n = from.length; at.set(k, n); from.push(i); } to[i] = n; }
  return { from, to };
}
/** who is beside whom, and the openings */
function around(n: number, tri: readonly number[]): { beside: Set<number>[]; rim: number[][]; faces: Map<number, number[]> } {
  const beside = Array.from({ length: n }, () => new Set<number>()), faces = new Map<number, number[]>(), rim = Array.from({ length: n }, () => [] as number[]);
  for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e]!, b = tri[t + ((e + 1) % 3)]!, c = tri[t + ((e + 2) % 3)]!, k = Math.min(a, b) * 65536 + Math.max(a, b); beside[a]!.add(b); beside[b]!.add(a); (faces.get(k) ?? faces.set(k, []).get(k)!).push(c); }
  for (const [k, f] of faces) if (f.length === 1) { const a = Math.floor(k / 65536), b = k % 65536; rim[a]!.push(b); rim[b]!.push(a); }
  return { beside, rim, faces };
}
/** wrinkles go, the size stays: one step in and one step out, again and again. Openings only run smoother along themselves. */
function evened(c: { p: number[][]; w: Map<number, number>[] }, mesh: ReturnType<typeof around>, times: number): void {
  const near = mesh.beside.map((all, i) => (mesh.rim[i]!.length ? mesh.rim[i]! : [...all]));
  for (let k = 0; k < times * 2; k++) {
    const step = k % 2 ? -0.52 : 0.5, p = c.p, w = c.w;
    c.p = p.map((q, i) => { const n = near[i]!; if (!n.length) return q; return q.map((v, j) => v * (1 - step) + (n.reduce((s, o) => s + p[o]![j]!, 0) / n.length) * step); });
    c.w = w.map((q, i) => { const n = near[i]!; if (!n.length) return q; const out = new Map<number, number>(); for (const [b, v] of q) out.set(b, v * (1 - step)); for (const o of n) for (const [b, v] of w[o]!) out.set(b, (out.get(b) ?? 0) + (v * step) / n.length); return out; });
  }
}
/** every triangle into four (Loop) */
function finer(rows: Row[], tri: readonly number[], mesh: ReturnType<typeof around>): { rows: Row[]; tri: number[] } {
  const out: Row[] = rows.map((r, i) => {
    const rim = mesh.rim[i]!; if (rim.length >= 2) return mixed(rows, [[i, 0.75], [rim[0]!, 0.125], [rim[1]!, 0.125]]);
    const near = [...mesh.beside[i]!], n = near.length; if (!n) return r;
    const b = n === 3 ? 3 / 16 : 3 / (8 * n); return mixed(rows, [[i, 1 - n * b], ...near.map((j) => [j, b] as const)]);
  }), mid = new Map<number, number>(), next: number[] = [];
  const half = (a: number, b: number): number => {
    const k = Math.min(a, b) * 65536 + Math.max(a, b); let m = mid.get(k);
    if (m === undefined) { const c = mesh.faces.get(k)!; m = out.length; mid.set(k, m); out.push(c.length === 2 ? mixed(rows, [[a, 0.375], [b, 0.375], [c[0]!, 0.125], [c[1]!, 0.125]]) : mixed(rows, [[a, 0.5], [b, 0.5]])); }
    return m;
  };
  for (let t = 0; t < tri.length; t += 3) { const a = tri[t]!, b = tri[t + 1]!, c = tri[t + 2]!, ab = half(a, b), bc = half(b, c), ca = half(c, a); next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  return { rows: out, tri: next };
}

/** what the cut works on: places, and the share of every bone in them. `rows`: which old points each new one is made of. */
interface Cloth { rows: Row[]; p: number[][]; w: Map<number, number>[] }
function read(g: BufferGeometry, from: readonly number[]): { p: number[][]; w: Map<number, number>[] } {
  const pos = g.getAttribute('position').array, si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array;
  return {
    p: from.map((i) => [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!]),
    w: from.map((i) => { const o = new Map<number, number>(); for (let c = 0; c < 4; c++) { const v = sw[i * 4 + c]! / 255; if (v) o.set(si[i * 4 + c]!, (o.get(si[i * 4 + c]!) ?? 0) + v); } return o; }),
  };
}
/** the finer points, each out of the ones it was made of */
function spread(rows: Row[], old: { p: number[][]; w: Map<number, number>[] }): Cloth {
  const p = rows.map((r) => { const o = [0, 0, 0]; for (const [j, k] of r) for (let c = 0; c < 3; c++) o[c]! += old.p[j]![c]! * k; return o; });
  const w = rows.map((r) => { const o = new Map<number, number>(); for (const [j, k] of r) for (const [b, v] of old.w[j]!) o.set(b, (o.get(b) ?? 0) + v * k); return o; });
  return { rows, p, w };
}
/** how far things are from a line up and down the body, in every direction and at every height */
function reach(points: readonly number[][], zc: number): (angle: number, y: number) => number {
  const N = 24, H = 0.025, at = new Map<number, number>(), key = (a: number, y: number) => Math.round(y / H) * 100 + (((Math.round((a / (Math.PI * 2)) * N) % N) + N) % N);
  for (const q of points) { const a = Math.atan2(q[0]!, q[2]! - zc), r = Math.hypot(q[0]!, q[2]! - zc), k = key(a, q[1]!); at.set(k, Math.max(at.get(k) ?? 0, r)); }
  return (a, y) => { let sum = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let da = -1; da <= 1; da++) { const v = at.get(key(a + (da * Math.PI * 2) / N, y + dy * H)); if (v) { const k = (2 - Math.abs(da)) * (2 - Math.abs(dy)); sum += v * k; n += k; } } return n ? sum / n : 0; };
}

export const WAIST = { z: 0.022, hem: 0.94 };
/** how far every point is from each kind of opening, along the cloth. 0 neckline, 1 sleeve end, 2 hem. */
function edges(p: number[][], mesh: ReturnType<typeof around>, kind: (i: number) => number): Float32Array {
  const n = p.length, edge = new Float32Array(n * 3).fill(0.3);
  for (let k = 0; k < 3; k++) {
    let now: number[] = []; for (let i = 0; i < n; i++) if (mesh.rim[i]!.length && kind(i) === k) { edge[i * 3 + k] = 0; now.push(i); }
    while (now.length) { const next: number[] = []; for (const i of now) for (const j of mesh.beside[i]!) { const d = edge[i * 3 + k]! + Math.hypot(p[i]![0]! - p[j]![0]!, p[i]![1]! - p[j]![1]!, p[i]![2]! - p[j]![2]!); if (d < edge[j * 3 + k]! - 1e-4) { edge[j * 3 + k] = d; next.push(j); } } now = next; }
  }
  return edge;
}
type Parted = Files['parts'][string];
interface Made { part: Parted; rows: Row[]; from: number[]; old: number }

function make(part: Parted, kind: 'shirt' | 'shorts', shoulder: ArrayLike<number>, cut: (c: Cloth, mesh: ReturnType<typeof around>) => void, times: number, after: (p: number[][], w: Map<number, number>[], tri: number[], mesh: ReturnType<typeof around>) => Record<string, [Float32Array, number]>): Made {
  const g = part.levels[0], { from, to } = welded(g), faces = part.levels.map((l) => (l ? Array.from(l.index!.array, (i) => to[i]!) : undefined)), full = faces[0]!;
  const coarse = around(from.length, full), even = read(g, from); evened(even, coarse, times);
  const fine = finer(from.map((_, i) => new Map([[i, 1]])), full, coarse), mesh = around(fine.rows.length, fine.tri), c = spread(fine.rows, even);
  cut(c, mesh);
  const n = c.p.length, position = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), was = g.getAttribute('uv').array;
  for (let i = 0; i < n; i++) {
    position.set(c.p[i]!, i * 3);
    for (const [j, k] of c.rows[i]!) { uv[i * 2]! += was[from[j]! * 2]! * k; uv[i * 2 + 1]! += was[from[j]! * 2 + 1]! * k; }
    const top = [...c.w[i]!].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, x) => a + x[1], 0) || 1; let left = 255;
    top.forEach(([b, v], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = Math.round((v / sum) * 255); left -= sw[i * 4 + k]!; }); sw[i * 4]! += left;
  }
  // light falls on the cloth as it lies now
  const normal = new Int8Array(n * 4), sum = new Float32Array(n * 3);
  for (let t = 0; t < fine.tri.length; t += 3) { const [a, b, d] = [fine.tri[t]!, fine.tri[t + 1]!, fine.tri[t + 2]!], A = c.p[a]!, B = c.p[b]!, D = c.p[d]!, u = [B[0]! - A[0]!, B[1]! - A[1]!, B[2]! - A[2]!], v = [D[0]! - A[0]!, D[1]! - A[1]!, D[2]! - A[2]!], f = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; for (const i of [a, b, d]) for (let k = 0; k < 3; k++) sum[i * 3 + k]! += f[k]!; }
  for (let i = 0; i < n; i++) { const l = Math.hypot(sum[i * 3]!, sum[i * 3 + 1]!, sum[i * 3 + 2]!) || 1; for (let k = 0; k < 3; k++) normal[i * 4 + k] = Math.round((sum[i * 3 + k]! / l) * 127); }
  const attributes: [string, BufferAttribute][] = [['position', new BufferAttribute(position, 3)], ['home', new BufferAttribute(position, 3)], ['normal', new BufferAttribute(normal, 4, true)], ['uv', new BufferAttribute(uv, 2)], ['skinIndex', new BufferAttribute(si, 4)], ['skinWeight', new BufferAttribute(sw, 4, true)]];
  const more = after(c.p, c.w, fine.tri, mesh); for (const [name, [data, size]] of Object.entries(more)) attributes.push([name, new BufferAttribute(data, size)]);
  // the cloth that moves is made of the faces it had one step further off
  const hangs = cage(kind, attributes[1]![1], normal, faces[kind === 'shirt' ? 2 : 1] ?? faces[1] ?? full, more.armed?.[0], more.edge![0], shoulder); attributes.push(['knot', hangs.knot], ['tie', hangs.tie]);
  const level = (index: number[]) => { const o = new BufferGeometry(); for (const [k, a] of attributes) o.setAttribute(k, a); return o.setIndex(new BufferAttribute(Uint16Array.from(index), 1)); };
  // close up the fine one, further off the faces it had before, on the same points
  return { part: { levels: [level(fine.tri), level(full), level(faces[2] ?? faces[1] ?? full)] }, rows: c.rows, from, old: g.getAttribute('position').count };
}
/** a change of the body, as the new points feel it */
function carried(d: Axis['parts'][string], m: Made): Axis['parts'][string] | undefined {
  const dense = new Float32Array(m.old * 3);
  d.i.forEach((i, q) => { for (let k = 0; k < 3; k++) dense[i * 3 + k] = d.d[q * 3 + k]!; });
  const at: number[] = [], out: number[] = [];
  m.rows.forEach((r, i) => { let x = 0, y = 0, z = 0; for (const [j, w] of r) { const o = m.from[j]! * 3; x += dense[o]! * w; y += dense[o + 1]! * w; z += dense[o + 2]! * w; } if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1.5) { at.push(i); out.push(x, y, z); } });
  return at.length ? { i: Uint16Array.from(at), d: Int16Array.from(out, (v) => Math.max(-32767, Math.min(32767, Math.round(v)))), s: d.s } : undefined;
}

export function tailor<F extends Pick<Files, 'order' | 'heads' | 'parts' | 'axes'>>(f: F): F {
  const shirt = f.parts.shirt, shorts = f.parts.shorts; if (!shirt || !shorts) return f;
  const bone = (n: string) => f.order.indexOf(n), head = (n: string) => f.heads[bone(n)]!, spine = bone('spine05'), legs = new Set(f.order.flatMap((n, i) => (/^(upperleg|lowerleg|pelvis)/.test(n) ? [i] : []))), thigh = [bone('upperleg02.L'), bone('upperleg02.R')], arms = new Set(f.order.flatMap((n, i) => (/^(upperarm|lowerarm)/.test(n) ? [i] : [])));
  const Z = WAIST.z, share = (w: Map<number, number>, of: Set<number>) => { let s = 0; for (const [b, v] of w) if (of.has(b)) s += v; return s; };
  /** a point is moved away from, or towards, the line up the middle of him */
  const radial = (p: number[], to: number) => { const a = Math.atan2(p[0]!, p[2]! - Z); p[0] = Math.sin(a) * to; p[2] = Z + Math.cos(a) * to; };

  // shorts first: the shirt lies on them
  const low = make(shorts, 'shorts', f.heads[bone('upperarm01.L')]!, (c) => {
    for (const p of c.p) {
      const [x, y] = p as [number, number, number], side = x > 0 ? 1 : -1, top = head(`upperleg01.${x > 0 ? 'L' : 'R'}`), knee = head(`lowerleg01.${x > 0 ? 'L' : 'R'}`);
      // a straight leg that stands off a little at the hem
      const down = smooth(0.9, 0.7, y) * smooth(0.012, 0.05, Math.abs(x));
      if (down > 0) { const t = (top[1]! - y) / (top[1]! - knee[1]!), cx = top[0]! + (knee[0]! - top[0]!) * t, cz = top[2]! + (knee[2]! - top[2]!) * t, k = 1 + 0.07 * down; p[0] = cx + (x - cx) * k; p[2] = cz + (p[2]! - cz) * k; if (p[0]! * side < 0.012) p[0] = side * 0.012; }
    }
  }, 3, (p, _w, _t, mesh) => ({ edge: [edges(p, mesh, () => 2), 3] }));
  const shortsAt = reach(Array.from({ length: low.part.levels[0].getAttribute('position').count }, (_, i) => Array.from(low.part.levels[0].getAttribute('position').array.slice(i * 3, i * 3 + 3))), Z);
  const tallest = Math.max(...Array.from(low.part.levels[0].getAttribute('position').array).filter((_, i) => i % 3 === 1));

  const tucked = low.part.levels[0].getAttribute('position').array as Float32Array;
  for (let i = 0; i < tucked.length; i += 3) { const y = tucked[i + 1]!, k = smooth(WAIST.hem - 0.012, WAIST.hem + 0.045, y); if (!k) continue; const a = Math.atan2(tucked[i]!, tucked[i + 2]! - Z), r = Math.hypot(tucked[i]!, tucked[i + 2]! - Z) - 0.02 * k; tucked[i] = Math.sin(a) * r; tucked[i + 2] = Z + Math.cos(a) * r; }
  const oldLow = Math.min(...Array.from(shirt.levels[0].getAttribute('position').array).filter((_, i) => i % 3 === 1));
  const S = head('upperarm01.L'), E = head('lowerarm01.L'), L = Math.hypot(E[0]! - S[0]!, E[1]! - S[1]!, E[2]! - S[2]!), dir = [0, 1, 2].map((k) => (E[k]! - S[k]!) / L);
  /** how far a point is down his arm from the shoulder, and from the middle of the arm */
  const arm = (p: number[]) => { const q = [Math.abs(p[0]!) - S[0]!, p[1]! - S[1]!, p[2]! - S[2]!], t = q[0]! * dir[0]! + q[1]! * dir[1]! + q[2]! * dir[2]!; return { t, off: [0, 1, 2].map((k) => q[k]! - dir[k]! * t) }; };
  const top = make(shirt, 'shirt', S, (c, mesh) => {
    for (let i = 0; i < c.p.length; i++) {
      const p = c.p[i]!, w = c.w[i]!, inArm = smooth(0.3, 0.75, share(w, arms));
      if (inArm > 0 && !mesh.rim[i]!.length) { const a = arm(p), k = 1 - 0.09 * inArm * smooth(0.03, 0.12, a.t), r = Math.hypot(...a.off); if (r > 0.02) { const s = Math.sign(p[0]!); p[0] = s * (Math.abs(p[0]!) - a.off[0]! * (1 - k)); p[1] = p[1]! - a.off[1]! * (1 - k); p[2] = p[2]! - a.off[2]! * (1 - k); } }
      const body = 1 - inArm; if (body <= 0) continue;
      // a shorter hem
      if (p[1]! < 1.2) p[1] = 1.2 - (1.2 - p[1]!) * (1 - body * (1 - (1.2 - WAIST.hem) / (1.2 - oldLow)));
      const y = p[1]!, a = Math.atan2(p[0]!, p[2]! - Z), r = Math.hypot(p[0]!, p[2]! - Z);
      // it follows him in at the waist, and lies on the shorts with a finger's room
      let to = r * (1 - 0.045 * body * smooth(1.34, 1.14, y) * smooth(1.0, 1.1, y));
      const under = shortsAt(a, Math.min(y, tallest - 0.01)), near = smooth(1.12, 0.99, y) * body;
      if (under && near > 0) to += (under + 0.012 - to) * near;
      radial(p, to);
      // the thighs must not drag the sides about: the hem goes mostly with his back, and only a little with his legs
      const lost = share(w, legs); if (lost > 0) { for (const b of [...w.keys()]) if (legs.has(b)) w.delete(b); w.set(spine, (w.get(spine) ?? 0) + lost); }
      const follow = 0.3 * smooth(1.07, 0.95, y) * body * smooth(0.0, 0.09, Math.abs(p[0]!));
      if (follow > 0) { for (const [b, v] of w) w.set(b, v * (1 - follow)); const t = thigh[p[0]! > 0 ? 0 : 1]!; w.set(t, (w.get(t) ?? 0) + follow); }
    }
    const rim = c.p.flatMap((p, i) => (mesh.rim[i]!.length && p[1]! < 1.15 && Math.abs(p[0]!) < 0.24 ? [[i, Math.atan2(p[0]!, p[2]! - Z), p[1]!] as const] : []));
    for (let i = 0; i < c.p.length; i++) {
      const p = c.p[i]!; if (p[1]! > 1.08 || Math.abs(p[0]!) > 0.24) continue;
      const a = Math.atan2(p[0]!, p[2]! - Z); let sum = 0, n = 0; for (const [, b, y] of rim) { const d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), k = Math.exp(-((d / 0.16) ** 2)); sum += y * k; n += k; }
      if (n < 1e-6) continue;
      const was = sum / n, to = WAIST.hem + 0.012 - 0.012 * Math.cos(2 * a), t = smooth(1.08, was, p[1]!);
      p[1] = p[1]! + (to - was) * t;
    }
    // what the fitting left uneven runs out
    for (let k = 0; k < 10; k++) {
      const next = c.p.map((p, i) => { const part = smooth(1.2, 1.1, p[1]!) * (Math.abs(p[0]!) < 0.24 ? 0.5 : 0), rim = mesh.rim[i]!, near = rim.length ? rim : [...mesh.beside[i]!]; if (!part || !near.length) return p; return p.map((v, c_) => v + (near.reduce((n, j) => n + c.p[j]![c_]!, 0) / near.length - v) * part); });
      next.forEach((p, i) => { c.p[i] = p; });
      for (const [i] of rim) { const p = c.p[i]!; p[1] = WAIST.hem + 0.012 - 0.012 * Math.cos(2 * Math.atan2(p[0]!, p[2]! - Z)); }
    }
    // the shoulder turns over a wider piece of cloth, so that it does not ball up when an arm swings
    const near = c.p.flatMap((p, i) => { const d = Math.hypot(Math.abs(p[0]!) - S[0]!, p[1]! - S[1]!, p[2]! - S[2]!); return d < 0.13 ? [[i, smooth(0.13, 0.06, d)] as const] : []; });
    for (let k = 0; k < 14; k++) {
      const next = near.map(([i, part]) => { const all = [...mesh.beside[i]!], o = new Map([...c.w[i]!].map(([b, v]) => [b, v * (1 - 0.6 * part)])); for (const j of all) for (const [b, v] of c.w[j]!) o.set(b, (o.get(b) ?? 0) + (Math.max(0, v) * 0.6 * part) / all.length); return [i, o] as const; });
      for (const [i, o] of next) c.w[i] = o;
    }
  }, 6, (p, w, _t, mesh) => {
    const n = p.length, share_ = new Float32Array(n), edge = edges(p, mesh, (i) => (p[i]![1]! > 1.38 && Math.abs(p[i]![0]!) < 0.14 ? 0 : Math.abs(p[i]![0]!) > 0.2 ? 1 : 2));
    for (let i = 0; i < n; i++) share_[i] = share(w[i]!, arms);
    return { edge: [edge, 3], armed: [share_, 1] };
  });
  const axes = Object.fromEntries(Object.entries(f.axes).map(([n, a]) => {
    const parts = { ...a.parts };
    for (const [name, m] of [['shirt', top], ['shorts', low]] as const) if (parts[name]) { const d = carried(parts[name]!, m); if (d) parts[name] = d; else delete parts[name]; }
    return [n, { ...a, parts }];
  }));
  return { ...f, parts: { ...f.parts, shirt: top.part, shorts: low.part }, axes };
}
