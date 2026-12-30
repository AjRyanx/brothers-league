/** What a manager can wear in 3D: suit, tracksuit, shirt or jumper. The pieces come from boss.json, the colours are painted here. */
import { CanvasTexture, Color, DoubleSide, type Material, MeshStandardMaterial, SRGBColorSpace, Texture, Vector2 } from 'three';
import { contrast, WEAR_COLOURS, type Wear } from '@bl/art';
import type { Files } from './men-files.ts';
import { crest } from './kit-print.ts';
import type { Kit } from '@bl/art';

export interface Outfit { /** the parts of a man he has in place of a football kit */ parts: string[]; clothes: Record<string, Material>; end(): void }
type Paint = CanvasRenderingContext2D;
/** a picture made here */
function painted(w: number, h: number, draw: (x: Paint) => void): CanvasTexture { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true })!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; }
const parts = (c: string): [number, number, number] => { const o = new Color(c).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace); return [o.r * 255, o.g * 255, o.b * 255]; };
/** soft creases in cloth that has none in its picture */
function creases(x: Paint, box: [number, number, number, number], n: number): void { x.save(); x.beginPath(); x.rect(...box); x.clip(); x.filter = 'blur(7px)'; for (let i = 0; i < n; i++) { const a = Math.sin(i * 12.9898) * 43758.5453, r = a - Math.floor(a), b = Math.sin(i * 78.233) * 12543.123, q = b - Math.floor(b), u = box[0] + r * box[2], v = box[1] + q * box[3], l = 50 + 90 * q, g = (r - 0.5) * 1.6; x.strokeStyle = i % 2 ? '#00000026' : '#ffffff18'; x.lineWidth = 9; x.beginPath(); x.moveTo(u, v); x.quadraticCurveTo(u + l * 0.5, v + g * l * 0.3, u + l, v + g * l); x.stroke(); } x.restore(); }
/** The shade under the arms and between the legs. What is quite black in the picture is only the far side of a seam. */
function shaded(x: Paint, im: CanvasImageSource): void { const { width: w, height: h } = x.canvas, c = document.createElement('canvas'); c.width = w; c.height = h; const y = c.getContext('2d', { willReadFrequently: true })!; y.drawImage(im, 0, 0, w, h); const s = y.getImageData(0, 0, w, h).data, d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = 0.5 + 0.5 * Math.min(1, s[i]! / 225); p[i]! *= k; p[i + 1]! *= k; p[i + 2]! *= k; } x.putImageData(d, 0, 0); }
/** `club`: a player's jacket, in the colour of this kit and with its badge */
export function outfit(files: Files, wear: Wear, colours: readonly [string, string], club?: Kit): Outfit {
  const all: (Material | Texture)[] = [], keep = <T extends Material | Texture>(o: T): T => { all.push(o); return o; }, end = () => { for (const o of all) o.dispose(); }, own = WEAR_COLOURS[wear.is], colour = club?.shirt ?? own[wear.c % own.length] ?? colours[0], P = files.pictures;
  if (wear.is === 'suit' || wear.is === 'open') {
    const tie = wear.is === 'suit' ? parts(colours.find((c) => contrast(c, '#ffffff') > 1.6) ?? '#232a36') : undefined, a = parts(colour), im = P.suit!, W = im.width, map = keep(painted(W, im.height, (x) => {
      x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, W, im.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const n = i / 4, u = (n % W) / W, v = Math.floor(n / W) / im.height, l = (p[i]! + p[i + 1]! + p[i + 2]!) / 3, blue = (tie ? p[i + 2]! - p[i]! > 12 : l < 205) && u > 0.35 && u < 0.43 && v > 0.07 && v < 0.19;
        // the tie, or the shirt that is under it
        if (blue) { const k = tie ? Math.min(1.35, 0.45 + l / 130) : 1, c = tie ?? [214, 214, 212]; for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, c[j]! * k); }
        else if (l < 75 && !(u > 0.72 && v > 0.46 && v < 0.72)) for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, a[j]! * (l / 43));
      }
      x.putImageData(d, 0, 0);
    }));
    // and black leather shoes, for the pictures that show him to the feet
    return { parts: ['suit'], clothes: { suit: keep(new MeshStandardMaterial({ map, roughness: 0.82, side: DoubleSide })), boots: keep(new MeshStandardMaterial({ color: '#101013', roughness: 0.32, metalness: 0.15 })) }, end };
  }
  const shirt = wear.is === 'shirt', track = wear.is === 'tracksuit', piece = shirt ? 'buttoned' : 'top', S = 1024, second = contrast(colours[1], colour) > 1.3 ? colours[1] : '#ffffff', legs = track ? '#272c35' : shirt ? '#2b3440' : '#8f7650', im = P[`${piece}Shade`]!, folds = keep(new Texture(P[`${piece}Folds`])); folds.needsUpdate = true; folds.anisotropy = 4;
  const map = keep(painted(S, S, (x) => {
    x.fillStyle = colour; x.fillRect(0, 0, S, S);
    if (track) {
      creases(x, [0, 0, S, 0.4 * S], 60); creases(x, [0.73 * S, 0.4 * S, 0.27 * S, 0.6 * S], 24); x.strokeStyle = second; x.lineWidth = 11;
      // down both sleeves, and the zip
      for (const [a, b, c, d] of [[0.787, 0.02, 0.843, 0.4], [0.883, 0.59, 0.861, 0.96]] as const) for (const o of [-0.012, 0.012]) { x.beginPath(); x.moveTo((a + o) * S, b * S); x.lineTo((c + o) * S, d * S); x.stroke(); }
      x.strokeStyle = '#d9dde2'; x.lineWidth = 5; x.beginPath(); x.moveTo(0.557 * S, 0); x.lineTo(0.557 * S, 0.4 * S); x.stroke();
      if (club) { x.save(); x.translate(0.6245 * S, 0.158 * S); x.scale(0.6, 0.6); crest(x, club, 0, 0); x.restore(); }
      else { x.fillStyle = second; x.beginPath(); x.moveTo(0.607 * S, 0.135 * S); x.lineTo(0.642 * S, 0.135 * S); x.lineTo(0.642 * S, 0.16 * S); x.quadraticCurveTo(0.64 * S, 0.178 * S, 0.6245 * S, 0.186 * S); x.quadraticCurveTo(0.609 * S, 0.178 * S, 0.607 * S, 0.16 * S); x.fill(); }
    } else if (!shirt) {
      // knitted
      creases(x, [0, 0, S, 0.4 * S], 40); creases(x, [0.73 * S, 0.4 * S, 0.27 * S, 0.6 * S], 20); for (let u = 0; u < S; u += 5) { x.fillStyle = '#00000014'; x.fillRect(u, 0, 2, S); x.fillStyle = '#ffffff0a'; x.fillRect(u + 2, 0, 1, S); }
      x.fillStyle = '#0000002e'; x.fillRect(0, 0.385 * S, 0.72 * S, 0.02 * S); x.fillRect(0.72 * S, 0.37 * S, 0.28 * S, 0.03 * S); x.fillRect(0.72 * S, 0.9 * S, 0.28 * S, 0.04 * S);
    }
    shaded(x, im);
  }));
  const clothes: Record<string, Material> = { [piece]: keep(new MeshStandardMaterial({ map, normalMap: folds, normalScale: new Vector2(0.8, 0.8), roughness: track ? 0.8 : 0.95, side: DoubleSide })), [`${piece}Legs`]: keep(new MeshStandardMaterial({ map: keep(painted(S / 2, S / 2, (x) => { x.fillStyle = legs; x.fillRect(0, 0, S, S); shaded(x, im); })), normalMap: folds, normalScale: new Vector2(0.55, 0.55), roughness: 0.95, side: DoubleSide })) };
  if (track) { const m = keep(painted(512, 64, (x) => { x.fillStyle = colour; x.fillRect(0, 0, 512, 64); x.fillStyle = second; x.fillRect(0, 4, 512, 7); x.fillStyle = '#d9dde2'; x.fillRect(254, 0, 4, 64); })); clothes.collar = keep(new MeshStandardMaterial({ map: m, roughness: 0.8, side: DoubleSide })); }
  return { parts: Object.keys(clothes), clothes, end };
}
