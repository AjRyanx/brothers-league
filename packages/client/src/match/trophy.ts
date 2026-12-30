/** The things of the cup lift: the stage, the two cups, the medals, confetti in the winners' colours and fireworks. ceremony.ts says where and when. */
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, Points, PointsMaterial, Quaternion, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { DECK, PLINTH } from './ceremony.ts';
import type { Man } from './man.ts';

const PIECES = 2800, BURSTS = 5, SPARKS = 240;
const UP = new Vector3(0, 1, 0), DOT = new Object3D();

/** what is won: a cup, the Continental Cup, or the league */
export type Prize = 'cup' | 'euro' | 'title';
const RIBBON: Record<Prize, string> = { cup: '#c0222e', euro: '#1c3f94', title: '#5b2a86' };
function stage(headline: string, club: string, main: string, second: string): Group {
  const g = new Group(), cloth = new MeshLambertMaterial({ color: main }), top = new MeshLambertMaterial({ color: '#1d2026' }), edge = new MeshStandardMaterial({ color: '#d9dde4', metalness: 0.7, roughness: 0.35 });
  const box = (w: number, h: number, d: number, m: MeshLambertMaterial, x: number, y: number, z: number) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; g.add(b); return b; };
  const wide = DECK.wide * 2, deep = DECK.front - DECK.step, behind = DECK.step - DECK.step2, last = DECK.step2 - DECK.back;
  box(wide, DECK.low - 0.04, deep, cloth, 0, (DECK.low - 0.04) / 2, DECK.step + deep / 2); box(wide, 0.04, deep, top, 0, DECK.low - 0.02, DECK.step + deep / 2);
  box(wide, DECK.high - 0.04, behind, cloth, 0, (DECK.high - 0.04) / 2, DECK.step2 + behind / 2); box(wide, 0.04, behind, top, 0, DECK.high - 0.02, DECK.step2 + behind / 2);
  box(wide, DECK.high - 0.04 + (DECK.top - DECK.high), last, cloth, 0, (DECK.top - 0.04) / 2, DECK.back + last / 2); box(wide, 0.04, last, top, 0, DECK.top - 0.02, DECK.back + last / 2);
  for (const [z, y] of [[DECK.front, DECK.low], [DECK.step, DECK.high], [DECK.step2, DECK.top]] as const) { const rail = new Mesh(new BoxGeometry(wide, 0.035, 0.035), edge); rail.position.set(0, y, z); g.add(rail); }
  // a ramp at both ends of each of the two steps: a solid wedge in the club's colour, its top like the deck
  for (const side of [-1, 1]) for (const [high, from, to] of [[DECK.low, DECK.step, DECK.front], [DECK.high, DECK.step2, DECK.step], [DECK.top, DECK.back, DECK.step2]] as const) {
    const shape = new Shape(); shape.moveTo(0, 0); shape.lineTo(side * DECK.ramp, 0); shape.lineTo(0, high); shape.closePath();
    const w = new Mesh(new ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false }), cloth); w.position.set(side * DECK.wide, 0, from); w.receiveShadow = true; g.add(w);
    const long = Math.hypot(DECK.ramp, high), r = new Mesh(new BoxGeometry(long, 0.02, to - from), top); r.position.set(side * (DECK.wide + DECK.ramp / 2), high / 2 - 0.006, (from + to) / 2); r.rotation.z = -side * Math.atan2(high, DECK.ramp); g.add(r);
  }
  // across the front, what was won and by whom
  const c = document.createElement('canvas'); c.width = 2048; c.height = 100; const p = c.getContext('2d')!;
  p.fillStyle = main; p.fillRect(0, 0, c.width, c.height); p.fillStyle = second; p.fillRect(0, 0, c.width, 10); p.fillRect(0, c.height - 10, c.width, 10);
  const light = new Color(main).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6;
  p.fillStyle = light ? '#14161c' : '#ffffff'; p.font = '800 52px system-ui, sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(headline.toUpperCase(), c.width * 0.3, c.height / 2 + 2, c.width * 0.36); p.fillText(club.toUpperCase(), c.width * 0.72, c.height / 2 + 2, c.width * 0.4);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const sign = new Mesh(new PlaneGeometry(wide, wide * (c.height / c.width)), new MeshLambertMaterial({ map, emissive: '#333', emissiveMap: map })); sign.position.set(0, (DECK.low - 0.04) / 2, DECK.front + 0.003); g.add(sign);
  const column = new Mesh(new CylinderGeometry(0.11, 0.13, PLINTH.high, 24), new MeshStandardMaterial({ color: '#15171c', roughness: 0.4, metalness: 0.3 })); column.position.set(PLINTH.x, DECK.low + PLINTH.high / 2, PLINTH.z); g.add(column);
  return g;
}

