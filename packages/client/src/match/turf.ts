/** The pitch: mown stripes, lines, blades of grass, worn places, water, mud and snow. All of it is worked out on the graphics card for each point of the picture, so it is sharp from every camera. */
import { type Color, Color as Paint, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, RGBAFormat } from 'three';
import type { Climate } from './climate.ts';

/** a square piece of grass that fits onto itself: blades in red, patches in green, smaller patches in blue */
export const TILE = 512;
let made: Uint8Array | undefined;
export function tile(): Uint8Array {
  if (made) return made;
  let seed = 7; const chance = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32), out = new Uint8Array(TILE * TILE * 4), blades = new Float32Array(TILE * TILE).fill(0.12), wrap = (v: number) => ((v % TILE) + TILE) % TILE;
  // each blade is dark at its root and light at its tip, and lies over the ones before it
  for (let i = 0; i < 15000; i++) {
    let x = chance() * TILE, y = chance() * TILE, way = chance() * Math.PI * 2; const long = 7 + chance() * 11, light = 0.45 + chance() * 0.55, bend = (chance() - 0.5) * 0.14;
    for (let k = 0; k < long; k++) { blades[Math.floor(wrap(y)) * TILE + Math.floor(wrap(x))] = light * (0.3 + (0.7 * k) / long); x += Math.cos(way); y += Math.sin(way); way += bend; }
  }
  const mean = blades.reduce((a, b) => a + b, 0) / blades.length;
  const patches = (first: number): Float32Array => {
    const all = new Float32Array(TILE * TILE); let share = 0.5;
    for (let n = first; n <= first * 8; n *= 2, share /= 2) {
      const knots = Float32Array.from({ length: n * n }, chance), soft = (v: number) => v * v * (3 - 2 * v);
      for (let y = 0; y < TILE; y++) { const v = (y / TILE) * n, j = Math.floor(v), b = soft(v - j), r0 = j * n, r1 = ((j + 1) % n) * n; for (let x = 0; x < TILE; x++) { const u = (x / TILE) * n, i = Math.floor(u), a = soft(u - i), i1 = (i + 1) % n, top = knots[r0 + i]! + (knots[r0 + i1]! - knots[r0 + i]!) * a, low = knots[r1 + i]! + (knots[r1 + i1]! - knots[r1 + i]!) * a; all[y * TILE + x]! += (top + (low - top) * b) * share; } }
    }
    return all;
  }, wide = patches(6), small = patches(24);
  for (let i = 0; i < blades.length; i++) { out[i * 4] = Math.min(255, (blades[i]! / mean) * 127); out[i * 4 + 1] = Math.min(255, wide[i]! * 272); out[i * 4 + 2] = Math.min(255, small[i]! * 272); out[i * 4 + 3] = 255; }
  return (made = out);
}
/** How worn the grass is in front of the goals, from 0 to 1: new in August, at its worst when the winter is over */
const WORN = [0.74, 0.88, 0.94, 0.9, 0.86, 0, 0, 0.03, 0.13, 0.27, 0.43, 0.6];
export function wornOn(date: string): number { const m = Number(date.slice(5, 7)) - 1, d = Number(date.slice(8, 10)), a = WORN[m]!, b = WORN[(m + 1) % 12]!; return b < a - 0.5 || a === 0 ? a : a + ((b - a) * (d - 1)) / 31; }

const NOISE = 'float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}';
/** metres from the middle of the pitch. `cov`: how much of a point of the picture a line covers, when the point is `w` metres wide. */
const FIELD = `uniform float uWorn, uStand; uniform sampler2D uPatch;
  float cov(float d, float h, float w){ return clamp((h - d) / w + .5, 0., 1.) - clamp((-h - d) / w + .5, 0., 1.); }
  float upto(float d, float w){ return clamp((.06 - d) / w + .5, 0., 1.); }
  float ring(vec2 p, float r, vec2 a, vec2 b, float h){ float l = max(length(p), 1e-4); vec2 n = p / l; return cov(l - r, h, max(length(vec2(dot(n, a), dot(n, b))), .004)); }
  float band(float x, float wide, float w){ float u = fract(x / (2. * wide)), d = (u < .5 ? min(u, .5 - u) : -min(u - .5, 1. - u)) * 2. * wide; return clamp(d / max(w, .11), -1., 1.); }`;
