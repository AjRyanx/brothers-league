/** The sky and the light over the ground. sun.ts says what they are like, this shows it: the colours of the hour, clouds that fit the weather and drift with the wind, the sun, the stars, and hills far away. */
import { BackSide, BufferAttribute, BufferGeometry, Color, DataTexture, DirectionalLight, Group, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, Points, PointsMaterial, RepeatWrapping, RGFormat, SphereGeometry, SRGBColorSpace, Vector2, Vector3 } from 'three';
import type { Climate } from './climate.ts';
import type { Light, Rgb } from './sun.ts';

export const paint = (c: Color, v: Rgb): Color => c.setRGB(v[0], v[1], v[2], SRGBColorSpace);
/** How much of the sky the clouds cover. A clear day has a few white ones, and in fog there is nothing to see. */
export const covered = (c: Pick<Climate, 'grey' | 'haze'>): number => (c.haze > 0.9 ? 0 : 0.3 + 0.62 * c.grey);
const SIDE = 256;
/** Two kinds of cloud in one picture that repeats without a seam: heaps in red, fine threads in green */
export function heaps(side = SIDE): Uint8Array {
  const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, ease = (t: number) => t * t * (3 - 2 * t);
  const soft = (u: number, v: number, n: number, s: number) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j), at = (p: number, q: number) => hash(p % n, q % n, s); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  const out = new Uint8Array(side * side * 2);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const u = x / side, v = y / side; let heap = 0, thread = 0, w = 0.5;
    for (let o = 0; o < 5; o++) { heap += w * (o ? 1 - Math.abs(soft(u, v, 4 << o, o) * 2 - 1) : soft(u, v, 4, 0) * 1.1); thread += w * soft(u, v, 5 << o, 20 + o); w /= 2; }
    out[(y * side + x) * 2] = Math.min(255, heap * 255); out[(y * side + x) * 2 + 1] = Math.min(255, thread * 263);
  }
  return out;
}
export class Sky {
  readonly group = new Group();
  #sun = new DirectionalLight('#fff', 0); #lamps = new DirectionalLight('#f1f6ff', 0); #air = new HemisphereLight('#fff', '#fff', 1); #dome: Mesh; #stars: Points; #wind = new Vector2();
  #u = { uLow: { value: new Color() }, uTop: { value: new Color() }, uGlow: { value: new Color() }, uLit: { value: new Color() }, uDim: { value: new Color() }, uFar: { value: new Color() }, uSun: { value: new Vector3(0, 1, 0) }, uAt: { value: new Vector3(0, 1, 0) }, uWarm: { value: 0 }, uDisc: { value: 0 }, uCover: { value: 0.3 }, uHills: { value: 1 }, uDrift: { value: new Vector2() }, uHeaps: { value: undefined as DataTexture | undefined }, /** 0 for the light on skin and boots, which clouds do not change */ uSeen: { value: 1 } };
  /** for whoever gives the men a real shadow, see men.ts */
  get lights(): { dome: Mesh; sun: DirectionalLight; lamps: DirectionalLight; air: HemisphereLight } { return { dome: this.#dome, sun: this.#sun, lamps: this.#lamps, air: this.#air }; }
  /** the sky without clouds, sun and hills, while `then` looks at it */
  plain<T>(then: () => T): T { this.#u.uSeen.value = 0; try { return then(); } finally { this.#u.uSeen.value = 1; } }
  constructor() {
    const t = new DataTexture(heaps(), SIDE, SIDE, RGFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.#u.uHeaps.value = t;
    const paper = new MeshBasicMaterial({ side: BackSide, fog: false, depthWrite: false });
    paper.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.#u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWay = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWay; uniform vec3 uLow, uTop, uGlow, uLit, uDim, uFar, uSun, uAt; uniform float uWarm, uDisc, uCover, uHills, uSeen; uniform vec2 uDrift; uniform sampler2D uHeaps;
float heap(vec2 p) { return texture2D(uHeaps, p).r * 0.7 + texture2D(uHeaps, p * 3.1 + 0.37).r * 0.3; }`).replace('#include <color_fragment>', `vec3 way = normalize(vWay); float up = max(0.0, way.y);
vec3 air = mix(mix(uLow, uTop, pow(min(1.0, up * 1.9), 0.7)), uGlow, min(1.0, pow(max(0.0, dot(way, uSun)), 7.0) * uWarm));
if (uSeen > 0.5 && way.y > -0.02) {
  float near_ = max(0.0, dot(way, uAt)), hidden = 0.0;
  air += uGlow * uDisc * (pow(near_, 60.0) * 0.16 + pow(near_, 700.0) * 0.5);
  if (uCover > 0.01 && way.y > 0.015) {
    // the clouds hang flat over the ground, so they crowd together far away
    vec2 p = way.xz / (up + 0.13) * 0.19 + uDrift, to = uAt.xz * 0.02; float edge = mix(0.7, 0.24, uCover);
    float n = heap(p), body = max(smoothstep(edge, edge + 0.11, n), /* no blue in rain or snow */ smoothstep(0.75, 0.81, uCover)), thick = smoothstep(edge, edge + 0.42, n), side = clamp((n - heap(p + to)) * 4.5 + 0.62, 0.0, 1.0);
    float thread = smoothstep(0.52, 0.9, texture2D(uHeaps, p * vec2(0.55, 1.5) + uDrift * 0.4 + 0.2).g) * 0.3 * (1.0 - uCover);
    vec3 cloud = mix(uDim, uLit, side * (1.0 - 0.55 * thick * uCover)) + uGlow * uDisc * pow(near_, 14.0) * 0.22 * (1.0 - thick);
    float seen = smoothstep(0.015, 0.11, way.y); hidden = body * 0.94 * seen;
    air = mix(air, uLit, thread * seen); air = mix(air, cloud, hidden);
  }
  air += (uGlow * 5.0 + 1.0) * uDisc * smoothstep(0.99988, 0.99996, near_) * (1.0 - hidden);
  // hills far away, lost in the haze at their feet
  float round_ = atan(way.z, way.x) * 0.159155 + 0.5, back = 0.02 + 0.05 * texture2D(uHeaps, vec2(round_ * 2.0, 0.31)).g, front = 0.004 + 0.045 * texture2D(uHeaps, vec2(round_ * 3.0, 0.77)).g;
  air = mix(air, mix(uLow, uFar, 0.34), uHills * smoothstep(back + 0.0015, back - 0.0015, way.y) * smoothstep(-0.02, 0.03, way.y));
  air = mix(air, mix(uLow, uFar, 0.6), uHills * smoothstep(front + 0.0015, front - 0.0015, way.y) * smoothstep(-0.02, 0.025, way.y));
}
// a grain too fine to see, or the colours would lie in rings
diffuseColor.rgb = max(vec3(0.0), air * (1.0 + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012));`);
    };
    this.#dome = new Mesh(new SphereGeometry(420, 32, 20), paper); this.#dome.renderOrder = -1;
    // stars lie anywhere, most of them faint
    const at: number[] = [], shine: number[] = [], s = new BufferGeometry(); let n = 4711; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 420; i++) { const a = rnd() * Math.PI * 2, y = 0.1 + rnd() * 0.88, r = Math.sqrt(1 - y * y), b = 0.25 + 0.75 * rnd() ** 3; at.push(Math.cos(a) * r * 400, y * 400, Math.sin(a) * r * 400); shine.push(b, b, b); }
    s.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); s.setAttribute('color', new BufferAttribute(Float32Array.from(shine), 3));
    this.#stars = new Points(s, new PointsMaterial({ color: '#d5def2', vertexColors: true, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false }));
    this.#lamps.position.set(-30, 80, 40);
    this.group.add(this.#dome, this.#stars, this.#sun, this.#lamps, this.#air);
  }
  end(): void { this.#u.uHeaps.value?.dispose(); }
  weather(c: Climate): void { this.#u.uCover.value = covered(c); this.#u.uHills.value = Math.max(0, 1 - c.haze * 2.2); this.#wind.set(-Math.cos(c.blows), -Math.sin(c.blows)).multiplyScalar(c.wind * 0.00016); }
  update(dt: number): void { this.#u.uDrift.value.addScaledVector(this.#wind, dt); }
  set(l: Light): void {
    const u = this.#u, low = paint(u.uLow.value, l.low), top = paint(u.uTop.value, l.top), sun = paint(new Color(), l.sun), bright = Math.min(1, l.power / 2.6), flat = Math.hypot(l.from[0], l.from[2]) || 1, high = Math.tan((l.high * Math.PI) / 180);
    paint(u.uGlow.value, l.glow); u.uWarm.value = l.warm; u.uSun.value.set(...l.from).normalize(); u.uAt.value.set(l.from[0] / flat, high, l.from[2] / flat).normalize(); u.uDisc.value = bright * Math.min(1, Math.max(0, (l.high + 1) / 2));
    // clouds: white by day, the colour of the sun when it is low, and grey under a grey sky
    const grey = u.uCover.value; u.uLit.value.copy(low).lerp(sun.lerp(new Color('#ffffff'), 0.75 * Math.min(1, Math.max(0, (l.high - 8) / 12))), 0.75 * bright * (1 - grey * 0.6)).multiplyScalar(1 + 0.12 * bright); u.uDim.value.copy(low).lerp(top, 0.45).multiplyScalar(0.84 - 0.12 * grey);
    if (l.high < 6 && l.high > -7) u.uLit.value.lerp(paint(new Color(), l.glow), 0.45 * (1 - grey));
    paint(u.uFar.value, l.land).multiply(paint(new Color(), l.town)).lerp(top, 0.4);
    this.#sun.position.set(...l.from); this.#sun.intensity = l.power; paint(this.#sun.color, l.sun);
    this.#lamps.intensity = 2.1 * l.lamps;
    paint(this.#air.color, l.air); paint(this.#air.groundColor, l.earth); this.#air.intensity = l.fill;
    this.#stars.visible = l.stars > 0; (this.#stars.material as PointsMaterial).opacity = 0.8 * l.stars;
  }
}
