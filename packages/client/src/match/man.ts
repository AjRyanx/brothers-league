/** One 3D player: bones, body, clothes and boots. motion.ts moves him, men.ts puts him on the pitch. */
import { gloveOf } from './gloves.ts';
import { Bone, BufferAttribute, BufferGeometry, DataTexture, FloatType, RGBAFormat,  Color, DoubleSide, Group, type Material, Matrix4, type Mesh, MeshPhysicalMaterial, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, SRGBColorSpace, Texture, Vector2, Vector3, Vector4 } from 'three';
import { bandOf, type Kit } from '@bl/art';
import { BOOTS, bootMaterial, bootOf, PLAIN_BOOT } from './boots.ts';
import { shoeOf } from './boots-real.ts';
import { CLOTH, shade, woven } from './cloth.ts';
import { type Cage, cageOf } from './drape.ts';
import { extrasOf } from './dress.ts';
import { COAT, UNDER_COAT } from './jacket.ts';
import { INK_HEAD, INK_SKIN, INK_VERTEX, inkOn } from './ink.ts';
import { finishOf, printed, shirtPrint, shortsPrint, sockPrint } from './kit-print.ts';
import type { Files, Parts } from './men-files.ts';
import { type Body, LAYERS, type Recipe } from './people.ts';

/** 0 close up, 1 normal, 2 far away */
export type Level = 0 | 1 | 2;
const SMOOTH = 4;
/** what a match asks about hair and skin, in every shader that shows them */
const SPOT = `float spot(float x, float y, float cx, float cy, float rx, float ry) { vec2 d = vec2((x - cx) / rx, (y - cy) / ry); return exp(-dot(d, d)); }`;
/** Where hair and beard grow, on the picture of the head, which lies on its side: x from the crown down to the chin, y out from the middle of the face. One centimetre is about .0225 in x and .0165 in y.
 * uLine: how much lower his hairline is, how far it goes back at the temples, the peak in the middle, and how short his sides are faded. */
const GROWTH = `float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
  uniform sampler2D uMask; uniform vec4 uRoots, uLine; uniform vec3 uHair;
  float blurred(vec2 uv, int c) { vec2 o = vec2(.011, .008); return (textureLod(uMask, uv + o, 3.5)[c] + textureLod(uMask, uv - o, 3.5)[c] + textureLod(uMask, uv + vec2(o.x, -o.y), 3.5)[c] + textureLod(uMask, uv + vec2(-o.x, o.y), 3.5)[c]) * .25; }
  // x: how thick the hair is here, 0 to 1. y: how far in from the edge, 0 to 1, for its length
  vec2 scalpAt(vec2 uv) {
    float ay = abs(uv.y - .5), wob = (ns(uv * vec2(30., 40.)) - .5) * .007 + (ns(uv * vec2(70., 620.)) - .5) * .016 + (ns(uv * vec2(160., 1500.) + 9.) - .5) * .014;
    float top = .29 + uLine.x + uLine.z * exp(-pow(ay / .02, 2.)) - uLine.y * exp(-pow((ay - .098) / .03, 2.)) - .05 * ay;
    float d = max(top - uv.x, (ay - .133 - .03 * smoothstep(.315, .375, uv.x)) * 1.37) + wob;
    float side = smoothstep(.135, .175, ay), deep = blurred(uv, 0), low = side * uLine.w * smoothstep(.19, .37, uv.x + wob);
    float there = smoothstep(-.012, .05, d) * mix(1., smoothstep(.12, .72, deep + wob * 5.), side);
    return vec2(there * (1. - .8 * low), (1. - .93 * low) * smoothstep(-.01, .065, d) * mix(1., smoothstep(.3, 1., deep), side));
  }
  // x: cheeks, jaw and chin, y: round the mouth, z: only the upper lip
  vec3 beardAt(vec2 uv) {
    float ay = abs(uv.y - .5), wob = (ns(uv * vec2(60., 80.)) - .5) * .5 + (ns(uv * vec2(300., 900.)) - .5), r = length(vec2((uv.x - .548) / (uv.x > .548 ? .021 : .025), ay / .0315)) + wob * .2;
    float off = smoothstep(.95, 1.2, r) * smoothstep(.495, .505, uv.x + wob * .006 - (.25 * max(0., ay - .012) + 1.1 * max(0., ay - .026)) * step(uv.x, .56)), ring = off * (1. - smoothstep(1.75, 2.7, r + .5 * smoothstep(.57, .55, uv.x) * smoothstep(.03, .06, ay))), chin = off * smoothstep(.555, .575, uv.x) * (1. - smoothstep(.022, .058, ay + wob * .012 + .25 * max(0., uv.x - .6))) * (1. - smoothstep(.65, .7, uv.x));
    // hardly anything grows beside the tuft under the lip
    float bare = 1. - .16 * smoothstep(.006, .014, ay) * (1. - smoothstep(.026, .036, ay)) * smoothstep(.572, .578, uv.x) * (1. - smoothstep(.586, .6, uv.x));
    float all = smoothstep(.15, 1.2, blurred(uv, 1) + wob * .2) * mix(1., off, step(uv.x, .6) * step(ay, .075));
    float mouth = max(ring, chin) * bare, lip = ring * (1. - smoothstep(.522, .534, uv.x)) * (1. - smoothstep(.04, .052, ay));
    return vec3(max(all * bare, mouth * .95), mouth, lip);
  }`;
const SPOTS = `${GROWTH}
  vec3 grows(vec2 uv) { vec3 b = beardAt(uv); return vec3(scalpAt(uv).x, max(b.x * uRoots.y, max(b.y * uRoots.z, b.z * uRoots.w)), texture2D(uMask, uv).g); }`;