const PATTERNS = [
  'float mown = band(at.x + 52.5 + wave, 7.5, w.x) * up;',
  'float mown = band(at.y + 34. + wave, 6.8, w.y) * along;',
  'float mown = band(at.x + 52.5 + wave, 7.5, w.x) * up * .72 + band(at.y + 34. + wave, 6.8, w.y) * along * .55;',
  'float mown = band(at.x + 52.5 + wave, 105. / 22., w.x) * up;',
];
/** Blades, only as near as they can be seen. Close to the camera they stand up: it follows your eye down through 3 centimetres of grass until it meets one. */
const BLADES = `
  float small = min(length(ax), length(ay)), seen = 1. - smoothstep(.018, .03, small), close = uStand * (1. - smoothstep(.007, .018, small));
  if (seen > .01) {
    float flat_ = close < .99 ? mix(.5, textureGrad(map, at / 1.6, ax / 1.6, ay / 1.6).r, seen) : .5; fine = flat_;
    if (close > .01) {
      float lod = max(0., log2(small * 270.)) - .4, tuft = .55 + .9 * textureLod(uPatch, at.yx / 1.3 + .2, lod + .4).b, met = 0.; vec2 lean = to * min(length(at - cam) / max(cameraPosition.y, .2), 8.) * .03;
      for (int i = 0; i < 7; i++) { float high = 1. - float(i) / 7.; if (textureLod(map, (at - lean * high) / 1.9, lod).r * tuft > high * .8 + .08) { met = high; break; } }
      fine = mix(flat_, clamp(met * .86 + (tuft - 1.) * .25, 0., 1.), close);
    }
  }`;
const surface = (pattern: number, solid: boolean) => `
  vec2 at = (vMapUv - .5) * vec2(117., 80.), q = abs(at), ax = dFdx(at), ay = dFdy(at), w = max(vec2(length(vec2(ax.x, ay.x)), length(vec2(ax.y, ay.y))), .004);
  vec4 wide = texture2D(uPatch, at / 31.), some = texture2D(uPatch, at.yx / 6.7 + .37); vec2 cam = vec2(cameraPosition.x, -cameraPosition.z), to = normalize(at - cam); float fine = .5;
${solid ? BLADES : ''}
  // the mower bends the grass away from you or towards you. So the stripes are strongest along their length, and light and dark change places from the other side.
  float wave = (some.b - .5) * .16;
  float up = (.4 + .6 * abs(to.y)) * (1. - 2. * smoothstep(30., 40., cam.y)), along = (.4 + .6 * abs(to.x)) * (1. - 2. * smoothstep(42., 52., abs(cam.x)) * step(0., cam.x));
  ${PATTERNS[pattern]}
  float inside = step(q.x, 52.56) * step(q.y, 34.06); mown *= inside;
  vec3 turf_ = vec3(.0605, .260, .0885) * (1. + mown * vec3(.12, .1, .13)) * mix(.86, 1., inside);
${solid ? `
  turf_ *= mix(vec3(1.42, 1.0, .62), vec3(1.98, 1.24, .84), clamp((wide.g * .55 + some.g * .45 - .5) * 1.7 + .5, 0., 1.)) * mix(.42, 1.5, fine);` : ''}
  // worn: pale first, then bare
  float bare = 0.; if (uWorn > .01) { float used = max(max(exp(-pow(max(49.2 - q.x, 0.), 2.) / 7. - pow(max(q.x - 52.2, 0.), 2.) / .8 - at.y * at.y / 12.), .6 * exp(-dot(q - vec2(41.5, 0.), q - vec2(41.5, 0.)) / 1.1)), max(.62 * exp(-dot(at, at) / 5.), .5 * exp(-pow(q.y - 35., 2.) / .25) * step(at.x * at.y, 0.) * step(q.x, 51.))) * uWorn;
  float pale = smoothstep(.12, .75, used + (some.g - .5) * .5 * step(.02, used)); bare = smoothstep(.55, .95, used + (some.b - .5) * .7 + (some.g - .5) * .4 + (fine - .5) * .25);
  turf_ = mix(turf_, vec3(.225, .25, .085) * mix(.55, 1.4, fine), pale * .62); turf_ = mix(turf_, vec3(.15, .118, .068) * mix(.75, 1.25, some.b * .6 + fine * .4), bare * .85); }
  // the lines, 12 centimetres wide
  vec2 sg = vec2(at.x < 0. ? -1. : 1., at.y < 0. ? -1. : 1.), qa = ax * sg, qb = ay * sg; float rag = (some.b - .5) * .012 + (fine - .5) * .016, h = .06 + rag;
  float mark = max(cov(q.x - 52.5, h, w.x) * upto(q.y - 34., w.y), cov(q.y - 34., h, w.y) * upto(q.x - 52.5, w.x));
  if (q.x < 26.) mark = max(mark, max(cov(at.x, h, w.x) * upto(q.y - 34., w.y), max(ring(at, 9.15, ax, ay, h), ring(at, 0., ax, ay, .12 + rag)))); // the spots are as big as the ball
  else if (q.y < 22.) {
    vec2 p = q - vec2(41.5, 0.);
    mark = max(mark, max(cov(q.x - 36., h, w.x) * upto(q.y - 20.16, w.y), cov(q.y - 20.16, h, w.y) * upto(36. - q.x, w.x) * upto(q.x - 52.5, w.x)));
    mark = max(mark, max(cov(q.x - 47., h, w.x) * upto(q.y - 9.16, w.y), cov(q.y - 9.16, h, w.y) * upto(47. - q.x, w.x) * upto(q.x - 52.5, w.x)));
    mark = max(mark, max(ring(p, 9.15, qa, qb, h) * upto(q.x - 36., w.x), ring(p, 0., qa, qb, .12 + rag)));
  } else mark = max(mark, ring(q - vec2(52.5, 34.), 1., qa, qb, h) * inside);
  // a thin far line still has to be white, and the paint lies on blades
  mark = 1. - pow(1. - min(mark, 1.), 1.7); mark *= mix(1., .9, smoothstep(.35, .7, some.g)) * (1. - .5 * bare);
  diffuseColor.rgb = mix(turf_, vec3(.88, .9, .9) * mix(.8, 1.2, fine), mark);`;
