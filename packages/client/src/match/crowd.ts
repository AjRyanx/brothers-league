/** The crowd. Every fan is a photo of one of the people in fans.ts, always turned to the camera and taken from the side he is seen from. The graphics card picks the photo: he sits, gets up, claps, cheers or holds his head, so 15,000 of them cost the computer almost nothing. */
import { BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedMesh, LinearMipmapLinearFilter, Matrix4, MeshLambertMaterial, NoColorSpace, SRGBColorSpace, Texture, Vector3 } from 'three';
import { FANS, SHEET } from './fans.ts';
import { dusk, SPILL, spilled } from './shade.ts';
import type { Post } from './side.ts';
import { SEAT, type Seat } from './stands.ts';

export interface Fans { /** they stay in their seats and only clap, as guests at a dinner do */ polite?: true; home: readonly [string, string]; away: readonly [string, string]; /** share of the seats that are taken */ full: number; /** how many wear a coat, a hood, and hold an umbrella where there is no roof: shares */ coats?: number; hoods?: number; umbrellas?: number; /** the colours of the seats, row by row */ seats?: readonly [string, string] }
/** what each side's people feel, 0 to 1: a goal, danger near the goal, a goal against them */
export interface Mood { joy: [number, number]; tense: [number, number]; gloom: [number, number]; /** a chance that was missed */ groans: [number, number]; /** how many have gone home, 0 to 1 */ gone: [number, number]; /** scarves up before the kick-off */ scarves: [number, number] }
/** what people wear who do not wear the club's colours */
const COATS = ['#2a313c', '#39424e', '#4b4f55', '#1f2733', '#5b5346', '#6a6f76', '#3d4a3f', '#54404a', '#27405e', '#8a8478'], COTTON = ['#e9e6df', '#c9d6e2', '#5f7fa3', '#7c8a78', '#d8c9b0', '#3c4656', '#a9484a', '#eceff1'];
/** How many have gone home, when their team is this many goals behind: only late, and never most of them */
export const leaves = (minute: number, behind: number): number => (behind < 2 || minute < 75 ? 0 : Math.min(0.45, ((minute - 72) / 18) * (behind - 1) * 0.16));
/** Away fans sit together at one end of the east stand, with an empty strip and stewards beside them */
export const AWAY = { from: 11, gap: 2.6 };
export type Who = 'home' | 'away' | 'steward' | undefined;
export const whoSits = (part: number, s: Seat, r: number, full: number): Who => {
  if (part !== 1) return r < full ? 'home' : undefined;
  if (s.along > AWAY.from) return r < 0.96 ? 'away' : undefined;
  if (s.along > AWAY.from - AWAY.gap) return s.row % 3 === 1 && s.along > AWAY.from - AWAY.gap / 2 && s.along <= AWAY.from - AWAY.gap / 2 + SEAT ? 'steward' : undefined;
  return r < full ? 'home' : undefined;
};
/** An umbrella over a head: eight sides, seen from above and from the side */
function brolly(): BufferGeometry {
  const at: number[] = [], out: number[] = [];
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, b = a + Math.PI / 4, m = a + Math.PI / 8; at.push(0, 1.72, 0, Math.sin(a) * 0.62, 1.44, Math.cos(a) * 0.62, Math.sin(b) * 0.62, 1.44, Math.cos(b) * 0.62); for (let k = 0; k < 3; k++) out.push(Math.sin(m) * 0.42, 0.9, Math.cos(m) * 0.42); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from(out), 3));
  return g;
}
/** The sheet of photos, once for all matches. `fine`: a computer with little memory takes them at half the size. */
const sheets = new Map<string, Promise<Texture>>();
const sheet = (name: string, fine: boolean, colour: boolean): Promise<Texture> => {
  const key = `${name}/${fine}`; let t = sheets.get(key);
  if (!t) sheets.set(key, (t = (async () => {
    const r = await fetch(`/men/${name}`); if (!r.ok) throw new Error(`men/${name}: ${r.status}`);
    const blob = await r.blob(), wide = (SHEET.across * SHEET.w) / (colour ? 1 : 2) / (fine ? 1 : 2), im = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: wide, resizeHeight: wide, resizeQuality: 'high' }), x = new Texture(im);
    x.flipY = false; x.colorSpace = colour ? SRGBColorSpace : NoColorSpace; x.minFilter = LinearMipmapLinearFilter; x.anisotropy = 2; x.needsUpdate = true; return x;
  })().catch((e: unknown) => { sheets.delete(key); throw e; })));
  return t;
};
/** a photo stands on its lower edge: x from -0.5 to 0.5, y from 0 to 1 */
function card(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); return g.setIndex([0, 1, 2, 0, 2, 3]); }
/** how he feels, the same for the fan and for his umbrella. `up`: from sitting (0) to standing (1). */
const FEELS = `
  attribute vec4 fan; // chance, side (2 more beside the pitch), how soon he gets up, always stands
  uniform float time; uniform float joy[2]; uniform float tense[2]; uniform float gloom[2]; uniform float groans[2]; uniform float gone[2]; uniform float scarves[2]; uniform float polite;
  float roll(float n) { return fract(sin(fan.x * 91.7 + n * 12.9898) * 43758.5453); }`;