/** The Open Cup is silver, with two wide handles and a lid. The Continental Cup is taller, gold, and its handles go from the lip to the foot of the bowl. Both stand on y=0. */
export function trophy(prize: Prize): Group {
  if (prize === 'title') return crowned();
  const continental = prize === 'euro';
  const g = new Group(), metal = new MeshStandardMaterial({ color: continental ? '#f2c24f' : '#e8ecf2', metalness: 1, roughness: 0.22, emissive: continental ? '#3a2a06' : '#22262d', side: DoubleSide }), dark = new MeshStandardMaterial({ color: '#16110d', roughness: 0.45, metalness: 0.2 });
  const turned = (points: [number, number][]) => { const m = new Mesh(new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 40), metal); m.castShadow = true; g.add(m); };
  const base = new Mesh(new CylinderGeometry(0.095, 0.105, 0.07, 32), dark); base.position.y = 0.035; base.castShadow = true; g.add(base);
  if (continental) turned([[0.085, 0.07], [0.045, 0.1], [0.028, 0.16], [0.03, 0.2], [0.07, 0.235], [0.12, 0.29], [0.15, 0.38], [0.16, 0.5], [0.175, 0.56], [0.165, 0.565], [0.148, 0.5], [0.12, 0.34], [0.001, 0.27]]);
  else turned([[0.085, 0.07], [0.038, 0.095], [0.03, 0.14], [0.05, 0.16], [0.03, 0.175], [0.09, 0.2], [0.135, 0.26], [0.15, 0.37], [0.165, 0.39], [0.155, 0.4], [0.11, 0.43], [0.05, 0.455], [0.018, 0.47], [0.032, 0.5], [0.001, 0.52]]);
  for (const s of [-1, 1]) {
    const h = new Mesh(new TorusGeometry(continental ? 0.12 : 0.078, 0.013, 10, 32, continental ? Math.PI * 1.1 : Math.PI * 1.35), metal);
    h.position.set(s * (continental ? 0.13 : 0.14), continental ? 0.41 : 0.3, 0); h.rotation.z = s > 0 ? -Math.PI * (continental ? 0.55 : 0.68) : Math.PI - Math.PI * (continental ? 0.55 : 0.67); h.castShadow = true; g.add(h);
  }
  return g;
}

/** The league trophy: tall and silver on a wide foot, with a gold crown on its lid, the same crown the leader wears on screen. It stands on y=0 and its handles are where a cup's are. */
function crowned(): Group {
  const g = new Group(), silver = new MeshStandardMaterial({ color: '#e8ecf2', metalness: 1, roughness: 0.2, emissive: '#22262d', side: DoubleSide }), gold = new MeshStandardMaterial({ color: '#f2c24f', metalness: 1, roughness: 0.24, emissive: '#3a2a06', side: DoubleSide }), dark = new MeshStandardMaterial({ color: '#16110d', roughness: 0.45, metalness: 0.2 });
  const add = (m: Mesh) => { m.castShadow = true; g.add(m); return m; }, turned = (points: [number, number][], metal: MeshStandardMaterial) => add(new Mesh(new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 40), metal));
  add(new Mesh(new CylinderGeometry(0.11, 0.125, 0.085, 32), dark)).position.y = 0.043;
  const band = add(new Mesh(new TorusGeometry(0.112, 0.008, 8, 40), gold)); band.rotation.x = Math.PI / 2; band.position.y = 0.085;
  turned([[0.095, 0.085], [0.045, 0.12], [0.03, 0.17], [0.05, 0.19], [0.032, 0.21], [0.1, 0.24], [0.14, 0.31], [0.145, 0.42], [0.17, 0.46], [0.158, 0.468], [0.1, 0.49], [0.04, 0.505], [0.03, 0.52], [0.001, 0.525]], silver);
  for (const s of [-1, 1]) { const h = add(new Mesh(new TorusGeometry(0.095, 0.013, 10, 32, Math.PI * 1.25), gold)); h.position.set(s * 0.14, 0.34, 0); h.rotation.z = s > 0 ? -Math.PI * 0.625 : Math.PI - Math.PI * 0.625; }
  turned([[0.062, 0.52], [0.072, 0.525], [0.075, 0.565], [0.066, 0.565], [0.064, 0.53]], gold);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * 0.072, z = Math.sin(a) * 0.072, point = add(new Mesh(new CylinderGeometry(0.002, 0.022, 0.07, 8), gold)); point.position.set(x, 0.598, z); add(new Mesh(new SphereGeometry(0.012, 12, 8), gold)).position.set(x, 0.638, z); }
  return g;
}