const PARTS = `uniform float uWet, uMud, uWhite, uRain, uTime, uLamps; uniform vec3 uSheen;
  float box(vec2 q, vec2 a, vec2 b){ vec2 d = max(a - q, q - b); return abs(length(max(d, 0.)) + min(max(d.x, d.y), 0.)); }
  float lines(vec2 q){ float d = min(box(q, vec2(-52.5, -34.), vec2(52.5, 34.)), q.x); d = min(d, box(q, vec2(36., -20.16), vec2(52.5, 20.16))); d = min(d, box(q, vec2(47., -9.16), vec2(52.5, 9.16))); d = min(d, abs(length(q) - 9.15)); if (q.x < 36.) d = min(d, abs(length(q - vec2(41.5, 0.)) - 9.15)); return min(d, length(q - vec2(41.5, 0.))); }`;
const GROUND = `
  float trod = max(exp(-pow(q.x - 49.5, 2.) / 16. - at.y * at.y / 26.), max(.72 * exp(-dot(at, at) / 70.), .36 * exp(-at.y * at.y / 160.))); float rough = ns(at * .7) * .55 + ns(at * 2.6 + 7.) * .3 + ns(at * 9.) * .15, churn = 0.;
  if (uMud > .01) { churn = smoothstep(1.22 - uMud * .62, 1.62 - uMud * .62, trod + rough * .85) * step(q.x, 52.6); vec3 soil = mix(vec3(.096, .065, .037), vec3(.18, .128, .075), ns(at * 5.) * .7 + ns(at * 21.) * .3); diffuseColor.rgb = mix(diffuseColor.rgb, soil * mix(1., 1.9, mark), churn * mix(.94, .6, mark)); }
  if (uWhite > .01) { float d = lines(q), out_ = max(q.x - 52.5, q.y - 34.), swept = out_ > 0. ? smoothstep(.35, .8, out_) : smoothstep(.22, .5, d); float cover = out_ > 0. ? .95 : clamp(.2 + rough * .75 - trod * .5, 0., .72); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .83, .89) * (.92 + .1 * ns(at * 17.)), uWhite * cover * swept); }
  diffuseColor.rgb *= 1. - .4 * uWet * (1. - .5 * mark);`;
