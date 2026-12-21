/** The crowd. Every fan sits, stands, jumps and lifts his arms on the graphics card, so 15,000 of them cost the computer almost nothing. */
import { BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, SphereGeometry, Vector3 } from 'three';
import { SEAT, type Seat } from './stands.ts';

export interface Fans { home: readonly [string, string]; away: readonly [string, string]; /** share of the seats that are taken */ full: number }
/** what each side's people feel, 0 to 1: a goal, danger near the goal, a goal against them */
export interface Mood { joy: [number, number]; tense: [number, number]; gloom: [number, number] }
const SKIN = ['#e3b08c', '#8a5a3c', '#c98f6a', '#f0c8a4', '#6b4430'], COATS = ['#39424e', '#d9d2c3', '#5b6470', '#27313d'];
/** Away fans sit together at one end of the east stand, with an empty strip and stewards beside them */
export const AWAY = { from: 11, gap: 2.6 };
export type Who = 'home' | 'away' | 'steward' | undefined;
export const whoSits = (part: number, s: Seat, r: number, full: number): Who => {
  if (part !== 1) return r < full ? 'home' : undefined;
  if (s.along > AWAY.from) return r < 0.96 ? 'away' : undefined;
  if (s.along > AWAY.from - AWAY.gap) return s.row % 3 === 1 && s.along > AWAY.from - AWAY.gap / 2 && s.along <= AWAY.from - AWAY.gap / 2 + SEAT ? 'steward' : undefined;
  return r < full ? 'home' : undefined;
};
/** One fan: a body, a head and two arms that are folded away until he lifts them. `part`: 0, 1, 2. */
function fan(): BufferGeometry {
  const at: number[] = [], out: number[] = [], part: number[] = [], tri: number[] = [], quad = (p: number[][], n: number[], k: number) => { const f = at.length / 3; for (const q of p) { at.push(...q); out.push(...n); part.push(k); } tri.push(f, f + 1, f + 2, f, f + 2, f + 3); };
  const w = 0.25, d = 0.17, h = 0.8;
  quad([[-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d]], [0, 0, 1], 0); quad([[w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d]], [0, 0, -1], 0); quad([[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]], [0, 1, 0], 0);
  quad([[w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d]], [1, 0, 0], 0); quad([[-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d]], [-1, 0, 0], 0);
  for (const s of [-1, 1]) quad([[s * 0.24 - 0.06, h - 0.1, 0.05], [s * 0.24 + 0.06, h - 0.1, 0.05], [s * 0.4 + 0.06, h + 0.62, 0.08], [s * 0.4 - 0.06, h + 0.62, 0.08]], [0, 0.4, 0.9], 2);
  const ball = new SphereGeometry(0.2, 7, 5).toNonIndexed(), p = ball.getAttribute('position'), seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], key = v.map((x) => x.toFixed(3)).join(); if (!seen.has(key)) { seen.set(key, at.length / 3); at.push(v[0]!, v[1]! + h + 0.17, v[2]!); out.push(v[0]! * 5, v[1]! * 5, v[2]! * 5); part.push(1); } tri.push(seen.get(key)!); }
  ball.dispose();
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from(out), 3)); g.setAttribute('part', new BufferAttribute(Float32Array.from(part), 1)); g.setIndex(tri);
  return g;
}
export class Crowd {
  readonly meshes: (InstancedMesh | undefined)[] = [];
  #u = { time: { value: 0 }, joy: { value: [0, 0] }, tense: { value: [0, 0] }, gloom: { value: [0, 0] } };
  #material = new MeshLambertMaterial(); #shape = fan(); #share = 1; #rnd: () => number; #fans: Fans;
  constructor(fans: Fans) {
    let seed = 9;
    this.#rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647; this.#fans = fans;
    this.#material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.#u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute float part; attribute vec3 skin; attribute vec4 fan; // chance, side, how soon he gets up, always stands
        uniform float time; uniform float joy[2]; uniform float tense[2]; uniform float gloom[2];`)
        .replace('#include <color_vertex>', '#include <color_vertex>\n if (part > 0.5) vColor.rgb = skin;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        int side = fan.y > 0.5 ? 1 : 0; float j = joy[side], t = tense[side];
        float feels = max(j, t * 0.85) * (1.0 - gloom[side]), up = max(fan.w, smoothstep(fan.z * 0.7, fan.z * 0.7 + 0.3, feels));
        float wild = smoothstep(fan.x * 0.5, fan.x * 0.5 + 0.4, j), arms = max(wild, t > 0.6 && fan.x > 0.8 ? 0.6 : 0.0);
        if (part > 0.5 || position.y > 0.4) transformed.y += up * 0.42 - gloom[side] * 0.08;
        if (part > 1.5 && position.y > 0.9) transformed.y -= (1.0 - arms) * 0.72;
        if (part > 1.5) transformed.x *= mix(0.6, 1.0 + 0.12 * sin(time * 11.0 + fan.x * 40.0), arms);
        transformed.y += abs(sin(time * (6.5 + fan.x * 2.0) + fan.x * 20.0)) * 0.34 * wild;
        transformed.x += sin(time * (0.7 + fan.x) + fan.x * 30.0) * 0.035 * step(0.2, position.y);`);
    };
  }
  /** Fills one stand or corner */
  add(part: number, seats: readonly Seat[]): InstancedMesh {
    const { home, away, full } = this.#fans, rnd = this.#rnd, people = seats.flatMap((s) => { const who = whoSits(part, s, rnd(), full); return who ? [{ s, who, o: rnd() }] : []; }).sort((a, b) => a.o - b.o), n = people.length;
    const m = new InstancedMesh(this.#shape.clone(), this.#material, n), skin = new Float32Array(n * 3), fan = new Float32Array(n * 4), at = new Matrix4(), c = new Color();
    people.forEach(({ s, who }, i) => {
      const r = rnd(), size = 0.94 + rnd() * 0.12;
      at.makeRotationY(s.turn + (rnd() - 0.5) * 0.5).scale(V.set(size, size, size)); at.setPosition(s.x + (rnd() - 0.5) * 0.12, s.y, s.z);
      m.setMatrixAt(i, at);
      const shirts = who === 'away' ? away : home;
      m.setColorAt(i, c.set(who === 'steward' ? '#e6ee35' : r < 0.52 ? shirts[0] : r < 0.74 ? shirts[1] : COATS[Math.floor(r * 971) % 4]!));
      c.set(SKIN[Math.floor(r * 997) % 5]!).toArray(skin, i * 3);
      fan.set([rnd(), who === 'away' ? 1 : 0, who === 'steward' ? 9 : rnd(), who !== 'home' || s.terrace || rnd() < 0.04 ? 1 : 0], i * 4);
    });
    m.geometry.setAttribute('skin', new InstancedBufferAttribute(skin, 3)); m.geometry.setAttribute('fan', new InstancedBufferAttribute(fan, 4));
    m.computeBoundingSphere(); m.userData.all = n;
    return (this.meshes[part] = m);
  }
  get size(): number { return this.meshes.reduce((a, m) => a + (m?.count ?? 0), 0); }
  /** A slower computer draws fewer of them. They are in random order, so it thins out evenly. False when there is no less to draw. */
  fewer(): boolean { if (this.#share < 0.3) return false; this.#share *= 0.7; for (const m of this.meshes) if (m) m.count = Math.ceil((m.userData.all as number) * this.#share); return true; }
  tint(c: Color): void { this.#material.color.copy(c); }
  update(dt: number, mood: Mood): void { this.#u.time.value = (this.#u.time.value + dt) % 1000; for (const k of ['joy', 'tense', 'gloom'] as const) this.#u[k].value = mood[k]; }
}
const V = new Vector3();