/**
 * The medal, made for this man's own body: the ribbon goes round his neck and down both sides of the collar to meet on his chest,
 * and the disc hangs there. It is tied to his chest, so it goes wherever he does. `order`: the names of the bones, as in gear.ts.
 */
export function medal(man: Man, order: readonly string[], prize: Prize, /** what he wears, if not a kit */ dressed: readonly string[] = ['shirt'], /** the beaten get silver */ second = false): Group {
  const head = (n: string) => new Vector3(...man.body.heads[order.indexOf(n)]!), neck = head('neck01'), chest = head('spine01');
  const parts = [...dressed, 'skin'].map((n) => man.body.levels[0][n as keyof Man['body']['levels'][0]]).filter(Boolean).map((g) => (g as BufferGeometry).getAttribute('position'));
  /** how far his front, or his back, is from the middle at this height and this far to the side */
  const surface = (x: number, y: number, back = false): number => {
    let z = back ? neck.z - 0.04 : neck.z + 0.04;
    for (const P of parts) for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - x) < 0.022 && Math.abs(P.getY(i) - y) < 0.022) z = back ? Math.min(z, P.getZ(i)) : Math.max(z, P.getZ(i));
    return z;
  };
  /** clear of the shirt, which hangs a little loose */
  const on = (x: number, down: number) => new Vector3(x, neck.y - down, surface(x, neck.y - down) + 0.014);
  const side = (s: number) => [new Vector3(s * 0.062, neck.y + 0.012, neck.z - 0.005), on(s * 0.066, 0.045), on(s * 0.047, 0.11), on(s * 0.024, 0.17)];
  const loop = [new Vector3(0, neck.y + 0.03, surface(0, neck.y + 0.02, true) - 0.008), ...side(1), on(0, 0.215), ...side(-1).reverse()].map((p) => p.sub(chest));
  const g = new Group(), ribbon = new Mesh(new TubeGeometry(new CatmullRomCurve3(loop, true), 96, 0.0095, 5, true), new MeshLambertMaterial({ color: RIBBON[prize] }));
  const gold = new MeshStandardMaterial({ color: second ? '#d5dbe4' : '#f0c04a', metalness: 1, roughness: 0.3, emissive: second ? '#2b3038' : '#4a3508' });
  const disc = new Mesh(new CylinderGeometry(0.047, 0.047, 0.012, 28), gold), rim = new Mesh(new TorusGeometry(0.047, 0.006, 8, 28), gold), at = on(0, 0.262).sub(chest);
  at.z += 0.006; disc.rotation.x = Math.PI / 2; disc.position.copy(at); rim.position.copy(at);
  g.add(ribbon, disc, rim); man.bone('spine01').add(g); man.bits.push(ribbon, disc, rim);
  return g;
}