const SHINE = `
  if (uWet > .02) {
    vec3 spot = vec3(at.x, 0., -at.y), eye = normalize(cameraPosition - spot); float near = 1. - smoothstep(.02, .12, fwidth(at.x) + fwidth(at.y));
    vec3 up = normalize(vec3((ns(at * 3.1) - .5) * .035, 1., (ns(at * 3.1 + 40.) - .5) * .035));
    // drops make rings
    if (uRain > .01 && near > .01) { vec2 cell = floor(at * 1.7), in_ = fract(at * 1.7) - .5; float beat = uTime * 1.3 + hs(cell) * 9., t = fract(beat), h = hs(cell + floor(beat)); vec2 c = (vec2(hs(cell + 3.7 + floor(beat)), h) - .5) * .5; float r = length(in_ - c), ring = smoothstep(.05, 0., abs(r - t * .3)) * (1. - t) * step(1. - uRain * .8, h); outgoingLight += uSheen * ring * near * .22; }
    float glance = pow(1. - clamp(dot(eye, up), 0., 1.), 4.), pool = smoothstep(.42, .8, ns(at * .33 + 11.) * .6 + ns(at * 1.3) * .4); vec3 back = reflect(-eye, up);
    outgoingLight = mix(outgoingLight, uSheen, clamp(uWet * glance * mix(.75, 1.1, max(pool, churn)), 0., .72));
    for (int i = 0; i < 4; i++) { vec3 m = normalize(vec3(i < 2 ? -66. : 66., 31., i % 2 == 0 ? -52. : 52.) - spot); outgoingLight += vec3(1., .97, .9) * pow(max(dot(back, m), 0.), 34.) * uLamps * uWet * mix(.05, .13, pool); }
  }`;
/** paint is white under every light: it keeps the brightness and loses most of the colour */
const WHITE = '\n outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.2126, .7152, .0722))) * vec3(.985, 1., 1.), .8 * mark);\n';
export interface Turf { field: Mesh; /** grass blades, for a picture with 3D players in it */ blades(on: boolean): void; /** fewer looks at the grass for each point, on a slow computer */ simple(yes: boolean): void; set(c: Climate, sheen: Color, lamps: number): void; update(dt: number): void }
/** `pattern`: how it is mown. `worn`: from 0 to 1. */
export function turfOf(pattern: number, worn: number): Turf {
  const map = new DataTexture(tile(), TILE, TILE, RGBAFormat); map.wrapS = map.wrapT = RepeatWrapping; map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  const patch = map.clone(); patch.anisotropy = 1; patch.needsUpdate = true;
  const u = { uWorn: { value: worn }, uStand: { value: 1 }, uPatch: { value: patch }, uWet: { value: 0 }, uMud: { value: 0 }, uWhite: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 }, uLamps: { value: 0 }, uSheen: { value: new Paint() } }, m = new MeshLambertMaterial({ map }), field = new Mesh(new PlaneGeometry(117, 80), m);
  field.rotation.x = -Math.PI / 2; m.addEventListener('dispose', () => patch.dispose());
  let solid = false, weather = false;
  const make = () => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FIELD}${weather ? NOISE + PARTS : ''}`).replace('#include <map_fragment>', `${surface(pattern, solid)}${weather ? GROUND : ''}`).replace('#include <opaque_fragment>', `${WHITE}${weather ? SHINE : ''}\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `turf/${pattern}/${solid}/${weather}`; m.needsUpdate = true;
  };
  make();
  return {
    field,
    blades: (on) => { if (on === solid) return; solid = on; make(); },
    simple: (yes) => { u.uStand.value = yes ? 0 : 1; const a = yes ? 2 : 8; if (map.anisotropy === a) return; map.anisotropy = a; map.needsUpdate = true; },
    set: (c, sheen, lamps) => {
      u.uWet.value = c.wet; u.uMud.value = c.mud; u.uWhite.value = c.white; u.uRain.value = c.rain; u.uLamps.value = lamps; u.uSheen.value.copy(sheen);
      const on = c.wet + c.mud + c.white > 0.02; if (on !== weather) { weather = on; make(); }
    },
    update: (dt) => { u.uTime.value = (u.uTime.value + dt) % 600; },
  };
}