const FELT = `
  int side = mod(fan.y, 2.0) > 0.5 ? 1 : 0; bool works = fan.y > 1.5; float j = joy[side], t = tense[side], g = gloom[side], o = groans[side];
  float feels = max(max(j, t * 0.85), o * 0.8) * (1.0 - g), up = max(fan.w, smoothstep(fan.z * 0.7, fan.z * 0.7 + 0.3, feels));
  float wild = smoothstep(fan.x * 0.5, fan.x * 0.5 + 0.4, j) * (1.0 - polite), hop = abs(sin(time * (6.5 + fan.x * 2.0) + fan.x * 20.0)) * 0.3 * wild;
  float stays = fan.z < 8.0 && !works && roll(5.0) < gone[side] ? 0.0 : 1.0;`;
/** One seat: what he sits on and what he leans against */
function chair(): BufferGeometry {
  const at: number[] = [], out: number[] = [], tri: number[] = [], quad = (n: number[], ...p: number[][]) => { const f = at.length / 3; for (const q of p) { at.push(...q); out.push(...n); } tri.push(f, f + 1, f + 2, f, f + 2, f + 3); }, w = 0.24;
  quad([0, 1, 0], [-w, 0.43, 0.2], [w, 0.43, 0.2], [w, 0.4, -0.24], [-w, 0.4, -0.24]); quad([0, 0.2, 1], [-w, 0.36, 0.2], [w, 0.36, 0.2], [w, 0.43, 0.2], [-w, 0.43, 0.2]);
  quad([0, 0.25, 0.97], [-w, 0.4, -0.24], [w, 0.4, -0.24], [w, 0.8, -0.32], [-w, 0.8, -0.32]); quad([0, 0, -1], [w, 0.3, -0.27], [-w, 0.3, -0.27], [-w, 0.8, -0.35], [w, 0.8, -0.35]); quad([0, 1, 0], [-w, 0.8, -0.32], [w, 0.8, -0.32], [w, 0.8, -0.35], [-w, 0.8, -0.35]);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from(out), 3)); return g.setIndex(tri);
}
export class Crowd {
  readonly meshes: (InstancedMesh | undefined)[] = [];
  #u = { time: { value: 0 }, joy: { value: [0, 0] }, tense: { value: [0, 0] }, gloom: { value: [0, 0] }, groans: { value: [0, 0] }, gone: { value: [0, 0] }, scarves: { value: [0, 0] }, polite: { value: 0 }, photos: { value: null as Texture | null }, places: { value: null as Texture | null }, dusk };
  #material = new MeshLambertMaterial({ alphaToCoverage: true }); #brolly = new MeshLambertMaterial(); #chair = spilled(new MeshLambertMaterial(), true); #shape = card(); #share = 1; #rnd: () => number; #fans: Fans; #wants = '';
  constructor(fans: Fans) {
    let seed = 9;
    this.#rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647; this.#fans = fans; this.#u.polite.value = fans.polite ? 1 : 0;
    // nobody is there until the photos are
    this.#material.visible = false;
    this.#brolly.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.#u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${FEELS}`).replace('#include <begin_vertex>', `#include <begin_vertex>${FELT}
        transformed.y += up * 0.5 - 0.02 + hop; transformed *= stays;`);
    };
    this.#material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.#u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${FEELS} ${SPILL}
        attribute vec4 who; // which person, mirrored, darker under the roof, in the front row
        attribute vec3 first; attribute vec3 second;
        varying vec2 vPhoto; varying vec3 vFirst; varying vec3 vSecond; varying vec2 vDeep;`)
        .replace('#include <defaultnormal_vertex>', `
        vec3 spot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, front = normalize((instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz); float size = length(instanceMatrix[1].xyz);
        vec3 sees = cameraPosition - spot - vec3(0.0, 1.0, 0.0), flat_ = normalize(vec3(sees.x, 0.0, sees.z)), beside = vec3(flat_.z, 0.0, -flat_.x), rise = normalize(sees);
        // leaning back a little when he is seen from above, or he would look short
        vec3 upward = normalize(mix(vec3(0.0, 1.0, 0.0), cross(rise, beside), 0.55));
        // light falls on him as on something round
        vec3 transformedNormal = (viewMatrix * vec4(normalize(front * 0.45 + flat_ * 0.35 + vec3(0.0, 0.75, 0.0) + beside * position.x * 1.1), 0.0)).xyz;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${FELT}
        // what he does: a pose of fans.ts
        float pose, slow = floor(time * 0.09 + fan.x * 13.0), beat = fract(time * (3.4 + fan.x * 0.9) + fan.x * 7.0);
        if (up < 0.5) pose = roll(slow) < 0.4 ? 1.0 : 0.0;
        else {
          float does = roll(1.0), claps = 3.0 + step(0.45, beat);
          pose = roll(slow + 3.0) < 0.12 ? 1.0 + 1.0 : 2.0;
          if (t > 0.55 && does < 0.45) pose = claps;
          if (scarves[side] > 0.5 && does > 0.55 && !works) pose = 7.0;
          if (o > 0.35 && does > 0.3) pose = 6.0;
          if (g > 0.45 && fan.w > 0.5) pose = does < 0.4 ? 6.0 : 2.0;
          if (wild > 0.4) pose = does < 0.14 && !works ? 7.0 : does < 0.32 ? claps : 5.0;
          if (fan.z > 8.0) pose = 2.0;
        }
        // politely: the upper half of a man who claps, set down on his seat
        if (polite > 0.5) { up = 0.0; hop = 0.0; pose = j > fan.x * 0.6 ? 3.0 + step(0.45, beat) : roll(slow) < 0.4 ? 1.0 : 0.0; }
        float seated = step(pose, 1.5);
        // from which side he is seen
        float turn = atan(dot(flat_, vec3(front.z, 0.0, -front.x)), dot(flat_, front)), far_ = abs(turn), view = far_ < 0.42 ? 0.0 : far_ < 1.29 ? 1.0 : far_ < 2.36 ? 2.0 : 3.0;
        bool swaps = view > 0.5 && view < 2.5 ? turn < 0.0 : who.y > 0.5;
        // no more of the photo than there is somebody on it
        vec2 part = vec2(seated > 0.5 ? 0.86 : pose < 4.5 ? 0.8 : 1.0, seated > 0.5 ? 0.66 : pose < 4.5 ? 0.86 : 1.0), in_ = vec2(position.x * part.x, position.y * part.y);
        vPhoto = vec2((pose * 4.0 + view + 0.5 + (swaps ? -in_.x : in_.x)) / ${SHEET.across.toFixed(1)}, 1.0 - (who.x + 1.0 - in_.y) / ${SHEET.down.toFixed(1)});
        vFirst = first; vSecond = second; float high = in_.y * ${SHEET.tall.toFixed(1)} - ${SHEET.under.toFixed(1)}; vDeep = vec2(who.w > 0.5 ? 9.0 : high - (seated > 0.5 ? 0.0 : 0.4 * up), who.z * spill(spot));
        float lift = (seated > 0.5 ? up : up - 1.0) * 0.44 + hop - 0.03 * g * seated, sway = sin(time * (0.7 + fan.x) + fan.x * 30.0) * 0.022 * in_.y;
        spot += (beside * (in_.x * ${SHEET.wide.toFixed(1)} + sway) + upward * high) * size * stays + vec3(0.0, lift, 0.0);`)
        .replace('#include <worldpos_vertex>', '#if defined( USE_SHADOWMAP )\nvec4 worldPosition = vec4(spot, 1.0);\n#endif')
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(spot, 1.0); gl_Position = projectionMatrix * mvPosition;\n// on the grass his toes are nearer than the ground under his heels, or the grass would cut them off\nif (works) { vec4 near_ = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.35, 0.0)); gl_Position.z = near_.z / near_.w * gl_Position.w; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D photos; uniform sampler2D places; varying vec2 vPhoto; varying vec3 vFirst; varying vec3 vSecond; varying vec2 vDeep;`)
        .replace('#include <map_fragment>', `
        vec3 is = texture2D(places, vPhoto).rgb; float edge = (is.b - 0.5) / max(fwidth(is.b), 0.02) + 0.5; if (edge < 0.04) discard;
        vec3 worn = clamp(is / max(is.b, 0.1), 0.0, 1.0), seen = texture2D(photos, vPhoto).rgb;
        float club = worn.r + worn.g; seen *= mix(vec3(1.0), mix(vFirst, vSecond, smoothstep(0.35, 0.6, worn.g / max(club, 0.01))) * 1.18, smoothstep(0.03, 0.4, club));
        // little light gets down between the rows, and to the back under a roof
        diffuseColor.rgb *= seen * mix(0.34, 1.0, smoothstep(0.1, 1.05, vDeep.x)) * vDeep.y; diffuseColor.a = clamp(edge, 0.0, 1.0);`);
    };
  }
  /** the photos are there, or they will not come */ ready = false;
  /** Takes the photos at their full size or at half of it */
  fine(yes: boolean): void {
    const key = String(yes); if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined' || this.#wants === key) return;
    this.#wants = key;
    Promise.all([sheet('crowd.webp', yes, true), sheet('crowd-map.webp', yes, false)]).then(([a, b]) => { if (this.#wants !== key) return; this.#u.photos.value = a; this.#u.places.value = b; this.#material.visible = this.ready = true; }).catch((e: unknown) => { this.ready = true; console.warn('The crowd could not be loaded', e); });
  }
  /** Fills one stand or corner */
  add(part: number, seats: readonly Seat[]): InstancedMesh {
    const { home, away, full, coats = 0.26, hoods = 0, umbrellas = 0 } = this.#fans, rnd = this.#rnd, all = seats.flatMap((s) => { const who = whoSits(part, s, rnd(), full); return who ? [{ s, who, o: rnd(), p: 0 }] : []; });
    // who comes depends on the weather, and nobody sits beside or behind his double
    const comes = FANS.map((f) => (f.wears === 'shirt' ? 1.25 - coats : f.wears === 'cotton' ? (f.scarf ? 0.45 : 0.8) - coats * 0.35 : 0.35 + coats) * (f.hood ? hoods * 3 : f.hat === 'wool' ? 0.3 + coats * 1.4 : 1)), sum = comes.reduce((a, b) => a + b, 0), taken = new Map<string, number>(), tops = FANS.flatMap((f, i) => (f.wears === 'top' && !f.hood ? [i] : []));
    const pick = (): number => { let r = rnd() * sum; const i = comes.findIndex((c) => (r -= c) < 0); return i < 0 ? 0 : i; }, place = (s: Seat, x: number, row: number) => `${s.turn.toFixed(2)}/${Math.round(s.along / SEAT) + x}/${s.row + row}`;
    for (const q of all) { q.p = q.who === 'steward' ? tops[Math.floor(rnd() * tops.length)]! : pick(); for (let n = 0; n < 5 && q.who !== 'steward' && [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]].some(([x, y]) => taken.get(place(q.s, x!, y!)) === q.p); n++) q.p = pick(); taken.set(place(q.s, 0, 0), q.p); }
    const people = all.sort((a, b) => a.o - b.o), n = people.length, m = new InstancedMesh(this.#shape.clone(), this.#material, n), first = new Float32Array(n * 3), second = new Float32Array(n * 3), who4 = new Float32Array(n * 4), fan = new Float32Array(n * 4), at = new Matrix4(), c = new Color();
    people.forEach(({ s, who, p }, i) => {
      const r = rnd(), f = FANS[p]!, child = who !== 'steward' && rnd() < 0.05, size = child ? 0.7 + rnd() * 0.12 : 0.95 + rnd() * 0.1, shirts = who === 'away' ? away : home, any = (l: readonly string[]) => l[Math.floor(r * 977) % l.length]!;
      at.makeRotationY(s.turn + (rnd() - 0.5) * 0.5).scale(V.set(size, size, size)); at.setPosition(s.x + (rnd() - 0.5) * 0.14, s.y, s.z);
      m.setMatrixAt(i, at);
      // no two shirts are quite as bright: some have been washed often
      c.set(who === 'steward' ? '#e6ee35' : f.wears === 'shirt' ? shirts[r < 0.84 ? 0 : 1] : f.wears === 'top' ? (r < (who === 'away' ? 0.55 : 0.46) ? shirts[r * 7 % 1 < 0.8 ? 0 : 1]! : any(COATS)) : any(COTTON)).multiplyScalar(0.8 + rnd() * 0.24).toArray(first, i * 3);
      c.set(who === 'steward' ? '#20242c' : rnd() < 0.86 ? shirts[f.scarf ? (rnd() < 0.5 ? 0 : 1) : 0]! : any(COATS)).multiplyScalar(0.85 + rnd() * 0.2).toArray(second, i * 3);
      who4.set([p, rnd() < 0.5 ? 1 : 0, s.shade, s.row === 0 ? 1 : 0], i * 4);
      fan.set([rnd(), who === 'away' ? 1 : 0, who === 'steward' ? 9 : rnd(), who !== 'home' || s.terrace || rnd() < 0.03 ? 1 : 0], i * 4);
    });
    for (const [k, a, size] of [['first', first, 3], ['second', second, 3], ['who', who4, 4], ['fan', fan, 4]] as const) m.geometry.setAttribute(k, new InstancedBufferAttribute(a, size));
    m.receiveShadow = true; m.computeBoundingSphere(); m.boundingSphere!.radius += 2.5; m.userData.all = n;
    const sits = this.#fans.seats && seats.filter((s) => !s.terrace);
    if (sits?.length) { const h = new InstancedMesh(chair(), this.#chair, sits.length); sits.forEach((s, i) => { h.setMatrixAt(i, at.makeRotationY(s.turn).setPosition(s.x, s.y, s.z)); h.setColorAt(i, c.set(this.#fans.seats![s.row % 2]!).multiplyScalar((0.92 + ((i * 0.618) % 1) * 0.12) * s.shade)); }); h.receiveShadow = true; h.computeBoundingSphere(); m.add(h); }
    // umbrellas where the rain gets in. They get up and jump with whoever holds them.
    const wet = umbrellas ? people.flatMap(({ s, who }, i) => ((s.terrace || s.row < 2) && who !== 'steward' && (i * 0.618) % 1 < umbrellas ? [i] : [])) : [];
    if (wet.length) {
      const u = new InstancedMesh(brolly(), this.#brolly, wet.length), own = new Float32Array(wet.length * 4);
      wet.forEach((i, k) => { m.getMatrixAt(i, at); u.setMatrixAt(k, at); const shirts = people[i]!.who === 'away' ? away : home; u.setColorAt(k, c.set([shirts[0], '#2a313b', shirts[1], '#39424e', shirts[0]][(i * 7) % 5]!)); own.set(fan.subarray(i * 4, i * 4 + 4), k * 4); });
      u.geometry.setAttribute('fan', new InstancedBufferAttribute(own, 4)); u.computeBoundingSphere(); u.userData.all = wet.length; m.add(u);
    }
    if (this.#share < 1) this.share(this.#share);
    return (this.meshes[part] = m);
  }
  /** Those who work beside the pitch: photos like the fans, and the benches feel with their team */
  beside(all: readonly Post[]): InstancedMesh {
    const { home, away, coats = 0.26 } = this.#fans, cold = coats > 0.45, n = all.length, m = new InstancedMesh(this.#shape.clone(), this.#material, n), first = new Float32Array(n * 3), second = new Float32Array(n * 3), who = new Float32Array(n * 4), fan = new Float32Array(n * 4), at = new Matrix4(), c = new Color();
    all.forEach((p, i) => {
      const of_ = WORKS[p.kind], /* hats are for the cold */ as = cold && of_.warm ? of_.warm : of_.as, size = p.kind === 'ball' ? 0.84 : 0.97 + ((i * 0.618) % 1) * 0.07, shirt = (p.side ? away : home)[0], r = (i * 0.618 + 0.1) % 1;
      m.setMatrixAt(i, at.makeRotationY(p.turn).scale(V.set(size, size, size)).setPosition(p.x, p.y, p.z));
      c.set(p.kind === 'bench' ? shirt : of_.colour).multiplyScalar(0.9 + r * 0.16).toArray(first, i * 3); c.set('#20242c').toArray(second, i * 3);
      who.set([as[i % as.length]!, i % 2, 1, 1], i * 4); fan.set([r, p.side + 2, of_.moved ? 0.1 + r * 0.6 : 9, of_.stands ? 1 : 0], i * 4);
    });
    for (const [k, a, size] of [['first', first, 3], ['second', second, 3], ['who', who, 4], ['fan', fan, 4]] as const) m.geometry.setAttribute(k, new InstancedBufferAttribute(a, size));
    m.receiveShadow = true; m.computeBoundingSphere(); m.boundingSphere!.radius += 2.5; return m;
  }
  get size(): number { return this.meshes.reduce((a, m) => a + (m?.count ?? 0), 0); }
  /** A slower computer draws only this share of them. They are in random order, so it thins out evenly. */
  share(v: number): void { this.#share = v; for (const m of this.meshes) if (m) for (const x of [m, ...(m.children as InstancedMesh[])]) if (x.userData.all) x.count = Math.ceil((x.userData.all as number) * this.#share); }
  tint(c: Color): void { this.#material.color.copy(c); this.#brolly.color.copy(c); }
  update(dt: number, mood: Mood): void { this.#u.time.value = (this.#u.time.value + dt) % 1000; for (const k of ['joy', 'tense', 'gloom', 'groans', 'gone', 'scarves'] as const) this.#u[k].value = mood[k]; }
}
const V = new Vector3();
/** `as`: which of the people in fans.ts. `moved`: he gets up, claps and despairs with his team. */
const WORKS: Record<Post['kind'], { as: readonly number[]; /** when it is cold */ warm?: readonly number[]; colour: string; stands: boolean; moved: boolean }> = {
  bench: { as: [0, 5, 11, 12, 7], colour: '', stands: false, moved: true }, boss: { as: [11, 0], warm: [3, 9], colour: '#232a35', stands: true, moved: true },
  photo: { as: [9, 6, 3, 10], colour: '#e07a2c', stands: false, moved: false }, ball: { as: [10, 5, 6], colour: '#2f6fd0', stands: true, moved: false }, steward: { as: [3, 9, 6, 1], colour: '#e6ee35', stands: true, moved: false },
};
