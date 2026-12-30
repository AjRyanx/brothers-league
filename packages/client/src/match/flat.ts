/** Flat players who always face the camera */
import { CanvasTexture, CircleGeometry, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, type Material, Matrix4, Mesh, MeshBasicMaterial, type PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, type Texture, Vector3 } from 'three';
import { ATLAS, CELL, DIVE_HIP, diveAt, drawFrame, FRAMES, frameFor, sheetSvg, SIZES } from '@bl/art';
import type { Actor, Dressed, Drawn, Figures } from './figures.ts';
import { paint } from './sky.ts';
import type { Light } from './sun.ts';

/** a man is 139 units tall in his place of 146 */
export const TALL = (SIZES.man * CELL.h) / 139;
const WIDE = (TALL * CELL.w) / CELL.h, FEET = (7 / CELL.h) * TALL;
interface Paper { body: Mesh; map: Texture | undefined; shade: Mesh; /** his shape on the grass, one for each light */ casts: Mesh[]; id: number; /** what he was last dressed as */ was?: { p: Dressed; keeper: boolean; band: boolean } }
export class Flat implements Figures {
  readonly group = new Group();
  #men: Paper[] = []; #skins = new Map<string, Texture>(); #shade: MeshBasicMaterial; #light: Light;
  constructor(light: Light, shade: MeshBasicMaterial) {
    this.#light = light; this.#shade = shade;
    const disc = new CircleGeometry(0.48, 20), card = new PlaneGeometry(WIDE, TALL), flat = new PlaneGeometry(WIDE, TALL).translate(0, TALL / 2 - FEET, 0);
    for (let i = 0; i < 23; i++) {
      const body = new Mesh(card, new MeshBasicMaterial({ transparent: true, alphaTest: 0.35 })), s = new Mesh(disc, shade);
      s.rotation.x = -Math.PI / 2; s.scale.y = 0.55; body.visible = s.visible = false;
      const casts = light.shadows.map((q, k) => {
        const m = new Mesh(flat, new MeshBasicMaterial({ color: '#000', transparent: true, opacity: q.dark, depthWrite: false, side: DoubleSide }));
        m.position.y = 0.02 + k * 0.003; m.visible = false;
        this.group.add(m);
        return m;
      });
      this.group.add(body, s);
      this.#men.push({ body, shade: s, casts, map: undefined, id: 0 });
    }
  }
  light(l: Light): void {
    this.#light = l; this.#shade.opacity = 0.2 + 0.1 * l.lamps;
    // a shadow lies on the grass, head away from the light
    const turn = l.shadows.map((q) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(-q.z, 0, q.x), new Vector3(q.x, 0, q.z), new Vector3(0, 1, 0))));
    for (const a of this.#men) { paint((a.body.material as MeshBasicMaterial).color, l.men); a.casts.forEach((c, i) => { c.quaternion.copy(turn[i]!); (c.material as MeshBasicMaterial).opacity = l.shadows[i]!.dark; }); }
  }
  /** Puts the right man in place `i`. A substitute's picture is made the first time he comes on. */
  dress(i: number, p: Dressed, keeper: boolean): void {
    const a = this.#men[i]!, id = p.id, band = this.#captains.includes(id), key = `${id}${band ? ' band' : ''}`;
    a.id = id; a.was = { p, keeper, band };
    let map = this.#skins.get(key);
    if (!map) {
      const who = { ...p, ...(keeper && { gloves: '#eef2f4' }), ...(band && { captain: true }) }, c = document.createElement('canvas'), t = new CanvasTexture(c), im = new Image();
      c.width = ATLAS.w; c.height = ATLAS.h;
      t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4;
      // the 3D men may have taken over in the meantime: then nobody will ever see this picture
      im.onload = () => { if (this.#over) return; const x = c.getContext('2d')!; FRAMES.forEach((f, k) => { const p = ATLAS.at[k]!; x.save(); x.beginPath(); x.rect(p.x + 1, p.y + 1, p.w - 2, CELL.h - 2); x.clip(); drawFrame(x, im, who, f, p.x, p.y, 1, p.w); x.restore(); });
        // whoever is already on the pitch was given an empty picture: send this one to his own view of it
        t.needsUpdate = true;
        for (const o of this.#men) if (o.id === id && !!o.was?.band === band && o.map) o.map.needsUpdate = true;
      };
      im.src = `data:image/svg+xml,${encodeURIComponent(sheetSvg(who))}`;
      this.#skins.set(key, (map = t));
    }
    // each place on the pitch has its own view into the picture
    const own = map.clone();
    a.map?.dispose();
    a.map = own; for (const o of [a.body, ...a.casts]) { const q = o.material as MeshBasicMaterial; q.map = own; q.needsUpdate = true; }
  }
  #captains: readonly number[] = [];
  captains(ids: readonly number[]): void { this.#captains = ids; this.#men.forEach(({ was }, i) => { if (was && was.band !== ids.includes(was.p.id)) this.dress(i, was.p, was.keeper); }); }
  hide(i: number): void { const m = this.#men[i]!; m.body.visible = m.shade.visible = false; for (const c of m.casts) c.visible = false; }
  draw(i: number, p: Actor, d: Drawn, eye: PerspectiveCamera): void {
    const m = this.#men[i]!, { size, pose, step } = d; m.body.visible = m.shade.visible = true;
    const cell = ATLAS.at[frameFor(pose, step, p.back)]!;
    m.map!.repeat.set(cell.w / ATLAS.w, CELL.h / ATLAS.h); m.map!.offset.set(cell.x / ATLAS.w, 1 - (cell.y + CELL.h) / ATLAS.h);
    // he leans into a start and back from a stop, and a diving keeper leaves the ground
    p.lean += (Math.max(-0.16, Math.min(0.16, (pose === 'run' || pose === 'walk') && d.close ? d.ax * 0.05 : 0)) - p.lean) * Math.min(1, d.dt * 8);
    // he jumps as high as the ball is, and leans down to a low one
    const swing = Math.sin(Math.PI * (d.strike ? step : Math.min(1, d.since / 0.55))), high = d.strike?.ball ? d.strike.ball.y / size : undefined, low = pose === 'header' && high !== undefined && high < 1.5 ? swing * 0.85 * Math.sign(p.face || 1) : 0;
    const hop = pose === 'header' ? swing * (high === undefined ? 0.45 : Math.max(0, Math.min(0.75, high - 1.55))) : pose === 'shoot' && high !== undefined && high > 0.45 ? swing * 0.25 : pose === 'celebrate' ? Math.abs(Math.sin(Math.PI * step)) * 0.3 : 0;
    m.body.quaternion.copy(eye.quaternion); m.shade.scale.set(size, size * 0.55, 1);
    if (d.dive) { for (const c of m.casts) c.visible = false; this.#dive(m, p, d.x, d.z, d.dive.q, d.dive.aim, size, eye); return; }
    m.body.rotateZ(-p.lean - low);
    m.body.position.set(d.x, (TALL / 2 - FEET + hop) * size, d.z); m.body.position.x += Math.sin(p.lean) * TALL * 0.45 * size; if (low) m.body.position.y -= (1 - Math.cos(low)) * TALL * 0.5 * size;
    m.body.scale.set((Math.abs(p.face) < 0.4 ? (p.face < 0 ? -0.4 : 0.4) : p.face) * (cell.w / CELL.w) * size, size, 1);
    m.shade.position.set(d.x, 0.03, d.z + 0.05);
    for (const [n, c] of m.casts.entries()) { const q = this.#light.shadows[n]!, off = hop * q.long * size; c.visible = q.dark > 0.01; c.position.x = d.x + q.x * off; c.position.z = d.z + q.z * off; c.scale.set(m.body.scale.x, size * q.long, 1); }
    if (d.clear && m.body.position.distanceTo(eye.position) < 9) m.body.visible = false;
  }
  /** A dive goes along the goal line. The flat figure is turned so that on screen he points where a real body would, and is shortened when he points away from the camera. */
  #dive(m: Paper, p: Actor, x: number, z: number, q: number, aim: number, size: number, eye: PerspectiveCamera): void {
    const { hip, up } = diveAt(q, Math.abs(aim)), side = aim < 0 ? -1 : 1, back = (eye.position.x - x) * Math.sign(x) > 0, f = frameFor('dive', Math.min(0.999, q / 3), back), cell = ATLAS.at[f]!, unit = (TALL / CELL.h) * size;
    m.map!.repeat.set(cell.w / ATLAS.w, CELL.h / ATLAS.h); m.map!.offset.set(cell.x / ATLAS.w, 1 - (cell.y + CELL.h) / ATLAS.h);
    V.set(0, Math.sin(up), Math.cos(up) * side);
    const right = V.dot(R.set(1, 0, 0).applyQuaternion(eye.quaternion)), high = V.dot(R.set(0, 1, 0).applyQuaternion(eye.quaternion)), long = Math.max(0.6, Math.hypot(right, high));
    m.body.rotateZ(Math.atan2(-right, high));
    // his chest is to the pitch
    p.dir = p.face = x > 0 ? -1 : 1; p.back = back; if (back) p.dir = p.face = 1;
    m.body.scale.set(p.dir * (cell.w / CELL.w) * size, long * size, 1);
    m.body.position.set(x, hip * size, z).add(R.set(0, DIVE_HIP * unit * long, 0).applyQuaternion(m.body.quaternion));
    m.shade.position.set(x, 0.03, z + Math.cos(up) * side * 0.3); m.shade.scale.set(size, size * (0.55 + 0.9 * Math.cos(up)), 1);
  }
  cut(): void { /* a flat man remembers nothing */ }
  finish(): void { /* he is already where he belongs */ }
  label(i: number, size: number, out: Vector3): boolean { const b = this.#men[i]!.body; if (!b.visible) return false; out.copy(b.position).setY(TALL * size + 0.25); return true; }
  #over = false;
  end(): void { this.#over = true; for (const m of this.#men) for (const o of [m.body, m.shade, ...m.casts]) { o.geometry.dispose(); const q = o.material as Material & { map?: Texture | null }; q.map?.dispose(); q.dispose(); } for (const s of this.#skins.values()) s.dispose(); }
}
const V = new Vector3(), R = new Vector3();
