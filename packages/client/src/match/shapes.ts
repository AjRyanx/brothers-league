/** Collects many boxes and pyramids into one mesh, so that a whole stand costs the graphics card one call */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';

const C = new Color(), P = [new Vector3(), new Vector3(), new Vector3(), new Vector3()], A = new Vector3(), B = new Vector3();
export class Shapes {
  #at: number[] = []; #out: number[] = []; #paint: number[] = []; #tri: number[] = [];
  /** where the next shapes go */
  place = new Matrix4();
  get empty(): boolean { return !this.#at.length; }
  /** Corners against the clock, seen from outside */
  face(points: readonly (readonly [number, number, number])[], colour: string): void {
    const first = this.#at.length / 3, q = points.map((p, i) => P[i]!.set(...p).applyMatrix4(this.place));
    A.subVectors(q[1]!, q[0]!).cross(B.subVectors(q[2]!, q[0]!)).normalize(); C.set(colour);
    for (const p of q) { this.#at.push(p.x, p.y, p.z); this.#out.push(A.x, A.y, A.z); this.#paint.push(C.r, C.g, C.b); }
    this.#tri.push(first, first + 1, first + 2);
    if (points.length === 4) this.#tri.push(first, first + 2, first + 3);
  }
  /** A box around (x, y, z). `slope` lifts its back edge. */
  box(w: number, h: number, d: number, colour: string, x: number, y: number, z: number, slope = 0): void {
    const a = x - w / 2, b = x + w / 2, f = z + d / 2, g = z - d / 2, u = y + h / 2, l = y - h / 2, U = u + slope, L = l + slope;
    this.face([[a, l, f], [b, l, f], [b, u, f], [a, u, f]], colour); this.face([[b, L, g], [a, L, g], [a, U, g], [b, U, g]], colour);
    this.face([[a, L, g], [a, l, f], [a, u, f], [a, U, g]], colour); this.face([[b, l, f], [b, L, g], [b, U, g], [b, u, f]], colour);
    this.face([[a, u, f], [b, u, f], [b, U, g], [a, U, g]], colour); this.face([[a, L, g], [b, L, g], [b, l, f], [a, l, f]], colour);
  }
  /** Four sides to a point: a tree or the roof of a house */
  tip(w: number, h: number, d: number, colour: string, x: number, y: number, z: number): void {
    const a = x - w / 2, b = x + w / 2, f = z + d / 2, g = z - d / 2, t: [number, number, number] = [x, y + h, z];
    this.face([[a, y, f], [b, y, f], t], colour); this.face([[b, y, f], [b, y, g], t], colour); this.face([[b, y, g], [a, y, g], t], colour); this.face([[a, y, g], [a, y, f], t], colour);
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), n = (a: number[]) => new BufferAttribute(Float32Array.from(a), 3);
    g.setAttribute('position', n(this.#at)); g.setAttribute('normal', n(this.#out)); g.setAttribute('color', n(this.#paint)); g.setIndex(this.#tri);
    return g;
  }
}
