/** A goal net. Every knot hangs from its neighbours, so a ball that hits it makes a bulge that runs out in ripples. For show only. */
import { SIZES } from '@bl/art';
import { GOAL } from '@bl/server/protocol';
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';

const LINE = 52.5, ACROSS = 24, ROOF = 4, DROP = 10, DEEP = 6, MESH = 0.14, FIXED = 1 / 120;
/** how hard a knot is pulled to its place and to its neighbours, and how soon it is still */
const HOME = 60, LINK = 1500, CALM = 3.2, REACH = 0.95, ROUND = SIZES.ball;
function knots(): CanvasTexture {
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = c.height = 32;
  x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(0, 0, 32, 32);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export class Net {
  readonly mesh: Mesh; readonly frame = new Group();
  #side: 1 | -1; #n: number; #rest: Float32Array; #off: Float32Array; #v: Float32Array; #out: Float32Array; #held: Uint8Array; #near: number[][]; #left = 0; #time = 0; /** how hard a strong wind pushes */ #blow = 0; #awake = 0; #was = new Vector3();
  constructor(side: 1 | -1) {
    this.#side = side;
    const at: number[] = [], uv: number[] = [], out: number[] = [], held: number[] = [], tri: number[] = [], near: number[][] = [], slope = Math.hypot(GOAL.foot - GOAL.top, GOAL.high);
    const link = (a: number, b: number) => { near[a]!.push(b); near[b]!.push(a); };
    const sheet = (w: number, h: number, put: (i: number, j: number) => { p: [number, number, number]; uv: [number, number]; n: [number, number]; held: boolean }) => {
      const first = at.length / 3;
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const k = put(i, j), id = near.length;
        at.push(side * (LINE + k.p[0]), k.p[1], k.p[2]); uv.push(k.uv[0] / MESH, k.uv[1] / MESH); out.push(side * k.n[0], k.n[1], 0); held.push(k.held ? 1 : 0); near.push([]);
        if (i) link(id, id - 1);
        if (j) link(id, id - w - 1);
        if (i && j) tri.push(id, id - 1, id - w - 1, id - 1, id - w - 2, id - w - 1);
      }
      return (i: number, j: number) => first + j * (w + 1) + i;
    };
    // the roof and the back are one sheet, from the bar over the top and down to the grass
    const lean = Math.atan2(GOAL.foot - GOAL.top, GOAL.high), main = sheet(ACROSS, ROOF + DROP, (i, j) => {
      const z = (i / ACROSS - 0.5) * 2 * GOAL.half, u = Math.max(0, (j - ROOF) / DROP), far = Math.min(1, j / ROOF) * GOAL.top;
      return { p: [far + u * (GOAL.foot - GOAL.top), GOAL.high * (1 - u) + (u ? 0 : -0.06 * Math.sin((Math.PI * j) / ROOF)), z], uv: [z, u ? GOAL.top + u * slope : far], n: j < ROOF ? [0, 1] : [Math.cos(lean), Math.sin(lean)], held: j === 0 || j === ROOF + DROP || ((i === 0 || i === ACROSS) && j <= ROOF) };
    });
    for (const w of [-1, 1] as const) {
      const flank = sheet(DEEP, DROP, (i, j) => { const u = j / DROP, deep = (GOAL.top + u * (GOAL.foot - GOAL.top)) * (i / DEEP); return { p: [deep, GOAL.high * (1 - u), w * GOAL.half], uv: [deep, GOAL.high * u], n: [0, 0], held: i === 0 || j === 0 || j === DROP }; });
      for (let j = 0; j <= DROP; j++) for (let i = 0; i <= DEEP; i++) out[flank(i, j) * 3 + 2] = w;
      // the back corner is one rope
      for (let j = 0; j <= DROP; j++) link(flank(DEEP, j), main(w < 0 ? 0 : ACROSS, ROOF + j));
    }
    this.#n = near.length; this.#near = near; this.#rest = Float32Array.from(at); this.#off = new Float32Array(at.length); this.#v = new Float32Array(at.length); this.#out = Float32Array.from(out); this.#held = Uint8Array.from(held);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); g.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); g.setIndex(tri);
    this.mesh = new Mesh(g, new MeshBasicMaterial({ map: knots(), transparent: true, opacity: 0.75, side: DoubleSide, depthWrite: false }));
    this.mesh.frustumCulled = false;
    // the poles that hold it up at the back
    const paint = new MeshLambertMaterial({ color: '#dfe4e8' }), pole = (a: Vector3, b: Vector3) => { const m = new Mesh(new BoxGeometry(0.06, 0.06, a.distanceTo(b)), paint); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); this.frame.add(m); };
    for (const w of [-1, 1]) { const z = w * (GOAL.half + 0.06), high = GOAL.high + 0.06, top = new Vector3(side * (LINE + GOAL.top), high, z); pole(new Vector3(side * LINE, high, z), top); pole(top, new Vector3(side * (LINE + GOAL.foot), 0, z)); }
  }
  /** `ball` is the middle of the ball as it is drawn */
  update(dt: number, ball: Vector3, wind = 0): void {
    const deep = ball.x * this.#side - LINE, inside = deep > 0 && deep < 4 && Math.abs(ball.z) < GOAL.half + 0.9 && ball.y < GOAL.high + 0.9;
    this.#time = (this.#time + dt) % 600; this.#blow = wind > 7 ? wind * wind * 0.045 : 0;
    if (inside || this.#blow) this.#awake = 3; else if ((this.#awake -= dt) <= 0) { this.#was.copy(ball); return; }
    this.#left = Math.min(0.05, this.#left + dt);
    const n = Math.floor(this.#left / FIXED), start = this.#was.clone();
    for (let i = 1; i <= n; i++) { this.#left -= FIXED; this.#step(inside && start.distanceTo(ball) < 6 ? T.copy(start).lerp(ball, i / n) : undefined); }
    if (n) this.#was.copy(ball);
    const p = this.mesh.geometry.getAttribute('position') as BufferAttribute, a = p.array as Float32Array;
    for (let i = 0; i < a.length; i++) a[i] = this.#rest[i]! + this.#off[i]!;
    p.needsUpdate = true;
  }
  /** how far the net is from its place, in metres */
  get bulge(): number { let m = 0; for (let i = 0; i < this.#off.length; i += 3) m = Math.max(m, Math.hypot(this.#off[i]!, this.#off[i + 1]!, this.#off[i + 2]!)); return m; }
  #step(ball: Vector3 | undefined): void {
    const o = this.#off, v = this.#v, r = this.#rest, d = this.#out, soft = 1 - CALM * FIXED, blow = this.#blow, t = this.#time;
    for (let i = 0; i < this.#n; i++) {
      if (this.#held[i]) continue;
      const near = this.#near[i]!, k = i * 3;
      for (let c = 0; c < 3; c++) { let pull = -HOME * o[k + c]! + (blow && c === 0 ? blow * (0.55 + 0.45 * Math.sin(t * 5.3 + r[k + 2]! * 0.9 + r[k + 1]!) + 0.3 * Math.sin(t * 11 - r[k + 2]! * 2.1)) : 0); for (const j of near) pull += LINK * (o[j * 3 + c]! - o[k + c]!); v[k + c] = (v[k + c]! + pull * FIXED) * soft; }
    }
    for (let i = 0; i < this.#n; i++) {
      if (this.#held[i]) continue;
      const k = i * 3;
      for (let c = 0; c < 3; c++) o[k + c]! += v[k + c]! * FIXED;
      if (!ball) continue;
      // near the ball the net is as far out as the ball has pushed it, and less the further away the knot is
      const x = ball.x - r[k]!, y = ball.y - r[k + 1]!, z = ball.z - r[k + 2]!, push = x * d[k]! + y * d[k + 1]! + z * d[k + 2]! + ROUND, wide = Math.sqrt(Math.max(0, x * x + y * y + z * z - (push - ROUND) ** 2));
      if (push <= 0 || push > 2 || wide > REACH) continue;
      const want = push * (1 - (wide / REACH) ** 2), has = o[k]! * d[k]! + o[k + 1]! * d[k + 1]! + o[k + 2]! * d[k + 2]!;
      if (want > has) for (let c = 0; c < 3; c++) { o[k + c]! += (want - has) * d[k + c]!; v[k + c] = d[k + c]! * Math.min(8, (want - has) / FIXED); }
    }
  }
}
const T = new Vector3();
