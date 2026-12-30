/** The move behind a goal, drawn on the grass while the goal is shown again: every pass, every run with the ball and the shot, each at the moment it happens */
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, RingGeometry, Vector3 } from 'three';
import type { Step } from '@bl/engine';

const WIDE = 0.3, HEAD = 1.5, DASH = 1.1, GAP = 0.7, HIGH = 0.035;
/** Whether goals are shown again with arrows, kept on this computer */
export const arrowsSetting = {
  get: (): boolean => { try { return localStorage.getItem('bl.arrows') !== 'off'; } catch { return true; } },
  set: (on: boolean): void => { try { localStorage.setItem('bl.arrows', on ? 'on' : 'off'); } catch { /* it then lasts until the page is closed */ } },
};
/** How much of each arrow is drawn at match second `t`, 0 to 1. A pass takes as long as the ball does, about, and never longer than to the next step. */
export const drawnAt = (path: readonly Step[], t: number): number[] => path.map((p, i) => { const next = path[i + 1]?.s ?? p.s + 0.7, far = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]), lasts = Math.max(0.2, Math.min(next - p.s, p.what === 'run' ? Infinity : far / 11)); return Math.max(0, Math.min(1, (t - p.s) / lasts)); });
/** Where to look at a whole move from: above the near side, a little towards midfield, just far enough away that the end of the move and the goal are in the picture and clear of the score and the line below.
 * `g`: the goal, 1 or -1. `fov` and `aspect` are the picture's. */
export function overlook(path: readonly Step[], g: number, fov: number, aspect: number): { eye: Vector3; look: Vector3 } {
  const goal = g * 52.5, points = [new Vector3(goal, 0, -3.7), new Vector3(goal, 0, 3.7), new Vector3(goal, 2.4, 0)];
  for (const p of path) for (const [x, y] of [p.from, p.to]) points.push(new Vector3(g > 0 ? Math.max(12, x - 52.5) : Math.min(-12, x - 52.5), 0, y - 34));
  const cam = new PerspectiveCamera(fov, aspect, 0.1, 500), way = new Vector3(-g * 0.4, 0.62, 0.85).normalize(), look = new Vector3(), v = new Vector3(), span = (f: (p: Vector3) => number) => { const all = points.map(f); return (Math.min(...all) + Math.max(...all)) / 2; };
  look.set(span((p) => p.x), 0, span((p) => p.z));
  for (let far = 26; far < 130; far += 1.5) {
    // the middle of the move goes to the middle of the free part of the picture
    for (let k = 0; k < 4; k++) {
      cam.position.copy(look).addScaledVector(way, far); cam.lookAt(look); cam.updateMatrixWorld(); const seen = points.map((p) => v.copy(p).project(cam).clone()), mid = (f: (p: Vector3) => number) => { const all = seen.map(f); return (Math.min(...all) + Math.max(...all)) / 2; };
      const half = Math.tan((fov * Math.PI) / 360) * far, right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), away = new Vector3(-way.x, 0, -way.z).normalize();
      look.addScaledVector(right, mid((p) => p.x) * half * aspect).addScaledVector(away, ((mid((p) => p.y) + 0.06) * half) / way.y);
    }
    cam.position.copy(look).addScaledVector(way, far); cam.lookAt(look); cam.updateMatrixWorld();
    if (points.every((p) => { v.copy(p).project(cam); return Math.abs(v.x) < 0.86 && v.y < 0.48 && v.y > -0.6; })) break;
  }
  return { eye: cam.position.clone(), look };
}
/** The flat shape of an arrow, up to `part` of its way */
function shape(p: Step, part: number): number[] {
  const [x0, y0] = p.from, dx = p.to[0] - x0, dy = p.to[1] - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, end = L * part, head = Math.min(HEAD, L * 0.5), stem = Math.max(0, end - head), v: number[] = [];
  const at = (along: number, side: number) => [x0 + ux * along - uy * side - 52.5, 0, y0 + uy * along + ux * side - 34], bar = (a: number, b: number) => { v.push(...at(a, -WIDE / 2), ...at(b, WIDE / 2), ...at(b, -WIDE / 2), ...at(a, -WIDE / 2), ...at(a, WIDE / 2), ...at(b, WIDE / 2)); };
  if (p.what === 'run') for (let a = 0; a < stem; a += DASH + GAP) bar(a, Math.min(stem, a + DASH)); else if (stem > 0) bar(0, stem);
  if (end > 0.1) v.push(...at(stem, -WIDE * 1.7), ...at(stem, WIDE * 1.7), ...at(end, 0));
  return v;
}
export class Arrows {
  readonly group = new Group();
  #path: readonly Step[] | undefined; #meshes: Mesh<BufferGeometry, MeshBasicMaterial>[] = []; #parts: number[] = []; #spot: Mesh<RingGeometry, MeshBasicMaterial>;
  constructor() {
    this.group.position.y = HIGH; this.group.visible = false;
    this.#spot = new Mesh(new RingGeometry(0.85, 1.1, 40), this.#paint('#ffd447')); this.#spot.rotation.x = -Math.PI / 2;
    this.group.add(this.#spot);
  }
  #paint(c: string): MeshBasicMaterial { return new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); }
  /** `t`: the match second in the picture. Without a move there is nothing to see. */
  show(path: readonly Step[] | undefined, t = 0): void {
    this.group.visible = !!path?.length; if (!path?.length) return;
    if (path !== this.#path) {
      this.#clear(); this.#path = path;
      this.#meshes = path.map((p) => { const m = new Mesh(new BufferGeometry(), this.#paint(p.what === 'shot' ? '#ffd447' : '#ffffff')); m.frustumCulled = false; this.group.add(m); return m; });
      this.#parts = path.map(() => -1); const s = path.at(-1)!; this.#spot.position.set(s.from[0] - 52.5, 0, s.from[1] - 34);
    }
    drawnAt(path, t).forEach((part, i) => {
      if (part === this.#parts[i]) return;
      this.#parts[i] = part; const m = this.#meshes[i]!; m.visible = part > 0; m.geometry.dispose(); m.geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(shape(path[i]!, part), 3));
    });
    this.#spot.visible = t >= path.at(-1)!.s - 0.5;
  }
  #clear(): void { for (const m of this.#meshes) { this.group.remove(m); m.geometry.dispose(); m.material.dispose(); } this.#meshes = []; this.#path = undefined; }
  end(): void { this.#clear(); this.#spot.geometry.dispose(); this.#spot.material.dispose(); }
}
