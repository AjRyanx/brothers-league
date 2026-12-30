/** Rain and snow in the air, and the small clouds: spray from the ball and breath. Each is one call to the graphics card. */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type PerspectiveCamera, Points, ShaderMaterial, Vector3 } from 'three';
import type { Climate } from './climate.ts';

/** drops and flakes live in a box around the camera, and whoever leaves it on one side comes back on the other */
const BOX = 56, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';
export class Falling {
  readonly mesh: Mesh; /** where the wind blows, in radians */ blows = 0; #m: ShaderMaterial; #g = new InstancedBufferGeometry(); #way = new Vector3(); #drift = new Vector3(); #all: number; #time = 0; #wind: number; #fall: number;
  constructor(c: Climate) {
    const snow = c.snow > 0, n = (this.#all = snow ? 30000 : Math.round(9000 + 17000 * c.rain)), seed = new Float32Array(n * 4); let k = 7; const rnd = () => (k = (k * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < seed.length; i++) seed[i] = rnd();
    this.#g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.#g.setAttribute('seed', new InstancedBufferAttribute(seed, 4)); this.#g.setIndex([0, 1, 2, 0, 2, 3]); this.#g.instanceCount = n;
    this.#wind = snow ? Math.min(4, 0.6 + c.wind * 0.25) : c.wind * 0.42; this.#fall = snow ? 1.5 : 10.5;
    this.#m = new ShaderMaterial({
      transparent: true, depthWrite: false, defines: snow ? { SNOW: 1 } : {},
      uniforms: { drift: { value: this.#drift }, corner: { value: new Vector3() }, way: { value: this.#way }, time: { value: 0 }, px: { value: 0.001 }, tint: { value: new Color('#fff') }, much: { value: snow ? 0.92 : 0.2 + 0.12 * c.rain } },
      vertexShader: `attribute vec4 seed; uniform vec3 drift, corner, way; uniform float time, px; varying vec2 at; varying float see;
  void main() {
    vec3 p = mod(seed.xyz * ${BOX}. + drift * (.85 + .3 * seed.w) - corner, ${BOX}.) + corner; float edge = smoothstep(0., 6., min(min(p.x - corner.x, corner.x + ${BOX}. - p.x), min(p.z - corner.z, corner.z + ${BOX}. - p.z)));
    #ifdef SNOW
      p.x += sin(time * (.6 + seed.w) + seed.x * 40.) * .35; p.z += cos(time * (.5 + seed.w) + seed.z * 40.) * .35;
    #endif
    vec3 to = cameraPosition - p; float d = length(to); at = position.xy;
    #ifdef SNOW
      float real = .018 + .026 * seed.w, r = max(real, d * px); see = edge * smoothstep(.7, 2.5, d) * mix(1., real / r, .55);
      vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * r;
    #else
      float real = .006, r = max(real, d * px * .55); see = edge * smoothstep(1., 4., d) * mix(1., real / r, .6);
      vec3 along = normalize(way), side = normalize(cross(along, to)); vec4 v = viewMatrix * vec4(p + along * position.y * (.3 + .3 * seed.w) + side * position.x * r, 1.);
    #endif
    if (p.y < .05) see = 0.;
    gl_Position = see > 0. ? projectionMatrix * v : vec4(2., 2., 2., 1.);
  }`,
      fragmentShader: `uniform vec3 tint; uniform float much; varying vec2 at; varying float see;
  void main() {
    #ifdef SNOW
      float a = smoothstep(1., .35, length(at));
    #else
      float a = (1. - abs(at.x) * .5) * (1. - at.y * at.y);
    #endif
    gl_FragColor = vec4(tint, a * see * much);
    ${END}
  }`,
    });
    this.mesh = new Mesh(this.#g, this.#m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  tint(c: Color): void { (this.#m.uniforms.tint!.value as Color).copy(c); }
  update(dt: number): void {
    this.#time = (this.#time + dt) % 6000; this.#m.uniforms.time!.value = this.#time;
    // it blows in gusts
    const blow = this.#wind * (1 + 0.25 * Math.sin(this.#time * 0.7) + 0.15 * Math.sin(this.#time * 1.9));
    this.#way.set(blow * Math.cos(this.blows), -this.#fall, blow * Math.sin(this.blows)); this.#drift.addScaledVector(this.#way, dt);
    if (this.#drift.length() > 30000) this.#drift.set(0, 0, 0);
  }
  /** before every picture: the box goes where this camera looks. `points`: how high the picture is. */
  aim(eye: PerspectiveCamera, points: number): void {
    eye.getWorldDirection(V); const u = this.#m.uniforms;
    (u.corner!.value as Vector3).copy(eye.position).addScaledVector(V, BOX * 0.46).addScalar(-BOX / 2); u.px!.value = (2 * Math.tan((eye.fov * Math.PI) / 360)) / Math.max(1, points);
  }
  /** a slower computer gets less of it */
  fewer(): boolean { if (this.#g.instanceCount < this.#all * 0.3) return false; this.#g.instanceCount = Math.ceil(this.#g.instanceCount / 2); return true; }
}
/** Small soft clouds and drops that fly a little and are gone */
const MANY = 320;
export class Puffs {
  readonly points: Points; #at = new Float32Array(MANY * 3); #paint = new Float32Array(MANY * 4); #size = new Float32Array(MANY); #v = new Float32Array(MANY * 3); #life = new Float32Array(MANY); #long = new Float32Array(MANY).fill(1); #from = new Float32Array(MANY); #to = new Float32Array(MANY); #dense = new Float32Array(MANY); #heavy = new Float32Array(MANY); #next = 0; #m: ShaderMaterial; #busy = false;
  constructor() {
    const g = new BufferGeometry(), a = (d: Float32Array, n: number) => new BufferAttribute(d, n).setUsage(DynamicDrawUsage);
    g.setAttribute('position', a(this.#at, 3)); g.setAttribute('paint', a(this.#paint, 4)); g.setAttribute('size', a(this.#size, 1));
    this.#m = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { high: { value: 700 } },
      vertexShader: 'attribute vec4 paint; attribute float size; uniform float high; varying vec4 c; void main() { c = paint; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = paint.a > 0. ? projectionMatrix * v : vec4(2., 2., 2., 1.); gl_PointSize = max(1.5, size * high * projectionMatrix[1][1] / -v.z); }',
      fragmentShader: `varying vec4 c; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c.rgb, c.a * smoothstep(1., .1, r)); ${END}\n}` });
    this.points = new Points(g, this.#m); this.points.frustumCulled = false; this.points.renderOrder = 6; this.points.visible = false;
  }
  /** `size`: across, when it begins and when it is gone. `heavy`: 1 falls as a stone, 0 floats. */
  add(at: Vector3, v: Vector3, long: number, size: readonly [number, number], colour: Color, dense: number, heavy: number): void {
    const i = this.#next; this.#next = (i + 1) % MANY;
    at.toArray(this.#at, i * 3); v.toArray(this.#v, i * 3); colour.toArray(this.#paint, i * 4); this.#life[i] = this.#long[i] = long; this.#from[i] = size[0]; this.#to[i] = size[1]; this.#dense[i] = dense; this.#heavy[i] = heavy; this.#busy = true;
  }
  update(dt: number): void {
    if (!this.#busy) return;
    let some = false;
    for (let i = 0; i < MANY; i++) {
      const left = (this.#life[i] = Math.max(0, this.#life[i]! - dt)), w = 1 - left / this.#long[i]!, k = i * 3;
      if (!left) { this.#paint[i * 4 + 3] = 0; continue; }
      some = true; const heavy = this.#heavy[i]!, slow = heavy ? 1 : 1 - Math.min(1, dt * 0.9);
      this.#v[k + 1]! -= 9.8 * heavy * dt; for (let c = 0; c < 3; c++) { this.#v[k + c]! *= slow; this.#at[k + c]! += this.#v[k + c]! * dt; }
      if (heavy && this.#at[k + 1]! < 0) this.#life[i] = 0;
      this.#size[i] = this.#from[i]! + (this.#to[i]! - this.#from[i]!) * w; this.#paint[i * 4 + 3] = this.#dense[i]! * (heavy ? 1 - w * w : Math.min(1, w * 6) * (1 - w));
    }
    for (const n of ['position', 'paint', 'size']) this.points.geometry.getAttribute(n).needsUpdate = true;
    this.points.visible = this.#busy = some;
  }
  aim(points: number): void { this.#m.uniforms.high!.value = points / 2; }
}
const V = new Vector3();