type Uniforms = Record<string, { value: unknown }>;
/** Skin of his own colour, without the hair that was painted on it, and with the roots of his own */
function skinned(m: MeshPhysicalMaterial, u: Uniforms): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${INK_VERTEX.head}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${INK_VERTEX.body}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uTone; uniform float uFreckles, uBare, uRelief; uniform sampler2D uMuscle; ${INK_HEAD} ${SPOTS} ${SPOT}`)
      .replace('#include <map_fragment>', `vec4 sk = texture2D(map, vMapUv); vec3 gr = grows(vMapUv); float fine = ns(vMapUv * vec2(1024., 1400.) * .9), wide = ns(vMapUv * vec2(1024., 1400.) * .12);
  float bare = max(smoothstep(.02, .9, texture2D(uMask, vMapUv).r), smoothstep(.0, .3, blurred(vMapUv, 0)) * step(vMapUv.x, .5)); bare = max(bare, smoothstep(.09, .13, abs(vMapUv.y - .5)) * smoothstep(.2, .26, vMapUv.x) * (1. - smoothstep(.34, .42, vMapUv.x)) * .85) * uBare; sk.rgb = mix(sk.rgb, mix(uTone, textureLod(map, vec2(.325, .5), 5.).rgb, .8) * (.94 + .1 * wide), bare); diffuseColor.rgb *= sk.rgb;
  ${INK_SKIN}
  if (uFreckles > 0. && vMapUv.x < .55) diffuseColor.rgb *= 1. - uFreckles * .3 * smoothstep(.72, .86, ns(vMapUv * vec2(1024., 1400.) * .3)) * smoothstep(.25, .36, vMapUv.x) * vec3(.5, .9, 1.);
  // where things are on the picture of the head: x from the brow down to the chin, y out from the middle of the face
  float ax = vMapUv.x, ay = abs(vMapUv.y - .5), face = 1. - smoothstep(.6, .66, ax);
  float pore = ns(vMapUv * vec2(1024., 1400.) * .55), blotch = ns(vMapUv * vec2(1024., 1400.) * .055 + 3.);
  diffuseColor.rgb *= clamp(1. + face * .9 * (dot(sk.rgb - texture2D(map, vMapUv, 3.).rgb, vec3(.333)) / max(dot(sk.rgb, vec3(.333)), .02)), .8, 1.22);
  diffuseColor.rgb *= 1. + face * (.11 * (pore - .5) + .12 * (blotch - .5));
  // blood: cheeks, the end of the nose, ears
  float red = spot(ax, ay, .475, .088, .045, .045) + .9 * spot(ax, ay, .472, .0, .022, .024) + .9 * spot(ax, ay, .415, .158, .035, .022) + .4 * spot(ax, ay, .6, .0, .03, .04);
  diffuseColor.rgb *= mix(vec3(1.), vec3(1.04, .84, .8), clamp(red, 0., 1.) * face);
  // shade: round the eyes, the fold of the lid, beside and under the nose, the line of the mouth and under the lip, under the cheek bones
  float shade = .34 * spot(ax, ay, .39, .05, .022, .034) + .22 * spot(ax, ay, .381, .054, .006, .03) + .14 * spot(ax, ay, .43, .057, .014, .03)
    + .2 * spot(ax, ay, .46, .03, .032, .009) + .34 * spot(ax, ay, .493, .012, .006, .014) + .3 * spot(ax, ay, .546, .0, .0035, .048) + .22 * spot(ax, ay, .578, .0, .009, .03) + .2 * spot(ax, ay, .515, .095, .04, .02);
  diffuseColor.rgb *= 1. - min(shade, .5) * vec3(.8, 1., 1.05) * face;
  // lips
  diffuseColor.rgb *= mix(vec3(1.), vec3(1., .83, .83), (spot(ax, ay, .534, .0, .009, .034) + spot(ax, ay, .558, .0, .01, .03)) * face);
  // eyebrows: thick towards the nose, rising and thinning outwards
  float run = clamp((ay - .016) / .082, 0., 1.), at = .376 - .012 * sin(run * 2.5) + .004 * run, thick = mix(.0085, .0032, run);
  float brow = (1. - smoothstep(thick * .5, thick, abs(ax - at))) * smoothstep(.006, .034, ay) * (1. - smoothstep(.084, .1, ay)) * face;
  diffuseColor.rgb = mix(diffuseColor.rgb, uHair * .8, brow * (.42 + .5 * ns(vec2(vMapUv.x * 2400., vMapUv.y * 620.))));
  float edge = .5 + fine, roots = max(smoothstep(.1, 1.15, gr.x * (.45 + .75 * fine + .3 * ns(vMapUv * vec2(260., 2100.)))) * uRoots.x, gr.y * smoothstep(.1, .8, gr.y * edge) * (.36 + .7 * ns(vMapUv * vec2(1024., 1400.) * .42))); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uHair, diffuseColor.rgb, .16) * (.7 + .5 * fine), clamp(roots * (.72 + .4 * fine), 0., .93));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  // muscles and veins: the skin is lighter where the picture is light (raising it there as well drew scratches on the thighs)
  float sinew = texture2D(uMuscle, vMapUv).r - .502; diffuseColor.rgb *= 1. + .28 * uRelief * sinew;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + .22 * (ns(vMapUv * vec2(560., 770.)) - .5) - .1 * spot(vMapUv.x, abs(vMapUv.y - .5), .44, 0., .06, .025) - .07 * spot(vMapUv.x, abs(vMapUv.y - .5), .29, 0., .05, .08), .25, .9);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
   float glow = smoothstep(-0.35, 0.25, dot(normal, directionalLights[0].direction)) * (1.0 - smoothstep(0.0, 0.5, dot(normal, directionalLights[0].direction)));
   reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.24, 0.085, 0.05) * glow * directionalLights[0].color * 0.32;
  #endif`);
  };
  m.customProgramCacheKey = () => 'skin';
}
/** Eyes that look back: a little more iris with a dark rim, the shade of the upper lid, and a point of light. Both irises have their own place in the picture. */
function seeing(m: MeshPhysicalMaterial): void {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBall = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBall;')
      .replace('#include <map_fragment>', `vec2 iris = vMapUv.x > .5 ? vec2(.703, .707) : vec2(.293, .303); vec2 from = vMapUv - iris; float far_ = length(from);
  vec4 eye = texture2D(map, iris + from * mix(.855, 1., smoothstep(.105, .2, far_))); diffuseColor *= eye;
  float white = smoothstep(.128, .15, far_);
  diffuseColor.rgb *= mix(1.18, 1., white);
  // brown eyes are brown and not red
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.72, 1.12, .9), (1. - white) * smoothstep(1.25, 2., eye.r / max(eye.g, .001)));
  diffuseColor.rgb *= 1. - .55 * smoothstep(.108, .128, far_) * (1. - white);
  diffuseColor.rgb *= 1. - .25 * smoothstep(.17, .3, far_);
  float lid = smoothstep(-.08, .5, normalize(vBall).y); diffuseColor.rgb *= 1. - .62 * lid;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(.5) * smoothstep(.9925, .9975, dot(normalize(vBall), normalize(vec3(-.2, .12, .97))));`);
  };
  m.customProgramCacheKey = () => 'eyes';
}
/** Short hair: the skin again and again, each time a little further out, with only the hairs left that are so long */
function furred(m: MeshStandardMaterial, u: Uniforms): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mask; uniform vec4 uLong; uniform vec3 uComb; varying vec3 vStrand; uniform vec2 uHead; uniform float uLayers; varying float vLayer; varying vec3 vAt; varying float vLong;\n' + GROWTH)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vLayer = (float(gl_InstanceID) + .6) / uLayers; vAt = vec3(position.x, position.y - uHead.x, position.z - uHead.y);
  float up = smoothstep(.055, .115, vAt.y + max(0., vAt.z) * .1); vec2 sc = scalpAt(uv); vec3 bd = beardAt(uv); vLong = uLong.w > .5 ? uLong.z * smoothstep(.0, 1., max(bd.x * step(.1, uRoots.y), max(bd.y * uRoots.z, bd.z * uRoots.w))) : mix(uLong.y, uLong.x, up) * mix(.16, 1., sc.y) * step(.01, sc.x);
  vec3 lean = uComb * vLayer * (.45 + .55 * vLayer); vec3 out1 = normal * vLayer; float lies = min(1., length(uComb)); transformed += (out1 * (1. - .62 * lies) + (lean - normal * dot(lean, normal))) * vLong * (uLong.w > .5 ? 1. : mix(.35, 1., smoothstep(0., .02, vLong)));
  vStrand = normalize(normalMatrix * normalize(mix(normal, uComb - normal * dot(uComb, normal), lies) + normal * .25));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vLayer; varying vec3 vAt; varying float vLong; varying vec3 vStrand; uniform float uKind; uniform vec4 uLong; ${SPOTS}`)
      .replace('#include <map_fragment>', `vec2 q = vMapUv2 * vec2(1024., 1400.); vec3 gr = grows(vMapUv2); float on = uLong.w > .5 ? gr.y : gr.x * uRoots.x; float h, tone = 1.; if (uKind > .5 && uKind < 2.5) q += vec2(sin(vLayer * 7. + ns(q * .09) * 9.), cos(vLayer * 6. + ns(q * .09 + 50.) * 9.)) * (uKind < 1.5 ? 5. : 2.5) * vLayer;
  float lo = ns(q * .16), mid = ns(q * .42 + 7.), fine = clamp(1.6 - length(fwidth(vMapUv2 * vec2(1024., 1400.))) * 1.1, 0., 1.), hi = mix(.5, hs(floor(q * 1.15)), .35 + .65 * fine);
  if (uLong.w > .5) { float thread = ns(vec2(q.x * .16 + lo * 2., q.y * .7)), lock = ns(vec2(q.x * .05, q.y * .13)); h = .06 + .94 * hi * (.4 + .35 * mid + .4 * thread); tone = .5 + .8 * thread + .45 * lock; } else if (uKind < .5) { float lock = ns(vec2(q.x * .05 + lo, q.y * .16)), thread = ns(vec2(q.x * .11, q.y * .85)); h = .3 + .3 * hi + .3 * lock + .35 * thread; tone = .5 + .55 * thread + .5 * lock; } else if (uKind < 1.5) { float a = ns(q * .13), b = ns(q * .13 + 31.); h = .25 + .95 * (1. - abs(a - b) * 2.2) * (.55 + .45 * mid); tone = .75 + .5 * mid; } else if (uKind < 2.5) { h = .5 + .5 * ns(q * .55) * (.6 + .4 * hi) + .2 * lo; tone = .8 + .4 * mid; } else if (uKind < 3.5) { h = 1.15 * smoothstep(.25, .8, ns(q * .1)) * (.6 + .4 * hi) + .25; tone = .8 + .3 * mid; }
  else { float a = atan(vAt.x, vAt.y - .035) * 5.6, r = abs(fract(a) - .5) * 2., l = atan(vAt.z, vAt.y - .035) * 26. + (r > .5 ? 0. : 0.); h = (1. - r * r) * (.78 + .22 * abs(sin(l + (fract(a) - .5) * 5.))) * 1.25 - .12; tone = .7 + .5 * abs(sin(l + (fract(a) - .5) * 5.)); }
  // a pixel at the edge is partly hair: the picture's four samples share it out
  if (uLong.w > .5) on = pow(on, 1.25) * (.75 + .4 * ns(q * .1 + 21.));
  float there = smoothstep(-.12, .16, on * (.35 + 1.1 * hi) - .36) * smoothstep(-.14, .1, h * (.4 + .6 * smoothstep(.2, .9, on)) - vLayer);
  if (there < .06) discard; diffuseColor.a = there;
  diffuseColor.rgb = uHair * tone * (.45 + .75 * vLayer);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(normal + (vec3(hs(floor(vMapUv2 * vec2(1024., 1400.) * 1.15)), hs(floor(vMapUv2 * 1777.)), .5) - .5) * (.15 + .4 * fine));')
      .replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvarying vec2 vMapUv2;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
   // light runs along a hair, not over it: a soft band of shine across the strands
   for (int i = 0; i < NUM_DIR_LIGHTS; i++) { vec3 S = normalize(vStrand + (hs(floor(vMapUv2 * vec2(300., 1400.))) - .5) * .35); float c = dot(S, normalize(directionalLights[i].direction + geometryViewDir)), k = sqrt(max(0., 1. - c * c));
     reflectedLight.directSpecular += directionalLights[i].color * (uHair * .5 + .012) * (pow(k, 60.) * .5 + pow(k, 14.) * .22) * smoothstep(.2, 1., vLayer) * max(0., dot(normal, directionalLights[i].direction) + .2) * (uLong.w > .5 ? .35 : uKind < .5 || uKind > 2.5 ? 1. : .35); }
  #endif`);
    s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying vec2 vMapUv2;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv2 = uv;');
  };
  m.alphaToCoverage = true; m.customProgramCacheKey = () => 'fur';
}
/** locs and buns have no picture: they are twisted here */
function twisted(m: MeshStandardMaterial, turns: number): void {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying vec2 vTwist;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvTwist = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTwist;').replace('#include <map_fragment>', `float tw = sin((vTwist.x + vTwist.y * ${turns.toFixed(1)}) * 6.2832) * .5 + .5, th = sin((vTwist.x * 9. + vTwist.y * 3.) * 6.2832) * .5 + .5; diffuseColor.rgb *= .5 + .45 * tw + .25 * th;`);
  };
  m.customProgramCacheKey = () => `twist${turns}`;
}
/** real skins, light to dark. They are less yellow than the drawn ones. */
const SKINS = ['#ebc3a8', '#e4b797', '#dcab88', '#d3a07b', '#c08c66', '#a87350', '#925f40', '#7a4c33', '#644029', '#573725', '#47301f'];
/** the drawn colours of hair, a little darker: under the sun they shine */
const HAIRS = ['#15110f', '#2c1b14', '#4d2f1d', '#7d5230', '#b08a55', '#8a3519', '#cfc8bc', '#d8619c', '#3d8fd1', '#3aa17e', '#8a63c9', '#e2574c', '#d0b880', '#6e3a22', '#a5623a'];
const GLOVES = ['#f6f6f2', '#dcf52a', '#1f6bff'];
/** the strap of a glove, by how far a point is up the arm */
function strapped(m: MeshStandardMaterial): void {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cuff; varying float vCuff;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCuff = cuff;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCuff;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .02, .026), smoothstep(.006, .009, vCuff));');
  };
  m.customProgramCacheKey = () => 'glove';
}
/** what one man is wearing on his head and skin */
export interface Skins { skin: Material; brows: Material; eyes: Material; hair: Material | undefined; twist: Material | undefined; scalp: Material | undefined; beard: Material | undefined; /** how many layers there are of them now */ layers: { scalp: { value: number }; beard: { value: number } }; end(): void }
/** What all the men share: skin, hair, boots, and the clothes of each kit. One for each match. */
export class Wardrobe {
  /** every picture on the men, to send to the graphics card before the first of them is drawn */
  pictures(): Texture[] { return [...this.#all.filter((x): x is Texture => x instanceof Texture), ...[...this.#shirts.values()].flatMap(({ m }) => (m as MeshPhysicalMaterial).map ?? [])]; }
  /** where in the bone texture each garment's cloth begins */ #at(shirt: boolean): number { /* a manager in his own clothes has no football shirt */ const g = this.files.parts.shirt?.levels[0]; return this.files.order.length * 4 + CLOTH / 4 + (shirt || !g ? 0 : cageOf(g)!.ids.length * 2); }
  readonly lashes: Material; readonly boots: Material; /** what the shadows of shirt and shorts are made of */ readonly shades: Record<string, Material>; #mask: Texture; #pictures = new Map<string, Texture>(); #kits = new Map<string, Record<string, Material> & { shorts: Material; socks: Material }>(); #gloves = new Map<string, Material>(); #shirts = new Map<number, { key: string; m: Material; band: Vector4 }>(); #all: (Material | Texture)[] = [];
  readonly files: Files;
  constructor(files: Files) {
    this.files = files;
    const keep = <T extends Material | Texture>(x: T): T => { this.#all.push(x); return x; };
    this.#mask = this.#picture('mask', false); this.shades = { shirt: keep(shade(true, files.order.length, this.#at(true))), shorts: keep(shade(false, files.order.length, this.#at(false))) };
    this.lashes = keep(new MeshBasicMaterial({ map: this.#picture('lashes'), transparent: true, depthWrite: false, side: DoubleSide, color: '#0c0806', opacity: 0.85 }));
    this.boots = this.bootsFor(-1);
  }
  /** a picture goes to the graphics card once, when the first man needs it */
  #picture(n: string, colour = true): Texture {
    let t = this.#pictures.get(n);
    if (!t) { t = new Texture(this.files.pictures[n]); if (colour) t.colorSpace = SRGBColorSpace; t.anisotropy = SMOOTH; t.needsUpdate = true; this.#pictures.set(n, t); this.#all.push(t); }
    return t;
  }
  #boots = new Map<number, Material>();
  /** the boots this man always wears. Below 0: the plain black pair. He has to be grown from `shod(files, id)` with the same number. */
  bootsFor(id: number): Material {
    const shoes = this.files.shoes;
    if (shoes?.length) {
      const k = shoeOf(shoes, id), shoe = shoes[k]!; let real = this.#boots.get(k);
      if (!real) { const map = new Texture(shoe.picture); map.colorSpace = SRGBColorSpace; map.flipY = false; map.anisotropy = SMOOTH; map.needsUpdate = true; real = new MeshStandardMaterial({ map, roughness: 0.38, envMapIntensity: 1.1, side: DoubleSide }); this.#boots.set(k, real); this.#all.push(map, real); }
      return real;
    }
    const n = id < 0 ? PLAIN_BOOT : bootOf(id); let m = this.#boots.get(n);
    if (!m) { m = bootMaterial(this.#picture('boots'), BOOTS[n]!); this.#boots.set(n, m); this.#all.push(m); }
    return m;
  }
  /** the tattoos on his arms, if he has any */
  #ink(n: number | undefined): Uniforms {
    const picture = n === undefined ? undefined : this.files.inks?.[n];
    if (!picture) return { uInk: { value: this.#mask }, uInked: { value: 0 } };
    let t = this.#pictures.get(`ink ${n}`);
    // the top of the picture is the shoulder, and its numbers are taken as they are
    if (!t) { t = new Texture(picture); t.flipY = false; t.anisotropy = SMOOTH; t.needsUpdate = true; this.#pictures.set(`ink ${n}`, t); this.#all.push(t); }
    return { uInk: { value: t }, uInked: { value: 1 } };
  }
  /** Skin, eyes and hair of one man */
  skins(r: Recipe): Skins {
    const tone = new Color().setRGB(...(this.files.tones[r.skin]!.map((v) => v / 255) as [number, number, number]), SRGBColorSpace), want = new Color(SKINS[r.row]!), tint = new Color(want.r / tone.r, want.g / tone.g, want.b / tone.b), hair = new Color(HAIRS[r.hair] ?? HAIRS[0]!), head = this.files.heads[this.files.order.indexOf('head')]!, layers = { scalp: { value: 1 }, beard: { value: 1 } }, all: Material[] = [], keep = <T extends Material>(m: T): T => { all.push(m); return m; };
    const u: Uniforms = { uMask: { value: this.#mask }, uRoots: { value: new Vector4(...r.roots) }, uLine: { value: new Vector4(...(r.line ?? [0, 0.012, 0, 0.4])) }, uHair: { value: hair }, uTone: { value: tone }, uFreckles: { value: r.freckles }, uBare: { value: r.row >= 7 ? 1 : 0.55 }, uMuscle: { value: this.#picture('muscle', false) }, uRelief: { value: r.relief ?? 1 }, ...this.#ink(r.ink) };
    const skin = keep(new MeshPhysicalMaterial({ map: this.#picture(`skin-${r.skin}`), color: tint, roughness: r.row > 6 ? 0.5 : 0.56, specularIntensity: 0.55, sheen: 0.15, sheenRoughness: 0.5 })); skinned(skin, u);
    const fur = (of: 'scalp' | 'beard', long: Vector4, comb: [number, number, number], kind: number): Material => { const m = keep(new MeshStandardMaterial({ roughness: 0.88, envMapIntensity: 0.55 })); furred(m, { ...u, uLong: { value: long }, uComb: { value: new Vector3(...comb) }, uKind: { value: kind }, uHead: { value: new Vector2(head[1], head[2]) }, uLayers: layers[of] }); return m; };
    const f = r.fur, scalp = f && fur('scalp', new Vector4(f.top, f.side, 0, 0), f.comb, f.kind), beard = r.beard > 0.002 ? fur('beard', new Vector4(0, 0, r.beard, 1), [0, -0.5, 0.1], 0) : undefined, card = r.meshes.find((n) => n !== 'locs' && n !== 'bun' && n !== 'tail'), spun = r.meshes.some((n) => n === 'locs' || n === 'bun' || n === 'tail'), bright = hair.clone().multiplyScalar(4.2);
    return {
      skin, scalp, beard, layers,
      brows: keep(new MeshStandardMaterial({ map: this.#picture(r.brows), transparent: true, depthWrite: false, roughness: 0.9, color: hair.clone().multiplyScalar(1.15), polygonOffset: true, polygonOffsetFactor: -2 })),
      eyes: (() => { const e = keep(new MeshPhysicalMaterial({ map: this.#picture(`eyes-${r.eyes}`), color: '#c6c1bb', roughness: 0.12, alphaTest: 0.5, clearcoat: 1, clearcoatRoughness: 0.05 })); seeing(e); return e; })(),
      hair: card && keep(new MeshStandardMaterial({ map: this.#picture(card), roughness: 0.85, envMapIntensity: 0.5, side: DoubleSide, alphaTest: 0.42, alphaToCoverage: true, color: bright })),
      twist: spun ? (() => { const m = keep(new MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.5, side: DoubleSide, color: hair.clone().multiplyScalar(1.1) })); twisted(m, r.meshes.includes('locs') ? 7 : 0); return m; })() : undefined,
      end: () => { for (const m of all) m.dispose(); },
    };
  }
  #fabric(map: Texture, k: Kit, shirt: boolean, band?: Vector4): MeshPhysicalMaterial {
    const { heads, order } = this.files, head = (n: string) => heads[order.indexOf(n)]!, sheen = new Color(shirt ? k.shirt : k.shorts).lerp(new Color('#ffffff'), 0.35);
    return woven(new MeshPhysicalMaterial({ map, roughness: 0.66, specularIntensity: 0.45, side: DoubleSide, sheen: 0.3, sheenRoughness: 0.45, sheenColor: sheen }), shirt, this.files.order.length, this.#at(shirt), band && { uniform: { value: band }, from: head('upperarm01.L'), to: head('lowerarm01.L') }, { ...printed(shirt, head('upperarm01.L'), head('lowerarm01.L')), uniforms: finishOf(k) });
  }
  /** `captain`: with the band on his left sleeve */
  shirt(id: number, k: Kit, name: string, number: number, captain = false): Material {
    const key = JSON.stringify([k, name, number]), was = this.#shirts.get(id);
    if (was?.key === key) { was.band.w = captain ? 1 : 0; return was.m; }
    if (was) { (was.m as MeshPhysicalMaterial).map?.dispose(); was.m.dispose(); }
    const c = new Color(bandOf(k)), band = new Vector4(c.r, c.g, c.b, captain ? 1 : 0), m = this.#fabric(shirtPrint(k, name, number), k, true, band);
    this.#shirts.set(id, { key, m, band });
    return m;
  }
  /** Only these men wear the band from now on */
  captains(ids: readonly number[]): void { for (const [id, s] of this.#shirts) s.band.w = ids.includes(id) ? 1 : 0; }
  /** when the stripes are on the shirt of this man too */
  sewn(id: number): Promise<void> { return ((this.#shirts.get(id)?.m as MeshPhysicalMaterial | undefined)?.map?.userData.whole as Promise<void> | undefined) ?? Promise.resolve(); }
  /** Nobody wears the shirt of this man any more */
  drop(id: number): void { const s = this.#shirts.get(id); if (s) { (s.m as MeshPhysicalMaterial).map?.dispose(); s.m.dispose(); this.#shirts.delete(id); } }
  /** A goalkeeper's gloves, in the colour that is furthest from his shirt, with a dark strap round the wrist */
  gloves(k: Kit, id = 0): Material {
    const real = this.files.gloves;
    if (real?.length) {
      const n = gloveOf(real, id); let own = this.#gloves.get(real[n]!.id);
      if (!own) { const map = new Texture(real[n]!.picture); map.colorSpace = SRGBColorSpace; map.flipY = false; map.anisotropy = SMOOTH; map.needsUpdate = true; own = new MeshStandardMaterial({ map, roughness: 0.62, side: DoubleSide }); this.#gloves.set(real[n]!.id, own); this.#all.push(map, own); }
      return own;
    }
    const s = new Color(k.sleeve), far = (c: string): number => { const o = new Color(c); return Math.hypot(o.r - s.r, o.g - s.g, o.b - s.b); }, c = GLOVES.reduce((a, b) => (far(b) > far(a) ? b : a)); let m = this.#gloves.get(c);
    if (!m) { m = new MeshStandardMaterial({ color: c, roughness: 0.75, side: DoubleSide }); strapped(m as MeshStandardMaterial); this.#gloves.set(c, m); this.#all.push(m); }
    return m;
  }
  /** `number`: the one on the shorts */
  kit(k: Kit, number = 0): Record<string, Material> & { shorts: Material; socks: Material } {
    const key = JSON.stringify([k, number]); let o = this.#kits.get(key);
    if (!o) {
      const a = shortsPrint(k, number), b = sockPrint(k); b.channel = 1;
      this.#kits.set(key, (o = { shorts: this.#fabric(a, k, false), socks: new MeshStandardMaterial({ map: b, roughness: 0.85, side: DoubleSide }), ...extrasOf(k) }));
      this.#all.push(a, b, ...Object.values(o));
    }
    return o;
  }
  end(): void {
    for (const x of this.#all) x.dispose();
    for (const { m } of this.#shirts.values()) { (m as MeshPhysicalMaterial).map?.dispose(); m.dispose(); }
  }
}

/** Where the three parts of his thumb point: along the hand, out of the palm and towards the thumb's side. In a fist it lies across his first two fingers, and with three fingers up it holds the little one. `turn`: how far it rolls over, in radians */
const THUMB = { fist: { to: [[1.4, 2.7, 1.9], [3.2, 1.8, -1.5], [0.5, 0.2, -3.9]], turn: [0.2, 0.5, 0.6] }, holds: { to: [[2, 2.2, 1.5], [2.9, 0.4, -2.6], [0.6, 0, -3.9]], turn: [0.2, 0.5, 0.6] } } as const;
/** in a match, only the players' own shadow sees the simple bodies that throw it */
export const CASTS = 4;
/** what is smaller than a screen point on a man this small */
const TINY = new Set(['brows', 'eyes', 'lashes', 'beard']);
/** All of him and his clothes in one simple shape, for a shadow. Without this, every part of him would be drawn a second time. */
export function silhouette(parts: Parts): BufferGeometry {
  const at: number[] = [], bones: number[] = [], weights: number[] = [], tri: number[] = [];
  for (const [name, g] of Object.entries(parts)) {
    if (NO_SHADOW.has(name) || COAT.includes(name) || !g?.index) continue;
    const p = g.getAttribute('position'), si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array, ix = g.index.array, own = new Map<number, number>();
    for (let i = 0; i < ix.length; i++) { const v = ix[i]!; let n = own.get(v); if (n === undefined) { own.set(v, (n = at.length / 3)); at.push(p.getX(v), p.getY(v), p.getZ(v)); for (let c = 0; c < 4; c++) { bones.push(si[v * 4 + c]!); weights.push(sw[v * 4 + c]!); } } tri.push(n); }
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)).setAttribute('skinIndex', new BufferAttribute(Uint8Array.from(bones), 4)).setAttribute('skinWeight', new BufferAttribute(Uint8Array.from(weights), 4, true)).setIndex(tri);
}
const plainShape = new MeshBasicMaterial();
const FINGER = /^finger(\d)-(\d)\.([LR])$/, NO_SHADOW = new Set(['brows', 'lashes', 'eyes', 'scalp', 'beard']), TWIST = new Set(['locs', 'bun', 'tail']);
let men = 0;
export class Man {
  readonly group = new Group(); readonly bones: Bone[]; /** no two men have the same number */ readonly key = men++; readonly body: Body; /** what cloth.ts tells the graphics card about his clothes */ readonly loose: Float32Array; /** and drape.ts: how every point of his shirt and shorts hangs */ readonly worn: Float32Array; readonly garments: { cage: Cage; geometry: BufferGeometry; at: number }[] = []; /** how much longer his legs are than those of the man who was recorded */ readonly lift: number; /** how high the balls of his feet are when he stands */ readonly rest: number;
  #fingers: { b: Bone; ax: Vector3; soft: number; hard: number; k: number; /** 1 for the thumb of his right hand, up to 5, and 0 for the left hand */ right: number; /** only the thumb: relaxed, in a fist, and holding the little finger */ lies?: { soft: Quaternion; fist: Quaternion; holds: Quaternion } }[] = []; #fist = NaN; #left = NaN; #three = false; #parts: { name: string; mesh: SkinnedMesh }[] = []; #level: Level | -1 = -1; #names: Map<string, Bone>; #skeleton: Skeleton; #skins: Skins;
  constructor(w: Pick<Wardrobe, 'files' | 'boots' | 'lashes'> & Partial<Pick<Wardrobe, 'shades'>>, body: Body, skins: Skins, clothes: { shirt: Material; shorts: Material; socks: Material; /** only a goalkeeper has them */ gloves?: Material; /** his own; without them, the plain pair */ boots?: Material } | Record<string, Material>) {
    const f = w.files, H = body.heads; this.body = body; this.#skins = skins;
    this.bones = f.order.map((n, i) => { const b = new Bone(), a = f.parent[i]! < 0 ? [0, 0, 0] : H[f.parent[i]!]!, h = H[i]!; b.name = n; b.position.set(h[0] - a[0]!, h[1] - a[1]!, h[2] - a[2]!); return b; });
    f.order.forEach((_, i) => (f.parent[i]! < 0 ? this.group : this.bones[f.parent[i]!]!).add(this.bones[i]!));
    this.#names = new Map(this.bones.map((b) => [b.name, b]));
    this.group.updateMatrixWorld(true); this.#skeleton = new Skeleton(this.bones);
    for (const name of ['shirt', 'shorts']) { const g = body.levels[0][name] as BufferGeometry | undefined, c = g && cageOf(g); if (c) this.garments.push({ cage: c, geometry: g!, at: this.garments.reduce((n, o) => n + o.cage.ids.length * 8, 0) }); }
    // the texture of the bones has room behind them for what the clothes do
    const bent = this.bones.length * 16, wide = Math.ceil(Math.sqrt((bent + CLOTH + this.garments.reduce((n, o) => n + o.cage.ids.length * 8, 0)) / 4) / 4) * 4, room = new Float32Array(wide * wide * 4), texture = new DataTexture(room, wide, wide, RGBAFormat, FloatType);
    this.#skeleton.boneMatrices = room; this.#skeleton.boneTexture = texture; this.#skeleton.update(); texture.needsUpdate = true;
    this.loose = room.subarray(bent, bent + CLOTH); this.worn = room.subarray(bent + CLOTH);
    for (const s of ['L', 'R']) {
      const at = (n: string) => new Vector3(...H[f.order.indexOf(`${n}.${s}`)]!), palm = at('finger2-1').sub(at('wrist')).cross(at('finger5-1').sub(at('wrist'))).normalize().multiplyScalar(s === 'L' ? -1 : 1);
      f.order.forEach((n, i) => { const m = FINGER.exec(n); if (!m || m[3] !== s) return; const k = Number(m[1]); this.#fingers.push({ b: this.bones[i]!, ax: at(`finger${k}-2`).sub(at(`finger${k}-1`)).normalize().cross(palm).normalize(), soft: k === 1 ? 0.12 : 0.26 + k * 0.05, hard: k === 1 ? 0.55 : 1.45, k, right: s === 'R' ? k : 0 }); });
      const along = at('finger3-1').sub(at('wrist')).normalize(), out = palm.clone().addScaledVector(along, -palm.dot(along)).normalize(), side = along.clone().cross(out), joints = [1, 2, 3].map((i) => at(`finger1-${i}`)); if (side.dot(joints[0]!.clone().sub(at('wrist'))) < 0) side.negate();
      const rest = [0, 1, 1].map((i) => joints[i + 1]!.clone().sub(joints[i]!).normalize()), folded = ({ to, turn }: (typeof THUMB)[keyof typeof THUMB]) => { const all = new Quaternion(); return to.map(([a, b, c], i) => { const d = along.clone().multiplyScalar(a).addScaledVector(out, b).addScaledVector(side, c).normalize(), was = all.clone(); all.premultiply(new Quaternion().setFromUnitVectors(rest[i]!.clone().applyQuaternion(all), d)).premultiply(new Quaternion().setFromAxisAngle(d, turn[i]! * (s === 'L' ? 1 : -1))); return was.invert().multiply(all); }); };
      const fist = folded(THUMB.fist), holds = folded(THUMB.holds); this.#fingers.filter((x) => x.k === 1 && !!x.right === (s === 'R')).forEach((x) => { const i = Number(FINGER.exec(x.b.name)![2]) - 1; x.lies = { soft: new Quaternion().setFromAxisAngle(x.ax, x.soft), fist: fist[i]!, holds: holds[i]! }; });
    }
    const own: Record<string, Material | undefined> = { skin: skins.skin, boots: w.boots, shin: skins.skin, ...clothes, eyes: skins.eyes, brows: skins.brows, lashes: w.lashes, scalp: skins.scalp, beard: skins.beard };
    for (const [name, g] of Object.entries(body.levels[0])) {
      const m = name in own || name === 'gloves' ? own[name] : TWIST.has(name) ? skins.twist : skins.hair; if (!m) continue;
      const q = new SkinnedMesh(g as BufferGeometry, m);
      q.bind(this.#skeleton, new Matrix4()); q.frustumCulled = false; q.castShadow = !NO_SHADOW.has(name); q.receiveShadow = true; if (w.shades?.[name]) q.customDepthMaterial = w.shades[name]; q.renderOrder = name === 'eyes' ? 1 : name === 'brows' || name === 'lashes' ? 2 : 0;
      q.matrixAutoUpdate = false; this.group.add(q); if (name === 'skin') for (const level of body.levels) if (level.skin) inkOn(level.skin as BufferGeometry, f.order, H); this.#parts.push({ name, mesh: q });
    }
    const hip = f.order.indexOf('upperleg01.L'); this.rest = H[f.order.indexOf('ball.L')]![1]; this.lift = H[hip]![1] / f.hip;
    this.fist(0); this.level(1);
  }
  #own: BufferGeometry | undefined;
  /** He raises his arms high above his head: parts of the chest of his shirt go with his shoulders and drag the hoops up, so they are tied to his spine instead. */
  stretches(): void {
    const at = this.garments.findIndex((o) => o.geometry === this.body.levels[0].shirt), part = this.#parts.find((p) => p.name === 'shirt'); if (at < 0 || !part) return;
    const g = (this.#own = this.garments[at]!.geometry.clone()), armed = g.getAttribute('armed'), si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array /* in 255ths */, spine = this.boneAt('spine01'), arm = new Set(this.bones.flatMap((b, i) => (/^(clavicle|shoulder|upperarm)/.test(b.name) ? [i] : [])));
    for (let v = 0; v < sw.length / 4; v++) {
      const t = Math.min(1, Math.max(0, (armed.getX(v) - 0.25) / 0.55)), keep = 0.85 * (1 - t * t * (3 - 2 * t)); if (keep <= 0) continue;
      const bone = [0, 1, 2, 3].map((k) => si[v * 4 + k]!), w = [0, 1, 2, 3].map((k) => sw[v * 4 + k]!);
      // a place for the spine: its own, an unused one, or that of the weakest arm bone
      let to = bone.findIndex((b, k) => b === spine && w[k]! > 0);
      if (to < 0) to = w.indexOf(0);
      if (to < 0) to = w.reduce((best, x, k) => (arm.has(bone[k]!) && (best < 0 || x < w[best]!) ? k : best), -1);
      if (to < 0) continue;
      let moved = 0;
      for (let k = 0; k < 4; k++) if (k !== to && arm.has(bone[k]!)) { moved += w[k]! * keep; w[k]! *= 1 - keep; }
      if (bone[to] !== spine) { if (arm.has(bone[to]!)) moved += w[to]!; else if (w[to]! > 0) continue; w[to] = 0; bone[to] = spine; }
      w[to]! += moved;
      // whole numbers which still make 255, or the point is drawn towards his feet
      const whole = w.map(Math.round); whole[to]! += 255 - whole.reduce((a, b) => a + b, 0);
      for (let k = 0; k < 4; k++) { si[v * 4 + k] = bone[k]!; sw[v * 4 + k] = whole[k]!; }
    }
    this.garments[at]!.geometry = part.mesh.geometry = g;
  }
  get tall(): number { return this.body.tall; }
  boneAt(n: string): number { return this.bones.indexOf(this.bone(n)); }
  /** where every bone has taken the body to, from how it was made */
  posed(): Float32Array { this.group.updateMatrixWorld(true); this.#skeleton.update(); return this.#skeleton.boneMatrices!; }
  get shown(): Level { return this.#level === -1 ? 1 : this.#level; }
  level(l: Level): void {
    if (l === this.#level) return;
    this.#level = l;
    const set = this.body.levels[l]; this.#skins.layers.scalp.value = LAYERS.scalp[l]; this.#skins.layers.beard.value = LAYERS.beard[l];
    for (const p of this.#parts) { const g = set[p.name]; p.mesh.visible = !!g; if (g) p.mesh.geometry = g; }
    this.#dressed(); this.#sorts();
  }
  #coat = false; /** the skin of each level, all of it and only what a jacket leaves to be seen */ #skin = new Map<BufferGeometry, [BufferAttribute, BufferAttribute]>();
  /** He puts his jacket on, or takes it off */
  coat(on: boolean): void { if (on === this.#coat || !this.#parts.some((p) => p.name === COAT[0])) return; this.#coat = on; this.#dressed(); this.#sorts(); }
  #dressed(): void {
    const set = this.body.levels[this.shown], on = this.#coat;
    // only a jacket over a football shirt comes off: a tracksuit top with nothing under it is what he wears
    const over = this.#parts.some((p) => p.name === 'shirt');
    for (const p of this.#parts) { if (over && COAT.includes(p.name)) p.mesh.visible = on && !!set[p.name]; else if (UNDER_COAT.has(p.name)) p.mesh.visible = !on && !!set[p.name]; }
    // his chest and arms would show through the cloth
    const skin = set.skin as BufferGeometry | undefined; if (!skin) return;
    let both = this.#skin.get(skin); if (!both) { if (!on) return; this.#skin.set(skin, (both = [skin.index!, this.#uncovered(skin)])); }
    if (skin.index !== both[on ? 1 : 0]) skin.setIndex(both[on ? 1 : 0]);
  }
  /** neck, head, hands and legs */
  #uncovered(g: BufferGeometry): BufferAttribute {
    const at = g.getAttribute('position'), si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array, ix = g.index!.array, out: number[] = [], neck = this.body.heads[this.boneAt('neck01')]![1], free = this.bones.map((b) => /^(neck|head|wrist|finger|upperleg|lowerleg|foot|toe)/.test(b.name));
    const seen = (i: number): boolean => { let s = 0; for (let c = 0; c < 4; c++) if (free[si[i * 4 + c]!]) s += sw[i * 4 + c]!; return s > 60 || at.getY(i) > neck; };
    for (let i = 0; i < ix.length; i += 3) if (seen(ix[i]!) && seen(ix[i + 1]!) && seen(ix[i + 2]!)) out.push(ix[i]!, ix[i + 1]!, ix[i + 2]!);
    return new BufferAttribute(Uint16Array.from(out), 1);
  }
  #cast: SkinnedMesh | undefined; #small = false; /** what is tied to his bones, like a referee's watch */ readonly bits: Mesh[] = [];
  /** He is one of many on a pitch. Unless he is close up, one simple shape throws his whole shadow. */
  among(): void {
    if (this.#cast) return; const c = (this.#cast = new SkinnedMesh(silhouette(this.body.levels[2]), plainShape));
    c.bind(this.#skeleton, new Matrix4()); c.frustumCulled = false; c.castShadow = true; c.matrixAutoUpdate = false; c.layers.set(CASTS); this.group.add(c); this.#sorts();
  }
  /** so far away that nobody can see his eyes, brows and beard: his skin has them painted on too */
  small(yes: boolean): void { if (yes !== this.#small) { this.#small = yes; this.#sorts(); } }
  #sorts(): void {
    const one = !!this.#cast && this.#level > 0, set = this.body.levels[this.shown]; if (this.#cast) this.#cast.visible = one;
    for (const p of this.#parts) { p.mesh.castShadow = !one && !NO_SHADOW.has(p.name); if (TINY.has(p.name)) p.mesh.visible = !!set[p.name] && !(this.#small && one); }
    for (const b of this.bits) { b.castShadow = !one; b.visible = !(this.#small && one); }
  }
  /** 0: a relaxed hand, 1: a fist, below 0: spread around a ball. `three`: three fingers of his right hand are up. */
  fist(right: number, three = false, left = right): void { if (Math.abs(right - this.#fist) < 0.01 && Math.abs(left - this.#left) < 0.01 && three === this.#three) return; this.#fist = right; this.#left = left; this.#three = three; for (const f of this.#fingers) { const u = f.right ? right : left; if (f.lies && three && f.right) f.b.quaternion.copy(f.lies.holds); else if (f.lies && u > 0) f.b.quaternion.slerpQuaternions(f.lies.soft, f.lies.fist, Math.min(1, u)); else if (three && f.right) f.b.quaternion.setFromAxisAngle(f.ax, f.right === 5 ? 1.5 : 0.04); else f.b.quaternion.setFromAxisAngle(f.ax, f.soft + (f.hard - f.soft) * (u < 0 && f.hard < 1 ? u * 3.5 : u)); } }
  /** After `fist`: these fingers of one hand are straight, 1 is the thumb */
  straight(s: 'L' | 'R', which: readonly number[]): void { for (const f of this.#fingers) if (!!f.right === (s === 'R') && which.includes(f.k)) f.b.quaternion.setFromAxisAngle(f.ax, f.k === 1 ? -0.35 : 0.04); this.#fist = NaN; }
  bone(n: string): Bone { return this.#names.get(n)!; }
  end(): void { this.group.removeFromParent(); this.#skeleton.dispose(); this.#own?.dispose(); this.#cast?.geometry.dispose(); if (this.#cast) plainShape.dispose(); for (const b of this.bits) { b.geometry.dispose(); (b.material as Material).dispose(); /* shared by every referee: they would keep this match alive */ } this.body.end(); this.#skins.end(); }
}