export class Trophies {
  readonly group = new Group();
  readonly cup: Group; /** how the cup is turned */ readonly #turn = new Quaternion();
  #bits: InstancedMesh; #seed = new Float32Array(PIECES * 6); #fall = 0; #burst: { points: Points; at: Vector3; age: number; way: Float32Array }[];
  /** the steps and the column, which a party has none of */
  readonly stage: Group; #flat = false;
  constructor(headline: string, club: string, prize: Prize, colours: [string, string]) {
    const [main, second] = colours;
    this.group.add((this.stage = stage(headline, club, main, second)), (this.cup = trophy(prize)));
    this.cup.position.set(PLINTH.x, DECK.low + PLINTH.high, PLINTH.z);
    // confetti: most of it in the club's two colours, some gold and white
    this.#bits = new InstancedMesh(new PlaneGeometry(0.05, 0.085), new MeshBasicMaterial({ side: DoubleSide }), PIECES);
    const tones = [main, second, main, second, '#f5d77a', '#ffffff'].map((x) => new Color(x));
    for (let i = 0; i < PIECES; i++) { this.#bits.setColorAt(i, tones[i % tones.length]!); const s = this.#seed, k = i * 6; s[k] = (Math.random() - 0.5) * 16; s[k + 1] = Math.random() * 3.6 + 3; s[k + 2] = -5.8 + Math.random() * 8; s[k + 3] = 0.45 + Math.random() * 0.55; s[k + 4] = Math.random() * 6.28; s[k + 5] = Math.random() * 2.6; }
    this.#bits.frustumCulled = false; this.#bits.visible = false; this.group.add(this.#bits);
    // a spark is round
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const d = dot.getContext('2d')!, fade = d.createRadialGradient(16, 16, 0, 16, 16, 16); fade.addColorStop(0, '#fff'); fade.addColorStop(0.45, '#fff'); fade.addColorStop(1, 'rgba(255,255,255,0)'); d.fillStyle = fade; d.fillRect(0, 0, 32, 32); const spark = new CanvasTexture(dot);
    this.#burst = Array.from({ length: BURSTS }, (_, i) => {
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3));
      const points = new Points(g, new PointsMaterial({ color: [main, '#ffd76a', second, '#ffffff', main][i]!, size: 0.48, map: spark, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false })); points.frustumCulled = false; points.visible = false; this.group.add(points);
      const way = new Float32Array(SPARKS * 3); for (let k = 0; k < SPARKS; k++) { const v = new Vector3().randomDirection().multiplyScalar(5 + Math.random() * 3.5); v.toArray(way, k * 3); }
      return { points, at: new Vector3((i - 2) * 5.5, 8 + ((i * 7) % 5) * 1.1, -22), age: -i * 0.55, way };
    });
  }
  /** no steps and no trophy: the confetti lies on the grass */
  bare(): void { this.#flat = true; this.stage.visible = this.cup.visible = false; }
  /** the foot of the cup, and how far it leans to the side */
  put(at: Vector3, lean = 0): void { this.cup.position.copy(at); this.cup.quaternion.copy(this.#turn.setFromAxisAngle(DOT.up.set(0, 0, 1), lean)); DOT.up.set(0, 1, 0); }
  /** `since`: seconds since the cup went up, below zero before that */
  update(dt: number, since: number): void {
    const on = since >= 0; this.#bits.visible = on;
    if (on) {
      this.#fall += dt;
      for (let i = 0; i < PIECES; i++) {
        const s = this.#seed, k = i * 6, t = since - s[k + 5]!, flutter = Math.sin(this.#fall * 5 * s[k + 3]! + s[k + 4]!);
        // it comes out of the sky, sways as it falls, and lies where it lands
        const x = s[k]! + 0.28 * Math.sin(this.#fall * 1.7 + s[k + 4]!), z = s[k + 2]! + 0.2 * Math.cos(this.#fall * 1.3 + s[k + 4]!), y = s[k + 1]! - Math.max(0, t) * s[k + 3]! * 1.35;
        const floor = !this.#flat && z < DECK.front && z > DECK.back && Math.abs(x) < DECK.wide ? (z > DECK.step ? DECK.low : z > DECK.step2 ? DECK.high : DECK.top) + 0.004 : 0.006, lies = y <= floor;
        DOT.position.set(lies ? s[k]! : x, lies ? floor + (i % 7) * 0.0004 : y, lies ? s[k + 2]! : z);
        if (t < 0) DOT.scale.setScalar(0); else DOT.scale.setScalar(1);
        if (lies) DOT.rotation.set(-Math.PI / 2, 0, s[k + 4]!); else DOT.rotation.set(this.#fall * 3 * s[k + 3]! + s[k + 4]!, flutter, s[k + 4]!);
        DOT.updateMatrix(); this.#bits.setMatrixAt(i, DOT.matrix);
      }
      this.#bits.instanceMatrix.needsUpdate = true;
    }
    for (const b of this.#burst) {
      if (!on) { b.points.visible = false; continue; }
      b.age += dt; const t = b.age % 2.75; b.points.visible = b.age >= 0 && t < 1.7;
      if (!b.points.visible) continue;
      const p = b.points.geometry.getAttribute('position') as BufferAttribute, out = (1 - Math.exp(-t * 2.4)) / 2.4;
      for (let k = 0; k < SPARKS; k++) p.setXYZ(k, b.at.x + b.way[k * 3]! * out, b.at.y + b.way[k * 3 + 1]! * out - 1.4 * t * t, b.at.z + b.way[k * 3 + 2]! * out);
      p.needsUpdate = true; (b.points.material as PointsMaterial).opacity = Math.max(0, 1 - t / 1.7);
    }
  }
}
