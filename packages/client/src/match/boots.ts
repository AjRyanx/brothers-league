/**
 * Football boots. There is one shape and one photograph of its knit; everything else is painted on by the graphics card,
 * from where each point is on the boot. So each man can have boots of his own. The designs are our own: no real maker's.
 */
import { MeshStandardMaterial, type Texture, Color } from 'three';

/** what is painted on the upper besides its first colour */
export type Mark = 'slash' | 'fade' | 'heel' | 'rim' | 'split' | 'plain';
export interface Boot { name: string; upper: string; second: string; trim: string; sole: string; mark: Mark }
const boot = (name: string, upper: string, second: string, trim: string, sole: string, mark: Mark): Boot => ({ name, upper, second, trim, sole, mark });
export const BOOTS: readonly Boot[] = [
  boot('volt', '#d4f21c', '#101216', '#101216', '#15171c', 'slash'),
  boot('white', '#f1f2f4', '#14161c', '#c9ccd2', '#d8dbe0', 'rim'),
  boot('black', '#121317', '#f1f2f4', '#f1f2f4', '#1b1d22', 'slash'),
  boot('red', '#d8122c', '#ffffff', '#ffffff', '#17181d', 'rim'),
  boot('orange', '#ff6410', '#14161c', '#ffe3c2', '#14161c', 'fade'),
  boot('pink', '#ff2f86', '#ffffff', '#ffffff', '#f4f4f6', 'heel'),
  boot('sky', '#2fb4ff', '#ffffff', '#0d2a55', '#e9eef5', 'slash'),
  boot('royal', '#153fc4', '#d4f21c', '#d4f21c', '#101630', 'rim'),
  boot('mint', '#35e0b4', '#16243a', '#16243a', '#16243a', 'split'),
  boot('purple', '#5a24b8', '#ff7a1a', '#ffffff', '#1a1026', 'fade'),
  boot('gold', '#c79c2c', '#111111', '#f6e7b4', '#111111', 'heel'),
  boot('white and red', '#f1f2f4', '#d8122c', '#d8122c', '#d8122c', 'split'),
  boot('black and gold', '#121317', '#d9ac35', '#d9ac35', '#d9ac35', 'heel'),
  boot('blackout', '#121317', '#24262d', '#2c2f36', '#121317', 'plain'),
];
/** what a referee wears, and anybody for whom nothing else is asked */
export const PLAIN_BOOT = BOOTS.length - 1;
/** the same man, the same boots, in every match and on every computer */
export const bootOf = (id: number): number => (id < 0 ? PLAIN_BOOT : (Math.imul(id + 7, 0x9e3779b1) >>> 8) % BOOTS.length);

const MARKS: readonly Mark[] = ['slash', 'fade', 'heel', 'rim', 'split', 'plain'];
/** `home`: where a point is on the boot of the base man. Heel to toe runs along z, and his two feet are mirrored. */
const PAINT = /* glsl */ `
{
  vec3 t = diffuseColor.rgb;
  float lum = dot(t, vec3(.2126, .7152, .0722)), most = max(t.r, max(t.g, t.b)), least = min(t.r, min(t.g, t.b));
  float pale = smoothstep(.12, .22, least) * (1. - smoothstep(.35, .55, (most - least) / max(most, 1e-4)));
  float along = clamp((vHome.z + .052) / .282, 0., 1.), high = vHome.y, out_ = abs(vHome.x) - .2035, side = smoothstep(.02, .03, abs(out_));
  float soft = fwidth(along) + 1e-4;
  // the knit and its seams, from the photograph
  float grain = mix(clamp(pow(lum / .034, .42), .62, 1.45), 1., pale);
  float m = 0.;
  if (uMark < .5) { float s = along * 1. - high * 2.6; m = side * step(.012, high) * (1. - step(.064, high)) * max(band(s, .29, .11), band(s, .44, .022)); }
  else if (uMark < 1.5) m = smoothstep(.38, .92, along);
  else if (uMark < 2.5) m = max(1. - smoothstep(.27 - soft, .27 + soft, along - high * .9), smoothstep(.9 - soft, .9 + soft, along));
  else if (uMark < 3.5) m = smoothstep(.0165, .019, high) * (1. - smoothstep(.028 + .02 * smoothstep(.3, .0, along), .031 + .02 * smoothstep(.3, .0, along), high));
  else if (uMark < 4.5) m = smoothstep(-soft, soft, out_);
  vec3 col = mix(uUpper, uSecond, m) * grain;
  col = mix(col, uTrim * clamp(pow(lum / .5, .5), .5, 1.15), pale * (1. - side) * (1. - smoothstep(.062, .08, high)));
  // inside, at the ankle, it stays dark
  col = mix(col, mix(uUpper, vec3(.02), .7), pale * smoothstep(.062, .08, high));
  // the plate under it, with its studs
  float under = 1. - smoothstep(.0135, .0165, high);
  col = mix(col, uSole * clamp(.55 + sqrt(lum) * 1.9, .55, 1.5), under);
  // the studs: metal under a dark plate, dark under a pale one
  if (vHome.y < -.5) col = dot(uSole, vec3(.33)) < .2 ? vec3(.42, .44, .48) : vec3(.035, .038, .045);
  diffuseColor.rgb = col;
}`;
/** `map`: the photograph. One material for each design. */
export function bootMaterial(map: Texture, b: Boot): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map, roughness: 0.34, envMapIntensity: 1.1 }), c = (v: string) => ({ value: new Color(v) });
  const uniforms = { uUpper: c(b.upper), uSecond: c(b.second), uTrim: c(b.trim), uSole: c(b.sole), uMark: { value: MARKS.indexOf(b.mark) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 home; varying vec3 vHome;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHome = home;\n/* over the sock inside it, most of all at the toe */\ntransformed += normal * (home.y < 0. ? 0. : .0034 + .0042 * smoothstep(.09, .17, home.z));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHome; uniform vec3 uUpper, uSecond, uTrim, uSole; uniform float uMark;\nfloat band(float s, float at, float wide) { float e = fwidth(s) + 1e-4; return smoothstep(at - wide * .5 - e, at - wide * .5 + e, s) * (1. - smoothstep(at + wide * .5 - e, at + wide * .5 + e, s)); }')
      .replace('#include <map_fragment>', `#include <map_fragment>\n${PAINT}`);
  };
  m.customProgramCacheKey = () => 'boot';
  return m;
}
