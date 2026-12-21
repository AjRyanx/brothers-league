/** The sky and the light over the ground. sun.ts says what they are like, this shows it. */
import { BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, Points, PointsMaterial, SphereGeometry, SRGBColorSpace, Vector3 } from 'three';
import type { Light, Rgb } from './sun.ts';

export const paint = (c: Color, v: Rgb): Color => c.setRGB(v[0], v[1], v[2], SRGBColorSpace);
export class Sky {
  readonly group = new Group();
  #sun = new DirectionalLight('#fff', 0); #lamps = new DirectionalLight('#f1f6ff', 0); #air = new HemisphereLight('#fff', '#fff', 1);
  #dome: BufferGeometry; #at: Vector3[] = []; #stars: Mesh | Points;
  constructor() {
    const dome = (this.#dome = new SphereGeometry(420, 32, 20)), p = dome.getAttribute('position');
    for (let i = 0; i < p.count; i++) this.#at.push(new Vector3().fromBufferAttribute(p, i).normalize());
    dome.setAttribute('color', new BufferAttribute(new Float32Array(p.count * 3), 3));
    const m = new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false })); m.renderOrder = -1;
    const at: number[] = [], s = new BufferGeometry();
    for (let i = 0; i < 260; i++) { const a = i * 2.399, y = 0.12 + ((i * 0.618) % 1) * 0.8, r = Math.sqrt(1 - y * y); at.push(Math.cos(a) * r * 400, y * 400, Math.sin(a) * r * 400); }
    s.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3));
    this.#stars = new Points(s, new PointsMaterial({ color: '#c8d4ee', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
    this.#lamps.position.set(-30, 80, 40);
    this.group.add(m, this.#stars, this.#sun, this.#lamps, this.#air);
  }
  set(l: Light): void {
    const colour = this.#dome.getAttribute('color') as BufferAttribute, out = colour.array as Float32Array, c = new Color(), low = paint(new Color(), l.low), top = paint(new Color(), l.top), glow = paint(new Color(), l.glow), sun = new Vector3(...l.from).normalize();
    this.#at.forEach((v, i) => c.copy(low).lerp(top, Math.min(1, Math.max(0, v.y) * 1.9) ** 0.7).lerp(glow, Math.max(0, v.dot(sun)) ** 7 * l.warm).toArray(out, i * 3));
    colour.needsUpdate = true;
    this.#sun.position.set(...l.from); this.#sun.intensity = l.power; paint(this.#sun.color, l.sun);
    this.#lamps.intensity = 2.1 * l.lamps;
    paint(this.#air.color, l.air); paint(this.#air.groundColor, l.earth); this.#air.intensity = l.fill;
    this.#stars.visible = l.stars > 0; (this.#stars.material as PointsMaterial).opacity = 0.7 * l.stars;
  }
}
