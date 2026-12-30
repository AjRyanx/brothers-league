/**
 * What is printed on a kit and how it is finished. The pictures are drawn in millimetres of cloth, and the graphics card finds the place
 * for every point from where it is on the base man, so stripes hang straight and nothing is pulled out of shape. Collar, cuffs, seams and
 * the knit of the cloth are made by the card itself, and stay sharp however close one looks.
 */
import { CanvasTexture, Color, RepeatWrapping, SRGBColorSpace, Vector3, Vector4 } from 'three';
import { bandOf, contrast, type Kit, type Badge, BADGE_PATTERNS, BUSY, SHAPES_OF_BADGE, SYMBOLS } from '@bl/art';
import { WAIST } from './garments.ts';

const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
/** round the chest, and from the top of the shoulders to under the hem, in millimetres */
const ROUND = 0.16, AROUND = Math.round(2 * Math.PI * ROUND * 1000), TOP = 1.58, DEEP = 660;
/** the picture of a shirt: the body above, the two sleeves in a strip below */
const W = 1024, H = 704, BODY = 576, SLEEVE = { long: 220, round: 360 };
/** where a height on him is in the picture, in millimetres from its top */
const at = (y: number): number => (TOP - y) * 1000;
type Paint = CanvasRenderingContext2D;

