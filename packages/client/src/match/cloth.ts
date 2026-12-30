/**
 * Shirt and shorts move like cloth. For the eye only.
 * How they hang and swing is worked out in drape.ts, for men who are near enough to see it. Here the graphics card moves every point
 * of the cloth by that, lets it beat a little at a loose edge, and folds it where his body bends.
 * What the card needs travels behind his bones, in the same picture, so shirts can share their material.
 */
import { type Bone, Matrix4, type Material, MeshDepthMaterial, Quaternion, Vector3, Vector4 } from 'three';
import { Drape } from './drape.ts';
import type { Man } from './man.ts';
import { TEMPO } from './motion.ts';

const Q = new Quaternion(), P = new Quaternion(), M = new Matrix4(), A = new Vector3();
const turn = (of: Bone, from: Bone): Quaternion => Q.setFromRotationMatrix(M.extractRotation(from.matrixWorld)).invert().multiply(P.setFromRotationMatrix(M.extractRotation(of.matrixWorld)));
/** how many numbers go to the graphics card for each man, before those of his clothes */
export const CLOTH = 32;

export class Cloth {
  readonly drape = new Drape(); #was = new Vector3(); #wind = new Vector3(); #fresh = true; #time = 0;
  cut(): void { this.#fresh = true; this.drape.cut(); }
  /** After he has taken his pose. `calm`: he is too far away, or the match runs too fast, to see cloth move. `plain`: far enough that it need not swing. */
  step(man: Man, dt: number, calm = false, plain = false): void {
    const out = man.loose; if (calm) { if (out[27]) out.fill(0); this.drape.still(man); this.#fresh = true; return; }
    const t = Math.min(0.1, dt * TEMPO), inv = man.group.getWorldQuaternion(new Quaternion()).invert();
    if (plain) this.drape.still(man); else this.drape.step(man, t);
    A.setFromMatrixPosition(man.bone('spine05').matrixWorld);
    // the air he runs into
    if (this.#fresh || A.distanceTo(this.#was) > 0.8) this.#wind.set(0, 0, 0); else if (t) this.#wind.lerp(this.#was.sub(A).divideScalar(-t).clampLength(0, 14), 1 - Math.exp(-t * 8));
    this.#was.copy(A); this.#fresh = false; this.#time = (this.#time + t) % 1000;
    A.copy(this.#wind).negate().applyQuaternion(inv).toArray(out, 20); out[23] = this.#time;
    // where the cloth is pushed together: forward, to his left, round, and a little always
    const back = turn(man.bone('spine01'), man.bone('spine05')); out[24] = 2 * back.x; out[25] = 2 * back.z; out[26] = 2 * back.y; out[27] = 1;
    (['L', 'R'] as const).forEach((s, i) => { const arm = turn(man.bone(`upperarm02.${s}`), man.bone('spine01')); out[28 + i] = Math.max(0, 2 * arm.z * (i ? -1 : 1)) + Math.max(0, -2 * arm.x) * 0.7; const leg = turn(man.bone(`upperleg02.${s}`), man.bone('spine05')); out[30 + i] = -2 * leg.x; });
  }
}

const NOISE = 'float ch(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float cn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+vec2(1,1)),f.x),f.y);}';
/** each point goes where the points of the cage it hangs on went, and a loose edge beats a little. `home` is the point on the base man. */
const fetched = (at: number, plus: number): string => `(texelFetch(boneTexture, ivec2((${at + plus} + 2 * int(knot.x)) % cW, (${at + plus} + 2 * int(knot.x)) / cW), 0).xyz * tie.x + texelFetch(boneTexture, ivec2((${at + plus} + 2 * int(knot.y)) % cW, (${at + plus} + 2 * int(knot.y)) / cW), 0).xyz * tie.y + texelFetch(boneTexture, ivec2((${at + plus} + 2 * int(knot.z)) % cW, (${at + plus} + 2 * int(knot.z)) / cW), 0).xyz * tie.z)`;
const lit = (at: number): string => `{ int cW = textureSize(boneTexture, 0).x; objectNormal += ${fetched(at, 1)}; }`;
const bend = (shirt: boolean, at: number): string => `
  int cW = textureSize(boneTexture, 0).x;
  vec3 cOff = ${fetched(at, 0)};
  mat4 cB = getBoneMatrix(BONES + 1.);
  mat4 cS = boneMatX * skinWeight.x + boneMatY * skinWeight.y + boneMatZ * skinWeight.z + boneMatW * skinWeight.w; vec3 cN = normalize(mat3(bindMatrixInverse) * (mat3(cS) * normal));
  vec3 cWind = cB[1].xyz; float cFast = min(length(cWind), 9.), cRound = atan(home.x, home.z - .022), cFlap = ${shirt ? 'pow(smoothstep(1.08, .94, home.y), 1.5) * (1. - armed)' : 'smoothstep(.86, .7, home.y)'};
  cOff += cN * cFlap * cFast * .0003 * (sin(cRound * 3. + home.y * 15. - cB[1].w * (7. + cFast)) + .5 * sin(cRound * 5. - cB[1].w * 11.));
  transformed += cOff;`;
const SPARE = (bones: number, shirt: boolean): string => `#define BONES ${bones}.\nattribute vec3 home, knot, tie;\n${shirt ? 'attribute float armed;\n' : ''}`;
/** creases: how high the cloth lies at this point, in metres. Few, soft, and only where a body pushes cloth together. */
const folds = (shirt: boolean): string => `
  ${NOISE}
  float crease(float x) { float s = .5 - .5 * cos(x * 6.28319); return s * s; }
  float lies(vec3 p) {
    float w = cn(vec2(p.x * 8. + p.z * 5., p.y * 7.)), h = 0., fast = min(length(vWind.xyz), 9.);
    ${shirt
    ? `float a = atan(p.x, p.z - .022), body = 1. - smoothstep(.17, .24, abs(p.x)), belly = smoothstep(.96, 1.05, p.y) * (1. - smoothstep(1.16, 1.3, p.y)) * body, front = smoothstep(-.02, .1, p.z);
    // he turns: a slant across the waist
    h += clamp(abs(vFold.z) * 1.4, 0., 1.) * belly * crease(p.y * 9. + sign(vFold.z) * a * .48 + w * .6) * .0055;
    // he bends: across, on the side that gets shorter
    float shut = max(0., vFold.x) * front + max(0., -vFold.x) * (1. - front) * .7 + max(0., vFold.y * -sign(p.x)) * smoothstep(.04, .15, abs(p.x));
    h += clamp(shut * 1.5, 0., 1.) * belly * crease(p.y * 14. + w * .9 + cos(a) * .2) * .0055;
    // a lifted arm pulls from the armpit
    float up = p.x > 0. ? vLimb.x : vLimb.y; vec2 pit = vec2(abs(p.x) - .18, p.y - 1.31); float d = length(pit);
    h += clamp(up * .8, 0., 1.) * smoothstep(.19, .08, d) * smoothstep(.025, .08, d) * crease(atan(pit.y, -pit.x) * 1.1 + w * .25) * .005;
    // above the hem it hangs in soft ripples, which run while he does
    float hem = smoothstep(1.1, .97, p.y) * body; h += hem * sin(a * 7. + w * 2.4 + sin(p.y * 21. - vWind.w * fast * .6)) * (.0011 + .00012 * fast);`
    : `float side = p.x > 0. ? vLimb.z : vLimb.w, top = smoothstep(.77, .85, p.y) * (1. - smoothstep(.93, .99, p.y)), front = smoothstep(.0, .08, p.z), leg = smoothstep(.93, .74, p.y);
    h += clamp(side, 0., 1.) * top * front * crease(p.y * 11. + abs(p.x) * 5. + w * .5) * .0055;
    h += leg * sin(atan(abs(p.x) - .095, p.z - .022) * 4. + w * 2.4 + sin(p.y * 19. - vWind.w * fast * .6)) * (.0012 + .00012 * fast) * smoothstep(.02, .06, abs(p.x));`}
    return h;
  }`;
const SHOWN = `
  float cStep = length(fwidth(vHome)), cNear = vFold.w * (1. - smoothstep(.004, .012, cStep)); // finer than the picture can show: none
  if (cNear > .01) {
    float cH = lies(vHome) * cNear; vec2 cG = vec2(lies(vHome + dFdx(vHome)), lies(vHome + dFdy(vHome))) * cNear - cH; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float cD = dot(sx, r1) * faceDirection;
    normal = normalize(abs(cD) * normal - sign(cD) * (cG.x * r1 + cG.y * r2));
  }`;
/** what is printed on it: see kit-print.ts */
export interface Print { head: string; map: string; uniforms: object }
/** The captain's band. `color` is its colour, and `w` is 1 while he wears it. `from` and `to` are the ends of his left upper arm on the base man. */
export interface Band { uniform: { value: Vector4 }; from: readonly number[]; to: readonly number[] }
/** Where the band is on the sleeve, how wide it is, and half the size of the C on it, in metres */
const ARM = { at: 0.092, half: 0.026, letter: 0.0135 };
const banded = ({ from, to }: Band): string => {
  const v3 = (v: Vector3) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(', ')})`, s = new Vector3(...from), d = new Vector3(...to).sub(s).normalize(), out = new Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), back = new Vector3().crossVectors(d, out).normalize(); if (back.z > 0) back.negate();
  return `#include <color_fragment>
  if (uBand.w > .5 && vHome.x > .2) {
    vec3 bP = vHome - ${v3(s)}; float bT = dot(bP, ${v3(d)}) - ${ARM.at}, bO = dot(bP, ${v3(out)}), bB = dot(bP, ${v3(back)}), bE = max(fwidth(bT), .0004);
    if (length(vec2(bO, bB)) < .125) {
      float on = 1. - smoothstep(${ARM.half} - bE, ${ARM.half} + bE, abs(bT)); vec3 ink = dot(uBand.rgb, vec3(.3, .59, .11)) > .2 ? vec3(.012, .014, .022) : vec3(.9);
      // a letter on the outside of his arm, open towards his back, and a thin line along each edge
      vec2 q = vec2(atan(bB, bO) * .07, -bT); float ring = abs(length(q) - ${ARM.letter}) - .0034, c = (1. - smoothstep(-bE, bE, ring)) * (1. - step(0., q.x) * step(abs(q.y), .0075)), line = smoothstep(.0205 - bE, .0205 + bE, abs(bT)) * (1. - smoothstep(.0235 - bE, .0235 + bE, abs(bT)));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(uBand.rgb, ink, max(c, line * .85)), on);
    }
  }`;
};
/** Makes a material move like cloth. `bones`: how many bones a man has. */
export function woven<M extends Material>(m: M, shirt: boolean, bones: number, at: number, band?: Band, print?: Print): M {
  m.onBeforeCompile = (s) => {
    if (band) { s.uniforms.uBand = band.uniform; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uBand;').replace('#include <color_fragment>', banded(band)); }
    if (print) { Object.assign(s.uniforms, print.uniforms); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${print.head}`).replace('#include <map_fragment>', print.map); }
    const own = shirt ? 'varying vec3 vEdge; varying float vArmed;' : 'varying vec3 vEdge;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SPARE(bones, shirt)}attribute vec3 edge; ${own} varying vec3 vHome; varying vec4 vWind; varying vec4 vFold; varying vec4 vLimb;`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\n${lit(at)}`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${bend(shirt, at)}\n  vHome = home; vWind = cB[1]; vFold = cB[2]; vLimb = cB[3]; vEdge = edge;${shirt ? ' vArmed = armed;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${own} varying vec3 vHome; varying vec4 vWind; varying vec4 vFold; varying vec4 vLimb;\n${folds(shirt)}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SHOWN}`);
  };
  m.customProgramCacheKey = () => `cloth${shirt ? 1 : 0}${band ? 'band' : ''}${print ? 'print' : ''}`;
  return m;
}
/** its shadow moves with it, or the cloth would lie in its own shadow */
export function shade(shirt: boolean, bones: number, at: number): MeshDepthMaterial {
  const m = new MeshDepthMaterial();
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SPARE(bones, shirt)}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${bend(shirt, at)}`); };
  m.customProgramCacheKey = () => `clothshade${shirt ? 1 : 0}`;
  return m;
}