function picture(w: number, h: number, draw: (x: Paint) => void): CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.wrapS = RepeatWrapping; draw(c.getContext('2d')!);
  return t;
}
/** the pattern of the club, all the way round him. The middle of the chest is at AROUND / 2. */
function pattern(x: Paint, k: Kit): void {
  const c = k.second, mid = AROUND / 2, box = (l: number, t: number, w: number, h: number) => x.fillRect(l, t, w, h);
  const bars = (n: number, part: number) => { const p = AROUND / n; for (let i = -1; i <= n; i++) box(mid + (i + 0.5) * p - (p * part) / 2, 0, p * part, DEEP); };
  x.fillStyle = k.shirt; box(0, 0, AROUND, DEEP); x.fillStyle = c;
  switch (k.pattern) {
    case 'stripes': bars(9, 0.46); break;
    case 'pinstripes': bars(30, 0.14); break;
    case 'centre stripe': box(mid - 68, 0, 136, DEEP); box(-68, 0, 136, DEEP); box(AROUND - 68, 0, 136, DEEP); break;
    case 'hoops': for (let y = at(1.46); y < DEEP; y += 116) box(0, y, AROUND, 58); break;
    case 'halves': box(mid, 0, AROUND / 2, DEEP); break;
    case 'quarters': box(mid, 0, AROUND / 2, at(1.21)); box(0, at(1.21), mid, DEEP); break;
    case 'sash': for (const o of [mid, 0, AROUND]) { x.beginPath(); x.moveTo(o - 190, at(1.52)); x.lineTo(o - 96, at(1.52)); x.lineTo(o + 170, at(0.93)); x.lineTo(o + 76, at(0.93)); x.fill(); } break;
    case 'chevron': for (const o of [mid, 0, AROUND]) { x.beginPath(); x.moveTo(o - 230, at(1.42)); x.lineTo(o, at(1.27)); x.lineTo(o + 230, at(1.42)); x.lineTo(o + 230, at(1.35)); x.lineTo(o, at(1.2)); x.lineTo(o - 230, at(1.35)); x.fill(); } break;
    case 'fade': { const g = x.createLinearGradient(0, at(1.45), 0, at(1.0)); g.addColorStop(0, `${c}00`); g.addColorStop(1, c); x.fillStyle = g; box(0, 0, AROUND, DEEP); break; }
    case 'check': { const p = AROUND / 10; for (let i = 0; i < 10; i++) for (let j = 0; j * p < DEEP; j++) if ((i + j) % 2) box(i * p, j * p, p, p); break; }
    case 'plain': case 'sleeves': {
      // tone on tone, seen only from near: fine slanting lines, as a printed cloth has them
      x.save(); x.strokeStyle = contrast(k.shirt, '#ffffff') > 2 ? '#ffffff12' : '#0000000e'; x.lineWidth = 9; for (let u = -DEEP; u < AROUND + DEEP; u += 34) { x.beginPath(); x.moveTo(u, DEEP); x.lineTo(u + DEEP * 0.6, 0); x.stroke(); } x.restore(); break;
    }
  }
}
function word(x: Paint, t: string, size: number, l: number, y: number, max: number, ink: string, edge: string): void {
  x.font = `800 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = size * 0.09; x.strokeStyle = edge; x.strokeText(t, l, y, max); x.fillStyle = ink; x.fillText(t, l, y, max);
}
function ownBadge(x: Paint, b: Badge, l: number, y: number): void {
  const [a, c] = b.colours, edge = new Path2D(SHAPES_OF_BADGE[b.shape]), busy = BUSY.includes(b.pattern);
  x.save(); x.translate(l - 34, y - 40); x.scale(0.68, 0.68);
  x.save(); x.clip(edge); x.fillStyle = a; x.fillRect(0, 0, 100, 118); x.fillStyle = c; x.fill(new Path2D(BADGE_PATTERNS[b.pattern]), 'evenodd');
  if (busy || b.pattern === 'border') { x.beginPath(); x.arc(50, 59, 33, 0, 7); x.fillStyle = a; x.fill(); }
  x.fillStyle = c; x.fill(new Path2D(SYMBOLS[b.symbol]), 'evenodd'); x.restore();
  x.strokeStyle = a; x.lineWidth = 8; x.stroke(edge); x.strokeStyle = c; x.lineWidth = 4; x.stroke(edge); x.restore();
}
export function crest(x: Paint, k: Kit, l: number, y: number): void {
  if (k.badge) return ownBadge(x, k.badge, l, y);
  const shield = (s: number) => { x.beginPath(); x.moveTo(l - 30 * s, y - 34 * s); x.lineTo(l + 30 * s, y - 34 * s); x.lineTo(l + 30 * s, y + 6 * s); x.quadraticCurveTo(l + 27 * s, y + 28 * s, l, y + 40 * s); x.quadraticCurveTo(l - 27 * s, y + 28 * s, l - 30 * s, y + 6 * s); x.closePath(); };
  const trim = k.collar === k.shirt ? '#d9b45a' : k.collar;
  shield(1.12); x.fillStyle = contrast(trim, '#ffffff') < 1.2 ? '#20242e' : trim; x.fill();
  shield(0.95); x.fillStyle = '#f7f6f2'; x.fill(); x.save(); x.clip(); x.fillStyle = k.shirt; x.fillRect(l - 32, y - 36, 32, 80); x.fillStyle = trim; x.fillRect(l - 32, y - 8, 64, 9); x.restore();
}
/** A shirt. `whole` resolves when name and number are written in the right letters. */
export function shirtPrint(k: Kit, name: string, number: number): CanvasTexture {
  let sewn = () => {}; const whole = new Promise<void>((ok) => { sewn = ok; });
  const draw = (x: Paint) => {
    const front = AROUND / 2, mm = () => x.setTransform(W / AROUND, 0, 0, BODY / DEEP, 0, 0), edge = k.pattern === 'plain' || k.pattern === 'sleeves' ? 'transparent' : contrast(k.number, k.shirt) > contrast(k.number, k.second) ? k.shirt : k.second;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); mm(); x.save(); x.beginPath(); x.rect(0, 0, AROUND, DEEP); x.clip(); pattern(x, k); x.restore();
    // the chest: maker's sign in the middle, badge on the heart, sponsor below, number on the other side
    crest(x, k, front + 78, at(1.355));
    x.save(); x.translate(front - 78, at(1.355)); x.strokeStyle = k.number; x.lineWidth = 7; x.lineCap = 'round';
    if (k.maker === 1) { x.beginPath(); x.arc(0, 0, 15, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 4, 0, 7); x.stroke(); }
    else if (k.maker === 2) { x.beginPath(); x.moveTo(-20, -12); x.lineTo(0, 14); x.lineTo(20, -12); x.stroke(); }
    else if (k.maker === 3) { x.beginPath(); x.moveTo(0, -17); x.lineTo(17, 0); x.lineTo(0, 17); x.lineTo(-17, 0); x.closePath(); x.stroke(); }
    else { for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-18 + i * 14, 14); x.lineTo(-4 + i * 14, -14 + (2 - i) * 5); x.stroke(); } }
    x.restore();
    word(x, k.sponsor ?? 'BROTHERS', 56, front, at(1.245), 236, k.number, edge);
    if (number) word(x, String(number), 66, front, at(1.33), 90, k.number, edge);
    // the back, which lies where the picture begins and ends
    for (const b of [0, AROUND]) { word(x, name.toUpperCase(), 54, b, at(1.425), 250, k.number, edge); if (number) word(x, String(number), 240, b, at(1.27), 300, k.number, edge); }
    // the sleeves, from the shoulder down
    for (const side of [0, 1]) {
      x.setTransform(W / 2 / SLEEVE.round, 0, 0, (H - BODY) / SLEEVE.long, (side * W) / 2, BODY);
      x.fillStyle = k.sleeve; x.fillRect(0, 0, SLEEVE.round, SLEEVE.long);
      if (k.pattern === 'hoops') { x.fillStyle = k.second; for (let v = 60; v < SLEEVE.long; v += 100) x.fillRect(0, v, SLEEVE.round, 50); }
      // a badge of the league on the outside of the arm
      x.fillStyle = '#f4f2ec'; x.beginPath(); x.arc(SLEEVE.round / 2, 108, 24, 0, 7); x.fill(); x.fillStyle = '#2a2f55'; x.beginPath(); x.arc(SLEEVE.round / 2, 108, 16, 0, 7); x.fill(); x.fillStyle = '#e6b84a'; x.beginPath(); x.arc(SLEEVE.round / 2, 108, 7, 0, 7); x.fill();
    }
  };
  const t = picture(W, H, draw), x = (t.image as HTMLCanvasElement).getContext('2d')!;
  void document.fonts.load(`800 40px ${FONT}`).catch(() => []).then(() => { draw(x); t.needsUpdate = true; sewn(); });
  t.userData.whole = whole; return t;
}
/** shorts: one leg in each half of the picture, its front in the middle. From the waist down. */
export const LEGS = { top: 1.1, deep: 460, round: 560 };
export function shortsPrint(k: Kit, number: number): CanvasTexture {
  const draw = (x: Paint) => {
    const trim = k.shorts === k.collar ? (k.shirt === k.shorts ? k.second : k.shirt) : k.collar, ink = contrast(trim, k.shorts) > 1.8 ? trim : contrast('#ffffff', k.shorts) > 2 ? '#ffffff' : '#191c24';
    for (const side of [0, 1]) {
      x.setTransform(512 / LEGS.round, 0, 0, 512 / LEGS.deep, side * 512, 0); x.save(); x.beginPath(); x.rect(0, 0, LEGS.round, LEGS.deep); x.clip();
      x.fillStyle = k.shorts; x.fillRect(0, 0, LEGS.round, LEGS.deep);
      // down the outside of the leg: the first picture is his left leg, the second his right
      const out = LEGS.round * (side ? 0.25 : 0.75);
      x.fillStyle = trim; x.fillRect(out - 21, 0, 13, LEGS.deep); x.fillRect(out + 8, 0, 13, LEGS.deep);
      if (side === 1 && number) word(x, String(number), 70, LEGS.round / 2 - 10, (LEGS.top - 0.79) * 1000, 90, ink, 'transparent');
      if (side === 0) crest(x, k, LEGS.round / 2 + 20, (LEGS.top - 0.79) * 1000);
      x.restore();
    }
  };
  const t = picture(1024, 512, draw), x = (t.image as HTMLCanvasElement).getContext('2d')!;
  void document.fonts.load(`800 40px ${FONT}`).catch(() => []).then(() => { draw(x); t.needsUpdate = true; });
  return t;
}
/** a sock, round the leg, from the ankle up */
export function sockPrint(k: Kit): CanvasTexture {
  return picture(256, 512, (x) => {
    const trim = k.shirt === k.sock ? k.second : k.shirt;
    x.fillStyle = k.sock; x.fillRect(0, 0, 256, 512);
    for (let u = 0; u < 256; u += 8) { x.fillStyle = '#0000000c'; x.fillRect(u, 0, 3, 512); x.fillStyle = '#ffffff0b'; x.fillRect(u + 3, 0, 2, 512); }
    // the top is folded over
    x.fillStyle = trim; x.fillRect(0, 22, 256, 34); x.fillRect(0, 70, 256, 11); x.fillStyle = '#00000030'; x.fillRect(0, 96, 256, 5); x.fillStyle = '#ffffff20'; x.fillRect(0, 101, 256, 3);
    // the ankle is knitted closer
    x.fillStyle = '#00000018'; x.fillRect(0, 430, 256, 82);
  });
}

/** what the card is told about one kit, besides its picture */
export interface Finish { uCollar: { value: Color }; uCuff: { value: Color }; /** the panel down the sides, and whether it is there */ uSide: { value: Vector4 } }
export function finishOf(k: Kit): Finish {
  const cuff = k.sleeve === k.second ? k.shirt : k.collar === k.shirt ? k.second : k.collar, side = new Color(bandOf(k) === k.second ? k.collar : k.second), plain = k.pattern === 'plain' || k.pattern === 'sleeves';
  return { uCollar: { value: new Color(k.collar === k.shirt ? cuff : k.collar) }, uCuff: { value: new Color(cuff) }, uSide: { value: new Vector4(side.r, side.g, side.b, plain ? 1 : 0) } };
}

const v3 = (v: ArrayLike<number>) => `vec3(${Array.from(v, (n) => n.toFixed(5)).join(', ')})`, n = (x: number) => x.toFixed(5);
/** `from` and `to`: the shoulder and elbow of the base man */
export function printed(shirt: boolean, from: ArrayLike<number>, to: ArrayLike<number>): { head: string; map: string } {
  const S = new Vector3().fromArray(from), d = new Vector3().fromArray(to).sub(S).normalize(), up = new Vector3(-d.y, d.x, 0).normalize(), round = new Vector3().crossVectors(d, up).normalize();
  // the knit: tiny holes, gone when the picture is too coarse to show them
  const KNIT = `vec2 kq = vec2(kS + vHome.y * .5, vHome.y) / .0046; vec2 kf = fract(kq + vec2(floor(kq.y) * .5, 0.)) - .5; float kFine = 1. - smoothstep(.0009, .0022, length(fwidth(vHome)));
  diffuseColor.rgb *= 1. + kFine * (.035 - .22 * smoothstep(.34, .12, length(kf)));`;
  if (!shirt) return {
    head: 'uniform vec3 uCuff;',
    map: `float side = vHome.x > 0. ? 1. : -1., lx = vHome.x - side * .095, lz = vHome.z - ${n(WAIST.z)}, la = atan(lx, lz); float kS = la * .09;
  vec2 pUv = vec2((side > 0. ? 0. : .5) + .5 * clamp(la / 6.28319 + .5, .002, .998), 1. - (${n(LEGS.top)} - vHome.y) / ${n(LEGS.deep / 1000)});
  float gk = .5 / ${n(LEGS.round / 1000)}, gv = 1. / ${n(LEGS.deep / 1000)};
  diffuseColor *= textureGrad(map, pUv, vec2(length(dFdx(vHome)) * gk, 0.), vec2(0., length(dFdy(vHome)) * gv));
  ${KNIT}
  // the hem is double and stitched
  float e = max(fwidth(vEdge.z), .0004); diffuseColor.rgb *= 1. - .16 * (1. - smoothstep(e, 2. * e, abs(vEdge.z - .022))) - .08 * (1. - smoothstep(.022 - e, .022 + e, vEdge.z));
  // and it is dark just under the shirt
  diffuseColor.rgb *= 1. - .3 * smoothstep(${n(WAIST.hem - 0.055)}, ${n(WAIST.hem + 0.005)}, vHome.y);`,
  };
  return {
    head: 'uniform vec3 uCollar, uCuff; uniform vec4 uSide;',
    map: `float x = vHome.x, z = vHome.z - ${n(WAIST.z)}, a = atan(x, z), r2 = max(x * x + z * z, .002);
  // over the shoulders it is laid flat, front and back, or the stripes would run together at the neck
  float flatten = smoothstep(1.34, 1.45, vHome.y), lain = abs(a) < 1.5708 ? x : sign(x) * ${n(Math.PI * ROUND)} - x, kS = mix(a * ${n(ROUND)}, lain, flatten);
  vec3 dx = dFdx(vHome), dy = dFdy(vHome); float gu = mix(${n(ROUND)} * (z * dx.x - x * dx.z) / r2, dx.x, flatten), hu = mix(${n(ROUND)} * (z * dy.x - x * dy.z) / r2, dy.x, flatten);
  const float TALL = ${n(BODY / H)}, DEEP = ${n(DEEP / 1000)}, ROUNDM = ${n(AROUND / 1000)};
  vec3 q = vec3(abs(x), vHome.y, vHome.z) - ${v3(S.toArray())}; float t = dot(q, ${v3(d.toArray())});
  vec3 off = q - ${v3(d.toArray())} * t; float phi = atan(dot(off, ${v3(round.toArray())}), dot(off, ${v3(up.toArray())}));
  // the armhole: a seam from the point of the shoulder down and in to the armpit
  float hole = dot(vec2(abs(x), vHome.y) - vec2(.172, 1.458), vec2(.93, -.37)); bool near = length(off) < .11 && (vArmed > .35 || vHome.y > 1.41), sleeve = hole > 0. && near;
  if (sleeve) { kS = phi * .055; vec2 sUv = vec2((x > 0. ? 0. : .5) + .5 * clamp(phi / 6.28319 + .5, .004, .996), (1. - TALL) * (1. - clamp((t + .06) / ${n(SLEEVE.long / 1000)}, .004, .996)));
    diffuseColor *= textureGrad(map, sUv, vec2(length(dx) * ${n(0.5 / (SLEEVE.round / 1000))}, 0.), vec2(0., length(dy) * ${n((1 - BODY / H) / (SLEEVE.long / 1000))})); }
  else { vec2 pUv = vec2(kS / ROUNDM + .5, 1. - (${n(TOP)} - vHome.y) / DEEP * TALL);
    diffuseColor *= textureGrad(map, pUv, vec2(gu / ROUNDM, dx.y / DEEP * TALL), vec2(hu / ROUNDM, dy.y / DEEP * TALL));
    // a panel down each side
    float sd = abs(abs(a) - 1.5708), e = max(fwidth(sd), .004);
    diffuseColor.rgb = mix(diffuseColor.rgb, uSide.rgb, uSide.w * (1. - smoothstep(.13 - e, .13 + e, sd)) * (1. - smoothstep(1.27, 1.3, vHome.y)));
  }
  ${KNIT}
  float px = max(length(fwidth(vHome)), .0004);
  // seams: at the arm, down the sides, along the shoulder
  float seam = 0.; if (near) seam = 1. - smoothstep(px * .6, px * 1.6, abs(hole));
  seam = max(seam, (1. - smoothstep(px * .6, px * 1.6, abs(z) )) * step(1.43, vHome.y) * step(.075, abs(x)) * (sleeve ? 0. : 1.));
  diffuseColor.rgb *= 1. - .14 * seam - .1 * (sleeve ? 0. : (1. - smoothstep(px, 2. * px, abs(abs(a) - 1.5708) * .15)));
  // under the arm it is shaded
  diffuseColor.rgb *= 1. - .12 * smoothstep(1.24, 1.34, vHome.y) * (1. - smoothstep(1.36, 1.42, vHome.y)) * smoothstep(.55, .1, abs(abs(a) - 1.5708));
  // cuffs and collar are ribbed bands in their own colour, the hem is stitched
  float ce = max(fwidth(vEdge.y), .0004), cuff = 1. - smoothstep(.024 - ce, .024 + ce, vEdge.y), ne = max(fwidth(vEdge.x), .0004), neck = 1. - smoothstep(.019 - ne, .019 + ne, vEdge.x), rib = .9 + .1 * step(.5, fract(kS / .0052));
  diffuseColor.rgb = mix(diffuseColor.rgb, uCuff * mix(1., rib, kFine), cuff);
  diffuseColor.rgb = mix(diffuseColor.rgb, uCollar * mix(1., rib, kFine), neck);
  diffuseColor.rgb *= 1. - .22 * (1. - smoothstep(ne, 2. * ne, abs(vEdge.x - .02))) - .14 * (1. - smoothstep(ce, 2. * ce, abs(vEdge.y - .026)));
  float he = max(fwidth(vEdge.z), .0004); diffuseColor.rgb *= 1. - .18 * (1. - smoothstep(he, 2. * he, abs(vEdge.z - .02))) - .06 * (1. - smoothstep(.02 - he, .02 + he, vEdge.z));`,
  };
}
